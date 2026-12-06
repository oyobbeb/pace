// Package handoff serves the explicitly enabled, single-workspace local demo.
package handoff

import (
	"context"

	"github.com/google/uuid"
	"github.com/oyobbeb/pace/internal/store"
)

var (
	workspace = uuid.MustParse("1468de00-0000-4000-8000-000000000001")
	project   = uuid.MustParse("1468de00-0000-4000-8000-000000000003")
	channel   = uuid.MustParse("1468de00-0000-4000-8000-000000000004")
	thread    = uuid.MustParse("1468de00-0000-4000-8000-000000000005")
	document  = uuid.MustParse("1468de00-0000-4000-8000-000000000006")
	actor     = uuid.MustParse("1468de00-0000-4000-8000-000000000007")
	state     = uuid.MustParse("1468de00-0000-4000-8000-000000000008")
)

type Member struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	AwayFrom  string `json:"awayFrom"`
	AwayUntil string `json:"awayUntil"`
}

type Message struct {
	ID     string `json:"id"`
	Author string `json:"author"`
	Body   string `json:"body"`
}

type Task struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	MessageID  string `json:"messageId"`
	AssigneeID string `json:"assigneeId"`
	DueDate    string `json:"dueDate"`
	Version    int64  `json:"version"`
}

type Document struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

type Board struct {
	Workspace string    `json:"workspace"`
	Members   []Member  `json:"members"`
	Messages  []Message `json:"messages"`
	Tasks     []Task    `json:"tasks"`
	Document  Document  `json:"document"`
}

func Setup(ctx context.Context, db *store.DB) error { return db.SeedHandoffDemo(ctx) }

func Snapshot(ctx context.Context, db *store.DB) (Board, error) {
	var b Board
	err := db.ReadSnapshot(ctx, func(tx *store.Tx) error {
		return tx.QueryRow(ctx, `
select w.name, d.title, d.body,
  (select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',u.display_name,
     'awayFrom',coalesce(l.away_from::text,''),'awayUntil',coalesce(l.away_until::text,'')) order by m.joined_at,u.display_name),'[]')
   from workspace_members m join users u on u.id=m.user_id left join member_leave l on l.member_id=m.id
   where m.workspace_id=w.id and m.status='active'),
  (select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'author',p.display_name,'body',m.body)
     order by m.channel_sequence),'[]')
   from messages m join principals p on p.id=m.author_id
   where m.workspace_id=w.id and m.conversation_id=$2 and m.deleted_at is null),
  (select coalesce(jsonb_agg(jsonb_build_object('id',t.resource_id,'title',t.title,'messageId',original.id,
     'assigneeId',a.member_id,'dueDate',coalesce(t.due_date::text,''),'version',r.version)
     order by t.number desc),'[]')
   from tasks t join resources r on r.id=t.resource_id and r.deleted_at is null
   join relations s on s.source_id=t.resource_id and s.kind='derived_from' and s.deleted_at is null
   join messages original on original.resource_id=s.target_id and original.conversation_id=$2
   join relations g on g.source_id=t.resource_id and g.target_id=d.resource_id and g.kind='related_to' and g.deleted_at is null
   join task_assignments a on a.task_id=t.resource_id
   where t.workspace_id=w.id and t.project_id=$3)
from workspaces w join documents d on d.workspace_id=w.id and d.resource_id=$4 where w.id=$1
`, workspace, thread, project, document).Scan(&b.Workspace, &b.Document.Title, &b.Document.Body, &b.Members, &b.Messages, &b.Tasks)
	})
	return b, err
}
