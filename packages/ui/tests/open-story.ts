import { join } from 'node:path'
import type { Page } from '@playwright/test'

export const built = process.env.PACE_STORYBOOK_DIR ?? join(import.meta.dirname, '../storybook-static')

type StorybookWindow = {
  __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } }
  __STORYBOOK_ADDONS_CHANNEL__: { last: (event: string) => [error: { message: string }] | undefined }
}

/** 빌드한 Storybook을 서버 없이 http://ui.test에서 연다. */
export const serveStorybook = (page: Page) =>
  page.route('http://ui.test/**', route => route.fulfill({ path: join(built, new URL(route.request().url()).pathname) }))

/** 스토리 하나를 열고 play가 끝날 때까지 기다린다. */
export async function openStory(page: Page, id: string, theme: 'light' | 'dark'): Promise<void> {
  await serveStorybook(page)
  await page.goto(`http://ui.test/iframe.html?id=${id}&viewMode=story&globals=theme:${theme}`)
  await page.waitForFunction(() => (globalThis as unknown as StorybookWindow).__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished')
  // 그리다가, 또는 play에서 실패한 스토리도 finished로 끝난다.
  const failure = await page.evaluate(() => {
    const channel = (globalThis as unknown as StorybookWindow).__STORYBOOK_ADDONS_CHANNEL__
    return (channel.last('playFunctionThrewException') ?? channel.last('storyThrewException'))?.[0].message
  })
  if (failure !== undefined) throw new Error(`${id} 스토리가 실패했다: ${failure}`)
}
