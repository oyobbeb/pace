# 디자인 시스템 바탕(0~2단계) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 토큰 원본에서 CSS를 만들고, 규칙 위반을 CI가 잡는 상태에서 Button과 Menu를 완성한다.

**Architecture:** 루트 pnpm workspace에 `packages/tokens`(DTCG JSON → CSS)와 `packages/ui`(Base UI 위의 React 컴포넌트)를 둔다. 컴포넌트는 토큰이 만든 CSS 변수만 쓰고, 스토리 하나가 문서이자 테스트이자 스크린샷 대상이 된다. 지금의 `web/`은 `apps/web/`으로 옮기기만 한다.

**Tech Stack:** Node 24+, pnpm 11.4.0, TypeScript 7.1.2, React 19.3.1, Base UI 1.10.0, lucide-react 1.96.0, Tailwind 4.3.5, Vite 8.4.6, Storybook 11.1.0, Vitest 5.1.2, Playwright 1.66.1, oxlint 1.99.0, Python 3 표준 라이브러리

**Spec:** `docs/superpowers/specs/2026-12-25-design-system-design.md`

## 이 계획의 범위

스펙 11장의 0, 1, 2단계다. 나머지는 여기서 만든 틀 위에 따로 쓴다.

- 다음 계획: 3단계(나머지 컴포넌트 18개), 4단계(Figma 플러그인, 바뀐 CSS 변수를 PR에 보여 주는 일)
- 앱 셸 설계로 넘김: `data-theme`을 첫 화면 전에 넣는 `<head>` 스크립트(6.2). 지금은 넣을 앱이 없다. Storybook은 스스로 넣는다
- 저장소를 공개할 때: `LICENSE` 파일

스펙과 다르게 하는 것 세 가지. 임시 폴더에서 시험해 보고 정했다.

1. **ESLint 대신 oxlint.** typescript-eslint가 TypeScript 7을 지원하지 않는다(6.1 미만만). oxlint에 같은 이름의 `no-restricted-imports`가 있고, 없는 클래스는 `eslint-plugin-better-tailwindcss`를 oxlint에 붙여 잡는다.
2. **axe에서 `[data-base-ui-focus-guard]`를 뺀다.** Base UI가 WebKit에서만 이 요소에 `role="button"`을 달아, 이름 없는 버튼으로 걸린다. 화면에 없는 초점 가드다.
3. **스토리 문서 항목은 파일을 읽는 스크립트가 아니라 스토리를 돌릴 때 검사한다.** TSX를 해석할 필요가 없다.

## Global Constraints

- 브라우저 하한: Safari 16.4, Chrome 111, Firefox 128. 데스크톱 앱 최소 macOS 13.3
- `apps/web`의 화면 코드는 고치지 않는다. 의존성 버전도 그대로 둔다(React 19.3.0, Vite 7.3.6, TypeScript 5.9.3)
- 의존 방향: 토큰 ← UI ← 앱
- 앱과 UI는 원시 색과 임의 값을 쓰지 않는다. `backdrop-filter`에는 `var()`와 `url()`을 넣지 않고, 유리 클래스에 `corner-shape`를 쓰지 않는다
- 컴포넌트 props에 `className`과 `style`이 없다
- 글자 4.5:1, 아이콘·컨트롤 테두리·초점 링 3:1. 누를 수 있는 것은 24×24px 이상
- 한글이 들어가는 글자는 12px 이상. 굵기는 400, 500, 600만. 줄바꿈은 `keep-all`
- 토큰 생성 파일(`packages/tokens/generated/`)은 커밋하지 않는다
- **화면에 창을 띄우지 않는다.** 브라우저는 `playwright install --only-shell`로 받은 것만 쓰고 늘 headless다. 앱을 실행하거나 `open`을 쓰지 않는다
- 버전 관리는 GitButler(`but`)로 한다. 브랜치 `design-system-foundation`, 메시지는 `type(scope): 한글 요약`, 끝 줄 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. 푸시와 PR은 하지 않는다
- `.superpowers/`, `research_notes/`, `reports/`는 이 계획의 커밋에 넣지 않는다

## Review Focus

스펙이 말하지 않았지만 쓰는 사람이 부딪히기 쉬운 것이다. 각 줄의 테스트는 괄호 안 작업에 있다.

1. 폼 안에 놓은 버튼을 눌렀을 때 폼이 저절로 제출되지 않는다(작업 5)
2. 브라우저 글자 크기를 200%로 키워도 버튼 글자가 잘리지 않는다(작업 5)
3. 메뉴 항목이 화면보다 많으면 메뉴 안에서 스크롤되고, 화살표로 간 항목이 보인다(작업 7)
4. 꺼진 메뉴 항목은 Enter를 눌러도 실행되지 않고 메뉴도 닫히지 않는다(작업 7)
5. 다크 모드에서 OS의 "대비 증가"를 켜면 유리가 단단한 면이 된다(작업 7)

## 파일 지도

```
package.json, pnpm-workspace.yaml, pnpm-lock.yaml   루트 workspace
.oxlintrc.json                                       import 경계, 없는 클래스
scripts/check-raw-values.mjs(.test.mjs)              원시 색과 임의 값
AGENTS.md, .github/workflows/check.yml
apps/web/                                            옮긴 프로토타입
packages/tokens/
  src/{base,color,effect}.{light,dark}.json, size.json, text.json, rules.json
  build.mjs, build.test.mjs
  check/contrast.mjs, contrast.test.mjs, glass_contrast.py, shell_wall.py
packages/ui/
  .storybook/{main.ts, preview.tsx, doc.ts, assertions.ts, DocPage.tsx}
  src/styles.css, src/fonts/PretendardVariable.woff2
  src/foundations/{Colors,Typography}.stories.tsx
  src/button/{Button.tsx, Button.stories.tsx}
  src/menu/{Menu.tsx, Menu.stories.tsx}
  fixtures/                                          일부러 틀린 예
  tests/{screenshots,glass-off}.spec.ts, tests/__screenshots__/
  scripts/verify-violations.mjs
  vitest.config.ts, playwright.config.ts
```

---

### Task 1: workspace로 옮기고 CI의 뼈대를 세운다

**Files:**
- Move: `web/` → `apps/web/`, `web/pnpm-lock.yaml` → `pnpm-lock.yaml`
- Delete: `web/pnpm-workspace.yaml`
- Create: `package.json`, `pnpm-workspace.yaml`, `AGENTS.md`, `.github/workflows/check.yml`
- Modify: `Makefile`, `.gitignore`, `README.md:14,63`, `server/cmd/pace/main.go:65`, `server/graphql/schema.graphql:5,7`, `desktop/build.sh`, `desktop/Info.plist:12`, `apps/web/vite.config.ts:31`

