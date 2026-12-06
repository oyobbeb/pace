do $seed$
declare
  ws constant uuid := '1468de00-0000-4000-8000-000000000001';
  scope constant uuid := '1468de00-0000-4000-8000-000000000002';
  project constant uuid := '1468de00-0000-4000-8000-000000000003';
  channel constant uuid := '1468de00-0000-4000-8000-000000000004';
  thread constant uuid := '1468de00-0000-4000-8000-000000000005';
  doc constant uuid := '1468de00-0000-4000-8000-000000000006';
  actor constant uuid := '1468de00-0000-4000-8000-000000000007';
  state constant uuid := '1468de00-0000-4000-8000-000000000008';
  peer uuid;
  member uuid;
  subject uuid;
  person uuid;
  label text;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  perform pg_advisory_xact_lock(1727013420);
  if exists (select 1 from workspaces where id=ws) then return; end if;
  insert into workspaces (id,name) values (ws,'프로덕트 팀');
  insert into workspace_acl_state (workspace_id) values (ws);
  insert into workspace_sync_heads (workspace_id) values (ws);
  insert into access_scopes (id,workspace_id,kind) values (scope,ws,'workspace');
  foreach label in array array['서윤','지우','도현'] loop
    subject := gen_random_uuid();
    member := gen_random_uuid();
    person := case when label='서윤' then actor else gen_random_uuid() end;
    insert into users(id,auth_issuer,auth_subject,display_name)
      values(subject,'pace-local-demo',subject::text,label);
    insert into workspace_members(id,workspace_id,user_id,role,status)
      values(member,ws,subject,'member','active');
    insert into principals(id,workspace_id,kind,member_id,display_name)
      values(person,ws,'human',member,label);
    insert into scope_grants(workspace_id,scope_id,principal_id,role)
      values(ws,scope,person,'editor');
    if label='지우' then
      peer := person;
      insert into member_leave values(ws,member,today,today+5);
    end if;
  end loop;
  insert into resources(id,workspace_id,kind,scope_id,created_by) values
    (project,ws,'project',scope,actor),(channel,ws,'channel',scope,actor),
    (thread,ws,'conversation',scope,actor),(doc,ws,'document',scope,actor);
  insert into projects(resource_id,workspace_id,key,name) values(project,ws,'PACE','가입 경험 개선');
  insert into channels(resource_id,workspace_id,project_id,name,last_sequence)
    values(channel,ws,project,'제품 개발',2);
  insert into conversations(resource_id,workspace_id,channel_id,title)
    values(thread,ws,channel,'가입 화면 개선');
  insert into documents(resource_id,workspace_id,title,body)
    values(doc,ws,'가입 화면 문구 가이드','가입 버튼에는 누른 뒤 일어날 일을 적습니다. 첫 화면의 기본 버튼은 “워크스페이스 만들기”로 통일합니다. 검토할 때 모바일 한 줄 표시와 스크린 리더에서 읽히는 이름을 확인해 주세요.');
  insert into task_states(id,workspace_id,project_id,name,category,sort_order)
    values(state,ws,project,'할 일','backlog',1);
  insert into project_counters(workspace_id,project_id) values(ws,project);
  insert into messages(id,workspace_id,channel_id,conversation_id,author_id,client_message_id,channel_sequence,body)
    values(gen_random_uuid(),ws,channel,thread,actor,'onboarding-1',1,'테스트에서 가입 버튼을 누르면 어디로 가는지 모르겠다는 피드백이 있었어요.'),
          (gen_random_uuid(),ws,channel,thread,peer,'onboarding-2',2,'가입 화면 문구 가이드에 맞춰 버튼을 “워크스페이스 만들기”로 바꿔 주세요. 모바일에서도 한 줄로 보이면 좋겠어요.');
end
$seed$;
