import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { build } from './build.mjs'

const SRC = join(import.meta.dirname, 'src')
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
]) test(`막는다: ${name}`, () => assert.throws(() => build(withSrc(mutate)), { name: 'TokenError', message }))