**Interfaces:**
- Produces: `make check`(= `check-server` + `check-ui`), `make check-server`(지금의 `check` 내용), `make check-ui`(지금은 `pnpm --filter pace-web typecheck`만. 뒤 작업이 줄을 더한다)

- [ ] **Step 1: 옮기기 전 결과를 남긴다.** `cd web && pnpm install --frozen-lockfile && pnpm build`의 파일 목록과 크기를 임시 폴더에 적어 둔다.
- [ ] **Step 2: 옮긴다.** `web/pnpm-lock.yaml`을 루트로 옮기고 `importers:` 아래 키 `.`를 `apps/web`으로 바꾼다. 이렇게 해야 의존성 버전이 그대로 남는다. 루트 파일은 다음과 같다.

```yaml
# pnpm-workspace.yaml
packages:
  - apps/*
  - packages/*
allowBuilds:
  esbuild: true
```
```json
{ "name": "pace", "private": true, "packageManager": "pnpm@11.4.0", "engines": { "node": ">=24" } }
```

- [ ] **Step 3: `pnpm install`을 돌리고 버전이 그대로인지 본다.**

Run: `grep -oE "^  '?(vite|react|react-dom|typescript)@[0-9.]+" pnpm-lock.yaml | sort -u`
Expected: `react-dom@19.3.0`, `react@19.3.0`, `typescript@5.9.3`, `vite@7.3.6`

- [ ] **Step 4: 옛 경로를 고친다.** `main.go`는 `../apps/web/dist`, `build.sh`는 `cd ../apps/web`, `vite.config.ts`의 desktop `outDir`은 `../../desktop/dist/web`, `Makefile`은 `cd apps/web`, `.gitignore`는 `apps/web/…`으로 바꾼다. `.gitignore`에 `.superpowers/`, `packages/ui/storybook-static/`, `test-results/`를 더한다. 확인: `git grep -nE '(^|[^/a-z])web/' -- ':!docs' ':!apps'`에 옛 경로가 없다.
- [ ] **Step 5: 최소 버전을 13.3으로 올린다.** `Info.plist`의 `LSMinimumSystemVersion`, `build.sh`의 `-target "$arch-apple-macos13.3"`, `README.md:14`.
- [ ] **Step 6: `AGENTS.md`를 쓴다.** 40줄 이하. 명령(`make check`, `make demo`, `make screenshots`), Global Constraints의 규칙, 읽을 곳(스펙, `glass_spec.md`)만 적는다. 창을 띄우지 않는다는 규칙을 맨 앞에 둔다.
- [ ] **Step 7: CI를 쓴다.** `push`와 `pull_request`에서 돈다. 권한은 `contents: read`. `actions/checkout@v7`, `actions/setup-node@v7`(24), `actions/setup-go@v7`, `pnpm/action-setup@v6`. 작업 둘: `server`는 `make check-server`, `ui`는 `pnpm install --frozen-lockfile` 뒤 `make check-ui`.
- [ ] **Step 8: 옮기기 전과 같은지 확인한다.**

Run: `make check`, `pnpm --filter pace-web build`, `make desktop`
Expected: 모두 종료 코드 0. 웹 빌드의 파일 크기가 Step 1과 같다. `desktop/dist/Pace.app/Contents/Info.plist`가 13.3이다. 앱은 열지 않는다. `make demo`는 띄운 뒤 `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/`이 200인지 보고 끈다.

- [ ] **Step 9: 커밋** `refactor(repo): 웹을 apps/web으로 옮기고 pnpm workspace를 만든다`

---

### Task 2: 토큰 원본과 CSS 빌드

**Files:**
- Create: `packages/tokens/package.json`, `packages/tokens/src/*.json`, `packages/tokens/build.mjs`, `packages/tokens/build.test.mjs`
- Modify: `.gitignore`(`packages/tokens/generated/`와 이유), `Makefile`

**Interfaces:**
- Produces:
  - `build(srcDir: string): { tokensCss: string, tailwindCss: string, resolved: Resolved }`. 원본이 틀리면 `TokenError`(파일 이름과 토큰 이름을 담은 메시지)를 던진다. `node build.mjs`는 결과를 `generated/tokens.css`, `generated/tailwind.css`, `generated/resolved.json`에 쓴다
  - `Resolved = { light: Record<string, { hex: string, alpha: number }>, dark: … }`. 키는 `bg.canvas`, `base.neutral.1`, `glass.fill.hover` 같은 토큰 이름이다
  - 패키지 `@pace/tokens`: `exports`는 `./tokens.css`, `./tailwind.css`. 스크립트 `prepare`와 `build`는 `node build.mjs`, `test`는 `node --test`

- [ ] **Step 1: 원본 JSON을 만든다.** 임시 폴더의 일회용 스크립트로 `research_notes/디자인 토큰 초기값/candidates.json`(id `C`)과 `research_notes/글래스 재질/glass_tokens.json`을 옮긴다. 스크립트는 커밋하지 않는다. 모든 색은 `{ "colorSpace": "srgb", "components": [r,g,b], "alpha"?, "hex" }`이고 components는 hex에서 다시 계산해 소수 넷째 자리로 적는다.

| 파일 | 담는 것 |
|---|---|
| `base.{theme}.json` | `base.white`, `base.{neutral,accent}.1~12`, `base.{success,warning,danger,info}.{3,7,9,10,11}`. C의 `primitives` |
| `color.{theme}.json` | C의 `semantic` 44개. `ref`가 있으면 `"{base.neutral.1}"` 꼴 별칭, 없으면(`overlay`) 값. 그리고 유리의 `glass.{thin,regular,pane}.tint`, `glass.fill.*`, `glass.ink.*`, `glass.scrim` |
| `size.json` | 아래 이름 표의 치수. `{ "value": 36, "unit": "px" }` |
| `text.json` | `font.sans`, `font.mono`, `font.weight.{regular 400, medium 500, semibold 600}`, 글자 스타일 11개(`typography`) |
| `effect.{theme}.json` | `glass_tokens.json`의 `glass.{theme}`에서 color로 간 것을 뺀 나머지와 `wall.{theme}`. `$extensions`까지 구조 그대로 |
| `rules.json` | `glass`: `glass_tokens.json`의 `$extensions["app.pace.glass"]` 그대로. `pairs`: C `contrast`에서 `required`가 있는 109쌍을 `[글자, 바탕, 기준]`으로(두 테마가 같다). `shadowPalette`: `["#2b2b2b", "#ffffff", "#000000"]` |

- [ ] **Step 2: 실패하는 테스트를 쓴다.** `build.test.mjs`. `withSrc(mutate)`는 `src/`를 임시 폴더에 복사해 고친 뒤 경로를 돌려주는 도우미다.

