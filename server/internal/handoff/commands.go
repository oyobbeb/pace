package handoff

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/oyobbeb/pace/internal/command"
	"github.com/oyobbeb/pace/internal/store"
)

var (
	ErrInvalid  = errors.New("입력값을 확인해 주세요")
	ErrConflict = errors.New("다시 불러온 뒤 시도해 주세요")
)

type Input struct {
	CommandID  string `json:"commandId"`
	MessageID  string `json:"messageId,omitempty"`
	AssigneeID string `json:"assigneeId,omitempty"`
	TaskID     string `json:"taskId,omitempty"`
	Version    int64  `json:"version,omitempty"`
	Title      string `json:"title,omitempty"`
	DueDate    string `json:"dueDate,omitempty"`
	AwayFrom   string `json:"awayFrom,omitempty"`
	AwayUntil  string `json:"awayUntil,omitempty"`
	Body       string `json:"body,omitempty"`
}

type Result struct {
	ID      uuid.UUID `json:"id"`
	Version int64     `json:"version"`
}

func validID(s string) bool {
	id, err := uuid.Parse(s)
	return err == nil && id != uuid.Nil && id.String() == s
}

func validDate(s string) bool {
	d, err := time.Parse(time.DateOnly, s)
	return err == nil && d.Year() > 0
}

func (in Input) validate(op string) error {
	if !validID(in.CommandID) {
		return fmt.Errorf("%w: commandId", ErrInvalid)
	}
	if op == "sendMessage" {
		if in.Body == "" || utf8.RuneCountInString(in.Body) > 8000 {
			return fmt.Errorf("%w: 메시지는 1~8000자입니다", ErrInvalid)
		}
		return nil
	}
	if !validID(in.AssigneeID) {
		return fmt.Errorf("%w: 담당자", ErrInvalid)
	}
	switch op {
	case "setLeave":
		if in.AwayFrom == "" && in.AwayUntil == "" {
			return nil
		}
		if !validDate(in.AwayFrom) || !validDate(in.AwayUntil) || in.AwayFrom > in.AwayUntil {
			return fmt.Errorf("%w: 휴가 기간", ErrInvalid)
		}
	case "createTask":
		if !validID(in.MessageID) || in.Title == "" || utf8.RuneCountInString(in.Title) > 240 {
			return fmt.Errorf("%w: 원문과 1~240자 업무 제목이 필요합니다", ErrInvalid)
		}
	case "reassignTask":
		if !validID(in.TaskID) || in.Version < 1 {
			return fmt.Errorf("%w: 업무와 버전", ErrInvalid)
		}
	default:
		return fmt.Errorf("%w: 알 수 없는 명령", ErrInvalid)
	}
	if in.DueDate != "" && !validDate(in.DueDate) {
		return fmt.Errorf("%w: 마감일", ErrInvalid)
	}
	return nil
}

func Apply(ctx context.Context, db *store.DB, operation string, input Input) (any, error) {
	input.Body = strings.TrimSpace(input.Body)
	input.Title = strings.TrimSpace(input.Title)
	if err := input.validate(operation); err != nil {
		return nil, err
	}

	payload, err := json.Marshal(input)
	if err != nil {
		return nil, err
	}
	hash := sha256.Sum256(append([]byte(operation+"\n"), payload...))
	env := command.Envelope{Name: operation, Actor: actor, WorkspaceID: workspace, CommandID: uuid.MustParse(input.CommandID), RequestHash: hash[:]}
	if operation == "reassignTask" {
		env.Expected = map[uuid.UUID]int64{uuid.MustParse(input.TaskID): input.Version}
	}
	result, err := command.Run(ctx, db, env, func(ctx context.Context, tx *store.Tx) (Result, command.Effects, error) {
		return execute(ctx, tx, operation, input)
	})
	if errors.Is(err, command.ErrIdempotencyMismatch) || errors.Is(err, command.ErrVersionConflict) {
		return nil, fmt.Errorf("%w: %v", ErrConflict, err)
	}
	return result, err
}

