# Design system foundation (stages 0 to 2) implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate CSS from the token sources, and finish Button and Menu with CI already catching rule violations.

**Architecture:** The root pnpm workspace holds `packages/tokens` (DTCG JSON → CSS) and `packages/ui` (React components on top of Base UI). Components use only the CSS variables that the tokens produce. One story serves as the documentation, the test and the screenshot target. The current `web/` is only moved to `apps/web/`.

**Tech Stack:** Node 24+, pnpm 11.4.0, TypeScript 7.1.2, React 19.3.1, Base UI 1.10.0, lucide-react 1.96.0, Tailwind 4.3.5, Vite 8.4.6, Storybook 11.1.0, Vitest 5.1.2, Playwright 1.66.1, oxlint 1.99.0, Python 3 standard library

**Spec:** `docs/superpowers/specs/2026-12-25-design-system-design.md`

## Scope of this plan

This plan covers stages 0, 1 and 2 from section 11 of the spec. The rest gets its own plans, on top of the framework built here.

- Next plan: stage 3 (the other 18 components) and stage 4 (the Figma plugin, and showing the changed CSS variables in the PR)
- Left to the app shell design: the `<head>` script that sets `data-theme` before the first paint (6.2). There is no app to put it in yet. Storybook sets the attribute itself
- When the repository goes public: the `LICENSE` file

Three things differ from the spec. Each was decided after trying it in a temporary folder.

1. **oxlint instead of ESLint.** typescript-eslint does not support TypeScript 7 (only versions below 6.1). oxlint has a `no-restricted-imports` rule with the same name, and `eslint-plugin-better-tailwindcss` plugged into oxlint catches classes that do not exist.
2. **axe skips `[data-base-ui-focus-guard]`.** Only in WebKit, Base UI puts `role="button"` on this element, so axe reports it as a button without a name. It is a focus guard that does not appear on screen.
3. **The story documentation fields are checked when the story runs, not by a script that reads the files.** This way nothing has to parse TSX.

## Global Constraints

- Minimum browsers: Safari 16.4, Chrome 111, Firefox 128. The desktop app needs macOS 13.3 or later
- Do not change the screen code in `apps/web`. Leave its dependency versions as they are too (React 19.3.0, Vite 7.3.6, TypeScript 5.9.3)
- Dependency direction: tokens ← UI ← app
- The app and the UI do not use raw colors or arbitrary values. Do not put `var()` or `url()` in `backdrop-filter`, and do not use `corner-shape` on glass classes
- Component props have no `className` and no `style`
- Contrast: text 4.5:1; icons, control borders and focus rings 3:1. Anything that can be pressed is at least 24×24px
- Text that contains Hangul is at least 12px. Weights are 400, 500 and 600 only. Line breaking is `keep-all`
- Do not commit the generated token files (`packages/tokens/generated/`)
- **Do not open any window on the screen.** Use only the browsers installed with `playwright install --only-shell`, always headless. Do not launch the app and do not use `open`
- Use GitButler (`but`) for version control. The branch is `design-system-foundation`, messages are `type(scope): summary`, and the last line is `Co-Authored-By: Claude Opus 5.6`. Do not push or open PRs
- Do not include `.superpowers/`, `research_notes/` or `reports/` in this plan's commits

## Review Focus

The spec does not mention these, but users are likely to run into them. The test for each line is in the task named in parentheses.

1. Pressing a button placed inside a form does not submit the form by itself (Task 5)
2. Button text is not clipped when the browser font size is raised to 200% (Task 5)
3. When a menu has more items than fit on the screen, it scrolls inside the menu, and the item reached with the arrow keys is visible (Task 7)
4. Pressing Enter on a disabled menu item does not run it, and does not close the menu either (Task 7)
5. In dark mode, turning on the OS setting "Increase contrast" makes the glass a solid surface (Task 7)

## File map

```
package.json, pnpm-workspace.yaml, pnpm-lock.yaml   root workspace
.oxlintrc.json                                       import boundaries, unknown classes
scripts/check-raw-values.mjs(.test.mjs)              raw colors and arbitrary values
AGENTS.md, .github/workflows/check.yml
apps/web/                                            the moved prototype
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
  fixtures/                                          violation fixtures, wrong on purpose
  tests/{screenshots,glass-off}.spec.ts, tests/__screenshots__/
  scripts/verify-violations.mjs
  vitest.config.ts, playwright.config.ts
```

---

### Task 1: Move to a workspace and set up the CI skeleton

**Files:**
- Move: `web/` → `apps/web/`, `web/pnpm-lock.yaml` → `pnpm-lock.yaml`
- Delete: `web/pnpm-workspace.yaml`
- Create: `package.json`, `pnpm-workspace.yaml`, `AGENTS.md`, `.github/workflows/check.yml`
- Modify: `Makefile`, `.gitignore`, `README.md:14,63`, `server/cmd/pace/main.go:65`, `server/graphql/schema.graphql:5,7`, `desktop/build.sh`, `desktop/Info.plist:12`, `apps/web/vite.config.ts:31`