```js
test('역할 색의 별칭을 값으로 푼다', () => {
  const { resolved } = build(SRC)
  assert.equal(resolved.light['bg.canvas'].hex, '#ffffff')
  assert.equal(resolved.light['accent.solid'].hex, '#196ee0')
  assert.equal(resolved.dark['bg.sidebar'].hex, '#0e0e0e')
  assert.equal(resolved.light['overlay'].alpha, 0.36)
})
test('CSS에 base 색이 나가지 않는다', () => assert.doesNotMatch(build(SRC).tokensCss, /--base-/))
test('테마 블록 두 개가 나온다', () => {
  const css = build(SRC).tokensCss
  assert.match(css, /:root, \[data-theme="light"\] \{[^}]*--bg-canvas: #ffffff;/)
  assert.match(css, /\[data-theme="dark"\] \{[^}]*--bg-canvas: /)
  assert.match(css, /--glass-fill-hover: rgb\(43 43 43 \/ 0\.08\);/)
})
test('글자 크기만 rem이다', () => {
  const css = build(SRC).tailwindCss
  assert.match(css, /--text-ui: 0\.875rem;/)
  assert.match(css, /--text-ui--line-height: 1\.25rem;/)
  assert.match(css, /--spacing-control-md: 36px;/)
})
test('backdrop-filter는 접두사와 함께 리터럴로 나간다', () => {
  const css = build(SRC).tokensCss
  assert.equal(css.match(/-webkit-backdrop-filter: blur\(24px\) contrast\(0\.5\) brightness\(1\.4\) saturate\(1\.8\);/g).length, 1)
  assert.equal(css.match(/-webkit-backdrop-filter: blur\(24px\) contrast\(0\.5\) brightness\(0\.6\) saturate\(1\.8\);/g).length, 1)
})
for (const [name, mutate, message] of [
  ['없는 별칭', s => s.color.light.bg.canvas.$value = '{base.neutral.99}', /bg\.canvas.*base\.neutral\.99/],
  ['다크에만 없는 이름', s => delete s.color.dark.bg.hover, /bg\.hover/],
  ['hex와 components가 다름', s => s.base.light.base.white.$value.hex = '#fffffe', /base\.white/],
  ['px가 아닌 단위', s => s.size.control.md.$value.unit = 'rem', /control\.md/],
  ['backdrop-filter에 var()', s => s.effect.light.glass.thin.$extensions['app.pace'].css.backdropFilter = 'blur(var(--x))', /var\(\)/],
  ['backdrop-filter에 url()', s => s.effect.light.glass.thin.$extensions['app.pace'].css.backdropFilter = 'url(#lens)', /url\(\)/],
]) test(`막는다: ${name}`, () => assert.throws(() => build(withSrc(mutate)), message))
```

- [ ] **Step 3: 테스트가 실패하는지 본다.** Run: `pnpm --filter @pace/tokens test` / Expected: `build.mjs`가 없어 FAIL
- [ ] **Step 4: `build.mjs`를 쓴다.** 의존성은 Node 표준 라이브러리만이다. 허용하는 `$type`은 `color`, `dimension`, `number`, `fontFamily`, `fontWeight`, `typography`, `shadow`, `gradient`다. `tokens.css`에 내는 것은 순서대로 다음과 같다.
  1. `:root, [data-theme="light"]`와 `[data-theme="dark"]`의 변수. 역할 색은 점을 하이픈으로 바꾼 이름이고, 유리 변수 이름은 `rules.glass.cssVariables`를 따른다. 블록마다 `color-scheme`을 함께 넣는다
  2. `@layer components`의 `.glass-thin`, `.glass-regular`, `.glass-pane`, `.wall-surface`. 모양은 `glass_spec.md` 5.1, 6.1의 CSS와 같다. `backdrop-filter`는 `effect`의 `css.backdropFilter` 문자열을 `-webkit-` 줄과 함께 테마별로 낸다
  3. `rules.glass.stateCss.thin`과 `.fill`을 그대로
  4. `glass_spec.md` 6.1의 단단한 면 규칙 CSS 전부
  5. 셸 모드: `:root[data-shell="macos"]`에서 `--wall`은 `bg.sidebar`에 알파 라이트 0.94, 다크 0.90. `html`과 `body`는 투명
  6. 전역 글자 규칙: `word-break: keep-all; overflow-wrap: break-word; font-synthesis: none`

  내보내기 직전에 결과 문자열을 본다. `backdrop-filter` 줄에 `var()`나 `url()`이 있거나, `-webkit-` 짝이 없거나, `corner-shape`가 있으면 `TokenError`다.
- [ ] **Step 5: Tailwind 연결을 낸다.** `@theme inline` 한 블록이다. 먼저 `--color-*`, `--text-*`, `--radius-*`, `--shadow-*`, `--font-*`, `--font-weight-*`, `--blur-*`, `--leading-*`, `--tracking-*`를 `initial`로 지운다. 그다음 아래 규칙으로 잇는다.

| 토큰 | Tailwind 변수 | 쓰는 클래스 |
|---|---|---|
| `bg.X` | `--background-color-X` | `bg-canvas` |
| `text.X` | `--text-color-X` | `text-primary` |
| `border.X` | `--border-color-X` | `border-strong` |
| `accent.solid`, `.solid-hover`, `.subtle` | `--background-color-accent`, `-accent-hover`, `-accent-subtle` | `bg-accent` |
| `accent.text` | `--text-color-accent` | `text-accent` |
| `status.S.solid`, `.solid-hover`, `.subtle` | `--background-color-S`, `-S-hover`, `-S-subtle` | `bg-danger-subtle` |
| `status.S.text` / `.border` | `--text-color-S` / `--border-color-S` | `text-danger` |
| `control.checked` / `.on-checked` | `--background-color-checked` / `--text-color-on-checked` | `bg-checked` |
| `focus.ring` | `--outline-color-focus` | `outline-focus` |
| `overlay` | `--background-color-overlay` | `bg-overlay` |
| `glass.fill.X` | `--background-color-fill-X` | `bg-fill-hover` |
| 글자 스타일 `N` | `--text-N`, `--text-N--line-height`, `--letter-spacing`, `--font-weight` | `text-ui` |
| 글꼴, 굵기 | `--font-sans`, `--font-mono`, `--font-weight-{normal,medium,semibold}` | `font-medium` |

`size.json`의 이름과 값은 다음과 같다. 왼쪽 이름의 점을 하이픈으로 바꿔 오른쪽 접두사에 붙인다.

