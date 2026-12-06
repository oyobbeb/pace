package command

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/google/uuid"

	"github.com/oyobbeb/pace/internal/store"
)

// Handler 는 명령마다 다른 유일한 조각이다.
// 잠금·멱등성·순번·Outbox 는 러너가 이미 처리한 뒤에 불린다.
type Handler[T any] func(ctx context.Context, tx *store.Tx) (T, Effects, error)

// Run 은 모든 업무 쓰기의 유일한 통로다.
//
//	① workspace_acl_state      FOR SHARE  — 업무 쓰기끼리는 막지 않는다
//	② workspace_sync_heads     FOR UPDATE — 순번 발급을 커밋 순서에 묶는다
//	③ command_receipts 조회    같은 command_id 면 저장된 결과를 그대로 돌려준다
//	④ expected_version 검사    남의 변경을 조용히 덮어쓰지 않는다
//	⑤ 핸들러 실행
//	⑥ sync_changes · outbox · activity · receipt 를 같은 트랜잭션에 기록
//	   커밋
//
// 잠금 순서는 여기서만 정한다. 모든 핸들러가 같은 순서를 따르므로 교착이 생기지 않는다.
// 외부 호출(LLM·업로드·웹훅)은 트랜잭션 안에서 기다리지 않는다. ⑥ 의 Outbox 로 미룬다.
func Run[T any](ctx context.Context, db *store.DB, env Envelope, fn Handler[T]) (T, error) {
	var zero T
	if err := env.validate(); err != nil {
		return zero, err
	}

	tx, err := db.Begin(ctx)
	if err != nil {
		return zero, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	// ① 권한 경계. 회수(C-14)는 EXCLUSIVE 로 같은 지점을 지나므로 서로를 본다.
	var aclEpoch int64
	if err := tx.QueryRow(ctx,
		`select epoch from workspace_acl_state where workspace_id = $1 for share`,
		env.WorkspaceID).Scan(&aclEpoch); err != nil {
		if errors.Is(err, store.ErrNoRows) {
			return zero, ErrWorkspaceNotReady
		}
		return zero, fmt.Errorf("acl 잠금: %w", err)
	}

	// ② 순번 발급 지점. BIGSERIAL 은 커밋 순서를 보장하지 않으므로 행 잠금으로 묶는다.
	var head int64
	if err := tx.QueryRow(ctx,
		`select last_sequence from workspace_sync_heads where workspace_id = $1 for update`,
		env.WorkspaceID).Scan(&head); err != nil {
		if errors.Is(err, store.ErrNoRows) {
			return zero, ErrWorkspaceNotReady
		}
		return zero, fmt.Errorf("sync head 잠금: %w", err)
	}

	// 순번 잠금 뒤 조회해야 동시에 들어온 재시도도 선행 커밋을 본다.
	if cached, hit, err := replay[T](ctx, tx, env); err != nil {
		return zero, err
	} else if hit {
		return cached, nil
	}

	// ④ 기대 버전
	if err := checkVersions(ctx, tx, env); err != nil {
		return zero, err
	}

	// ⑤ 명령마다 다른 부분
	result, effects, err := fn(ctx, tx)
	if err != nil {
		return zero, err
	}

	// ⑥ 부수 기록. 업무 변경과 같은 트랜잭션이라 유실되지 않는다.
	if err := writeEffects(ctx, tx, env, aclEpoch, head, effects); err != nil {
		return zero, err
	}
	if err := writeReceipt(ctx, tx, env, result); err != nil {
		return zero, err
	}

	if err := tx.Commit(ctx); err != nil {
		return zero, fmt.Errorf("커밋: %w", err)
	}
	return result, nil
}

// replay 는 응답이 유실된 재시도를 처리한다.
// 같은 키에 다른 내용이면 조용히 넘기지 않고 오류를 낸다.
func replay[T any](ctx context.Context, tx *store.Tx, env Envelope) (T, bool, error) {
	var zero T
	var storedHash, storedResult []byte

	err := tx.QueryRow(ctx, `
		select request_hash, result_refs from command_receipts
		 where workspace_id = $1 and actor_id = $2 and command_id = $3`,
		env.WorkspaceID, env.Actor, env.CommandID).Scan(&storedHash, &storedResult)

	switch {
	case errors.Is(err, store.ErrNoRows):
		return zero, false, nil
	case err != nil:
		return zero, false, fmt.Errorf("receipt 조회: %w", err)
	}

	if !bytes.Equal(storedHash, env.RequestHash) {
		return zero, false, ErrIdempotencyMismatch
	}
	var cached T
	if err := json.Unmarshal(storedResult, &cached); err != nil {
		return zero, false, fmt.Errorf("저장된 결과 복원: %w", err)
	}
	return cached, true, nil
}

func checkVersions(ctx context.Context, tx *store.Tx, env Envelope) error {
	for id, want := range env.Expected {
		var got int64
		if err := tx.QueryRow(ctx,
			`select version from resources where workspace_id = $1 and id = $2`,
			env.WorkspaceID, id).Scan(&got); err != nil {
			if errors.Is(err, store.ErrNoRows) {
				// 없는 객체와 볼 수 없는 객체를 구별해 알려주지 않는다.
				return versionConflict{Resource: id, Want: want, Got: 0}
			}
			return err
		}
		if got != want {
			return versionConflict{Resource: id, Want: want, Got: got}
		}
	}
	return nil
}

func writeEffects(ctx context.Context, tx *store.Tx, env Envelope, aclEpoch, head int64, e Effects) error {
	if n := int64(len(e.Changes)); n > 0 {
		if err := tx.Exec(ctx,
			`update workspace_sync_heads set last_sequence = last_sequence + $2 where workspace_id = $1`,
			env.WorkspaceID, n); err != nil {
			return fmt.Errorf("sync head 갱신: %w", err)
		}
		for i, ch := range e.Changes {
			if err := tx.Exec(ctx, `
				insert into sync_changes
					(workspace_id, sequence, event_id, resource_id, resource_version, change_kind, acl_epoch)
				values ($1, $2, $3, $4, $5, $6, $7)`,
				env.WorkspaceID, head+int64(i)+1, uuid.New(),
				ch.ResourceID, ch.ResourceVersion, string(ch.Kind), aclEpoch); err != nil {
				return fmt.Errorf("sync_changes 기록: %w", err)
			}
		}
	}

	for _, a := range e.Activity {
		meta := a.Metadata
		if len(meta) == 0 {
			meta = json.RawMessage(`{}`)
		}
		if err := tx.Exec(ctx, `
			insert into activities (id, workspace_id, actor_id, command_id, action, resource_id, metadata)
			values ($1, $2, $3, $4, $5, $6, $7)`,
			uuid.New(), env.WorkspaceID, env.Actor, env.CommandID, a.Action, a.ResourceID, []byte(meta)); err != nil {
			return fmt.Errorf("activity 기록: %w", err)
		}
	}

	for _, o := range e.Outbox {
		payload := o.Payload
		if len(payload) == 0 {
			payload = json.RawMessage(`{}`)
		}
		if err := tx.Exec(ctx, `
			insert into outbox_events (event_id, workspace_id, event_type, payload, command_id)
			values ($1, $2, $3, $4, $5)`,
			uuid.New(), env.WorkspaceID, o.Type, []byte(payload), env.CommandID); err != nil {
			return fmt.Errorf("outbox 기록: %w", err)
		}
	}
	return nil
}

// writeReceipt 는 결과를 ID·버전 중심으로만 남긴다.
// 민감한 응답 본문을 영구 캐시하지 않기 위해서다. 재조회 시 권한을 다시 확인한다.
func writeReceipt[T any](ctx context.Context, tx *store.Tx, env Envelope, result T) error {
	encoded, err := json.Marshal(result)
	if err != nil {
		return fmt.Errorf("결과 직렬화: %w", err)
	}
	if err := tx.Exec(ctx, `
		insert into command_receipts
			(workspace_id, actor_id, command_id, command_name, request_hash, result_refs)
		values ($1, $2, $3, $4, $5, $6)`,
		env.WorkspaceID, env.Actor, env.CommandID, env.Name, env.RequestHash, encoded); err != nil {
		return fmt.Errorf("receipt 기록: %w", err)
	}
	return nil
}