**Interfaces:**
- Produces: `make check` (= `check-server` + `check-ui`), `make check-server` (what `check` does today), `make check-ui` (for now only `pnpm --filter pace-web typecheck`; later tasks add lines)

- [ ] **Step 1: Record the result before the move.** Save the file list and sizes from `cd web && pnpm install --frozen-lockfile && pnpm build` in a temporary folder.
- [ ] **Step 2: Move.** Move `web/pnpm-lock.yaml` to the root and change the key `.` under `importers:` to `apps/web`. This is what keeps the dependency versions unchanged. The root files are as follows.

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

- [ ] **Step 3: Run `pnpm install` and check that the versions are unchanged.**

Run: `grep -oE "^  '?(vite|react|react-dom|typescript)@[0-9.]+" pnpm-lock.yaml | sort -u`
Expected: `react-dom@19.3.0`, `react@19.3.0`, `typescript@5.9.3`, `vite@7.3.6`

- [ ] **Step 4: Fix the old paths.** `main.go` becomes `../apps/web/dist`, `build.sh` becomes `cd ../apps/web`, the desktop `outDir` in `vite.config.ts` becomes `../../desktop/dist/web`, `Makefile` becomes `cd apps/web`, and `.gitignore` becomes `apps/web/…`. Add `.superpowers/`, `packages/ui/storybook-static/` and `test-results/` to `.gitignore`. Check: `git grep -nE '(^|[^/a-z])web/' -- ':!docs' ':!apps'` shows no old path.
- [ ] **Step 5: Raise the minimum version to 13.3.** `LSMinimumSystemVersion` in `Info.plist`, `-target "$arch-apple-macos13.3"` in `build.sh`, and `README.md:14`.
- [ ] **Step 6: Write `AGENTS.md`.** 40 lines or fewer. It holds only the commands (`make check`, `make demo`, `make screenshots`), the rules from Global Constraints, and what to read (the spec, `glass_spec.md`). Put the rule about not opening windows first.
- [ ] **Step 7: Write the CI.** It runs on `push` and `pull_request`. Permissions are `contents: read`. `actions/checkout@v7`, `actions/setup-node@v7` (24), `actions/setup-go@v7`, `pnpm/action-setup@v6`. Two jobs: `server` runs `make check-server`, and `ui` runs `pnpm install --frozen-lockfile` and then `make check-ui`.
- [ ] **Step 8: Confirm that everything is the same as before the move.**

Run: `make check`, `pnpm --filter pace-web build`, `make desktop`
Expected: all exit with code 0. The web build's file sizes match Step 1. `desktop/dist/Pace.app/Contents/Info.plist` says 13.3. Do not open the app. For `make demo`, start it, check that `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/` returns 200, and stop it.

- [ ] **Step 9: Commit** `refactor(repo): move the web app to apps/web and create a pnpm workspace`

---

### Task 2: Token sources and the CSS build

**Files:**
- Create: `packages/tokens/package.json`, `packages/tokens/src/*.json`, `packages/tokens/build.mjs`, `packages/tokens/build.test.mjs`
- Modify: `.gitignore` (`packages/tokens/generated/` and the reason), `Makefile`

**Interfaces:**
- Produces:
  - `build(srcDir: string): { tokensCss: string, tailwindCss: string, resolved: Resolved }`. If a source is wrong, it throws a `TokenError` (its message contains the file name and the token name). `node build.mjs` writes the result to `generated/tokens.css`, `generated/tailwind.css` and `generated/resolved.json`
  - `Resolved = { light: Record<string, { hex: string, alpha: number }>, dark: … }`. The keys are token names such as `bg.canvas`, `base.neutral.1` and `glass.fill.hover`
  - The package `@pace/tokens`: `exports` has `./tokens.css` and `./tailwind.css`. The scripts `prepare` and `build` are `node build.mjs`, and `test` is `node --test`

- [ ] **Step 1: Create the source JSON.** With a throwaway script in a temporary folder, convert `research_notes/디자인 토큰 초기값/candidates.json` (id `C`) and `research_notes/글래스 재질/glass_tokens.json`. Do not commit the script. Every color is `{ "colorSpace": "srgb", "components": [r,g,b], "alpha"?, "hex" }`, and the components are recomputed from the hex and written to four decimal places.

| File | Contents |
|---|---|
| `base.{theme}.json` | `base.white`, `base.{neutral,accent}.1~12`, `base.{success,warning,danger,info}.{3,7,9,10,11}`. C's `primitives` |
| `color.{theme}.json` | The 44 `semantic` colors of C. With a `ref`, an alias of the form `"{base.neutral.1}"`; without one (`overlay`), a value. Also the glass tokens `glass.{thin,regular,pane}.tint`, `glass.fill.*`, `glass.ink.*`, `glass.scrim` |
| `size.json` | The dimensions in the name table below. `{ "value": 36, "unit": "px" }` |
| `text.json` | `font.sans`, `font.mono`, `font.weight.{regular 400, medium 500, semibold 600}`, 11 text styles (`typography`) |
| `effect.{theme}.json` | `glass.{theme}` from `glass_tokens.json` minus what went to color, plus `wall.{theme}`. The structure is unchanged, including `$extensions` |
| `rules.json` | `glass`: `$extensions["app.pace.glass"]` from `glass_tokens.json`, unchanged. `pairs`: the 109 pairs in C's `contrast` that have `required`, as `[text, background, threshold]` (the same for both themes). `shadowPalette`: `["#2b2b2b", "#ffffff", "#000000"]` |

