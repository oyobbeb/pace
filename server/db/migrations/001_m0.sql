-- PACE M0 schema — 대화 → 일감 관통 구현에 필요한 최소 테이블
-- 검증 대상: 복합 FK(워크스페이스 격리), subtype kind 일치, subtype 존재 보장,
--            멱등성 receipt, 커밋 순서와 일치하는 sync cursor
set client_min_messages = warning;

-- ─────────────────────────────────────────────────────────── 1. 신원·격리

create table workspaces (
  id        uuid primary key,
  name      text        not null,
  timezone  text        not null default 'Asia/Seoul',
  created_at timestamptz not null default now()
);

create table users (
  id            uuid primary key,
  auth_issuer   text not null,          -- 'local' | OIDC issuer URL
  auth_subject  text not null,
  email         text,
  display_name  text not null,
  created_at    timestamptz not null default now(),
  unique (auth_issuer, auth_subject)
);

create table workspace_members (
  id            uuid not null,
  workspace_id  uuid not null references workspaces(id) on delete restrict,
  user_id       uuid not null references users(id)      on delete restrict,
  role          text not null check (role in ('owner','admin','member','guest')),
  status        text not null check (status in ('active','suspended','removed')),
  joined_at     timestamptz not null default now(),
  primary key (id),
  unique (workspace_id, id),                  -- 복합 FK 대상
  unique (workspace_id, user_id)              -- 한 사람은 워크스페이스에 하나
);

-- 사람과 에이전트를 같은 자리에 둔다. AI 도 Principal 이고 grant 로 권한을 받는다.
create table principals (
  id            uuid not null,
  workspace_id  uuid not null references workspaces(id) on delete restrict,
  kind          text not null check (kind in ('human','service','system')),
  member_id     uuid,                          -- human 일 때만
  display_name  text not null,
  disabled_at   timestamptz,
  primary key (id),
  unique (workspace_id, id),
  constraint principal_member_shape check (
    (kind = 'human' and member_id is not null) or
    (kind <> 'human' and member_id is null)
  ),
  foreign key (workspace_id, member_id)
    references workspace_members(workspace_id, id) on delete restrict
);
create unique index principals_one_per_member
  on principals(workspace_id, member_id) where member_id is not null;

-- ─────────────────────────────────────────────────────────── 2. 접근 범위

create table access_scopes (
  id            uuid not null,
  workspace_id  uuid not null references workspaces(id) on delete restrict,
  kind          text not null check (kind in ('workspace','project','channel','restricted')),
  created_at    timestamptz not null default now(),
  primary key (id),
  unique (workspace_id, id)
);

create table scope_grants (
  workspace_id  uuid not null,
  scope_id      uuid not null,
  principal_id  uuid not null,
  role          text not null check (role in ('viewer','editor','manager')),
  granted_at    timestamptz not null default now(),
  primary key (scope_id, principal_id),
  foreign key (workspace_id, scope_id)     references access_scopes(workspace_id, id) on delete restrict,
  foreign key (workspace_id, principal_id) references principals(workspace_id, id)    on delete restrict
);

-- 권한 변경의 직렬화 지점. 업무 쓰기는 shared, 회수는 exclusive 로 잡는다.
create table workspace_acl_state (
  workspace_id uuid primary key references workspaces(id) on delete restrict,
  epoch        bigint not null default 1
);

-- ─────────────────────────────────────────────────────────── 3. 얇은 Resource

create table resources (
  id            uuid primary key,
  workspace_id  uuid not null references workspaces(id) on delete restrict,
  kind          text not null check (kind in ('project','channel','conversation','message','task','document','decision')),
  scope_id      uuid not null,
  version       bigint not null default 1,
  created_by    uuid not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  unique (workspace_id, id),                   -- scope/관계용 복합 FK 대상
  unique (workspace_id, id, kind),             -- subtype 종류 일치 강제용
  foreign key (workspace_id, scope_id)   references access_scopes(workspace_id, id) on delete restrict,
  foreign key (workspace_id, created_by) references principals(workspace_id, id)    on delete restrict
);
create index resources_ws_kind_live on resources(workspace_id, kind) where deleted_at is null;

