import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const inSrc = path => join(import.meta.dirname, path)
const { exports } = JSON.parse(readFileSync(inSrc('../package.json'), 'utf8'))
const checkedProps = readFileSync(inSrc('exports.test-d.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')

// 스토리가 없으면 접근성, 문서, 스크린샷 검사가 그 컴포넌트를 보지 못한다.
for (const [name, file] of Object.entries(exports).filter(([, file]) => !file.endsWith('.css'))) {
  const module = file.replace('./src/', './').replace(/\.tsx?$/, '')
  test(`앱에 내놓은 컴포넌트를 검사한다: ${name}`, () => {
    assert.ok(checkedProps.includes(`'${name}': typeof import('${module}')`), `${name}: exports.test-d.ts에 없다`)
    assert.ok(existsSync(inSrc(`${module}.stories.tsx`)), `${name}: 스토리가 없다`)
  })
}
