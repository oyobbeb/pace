import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** @typedef {Record<'light' | 'dark', Record<string, { hex: string, alpha: number }>>} Resolved */

const THEMES = ['light', 'dark']

/** 우리 토큰만 클래스가 되도록 지우는 Tailwind 기본값 */
const CLEARED = [
  'color', 'text', 'radius', 'shadow', 'drop-shadow', 'inset-shadow', 'text-shadow',
  'font', 'font-weight', 'blur', 'leading', 'tracking', 'container',
]

/**
 * 토큰 이름의 앞부분 → Tailwind 변수. 처음 맞는 줄을 쓰고, 남은 점은 하이픈이 된다.
 * null은 클래스로 내지 않는다는 뜻이다. 맞는 줄이 없으면 빌드가 실패한다.
 */
const TAILWIND = {
  color: [
    [/^bg\./, '--background-color-'],
    [/^text\./, '--text-color-'],
    [/^border\./, '--border-color-'],
    [/^accent\.solid/, '--background-color-accent'],
    [/^accent\.subtle$/, '--background-color-accent-subtle'],
    [/^accent\.text$/, '--text-color-accent'],
    [/^status\.(\w+)\.solid/, '--background-color-$1'],
    [/^status\.(\w+)\.subtle$/, '--background-color-$1-subtle'],
    [/^status\.(\w+)\.text$/, '--text-color-$1'],
    [/^status\.(\w+)\.border$/, '--border-color-$1'],
    [/^category\.(\d)\.solid$/, '--background-color-category-$1'],
    [/^category\.(\d)\.subtle$/, '--background-color-category-$1-subtle'],
    [/^category\.(\d)\.text$/, '--text-color-category-$1'],
    [/^control\.checked$/, '--background-color-checked'],
    [/^control\.on-checked$/, '--text-color-on-checked'],
    [/^focus\.ring$/, '--outline-color-focus'],
    [/^overlay$/, '--background-color-overlay'],
    [/^glass\.fill\./, '--background-color-fill-'],
    [/^glass\./, null],
  ],
  size: [
    [/^spacing$/, '--spacing'],
    [/^(control|icon-button|icon|row|button-padding)\./, '--spacing-$&'],
    [/^(header|wall-inset|plate-gap)$/, '--spacing-$&'],
    [/^(sidebar|context-panel|document)\./, '--container-$&'],
    [/^radius\./, '--radius-'],
  ],
  text: [
    [/^font\.weight\.regular$/, '--font-weight-normal'],
    [/^font\./, '--font-'],
    [/^typography\./, '--text-'],
  ],
}

/** 그림자만 따로 쓰는 클래스. 값이 아니라 변수에 이어야 대비 증가에서 안쪽 빛이 빠진다. */
const SHADOWS = ['plate', 'dialog']

export class TokenError extends Error {
  name = 'TokenError'
}

// ---------- 원본 읽기 ----------

/** 원본에 반드시 있어야 하는 값을 꺼낸다. 빈 값은 없는 것으로 친다. */
function need(type, value, where, name) {
  if (!value || typeof value !== type) throw new TokenError(`${where}: ${name}이 없다`)
  return value
}

function read(srcDir, file) {
  try {
    return JSON.parse(readFileSync(join(srcDir, file), 'utf8'))
  } catch (error) {
    throw new TokenError(`${file}: 읽을 수 없다. ${error.message}`)
  }
}