-- ─────────────────────────────────────────────────────────── 4. 업무 맥락

create table projects (
  resource_id   uuid primary key references resources(id) on delete restrict,
  workspace_id  uuid not null,
  resource_kind text not null default 'project' check (resource_kind = 'project'),
  key           text not null,                 -- WEB, OPS …
  name          text not null,
  archived_at   timestamptz,
  unique (workspace_id, resource_id),
  unique (workspace_id, key),
  foreign key (workspace_id, resource_id, resource_kind)
    references resources(workspace_id, id, kind) on delete restrict
);

create table channels (
  resource_id   uuid primary key references resources(id) on delete restrict,
  workspace_id  uuid not null,
  resource_kind text not null default 'channel' check (resource_kind = 'channel'),
  project_id    uuid,                          -- 0..1. 전사 공지는 프로젝트 없이 존재
  name          text not null,
  last_sequence bigint not null default 0,
  unique (workspace_id, resource_id),
  foreign key (workspace_id, resource_id, resource_kind)
    references resources(workspace_id, id, kind) on delete restrict,
  foreign key (workspace_id, project_id)
    references projects(workspace_id, resource_id) on delete restrict
);

create table conversations (
  resource_id   uuid primary key references resources(id) on delete restrict,
  workspace_id  uuid not null,
  resource_kind text not null default 'conversation' check (resource_kind = 'conversation'),
  channel_id    uuid not null,
  title         text,
  unique (workspace_id, resource_id),
  unique (workspace_id, channel_id, resource_id),   -- 메시지의 3열 FK 대상
  foreign key (workspace_id, resource_id, resource_kind)
    references resources(workspace_id, id, kind) on delete restrict,
  foreign key (workspace_id, channel_id)
    references channels(workspace_id, resource_id) on delete restrict
);

-- ─────────────────────────────────────────────────────────── 5. 대화
-- 메시지는 Resource 를 갖지 않는다. 링크 대상이 될 때 promote_message_to_resource() 로 승격.

create table messages (
  id                uuid primary key,
  workspace_id      uuid not null references workspaces(id) on delete restrict,
  channel_id        uuid not null,
  conversation_id   uuid not null,
  author_id         uuid not null,
  client_message_id text   not null,           -- 오프라인 재전송 중복 방지
  channel_sequence  bigint not null,
  body              text   not null,
  revision          integer not null default 1,
  resource_id       uuid,                      -- 지연 승격. 링크 없으면 NULL
  created_at        timestamptz not null default now(),
  edited_at         timestamptz,
  deleted_at        timestamptz,
  unique (workspace_id, id),
  unique (workspace_id, author_id, client_message_id),
  unique (channel_id, channel_sequence),
  foreign key (workspace_id, channel_id, conversation_id)
    references conversations(workspace_id, channel_id, resource_id) on delete restrict,
  foreign key (workspace_id, author_id) references principals(workspace_id, id) on delete restrict,
  foreign key (workspace_id, resource_id) references resources(workspace_id, id) on delete restrict
);
create index messages_timeline on messages(channel_id, channel_sequence desc);
create index messages_thread   on messages(conversation_id, channel_sequence);

create table message_revisions (
  workspace_id uuid   not null,
  message_id   uuid   not null,
  revision     integer not null,
  body         text   not null,
  editor_id    uuid   not null,
  created_at   timestamptz not null default now(),
  primary key (message_id, revision),
  foreign key (workspace_id, message_id) references messages(workspace_id, id) on delete restrict,
  foreign key (workspace_id, editor_id)  references principals(workspace_id, id) on delete restrict
);

-- ─────────────────────────────────────────────────────────── 6. 일감

