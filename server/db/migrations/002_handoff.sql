create table documents (
  resource_id uuid primary key,
  workspace_id uuid not null,
  resource_kind text not null default 'document' check (resource_kind = 'document'),
  title text not null,
  body text not null,
  foreign key (workspace_id, resource_id, resource_kind)
    references resources(workspace_id, id, kind) on delete restrict
);

-- The handoff board records one announced leave interval per member.
create table member_leave (
  workspace_id uuid not null,
  member_id uuid not null primary key,
  away_from date not null,
  away_until date not null check (away_until >= away_from),
  foreign key (workspace_id, member_id)
    references workspace_members(workspace_id, id) on delete restrict
);
