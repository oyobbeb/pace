import { globSync, readFileSync, realpathSync } from 'node:fs'

const DIRS = ['apps', 'packages/ui/src']

/** 앱 셸 설계에서 새로 만들 옛 화면이다. 새 파일은 넣지 않는다. .oxlintrc.json에도 같은 목록이 있다. */
export const LEGACY = ['App.tsx', 'Editor.tsx', 'Workspace.tsx', 'main.tsx', 'handoff.ts', 'index.css']
  .map(name => `apps/web/src/${name}`)

const NAMED_COLORS = 'black|white|gr[ae]y|silver|red|maroon|orange|yellow|gold|olive|lime|green|teal|cyan|aqua|blue|navy|purple|fuchsia|magenta|pink|brown'
/** Tailwind 클래스 하나가 끝나는 자리. 뒤에 콜론이 오는 data-[state=open]: 같은 조건은 여기서 빠진다. */
const CLASS_END = String.raw`!?(?=[\s"'\`;]|\$\{|$)`
const BRACKET = String.raw`\[(?:[^[\]\s]|\[[^\]\s]*\])+\]`

const RULES = [
  // href="#add"와 url(#fade)는 주소이고, <b>#482</b>와 '이슈 #482'는 번호다.
  ['color', /(?<![\w&.>]|[가-힣]\s?|href=\{?["'`]|url\(["']?)#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\w-]|\s?[가-힣])/gi],
  ['color', /(?<![\w.-])(?:rgba?|hsla?|hwb|(?:ok)?(?:lab|lch)|color-mix|color(?=\((?:from|srgb|display-p3|a98|prophoto|rec2020|xyz)))\([^)]*\)?/g],
  ['color', new RegExp(`(?:color|background|fill|stroke)["']?\\s*[:=]\\s*\\{?["'\`]?(?:${NAMED_COLORS})\\b(?!-)`, 'gi')],
  ['arbitrary', new RegExp(`(?<![\\w-])-?[a-z][\\w-]*-${BRACKET}(?:/(?:[\\w.%]+|${BRACKET}))?${CLASS_END}`, 'gm')],
  ['arbitrary', new RegExp(`(?<=[\\s"'\`:!])\\[[a-z-]+:[^\\]\\s]+\\]${CLASS_END}`, 'gm')],
  ['arbitrary', /(?<![\w-])(?:min|max)-\[[^\]\s]+\](?=:)/g],
  ['backdrop', /backdrop-(?:filter|blur|brightness|contrast|grayscale|hue-rotate|invert|opacity|saturate|sepia)/g],
  // 점 뒤에서는 값을 넣을 때만 잡는다. getComputedStyle(…).backdropFilter로 읽는 것은 괜찮다.
  ['backdrop', /(?<![.\w])(?:webkit)?backdropFilter|(?:webkit)?backdropFilter\s*=(?!=)/gi],
]

/** 주석을 같은 길이의 빈칸으로 바꾼다. 문자열과 주소 안의 //와 /*는 주석이 아니다. */
const blankComments = source =>
  source.replace(
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g,
    (match, string) => string ?? match.replace(/./g, ' '),
  )

/** @returns {{ line: number, text: string, rule: 'color' | 'arbitrary' | 'backdrop' }[]} */
export function findRawValues(source) {
  const code = blankComments(source)
  return RULES
    .flatMap(([rule, pattern]) => Array.from(code.matchAll(pattern), ({ index, 0: text }) => ({ index, text, rule })))
    .sort((a, b) => a.index - b.index)
    .map(({ index, text, rule }) => ({ line: code.slice(0, index).split('\n').length, text, rule }))
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  let checked = 0
  let failed = 0
  for (const dir of DIRS) {
    const files = globSync(`${dir}/**/*.{ts,tsx,css}`, { exclude: ['**/node_modules', '**/dist'] })
    if (files.length === 0) {
      console.error(`${dir}/에 볼 파일이 없다. 저장소 루트에서 돌렸는지, 폴더를 옮겼는지 본다`)
      failed += 1
    }
    for (const file of files.filter(path => !LEGACY.includes(path))) {
      checked += 1
      for (const { line, rule, text } of findRawValues(readFileSync(file, 'utf8'))) {
        console.error(`${file}:${line} ${rule} ${text}`)
        failed += 1
      }
    }
  }
  console.log(`원시 값: 파일 ${checked}개를 확인, 위반 ${failed}건`)
  if (failed) process.exitCode = 1
}