| 이름 | 값(px) | 접두사 |
|---|---|---|
| `spacing` | 4 | `--spacing` 하나(배수의 기준) |
| `control.{sm,md,lg}`, `icon-button.{sm,md}`, `icon.{sm,md}` | 28·36·40, 28·32, 16·18 | `--spacing-` |
| `row.{nav,menu,list,table,group-header}`, `header` | 32·32·40·36·36, 56 | `--spacing-` |
| `button-padding.{sm,md,lg}` | 12·14·16 | `--spacing-` |
| `wall-inset`, `plate-gap` | 8, 8 | `--spacing-` |
| `sidebar.{default,min,max}`, `context-panel.{properties,preview}`, `document.{measure,measure-wide}` | 260·240·400, 320·480, 736·832 | `--container-` |
| `radius.{xs,sm,md,lg}` | 3·6·8·12 | `--radius-` |
| `radius.{capsule,plate,button,field,checkbox,nav-row,menu-item,palette-item}` | 9999·12·9999·8·4·8·8·8 | `--radius-` |
| `radius.{menu,popover,palette,dialog,toast,floating-bar,composer,tooltip}` | 12·12·16·20·9999·9999·22·8 | `--radius-` |

- [ ] **Step 6: 테스트가 통과하는지 본다.** Run: `pnpm --filter @pace/tokens test` / Expected: PASS. 새로 복제한 폴더에서 `pnpm install`만 해도 `generated/` 파일 셋이 생긴다.
- [ ] **Step 7: 묶는다.** `make check-ui`에 `pnpm --filter @pace/tokens test`를 더하고, `.gitignore`의 codegen 문단에 예외와 이유(디자이너가 원본만 고친 PR이 늘 떨어지지 않게)를 적는다.
- [ ] **Step 8: 커밋** `feat(tokens): DTCG 원본에서 CSS 변수와 Tailwind 연결을 만든다`

---

### Task 3: 대비 검사

**Files:**
- Create: `packages/tokens/check/contrast.mjs`, `contrast.test.mjs`
- Create(옮김): `packages/tokens/check/glass_contrast.py`, `check/shell_wall.py`. 원본은 `research_notes/글래스 재질/`에 그대로 둔다
- Modify: `packages/tokens/package.json`(`check` 스크립트), `packages/tokens/src/rules.json`, `Makefile`

**Interfaces:**
- Consumes: `build(srcDir).resolved`, `rules.json`의 `pairs`, `glass`, `shadowPalette`
- Produces: `contrast(hexA: string, hexB: string): number`, `failures(resolved, pairs): { theme, fg, bg, ratio, required }[]`. `pnpm --filter @pace/tokens check`는 셋 가운데 하나라도 떨어지면 종료 코드 1

- [ ] **Step 1: 옮기기 전 출력을 남긴다.** `research_notes/글래스 재질/`에서 두 Python 스크립트의 출력을 임시 폴더에 저장한다. 마지막 줄은 `결과: 통과 248, 실패 0`이다.
- [ ] **Step 2: 실패하는 테스트를 쓴다.**

```js
test('WCAG 비율', () => {
  assert.equal(contrast('#ffffff', '#000000'), 21)
  assert.equal(contrast('#ffffff', '#196ee0').toFixed(2), '4.83')
})
test('지금 토큰은 모두 통과한다', () => assert.deepEqual(failures(build(SRC).resolved, rules.pairs), []))
test('흐린 글자를 밝게 하면 떨어진다', () => {
  const { resolved } = build(SRC)
  resolved.light['text.tertiary'].hex = '#8a8a8a'
  assert.ok(failures(resolved, rules.pairs).some(f => f.theme === 'light' && f.fg === 'text.tertiary' && f.bg === 'bg.active'))
})
test('메뉴의 위험 항목 위 단축키도 본다', () =>
  assert.ok(rules.pairs.some(([fg, bg]) => fg === 'text.secondary' && bg === 'status.danger.subtle')))
```

- [ ] **Step 3: 실패를 확인하고 `contrast.mjs`를 쓴다.** 8비트 hex로 계산하고 sRGB 임계는 0.04045다. `rules.pairs`에 `["text.secondary", "status.danger.subtle", 4.5]`를 더한다(라이트 7.96, 다크 7.39).
- [ ] **Step 4: Python의 읽는 부분만 바꾼다.** `glass_contrast.py`의 `load()`가 `load(src_dir, resolved_path)`가 된다. 돌려주는 모양은 지금과 같다.
  - `tok['glass'][테마]`는 `color.{테마}.json`과 `effect.{테마}.json`의 `glass`를 깊게 합친 것
  - `tok['wall'][테마]`는 `effect`의 `wall`, `tok['$extensions']['app.pace.glass']`는 `rules.json`의 `glass`
  - `sem[테마]`는 `resolved.json`에서 `base.`와 `glass.`로 시작하지 않는 이름
  - 팔레트는 `base.*`(단 `base.category.*` 제외), `sem`, `shadowPalette`의 hex. 분류 색까지 넣으면 "C 팔레트 안의 색인가" 검사가 느슨해진다
  - `shell_wall.py`는 새 `load()`를 부른다. 계산 코드는 두 파일 모두 한 줄도 바꾸지 않는다
- [ ] **Step 5: 숫자가 그대로인지 본다.**

Run: `pnpm --filter @pace/tokens build && python3 -I packages/tokens/check/glass_contrast.py | diff 옛출력 -`
Expected: 파일 경로를 찍는 첫 줄만 다르다. `shell_wall.py`는 차이가 없다

- [ ] **Step 6: 일부러 깨 본다.** `color.light.json`의 `glass.regular.tint` 알파를 0.60으로 바꾸면 `check`가 종료 코드 1이다. 되돌린다.
- [ ] **Step 7: `make check-ui`에 `pnpm --filter @pace/tokens check`를 더하고 커밋** `feat(tokens): 글자와 유리의 대비를 CI에서 검사한다`

---

### Task 4: 분류 색 여덟 가지

**Files:**
- Modify: `packages/tokens/src/base.{light,dark}.json`, `color.{light,dark}.json`, `rules.json`, `packages/tokens/build.mjs`, `build.test.mjs`

**Interfaces:**
- Produces: 역할 `category.1`~`category.8`의 `subtle`, `solid`, `text`. 클래스 `bg-category-1-subtle`, `bg-category-1`, `text-category-1`

값은 OKLCH에서 색상각을 정하고, 모든 `bg.*`와 자기 옅은 바탕 위에서 4.7:1을 넘는 첫 밝기를 골라 계산했다. 빨강과 초록은 상태 색보다 채도가 낮다.