create table task_states (
  id           uuid not null,
  workspace_id uuid not null,
  project_id   uuid not null,
  name         text not null,
  category     text not null check (category in ('backlog','active','done','cancelled')),
  sort_order   integer not null,
  primary key (id),
  unique (workspace_id, project_id, id),       -- tasks 의 3열 FK 대상
  foreign key (workspace_id, project_id) references projects(workspace_id, resource_id) on delete restrict
);

create table project_counters (
  workspace_id     uuid not null,
  project_id       uuid not null primary key,
  last_task_number integer not null default 0,
  foreign key (workspace_id, project_id) references projects(workspace_id, resource_id) on delete restrict
);

create table tasks (
  resource_id   uuid primary key references resources(id) on delete restrict,
  workspace_id  uuid not null,
  resource_kind text not null default 'task' check (resource_kind = 'task'),
  project_id    uuid not null,
  state_id      uuid not null,
  number        integer not null,
  title         text   not null,
  description   text,
  priority      smallint not null default 0 check (priority between 0 and 4),
  due_date      date,
  completed_at  timestamptz,
  unique (workspace_id, resource_id),
  unique (project_id, number),
  foreign key (workspace_id, resource_id, resource_kind)
    references resources(workspace_id, id, kind) on delete restrict,
  foreign key (workspace_id, project_id) references projects(workspace_id, resource_id) on delete restrict,
  foreign key (workspace_id, project_id, state_id)
    references task_states(workspace_id, project_id, id) on delete restrict
);
create index tasks_board on tasks(workspace_id, project_id, state_id);

create table task_assignments (
  workspace_id uuid not null,
  task_id      uuid not null,
  member_id    uuid not null,
  assigned_at  timestamptz not null default now(),
  primary key (task_id, member_id),
  foreign key (workspace_id, task_id)   references tasks(workspace_id, resource_id)             on delete restrict,
  foreign key (workspace_id, member_id) references workspace_members(workspace_id, id) on delete restrict
);
create index task_assignments_mine on task_assignments(member_id, task_id);

-- ─────────────────────────────────────────────────────────── 7. 의미 연결

create table relations (
  id               uuid primary key,
  workspace_id     uuid not null,
  source_id        uuid not null,
  target_id        uuid not null,
  kind             text not null check (kind in ('derived_from','related_to','blocks','supersedes')),
  target_revision  integer,                    -- 근거로 삼은 본문 버전
  created_by       uuid not null,
  created_at       timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint relation_no_self check (source_id <> target_id),
  foreign key (workspace_id, source_id)  references resources(workspace_id, id) on delete restrict,
  foreign key (workspace_id, target_id)  references resources(workspace_id, id) on delete restrict,
  foreign key (workspace_id, created_by) references principals(workspace_id, id) on delete restrict
);
create unique index relations_active_edge
  on relations(workspace_id, source_id, target_id, kind) where deleted_at is null;
create index relations_backlink on relations(target_id, kind) where deleted_at is null;

-- ─────────────────────────────────────────────────────────── 8. 변경 처리

create table command_receipts (
  workspace_id   uuid not null,
  actor_id       uuid not null,
  command_id     uuid not null,
  command_name   text not null,
  request_hash   bytea not null,               -- 같은 키 다른 요청 거절용
  result_refs    jsonb not null,
  result_version bigint,
  created_at     timestamptz not null default now(),
  primary key (workspace_id, actor_id, command_id),
  foreign key (workspace_id, actor_id) references principals(workspace_id, id) on delete restrict
);

create table workspace_sync_heads (
  workspace_id  uuid primary key references workspaces(id) on delete restrict,
  last_sequence bigint not null default 0
);

create table sync_changes (
  workspace_id     uuid   not null,
  sequence         bigint not null,
  event_id         uuid   not null,
  resource_id      uuid,
  resource_version bigint,
  change_kind      text   not null check (change_kind in ('upsert','delete','invalidate')),
  acl_epoch        bigint not null,
  occurred_at      timestamptz not null default now(),
  primary key (workspace_id, sequence)
);