/** 그룹을 펴서 토큰 목록으로 만든다. DTCG의 $type은 그룹에서 물려받는다. */
function flatten(file, node, path = [], inheritedType) {
  const name = path.join('.')
  if (node === null || typeof node !== 'object') throw new TokenError(`${file}: ${name}: 토큰도 그룹도 아니다`)
  const type = node.$type ?? inheritedType
  if ('$value' in node) return [{ file, name, type, value: node.$value }]
  return Object.entries(node)
    .filter(([key]) => !key.startsWith('$'))
    .flatMap(([key, child]) => flatten(file, child, [...path, key], type))
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const isRatio = v => Number.isFinite(v) && v >= 0 && v <= 1

/** $type마다 [맞는 값인지, 맞는 값의 설명] */
const TYPES = {
  color: [
    v => v?.colorSpace === 'srgb' && /^#[\da-f]{6}$/i.test(v.hex) && (v.alpha === undefined || isRatio(v.alpha))
      && rgb(v.hex).every((byte, i) => Math.round(v.components?.[i] * 255) === byte),
    'colorSpace가 srgb이고, components와 hex가 같은 색이고, alpha가 0~1',
  ],
  dimension: [v => Number.isFinite(v?.value) && v.unit === 'px', '숫자와 px 단위'],
  number: [Number.isFinite, '숫자'],
  fontFamily: [v => Array.isArray(v) && v.length > 0 && v.every(f => typeof f === 'string'), '글꼴 이름이 하나 이상 든 배열'],
  fontWeight: [v => [400, 500, 600].includes(v), '400, 500, 600 가운데 하나'],
}
/** 여러 겹을 배열로 적을 수 있는 $type */
const LAYERED = ['shadow', 'gradient']
const COMPOSITES = {
  typography: { fontFamily: 'fontFamily', fontSize: 'dimension', fontWeight: 'fontWeight', letterSpacing: 'dimension', lineHeight: 'number' },
  shadow: { color: 'color', offsetX: 'dimension', offsetY: 'dimension', blur: 'dimension', spread: 'dimension' },
  gradient: { color: 'color', position: 'number' },
}

/** '파일: 토큰'마다 쓸 수 있는 $type. 처음 맞는 줄을 쓴다. */
const ALLOWED_TYPES = [
  [/^(base|color)\./, ['color']],
  [/^effect\./, ['color', 'dimension', 'number', 'shadow', 'gradient']],
  [/^size\./, ['dimension']],
  [/^text\.json: font\.weight\./, ['fontWeight']],
  [/^text\.json: font\./, ['fontFamily']],
  [/^text\.json: typography\./, ['typography']],
]

/** 별칭을 풀고 값을 검사한다. 별칭은 함께 넘긴 토큰 안에서만 찾는다. */
function resolve(tokens) {
  const byName = new Map(tokens.map(token => [token.name, token]))
  return tokens.map(token => {
    const where = `${token.file}: ${token.name}`
    const fail = message => { throw new TokenError(`${where}: ${message}`) }

    const allowed = ALLOWED_TYPES.find(([pattern]) => pattern.test(where))?.[1] ?? []
    if (!allowed.includes(token.type)) fail(`여기에는 $type ${token.type}을 쓸 수 없다. 쓸 수 있는 것: ${allowed.join(', ') || '없음'}`)

    const deref = (value, trail) => {
      if (Array.isArray(value)) return value.map(v => deref(v, trail))
      if (value !== null && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, deref(v, trail)]))
      }
      const target = typeof value === 'string' && value.match(/^\{(.+)\}$/)?.[1]
      if (!target) return value
      if (!byName.has(target)) fail(`가리키는 ${target}이 없다`)
      if (trail.includes(target)) fail(`별칭이 ${target}으로 되돌아온다`)
      return deref(byName.get(target).value, [...trail, target])
    }

    const check = (type, value) => {
      if (Object.hasOwn(COMPOSITES, type)) {
        for (const layer of LAYERED.includes(type) ? [value].flat() : [value]) {
          for (const [key, partType] of Object.entries(COMPOSITES[type])) check(partType, layer?.[key])
        }
        return
      }
      const [isValid, expected] = TYPES[type]
      if (!isValid(value)) fail(`${type} 값은 ${expected}이어야 한다: ${JSON.stringify(value)}`)
    }

    const value = deref(token.value, [token.name])
    check(token.type, value)
    return { ...token, value }
  })
}