| 번호 | 색상각 | 라이트 subtle(3) / solid(9) / text(11) | 다크 subtle / solid / text |
|---|---|---|---|
| 1 남색 | 285 | `#f0f0ff` `#6e66c3` `#6056b2` | `#24233c` `#6e66c3` `#908dd9` |
| 2 보라 | 312 | `#f7edfe` `#925bb2` `#824ba0` | `#2e2036` `#925bb2` `#af84ca` |
| 3 분홍 | 345 | `#feecf5` `#ab5489` `#994478` | `#361d2b` `#ab5489` `#c77ea8` |
| 4 빨강 | 22 | `#ffedec` `#a95c5b` `#964c4b` | `#3a1d1c` `#a95c5b` `#c58582` |
| 5 주황 | 55 | `#ffeee4` `#a16336` `#8f5325` | `#372010` `#a16336` `#be8a67` |
| 6 올리브 | 110 | `#f2f4e1` `#747532` `#656622` | `#28280c` `#747532` `#969864` |
| 7 초록 | 160 | `#e4f7ec` `#397f5d` `#276f4e` | `#0f2d1f` `#397f5d` `#6ba184` |
| 8 청록 | 205 | `#dff7fa` `#0d7e88` `#076d76` | `#012d31` `#0d7e88` `#59a0a8` |

- [ ] **Step 1: 실패하는 테스트를 쓴다.** `resolved.light['category.1.solid'].hex === '#6e66c3'`, `tailwindCss`에 `--text-color-category-8: var(--category-8-text);`가 있다, `rules.pairs`에 `category.`가 든 쌍이 80개다.
- [ ] **Step 2: 값과 쌍을 넣는다.** `base.category.N.{3,9,11}`에 값을, `color`에 별칭을 둔다. 쌍은 번호마다 `text`를 `bg.*` 여덟 개와 자기 `subtle` 위에서 4.5, `text.on-accent`를 `solid` 위에서 4.5다. `tailwind.css` 규칙은 `subtle`과 `solid`가 배경, `text`가 글자다.
- [ ] **Step 3: 확인하고 커밋한다.** Run: `make check-ui` / Expected: PASS, 유리 검사는 여전히 `통과 248, 실패 0`. 커밋 `feat(tokens): 레이블과 캘린더에 쓸 분류 색을 더한다`

---

### Task 5: UI 패키지와 Button

**Files:**
- Create: `packages/ui/package.json`, `tsconfig.json`, `vitest.config.ts`, `.storybook/{main.ts,preview.tsx,doc.ts,DocPage.tsx}`, `src/styles.css`, `src/fonts/PretendardVariable.woff2`(`apps/web`에서 복사. git은 같은 내용을 한 번만 저장한다), `src/button/Button.tsx`, `src/button/Button.stories.tsx`, `src/foundations/Colors.stories.tsx`, `src/foundations/Typography.stories.tsx`
- Modify: `Makefile`, `.github/workflows/check.yml`

**Interfaces:**
- Consumes: `@pace/tokens/tokens.css`, `@pace/tokens/tailwind.css`
- Produces:

```ts
// @pace/ui/button
export type ButtonProps = Omit<ComponentPropsWithRef<'button'>, 'className' | 'style'> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'  // 기본 'secondary'
  size?: 'sm' | 'md' | 'lg'                                // 기본 'md'
}
export function Button(props: ButtonProps): ReactElement

// .storybook/doc.ts
export type PaceDoc = {
  summary: string; useWhen: string; avoidWhen: string
  keyboard: [keys: string, action: string][]
  status: 'experimental' | 'ready' | 'deprecated'
  a11yReviewed?: string  // YYYY-MM-DD. ready에만 필수
}
export function assertDoc(title: string, doc: unknown): asserts doc is PaceDoc
```

- [ ] **Step 1: 패키지를 세운다.** `exports`는 `./styles.css`와 `./button`(`./src/button/Button.tsx`)이다. 루트 `.`은 두지 않는다. 버전은 머리말의 Tech Stack과 정확히 같게 적는다. 설정에서 정해진 것은 다음과 같다.
  - `styles.css`: `@import "tailwindcss"`, 토큰 두 파일, `@source "."`, `@font-face`(굵기 `45 920`, `font-display: swap`)
  - `.storybook/main.ts`: `@storybook/react-vite`, 애드온 `addon-vitest`, `addon-a11y`, `addon-docs`, `core.disableTelemetry: true`, `viteFinal`에서 `@tailwindcss/vite`. 스토리는 `../src/**/*.stories.tsx`, 환경 변수 `PACE_FIXTURES=1`이면 `../fixtures/**/*.stories.tsx`
  - `.storybook/preview.tsx`: 전역 `theme`(`light` 기본, `dark`)을 `document.documentElement.dataset.theme`에 넣고 바탕은 `bg-canvas`. `parameters.a11y = { test: 'error', context: { exclude: ['[data-base-ui-focus-guard]'] } }`. `beforeEach`에서 `foundation` 태그가 없으면 `assertDoc(title, parameters.pace)`. `parameters.docs.page`는 `DocPage`(요약, 쓸 때·쓰지 않을 때, 상태, 키보드 표, 스토리)
  - `vitest.config.ts`: `storybookTest` 플러그인, `playwright()` 제공자, `headless: true`, 인스턴스 `chromium`과 `webkit`
- [ ] **Step 2: 실패하는 스토리를 쓴다.** `Button.stories.tsx`의 이름과 단언이다.

```tsx
export const Default    // args: children '저장', onClick: fn()
  // Tab으로 초점, {Enter}와 {Space}를 누르면 onClick이 두 번. outline-width가 '2px'
export const Variants   // 네 variant × 세 size를 한 화면에. 높이가 28, 36, 40
export const Disabled   // 클릭해도 onClick이 0번
export const InForm     // <form onSubmit={fn()}> 안의 Button을 눌러도 onSubmit이 0번, type="submit"이면 1번
export const LargeText  // documentElement.style.fontSize = '32px'로 두고 button.scrollHeight <= button.clientHeight, 끝나면 되돌린다
export const LongLabel  // 폭 120px 상자 안의 '다음 주 휴가 신청서 보내기'가 한 줄이다(높이 36)
```

타입 시험도 같은 파일에 둔다: `// @ts-expect-error className은 받지 않는다` 아래 `<Button className="x">저장</Button>`.

- [ ] **Step 3: 실패를 확인한다.** Run: `pnpm --filter @pace/ui exec playwright install --only-shell chromium webkit && pnpm --filter @pace/ui test` / Expected: `Button`이 없어 FAIL
- [ ] **Step 4: `Button`을 쓴다.** `@base-ui/react/button`을 감싼다. 캡슐(`rounded-button`), `text-ui font-medium`, 줄바꿈 없음. 높이는 `min-h-control-*`로 주어 글자를 키우면 함께 자란다. 가로 패딩은 `px-button-padding-*`. 초점 링은 `focus-visible:outline-2 outline-offset-2 outline-focus`. 비활성은 `text-disabled`다. 색은 다음과 같다.

