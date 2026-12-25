// 규칙마다 일부러 어긴 예를 진짜 검사에 넣고, 그 규칙 때문에 떨어지는지 본다. 지나가거나 다른 이유로 떨어지면 놓침이다.
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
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
  process.once(signal, async () => {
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

async function runStories() {
  const results = join(temp, 'stories.json')
  const reporters = ['default', join(import.meta.dirname, 'story-reporter.mjs')].map(name => `--reporter=${name}`)
  const { output } = await run(bin('vitest'), ['run', 'fixtures', ...reporters], {
    cwd: ui, env: { ...storybookCache, PACE_FIXTURES: '1', PACE_STORY_RESULTS: results },
  })
  return { output, stories: existsSync(results) ? JSON.parse(readFileSync(results, 'utf8')) : [] }
}

/** @param {string} [correct] 같은 검사를 지나가야 하는 스토리. 옳은 것까지 떨어지면 어긴 예가 떨어져도 뜻이 없다. */
async function expectStoryFails(id, reason, correct) {
  const { output, stories } = await storyRun
  for (const browser of ['chromium', 'webkit']) {
    const find = name => stories.find(story => story.browser === browser && story.id === `violations--${name}`)
      ?? missed(`${browser}에서 ${name} 스토리가 돌지 않았다`, output)
    const { state, message } = find(id)
    if (state !== 'failed') missed(`${browser}에서 지나갔다`)
    if (!message.includes(reason)) missed(`${browser}에서 다른 이유로 떨어졌다`, message)
    if (correct && find(correct).state !== 'passed') missed(`${browser}에서 옳은 예도 떨어졌다`, find(correct).message)
  }
}

async function expectScreenshotsDiffer() {
  const stories = ['button--variants', 'foundations-colors--roles']
  const built = join(temp, 'storybook')
  const { code, output } = await run(bin('storybook'), ['build', '--quiet', '--disable-telemetry', '-o', built], { cwd: ui, env: storybookCache })
  if (code !== 0) missed('Storybook을 빌드하지 못했다', output)

  const compare = async (baselines, ...args) => {
    const result = await run(
      bin('playwright'),
      ['test', 'screenshots', '-g', stories.join('|'), '--reporter=json', '--output', `${baselines}-results`, ...args],
      { cwd: ui, env: { PACE_STORYBOOK_DIR: built, PACE_SCREENSHOTS_DIR: baselines } },
    )
    const specsIn = ({ specs = [], suites = [] }) => [...specs, ...suites.flatMap(specsIn)]
    const errors = specsIn(parse(result)).map(({ tests }) =>
      stripVTControlCharacters(tests.flatMap(test => test.results).flatMap(({ errors }) => errors).map(error => error.message).join('\n')))
    if (errors.length !== stories.length * 2) missed('비교하지 않은 화면이 있다', result.output)
    return errors
  }

  const right = join(temp, 'right')
  const swapped = join(temp, 'swapped')
  const taken = await compare(right, '--update-snapshots')
  if (taken.some(Boolean)) missed('기준 이미지를 찍지 못했다', taken.join('\n'))
  for (const story of stories) {
    cpSync(join(right, `${story}-light.png`), join(swapped, `${story}-dark.png`))
    cpSync(join(right, `${story}-dark.png`), join(swapped, `${story}-light.png`))
  }
  const [same, different] = await Promise.all([compare(right), compare(swapped)])
  if (same.some(Boolean)) missed('바꾸지 않은 기준 이미지와도 다르다', same.join('\n'))
  // toHaveScreenshot이라는 말만 찾으면 안 된다. 기준 이미지가 없을 때의 오류에도 나온다.
  if (!different.every(error => /toHaveScreenshot\(expected\) failed\s+\d+ pixels/.test(error))) missed('라이트와 다크를 바꿔도 지나갔다', different.join('\n'))
}

async function expectRawValues() {
  const cwd = join(temp, 'raw')
  const files = ['apps', 'packages/ui/src', 'packages/ui/.storybook'].map(dir => `${dir}/raw.tsx`)
  for (const file of files) cpSync(join(sources, 'raw.tsx'), join(cwd, file))
  const { code, output } = await run(process.execPath, [join(repo, 'scripts/check-raw-values.mjs')], { cwd })
  if (code === 0) missed('지나갔다')
  for (const file of files) {
    for (const violation of ['color #fff', 'arbitrary bg-[red]', 'backdrop backdrop-blur']) {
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
  cpSync(sources, join(cwd, 'apps'), { recursive: true })
  for (const name of ['node_modules', 'packages']) symlinkSync(join(repo, name), join(cwd, name))
  writeFileSync(join(cwd, '.oxlintrc.json'), JSON.stringify(config))
  return run(join(repo, 'node_modules/.bin/oxlint'), ['--format=json', 'apps'], { cwd })
}

async function expectLintErrors(rule, violations) {
  const result = await lintRun
  const { diagnostics } = parse(result)
  for (const [file, message] of violations) {
    const found = diagnostics.some(error =>
      error.filename === `apps/${file}` && error.code.endsWith(`(${rule})`) && error.severity === 'error' && error.message.startsWith(message))
    if (!found) missed(`${file}에서 잡지 못했다: ${message}`, result.output)
  }
}

async function expectCategoryOffGlass() {
  const src = join(temp, 'tokens')
  const file = join(src, 'color.light.json')
  const resolvedFile = join(temp, 'resolved.json')
  cpSync(join(tokens, 'src'), src, { recursive: true })
  const colors = JSON.parse(readFileSync(file, 'utf8'))
  colors.glass.ink.borderOnFill.$value = '{category.1.text}'
  writeFileSync(file, JSON.stringify(colors))
  const { resolved } = build(src)
  writeFileSync(resolvedFile, JSON.stringify(resolved))

  const { code, output } = await run('python3', ['-IB', join(tokens, 'check/glass_contrast.py'), '--src', src, '--resolved', resolvedFile])
  if (code === 0) missed('지나갔다')
  const { hex } = resolved.light['category.1.text']
  if (!output.includes(`✗ ${hex}: C 팔레트에 없는 색인데 cDeviations에 없다(glass.light.ink.borderOnFill`)) missed('다른 이유로 떨어졌다', output)
}

const storyRun = runStories()
const lintRun = runLint()
const rows = [
  ['스토리 오류', expectStoryFails('throws', '의도한 오류')],
  ['접근성', expectStoryFails('nameless-button', '(button-name)')],
  ['키보드', expectStoryFails('mouse-only-button', 'expected "onClick" to be called at least once')],
  ['고른 행의 색', expectStoryFails('row-without-class', '--text-secondary', 'row-with-class')],
  ['유리 안의 유리', expectStoryFails('nested-glass', '겹친 유리')],
  ['스토리 문서', expectStoryFails('undocumented', '빈 항목: summary')],
  ['모습', expectScreenshotsDiffer()],
  ['원시 값', expectRawValues()],
  ['없는 클래스', expectLintErrors('no-unknown-classes', [['unknown-class.tsx', 'Unknown class detected: bg-primary']])],
  ['import 경계와 폐기', expectLintErrors('no-restricted-imports', [
    ['boundary.tsx', "'@base-ui/react/menu' import is restricted"],
    ['boundary.tsx', "'lucide-react' import is restricted"],
    ['deprecated.tsx', "'@pace/ui/old-button' import is restricted"],
  ])],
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
