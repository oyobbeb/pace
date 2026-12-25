# PACE

**People · Availability · Conversations · Execution** — 대화·문서·결정·일감·일정·사람의 상태가
하나의 워크스페이스 위에서 연결되는 셀프호스트 협업 제품.

> 내부 작업 코드네임이다. 공개 제품명은 아직 정하지 않았다.
> 라이선스도 아직 적용하지 않았다 ([ADR-0003](../architecture-visualization/docs/adr/0003-permissive-open-source-distribution.md) 은 Apache-2.0 을 제안 중이며 `Proposed` 상태다).

로컬 데모에서 대화의 메시지를 일감으로 만들고, 담당자의 휴가와 마감일을 확인해 인계할 수 있다.
일감을 열면 원문과 연결 문서를 다시 볼 수 있다. 시연용 팀과 실제 변경 사항은 PostgreSQL에 저장된다.

## macOS 앱

PACE 데스크톱은 macOS 13.3 이상의 시스템 웹뷰(WKWebView)에서 동작한다.
`make desktop`은 현재 Mac의 CPU용 앱과 DMG를 `desktop/dist/`에 만든다. 빌드에는 Swift 6를 포함한 Xcode Command Line Tools, Node.js 24 이상, pnpm이 필요하다.
DMG를 열어 Pace를 Applications로 드래그한 뒤 실행한다. 이 로컬 빌드에는 ad-hoc 서명이 적용된다.

앱은 대화 화면을 번들에서 열고 아래의 로컬 데모 서버(127.0.0.1:8080)에 연결한다. 한글 서체 Pretendard를 앱에 함께 담아 오프라인에서도 같은 글꼴로 표시한다.
팀 대화에서 메시지의 **업무로 만들기**를 선택하면 같은 창에서 원문을 보면서 담당자와 마감일을 지정할 수 있다.

## 로컬 데모 서버

Go 1.25 이상, Node.js 24 이상, pnpm, Docker Compose가 필요하다. 처음 실행할 때 저장소 루트에서
`.env.example`을 `.env`로 복사한 다음 실행한다.

```sh
make demo
```

서버가 준비되면 Pace 앱을 연다. 웹 개발 중에는 http://127.0.0.1:8080 에서도 동작을 확인할 수 있다.
팀원에게 휴가를 등록하고, 메시지에서 일감을 만들어 마감일과 휴가를 겹치게 지정해 본다.
일감 상세에서 담당자를 바꾼 뒤 페이지를 새로 열어 원문, 문서, 담당자가 유지되는지 확인할 수 있다.

이 실행 모드는 하나의 시연용 사용자로 동작하며 루프백 주소에서만 열린다.
`pace serve`와 `pace migrate`는 데모 데이터를 만들지 않는다.
팀 로그인과 권한이 필요한 운영 배포는 아래 M0 단계에 남아 있다.

## 서버·웹 개별 개발

```bash
cp .env.example .env
docker compose up -d          # Postgres 17
make migrate                  # 스키마 적용 + 제약 테스트 17건
make test                     # Go 테스트 (멱등성·잠금 순서)
make dev-server               # :8080/healthz
make dev-web                  # :5173, 인계 API는 pace demo에서 제공
```

## 저장소 배치

