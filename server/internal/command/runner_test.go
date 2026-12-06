package command_test

import (
	"context"
	"crypto/sha256"
	"errors"
	"os"
	"sync"
	"testing"

	"github.com/google/uuid"

	"github.com/oyobbeb/pace/internal/command"
	"github.com/oyobbeb/pace/internal/store"
)

// 실제 PostgreSQL 이 필요하다. 잠금과 지연 제약은 가짜 DB 로 검증되지 않는다.
//
//	make test
func newDB(t *testing.T) *store.DB {
	t.Helper()
	url := os.Getenv("PACE_TEST_DATABASE_URL")
	if url == "" {
		t.Skip("PACE_TEST_DATABASE_URL 이 없다. `make test` 로 실행하라")
	}
	db, err := store.Open(context.Background(), url)
	if err != nil {
		t.Fatalf("DB 연결: %v", err)
	}
	t.Cleanup(db.Close)
	return db
}

// 테스트마다 새 워크스페이스를 만든다. 러너를 거치지 않는 유일한 곳이다.
func newWorkspace(t *testing.T, db *store.DB) (ws, actor uuid.UUID) {
	t.Helper()
	ctx := context.Background()
	ws, actor = uuid.New(), uuid.New()
	user, member := uuid.New(), uuid.New()

	tx, err := db.Begin(ctx)
	if err != nil {
		t.Fatalf("begin: %v", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	stmts := []struct {
		sql  string
		args []any
	}{
		{`insert into workspaces (id, name) values ($1, $2)`, []any{ws, "테스트"}},
		{`insert into workspace_acl_state (workspace_id) values ($1)`, []any{ws}},
		{`insert into workspace_sync_heads (workspace_id) values ($1)`, []any{ws}},
		{`insert into users (id, auth_issuer, auth_subject, display_name) values ($1,'local',$2,'테스터')`,
			[]any{user, user.String()}},
		{`insert into workspace_members (id, workspace_id, user_id, role, status)
		  values ($1,$2,$3,'owner','active')`, []any{member, ws, user}},
		{`insert into principals (id, workspace_id, kind, member_id, display_name)
		  values ($1,$2,'human',$3,'테스터')`, []any{actor, ws, member}},
	}
	for _, s := range stmts {
		if err := tx.Exec(ctx, s.sql, s.args...); err != nil {
			t.Fatalf("시드: %v", err)
		}
	}
	if err := tx.Commit(ctx); err != nil {
		t.Fatalf("시드 커밋: %v", err)
	}
	return ws, actor
}

func env(ws, actor uuid.UUID, payload string) command.Envelope {
	h := sha256.Sum256([]byte(payload))
	return command.Envelope{
		CommandID:   uuid.New(),
		Name:        "TestCommand",
		WorkspaceID: ws,
		Actor:       actor,
		RequestHash: h[:],
	}
}

// 응답이 유실된 뒤 같은 command_id 로 재시도해도 한 번만 실행되고 같은 결과가 나온다.
func TestRun_재시도는_한_번만_실행된다(t *testing.T) {
	db := newDB(t)
	ws, actor := newWorkspace(t, db)
	ctx := context.Background()
	e := env(ws, actor, "같은 내용")

	calls := 0
	handler := func(ctx context.Context, tx *store.Tx) (string, command.Effects, error) {
		calls++
		return "WEB-1", command.Effects{
			Changes:  []command.SyncChange{{Kind: command.Upsert}},
			Activity: []command.Activity{{Action: "test.ran"}},
			Outbox:   []command.OutboxEvent{{Type: "test.happened"}},
		}, nil
	}

	first, err := command.Run(ctx, db, e, handler)
	if err != nil {
		t.Fatalf("첫 실행: %v", err)
	}
	second, err := command.Run(ctx, db, e, handler)
	if err != nil {
		t.Fatalf("재시도: %v", err)
	}

	if calls != 1 {
		t.Errorf("핸들러가 %d 번 실행됐다. 1 번이어야 한다", calls)
	}
	if first != second {
		t.Errorf("결과가 다르다: %q 와 %q", first, second)
	}
	if n := countSyncChanges(t, db, ws); n != 1 {
		t.Errorf("sync_changes 가 %d 건이다. 1 건이어야 한다", n)
	}
}

func TestRun_같은_키에_다른_요청은_거절한다(t *testing.T) {
	db := newDB(t)
	ws, actor := newWorkspace(t, db)
	ctx := context.Background()

	e := env(ws, actor, "원래 내용")
	noop := func(ctx context.Context, tx *store.Tx) (string, command.Effects, error) {
		return "ok", command.Effects{}, nil
	}
	if _, err := command.Run(ctx, db, e, noop); err != nil {
		t.Fatalf("첫 실행: %v", err)
	}

	changed := e
	h := sha256.Sum256([]byte("바뀐 내용"))
	changed.RequestHash = h[:]

	_, err := command.Run(ctx, db, changed, noop)
	if !errors.Is(err, command.ErrIdempotencyMismatch) {
		t.Fatalf("ErrIdempotencyMismatch 가 나와야 하는데 %v", err)
	}
}

// 실측으로 확인한 성질: 동시에 써도 순번이 커밋 순서대로 붙고 빈틈이 없다.
func TestRun_동시_쓰기에도_순번에_빈틈이_없다(t *testing.T) {
	db := newDB(t)
	ws, actor := newWorkspace(t, db)
	ctx := context.Background()

	const n = 20
	var wg sync.WaitGroup
	errs := make([]error, n)
	for i := range n {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			_, errs[i] = command.Run(ctx, db, env(ws, actor, "동시"),
				func(ctx context.Context, tx *store.Tx) (int, command.Effects, error) {
					return i, command.Effects{Changes: []command.SyncChange{{Kind: command.Upsert}}}, nil
				})
		}(i)
	}
	wg.Wait()

	for i, err := range errs {
		if err != nil {
			t.Fatalf("%d 번 쓰기: %v", i, err)
		}
	}

	var count, max int64
	if err := db2Row(t, db, ws, &count, &max); err != nil {
		t.Fatalf("순번 조회: %v", err)
	}
	if count != n || max != int64(n) {
		t.Errorf("순번 %d 건, 최대 %d. %d 건이 빈틈 없이 붙어야 한다", count, max, n)
	}
}

func TestRun_핸들러가_실패하면_아무것도_남지_않는다(t *testing.T) {
	db := newDB(t)
	ws, actor := newWorkspace(t, db)
	ctx := context.Background()

	boom := errors.New("도메인 규칙 위반")
	_, err := command.Run(ctx, db, env(ws, actor, "실패"),
		func(ctx context.Context, tx *store.Tx) (string, command.Effects, error) {
			return "", command.Effects{Changes: []command.SyncChange{{Kind: command.Upsert}}}, boom
		})
	if !errors.Is(err, boom) {
		t.Fatalf("핸들러 오류가 그대로 나와야 하는데 %v", err)
	}
	if n := countSyncChanges(t, db, ws); n != 0 {
		t.Errorf("sync_changes 가 %d 건 남았다. 롤백됐어야 한다", n)
	}
}

func TestRun_워크스페이스가_준비되지_않으면_거절한다(t *testing.T) {
	db := newDB(t)
	_, actor := newWorkspace(t, db)
	ctx := context.Background()

	e := env(uuid.New(), actor, "없는 워크스페이스") // acl_state·sync_head 가 없다
	_, err := command.Run(ctx, db, e,
		func(ctx context.Context, tx *store.Tx) (string, command.Effects, error) {
			return "ok", command.Effects{}, nil
		})
	if !errors.Is(err, command.ErrWorkspaceNotReady) {
		t.Fatalf("ErrWorkspaceNotReady 가 나와야 하는데 %v", err)
	}
}

func countSyncChanges(t *testing.T, db *store.DB, ws uuid.UUID) int64 {
	t.Helper()
	ctx := context.Background()
	tx, err := db.Begin(ctx)
	if err != nil {
		t.Fatalf("begin: %v", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	var n int64
	if err := tx.QueryRow(ctx,
		`select count(*) from sync_changes where workspace_id = $1`, ws).Scan(&n); err != nil {
		t.Fatalf("count: %v", err)
	}
	return n
}

func db2Row(t *testing.T, db *store.DB, ws uuid.UUID, count, max *int64) error {
	t.Helper()
	ctx := context.Background()
	tx, err := db.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	return tx.QueryRow(ctx,
		`select count(*), coalesce(max(sequence), 0) from sync_changes where workspace_id = $1`,
		ws).Scan(count, max)
}