create table outbox_events (
  event_id     uuid primary key,
  workspace_id uuid not null,
  resource_id  uuid,
  event_type   text not null,
  schema_version integer not null default 1,
  payload      jsonb not null,
  status       text not null default 'pending' check (status in ('pending','claimed','done','failed')),
  available_at timestamptz not null default now(),
  lease_owner  text,
  lease_until  timestamptz,
  attempts     integer not null default 0,
  command_id   uuid
);
create index outbox_claim on outbox_events(status, available_at, event_id) where status in ('pending','claimed');

create table activities (
  id           uuid primary key,
  workspace_id uuid not null,
  actor_id     uuid not null,
  command_id   uuid,
  action       text not null,
  resource_id  uuid,
  metadata     jsonb not null default '{}'::jsonb,
  occurred_at  timestamptz not null default now(),
  foreign key (workspace_id, actor_id) references principals(workspace_id, id) on delete restrict
);
create index activities_feed on activities(workspace_id, occurred_at desc, id);

-- ─────────────────────────────────────────────────────────── 9. subtype 존재 보장
-- resources 행 하나에는 커밋 시점에 해당 kind 의 subtype 행이 정확히 하나 있어야 한다.
-- 일반 CHECK 는 다른 테이블을 볼 수 없으므로 지연 제약 트리거로 확인한다.
-- kind 를 추가하면 아래 case 에 한 줄을 더해야 한다. 그게 이 방식의 유지 비용이다.

-- 위 함수에서 kind='message' 는 case 에 없어 NULL 포맷 → 오류가 난다. 별도 처리:
create or replace function assert_resource_subtype() returns trigger
language plpgsql as $$
declare
  n integer;
  t text;
begin
  t := case new.kind
         when 'project'      then 'projects'
         when 'channel'      then 'channels'
         when 'conversation' then 'conversations'
         when 'task'         then 'tasks'
         when 'document'     then 'documents'
         when 'decision'     then 'decisions'
         when 'message'      then 'messages'   -- resource_id 로 역참조
         else null
       end;
  if t is null then
    raise exception 'unknown resource kind %', new.kind;
  end if;
  if new.kind = 'message' then
    select count(*) into n from messages where resource_id = new.id;
  else
    execute format('select count(*) from %I where resource_id = $1', t)
      into n using new.id;
  end if;
  if n <> 1 then
    raise exception 'resource % (kind=%) has % subtype rows, expected 1',
      new.id, new.kind, n
      using errcode = 'integrity_constraint_violation';
  end if;
  return null;
end $$;

create constraint trigger resources_require_subtype
  after insert on resources
  deferrable initially deferred
  for each row execute function assert_resource_subtype();

-- ─────────────────────────────────────────────────────────── 10. 메시지 지연 승격
-- 링크 대상이 될 때만 resources 행을 만든다. 반환값은 resource id (= message id).

create or replace function promote_message_to_resource(p_message_id uuid, p_actor uuid)
returns uuid language plpgsql as $$
declare
  m       messages%rowtype;
  scope   uuid;
begin
  select * into m from messages where id = p_message_id for update;
  if not found then
    raise exception 'message % not found', p_message_id;
  end if;
  if m.resource_id is not null then
    return m.resource_id;
  end if;

  -- 원문이 속한 채널의 scope 를 그대로 물려받는다. 링크가 공개 범위를 넓히지 않는다.
  select r.scope_id into scope
    from resources r where r.id = m.channel_id;

  insert into resources (id, workspace_id, kind, scope_id, created_by, created_at)
  values (m.id, m.workspace_id, 'message', scope, m.author_id, m.created_at);

  update messages set resource_id = m.id where id = m.id;
  return m.id;
end $$;