- [ ] **Step 2: Write the failing tests.** `build.test.mjs`. `withSrc(mutate)` is a helper that copies `src/` to a temporary folder, changes it, and returns the path.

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

The test names say, in order: role color aliases resolve to values; no base color reaches the CSS; two theme blocks come out; only font sizes are in rem; backdrop-filter comes out as a literal with its prefix. The last group is "blocks: …" with these cases: an alias that does not exist, a name missing only in dark, hex and components that differ, a unit other than px, var() in backdrop-filter, url() in backdrop-filter.

- [ ] **Step 3: See the tests fail.** Run: `pnpm --filter @pace/tokens test` / Expected: FAIL because `build.mjs` does not exist
- [ ] **Step 4: Write `build.mjs`.** It depends only on the Node standard library. The allowed `$type` values are `color`, `dimension`, `number`, `fontFamily`, `fontWeight`, `typography`, `shadow` and `gradient`. `tokens.css` contains the following, in this order.
  1. The variables for `:root, [data-theme="light"]` and `[data-theme="dark"]`. A role color's name has its dots replaced with hyphens, and the glass variable names follow `rules.glass.cssVariables`. Each block also sets `color-scheme`
  2. `.glass-thin`, `.glass-regular`, `.glass-pane` and `.wall-surface` in `@layer components`. They look the same as the CSS in `glass_spec.md` 5.1 and 6.1. `backdrop-filter` is written per theme from the `css.backdropFilter` string in `effect`, together with a `-webkit-` line
  3. `rules.glass.stateCss.thin` and `.fill`, unchanged
  4. All of the solid surface rule CSS in `glass_spec.md` 6.1
  5. Shell mode: under `:root[data-shell="macos"]`, `--wall` is `bg.sidebar` with alpha 0.94 in light and 0.90 in dark. `html` and `body` are transparent
  6. Global text rules: `word-break: keep-all; overflow-wrap: break-word; font-synthesis: none`

  Right before writing the output, it inspects the result string. It throws a `TokenError` if a `backdrop-filter` line contains `var()` or `url()`, if its `-webkit-` counterpart is missing, or if `corner-shape` appears.
- [ ] **Step 5: Emit the Tailwind mapping.** It is a single `@theme inline` block. First it clears `--color-*`, `--text-*`, `--radius-*`, `--shadow-*`, `--font-*`, `--font-weight-*`, `--blur-*`, `--leading-*` and `--tracking-*` with `initial`. Then it maps the tokens by the rules below.

| Token | Tailwind variable | Class to use |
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
| Text style `N` | `--text-N`, `--text-N--line-height`, `--letter-spacing`, `--font-weight` | `text-ui` |
| Font family, weight | `--font-sans`, `--font-mono`, `--font-weight-{normal,medium,semibold}` | `font-medium` |

The names and values in `size.json` are as follows. Replace the dots in the left-hand name with hyphens and append it to the prefix on the right.

| Name | Value (px) | Prefix |
|---|---|---|
| `spacing` | 4 | `--spacing` alone (the base for multiples) |
| `control.{sm,md,lg}`, `icon-button.{sm,md}`, `icon.{sm,md}` | 28·36·40, 28·32, 16·18 | `--spacing-` |
| `row.{nav,menu,list,table,group-header}`, `header` | 32·32·40·36·36, 56 | `--spacing-` |
| `button-padding.{sm,md,lg}` | 12·14·16 | `--spacing-` |
| `wall-inset`, `plate-gap` | 8, 8 | `--spacing-` |
| `sidebar.{default,min,max}`, `context-panel.{properties,preview}`, `document.{measure,measure-wide}` | 260·240·400, 320·480, 736·832 | `--container-` |
| `radius.{xs,sm,md,lg}` | 3·6·8·12 | `--radius-` |
| `radius.{capsule,plate,button,field,checkbox,nav-row,menu-item,palette-item}` | 9999·12·9999·8·4·8·8·8 | `--radius-` |
| `radius.{menu,popover,palette,dialog,toast,floating-bar,composer,tooltip}` | 12·12·16·20·9999·9999·22·8 | `--radius-` |

- [ ] **Step 6: See the tests pass.** Run: `pnpm --filter @pace/tokens test` / Expected: PASS. In a fresh clone, `pnpm install` alone creates the three files in `generated/`.
- [ ] **Step 7: Wire it in.** Add `pnpm --filter @pace/tokens test` to `make check-ui`. In the codegen paragraph of `.gitignore`, write down the exception and the reason (otherwise a PR in which a designer edited only the sources would always fail).
- [ ] **Step 8: Commit** `feat(tokens): generate CSS variables and the Tailwind mapping from DTCG sources`

---

### Task 3: Contrast check