| variant | 바탕 / hover | 글자 | 테두리 |
|---|---|---|---|
| primary | `accent` / `accent-hover` | `on-accent` | 없음 |
| secondary | `raised` / `hover` | `primary` | `border-default` 1px |
| ghost | 투명 / `fill-hover` | `primary` | 없음 |
| danger | `danger-subtle` / 같은 바탕에 `border-danger` 1px | `danger` | 투명 1px |

- [ ] **Step 5: 색과 글자 페이지를 쓴다.** 태그는 `foundation`. `Colors`는 역할 색, 상태 색과 분류 색 여덟 개를 나란히(옅은 바탕 위 이름, 진한 채움 위 흰 글자) 보여 준다. `Typography`는 글자 스타일 11개를 실제 업무 문장으로 보여 준다. `micro`에는 숫자와 단축키만 쓴다.
- [ ] **Step 6: 통과를 확인한다.** Run: `pnpm --filter @pace/ui test && pnpm --filter @pace/ui typecheck` / Expected: 두 브라우저 모두 PASS. `assertDoc`은 `summary`를 비웠을 때, `status: 'ready'`인데 `a11yReviewed`가 없을 때 스토리 제목이 든 오류를 던진다(스토리에서 한 번 깨 보고 되돌린다. 영구 시험은 작업 9).
- [ ] **Step 7: 묶고 커밋한다.** `make check-ui`에 `typecheck`와 `test`를, CI `ui` 작업에 `playwright install --with-deps --only-shell chromium webkit`을 더한다. 커밋 `feat(ui): Storybook 검사 위에 Button을 만든다`

---

### Task 6: 코드 규칙 검사

**Files:**
- Create: `.oxlintrc.json`, `scripts/check-raw-values.mjs`, `scripts/check-raw-values.test.mjs`
- Modify: 루트 `package.json`(devDependencies `oxlint` 1.99.0, `eslint-plugin-better-tailwindcss` 4.12.0, `tailwindcss` 4.3.5), `Makefile`

**Interfaces:**
- Produces: `findRawValues(source: string): { line: number, text: string, rule: 'color' | 'arbitrary' | 'backdrop' }[]`, `LEGACY: string[]`(검사에서 빼는 옛 파일). 둘 다 `scripts/check-raw-values.mjs`

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```js
for (const [src, rule] of [
  ['<i style={{ color: "#fff" }} />', 'color'], ['color: rgb(0 0 0 / 0.5)', 'color'], ['oklch(50% 0 0)', 'color'],
  ['className="bg-[red]"', 'arbitrary'], ['className="w-[13px]"', 'arbitrary'], ['className="data-[open]:w-[1px]"', 'arbitrary'],
  ['className="backdrop-blur-md"', 'backdrop'], ['backdropFilter: "blur(1px)"', 'backdrop'], ['backdrop-filter: blur(1px)', 'backdrop'],
]) test(`잡는다: ${src}`, () => assert.deepEqual(findRawValues(src).map(f => f.rule), [rule]))
for (const src of ['className="data-[state=open]:bg-raised"', 'href="#top"', 'items[0]', '// 이슈 #123', 'className="bg-canvas"'])
  test(`지나간다: ${src}`, () => assert.deepEqual(findRawValues(src), []))
test('옛 화면 목록의 파일이 모두 있다', () => LEGACY.forEach(p => assert.ok(existsSync(p), p)))
```

- [ ] **Step 2: 실패를 확인하고 스크립트를 쓴다.** `apps/`와 `packages/ui/src`의 `.ts`, `.tsx`, `.css`를 본다. `LEGACY`는 `apps/web/src/`의 `App.tsx`, `Editor.tsx`, `Workspace.tsx`, `main.tsx`, `handoff.ts`, `index.css`다. 폴더째 빼지 않는다. 새 파일은 검사를 받아야 한다. 위반이 있으면 `파일:줄 규칙 내용`을 찍고 종료 코드 1.
- [ ] **Step 3: `.oxlintrc.json`을 쓴다.**
  - `jsPlugins: ["eslint-plugin-better-tailwindcss"]`, `settings["better-tailwindcss"].entryPoint: "packages/ui/src/styles.css"`
  - `better-tailwindcss/no-unknown-classes`: `error`. `ignore`는 `row`, `fill-capsule`, `wall-surface`, `glass-thin`, `glass-regular`, `glass-pane`. 옛 파일에는 끈다
  - `apps/**`에서 `no-restricted-imports`로 `@base-ui/**`와 `lucide-react`를 막고 "@pace/ui를 쓴다"고 알린다. **`@base-ui/*`로 쓰면 `@base-ui/react/menu`를 놓친다**
  - `packages/ui/**`에서 `apps/**`, `pace-web`을, `packages/tokens/**`에서 `@pace/ui/**`를 막는다
- [ ] **Step 4: 일부러 어겨 본다.** `apps/web/src/`에 임시 파일을 만들어 `@base-ui/react/menu`, `lucide-react` import와 `className="bg-primary"`를 넣으면 오류가 셋 나온다. 지운다. 영구 시험은 작업 9에 있다.
- [ ] **Step 5: `make check-ui`에 `pnpm exec oxlint`, `node scripts/check-raw-values.mjs`, `node --test scripts/`를 더하고 커밋** `feat(ui): 원시 값과 잘못된 import를 막는다`

---

### Task 7: Menu와 유리

**Files:**
- Create: `packages/ui/src/menu/Menu.tsx`, `src/menu/Menu.stories.tsx`, `.storybook/assertions.ts`, `packages/ui/playwright.config.ts`, `packages/ui/tests/glass-off.spec.ts`
- Modify: `packages/ui/package.json`(`./menu`), `.storybook/preview.tsx`, `Makefile`

**Interfaces:**
- Consumes: `Button`
- Produces:

```ts
// @pace/ui/menu
export function Menu(props: { trigger: ReactElement; children: ReactNode; align?: 'start' | 'end' }): ReactElement
export function MenuItem(props: {
  children: ReactNode; onSelect: () => void
  icon?: LucideIcon; shortcut?: string; tone?: 'default' | 'danger'; disabled?: boolean
}): ReactElement
export function MenuSeparator(): ReactElement

// .storybook/assertions.ts
export async function expectRowInk(row: Element): Promise<void>   // 행 안의 .text-tertiary가 --text-secondary 색으로 그려진다
export function expectNoNestedGlass(root?: ParentNode): void      // 겹친 유리가 있으면 던진다
```

- [ ] **Step 1: 실패하는 스토리를 쓴다.** 키를 누른 다음에는 `toHaveFocus()`로 초점을 기다린다. `data-highlighted`만 기다리면 메뉴가 열리는 중에 첫 항목으로 되돌아가, 40번에 15번꼴로 결과가 달라졌다.

