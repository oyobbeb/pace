import { globSync, readFileSync, realpathSync } from 'node:fs'

const DIRS = ['apps', 'packages/ui/src', 'packages/ui/.storybook']

/** 앱 셸 설계에서 새로 만들 옛 화면이다. 새 파일은 넣지 않는다. .oxlintrc.json에도 같은 목록이 있다. */
export const LEGACY = ['App.tsx', 'Editor.tsx', 'Workspace.tsx', 'main.tsx', 'handoff.ts', 'index.css']
  .map(name => `apps/web/src/${name}`)

const COLOR_NAMES = `
  aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue
  chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey
  darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray
  darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen
  fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki
  lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen
  lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime
  limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive
  olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
  powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke
  yellow yellowgreen`.trim().replace(/\s+/g, '|')

const PROPERTY = String.raw`(?<![\w-])[\w-]*(?:(?i:color|shadow|fill|stroke)|(?i:background|border|outline)(?![a-z])[\w-]*)["']?\s*`
/** 색 이름. 더 긴 이름의 일부, 파일 이름, 함수, 비교하거나 묻는 값은 빠진다. */
const NAME = String.raw`(?<![\w./$-]|[=!]=\s*["'\`])(?:${COLOR_NAMES})(?![\w./(:-]|\s*(?:[?&=]|!=))`
/** 색 이름 앞에 올 수 있는 값. 값이 끝나는 자리와 `, 다음속성:` 앞에서 멈춘다. */
const value = (stop = '') =>
  String.raw`(?:\$\{[^}\n]*\}|\([^()\n]*\)|,(?!\s*["']?[\w$-]+["']?\??\s*[:=])|(?<=,\s*)\n|[^,;{})\n${stop}])*?`

/** Tailwind 클래스 하나가 끝나는 자리. 뒤에 콜론이 오는 data-[state=open]: 같은 조건은 여기서 빠진다. */
const CLASS_END = String.raw`!?(?=[\s"'\`;]|\$\{|$)`
const UTILITY = String.raw`(?<![\w-])-?[a-z][\w-]*`
const BRACKET = String.raw`\[(?:[^[\]\s]|\[[^\]\s]*\])+\]`
const COLOR_UTILITY = '(?:bg|text|border|outline|fill|stroke|accent|caret|decoration|divide|(?:inset-)?ring|(?:inset-|text-|drop-)?shadow|from|via|to)'
/** Base UI가 팝업에 넣어 주는 변수다. 값이 화면마다 달라 토큰이 될 수 없다. */
const BASE_UI_VARIABLE = '--(?:(?:available|anchor|popup|positioner)-(?:width|height)|transform-origin)'