function assertSameNames(light, dark) {
  for (const [from, to] of [[light, dark], [dark, light]]) {
    const names = new Set(to.map(token => token.name))
    const missing = from.find(token => !names.has(token.name))
    if (missing) throw new TokenError(`${missing.file.replace(/light|dark/, to === dark ? 'dark' : 'light')}: ${missing.name}: ${missing.file}에는 있는데 여기에는 없다`)
  }
}

// ---------- CSS ----------

/** CSS 변수 이름이 토큰 이름 그대로인 역할 색 */
const isRole = token => !/^(base|glass)\./.test(token.name)
const hyphenate = name => name.replaceAll('.', '-')
const cssColor = ({ hex, alpha = 1 }) => (alpha === 1 ? hex : `rgb(${rgb(hex).join(' ')} / ${alpha})`)
const px = ({ value }) => `${value}px`
const rem = value => `${value / 16}rem`
const rule = (selector, declarations) => `${selector} {\n${declarations.map(d => `  ${d};`).join('\n')}\n}`
const backdrop = value => [`-webkit-backdrop-filter: ${value}`, `backdrop-filter: ${value}`]

/** 강제 색 모드에서는 box-shadow가 사라진다. 투명한 선은 시스템 색으로 그려져 경계가 남는다. */
const FORCED_COLORS_EDGE = ['outline: 1px solid transparent', 'outline-offset: -1px']

const FLOATING = ':is(.glass-thin, .glass-regular)'
const SOLID_FLOATING_VARS = ['--glass-thin-tint: var(--bg-raised)', '--glass-regular-tint: var(--bg-raised)']
const SOLID_VARS = [
  ...SOLID_FLOATING_VARS,
  '--glass-pane-tint: var(--bg-panel)',
  '--wall: var(--bg-sidebar)',
  '--glass-fill-hover: var(--bg-hover)',
  '--glass-fill-pressed: var(--bg-active)',
  '--glass-fill-selected: var(--bg-selected)',
]
const SOLID_ROOT = ':root:is([data-glass="off"], [data-os-transparency="reduce"], [data-os-contrast="more"])'

/** 유리를 단단한 면으로 바꾸는 규칙. html:root는 다크 블록([data-theme="dark"])을 이기려고 쓴다. */
const SOLID_CSS = [
  rule(SOLID_ROOT, SOLID_VARS),
  rule(`${SOLID_ROOT} ${FLOATING}`, backdrop('none')),
  `@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
${rule('html:root', SOLID_VARS)}
${rule(`html:root ${FLOATING}`, backdrop('none'))}
}`,
  `@supports not ((-webkit-backdrop-filter: blur(1px)) or (backdrop-filter: blur(1px))) {
${rule('html:root', SOLID_FLOATING_VARS)}
}`,
  // Swift 셸이 macOS 14 이하에서 붙인다. 그곳에서 backdrop-filter가 그려지는지 아직 확인하지 못했다.
  rule(':root[data-backdrop="unverified"]', SOLID_FLOATING_VARS),
  rule(`:root[data-backdrop="unverified"] ${FLOATING}`, backdrop('none')),
]

/** highlight와 rim이 든 그림자. 두 선은 inset 층이고, 이름에 -outer를 붙인 변수가 그 둘을 뺀 값이다. */
const LIT_SHADOWS = ['--glass-float-shadow', '--glass-dialog-shadow', '--glass-pane-shadow']
const outerLayers = shadow => shadow.split(/,\s*(?![^(]*\))/).filter(layer => !/\binset\b/.test(layer)).join(', ')