**Files:**
- Create: `packages/tokens/check/contrast.mjs`, `contrast.test.mjs`
- Create (moved): `packages/tokens/check/glass_contrast.py`, `check/shell_wall.py`. The originals stay in `research_notes/글래스 재질/`
- Modify: `packages/tokens/package.json` (the `check` script), `packages/tokens/src/rules.json`, `Makefile`

**Interfaces:**
- Consumes: `build(srcDir).resolved`; `pairs`, `glass` and `shadowPalette` in `rules.json`
- Produces: `contrast(hexA: string, hexB: string): number`, `failures(resolved, pairs): { theme, fg, bg, ratio, required }[]`. `pnpm --filter @pace/tokens check` exits with code 1 if any one of the three checks fails

- [ ] **Step 1: Record the output before the move.** Save the output of the two Python scripts in `research_notes/글래스 재질/` to a temporary folder. The last line is `결과: 통과 248, 실패 0` (result: 248 passed, 0 failed).
- [ ] **Step 2: Write the failing tests.**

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

The test names say, in order: WCAG ratio; the current tokens all pass; making the faint text lighter fails; the shortcut on a danger item in a menu is checked too.

- [ ] **Step 3: See them fail, then write `contrast.mjs`.** It computes with 8-bit hex, and the sRGB threshold is 0.04045. Add `["text.secondary", "status.danger.subtle", 4.5]` to `rules.pairs` (light 7.96, dark 7.39).
- [ ] **Step 4: Change only the part of the Python that reads input.** `load()` in `glass_contrast.py` becomes `load(src_dir, resolved_path)`. The shape it returns stays the same as now.
  - `tok['glass'][theme]` is the deep merge of `glass` from `color.{theme}.json` and `effect.{theme}.json`
  - `tok['wall'][theme]` is `wall` from `effect`, and `tok['$extensions']['app.pace.glass']` is `glass` from `rules.json`
  - `sem[theme]` is every name in `resolved.json` that does not start with `base.` or `glass.`
  - The palette is the hex values of `base.*` (except `base.category.*`), `sem` and `shadowPalette`. Including the category colors would loosen the check "is this color in the C palette"
  - `shell_wall.py` calls the new `load()`. Do not change a single line of the calculation code in either file
- [ ] **Step 5: Check that the numbers are unchanged.**

Run: `pnpm --filter @pace/tokens build && python3 -I packages/tokens/check/glass_contrast.py | diff old-output -`
Expected: only the first line, which prints the file paths, differs. `shell_wall.py` has no difference

- [ ] **Step 6: Break it on purpose.** With the alpha of `glass.regular.tint` in `color.light.json` changed to 0.60, `check` exits with code 1. Revert it.
- [ ] **Step 7: Add `pnpm --filter @pace/tokens check` to `make check-ui` and commit** `feat(tokens): check text and glass contrast in CI`

---

### Task 4: Eight category colors

**Files:**
- Modify: `packages/tokens/src/base.{light,dark}.json`, `color.{light,dark}.json`, `rules.json`, `packages/tokens/build.mjs`, `build.test.mjs`

**Interfaces:**
- Produces: `subtle`, `solid` and `text` for the roles `category.1` to `category.8`. The classes `bg-category-1-subtle`, `bg-category-1`, `text-category-1`

The values were computed in OKLCH: fix the hue angle, then take the first lightness that exceeds 4.7:1 on every `bg.*` and on the color's own subtle background. Red and green have lower chroma than the status colors.

| Number | Hue angle | Light subtle(3) / solid(9) / text(11) | Dark subtle / solid / text |
|---|---|---|---|
| 1 indigo | 285 | `#f0f0ff` `#6e66c3` `#6056b2` | `#24233c` `#6e66c3` `#908dd9` |
| 2 purple | 312 | `#f7edfe` `#925bb2` `#824ba0` | `#2e2036` `#925bb2` `#af84ca` |
| 3 pink | 345 | `#feecf5` `#ab5489` `#994478` | `#361d2b` `#ab5489` `#c77ea8` |
| 4 red | 22 | `#ffedec` `#a95c5b` `#964c4b` | `#3a1d1c` `#a95c5b` `#c58582` |
| 5 orange | 55 | `#ffeee4` `#a16336` `#8f5325` | `#372010` `#a16336` `#be8a67` |
| 6 olive | 110 | `#f2f4e1` `#747532` `#656622` | `#28280c` `#747532` `#969864` |
| 7 green | 160 | `#e4f7ec` `#397f5d` `#276f4e` | `#0f2d1f` `#397f5d` `#6ba184` |
| 8 teal | 205 | `#dff7fa` `#0d7e88` `#076d76` | `#012d31` `#0d7e88` `#59a0a8` |

- [ ] **Step 1: Write the failing tests.** `resolved.light['category.1.solid'].hex === '#6e66c3'`, `tailwindCss` contains `--text-color-category-8: var(--category-8-text);`, and `rules.pairs` has 80 pairs that contain `category.`.
- [ ] **Step 2: Add the values and the pairs.** Put the values in `base.category.N.{3,9,11}` and the aliases in `color`. The pairs for each number are `text` at 4.5 on the eight `bg.*` colors and on its own `subtle`, and `text.on-accent` at 4.5 on `solid`. In the `tailwind.css` rules, `subtle` and `solid` are backgrounds and `text` is text.
- [ ] **Step 3: Verify and commit.** Run: `make check-ui` / Expected: PASS, and the glass check still says `통과 248, 실패 0` (248 passed, 0 failed). Commit `feat(tokens): add category colors for labels and the calendar`