const RULES = [
  // href="#add"와 url(#fade)는 주소이고, <b>#482</b>와 '이슈 #482'는 번호다.
  ['color', /(?<![\w&.>]|[가-힣]\s?|href=\{?["'`]|url\(["']?)#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\w-]|\s?[가-힣])/gi],
  ['color', /(?<![\w.-])(?:rgba?|hsla?|hwb|(?:ok)?(?:lab|lch)|color-mix|color(?=\((?:from|srgb|display-p3|a98|prophoto|rec2020|xyz)))\([^)\n]*\)?/gi],
  ['color', new RegExp(`${PROPERTY}(?:=["'\`][^"'\`\\n]*?|(?::\\s*|=\\{|=\\s+)${value()})(?i:${NAME})`, 'g')],
  // 변수에는 색이 아닌 값도 온다. 글꼴 이름(Black Han Sans)이 걸리지 않게 소문자만, CSS에서는 따옴표 밖만 본다.
  ['color', new RegExp(`(?<![\\w"'\`-])--[\\w-]+\\s*:\\s*${value(`"'`)}${NAME}`, 'g')],
  ['color', new RegExp(`["'\`]--[\\w-]+["'\`](?:\\s+as\\s+\\w+)?\\]?\\s*:\\s*${value()}${NAME}`, 'g')],
  ['arbitrary', new RegExp(`${UTILITY}-${BRACKET}(?:/(?:[\\w.%]+|${BRACKET}))?${CLASS_END}`, 'gm')],
  ['arbitrary', new RegExp(`${UTILITY}/\\[(?:[\\d.]|--|var\\(|calc\\()[^\\]\\s]*\\]${CLASS_END}`, 'gm')],
  ['arbitrary', new RegExp(`${UTILITY}[-/]\\((?!${BASE_UI_VARIABLE}\\))(?:[a-z-]+:)?--[^)\\s]+\\)`, 'g')],
  ['arbitrary', new RegExp(`(?<=[\\s"'\`:!])\\[[a-z-]+:[^\\]\\s]+\\]${CLASS_END}`, 'gm')],
  ['arbitrary', /(?:@|\b(?:min|max)-)\[[^\]\s]+\](?=(?:\/[\w-]+)?:)/g],
  // 글자나 바탕이 반투명하면 토큰에서 잰 대비가 맞지 않는다. 분수(w-1/2)와, 나타나고 사라지는 opacity-0과 100은 괜찮다.
  // text-ui/6처럼 줄 높이를 바꾸는 것도 함께 걸린다. 줄 높이는 글자 토큰에 들어 있다.
  ['alpha', new RegExp(`(?<![\\w/.-])${COLOR_UTILITY}-[a-z][\\w-]*/\\d[\\d.]*${CLASS_END}`, 'gm')],
  ['alpha', new RegExp(`(?<![\\w/.-])opacity-(?!(?:0|100)${CLASS_END})\\d[\\d.]*${CLASS_END}`, 'gm')],
  // 콜론 뒤의 숫자와 조건식의 두 갈래를 본다. 0과 1은 괜찮다.
  ['style', /(?<![\w-])(?:fontSize|fontWeight|opacity)["']?\s*:(?:[^,;{}\n]*[?:])?\s*["'`]?(?![01](?:\.0+)?(?![\w.%]))\.?\d[\d.]*/g],
  ['backdrop', /backdrop-(?:filter|blur|brightness|contrast|grayscale|hue-rotate|invert|opacity|saturate|sepia)/g],
  // 점 뒤에서는 값을 넣을 때만 잡는다. getComputedStyle(…).backdropFilter로 읽는 것은 괜찮다.
  ['backdrop', /(?<![.\w])(?:webkit)?backdropFilter|(?:webkit)?backdropFilter\s*=(?!=)/gi],
]

const lineAt = (source, index) => source.slice(0, index).split('\n').length

/**
 * 주석을 같은 길이의 빈칸으로 바꾼다. 문자열과 주소 안의 //와 /*는 주석이 아니다.
 * excused는 이유를 적은 raw-value-ok 주석이 봐주는 줄이다. 코드 뒤의 주석은 그 줄, 혼자 있는 주석은 다음 줄이다.
 */
function readComments(source) {
  const ends = []
  const code = source.replace(
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g,
    (match, string, offset) => {
      if (string) return string
      if (/raw-value-ok\s+--\s+[\p{L}\p{N}]/u.test(match)) ends.push(offset + match.length)
      return match.replace(/./g, ' ')
    },
  )
  const lines = code.split('\n')
  const excused = new Set(ends.map(end => lineAt(code, end)).map(line => (/^[\s{}]*$/.test(lines[line - 1]) ? line + 1 : line)))
  return { code, excused }
}

/** @returns {{ line: number, text: string, rule: 'color' | 'arbitrary' | 'alpha' | 'style' | 'backdrop' }[]} */
export function findRawValues(source) {
  const { code, excused } = readComments(source)
  return RULES
    .flatMap(([rule, pattern]) => Array.from(code.matchAll(pattern), ({ index, 0: text }) => ({ index, text, rule })))
    .sort((a, b) => a.index - b.index)
    .map(({ index, text, rule }) => ({ line: lineAt(code, index + text.length), text: text.replace(/\s+/g, ' '), rule }))
    .filter(({ line, rule }) => !(rule === 'color' && excused.has(line)))
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  let checked = 0
  let failed = 0
  let colors = 0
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
        if (rule === 'color') colors += 1
      }
    }
  }
  console.log(`원시 값: 파일 ${checked}개를 확인, 위반 ${failed}건`)
  if (colors) console.error('이슈 번호처럼 색이 아닌 글자면 그 줄 끝이나 바로 윗줄에 이유와 함께 주석을 단다: raw-value-ok -- 이유')
  if (failed) process.exitCode = 1
}