const HIGH_CONTRAST_ROOT = ':root[data-os-contrast="more"]'
const EDGED = ':is(.glass-thin, .glass-regular, .glass-pane)'
const STRONG_EDGE = ['outline-color: var(--border-strong)']
/** 재질 클래스와 같은 층에 둔다. 층 밖에 두면 유리에 직접 건 초점 링의 색까지 덮는다. */
const HIGH_CONTRAST_EDGE_CSS = [
  rule(`${HIGH_CONTRAST_ROOT} ${EDGED}`, STRONG_EDGE),
  `@media (prefers-contrast: more) {\n${rule(EDGED, STRONG_EDGE)}\n}`,
]
/** 윤곽선이 두 선을 다 가리지 못한다. 둥근 모서리와 1.5배 화면에서 비쳐서 그림자에서 뺀다. */
const UNLIT_VARS = LIT_SHADOWS.map(variable => `${variable}: var(${variable}-outer)`)
const HIGH_CONTRAST_CSS = [
  rule(HIGH_CONTRAST_ROOT, UNLIT_VARS),
  `@media (prefers-contrast: more) {\n${rule('html:root', UNLIT_VARS)}\n}`,
]

const TEXT_CSS = rule('html', ['word-break: keep-all', 'overflow-wrap: break-word', 'font-synthesis: none'])

function tokensCss({ colors, effects, glassRules }) {
  /** effect 파일이 완성된 문자열로 들고 있는 CSS 값 */
  const effectCss = (theme, group, key) => {
    const value = [...group.split('.'), '$extensions', 'app.pace', 'css', key].reduce((node, k) => node?.[k], effects[theme])
    return need('string', value, `effect.${theme}.json`, `${group}.$extensions.app.pace.css.${key}`)
  }
  const colorOf = (theme, name, where) => need('object', colors[theme].find(t => t.name === name)?.value, where, name)
  const glassValue = (theme, variable, { group, cssKey }) => {
    if (cssKey) return effectCss(theme, group, cssKey)
    return cssColor(colorOf(theme, group, `color.${theme}.json: rules.json의 ${variable}가 가리키는 토큰`))
  }
  const themeBlock = (theme, selector) => rule(selector, [
    `color-scheme: ${theme}`,
    ...colors[theme].filter(isRole).map(t => `--${hyphenate(t.name)}: ${cssColor(t.value)}`),
    ...glassVariables(glassRules).flatMap(([variable, path]) => {
      const value = glassValue(theme, variable, path)
      return [`${variable}: ${value}`, ...(LIT_SHADOWS.includes(variable) ? [`${variable}-outer: ${outerLayers(value)}`] : [])]
    }),
  ])
  const floating = name => [
    rule(`.glass-${name}`, [
      `background-color: var(--glass-${name}-tint)`,
      ...backdrop(effectCss('light', `glass.${name}`, 'backdropFilter')),
      'box-shadow: var(--glass-float-shadow)',
      ...FORCED_COLORS_EDGE,
    ]),
    rule(`[data-theme="dark"] .glass-${name}`, backdrop(effectCss('dark', `glass.${name}`, 'backdropFilter'))),
  ]
  const shellWall = theme => {
    const { hex } = colorOf(theme, 'bg.sidebar', `color.${theme}.json`)
    const alpha = glassRules.shellWallAlpha?.[theme]
    if (!isRatio(alpha)) throw new TokenError(`rules.json: glass.shellWallAlpha.${theme}: 0~1 숫자여야 한다: ${alpha}`)
    return [`--wall: ${cssColor({ hex, alpha })}`]
  }

  return [
    '/* packages/tokens/build.mjs가 만든다. 고칠 것은 src/에 있다. */',
    themeBlock('light', ':root, [data-theme="light"]'),
    themeBlock('dark', '[data-theme="dark"]'),
    '@layer components {',
    ...floating('thin'),
    ...floating('regular'),
    rule('.glass-pane', ['background-color: var(--glass-pane-tint)', 'box-shadow: var(--glass-pane-shadow)', ...FORCED_COLORS_EDGE]),
    rule('.wall-surface', ['background: var(--wall)']),
    ...HIGH_CONTRAST_EDGE_CSS,
    '}',
    need('string', glassRules.stateCss?.thin, 'rules.json', 'glass.stateCss.thin'),
    need('string', glassRules.stateCss?.fill, 'rules.json', 'glass.stateCss.fill'),
    ...SOLID_CSS,
    ...HIGH_CONTRAST_CSS,
    // :where()로 우선순위를 낮춘다. 그러지 않으면 투명도를 줄인 사용자에게도 틴트가 단색 바탕을 덮는다.
    rule(':root:where([data-shell="macos"])', shellWall('light')),
    rule('[data-theme="dark"]:where([data-shell="macos"])', shellWall('dark')),
    rule(':root[data-shell="macos"], :root[data-shell="macos"] body', ['background: transparent']),
    TEXT_CSS,
  ].join('\n') + '\n'
}

