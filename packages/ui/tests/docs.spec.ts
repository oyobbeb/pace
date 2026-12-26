import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { built, serveStorybook } from './open-story'

const { entries } = JSON.parse(readFileSync(join(built, 'index.json'), 'utf8')) as { entries: Record<string, { id: string; type: string }> }

// 문서 페이지는 스토리를 한꺼번에 그린다. 스토리 하나씩 여는 검사로는 여기서만 나는 오류를 모른다.
for (const { id } of Object.values(entries).filter(({ type }) => type === 'docs')) {
  test(`${id} 문서의 스토리가 오류 없이 뜬다`, async ({ page }) => {
    await serveStorybook(page)
    await page.goto(`http://ui.test/iframe.html?id=${id}&viewMode=docs`)
    // 오류는 스토리가 끝난 뒤에야 그 자리에 뜬다.
    await page.waitForFunction(() => {
      const { __STORYBOOK_PREVIEW__: preview } = globalThis as unknown as { __STORYBOOK_PREVIEW__?: { storyRenders: { phase?: string }[] } }
      return preview?.storyRenders.length && preview.storyRenders.every(({ phase }) => phase === 'finished' || phase === 'errored')
    })
    expect(await page.locator('.sb-story > pre').allInnerTexts()).toEqual([])
  })
}
