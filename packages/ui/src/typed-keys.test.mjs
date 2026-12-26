import assert from 'node:assert/strict'
import { test } from 'node:test'
import { typedKeys } from './internal/typed-keys.ts'

for (const [name, keys] of [
  ['박지훈', 'ㅂㅏㄱㅈㅣㅎㅜㄴ'],
  ['가', 'ㄱㅏ'],
  ['힣', 'ㅎㅣㅎ'],
  ['과일 값', 'ㄱㅗㅏㅇㅣㄹ ㄱㅏㅂㅅ'],
  ['의뢰', 'ㅇㅡㅣㄹㅗㅣ'],
  ['꽃', 'ㄲㅗㅊ'],
  ['박'.normalize('NFD'), 'ㅂㅏㄱ'],
  ['PACE 3팀', 'PACE 3ㅌㅣㅁ'],
  ['ㅋㅋ', 'ㅋㅋ'],
  ['', ''],
]) test(`누르는 차례: ${JSON.stringify(name)}`, () => assert.equal(typedKeys(name), keys))
