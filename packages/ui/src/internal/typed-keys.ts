// 한글 한 글자는 (첫소리 × 21 + 가운뎃소리) × 28 + 끝소리 차례로 놓여 있다.
const FIRST = 'ㄱ ㄲ ㄴ ㄷ ㄸ ㄹ ㅁ ㅂ ㅃ ㅅ ㅆ ㅇ ㅈ ㅉ ㅊ ㅋ ㅌ ㅍ ㅎ'.split(' ')
const MIDDLE = 'ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅗㅏ ㅗㅐ ㅗㅣ ㅛ ㅜ ㅜㅓ ㅜㅔ ㅜㅣ ㅠ ㅡ ㅡㅣ ㅣ'.split(' ')
const LAST = ' ㄱ ㄲ ㄱㅅ ㄴ ㄴㅈ ㄴㅎ ㄷ ㄹ ㄹㄱ ㄹㅁ ㄹㅂ ㄹㅅ ㄹㅌ ㄹㅍ ㄹㅎ ㅁ ㅂ ㅂㅅ ㅅ ㅆ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ'.split(' ')

/**
 * 이름을 두벌식 자판에서 누르는 차례로 푼다. `박`은 `ㅂㅏㄱ`이다.
 * 목록에는 글을 적는 칸이 없어 한글이 조합되지 않고, 키마다 낱자가 따로 온다. Base UI는 온 낱자를 이어 붙여 이름의 앞부분과 견준다.
 */
export const typedKeys = (name: string) =>
  name.normalize('NFC').replace(/[가-힣]/g, syllable => {
    const at = syllable.charCodeAt(0) - 0xac00
    return FIRST[Math.floor(at / 588)]! + MIDDLE[Math.floor(at / 28) % 21]! + LAST[at % 28]!
  })
