const segmenter = new Intl.Segmenter()
/** 이모지와 자모로 풀어 쓴 한글은 코드 여러 개가 한 글자다. */
const letters = (text: string) => Array.from(segmenter.segment(text), ({ segment }) => segment)

/** 사진 대신 보여 줄 이름의 머리글자. 이름이 비었으면 빈 문자열이다. */
export function initials(name: string, size: 'sm' | 'md' | 'lg'): string {
  const joined = name.replace(/\s/g, '')
  const syllables = letters(joined)
  const picked = /^\p{Script=Hangul}+$/u.test(joined)
    // 끝의 두 글자가 이름이다. 두 글자짜리 성도 빠진다. 이준처럼 모두 두 글자면 끝의 한 글자만 쓴다.
    ? syllables.slice(syllables.length > 2 ? -2 : -1)
    : name.trim().split(/\s+/).map(word => letters(word)[0])
  return picked.slice(0, size === 'sm' ? 1 : 2).join('')
}
