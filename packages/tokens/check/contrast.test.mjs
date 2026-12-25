import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { build } from '../build.mjs'
import { contrast, failures } from './contrast.mjs'

const SRC = join(import.meta.dirname, '../src')
const rules = JSON.parse(readFileSync(join(SRC, 'rules.json'), 'utf8'))

test('WCAG 비율', () => {
  assert.equal(contrast('#ffffff', '#000000'), 21)
  assert.equal(contrast('#ffffff', '#196ee0').toFixed(2), '4.83')
})
test('지금 토큰은 모두 통과한다', () => assert.deepEqual(failures(build(SRC).resolved, rules.pairs), []))
test('흐린 글자를 밝게 하면 떨어진다', () => {
  const { resolved } = build(SRC)
  resolved.light['text.tertiary'].hex = '#8a8a8a'
  assert.ok(failures(resolved, rules.pairs).some(f => f.theme === 'light' && f.fg === 'text.tertiary' && f.bg === 'bg.active'))
})
for (const [what, color, required] of [['단축키', 'text.secondary', 4.5], ['초점 링', 'focus.ring', 3]]) {
  test(`메뉴의 위험 항목 위 ${what}도 본다`, () =>
    assert.ok(rules.pairs.some(pair => pair.join() === `${color},status.danger.subtle,${required}`)))
}
test('기준이 빠진 쌍은 통과하지 않는다', () =>
  assert.equal(failures(build(SRC).resolved, [['text.primary', 'bg.canvas']]).length, 2))
for (const [name, pairs, message] of [
  ['없는 글자 토큰', [['text.none', 'bg.canvas', 4.5]], /rules\.json.*text\.none/],
  ['없는 배경 토큰', [['text.primary', 'bg.none', 4.5]], /rules\.json.*bg\.none/],
  ['반투명한 배경', [['text.primary', 'overlay', 4.5]], /rules\.json.*overlay/],
  ['없는 pairs', undefined, /rules\.json.*pairs/],
  ['빈 pairs', [], /rules\.json.*pairs/],
]) test(`막는다: ${name}`, () => assert.throws(() => failures(build(SRC).resolved, pairs), { name: 'TokenError', message }))
