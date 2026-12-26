import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { build } from './build.mjs'

const SRC = join(import.meta.dirname, 'src')
const THEMES = ['light', 'dark']
const PX = { $type: 'dimension', $value: { value: 14, unit: 'px' } }
const tmp = mkdtempSync(join(tmpdir(), 'pace-tokens-'))
after(() => rmSync(tmp, { recursive: true }))

/** src/를 임시 폴더에 복사해 고친다. color.light.json은 s.color.light다. */
function withSrc(mutate) {
  const dir = mkdtempSync(join(tmp, 'src-'))
  cpSync(SRC, dir, { recursive: true })
  const files = readdirSync(dir).map(name => [name, JSON.parse(readFileSync(join(dir, name), 'utf8'))])
  const s = {}
  for (const [name, json] of files) {
    const [kind, theme] = name.replace('.json', '').split('.')
    if (theme) (s[kind] ??= {})[theme] = json
    else s[kind] = json
  }
  mutate(s)
  for (const [name, json] of files) writeFileSync(join(dir, name), JSON.stringify(json))
  return dir
}

test('역할 색의 별칭을 값으로 푼다', () => {
  const { resolved } = build(SRC)
  assert.equal(resolved.light['bg.canvas'].hex, '#ffffff')
  assert.equal(resolved.light['accent.solid'].hex, '#196ee0')
  assert.equal(resolved.light['category.1.solid'].hex, '#6e66c3')
  assert.equal(resolved.dark['bg.sidebar'].hex, '#0e0e0e')
  assert.equal(resolved.light['overlay'].alpha, 0.36)
})
test('분류 색 여덟 개의 대비를 쌍 80개로 본다', () => {
  const { pairs } = JSON.parse(readFileSync(join(SRC, 'rules.json'), 'utf8'))
  assert.equal(pairs.filter(pair => pair.join().includes('category.')).length, 80)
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
test('토큰 종류마다 정한 Tailwind 이름으로 잇는다', () => {
  const css = build(SRC).tailwindCss
  for (const line of [
    '--background-color-canvas: var(--bg-canvas);',
    '--text-color-on-accent: var(--text-on-accent);',
    '--border-color-strong: var(--border-strong);',
    '--background-color-accent: var(--accent-solid);',
    '--background-color-accent-hover: var(--accent-solid-hover);',
    '--background-color-accent-subtle: var(--accent-subtle);',
    '--text-color-accent: var(--accent-text);',
    '--background-color-danger: var(--status-danger-solid);',
    '--background-color-danger-hover: var(--status-danger-solid-hover);',
    '--background-color-danger-subtle: var(--status-danger-subtle);',
    '--text-color-danger: var(--status-danger-text);',
    '--border-color-danger: var(--status-danger-border);',
    '--background-color-category-1: var(--category-1-solid);',
    '--background-color-category-1-subtle: var(--category-1-subtle);',
    '--text-color-category-8: var(--category-8-text);',
    '--background-color-checked: var(--control-checked);',
    '--text-color-on-checked: var(--control-on-checked);',
    '--outline-color-focus: var(--focus-ring);',
    '--background-color-overlay: var(--overlay);',
    '--background-color-fill-hover: var(--glass-fill-hover);',
    '--text-title-xl--letter-spacing: -0.8px;',
    '--text-title-xl--font-weight: 600;',
    '--font-weight-normal: 400;',
    '--spacing: 4px;',
    '--spacing-icon-button-sm: 28px;',
    '--spacing-header: 56px;',
    '--container-document-measure-wide: 832px;',
    '--radius-menu-item: 8px;',
    '--shadow-plate: var(--glass-plate-shadow);',
    '--shadow-dialog: var(--glass-dialog-shadow);',
  ]) assert.ok(css.includes(`  ${line}\n`), line)
})
test('셸 모드의 창 바탕은 유리를 끄는 규칙보다 약하다', () => {
  const css = build(SRC).tokensCss
  assert.match(css, /:root:where\(\[data-shell="macos"\]\) \{\s*--wall: rgb\(245 245 245 \/ 0\.94\);/)
  assert.match(css, /\[data-theme="dark"\]:where\(\[data-shell="macos"\]\) \{\s*--wall: rgb\(14 14 14 \/ 0\.9\);/)
})
test('대비를 높였을 때만 유리와 판에 진한 테두리를 두르고 안쪽 빛을 뺀다', () => {
  const css = build(SRC).tokensCss
  const edges = [...css.matchAll(/([^{}]*)\{\s*outline-color: var\(--border-strong\);\s*\}/g)].map(m => m[1].trim())
  assert.deepEqual(edges, [
    ':root[data-os-contrast="more"] :is(.glass-thin, .glass-regular, .glass-pane)',
    ':is(.glass-thin, .glass-regular, .glass-pane)',
  ])
  assert.match(css, /@media \(prefers-contrast: more\) \{\s*:is\([^)]*\) \{\s*outline-color/)
  for (const kind of ['float', 'dialog', 'pane']) {
    assert.equal(css.match(new RegExp(`--glass-${kind}-shadow: var\\(--glass-${kind}-shadow-outer\\);`, 'g')).length, 2)
    const outer = [...css.matchAll(new RegExp(`--glass-${kind}-shadow-outer: ([^;]*);`, 'g'))].map(m => m[1])
    assert.equal(outer.length, 2)
    for (const value of outer) assert.match(value, /^0 0 0 1px rgb\([^)]*\), 0 (?!.*inset)/)
  }
})
test('Tailwind 기본값을 지운 다음에 우리 토큰을 둔다', () => {
  const css = build(SRC).tailwindCss
  for (const cleared of ['color', 'container', 'drop-shadow', 'inset-shadow', 'text-shadow']) {
    const at = css.indexOf(`--${cleared}-*: initial;`)
    assert.ok(at > 0 && at < css.indexOf('var(--bg-canvas)'), cleared)
  }
})
for (const [name, mutate, message] of [
  ['없는 별칭', s => s.color.light.bg.canvas.$value = '{base.neutral.99}', /bg\.canvas.*base\.neutral\.99/],
  ['다크에만 없는 이름', s => delete s.color.dark.bg.hover, /bg\.hover/],
  ['hex와 components가 다름', s => s.base.light.base.white.$value.hex = '#fffffe', /base\.white/],
  ['px가 아닌 단위', s => s.size.control.md.$value.unit = 'rem', /control\.md/],
  ['backdrop-filter에 var()', s => s.effect.light.glass.thin.$extensions['app.pace'].css.backdropFilter = 'blur(var(--x))', /var\(\)/],
  ['backdrop-filter에 url()', s => s.effect.light.glass.thin.$extensions['app.pace'].css.backdropFilter = 'url(#lens)', /url\(\)/],
  ['접두사 없는 backdrop-filter', s => s.rules.glass.stateCss.thin += ' .x { backdrop-filter: blur(1px); }', /\.x.*-webkit-/],
  ['유리에 corner-shape', s => s.rules.glass.stateCss.thin += ' .x { corner-shape: squircle; }', /corner-shape/],
  ['라이트에만 없는 이름', s => delete s.effect.light.glass.rim, /effect\.light\.json.*glass\.rim/],
  ['돌고 도는 별칭', s => s.color.light.bg.canvas.$value = '{bg.canvas}', /bg\.canvas/],
  ['쓰지 않는 $type', s => s.size.header.$type = 'duration', /size\.json.*header.*duration/],
  ['그림자 안의 틀린 색', s => s.effect.dark.glass.edge.$value.color.hex = '#111111', /effect\.dark\.json.*glass\.edge/],
  ['600보다 굵은 글자', s => s.text.font.weight.semibold.$value = 700, /font\.weight\.semibold/],
  ['Tailwind 이름이 없는 토큰', s => s.size.gutter = { $type: 'dimension', $value: { value: 40, unit: 'px' } }, /size\.json.*gutter/],
  ['cssVariables가 없는 토큰을 가리킴', s => s.rules.glass.cssVariables['--glass-x'] = 'glass.{theme}.fill.none', /glass\.fill\.none/],
  ['색 파일에 치수', s => THEMES.forEach(t => s.color[t].bg.canvas = PX), /color\.light\.json.*bg\.canvas.*dimension/],
  ['치수 파일에 색', s => s.size.header = s.base.light.base.white, /size\.json.*header.*color/],
  ['치수 파일에 숫자', s => s.size.header = { $type: 'number', $value: 56 }, /size\.json.*header.*number/],
  ['글자 파일에 치수', s => s.text.typography.ui = PX, /text\.json.*typography\.ui.*dimension/],
  ['글자 스타일 자리에 굵기', s => s.text.typography.ui = s.text.font.weight.medium, /text\.json.*typography\.ui.*fontWeight/],
  ['배열로 쓴 글자 스타일', s => s.text.typography.ui.$value = [s.text.typography.ui.$value], /text\.json.*typography\.ui/],
  ['null인 알파', s => s.color.light.overlay.$value.alpha = null, /color\.light\.json.*overlay/],
  ['빈 글꼴 목록', s => s.text.font.sans.$value = [], /text\.json.*font\.sans/],
  ['두 테마 모두 없는 bg.sidebar', s => THEMES.forEach(t => delete s.color[t].bg.sidebar), /color\.light\.json.*bg\.sidebar/],
  ['두 테마 모두 없는 bg.raised', s => THEMES.forEach(t => delete s.color[t].bg.raised), /--bg-raised/],
  ['유리를 끌 때만 있는 변수', s => delete s.rules.glass.cssVariables['--glass-thin-tint'], /--glass-thin-tint/],
  ['rules.json에 glass가 없음', s => delete s.rules.glass, /rules\.json.*glass/],
  ['rules.json에 cssVariables가 없음', s => delete s.rules.glass.cssVariables, /rules\.json.*glass\.cssVariables/],
  ['rules.json에 stateCss가 없음', s => delete s.rules.glass.stateCss, /rules\.json.*glass\.stateCss\.thin/],
  ['rules.json에 stateCss.thin이 없음', s => delete s.rules.glass.stateCss.thin, /rules\.json.*glass\.stateCss\.thin/],
  ['rules.json의 stateCss.fill이 빔', s => s.rules.glass.stateCss.fill = '', /rules\.json.*glass\.stateCss\.fill/],
  ['rules.json에 stateCss.fill이 없음', s => delete s.rules.glass.stateCss.fill, /rules\.json.*glass\.stateCss\.fill/],
  ['셸 창 바탕의 알파가 모두 없음', s => delete s.rules.glass.shellWallAlpha, /rules\.json.*glass\.shellWallAlpha\.light/],
  ['셸 창 바탕의 다크 알파가 없음', s => delete s.rules.glass.shellWallAlpha.dark, /rules\.json.*glass\.shellWallAlpha\.dark/],
  ['셸 창 바탕의 알파가 1보다 큼', s => s.rules.glass.shellWallAlpha.light = 94, /rules\.json.*glass\.shellWallAlpha\.light/],
]) test(`막는다: ${name}`, () => assert.throws(() => build(withSrc(mutate)), { name: 'TokenError', message }))