```tsx
export const Keyboard
  // trigger에 초점, {Enter} → '이름 바꾸기'에 초점. {ArrowDown} → '복제'에 초점, expectRowInk(복제 행)
  // {Enter} → onSelect 1번, 메뉴가 닫히고 trigger에 초점이 돌아온다
export const Pointer      // 행에 마우스를 올리면 expectRowInk(행)
export const Escape       // {Escape} → 닫히고 trigger에 초점, onSelect 0번
export const Danger       // '삭제' 행을 고르면 배경이 --status-danger-subtle, 글자가 --status-danger-text
export const DisabledItem // 두 번째 항목이 꺼짐. {ArrowDown} → 꺼진 항목에 초점. {Enter}와 클릭 모두 onSelect 0번, 메뉴가 그대로 열려 있다
                          // 첫 항목이 꺼져 있으면 메뉴는 첫 번째 켜진 항목에 초점을 두고 열린다
export const LongList     // 항목 60개. popup 높이 ≤ 화면 높이, {End} → 마지막 항목이 popup의 보이는 영역 안에 있다
export const AtEdge       // 화면 오른쪽 아래의 trigger. popup의 사각형이 화면 안에 있다
```

- [ ] **Step 2: 실패를 확인하고 `Menu`를 쓴다.** `@base-ui/react/menu`를 쓰고 trigger는 `<Menu.Trigger render={trigger} />`로 넘긴다. popup은 `glass-regular rounded-menu p-1 text-ui`, trigger와의 간격 4, 최대 높이는 Base UI가 주는 `--available-height`다. 행은 `row min-h-row-menu rounded-menu-item px-2`이고, 고른 행은 `data-highlighted:bg-fill-hover`와 안쪽 초점 링(`focus-visible:outline-2 -outline-offset-2 outline-focus`)이다. `danger`는 고르면 불투명 `bg-danger-subtle`이다. 단축키는 `text-tertiary text-caption`이다.
- [ ] **Step 3: 겹친 유리를 모든 스토리에서 본다.** `preview.tsx`의 `afterEach`에서 `expectNoNestedGlass()`를 부른다. 고르는 선택자는 `:is(.glass-thin, .glass-regular, .glass-pane) :is(.glass-thin, .glass-regular, .glass-pane)`이다.
- [ ] **Step 4: 유리 끄기를 시험한다.** `tests/glass-off.spec.ts`는 빌드한 Storybook을 Playwright로 연다. 서버를 띄우지 않고 `page.route('http://ui.test/**', r => r.fulfill({ path: … }))`로 `storybook-static/`의 파일을 준다. 스토리는 `globalThis.__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished'`까지 기다린다.

```ts
for (const theme of ['light', 'dark']) for (const [name, setup] of [
  ['대비 증가', p => p.emulateMedia({ contrast: 'more' })],
  ['강제 색', p => p.emulateMedia({ forcedColors: 'active' })],
  ['앱 설정', p => p.evaluate(() => (document.documentElement.dataset.glass = 'off'))],
  ['macOS 14 이하 셸', p => p.evaluate(() => (document.documentElement.dataset.backdrop = 'unverified'))],
]) test(`${name}이면 메뉴가 단단한 면이다 (${theme})`, …)
  // .glass-regular의 backdropFilter가 'none'. 강제 색을 뺀 나머지는 backgroundColor의 알파가 1
test('기본은 유리다', …)  // backdropFilter에 'blur(24px)'가 있다
```

- [ ] **Step 5: 통과를 확인한다.** Run: `pnpm --filter @pace/ui test && pnpm --filter @pace/ui test:behavior` / Expected: PASS. `test:behavior`는 `storybook build --quiet --disable-telemetry` 뒤 `playwright test glass-off`다. `make check-ui`에 더한다.
- [ ] **Step 6: 안정적인지 본다.** Run: `pnpm --filter @pace/ui exec playwright test glass-off --repeat-each=10` / Expected: 모두 PASS
- [ ] **Step 7: 커밋** `feat(ui): 유리 위에서 키보드로 쓰는 Menu를 만든다`

---

### Task 8: 스크린샷

**Files:**
- Create: `packages/ui/tests/screenshots.spec.ts`, `packages/ui/tests/__screenshots__/*.png`
- Modify: `packages/ui/playwright.config.ts`, `Makefile`, `.github/workflows/check.yml`

**Interfaces:**
- Consumes: 작업 7의 `page.route` 방식과 `phase === 'finished'` 대기. 두 파일이 함께 쓰도록 `tests/open-story.ts`의 `openStory(page: Page, id: string, theme: 'light' | 'dark'): Promise<void>`로 뽑는다
- Produces: `make screenshots`(기준 이미지 갱신), `make screenshots-check`(비교만)

- [ ] **Step 1: 테스트를 쓴다.** `storybook-static/index.json`의 `type === 'story'`마다 라이트와 다크를 찍는다. 이름은 `{id}-{theme}.png`, 크기 800×600, 움직임 줄이기, `document.fonts.ready`를 기다린다. 기준 이미지 폴더는 `tests/__screenshots__/`, `forbidOnly: true`.
- [ ] **Step 2: `make`를 쓴다.** Storybook은 Mac에서 빌드하고, 컨테이너에서는 Playwright만 돌린다. `node_modules`의 네이티브 파일이 macOS용이라 컨테이너에서는 빌드할 수 없다.

```sh
docker run --rm --platform linux/amd64 --ipc=host -v "$PWD":/work -w /work/packages/ui \
  mcr.microsoft.com/playwright:v1.66.1-noble node node_modules/@playwright/test/cli.js test screenshots
```

`make screenshots`는 끝에 `--update-snapshots`를 붙인다. Docker가 꺼져 있으면 "Docker를 켜 주세요"라고 알리고 멈춘다. 스스로 켜지 않는다.

- [ ] **Step 3: 기준을 찍고 안정적인지 본다.** Run: `make screenshots && make screenshots-check && make screenshots-check` / Expected: 두 번 모두 PASS
- [ ] **Step 4: 이미지를 눈으로 본다.** 라이트와 다크의 Button, Menu, Colors, Typography를 열어 본다. 글자가 Pretendard인지, 잘린 곳이 없는지, 메뉴 유리에 뒤가 비치는지 본다. 이상하면 컴포넌트를 고치고 다시 찍는다.
- [ ] **Step 5: CI에 `screenshots` 작업을 더하고 커밋** `test(ui): 라이트와 다크 화면을 스크린샷으로 지킨다`. CI는 실패하면 `test-results/`를 올린다.

---

### Task 9: 일부러 어긴 예를 모두 잡는지 확인한다

