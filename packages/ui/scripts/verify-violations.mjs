// 규칙마다 일부러 어긴 예를 진짜 검사에 넣고, 그 규칙 때문에 떨어지는지 본다. 지나가거나 다른 이유로 떨어지면 놓침이다.
import { spawn } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { stripVTControlCharacters } from 'node:util'
import { build } from '../../tokens/build.mjs'

const ui = join(import.meta.dirname, '..')
const repo = join(ui, '../..')
const tokens = join(repo, 'packages/tokens')
const sources = join(ui, 'fixtures/source')
const bin = name => join(ui, 'node_modules/.bin', name)

// ---------- 임시 폴더와 프로세스 ----------

// 저장소에는 아무것도 쓰지 않는다. make check-ui와 나누어 쓰는 storybook-static, test-results, 캐시도 건드리지 않는다.
const temp = mkdtempSync(join(realpathSync(tmpdir()), 'pace-violations-'))
const storybookCache = { CACHE_DIR: join(temp, 'cache') }
process.on('exit', () => rmSync(temp, { recursive: true, force: true, maxRetries: 10 }))

const running = new Set()
let stopped = false

/** @returns {Promise<{ code: number | null, stdout: string, output: string }>} output은 stdout과 stderr를 합친 것 */
function run(command, args, { cwd, env } = {}) {
  return new Promise((resolve, reject) => {
    // 따로 묶어야(detached) 워커까지 함께 끝낼 수 있다. TMPDIR은 끊긴 브라우저가 남기는 프로필까지 우리 폴더에 모은다.
    const child = spawn(command, args, { cwd, env: { ...process.env, TMPDIR: temp, ...env }, detached: true, timeout: 120_000 })
    const result = { code: null, stdout: '', output: '' }
    child.stdout.setEncoding('utf8').on('data', text => { result.stdout += text; result.output += text })
    child.stderr.setEncoding('utf8').on('data', text => { result.output += text })
    child.on('error', reject)
    child.on('close', code => {
      running.delete(child)
      // 끊는 중이면 뒤를 잇지 않는다. 이으면 다음 도구를 띄우고, 모두 놓쳤다고 찍는다.
      if (!stopped) resolve({ ...result, code })
    })
    running.add(child)
  })
}

