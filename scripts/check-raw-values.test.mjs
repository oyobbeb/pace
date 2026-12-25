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
  ['RGB(0 0 0)', 'color'], ['OKLCH(50% 0 0)', 'color'], ["'#333'", 'color'], ["'PR #1234'", 'color'], ['to="#add"', 'color'],
  // 값 가운데에 있는 색 이름
  ["border: '1px solid white'", 'color'], ["boxShadow: '0 1px 2px black'", 'color'], ["color: dark ? 'white' : 'black'", 'color'],
  ["background: 'linear-gradient(red, blue)'", 'color'], ['border: 1px solid white', 'color'], ['box-shadow: 0 1px 2px black', 'color'],
  ['--color-x: red', 'color'], ['border: 1px solid White !important', 'color'], ['border: `${width}px solid white`', 'color'],
  ["fill={on ? 'tomato' : 'none'}", 'color'], ['background: linear-gradient(var(--a), whitesmoke)', 'color'],
  ['box-shadow: 0 0 1px var(--a),\n  0 1px 2px black;', 'color'], ["style={{ '--x': 'red' }}", 'color'], ["style={{ ['--x' as string]: 'red' }}", 'color'],
  ["el.style.color = 'gold'", 'color'],
  ["const ACCENT_COLOR = 'gold'", 'color'], ["hoverBackground: 'white'", 'color'], ["color ='red'", 'color'],
  // 임의 값
  ['"[color:var(--x)]"', 'arbitrary'], ['`-mt-[3px] ${x}`', 'arbitrary'], ['`w-[${n[0]}px]${x}`', 'arbitrary'], ['"bg-[--x]/50"', 'arbitrary'],
  ['@apply w-[13px];', 'arbitrary'], ['"min-[613px]:hidden"', 'arbitrary'], ['"group-data-[open]/menu:p-[3px]!"', 'arbitrary'],
  ['"bg-accent/[0.37]"', 'arbitrary'], ['"text-ui/[var(--x)]"', 'arbitrary'], ['"@[413px]:p-1"', 'arbitrary'], ['"@min-[413px]/side:p-1"', 'arbitrary'],
  ['"bg-(--x)"', 'arbitrary'], ['"hover:text-(--y)/50"', 'arbitrary'], ['"bg-(image:--x)"', 'arbitrary'], ['"bg-accent/(--x)"', 'arbitrary'],
  ['"max-h-(--available-height,1px)"', 'arbitrary'], ['"max-h-[var(--available-height)]"', 'arbitrary'],
  // 흐림
  ['WebkitBackdropFilter: "none"', 'backdrop'], ['-webkit-backdrop-filter: none', 'backdrop'], ['el.style.backdropFilter = "none"', 'backdrop'],
  ['"backdrop-saturate-150"', 'backdrop'],
  // 반투명한 클래스
  ['"bg-accent/50"', 'alpha'], ['"text-primary/60"', 'alpha'], ['"hover:border-danger/30!"', 'alpha'], ['"bg-category-1/50"', 'alpha'],
  ['"border-t-default/12.5"', 'alpha'], ['`outline-focus/50${x}`', 'alpha'], ['@apply text-secondary/70;', 'alpha'], ['"inset-shadow-sm/20"', 'alpha'],
  ['"opacity-50"', 'alpha'], ['"disabled:opacity-5"', 'alpha'], ['"opacity-100 group-hover:opacity-75!"', 'alpha'],
  // 스타일 객체의 숫자
  ['style={{ fontSize: 9 }}', 'style'], ["style={{ fontSize: '9px' }}", 'style'], ['style={{ fontWeight: 700 }}', 'style'], ['{ "opacity": .3 }', 'style'],
  ['{ opacity: open ? 1 : 0.3 }', 'style'], ['{ opacity: 0.5, width: 120 }', 'style'], ['{ opacity: 1.5 }', 'style'], ['{ opacity: 10 }', 'style'],
  // 문자열 안의 주석 기호가 뒤를 가리지 않는다
  ['<input accept="image/*" color="#fff" /> /* */', 'color'], ['"//cdn" + "#fff"', 'color'], ['url(https://x.y/z) #fff', 'color'],
]) test(`잡는다: ${JSON.stringify(src)}`, () => assert.deepEqual(findRawValues(src).map(f => f.rule), [rule]))
for (const src of ['className="data-[state=open]:bg-raised"', 'href="#top"', 'items[0]', '// 이슈 #123', 'className="bg-canvas"',
  '/* #123 w-[13px] */', "a // don't #123", '{/* #fff */}',
  'href="#add"', 'fill="url(#fade)"', '&#1234;', 'this.#add', "'이슈 #123 보기'", '<b>#482</b>', "'#482번'",
  'tokenColor("--focus-ring")', 'color: var(--text-primary)', 'color="danger"', 'background: transparent', 'text: "white-space"',
  '"group-data-[open]/menu:p-1"', '"[&_svg]:size-4"', '"max-h-(--available-height)"', '"min-w-(--anchor-width) origin-(--transform-origin)"', '/^task-[0-9]+$/', 'type A = { [key: string]: 1 }',
  'getComputedStyle(el).backdropFilter', "getComputedStyle(el).webkitBackdropFilter === 'none'", '<Menu.Backdrop />', 'dataset.backdrop',
  // 색 이름과 겹치는 말
  'border: goldMember ? 1 : 0', 'color: member.gold ? a : b', 'border: gold ? 1 : 0', "color: tone === 'red' ? 'danger' : 'accent'", "color === 'red'",
  'fill={tan(x)}', 'background: url(/img/white.svg)', 'color: var(--red-text)', 'border: 0; white-space: nowrap', "borderless: 'gold'", "outlined={plan === 'gold'}",
  '<Tag color="danger" name="gold" />', "{ color: 'danger', name: 'gold' }", "(color: string) => 'gold'", "(color: string, name = 'gold') => 1",
  // 색이 아닌 변수
  '--font-title: "Black Han Sans", sans-serif', '--font-title: Black Han Sans', '--label: "red team"', '--move: gold-shimmer 1s', '--angle: tan(30deg)',
  '"src/[id]"', 'a[0]/[1]',
  // 분수와 나타나고 사라지는 값
  '"w-1/2 -translate-x-1/2"', '"aspect-16/9 basis-2/3"', '"opacity-0 data-open:opacity-100"', '"group/item peer/1"', '"/reports/text-notes/12"', '"bg-accent"',
  '{ opacity: 0 }', "{ opacity: '1' }", '{ opacity: 1.0, top: 5 }', '{ opacity: step > 3 ? 1 : 0, left: 4 }', '{ opacity, width: 50 }', '{ width: 120, height: 40 }',
  'type A = { fontSize: number }', '{ strokeOpacity: 0.5 }', 'if (opacity > 0.5) a()', "root.style.fontSize = '32px'"])
  test(`지나간다: ${JSON.stringify(src)}`, () => assert.deepEqual(findRawValues(src), []))