func execute(ctx context.Context, tx *store.Tx, op string, in Input) (Result, command.Effects, error) {
	var result Result
	var effects command.Effects
	var err error
	if op != "sendMessage" {
		var active bool
		err = tx.QueryRow(ctx, `select exists(select 1 from workspace_members where workspace_id=$1 and id=$2 and status='active')`, workspace, in.AssigneeID).Scan(&active)
		if err != nil {
			return result, effects, err
		}
		if !active {
			return result, effects, fmt.Errorf("%w: 유효한 담당자를 선택해 주세요", ErrInvalid)
		}
	}

	var resourceID *uuid.UUID
	switch op {
	case "createTask":
		result, err = createTask(ctx, tx, in)
		resourceID = &result.ID
	case "reassignTask":
		result, err = reassignTask(ctx, tx, in)
		resourceID = &result.ID
	case "sendMessage":
		result = Result{ID: uuid.New(), Version: 1}
		err = tx.QueryRow(ctx, `with seq as (
		    update channels set last_sequence=last_sequence+1 where resource_id=$1 returning last_sequence)
		  insert into messages(id,workspace_id,channel_id,conversation_id,author_id,client_message_id,channel_sequence,body)
		  select $2,$3,$1,$4,$5,$6,last_sequence,$7 from seq returning revision`, channel, result.ID, workspace, thread, actor, in.CommandID, in.Body).Scan(&result.Version)
		// Messages enter the resource table only when linked. Invalidate the timeline.
		resourceID = &thread
	case "setLeave":
		result = Result{ID: uuid.MustParse(in.AssigneeID)}
		if in.AwayFrom == "" {
			err = tx.Exec(ctx, `delete from member_leave where workspace_id=$1 and member_id=$2`, workspace, in.AssigneeID)
		} else {
			err = tx.Exec(ctx, `insert into member_leave(workspace_id,member_id,away_from,away_until)
			  values($1,$2,$3::text::date,$4::text::date) on conflict(member_id) do update
			  set away_from=excluded.away_from,away_until=excluded.away_until`, workspace, in.AssigneeID, in.AwayFrom, in.AwayUntil)
		}
	}
	if err != nil {
		return result, effects, err
	}
	change := command.SyncChange{Kind: command.Invalidate, ResourceID: resourceID}
	if op == "createTask" || op == "reassignTask" {
		change.Kind = command.Upsert
		change.ResourceVersion = &result.Version
	}
	data, err := json.Marshal(result)
	if err != nil {
		return result, effects, err
	}
	effects = command.Effects{
		Changes:  []command.SyncChange{change},
		Activity: []command.Activity{{Action: op, ResourceID: resourceID, Metadata: data}},
		Outbox:   []command.OutboxEvent{{Type: op, Payload: data}},
	}
	return result, effects, nil
}

func createTask(ctx context.Context, tx *store.Tx, in Input) (Result, error) {
	result := Result{ID: uuid.New(), Version: 1}
	var source uuid.UUID
	var rev int
	err := tx.QueryRow(ctx, `select promote_message_to_resource(id,$3),revision from messages
	 where workspace_id=$1 and conversation_id=$2 and id=$4 and deleted_at is null`, workspace, thread, actor, in.MessageID).Scan(&source, &rev)
	if errors.Is(err, store.ErrNoRows) {
		return result, fmt.Errorf("%w: 원문을 찾을 수 없습니다", ErrInvalid)
	}
	if err != nil {
		return result, err
	}
	if err = tx.Exec(ctx, `insert into resources(id,workspace_id,kind,scope_id,created_by)
	  select $1,workspace_id,'task',scope_id,$3 from resources where id=$2
	  and workspace_id=$4 and kind='message' and deleted_at is null`, result.ID, source, actor, workspace); err != nil {
		return result, err
	}
	if err = tx.Exec(ctx, `with counter as (
	  update project_counters set last_task_number=last_task_number+1 where project_id=$1 returning last_task_number)
	  insert into tasks(resource_id,workspace_id,project_id,state_id,number,title,due_date)
	  select $2,$3,$1,$4,last_task_number,$5,nullif($6,'')::date from counter`, project, result.ID, workspace, state, in.Title, in.DueDate); err != nil {
		return result, err
	}
	if err = tx.Exec(ctx, `insert into task_assignments(workspace_id,task_id,member_id) values($1,$2,$3)`, workspace, result.ID, in.AssigneeID); err != nil {
		return result, err
	}
	err = tx.Exec(ctx, `insert into relations(id,workspace_id,source_id,target_id,kind,target_revision,created_by)
	  values(gen_random_uuid(),$1,$2,$3,'derived_from',$4,$5),(gen_random_uuid(),$1,$2,$6,'related_to',null,$5)`, workspace, result.ID, source, rev, actor, document)
	return result, err
}

func reassignTask(ctx context.Context, tx *store.Tx, in Input) (Result, error) {
	result := Result{ID: uuid.MustParse(in.TaskID)}
	err := tx.QueryRow(ctx, `update resources r set version=r.version+1,updated_at=now() from tasks t
	  where r.id=t.resource_id and r.id=$1 and t.workspace_id=$2 and t.project_id=$3 and r.deleted_at is null returning r.version`, result.ID, workspace, project).Scan(&result.Version)
	if errors.Is(err, store.ErrNoRows) {
		return result, fmt.Errorf("%w: 업무를 찾을 수 없습니다", ErrInvalid)
	}
	if err != nil {
		return result, err
	}
	if err = tx.Exec(ctx, `update tasks set due_date=nullif($2,'')::date where resource_id=$1`, result.ID, in.DueDate); err != nil {
		return result, err
	}
	if err = tx.Exec(ctx, `delete from task_assignments where workspace_id=$1 and task_id=$2`, workspace, result.ID); err != nil {
		return result, err
	}
	err = tx.Exec(ctx, `insert into task_assignments(workspace_id,task_id,member_id) values($1,$2,$3)`, workspace, result.ID, in.AssigneeID)
	return result, err
}
