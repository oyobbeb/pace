import { readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { build, TokenError } from '../build.mjs'

/** @typedef {[fg: string, bg: string, required: number]} Pair */

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** 두 색의 WCAG 2.x 대비. 1부터 21까지다. */
export function contrast(hexA, hexB) {
  const [dark, light] = [luminance(hexA), luminance(hexB)].sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

/**
 * 기준보다 대비가 낮은 쌍을 모은다.
 * @param {import('../build.mjs').Resolved} resolved
 * @param {Pair[]} pairs
 * @returns {{ theme: string, fg: string, bg: string, ratio: number, required: number }[]}
 * @throws {TokenError} 쌍이 없거나, 쌍의 토큰이 없거나 반투명할 때
 */
export function failures(resolved, pairs) {
  if (!pairs?.length) throw new TokenError('rules.json: pairs가 없다')
  return Object.entries(resolved).flatMap(([theme, tokens]) => {
    const hexOf = (name, pair) => {
      const fail = message => { throw new TokenError(`rules.json: pairs의 ${JSON.stringify(pair)}: ${message}`) }
      const token = tokens[name]
      if (!token) fail(`${theme} 토큰에 ${name}이 없다`)
      if (token.alpha !== 1) fail(`${theme}의 ${name}은 반투명해서 뒤 색을 모르면 대비를 잴 수 없다`)
      return token.hex
    }
    return pairs
      .map(pair => {
        const [fg, bg, required] = pair
        return { theme, fg, bg, ratio: contrast(hexOf(fg, pair), hexOf(bg, pair)), required }
      })
      .filter(({ ratio, required }) => !(ratio >= required))
  })
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  const src = join(import.meta.dirname, '../src')
  try {
    const { resolved } = build(src)
    const { pairs } = JSON.parse(readFileSync(join(src, 'rules.json'), 'utf8'))
    const failed = failures(resolved, pairs)
    for (const { theme, fg, bg, ratio, required } of failed) {
      console.error(`✗ ${theme}: ${bg} 위 ${fg} ${ratio.toFixed(3)}:1 (기준 ${required})`)
    }
    console.log(`글자와 면의 대비: 쌍 ${pairs.length}개를 두 테마에서 확인, 실패 ${failed.length}건`)
    if (failed.length) process.exitCode = 1
  } catch (error) {
    if (!(error instanceof TokenError)) throw error
    console.error(`✗ ${error.message}`)
    process.exitCode = 1
  }
}