test('줄 번호와 걸린 글자를 알린다', () => {
  assert.deepEqual(findRawValues('/* 설명\n #123 */\na { color: #fff }\n.b { width: 1px; background: rgb(0 0 0) }'), [
    { line: 3, text: '#fff', rule: 'color' },
    { line: 4, text: 'rgb(0 0 0)', rule: 'color' },
  ])
})

for (const src of [
  '"PR #1234" // raw-value-ok -- 이슈 번호다', '// raw-value-ok -- 이슈 번호다\n"PR #1234"', '<b>PR #1234</b> {/* raw-value-ok -- 이슈 번호다 */}',
  '{/* raw-value-ok -- 이슈 번호다 */}\n<b>PR #1234</b>', '<Link\n  // raw-value-ok -- 옮겨 갈 자리다\n  to="#add"',
  '/* raw-value-ok -- 글꼴 이름이다 */\n--font-title: black',
]) test(`이유를 적으면 지나간다: ${JSON.stringify(src)}`, () => assert.deepEqual(findRawValues(src), []))
for (const [why, src] of [
  ['이유가 없다', '"PR #1234" // raw-value-ok'], ['이유가 비었다', '"PR #1234" // raw-value-ok -- '], ['이유가 비었다', '"PR #1234" /* raw-value-ok -- */'],
  ['주석이 아니다', '"PR #1234 raw-value-ok -- 이유"'], ['두 줄 위다', '// raw-value-ok -- 이유\n\n"PR #1234"'], ['다음 줄이다', '"PR #1234"\n// raw-value-ok -- 이유'],
  ['윗줄 코드에 단 주석이다', 'a() // raw-value-ok -- 이유\n"PR #1234"'], ['색이 아니다', '"w-[13px]" // raw-value-ok -- 이유'],
]) test(`주석이 있어도 잡는다: ${why}: ${JSON.stringify(src)}`, () => assert.equal(findRawValues(src).length, 1))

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
const CLEAN = { 'apps/web/src/New.tsx': '', 'packages/ui/src/a.css': '', 'packages/ui/.storybook/a.ts': '' }

test('위반이 없으면 0으로 끝난다. 옛 화면과 빌드 결과는 보지 않는다', () => {
  const { status, output } = run({ ...CLEAN, [LEGACY[0]]: '"#fff"', 'apps/web/dist/a.css': '#fff', 'apps/web/node_modules/a/b.ts': '"#fff"' })
  assert.equal(status, 0, output)
})
test('새 파일의 위반은 파일과 줄을 찍고 1로 끝난다', () => {
  const { status, output } = run({ ...CLEAN, 'apps/web/src/New.tsx': '\nconst a = "w-[13px]"' })
  assert.equal(status, 1)
  assert.match(output, /^apps\/web\/src\/New\.tsx:2 arbitrary w-\[13px\]$/m)
})
test('색에 걸리면 빠져나가는 주석을 알려 준다', () => {
  const { status, output } = run({ ...CLEAN, 'packages/ui/.storybook/a.ts': '"PR #1234"' })
  assert.equal(status, 1)
  assert.match(output, /^packages\/ui\/\.storybook\/a\.ts:1 color #1234$/m)
  assert.match(output, /raw-value-ok -- 이유/)
})
for (const missing of Object.keys(CLEAN)) {
  test(`볼 파일이 없는 폴더가 있으면 1로 끝난다: ${missing}`, () => {
    const { [missing]: _, ...rest } = CLEAN
    assert.equal(run(rest).status, 1)
  })
}