/** 워커까지 다 끝나야 돌아온다. Playwright의 워커는 부모가 끝난 뒤에도 결과를 써서, 지운 폴더가 다시 생긴다. */
async function stopGroup({ pid }) {
  try {
    process.kill(-pid, 'SIGTERM')
    for (let waited = 0; ; waited += 20) {
      await setTimeout(20)
      process.kill(-pid, waited < 5_000 ? 0 : 'SIGKILL')
    }
  } catch (error) {
    // macOS는 이미 끝난 프로세스만 남은 묶음에 EPERM을 준다.
    if (error.code !== 'ESRCH' && error.code !== 'EPERM') throw error
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  // once로 들으면 두 번째 Ctrl-C가 치우는 중에 우리를 끝낸다.
  process.on(signal, async () => {
    if (stopped) return
    stopped = true
    await Promise.all(Array.from(running, stopGroup))
    process.exit(1)
  })
}

// ---------- 검사 ----------

/** @param {string} [output] 원인을 찾을 때 볼 도구의 출력 */
function missed(reason, output = '') {
  throw Object.assign(new Error(reason), { output })
}

function parse({ stdout, output }) {
  try {
    return JSON.parse(stdout)
  } catch {
    return missed('도구가 결과를 내지 못했다', output)
  }
}

function editJson(file, change) {
  const json = JSON.parse(readFileSync(file, 'utf8'))
  change(json)
  writeFileSync(file, JSON.stringify(json))
}

async function runStories() {
  const results = join(temp, 'stories.json')
  const reporters = ['default', join(import.meta.dirname, 'story-reporter.mjs')].map(name => `--reporter=${name}`)
  const { output } = await run(bin('vitest'), ['run', 'fixtures', '--no-cache', ...reporters], {
    cwd: ui, env: { ...storybookCache, PACE_FIXTURES: '1', PACE_STORY_RESULTS: results },
  })
  return { output, stories: existsSync(results) ? JSON.parse(readFileSync(results, 'utf8')) : [] }
}

/**
 * 옳은 것까지 떨어지면 어긴 예가 떨어져도 뜻이 없다.
 * @param {string} [options.correct] 같은 검사를 지나가야 하는 스토리
 * @param {'light' | 'dark'} [options.theme] 이 테마에서만 틀린 예다. 다른 테마에서는 지나가야 한다.
 */
async function expectStoryFails(id, reason, { correct, theme } = {}) {
  const { output, stories } = await storyRun
  for (const project of ['chromium-light', 'webkit-light', 'chromium-dark', 'webkit-dark']) {
    const find = name => stories.find(story => story.project === project && story.id === `violations--${name}`)
      ?? missed(`${project}에서 ${name} 스토리가 돌지 않았다`, output)
    const right = theme && !project.endsWith(theme) ? id : correct
    if (right && find(right).state !== 'passed') missed(`${project}에서 옳은 예도 떨어졌다`, find(right).message)
    if (right === id) continue
    const { state, message } = find(id)
    if (state !== 'failed') missed(`${project}에서 지나갔다`)
    if (!message.includes(reason)) missed(`${project}에서 다른 이유로 떨어졌다`, message)
  }
}

/** 화면 구석에 회색 네모를 그린다. 값을 두 단계만 바꾸면 playwright.config.ts가 잡는다고 적은 가장 작은 차이가 된다. */
function markCorner(built, grey) {
  appendFileSync(join(built, 'iframe.html'), `<style>
    body::after { content: ""; position: fixed; top: 0; right: 0; width: 20px; height: 20px; background: rgb(${grey} ${grey} ${grey}) }
  </style>`)
}

async function expectScreenshotsDiffer() {
  const stories = ['button--variants', 'foundations-colors--roles']
  const built = join(temp, 'storybook')
  const nudged = join(temp, 'storybook-nudged')
  const { code, output } = await run(bin('storybook'), ['build', '--quiet', '--disable-telemetry', '-o', built], { cwd: ui, env: storybookCache })
  if (code !== 0) missed('Storybook을 빌드하지 못했다', output)
  cpSync(built, nudged, { recursive: true })
  markCorner(built, 100)
  markCorner(nudged, 102)

  const compare = async (name, { storybook = built, baselines = name, args = [] } = {}) => {
    const result = await run(
      bin('playwright'),
      ['test', 'screenshots', '-g', ` (${stories.join('|')}) `, '--reporter=json', '--output', join(temp, 'results', name), ...args],
      { cwd: ui, env: { PACE_STORYBOOK_DIR: storybook, PACE_SCREENSHOTS_DIR: join(temp, baselines) } },
    )
    const specsIn = ({ specs = [], suites = [] }) => [...specs, ...suites.flatMap(specsIn)]
    const errors = specsIn(parse(result)).map(({ tests }) =>
      stripVTControlCharacters(tests.flatMap(test => test.results).flatMap(({ errors }) => errors).map(error => error.message).join('\n')))
    if (errors.length !== stories.length * 2) missed('비교하지 않은 화면이 있다', result.output)
    return errors
  }

  const taken = await compare('right', { args: ['--update-snapshots'] })
  if (taken.some(Boolean)) missed('기준 이미지를 찍지 못했다', taken.join('\n'))
  for (const story of stories) {
    cpSync(join(temp, 'right', `${story}-light.png`), join(temp, 'swapped', `${story}-dark.png`))
    cpSync(join(temp, 'right', `${story}-dark.png`), join(temp, 'swapped', `${story}-light.png`))
  }
  const mustFail = async (change, reason, comparison) => {
    const errors = await comparison
    if (!errors.every(error => reason.test(error))) missed(`${change}: 지나갔거나 다른 이유로 떨어졌다`, errors.join('\n'))
  }
  // toHaveScreenshot이라는 말만 찾으면 안 된다. 기준 이미지가 없을 때의 오류에도 나온다.
  const differs = /toHaveScreenshot\(expected\) failed\s+\d+ pixels/
  const same = await compare('same', { baselines: 'right' })
  if (same.some(Boolean)) missed('바꾸지 않은 기준 이미지와도 다르다', same.join('\n'))
  await Promise.all([
    mustFail('라이트와 다크를 바꾼 기준 이미지', differs, compare('swapped')),
    mustFail('회색 두 단계 달라진 네모', differs, compare('nudged', { baselines: 'right', storybook: nudged })),
    mustFail('없는 기준 이미지', /A snapshot doesn't exist/, compare('absent')),
  ])
  if (existsSync(join(temp, 'absent'))) missed('없는 기준 이미지를 그 자리에서 만들었다')
}

async function expectRawValues() {
  const cwd = join(temp, 'raw')
  const files = ['apps', 'packages/ui/src', 'packages/ui/.storybook'].flatMap(dir => ['raw.ts', 'raw.tsx', 'raw.css'].map(name => `${dir}/${name}`))
  for (const file of files) cpSync(join(sources, file.endsWith('.css') ? 'raw.css' : 'raw.tsx'), join(cwd, file))
  const { code, output } = await run(process.execPath, [join(repo, 'scripts/check-raw-values.mjs')], { cwd })
  if (code === 0) missed('지나갔다')
  for (const file of files) {
    const violations = ['color #fff', 'arbitrary bg-[red]', 'backdrop backdrop-blur', 'alpha bg-accent/50', 'alpha opacity-50', 'style opacity: 0.3']
    if (!file.endsWith('.css')) violations.push('style fontSize: 9', 'style fontWeight: 700')
    for (const violation of violations) {
      const found = output.split('\n').some(line => line.startsWith(`${file}:`) && line.endsWith(` ${violation}`))
      if (!found) missed(`${file}에서 잡지 못했다: ${violation}`, output)
    }
  }
}

/** 진짜 설정을 저장소와 모양이 같은 폴더에서 쓴다. 그래야 apps/** 같은 경로도 함께 시험한다. */
async function runLint() {
  const cwd = join(temp, 'lint')
  const config = JSON.parse(readFileSync(join(repo, '.oxlintrc.json'), 'utf8').replace(/^\s*\/\/.*$/gm, ''))
  // 진짜로 폐기한 컴포넌트가 아직 없다. AGENTS.md의 폐기하는 방법대로 한 줄을 더한다.
  config.overrides.find(({ files, rules }) => files.includes('apps/**') && rules['no-restricted-imports'])
    ?.rules['no-restricted-imports'][1]?.patterns?.push({ group: ['@pace/ui/old-button'], message: '폐기했다. @pace/ui/button을 쓴다' })
  const dirs = ['apps', 'packages/ui/src', 'packages/tokens']
  for (const dir of dirs) cpSync(sources, join(cwd, dir), { recursive: true })
  cpSync(join(ui, 'src/styles.css'), join(cwd, 'packages/ui/src/styles.css'))
  for (const dir of ['node_modules', 'packages/ui/node_modules']) symlinkSync(join(repo, dir), join(cwd, dir))
  writeFileSync(join(cwd, '.oxlintrc.json'), JSON.stringify(config))
  return run(join(repo, 'node_modules/.bin/oxlint'), ['--format=json', ...dirs], { cwd })
}

/** @param {Record<string, string[]>} violations 파일마다 나와야 하는 오류 */
async function expectLintErrors(rule, violations) {
  const result = await lintRun
  const { diagnostics } = parse(result)
  for (const [file, messages] of Object.entries(violations)) {
    const errors = diagnostics.filter(({ filename, code, severity }) => filename === file && code.endsWith(`(${rule})`) && severity === 'error')
    for (const message of messages) {
      if (!errors.some(error => error.message.startsWith(message))) missed(`${file}에서 잡지 못했다: ${message}`, result.output)
    }
  }
}

/** 어긴 컴포넌트를 더한 @pace/ui를 만든다. 앞의 둘은 스토리가 없고, 뒤의 둘은 props를 검사하는 목록에 없거나 주석으로만 있다. */
async function copyUi() {
  const cwd = join(temp, 'ui')
  for (const name of ['src', '.storybook', 'tsconfig.json', 'package.json']) cpSync(join(ui, name), join(cwd, name), { recursive: true })
  symlinkSync(join(ui, 'node_modules'), join(cwd, 'node_modules'))
  const added = ['open-props', 'object-export']
  for (const name of added) cpSync(join(sources, `${name}.tsx`), join(cwd, `src/${name}/${name}.tsx`))
  editJson(join(cwd, 'package.json'), ({ exports }) => {
    for (const name of added) exports[`./${name}`] = `./src/${name}/${name}.tsx`
    exports['./unlisted'] = exports['./commented-out'] = exports['./button']
  })
  const list = join(cwd, 'src/exports.test-d.ts')
  const lines = [
    ...added.map(name => `  './${name}': typeof import('./${name}/${name}')\n`),
    "  // './commented-out': typeof import('./button/Button')\n",
  ]
  writeFileSync(list, readFileSync(list, 'utf8').replace(/^(?=  '\.\/button': )/m, lines.join('')))
  return cwd
}

async function expectFails(command, args, reasons, cwd) {
  const { code, output } = await run(command, args, { cwd })
  if (code === 0) missed('지나갔다')
  for (const reason of reasons) if (!output.includes(reason)) missed(`다른 이유로 떨어졌다. 없는 말: ${reason}`, output)
}

const expectUiFails = async (command, args, reasons) => expectFails(command, args, reasons, await uiCopy)

/** 토큰을 베끼고 라이트 색을 고친다. */
function copyTokens(name, change) {
  const copy = join(temp, name)
  for (const part of ['src', 'check', 'build.mjs']) cpSync(join(tokens, part), join(copy, part), { recursive: true })
  editJson(join(copy, 'src/color.light.json'), change)
  return copy
}

async function expectFaintText() {
  const copy = copyTokens('tokens-faint', ({ text }) => { text.tertiary.$value = '{base.neutral.9}' })
  await expectFails(process.execPath, [join(copy, 'check/contrast.mjs')], ['✗ light: bg.canvas 위 text.tertiary'])
}

async function expectCategoryOffGlass() {
  const src = join(copyTokens('tokens-category', ({ glass }) => { glass.ink.borderOnFill.$value = '{category.1.text}' }), 'src')
  const resolvedFile = join(temp, 'resolved.json')
  const { resolved } = build(src)
  writeFileSync(resolvedFile, JSON.stringify(resolved))

  const { hex } = resolved.light['category.1.text']
  await expectFails('python3', ['-IB', join(tokens, 'check/glass_contrast.py'), '--src', src, '--resolved', resolvedFile],
    [`✗ ${hex}: C 팔레트에 없는 색인데 cDeviations에 없다(glass.light.ink.borderOnFill`])
}

const unknownClasses = ['bg-primary', 'bg-secondary', 'bg-tertiary'].map(name => `Unknown class detected: ${name}`)
const restricted = (...paths) => paths.map(path => `'${path}' import is restricted`)

const storyRun = runStories()
const lintRun = runLint()
const uiCopy = copyUi()
const rows = [
  ['스토리 오류', expectStoryFails('throws', '의도한 오류')],
  ['접근성', Promise.all([
    expectStoryFails('nameless-button', '(button-name)'),
    expectStoryFails('faint-once-visible', '(color-contrast)'),
  ])],
  ['누르는 크기', expectStoryFails('small-targets', '(target-size)')],
  ['다크에서만 흐린 글자', expectStoryFails('faint-in-dark', '(color-contrast)', { theme: 'dark' })],
  ['작은 한글', expectStoryFails('small-hangul', '12px보다 작은 한글: 11px "저장"')],
  ['글자 굵기', expectStoryFails('heavy-text', '400, 500, 600이 아닌 굵기: 700 "저장"')],
  ['키보드', expectStoryFails('mouse-only-button', 'expected "onClick" to be called at least once')],
  ['고른 행의 색', expectStoryFails('row-without-class', '--text-secondary', { correct: 'row-with-class' })],
  ['유리 안의 유리', Promise.all([
    expectStoryFails('thin-in-regular', '겹친 유리: "glass-regular" 안에 "glass-thin"'),
    expectStoryFails('regular-in-pane', '겹친 유리: "glass-pane" 안에 "glass-regular"'),
    expectStoryFails('pane-in-thin', '겹친 유리: "glass-thin" 안에 "glass-pane"'),
  ])],
  ['포털 안의 겹친 유리', expectStoryFails('nested-in-portal', '겹친 유리: "glass-regular" 안에 "glass-thin"')],
  ['유리의 테두리', expectStoryFails('glass-without-edge', '테두리가 없는 유리: "glass-regular"')],
  ['너비가 0인 유리 테두리', expectStoryFails('glass-with-zero-edge', '테두리가 없는 유리: "glass-regular"')],
  ['스토리 문서', expectStoryFails('undocumented', '빈 항목: summary')],
  ['모습', expectScreenshotsDiffer()],
  ['원시 값', expectRawValues()],
  ['없는 클래스', expectLintErrors('no-unknown-classes', {
    'apps/unknown-class.tsx': unknownClasses,
    'packages/ui/src/unknown-class.tsx': unknownClasses,
  })],
  ['import 경계와 폐기', expectLintErrors('no-restricted-imports', {
    'apps/boundary.tsx': restricted('@base-ui/react/menu', 'lucide-react', '../../../packages/ui/src/button/Button'),
    'apps/deprecated.tsx': restricted('@pace/ui/old-button'),
    'packages/ui/src/boundary.tsx': restricted('pace-web/src/App', '../../apps/web/src/App'),
    'packages/tokens/boundary.tsx': restricted('pace-web/src/App', '../../apps/web/src/App', '@pace/ui/button', '../ui/src/button/Button'),
  })],
  ['열린 props', expectUiFails(bin('tsc'), [], ['./open-props OpenProps: className', './open-props OpenProps: style'])],
  ['객체로 묶은 컴포넌트', expectUiFails(bin('tsc'), [], ['./object-export InObject: 객체', './object-export OnFunction: 객체'])],
  ['검사에서 빠진 컴포넌트', expectUiFails(process.execPath, ['--test', 'src/exports.test.mjs'], [
    './open-props: 스토리가 없다', './unlisted: exports.test-d.ts에 없다', './commented-out: exports.test-d.ts에 없다',
  ])],
  ['글자 대비', expectFaintText()],
  ['유리 위의 분류 색', expectCategoryOffGlass()],
]

const results = (await Promise.allSettled(rows.map(([, check]) => check))).map(({ reason }, index) => ({ name: rows[index][0], error: reason }))

// 여러 줄이 도구 하나를 함께 쓴다. 같은 출력은 한 번만 보여 준다.
const shown = new Set([''])
for (const { name, error } of results) {
  const output = stripVTControlCharacters(error?.output ?? error?.stack ?? '').trim()
  if (!shown.has(output)) console.log(`── ${name}\n${output}\n`)
  shown.add(output)
}
for (const { name, error } of results) console.log(error ? `놓침  ${name}: ${error.message}` : `잡음  ${name}`)
const caught = results.filter(({ error }) => !error).length
console.log(`어긴 예 ${rows.length}줄 가운데 ${caught}줄을 잡았다`)
if (caught < rows.length) process.exitCode = 1