---

### Task 5: The UI package and Button

**Files:**
- Create: `packages/ui/package.json`, `tsconfig.json`, `vitest.config.ts`, `.storybook/{main.ts,preview.tsx,doc.ts,DocPage.tsx}`, `src/styles.css`, `src/fonts/PretendardVariable.woff2` (copied from `apps/web`; git stores identical content only once), `src/button/Button.tsx`, `src/button/Button.stories.tsx`, `src/foundations/Colors.stories.tsx`, `src/foundations/Typography.stories.tsx`
- Modify: `Makefile`, `.github/workflows/check.yml`

**Interfaces:**
- Consumes: `@pace/tokens/tokens.css`, `@pace/tokens/tailwind.css`
- Produces:

```ts
// @pace/ui/button
export type ButtonProps = Omit<ComponentPropsWithRef<'button'>, 'className' | 'style'> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'  // default 'secondary'
  size?: 'sm' | 'md' | 'lg'                                // default 'md'
}
export function Button(props: ButtonProps): ReactElement

// .storybook/doc.ts
export type PaceDoc = {
  summary: string; useWhen: string; avoidWhen: string
  keyboard: [keys: string, action: string][]
  status: 'experimental' | 'ready' | 'deprecated'
  a11yReviewed?: string  // YYYY-MM-DD. Required only for ready
}
export function assertDoc(title: string, doc: unknown): asserts doc is PaceDoc
```

- [ ] **Step 1: Set up the package.** `exports` has `./styles.css` and `./button` (`./src/button/Button.tsx`). There is no root `.` export. Write the versions exactly as in the Tech Stack at the top of this plan. These settings are fixed:
  - `styles.css`: `@import "tailwindcss"`, the two token files, `@source "."`, `@font-face` (weight `45 920`, `font-display: swap`)
  - `.storybook/main.ts`: `@storybook/react-vite`, the addons `addon-vitest`, `addon-a11y` and `addon-docs`, `core.disableTelemetry: true`, and `@tailwindcss/vite` in `viteFinal`. The stories are `../src/**/*.stories.tsx`, or `../fixtures/**/*.stories.tsx` when the environment variable `PACE_FIXTURES=1` is set
  - `.storybook/preview.tsx`: writes the global `theme` (`light` by default, `dark`) to `document.documentElement.dataset.theme`, and the background is `bg-canvas`. `parameters.a11y = { test: 'error', context: { exclude: ['[data-base-ui-focus-guard]'] } }`. In `beforeEach`, a story without the `foundation` tag goes through `assertDoc(title, parameters.pace)`. `parameters.docs.page` is `DocPage` (summary, when to use and when not to, status, keyboard table, stories)
  - `vitest.config.ts`: the `storybookTest` plugin, the `playwright()` provider, `headless: true`, and the instances `chromium` and `webkit`
- [ ] **Step 2: Write the failing stories.** These are the names and assertions in `Button.stories.tsx`.

```tsx
export const Default    // args: children '저장' (Save), onClick: fn()
  // Focus with Tab, then pressing {Enter} and {Space} calls onClick twice. outline-width is '2px'
export const Variants   // four variants × three sizes on one screen. The heights are 28, 36, 40
export const Disabled   // clicking calls onClick 0 times
export const InForm     // pressing a Button inside <form onSubmit={fn()}> calls onSubmit 0 times, or 1 time with type="submit"
export const LargeText  // with documentElement.style.fontSize = '32px', button.scrollHeight <= button.clientHeight. Restore it at the end
export const LongLabel  // '다음 주 휴가 신청서 보내기' (Send next week's time-off request) in a 120px wide box stays on one line (height 36)
```

Put the type test in the same file: `// @ts-expect-error className is not accepted` above `<Button className="x">저장</Button>`.

- [ ] **Step 3: See the failure.** Run: `pnpm --filter @pace/ui exec playwright install --only-shell chromium webkit && pnpm --filter @pace/ui test` / Expected: FAIL because `Button` does not exist
- [ ] **Step 4: Write `Button`.** It wraps `@base-ui/react/button`. Capsule shape (`rounded-button`), `text-ui font-medium`, no line wrapping. The height is set with `min-h-control-*`, so it grows with larger text. The horizontal padding is `px-button-padding-*`. The focus ring is `focus-visible:outline-2 outline-offset-2 outline-focus`. The disabled state is `text-disabled`. The colors are as follows.

| variant | Background / hover | Text | Border |
|---|---|---|---|
| primary | `accent` / `accent-hover` | `on-accent` | none |
| secondary | `raised` / `hover` | `primary` | `border-default` 1px |
| ghost | transparent / `fill-hover` | `primary` | none |
| danger | `danger-subtle` / same background with a 1px `border-danger` | `danger` | transparent 1px |

