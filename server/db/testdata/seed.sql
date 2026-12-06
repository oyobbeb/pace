-- 두 워크스페이스(A, B)를 만든다. 격리 테스트가 목적이므로 B 도 완전히 채운다.
set client_min_messages = warning;

-- workspace A
insert into workspaces (id, name) values
  ('11111111-0000-0000-0000-000000000001', 'Acme'),
  ('22222222-0000-0000-0000-000000000002', 'Other Co');

insert into workspace_acl_state (workspace_id, epoch) values
  ('11111111-0000-0000-0000-000000000001', 1),
  ('22222222-0000-0000-0000-000000000002', 1);

insert into workspace_sync_heads (workspace_id, last_sequence) values
  ('11111111-0000-0000-0000-000000000001', 0),
  ('22222222-0000-0000-0000-000000000002', 0);

insert into users (id, auth_issuer, auth_subject, email, display_name) values
  ('aaaa0000-0000-0000-0000-000000000001', 'local', 'yeongbin', 'yb@example.com', '영빈'),
  ('aaaa0000-0000-0000-0000-000000000002', 'local', 'minsoo',   'ms@example.com', '민수'),
  ('aaaa0000-0000-0000-0000-000000000003', 'local', 'outsider', 'x@other.co',     'Outsider');

insert into workspace_members (id, workspace_id, user_id, role, status) values
  ('bbbb0000-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'aaaa0000-0000-0000-0000-000000000001', 'owner',  'active'),
  ('bbbb0000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'aaaa0000-0000-0000-0000-000000000002', 'member', 'active'),
  ('bbbb0000-0000-0000-0000-000000000003', '22222222-0000-0000-0000-000000000002', 'aaaa0000-0000-0000-0000-000000000003', 'owner',  'active');

insert into principals (id, workspace_id, kind, member_id, display_name) values
  ('cccc0000-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'human',   'bbbb0000-0000-0000-0000-000000000001', '영빈'),
  ('cccc0000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'human',   'bbbb0000-0000-0000-0000-000000000002', '민수'),
  ('cccc0000-0000-0000-0000-000000000009', '11111111-0000-0000-0000-000000000001', 'service', null,                                   'claude-agent'),
  ('cccc0000-0000-0000-0000-000000000003', '22222222-0000-0000-0000-000000000002', 'human',   'bbbb0000-0000-0000-0000-000000000003', 'Outsider');

insert into access_scopes (id, workspace_id, kind) values
  ('dddd0000-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'workspace'),
  ('dddd0000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'channel'),   -- 비공개 채널
  ('dddd0000-0000-0000-0000-000000000003', '22222222-0000-0000-0000-000000000002', 'workspace');

insert into scope_grants (workspace_id, scope_id, principal_id, role) values
  ('11111111-0000-0000-0000-000000000001', 'dddd0000-0000-0000-0000-000000000001', 'cccc0000-0000-0000-0000-000000000001', 'manager'),
  ('11111111-0000-0000-0000-000000000001', 'dddd0000-0000-0000-0000-000000000002', 'cccc0000-0000-0000-0000-000000000001', 'manager'),
  ('22222222-0000-0000-0000-000000000002', 'dddd0000-0000-0000-0000-000000000003', 'cccc0000-0000-0000-0000-000000000003', 'manager');

-- project (A) — resource + subtype 를 같은 트랜잭션에서
begin;
insert into resources (id, workspace_id, kind, scope_id, created_by) values
  ('e0000000-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'project', 'dddd0000-0000-0000-0000-000000000001', 'cccc0000-0000-0000-0000-000000000001');
insert into projects (resource_id, workspace_id, key, name) values
  ('e0000000-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'WEB', '웹사이트 개편');
insert into project_counters (workspace_id, project_id) values
  ('11111111-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001');
commit;

insert into task_states (id, workspace_id, project_id, name, category, sort_order) values
  ('f0000000-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'Todo',        'backlog', 1),
  ('f0000000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'In Progress', 'active',  2),
  ('f0000000-0000-0000-0000-000000000003', '11111111-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'Done',        'done',    3);

-- 비공개 채널 (A) — scope 는 channel scope
begin;
insert into resources (id, workspace_id, kind, scope_id, created_by) values
  ('e0000000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'channel', 'dddd0000-0000-0000-0000-000000000002', 'cccc0000-0000-0000-0000-000000000001');
insert into channels (resource_id, workspace_id, project_id, name) values
  ('e0000000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'web');
commit;

-- conversation (A)
begin;
insert into resources (id, workspace_id, kind, scope_id, created_by) values
  ('e0000000-0000-0000-0000-000000000003', '11111111-0000-0000-0000-000000000001', 'conversation', 'dddd0000-0000-0000-0000-000000000002', 'cccc0000-0000-0000-0000-000000000001');
insert into conversations (resource_id, workspace_id, channel_id) values
  ('e0000000-0000-0000-0000-000000000003', '11111111-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002');
commit;

-- 메시지 두 건. Resource 없이 들어간다.
insert into messages (id, workspace_id, channel_id, conversation_id, author_id, client_message_id, channel_sequence, body) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000003', 'cccc0000-0000-0000-0000-000000000001', 'cm-1', 1, '첫 화면이 느리게 뜨는 원인 조사해야 할 듯'),
  ('a1000000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000003', 'cccc0000-0000-0000-0000-000000000002', 'cm-2', 2, '큰 이미지 때문일 가능성이 높습니다');
update channels set last_sequence = 2 where resource_id = 'e0000000-0000-0000-0000-000000000002';

-- workspace B 의 프로젝트/채널/상태 (격리 테스트용)
begin;
insert into resources (id, workspace_id, kind, scope_id, created_by) values
  ('e0000000-0000-0000-0000-0000000000b1', '22222222-0000-0000-0000-000000000002', 'project', 'dddd0000-0000-0000-0000-000000000003', 'cccc0000-0000-0000-0000-000000000003');
insert into projects (resource_id, workspace_id, key, name) values
  ('e0000000-0000-0000-0000-0000000000b1', '22222222-0000-0000-0000-000000000002', 'OTH', 'Other project');
insert into project_counters (workspace_id, project_id) values
  ('22222222-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-0000000000b1');
commit;

insert into task_states (id, workspace_id, project_id, name, category, sort_order) values
  ('f0000000-0000-0000-0000-0000000000b1', '22222222-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-0000000000b1', 'Todo', 'backlog', 1);
