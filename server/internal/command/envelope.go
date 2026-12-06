package command

import (
	"encoding/json"
	"errors"
	"fmt"

	"github.com/google/uuid"
)

// Envelope 는 모든 명령이 공통으로 받는 봉투다.
// 버튼·메시지 액션·GraphQL·AI 도구·워커가 전부 같은 모양으로 들어온다.
type Envelope struct {
	// CommandID 는 클라이언트가 "한 번의 의도"에 부여하고 재시도에도 유지한다.
	// 응답이 유실돼도 같은 ID 로 다시 부르면 같은 결과가 나온다.
	CommandID uuid.UUID

	Name        string    // "CreateTaskFromMessage"
	WorkspaceID uuid.UUID // 인증된 멤버십과 서버가 대조한다. 클라이언트 값을 믿지 않는다
	Actor       uuid.UUID // Principal. 서버가 인증으로 확정한다

	// RequestHash 는 같은 CommandID 로 다른 요청이 오는 것을 잡는다.
	RequestHash []byte

	// Expected 는 수정 대상의 기대 버전이다. 낙관적 동시성 검사에 쓴다.
	// 비어 있으면 검사하지 않는다(생성 명령).
	Expected map[uuid.UUID]int64
}

func (e Envelope) validate() error {
	switch {
	case e.CommandID == uuid.Nil:
		return errors.New("command_id 가 비었다")
	case e.Name == "":
		return errors.New("command 이름이 비었다")
	case e.WorkspaceID == uuid.Nil:
		return errors.New("workspace_id 가 비었다")
	case e.Actor == uuid.Nil:
		return errors.New("actor 가 비었다")
	case len(e.RequestHash) == 0:
		return errors.New("request_hash 가 비었다")
	}
	return nil
}

// ChangeKind 는 구독자에게 무엇이 바뀌었는지 알린다.
type ChangeKind string

const (
	Upsert     ChangeKind = "upsert"
	Delete     ChangeKind = "delete"
	Invalidate ChangeKind = "invalidate" // 권한 변경 등으로 다시 읽어야 함
)

type SyncChange struct {
	ResourceID      *uuid.UUID
	ResourceVersion *int64
	Kind            ChangeKind
}

type Activity struct {
	Action     string // "task.created"
	ResourceID *uuid.UUID
	Metadata   json.RawMessage // 민감 본문은 넣지 않는다
}

type OutboxEvent struct {
	Type    string // "message.created"
	Payload json.RawMessage
}

// Effects 는 핸들러가 "이런 일이 있었다"고 돌려주는 것이다.
// 핸들러가 직접 sync_changes·outbox 에 쓰지 않는다. 러너가 순번을 붙여 기록한다.
type Effects struct {
	Changes  []SyncChange
	Activity []Activity
	Outbox   []OutboxEvent
}

var (
	// ErrIdempotencyMismatch 는 같은 CommandID 로 다른 내용이 왔을 때다.
	// 재시도가 아니라 클라이언트 버그이므로 조용히 넘기지 않는다.
	ErrIdempotencyMismatch = errors.New("같은 command_id 로 다른 요청이 왔다")

	// ErrVersionConflict 는 남의 변경을 조용히 덮어쓰려 할 때다.
	ErrVersionConflict = errors.New("대상이 이미 바뀌었다")

	// ErrWorkspaceNotReady 는 워크스페이스의 잠금 행이 없을 때다.
	ErrWorkspaceNotReady = errors.New("workspace_acl_state 또는 workspace_sync_heads 가 없다")
)

type versionConflict struct {
	Resource  uuid.UUID
	Want, Got int64
}

func (c versionConflict) Error() string {
	return fmt.Sprintf("%s: %v (기대 %d, 현재 %d)", c.Resource, ErrVersionConflict, c.Want, c.Got)
}
func (c versionConflict) Unwrap() error { return ErrVersionConflict }
