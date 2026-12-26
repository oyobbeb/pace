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
    await page.evaluate(() => document.fonts.ready)
    await expect(page).toHaveScreenshot(file, { fullPage: true })
  })
}

test('스토리가 없는 기준 이미지가 없다', () => {
  const baselines = dirname(test.info().snapshotPath('any.png', { kind: 'screenshot' }))
  const files = existsSync(baselines) ? readdirSync(baselines).filter(name => name.endsWith('.png')) : []
  const known = new Set(shots.map(({ file }) => file))
  expect(files.filter(name => !known.has(name)), '스토리를 지웠거나 이름을 바꿨다면 이 이미지도 지운다').toEqual([])
})
