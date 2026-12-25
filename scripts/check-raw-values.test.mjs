import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { findRawValues, LEGACY } from './check-raw-values.mjs'

for (const [src, rule] of [
  ['<i style={{ color: "#fff" }} />', 'color'], ['color: rgb(0 0 0 / 0.5)', 'color'], ['oklch(50% 0 0)', 'color'],
  ['className="bg-[red]"', 'arbitrary'], ['className="w-[13px]"', 'arbitrary'], ['className="data-[open]:w-[1px]"', 'arbitrary'],
  ['className="backdrop-blur-md"', 'backdrop'], ['backdropFilter: "blur(1px)"', 'backdrop'], ['backdrop-filter: blur(1px)', 'backdrop'],
  // 색
  ["border: '1px solid #0A0B0C80'", 'color'], ['background:#123;', 'color'], ['color-mix(in srgb, var(--a), var(--b))', 'color'],
  ['color(display-p3 1 0 0)', 'color'], ["{ borderColor: 'white' }", 'color'], ['<path fill="black" />', 'color'], ['background: white;', 'color'],
  // 임의 값
  ['"[color:var(--x)]"', 'arbitrary'], ['`-mt-[3px] ${x}`', 'arbitrary'], ['`w-[${n[0]}px]${x}`', 'arbitrary'], ['"bg-[--x]/50"', 'arbitrary'],
  ['@apply w-[13px];', 'arbitrary'], ['"min-[613px]:hidden"', 'arbitrary'], ['"group-data-[open]/menu:p-[3px]!"', 'arbitrary'],
  // 흐림
  ['WebkitBackdropFilter: "none"', 'backdrop'], ['-webkit-backdrop-filter: none', 'backdrop'], ['el.style.backdropFilter = "none"', 'backdrop'],
  ['"backdrop-saturate-150"', 'backdrop'],
  // 문자열 안의 주석 기호가 뒤를 가리지 않는다
  ['<input accept="image/*" color="#fff" /> /* */', 'color'], ['"//cdn" + "#fff"', 'color'], ['url(https://x.y/z) #fff', 'color'],
]) test(`잡는다: ${src}`, () => assert.deepEqual(findRawValues(src).map(f => f.rule), [rule]))
for (const src of ['className="data-[state=open]:bg-raised"', 'href="#top"', 'items[0]', '// 이슈 #123', 'className="bg-canvas"',
  '/* #123 w-[13px] */', "a // don't #123", '{/* #fff */}',
  'href="#add"', 'fill="url(#fade)"', '&#1234;', 'this.#add', "'이슈 #123 보기'", '<b>#482</b>', "'#482번'",
  'tokenColor("--focus-ring")', 'color: var(--text-primary)', 'color="danger"', 'background: transparent', 'text: "white-space"',
  '"group-data-[open]/menu:p-1"', '"[&_svg]:size-4"', '"max-h-(--available-height)"', '/^task-[0-9]+$/', 'type A = { [key: string]: 1 }',
  'getComputedStyle(el).backdropFilter', "getComputedStyle(el).webkitBackdropFilter === 'none'", '<Menu.Backdrop />', 'dataset.backdrop'])
  test(`지나간다: ${src}`, () => assert.deepEqual(findRawValues(src), []))
test('줄 번호와 걸린 글자를 알린다', () => {
  assert.deepEqual(findRawValues('/* 설명\n #123 */\na { color: #fff }\n.b { width: 1px; background: rgb(0 0 0) }'), [
    { line: 3, text: '#fff', rule: 'color' },
    { line: 4, text: 'rgb(0 0 0)', rule: 'color' },
  ])
})

test('옛 화면 목록의 파일이 모두 있다', () => LEGACY.forEach(p => assert.ok(existsSync(p), p)))
test('oxlint도 같은 옛 화면만 뺀다', () => {
  const config = readFileSync('.oxlintrc.json', 'utf8')
  assert.deepEqual(config.match(/apps\/web\/src\/[\w.]+/g), LEGACY.filter(p => !p.endsWith('.css')))
})

const tmp = mkdtempSync(join(tmpdir(), 'pace-raw-'))
after(() => rmSync(tmp, { recursive: true }))

/** 파일 몇 개만 있는 폴더에서 스크립트를 돌린다. */
function run(files) {
  const cwd = mkdtempSync(join(tmp, 'run-'))
  for (const [path, source] of Object.entries(files)) {
    mkdirSync(join(cwd, dirname(path)), { recursive: true })
    writeFileSync(join(cwd, path), source)
  }
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(import.meta.dirname, 'check-raw-values.mjs')], { cwd, encoding: 'utf8' })
  return { status, output: stdout + stderr }
}
const CLEAN = { 'apps/web/src/New.tsx': '', 'packages/ui/src/a.css': '' }

test('위반이 없으면 0으로 끝난다. 옛 화면과 빌드 결과는 보지 않는다', () => {
  const { status, output } = run({ ...CLEAN, [LEGACY[0]]: '"#fff"', 'apps/web/dist/a.css': '#fff', 'apps/web/node_modules/a/b.ts': '"#fff"' })
  assert.equal(status, 0, output)
})
test('새 파일의 위반은 파일과 줄을 찍고 1로 끝난다', () => {
  const { status, output } = run({ ...CLEAN, 'apps/web/src/New.tsx': '\nconst a = "w-[13px]"' })
  assert.equal(status, 1)
  assert.match(output, /^apps\/web\/src\/New\.tsx:2 arbitrary w-\[13px\]$/m)
})
for (const missing of Object.keys(CLEAN)) {
  test(`볼 파일이 없는 폴더가 있으면 1로 끝난다: ${missing}`, () => {
    const { [missing]: _, ...rest } = CLEAN
    assert.equal(run(rest).status, 1)
  })
}
