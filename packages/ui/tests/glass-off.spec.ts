import { type Locator, type Page, expect, test } from '@playwright/test'
import { openStory } from './open-story'

const themes = ['light', 'dark'] as const

const forceColors = (page: Page) => page.emulateMedia({ forcedColors: 'active' })
const raiseContrast = (page: Page) => page.emulateMedia({ contrast: 'more' })
const webkitKeepsColors = 'Playwright의 WebKit은 강제 색 미디어 쿼리만 켜고 색은 바꾸지 않는다'

const switches: [name: string, turnOff: (page: Page) => Promise<unknown>][] = [
  ['대비 증가', raiseContrast],
  ['강제 색', forceColors],
  ['앱 설정', page => page.evaluate(() => (document.documentElement.dataset.glass = 'off'))],
  ['macOS 14 이하 셸', page => page.evaluate(() => (document.documentElement.dataset.backdrop = 'unverified'))],
]

/** 메뉴가 열린 채 끝나는 스토리다. */
async function openMenu(page: Page, theme: 'light' | 'dark') {
  await openStory(page, 'menu--pointer', theme)
  return page.locator('.glass-regular')
}

async function expectVisibleEdge(element: Locator, property: 'outline' | 'border') {
  await expect(element).toHaveCSS(property, /^1px solid rgb\(/)
  const canvas = await element.page().locator('body').evaluate(body => getComputedStyle(body).backgroundColor)
  await expect(element).not.toHaveCSS(`${property}-color`, canvas)
}

for (const theme of themes) {
  test(`기본은 유리다 (${theme})`, async ({ page }) => {
    const popup = await openMenu(page, theme)
    await expect(popup).toHaveCSS('backdrop-filter', /blur\(24px\)/)
    await expect(popup).toHaveCSS('background-color', /^rgba\(/)
  })

  for (const [name, turnOff] of switches) {
    test(`${name}이면 메뉴가 단단한 면이다 (${theme})`, async ({ page }) => {
      const popup = await openMenu(page, theme)
      await turnOff(page)
      await expect(popup).toHaveCSS('backdrop-filter', 'none')
      // 알파가 1이면 rgba가 아니라 rgb로 나온다.
      await expect(popup).toHaveCSS('background-color', /^rgb\(/)
    })
  }

  test(`대비 증가면 메뉴에 진한 테두리가 있다 (${theme})`, async ({ page }) => {
    const popup = await openMenu(page, theme)
    await raiseContrast(page)
    const borderStrong = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('span'))
      probe.style.color = 'var(--border-strong)'
      return getComputedStyle(probe).color
    })
    await expect(popup).toHaveCSS('outline', `1px solid ${borderStrong}`)
  })
}

test('강제 색이면 메뉴에 보이는 테두리가 있다', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', webkitKeepsColors)
  const popup = await openMenu(page, 'light')
  await forceColors(page)
  await expectVisibleEdge(popup, 'outline')
})

test('강제 색이면 테두리가 투명한 버튼에도 보이는 테두리가 있다', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', webkitKeepsColors)
  await openStory(page, 'button--variants', 'light')
  await forceColors(page)
  for (const name of ['저장', '더 보기']) {
    await expectVisibleEdge(page.getByRole('button', { name }).first(), 'border')
  }
})