/** rules.json의 cssVariables를 [변수, 토큰 경로]로. 경로는 색 토큰이거나 effect의 $extensions 안 문자열이다. */
function glassVariables(glassRules) {
  return Object.entries(need('object', glassRules.cssVariables, 'rules.json', 'glass.cssVariables'))
    .filter(([variable]) => variable.startsWith('--'))
    .map(([variable, path]) => {
      const [group, cssKey] = need('string', path, 'rules.json', `glass.cssVariables의 ${variable} 경로`).replace('{theme}.', '').split('.$extensions.app.pace.css.')
      return [variable, { group, cssKey }]
    })
}

/**
 * WebKit은 var()가 든 backdrop-filter와 접두사 없는 backdrop-filter를 그리지 않는 판이 있고(297620),
 * 유리에 corner-shape를 쓰면 흐려지지 않은 띠를 남긴다(336500).
 */
function assertSafeGlass(css) {
  for (const [, selector, body] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const fail = message => { throw new TokenError(`tokens.css의 ${selector.trim()}: ${message}`) }
    if (body.includes('corner-shape')) fail('corner-shape를 쓸 수 없다')
    const filters = [...body.matchAll(/(-webkit-)?backdrop-filter\s*:\s*([^;]+)/g)]
    for (const [, , value] of filters) {
      const banned = value.match(/\b(var|url)\(/i)
      if (banned) fail(`backdrop-filter에 ${banned[1]}()를 쓸 수 없다: ${value}`)
    }
    const valuesOf = prefix => filters.filter(m => m[1] === prefix).map(m => m[2].trim()).join()
    if (valuesOf('-webkit-') !== valuesOf(undefined)) fail('backdrop-filter와 -webkit-backdrop-filter가 같은 값으로 짝지어 있지 않다')
  }
}

/** 두 CSS가 쓰는 변수는 모두 맨 앞의 테마 블록에 있어야 한다. 유리를 끄는 규칙에만 있으면 평소에는 없는 변수다. */
function assertDeclared(tokens, tailwind) {
  const themeBlock = tokens.slice(0, tokens.indexOf('}'))
  const declared = new Set([...themeBlock.matchAll(/^\s*(--[\w-]+):/gm)].map(m => m[1]))
  for (const [, variable] of `${tokens}${tailwind}`.matchAll(/var\(\s*(--[\w-]+)/g)) {
    if (!declared.has(variable)) throw new TokenError(`CSS가 쓰는 ${variable}가 테마 변수에 없다. color 파일이나 rules.json의 cssVariables에서 빠졌다`)
  }
}

/** 토큰 하나가 내는 Tailwind 변수들. [이름 뒤에 붙는 말, 값] */
const TAILWIND_VALUES = {
  dimension: value => [['', px(value)]],
  fontFamily: value => [['', value.map(f => (/^[a-z-]+$/i.test(f) ? f : `"${f}"`)).join(', ')]],
  fontWeight: value => [['', value]],
  typography: ({ fontSize, lineHeight, letterSpacing, fontWeight }) => [
    ['', rem(fontSize.value)],
    // DTCG의 lineHeight는 배수다. 우리 줄 높이는 정수 px이므로 곱한 뒤 반올림해 되돌린다.
    ['--line-height', rem(Math.round(fontSize.value * lineHeight))],
    ['--letter-spacing', px(letterSpacing)],
    ['--font-weight', fontWeight],
  ],
}

function tailwindCss({ colors, sizes, texts, glassRules }) {
  const glassNames = new Map(glassVariables(glassRules).map(([variable, { group }]) => [group, variable]))
  const colorValue = token => {
    const variable = isRole(token) ? `--${hyphenate(token.name)}` : glassNames.get(token.name)
    if (!variable) throw new TokenError(`${token.file}: ${token.name}: rules.json의 cssVariables에 변수 이름이 없다`)
    return [['', `var(${variable})`]]
  }
  const connect = (kind, tokens) => tokens.flatMap(token => {
    const match = TAILWIND[kind].find(([pattern]) => pattern.test(token.name))
    if (!match) throw new TokenError(`${token.file}: ${token.name}: build.mjs의 TAILWIND에 잇는 규칙이 없다`)
    const [pattern, prefix] = match
    if (prefix === null) return []
    const name = hyphenate(token.name.replace(pattern, prefix))
    const values = kind === 'color' ? colorValue(token) : TAILWIND_VALUES[token.type](token.value)
    return values.map(([suffix, value]) => `${name}${suffix}: ${value}`)
  })

  return [
    '/* packages/tokens/build.mjs가 만든다. 고칠 것은 src/에 있다. */',
    rule('@theme inline', [
      ...CLEARED.map(namespace => `--${namespace}-*: initial`),
      ...connect('color', colors.light.filter(token => !token.name.startsWith('base.'))),
      ...connect('size', sizes),
      ...connect('text', texts),
      ...SHADOWS.map(name => `--shadow-${name}: var(--glass-${name}-shadow)`),
    ]),
  ].join('\n') + '\n'
}

/**
 * 토큰 원본을 읽어 CSS를 만든다. 파일은 쓰지 않는다.
 * @param {string} srcDir
 * @returns {{ tokensCss: string, tailwindCss: string, resolved: Resolved }}
 * @throws {TokenError} 원본이 틀렸을 때
 */
export function build(srcDir) {
  const byTheme = load => Object.fromEntries(THEMES.map(theme => [theme, load(theme)]))
  const tokensIn = file => flatten(file, read(srcDir, file))

  const colors = byTheme(theme => resolve([...tokensIn(`base.${theme}.json`), ...tokensIn(`color.${theme}.json`)]))
  const effects = byTheme(theme => read(srcDir, `effect.${theme}.json`))
  const effectTokens = byTheme(theme => resolve(flatten(`effect.${theme}.json`, effects[theme])))
  assertSameNames(colors.light, colors.dark)
  assertSameNames(effectTokens.light, effectTokens.dark)

  const glassRules = need('object', read(srcDir, 'rules.json')?.glass, 'rules.json', 'glass')
  const tokens = tokensCss({ colors, effects, glassRules })
  const tailwind = tailwindCss({
    colors, glassRules,
    sizes: resolve(tokensIn('size.json')),
    texts: resolve(tokensIn('text.json')),
  })
  assertSafeGlass(tokens)
  assertDeclared(tokens, tailwind)

  return {
    tokensCss: tokens,
    tailwindCss: tailwind,
    resolved: byTheme(theme => Object.fromEntries(
      colors[theme].map(({ name, value: { hex, alpha = 1 } }) => [name, { hex, alpha }]),
    )),
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  const { tokensCss, tailwindCss, resolved } = build(join(import.meta.dirname, 'src'))
  const out = join(import.meta.dirname, 'generated')
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'tokens.css'), tokensCss)
  writeFileSync(join(out, 'tailwind.css'), tailwindCss)
  writeFileSync(join(out, 'resolved.json'), JSON.stringify(resolved, null, 2) + '\n')
}
