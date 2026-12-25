import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspect } from 'node:util'
import { assertDoc } from './doc.ts'

const complete = {
  summary: '눌러서 무언가를 실행한다',
  useWhen: '그 자리에서 일이 일어날 때',
  avoidWhen: '다른 화면으로 옮겨 갈 때',
  keyboard: [['Enter', '누른다']],
  status: 'experimental',
}

for (const change of [
  {},
  { keyboard: [] },
  { status: 'ready', a11yReviewed: '2026-12-25' },
  { a11yReviewed: '2028-02-29' },
]) test(`통과한다: ${inspect(change)}`, () => assertDoc('버튼', { ...complete, ...change }))

const keyboard = 'keyboard는 [키, 하는 일]의 배열이어야 한다'
const status = 'status는 experimental, ready, deprecated 가운데 하나여야 한다'
const date = 'a11yReviewed는 YYYY-MM-DD로 적은 실제 날짜여야 한다'
const blocks = (doc, problem) =>
  assert.throws(() => assertDoc('버튼', doc), { message: `버튼: parameters.pace: ${problem}` })

for (const [change, problem] of [
  [{ summary: undefined }, '빈 항목: summary'],
  [{ useWhen: ' ' }, '빈 항목: useWhen'],
  [{ avoidWhen: 1 }, '빈 항목: avoidWhen'],
  [{ keyboard: undefined }, keyboard],
  [{ keyboard: [['Enter']] }, keyboard],
  [{ keyboard: [['Enter', '']] }, keyboard],
  [{ status: undefined }, status],
  [{ status: 'done' }, status],
  [{ status: 'ready' }, 'ready에는 a11yReviewed가 있어야 한다'],
  ...['2026-99-99', '2026-02-29', '2026-04-31', '2026-1-2', '2026-12', '2026-12-25T00:00Z', '', 20261225, null]
    .map(a11yReviewed => [{ a11yReviewed }, date]),
]) test(`막는다: ${inspect(change)}`, () => blocks({ ...complete, ...change }, problem))

test('빠진 것을 한 번에 모두 알린다', () => blocks(undefined, `빈 항목: summary, useWhen, avoidWhen. ${keyboard}. ${status}`))