**Files:**
- Create: `packages/ui/fixtures/violations.stories.tsx`, `packages/ui/fixtures/source/{boundary,deprecated,unknown-class,raw}.tsx`, `packages/ui/scripts/verify-violations.mjs`
- Modify: `Makefile`, `AGENTS.md`

**Interfaces:**
- Consumes: `PACE_FIXTURES=1`, `findRawValues`, `expectRowInk`, `expectNoNestedGlass`, `assertDoc`
- Produces: `make check-violations`. 스펙 9장 표의 줄마다 `잡음` 또는 `놓침`을 찍고, 하나라도 놓치면 종료 코드 1

- [ ] **Step 1: 어긴 예와 기대하는 오류를 적는다.** 떨어지기만 해서는 안 된다. 맞는 이유로 떨어져야 한다.

| 스펙 9장의 줄 | 어긴 예 | 출력에 있어야 할 것 |
|---|---|---|
| 스토리 오류 | 그리다가 `throw new Error('의도한 오류')` | `의도한 오류` |
| 접근성 | 이름 없는 `<button />` | `button-name` |
| 키보드 | `div role="button" tabIndex={0} onClick`에 Enter | `toHaveBeenCalled` |
| 고른 행의 색 | `row` 클래스를 뺀 행에 `expectRowInk` | `--text-secondary` |
| 유리 안의 유리 | `glass-regular` 안에 `glass-thin` | `겹친 유리` |
| 스토리 문서 | `parameters.pace` 없음 | `summary` |
| 모습 | 라이트와 다크 기준 이미지를 서로 바꾼 임시 폴더 | `toHaveScreenshot` |
| 원시 값 | `source/raw.tsx`의 `#fff`, `bg-[red]`, `backdrop-blur-md` | 규칙 셋 모두 |
| 없는 클래스 | `source/unknown-class.tsx`의 `bg-primary` | `Unknown class detected: bg-primary` |
| import 경계, 폐기 | `@base-ui/react/menu`, `lucide-react`, 폐기한 경로 | `no-restricted-imports` 세 번 |

- [ ] **Step 2: `verify-violations.mjs`를 쓴다.** 스토리는 `PACE_FIXTURES=1 vitest run --reporter=json`, 모습은 Playwright의 기준 폴더를 환경 변수로 바꿔 돌린다. 소스 예는 임시 oxlint 설정으로 `apps/` 규칙을 적용한다. 폐기 규칙도 이 설정에서만 시험한다. 진짜 폐기한 컴포넌트는 아직 없다. 서로 독립이므로 동시에 돌린다. `fixtures/`는 평소 검사 대상에서 뺀다.
- [ ] **Step 3: 확인한다.** Run: `make check-violations` / Expected: 10줄 모두 `잡음`, 종료 코드 0. 그다음 `preview.tsx`의 `expectNoNestedGlass()`를 잠깐 지우면 그 줄만 `놓침`이고 종료 코드 1이다. 되돌린다.
- [ ] **Step 4: `AGENTS.md`를 마무리한다.** 컴포넌트를 더하는 순서(스토리 먼저, `parameters.pace`, 스크린샷), 폐기하는 방법(`@deprecated` 주석과 `.oxlintrc.json` 한 줄), 기계가 잡지 않는 규칙 셋(유리 위 상태 행에 파랑·상태 글자 두지 않기, 동시에 흐리는 면 셋까지, 색만으로 뜻을 전하지 않기).
- [ ] **Step 5: 전체를 돌리고 커밋한다.** `make check-violations`를 `make check`와 CI `ui` 작업에 더한다. 스크린샷 줄은 Docker 없이 시험하도록 임시 기준을 그 자리에서 찍어 쓴다. Run: `make check && make screenshots-check` / Expected: 종료 코드 0. 커밋 `test(ui): 규칙 위반을 모두 잡는지 확인한다`

## 다음 계획에 넘길 것

**앱 셸**

- 본문 판의 대비 증가 테두리(`border.strong` 1px)
- 앱 루트의 `isolation: isolate`. 메뉴의 z-index가 auto라 z-index가 있는 머리글에 가려진다
- `<head>`에 넣을 테마 스크립트
- 앱의 React 판을 `@pace/ui`의 peer 범위에 맞추기. pnpm이 workspace 패키지를 링크해 `@pace/ui`는 자기 devDependencies의 React를 쓴다. 범위 안이어도 판이 다르면 앱에 React가 둘이 되므로(지금 19.3.0과 19.3.1) 똑같은 판으로 맞춘다
- 대문자 상수 규칙이 `STORAGE_KEY = 'pace.theme'`을 잡는 문제
- 경로 문자열 `"/tasks/[0]"`이 임의 값으로 걸리고 뺄 길이 없는 문제

**나머지 컴포넌트**

- Icon API. 지금 `MenuItem.icon`은 `LucideIcon`이고 앱은 `lucide-react`를 가져올 수 없다
- Tabs와 Toast가 쓰는 Base UI 변수를 원시 값 검사에서 허용하기
- 나타나는 움직임(`rules.json`의 `motion`)
- 유리 위 행 안에 테두리를 처음 그릴 때 `expectRowInk`를 테두리색까지 넓히기
- 강제 색에서 키보드 초점 링 시험
- `--glass-border-on-fill`과 `--glass-focus-ring-thin`을 그리는 첫 컴포넌트의 스크린샷
- 같은 모습으로 끝나는 스토리가 늘면 스크린샷에서 빼는 태그

**Figma 플러그인**

- 두 색은 사본이 있어 혼자 바꾸면 팔레트 밖의 색으로 검사에서 떨어진다. 라이트 `accent.5`는 `effect.light.json`의 벽 그라데이션에, 다크 `neutral.4`는 `color.dark.json`의 유리 틴트에 있다. 사본도 함께 바꿔야 한다
- 그림자 문자열과 그 부분 값이 어긋날 수 있다. 둘을 견주는 검사가 없다
- `check`가 첫 실패에서 멈춘다
- 스토리가 28·36·40·32px를 숫자로 적는다. 크기 토큰을 바꾸면 스토리도 고쳐야 한다

**검사 장치.** 앞의 둘은 컴포넌트를 더하기 전에 정한다.

- 객체로 내보낸 컴포넌트(`Tabs = { List }`)는 `className` 타입 시험을 빠져나간다
- 스토리의 `toHaveStyle({ fontSize: '13px' })`가 막히고 뺄 길이 없다
- 어긴 예에 포털 안의 것과 두께가 0인 윤곽선이 없다
- `exports.test-d.ts`에서 주석 처리한 줄도 적은 것으로 친다
- `className?: never`를 어긴 것으로 잡는다
- `check-violations`는 `Makefile`의 줄이 빠진 것을 모른다