- [ ] **Step 5: Write the color and text pages.** Their tag is `foundation`. `Colors` shows the role colors, and the status colors side by side with the eight category colors (the name on the subtle background, white text on the solid background). `Typography` shows the 11 text styles with real sentences from work. `micro` is used only for numbers and shortcuts.
- [ ] **Step 6: See them pass.** Run: `pnpm --filter @pace/ui test && pnpm --filter @pace/ui typecheck` / Expected: PASS in both browsers. `assertDoc` throws an error containing the story title when `summary` is empty, and when `status: 'ready'` has no `a11yReviewed` (break it once in a story and revert; the permanent test is in Task 9).
- [ ] **Step 7: Wire it in and commit.** Add `typecheck` and `test` to `make check-ui`, and `playwright install --with-deps --only-shell chromium webkit` to the CI `ui` job. Commit `feat(ui): build Button on top of the Storybook checks`

---

### Task 6: Code rule checks

**Files:**
- Create: `.oxlintrc.json`, `scripts/check-raw-values.mjs`, `scripts/check-raw-values.test.mjs`
- Modify: the root `package.json` (devDependencies `oxlint` 1.99.0, `eslint-plugin-better-tailwindcss` 4.12.0, `tailwindcss` 4.3.5), `Makefile`

**Interfaces:**
- Produces: `findRawValues(source: string): { line: number, text: string, rule: 'color' | 'arbitrary' | 'backdrop' }[]`, `LEGACY: string[]` (the old files excluded from the check). Both are in `scripts/check-raw-values.mjs`

- [ ] **Step 1: Write the failing tests.**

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

The test names say, in order: "catches: …"; "lets through: …"; every file in the list of old screens exists. The sample `// 이슈 #123` is a comment that says "issue #123".

- [ ] **Step 2: See them fail, then write the script.** It looks at `.ts`, `.tsx` and `.css` files in `apps/` and `packages/ui/src`. `LEGACY` is `App.tsx`, `Editor.tsx`, `Workspace.tsx`, `main.tsx`, `handoff.ts` and `index.css` in `apps/web/src/`. Do not exclude the whole folder. New files must be checked. If there is a violation, it prints `file:line rule text` and exits with code 1.
- [ ] **Step 3: Write `.oxlintrc.json`.**
  - `jsPlugins: ["eslint-plugin-better-tailwindcss"]`, `settings["better-tailwindcss"].entryPoint: "packages/ui/src/styles.css"`
  - `better-tailwindcss/no-unknown-classes`: `error`. `ignore` has `row`, `fill-capsule`, `wall-surface`, `glass-thin`, `glass-regular` and `glass-pane`. The rule is off for the old files
  - In `apps/**`, `no-restricted-imports` blocks `@base-ui/**` and `lucide-react` with the message "@pace/ui를 쓴다" (use @pace/ui). **Writing it as `@base-ui/*` misses `@base-ui/react/menu`**
  - Block `apps/**` and `pace-web` in `packages/ui/**`, and `@pace/ui/**` in `packages/tokens/**`
- [ ] **Step 4: Break the rules on purpose.** Create a temporary file in `apps/web/src/` with imports of `@base-ui/react/menu` and `lucide-react` and with `className="bg-primary"`. Three errors appear. Delete the file. The permanent test is in Task 9.
- [ ] **Step 5: Add `pnpm exec oxlint`, `node scripts/check-raw-values.mjs` and `node --test scripts/` to `make check-ui` and commit** `feat(ui): block raw values and wrong imports`

---

### Task 7: Menu and glass

**Files:**
- Create: `packages/ui/src/menu/Menu.tsx`, `src/menu/Menu.stories.tsx`, `.storybook/assertions.ts`, `packages/ui/playwright.config.ts`, `packages/ui/tests/glass-off.spec.ts`
- Modify: `packages/ui/package.json` (`./menu`), `.storybook/preview.tsx`, `Makefile`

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
export async function expectRowInk(row: Element): Promise<void>   // .text-tertiary inside the row is drawn in the --text-secondary color
export function expectNoNestedGlass(root?: ParentNode): void      // throws if there is nested glass
```

- [ ] **Step 1: Write the failing stories.** After pressing a key, wait for focus with `toHaveFocus()`. When a story waited only for `data-highlighted`, the highlight jumped back to the first item while the menu was opening, and the result differed in about 15 out of 40 runs.

```tsx
export const Keyboard
  // Focus on the trigger, {Enter} → focus on '이름 바꾸기' (Rename). {ArrowDown} → focus on '복제' (Duplicate), expectRowInk(the 복제 row)
  // {Enter} → onSelect 1 time, the menu closes and focus returns to the trigger
export const Pointer      // hovering a row with the mouse gives expectRowInk(row)
export const Escape       // {Escape} → closes, focus on the trigger, onSelect 0 times
export const Danger       // when the '삭제' (Delete) row is highlighted, the background is --status-danger-subtle and the text is --status-danger-text
export const DisabledItem // The second item is disabled. {ArrowDown} → focus on the disabled item. {Enter} and a click both give onSelect 0 times, and the menu stays open
                          // If the first item is disabled, the menu opens with focus on the first enabled item
