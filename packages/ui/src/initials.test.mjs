import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initials } from './avatar/initials.ts'

for (const [name, sm, md] of [
  ['김서연', '서', '서연'],
  ['김 서연', '서', '서연'],
  ['이준', '준', '준'],
  ['남궁민수', '민', '민수'],
  ['민', '민', '민'],
  ['김서연'.normalize('NFD'), '서'.normalize('NFD'), '서연'.normalize('NFD')],
  ['John Smith', 'J', 'JS'],
  [' John  Ronald Smith ', 'J', 'JR'],
  ['John', 'J', 'J'],
  ['🙂 Kim', '🙂', '🙂K'],
  ['👩‍💻', '👩‍💻', '👩‍💻'],
  ['', '', ''],
  [' \t', '', ''],
]) test(`머리글자: ${JSON.stringify(name)}`, () => {
  assert.deepEqual(['sm', 'md', 'lg'].map(size => initials(name, size)), [sm, md, md])
})
