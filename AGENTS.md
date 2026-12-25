# PACE 작업 규칙

**화면에 창을 띄우지 않는다.** 앱을 실행하거나 `open`을 쓰지 않는다. 브라우저는 `playwright install --only-shell`로 받은 것만 쓰고 늘 headless다.

## 명령

- `make check`: 서버와 웹 검사 전부. 서버 테스트에 Docker가 필요하다. DB 볼륨을 새로 만들었으면 `make migrate`를 먼저 돌린다. 웹만 볼 때는 `make check-ui`
- `make check-violations`: 규칙마다 일부러 어긴 예(`packages/ui/fixtures/`)를 넣어, 검사가 맞는 이유로 잡는지 본다. 규칙을 더하면 어긴 예도 더한다
- `pnpm --filter @pace/ui exec playwright install --only-shell chromium webkit`: 위의 검사들이 쓰는 브라우저. 처음 한 번과 Playwright 버전을 올린 뒤에 받는다
- `pnpm --filter @pace/ui test`: 스토리를 라이트와 다크로, Chromium과 WebKit에서 돌린다
- `pnpm --filter @pace/ui test:behavior`: Storybook을 빌드해, 유리를 꺼야 할 때 꺼지는지 두 브라우저에서 본다
- `pnpm --filter @pace/ui storybook`: 스토리를 http://localhost:6006 에 띄운다. 창은 열지 않는다
- `make screenshots-check`: 모든 스토리의 라이트와 다크를 기준 이미지와 비교한다. Docker가 필요하다. 꺼져 있으면 스스로 켜지 말고 사용자에게 알린다
- `make screenshots`: 기준 이미지를 다시 찍는다. 바뀐 이미지를 눈으로 보고 같은 커밋에 넣는다. Mac에서 바로 찍은 이미지는 글자 모양이 달라 커밋하지 않는다
- `make demo`: 데모 서버를 http://127.0.0.1:8080 에 띄운다. Docker가 필요하다

## 디자인 시스템 규칙

- 의존 방향은 토큰 ← UI ← 앱이다
- 앱과 UI는 원시 색과 임의 값을 쓰지 않는다. 색이 아닌 글자가 걸리면 `raw-value-ok -- 이유` 주석을 단다
- 반투명한 색(`bg-accent/50`)과 `opacity-50`을 쓰지 않는다. 스타일 객체에 글자 크기, 굵기, 투명도를 숫자로 적지 않는다. 투명도 0과 1은 된다
- 클래스를 담는 상수는 대문자 이름에 문자열 그대로 적는다(`BASE`). oxlint는 소문자 이름과 `.join()` 안을 보지 못한다. 클래스가 아닌 문자열은 소문자 이름에 담는다
- `backdrop-filter`에는 `var()`와 `url()`을 넣지 않는다. 유리 클래스에 `corner-shape`를 쓰지 않는다
- 유리 요소에 `outline-*` 클래스를 쓰지 않는다. 유리의 투명한 윤곽선이 대비 증가와 강제 색에서 테두리가 된다
- 유리 위에서 고를 수 있는 행에는 `row` 클래스를 단다. 그래야 고른 행의 흐린 글자가 진해진다. 스토리에서 `expectRowInk`로 확인한다
- 컴포넌트 props에 `className`과 `style`이 없다
- 앱은 `@pace/ui/이름`으로만 가져온다. `packages/ui`의 파일 경로로 가져오지 않는다
- 대비는 글자 4.5:1, 아이콘·컨트롤 테두리·초점 링 3:1. 누를 수 있는 것은 24×24px 이상
- 테두리만으로 알아보는 컨트롤(TextField, Checkbox, Select)은 `border-strong`을 쓴다. secondary 버튼은 글자로 알아보므로 `border-default`(약 1.7:1)여도 된다
- 한글이 들어가는 글자는 12px 이상. 굵기는 400, 500, 600만. 줄바꿈은 `keep-all`
- 브라우저 하한은 Safari 16.4, Chrome 111, Firefox 128. 데스크톱 앱은 macOS 13.3 이상
- `apps/web`의 화면 코드와 의존성 버전은 고치지 않는다. 앱 셸 설계에서 새로 만든다

## 컴포넌트를 더할 때

1. 스토리를 먼저 쓴다. `parameters.pace`에 문서를, `play`에 키보드 흐름을 적는다. 본보기는 `packages/ui/src/menu/`
2. 컴포넌트를 만들고 `packages/ui/package.json`의 `exports`와 `src/exports.test-d.ts`의 목록에 더한 뒤 `make check-ui`를 돌린다
3. `make screenshots`로 기준 이미지를 찍어 함께 커밋한다

## 컴포넌트를 폐기할 때

- 컴포넌트에 `@deprecated` 주석을 달고, 스토리의 `status`를 `deprecated`로 바꾼다
- `.oxlintrc.json`의 `apps/**` `patterns`에 한 줄을 더한다: `{ "group": ["@pace/ui/이름"], "message": "대신 쓸 것" }`

## 기계가 잡지 않는 규칙

컴포넌트를 `ready`로 올릴 때 사람이 본다.

- 유리 위에서 상태가 바뀌는 행에 파란 글자나 상태 색 글자를 두지 않는다. 두려면 Menu의 `danger`처럼 불투명한 바탕을 깐다
- 동시에 흐리는 면은 셋까지다
- 색만으로 뜻을 전하지 않는다
- 컨트롤 테두리나 아이콘처럼 글자가 아닌 것의 대비. 토큰 검사는 `rules.json`의 `pairs`에 적은 쌍만 본다
- 홀로 떨어진 24px보다 작은 버튼. axe는 다른 누를 것이 가까이 있을 때만 잡는다
- 입력란에 적힌 글자와 placeholder의 크기와 굵기
- `row` 클래스를 빠뜨린 행. 스토리가 `expectRowInk`를 부를 때만 잡힌다
- 유리의 윤곽선 색을 바꾸는 클래스(`outline-focus`). 검사는 윤곽선이 실선인지만 본다
- 소문자 상수에 담은 클래스, `keep-all`을 푸는 클래스(`break-all`), 브라우저 하한에서의 모습
- 스토리에 나오지 않는 앱 화면. 접근성, 크기, 굵기는 스토리에서만 잰다

## 버전 관리

- GitButler(`but`)로 한다. 메시지는 `type(scope): 한글 요약`. 푸시와 PR은 요청받았을 때만 한다
- 커밋하지 않는 것: `packages/tokens/generated/`, `.superpowers/`, `research_notes/`, `reports/`

## 읽을 곳

- 설계: `docs/superpowers/specs/2026-12-25-design-system-design.md`
- 유리 재질의 값과 쓰는 자리: `research_notes/글래스 재질/glass_spec.md`(커밋하지 않는 작업 메모라 받은 저장소에는 없을 수 있다)
