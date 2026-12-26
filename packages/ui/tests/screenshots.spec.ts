import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { built, openStory } from './open-story'

type Entry = { id: string; type: 'story' | 'docs'; tags?: string[] }

const { entries } = JSON.parse(readFileSync(join(built, 'index.json'), 'utf8')) as { entries: Record<string, Entry> }
const shots = Object.values(entries)
  // 다른 스토리와 똑같은 그림으로 끝나는 스토리에는 no-screenshot 태그를 단다.
  .filter(({ type, tags }) => type === 'story' && !tags?.includes('no-screenshot'))
  .flatMap(({ id }) => (['light', 'dark'] as const).map(theme => ({ id, theme, file: `${id}-${theme}.png` })))

for (const { id, theme, file } of shots) {
  test(`${id} (${theme})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openStory(page, id, theme)
    await page.evaluate(async () => {
      await document.fonts.ready
      // 브라우저는 바뀐 자리만 고쳐 그리고, 고쳐 그린 곡선은 한 번에 그린 것과 가장자리 픽셀이 다르다. 바탕색을 바꿨다 되돌려 통째로 다시 그린다.
      const painted = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
      const { style } = document.documentElement
      style.backgroundColor = 'red' // raw-value-ok -- 찍기 전에 되돌린다
      await painted()
      style.backgroundColor = ''
      await painted()
    })
    await expect(page).toHaveScreenshot(file, { fullPage: true })
  })
}

test('스토리가 없는 기준 이미지가 없다', () => {
  const baselines = dirname(test.info().snapshotPath('any.png', { kind: 'screenshot' }))
  const files = existsSync(baselines) ? readdirSync(baselines).filter(name => name.endsWith('.png')) : []
  const known = new Set(shots.map(({ file }) => file))
  expect(files.filter(name => !known.has(name)), '스토리를 지웠거나 이름을 바꿨다면 이 이미지도 지운다').toEqual([])
})