export const LongList     // 60 items. popup height ≤ screen height, {End} → the last item is inside the visible area of the popup
export const AtEdge       // a trigger at the bottom right of the screen. The popup's rectangle is inside the screen
```

- [ ] **Step 2: See the failure, then write `Menu`.** Use `@base-ui/react/menu` and pass the trigger as `<Menu.Trigger render={trigger} />`. The popup is `glass-regular rounded-menu p-1 text-ui`, the gap to the trigger is 4, and the maximum height is the `--available-height` that Base UI provides. A row is `row min-h-row-menu rounded-menu-item px-2`. A highlighted row has `data-highlighted:bg-fill-hover` and an inner focus ring (`focus-visible:outline-2 -outline-offset-2 outline-focus`). A highlighted `danger` row is the opaque `bg-danger-subtle`. The shortcut is `text-tertiary text-caption`.
- [ ] **Step 3: Look for nested glass in every story.** Call `expectNoNestedGlass()` in `afterEach` in `preview.tsx`. The selector is `:is(.glass-thin, .glass-regular, .glass-pane) :is(.glass-thin, .glass-regular, .glass-pane)`.
- [ ] **Step 4: Test turning the glass off.** `tests/glass-off.spec.ts` opens the built Storybook with Playwright. It does not start a server. `page.route('http://ui.test/**', r => r.fulfill({ path: … }))` serves the files in `storybook-static/`. It waits for the story until `globalThis.__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished'`.

```ts
for (const theme of ['light', 'dark']) for (const [name, setup] of [
  ['대비 증가', p => p.emulateMedia({ contrast: 'more' })],
  ['강제 색', p => p.emulateMedia({ forcedColors: 'active' })],
  ['앱 설정', p => p.evaluate(() => (document.documentElement.dataset.glass = 'off'))],
  ['macOS 14 이하 셸', p => p.evaluate(() => (document.documentElement.dataset.backdrop = 'unverified'))],
]) test(`${name}이면 메뉴가 단단한 면이다 (${theme})`, …)
  // backdropFilter of .glass-regular is 'none'. Except in forced colors, the alpha of backgroundColor is 1
test('기본은 유리다', …)  // backdropFilter contains 'blur(24px)'
```

The test names say, in order: "with …, the menu is a solid surface", for Increase contrast, forced colors, the app setting, and the shell on macOS 14 or earlier; the default is glass.

- [ ] **Step 5: See it pass.** Run: `pnpm --filter @pace/ui test && pnpm --filter @pace/ui test:behavior` / Expected: PASS. `test:behavior` is `storybook build --quiet --disable-telemetry` followed by `playwright test glass-off`. Add it to `make check-ui`.
- [ ] **Step 6: Check that it is stable.** Run: `pnpm --filter @pace/ui exec playwright test glass-off --repeat-each=10` / Expected: all PASS
- [ ] **Step 7: Commit** `feat(ui): build a keyboard-operable Menu on glass`

---

### Task 8: Screenshots

**Files:**
- Create: `packages/ui/tests/screenshots.spec.ts`, `packages/ui/tests/__screenshots__/*.png`
- Modify: `packages/ui/playwright.config.ts`, `Makefile`, `.github/workflows/check.yml`

**Interfaces:**
- Consumes: the `page.route` approach and the `phase === 'finished'` wait from Task 7. Extract them to `openStory(page: Page, id: string, theme: 'light' | 'dark'): Promise<void>` in `tests/open-story.ts` so that both files can use them
- Produces: `make screenshots` (updates the baseline images), `make screenshots-check` (only compares)

- [ ] **Step 1: Write the test.** For every `type === 'story'` in `storybook-static/index.json`, take a light and a dark screenshot. The name is `{id}-{theme}.png`, the size is 800×600, motion is reduced, and it waits for `document.fonts.ready`. The baseline image folder is `tests/__screenshots__/`, and `forbidOnly: true`.
- [ ] **Step 2: Write the `make` targets.** Build Storybook on the Mac and run only Playwright in the container. The native files in `node_modules` are for macOS, so the container cannot build.

```sh
docker run --rm --platform linux/amd64 --ipc=host -v "$PWD":/work -w /work/packages/ui \
  mcr.microsoft.com/playwright:v1.66.1-noble node node_modules/@playwright/test/cli.js test screenshots
```

`make screenshots` appends `--update-snapshots`. If Docker is off, it prints "Docker를 켜 주세요" (please turn on Docker) and stops. It does not start Docker itself.

- [ ] **Step 3: Take the baselines and check that they are stable.** Run: `make screenshots && make screenshots-check && make screenshots-check` / Expected: PASS both times
- [ ] **Step 4: Look at the images.** Open Button, Menu, Colors and Typography in light and dark. Check that the text is in Pretendard, that nothing is clipped, and that what is behind the menu shows through its glass. If something looks wrong, fix the component and take the screenshots again.
- [ ] **Step 5: Add a `screenshots` job to CI and commit** `test(ui): guard the light and dark screens with screenshots`. When it fails, CI uploads `test-results/`.

---

### Task 9: Confirm that every violation fixture is caught

**Files:**
- Create: `packages/ui/fixtures/violations.stories.tsx`, `packages/ui/fixtures/source/{boundary,deprecated,unknown-class,raw}.tsx`, `packages/ui/scripts/verify-violations.mjs`
- Modify: `Makefile`, `AGENTS.md`