```
server/     Go. go.mod 가 여기 산다
  cmd/pace/           단일 바이너리 — serve | worker | migrate
  internal/
    command/          ★ 모든 쓰기의 유일한 통로
    store/            트랜잭션 핸들. 스스로 커넥션을 열지 않는다
    api/rest/         인증 콜백 · 헬스체크
    config/
  graphql/            schema.graphql — web 이 상대경로로 읽는 계약
  sync/               WS 메시지 스키마
  db/migrations/      순서 있는 SQL. 바이너리에 go:embed 로 들어간다

apps/
  web/                React + TypeScript + Vite. 데스크톱과 웹 개발 화면

packages/
  tokens/             디자인 토큰. src/ 의 DTCG JSON 이 원본이다
    build.mjs           원본 → generated/ 의 CSS 변수·유리 클래스와 Tailwind 연결
    generated/          커밋하지 않는다. pnpm install 이 만들고, 원본을 고친 뒤에는
                        pnpm --filter @pace/tokens build 로 다시 만든다
  ui/                 React 컴포넌트. 빌드하지 않고 TypeScript 원본을 그대로 쓴다
    src/                @pace/ui/button 처럼 컴포넌트마다 경로가 하나다. 스토리가 문서이자 테스트다
      styles.css          앱이 한 번 import 한다. Tailwind, 토큰, 글꼴이 들어 있다
      foundations/        색과 글자 페이지
    .storybook/         Storybook 설정과 문서 틀. assertions.ts 는 스토리가 함께 쓰는 검사다
    tests/              빌드한 Storybook 을 Playwright 로 연다. 서버를 띄우지 않는다
      screenshots.spec.ts 모든 스토리의 모습을 기준 이미지와 비교한다. make screenshots-check 로
                        돌리고, 일부러 바꿨으면 make screenshots 로 기준을 다시 찍는다

desktop/    Swift AppKit + WKWebView, 앱 번들·DMG 패키징

scripts/
  check-raw-values.mjs  원시 색, 임의 값, 직접 쓴 backdrop-filter 를 막는다

package.json, pnpm-workspace.yaml, pnpm-lock.yaml
            pnpm workspace. apps/ 와 packages/ 아래 패키지를 묶는다
.oxlintrc.json
            패키지 사이의 import 방향과 Tailwind 에 없는 클래스를 검사한다
```

Rust 협업 엔진은 필요할 때 별도 디렉터리에 추가한다.

```
crates/     Rust CRDT — Cargo.toml 도 crates/ 안에 둔다 (루트를 안 건드린다)
```

이 결정의 근거는 참고 오픈소스 12개의 실제 배치를 떠서 비교한 결과다.
최상위 중립 `contracts/` 를 둔 저장소가 0개였기 때문에 계약은 `server/graphql/` 에 두었다.

## 쓰기는 통로 하나

GraphQL 뮤테이션, 메시지 액션, AI 도구, 워커, CLI 가 전부 `command.Run` 을 지난다.
잠금 순서·멱등성·Outbox·sync 순번을 이 함수가 소유하고, 명령마다 다른 것은 핸들러 한 조각뿐이다.

```
① command_receipts 조회 — 같은 command_id 면 저장된 결과 반환
② workspace_acl_state       FOR SHARE
③ workspace_sync_heads      FOR UPDATE      ← 순번을 커밋 순서에 묶는다
④ 핸들러                    도메인 규칙 + typed 쓰기
⑤ receipt · activity · outbox · sync_changes 일괄 기록
   커밋
```

`store` 는 트랜잭션 핸들만 받는다. 스스로 커넥션을 열지 않으므로 `command.Run` 밖에서는 쓸 수 없다.

## 스키마

`server/db/migrations/001_m0.sql` 은 Postgres 17 에서 실행 검증했다.
`make migrate` 가 적용 후 제약 테스트 17건을 돌린다. 이 중 하나라도 깨지면 마이그레이션이 실패한다.

| 묶음 | 검사하는 것 |
|---|---|
| 워크스페이스 격리 4건 | 타 워크스페이스의 Resource·멤버·상태값·대화를 연결할 수 없다 |
| Resource 정체성 4건 | Task 가 Document 정체성을 쓸 수 없고, subtype 없는 Resource 는 커밋되지 않는다 |
| 멱등성 4건 | 같은 command_id 재시도는 같은 결과, 다른 payload 는 오류 |
| 관계·근거 4건 | 링크가 공개 범위를 넓히지 않는다. 중복 간선·자기 참조 불가 |
| 삭제 정책 1건 | 근거로 쓰인 원본은 물리 삭제되지 않는다 |

## 이름 바꾸기

Go 모듈 경로에 임시 이름이 들어 있다. 공개 이름이 정해지면 한 번에 바꾼다.

```bash
make rename MODULE=github.com/<org>/<name>
```

## 정식 다중 사용자 모드에서 다음에 할 일

M0 를 닫으려면 순서대로 여덟 단계다. 지금은 1~2번까지 와 있다.

1. ~~마이그레이션과 제약 테스트~~
2. ~~`command.Run` 과 receipt~~
3. 계약 왕복 — GraphQL·WS codegen. 여기서 Ent 가 3열 복합 FK 를 표현하는지 확인한다
4. 인증과 공간 — C-01~03
5. 메시지 — C-04 · C-15
6. 일감 — C-05 · C-06
7. 권한 회수 — C-14
8. 복구 — 단절 · 워커 lease 만료 · 오래된 cursor
