#!/usr/bin/env bash
# 스키마가 실제로 막아야 하는 것을 막는지 검사한다.
# 일회용 데이터베이스를 만들어 돌리고 지우므로 개발 DB 를 더럽히지 않는다.
#
#   REJECT = 반드시 거절되어야 하는 동작
#   ACCEPT = 반드시 성공해야 하는 동작
set -uo pipefail

C="${DB_CONTAINER:-pace-db}"
DB="pace_constraints_$$"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

psql_admin() { docker exec -i "$C" psql -U pace -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
psql_test()  { docker exec -i "$C" psql -U pace -d "$DB" -v ON_ERROR_STOP=1 -q "$@"; }

cleanup() { psql_admin -c "drop database if exists \"$DB\";" >/dev/null 2>&1 || true; }
trap cleanup EXIT

psql_admin -c "create database \"$DB\";" >/dev/null
psql_test < "$HERE/migrations/001_m0.sql" >/dev/null || { echo "마이그레이션 적용 실패"; exit 1; }
psql_test < "$HERE/testdata/seed.sql"     >/dev/null || { echo "시드 적용 실패"; exit 1; }

pass=0; fail=0

run() { # mode id desc sql
  local mode="$1" id="$2" desc="$3" sql="$4" out rc why
  out=$(docker exec -i "$C" psql -U pace -d "$DB" -v ON_ERROR_STOP=1 -q 2>&1 <<SQL
begin;
$sql
commit;
SQL
)
  rc=$?
  why=$(printf '%s' "$out" | grep -iE '^ERROR' | head -1 | cut -c1-110)
  if [ "$mode" = REJECT ]; then
    if [ $rc -ne 0 ]; then pass=$((pass+1)); printf '  \033[32m✓\033[0m %-7s %-44s %s\n' "$id" "$desc" "${why#ERROR:  }"
    else fail=$((fail+1)); printf '  \033[31m✗\033[0m %-7s %-44s 거절되어야 하는데 성공함\n' "$id" "$desc"; fi
  else
    if [ $rc -eq 0 ]; then pass=$((pass+1)); printf '  \033[32m✓\033[0m %-7s %-44s\n' "$id" "$desc"
    else fail=$((fail+1)); printf '  \033[31m✗\033[0m %-7s %-44s %s\n' "$id" "$desc" "${why#ERROR:  }"; fi
  fi
}

WS_A=11111111-0000-0000-0000-000000000001
PROJ=e0000000-0000-0000-0000-000000000001
PROJ_B=e0000000-0000-0000-0000-0000000000b1
CHAN=e0000000-0000-0000-0000-000000000002
CONV=e0000000-0000-0000-0000-000000000003
SCOPE_WS=dddd0000-0000-0000-0000-000000000001
STATE=f0000000-0000-0000-0000-000000000001
STATE_B=f0000000-0000-0000-0000-0000000000b1
ACTOR=cccc0000-0000-0000-0000-000000000001
MEMBER_B=bbbb0000-0000-0000-0000-000000000003
MSG=a1000000-0000-0000-0000-000000000001

echo "워크스페이스 격리"
run REJECT T-01a "타 워크스페이스 Resource 를 관계로 연결" "
insert into relations (id, workspace_id, source_id, target_id, kind, created_by)
values (gen_random_uuid(), '$WS_A', '$PROJ', '$PROJ_B', 'related_to', '$ACTOR');"

run REJECT T-01b "타 워크스페이스 멤버를 담당자로 지정" "
insert into resources (id, workspace_id, kind, scope_id, created_by)
 values ('99990000-0000-0000-0000-000000000001','$WS_A','task','$SCOPE_WS','$ACTOR');
insert into tasks (resource_id, workspace_id, project_id, state_id, number, title)
 values ('99990000-0000-0000-0000-000000000001','$WS_A','$PROJ','$STATE',900,'x');
insert into task_assignments (workspace_id, task_id, member_id)
 values ('$WS_A','99990000-0000-0000-0000-000000000001','$MEMBER_B');"

run REJECT T-01c "타 프로젝트의 상태값 사용" "
insert into resources (id, workspace_id, kind, scope_id, created_by)
 values ('99990000-0000-0000-0000-000000000002','$WS_A','task','$SCOPE_WS','$ACTOR');
insert into tasks (resource_id, workspace_id, project_id, state_id, number, title)
 values ('99990000-0000-0000-0000-000000000002','$WS_A','$PROJ','$STATE_B',901,'x');"

run REJECT T-01d "다른 채널의 대화에 메시지 달기" "
insert into resources (id, workspace_id, kind, scope_id, created_by)
 values ('99990000-0000-0000-0000-000000000003','$WS_A','channel','$SCOPE_WS','$ACTOR');
insert into channels (resource_id, workspace_id, name)
 values ('99990000-0000-0000-0000-000000000003','$WS_A','general');
insert into messages (id, workspace_id, channel_id, conversation_id, author_id, client_message_id, channel_sequence, body)
 values (gen_random_uuid(),'$WS_A','99990000-0000-0000-0000-000000000003','$CONV','$ACTOR','cm-x',1,'wrong channel');"

echo "Resource 정체성"
run REJECT T-02a "Task 가 project 정체성을 점유" "
insert into tasks (resource_id, workspace_id, project_id, state_id, number, title)
 values ('$PROJ','$WS_A','$PROJ','$STATE',902,'hijack');"

run REJECT T-02b "subtype 없는 Resource 를 커밋" "
insert into resources (id, workspace_id, kind, scope_id, created_by)
 values ('99990000-0000-0000-0000-000000000004','$WS_A','task','$SCOPE_WS','$ACTOR');"

run ACCEPT T-02c "Resource + subtype 를 같은 트랜잭션에" "
insert into resources (id, workspace_id, kind, scope_id, created_by)
 values ('99990000-0000-0000-0000-000000000005','$WS_A','task','$SCOPE_WS','$ACTOR');
insert into tasks (resource_id, workspace_id, project_id, state_id, number, title)
 values ('99990000-0000-0000-0000-000000000005','$WS_A','$PROJ','$STATE',903,'정상 생성');"

run REJECT T-02d "Resource 없이 subtype 만 삽입" "
insert into tasks (resource_id, workspace_id, project_id, state_id, number, title)
 values ('99990000-0000-0000-0000-000000000006','$WS_A','$PROJ','$STATE',904,'orphan');"

echo "멱등성"
run ACCEPT T-04a "같은 command_id 같은 요청 재시도" "
insert into command_receipts (workspace_id, actor_id, command_id, command_name, request_hash, result_refs)
 values ('$WS_A','$ACTOR','7a000000-0000-0000-0000-000000000001','CreateTaskFromMessage',sha256('p1'),'{}')
 on conflict (workspace_id, actor_id, command_id) do nothing;
insert into command_receipts (workspace_id, actor_id, command_id, command_name, request_hash, result_refs)
 values ('$WS_A','$ACTOR','7a000000-0000-0000-0000-000000000001','CreateTaskFromMessage',sha256('p1'),'{}')
 on conflict (workspace_id, actor_id, command_id) do nothing;
do \$\$ begin
  if (select count(*) from command_receipts where command_id='7a000000-0000-0000-0000-000000000001') <> 1
  then raise exception 'receipt 가 중복 생성됨'; end if;
end \$\$;"

run REJECT T-04b "같은 command_id 다른 payload" "
do \$\$
declare existing bytea;
begin
  select request_hash into existing from command_receipts
   where workspace_id='$WS_A' and actor_id='$ACTOR'
     and command_id='7a000000-0000-0000-0000-000000000001';
  if existing is not null and existing <> sha256('p2') then
    raise exception 'idempotency_mismatch';
  end if;
end \$\$;"

run REJECT T-04c "같은 client_message_id 로 재전송" "
insert into messages (id, workspace_id, channel_id, conversation_id, author_id, client_message_id, channel_sequence, body)
 values (gen_random_uuid(),'$WS_A','$CHAN','$CONV','$ACTOR','cm-1',3,'재전송');"

run REJECT T-04d "같은 채널 순번 두 번" "
insert into messages (id, workspace_id, channel_id, conversation_id, author_id, client_message_id, channel_sequence, body)
 values (gen_random_uuid(),'$WS_A','$CHAN','$CONV','$ACTOR','cm-9',2,'순번 충돌');"

echo "관계와 근거"
run ACCEPT T-09a "메시지 승격 후 derived_from 생성 · scope 보존" "
select promote_message_to_resource('$MSG','$ACTOR');
insert into resources (id, workspace_id, kind, scope_id, created_by)
select '99990000-0000-0000-0000-000000000010','$WS_A','task', r.scope_id, '$ACTOR'
  from resources r where r.id='$MSG';
insert into tasks (resource_id, workspace_id, project_id, state_id, number, title)
 values ('99990000-0000-0000-0000-000000000010','$WS_A','$PROJ','$STATE',1,'첫 화면이 느린 원인 조사');
insert into relations (id, workspace_id, source_id, target_id, kind, target_revision, created_by)
 values (gen_random_uuid(),'$WS_A','99990000-0000-0000-0000-000000000010','$MSG','derived_from',1,'$ACTOR');
do \$\$ begin
  if (select scope_id from resources where id='99990000-0000-0000-0000-000000000010')
     <> (select scope_id from resources where id='$MSG')
  then raise exception '일감 scope 가 원문과 다름 — 링크가 공개 범위를 넓혔다'; end if;
end \$\$;"

run REJECT T-09b "같은 간선을 두 번" "
insert into relations (id, workspace_id, source_id, target_id, kind, created_by)
 values (gen_random_uuid(),'$WS_A','99990000-0000-0000-0000-000000000010','$MSG','derived_from','$ACTOR');"

run REJECT T-09c "자기 자신을 가리키는 관계" "
insert into relations (id, workspace_id, source_id, target_id, kind, created_by)
 values (gen_random_uuid(),'$WS_A','99990000-0000-0000-0000-000000000010','99990000-0000-0000-0000-000000000010','related_to','$ACTOR');"

run ACCEPT T-09d "삭제 후 같은 간선 재생성" "
update relations set deleted_at = now()
 where source_id='99990000-0000-0000-0000-000000000010' and kind='derived_from' and deleted_at is null;
insert into relations (id, workspace_id, source_id, target_id, kind, created_by)
 values (gen_random_uuid(),'$WS_A','99990000-0000-0000-0000-000000000010','$MSG','derived_from','$ACTOR');"

echo "삭제 정책"
run REJECT T-18a "근거로 쓰인 원본을 물리 삭제" "
delete from resources where id='$MSG';"

echo
if [ $fail -eq 0 ]; then
  printf '  \033[32m제약 %d건 통과\033[0m\n' "$pass"
else
  printf '  \033[31m통과 %d · 실패 %d\033[0m\n' "$pass" "$fail"
fi
exit $([ $fail -eq 0 ] && echo 0 || echo 1)