**Interfaces:**
- Consumes: `PACE_FIXTURES=1`, `findRawValues`, `expectRowInk`, `expectNoNestedGlass`, `assertDoc`
- Produces: `make check-violations`. For each row of the table in section 9 of the spec it prints `잡음` (caught) or `놓침` (missed), and exits with code 1 if even one is missed

- [ ] **Step 1: Write down the violation fixtures and the errors to expect.** Failing is not enough. Each must fail for the right reason.

| Row in section 9 of the spec | Violation fixture | What the output must contain |
|---|---|---|
| Story error | `throw new Error('의도한 오류')` (intended error) while rendering | `의도한 오류` |
| Accessibility | `<button />` without a name | `button-name` |
| Keyboard | Enter on `div role="button" tabIndex={0} onClick` | `toHaveBeenCalled` |
| Color of the highlighted row | `expectRowInk` on a row without the `row` class | `--text-secondary` |
| Glass inside glass | `glass-thin` inside `glass-regular` | `겹친 유리` (nested glass) |
| Story documentation | no `parameters.pace` | `summary` |
| Appearance | a temporary folder with the light and dark baseline images swapped | `toHaveScreenshot` |
| Raw values | `#fff`, `bg-[red]` and `backdrop-blur-md` in `source/raw.tsx` | all three rules |
| Unknown class | `bg-primary` in `source/unknown-class.tsx` | `Unknown class detected: bg-primary` |
| Import boundaries, deprecation | `@base-ui/react/menu`, `lucide-react`, a deprecated path | `no-restricted-imports` three times |

- [ ] **Step 2: Write `verify-violations.mjs`.** The stories run with `PACE_FIXTURES=1 vitest run --reporter=json`, and the appearance row runs Playwright with its baseline folder switched by an environment variable. For the source fixtures, a temporary oxlint config applies the `apps/` rules. The deprecation rule is also tested only in this config, because no component is really deprecated yet. The runs are independent of each other, so run them at the same time. Exclude `fixtures/` from the normal checks.
- [ ] **Step 3: Verify.** Run: `make check-violations` / Expected: all 10 rows say `잡음`, exit code 0. Then remove `expectNoNestedGlass()` from `preview.tsx` for a moment: only that row says `놓침` and the exit code is 1. Revert it.
- [ ] **Step 4: Finish `AGENTS.md`.** The order for adding a component (story first, `parameters.pace`, screenshots), how to deprecate one (a `@deprecated` comment and one line in `.oxlintrc.json`), and the three rules that no machine catches (no blue or status-colored text on a state row over glass, at most three surfaces blurring at once, never convey meaning by color alone).
- [ ] **Step 5: Run everything and commit.** Add `make check-violations` to `make check` and to the CI `ui` job. The screenshot row takes temporary baselines on the spot, so that it can be tested without Docker. Run: `make check && make screenshots-check` / Expected: exit code 0. Commit `test(ui): confirm that every rule violation is caught`

## For the next plans

**App shell**

- The Increase contrast border on the content plate (`border.strong` 1px)
- `isolation: isolate` on the app root. The menu's z-index is auto, so a header with a z-index covers it
- The theme script to put in `<head>`
- Matching the app's React version to the peer range of `@pace/ui`. pnpm links workspace packages, so `@pace/ui` uses the React from its own devDependencies. Even within the range, a different version puts two Reacts in the app (19.3.0 and 19.3.1 today), so make them exactly the same version
- The uppercase constant rule catches `STORAGE_KEY = 'pace.theme'`
- The path string `"/tasks/[0]"` is reported as an arbitrary value, and there is no way to exempt it

**The other components**

- An Icon API. Today `MenuItem.icon` is a `LucideIcon`, and the app cannot import `lucide-react`
- Allowing the Base UI variables that Tabs and Toast use in the raw value check
- The entrance motion (`motion` in `rules.json`)
- Extending `expectRowInk` to the border color, when a border is first drawn inside a row on glass
- A test for the keyboard focus ring in forced colors
- Screenshots of the first component that draws `--glass-border-on-fill` and `--glass-focus-ring-thin`
- A tag that leaves stories out of the screenshots, once more of them end up looking the same

**Figma plugin**

- Two colors have copies, so changing one alone fails the check as a color outside the palette. Light `accent.5` is also in the wall gradient in `effect.light.json`, and dark `neutral.4` is also in the glass tint in `color.dark.json`. The copies must be changed together with them
- A shadow string and its component values can drift apart. No check compares the two
- `check` stops at the first failure
- The stories write 28·36·40·32px as numbers. Changing a size token means changing the stories too

**Checks.** Decide the first two before adding components.

- A component exported as an object (`Tabs = { List }`) escapes the `className` type test
- `toHaveStyle({ fontSize: '13px' })` in a story is blocked, and there is no way to exempt it
- The violation fixtures have no case inside a portal and no outline with zero width
- A commented-out line in `exports.test-d.ts` still counts as listed
- `className?: never` is caught as a violation
- `check-violations` does not notice when a line is missing from the `Makefile`
