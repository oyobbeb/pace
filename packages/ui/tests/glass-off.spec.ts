import { type Locator, type Page, expect, test } from '@playwright/test'
import { openStory } from './open-story'

const themes = ['light', 'dark'] as const

const forceColors = (page: Page) => page.emulateMedia({ forcedColors: 'active' })
const raiseContrast = (page: Page) => page.emulateMedia({ contrast: 'more' })
/** Playwright의 emulateMedia에는 이 항목이 없다. */
async function reduceTransparency(page: Page) {
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] })
}

const webkitKeepsColors = 'Playwright의 WebKit은 강제 색 미디어 쿼리만 켜고 색은 바꾸지 않는다'
const webkitLacksQuery = 'WebKit은 prefers-reduced-transparency를 모른다'

const switches: [name: string, turnOff: (page: Page) => Promise<unknown>, skipInWebkit?: string][] = [
  ['투명도 줄이기', reduceTransparency, webkitLacksQuery],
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

async function expectVisibleEdge(element: Locator, property: 'outline' | 'border', width = '1px', line = 'solid') {
  await expect(element).toHaveCSS(property, new RegExp(`^${width} ${line} rgb\\(`))
  const canvas = await element.page().locator('body').evaluate(body => getComputedStyle(body).backgroundColor)
  await expect(element).not.toHaveCSS(`${property}-color`, canvas)
}

for (const theme of themes) {
  test(`기본은 유리다 (${theme})`, async ({ page }) => {
    const popup = await openMenu(page, theme)
    await expect(popup).toHaveCSS('backdrop-filter', /blur\(24px\)/)
    await expect(popup).toHaveCSS('background-color', /^rgba\(/)
  })

  for (const [name, turnOff, skipInWebkit] of switches) {
    test(`${name}이면 메뉴가 단단한 면이다 (${theme})`, async ({ page, browserName }) => {
      test.skip(browserName === 'webkit' && skipInWebkit !== undefined, skipInWebkit)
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

const motions: [name: string, reduce: (page: Page) => Promise<unknown>, moving: string[]][] = [
  ['기본은 메뉴가 커지면서 나타난다', async () => {}, ['opacity', 'scale']],
  ['동작 줄이기면 메뉴의 투명도만 바뀐다', page => page.emulateMedia({ reducedMotion: 'reduce' }), ['opacity']],
  ['macOS 셸이 동작 줄이기를 알리면 메뉴의 투명도만 바뀐다', page => page.evaluate(() => (document.documentElement.dataset.osMotion = 'reduce')), ['opacity']],
]

for (const [name, reduce, moving] of motions) {
  test(name, async ({ page }) => {
    const popup = await openMenu(page, 'light')
    await reduce(page)
    const started = await popup.evaluate(menu => {
      menu.setAttribute('data-ending-style', '')
      return menu.getAnimations().map(animation => (animation as CSSTransition).transitionProperty)
    })
    expect(started.sort()).toEqual(moving)
  })
}

test('스위치의 손잡이는 동작 줄이기면 움직이지 않고 바로 옮겨 간다', async ({ page }) => {
  await openStory(page, 'switch--states', 'light')
  const press = () => page.getByRole('switch', { name: '꺼짐', exact: true }).evaluate(async (control: HTMLElement) => {
    control.click()
    await new Promise(requestAnimationFrame)
    return control.getAnimations({ subtree: true }).map(animation => (animation as CSSTransition).transitionProperty)
  })
  expect(await press()).toEqual(['translate'])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await press()).toEqual([])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  expect(await press()).toEqual(['translate'])
  await page.evaluate(() => (document.documentElement.dataset.osMotion = 'reduce'))
  expect(await press()).toEqual([])
})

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

test('강제 색이면 툴팁에 보이는 테두리가 있다', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', webkitKeepsColors)
  await openStory(page, 'tooltip--pointer', 'light')
  await forceColors(page)
  await expectVisibleEdge(page.locator('.rounded-tooltip'), 'border')
})

test('강제 색이면 배지와 Skeleton에도 보이는 테두리가 있다', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', webkitKeepsColors)
  for (const [story, element] of [['badge--variants', '.bg-success-subtle'], ['skeleton--shapes', '.bg-active']] as const) {
    await openStory(page, story, 'light')
    await forceColors(page)
    await expectVisibleEdge(page.locator(element).first(), 'border')
  }
})

for (const [role, story, states] of [['checkbox', 'checkbox--states', 6], ['switch', 'switch--states', 4]] as const) {
  test(`강제 색이면 ${role}의 상태가 저마다 다른 모양이다`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', webkitKeepsColors)
    await openStory(page, story, 'light')
    await forceColors(page)
    const looks = new Set<string>()
    for (const control of await page.getByRole(role).all()) {
      await expectVisibleEdge(control.locator('> span'), 'border', '1px', '(solid|dashed)')
      looks.add((await control.screenshot()).toString('base64'))
    }
    expect(looks.size).toBe(states)
  })
}

test('강제 색이면 비활성인 입력란과 Select, 항목은 테두리가 점선이다', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', webkitKeepsColors)
  await openStory(page, 'select--ink', 'light')
  await forceColors(page)
  await expectVisibleEdge(page.getByRole('combobox', { name: '고른 담당자' }), 'border')
  await expectVisibleEdge(page.getByRole('combobox', { name: '고른 비활성' }), 'border', '1px', 'dashed')
  await openStory(page, 'textfield--disabled', 'light')
  await expectVisibleEdge(page.getByRole('textbox').first(), 'border', '1px', 'dashed')
  await openStory(page, 'select--icons-and-disabled-option', 'light')
  await expectVisibleEdge(page.getByRole('option', { name: '막힘' }), 'border', '1px', 'dashed')
  await expect(page.getByRole('option', { name: '끝남' })).toHaveCSS('border-width', '0px')
})

test('강제 색이면 마우스로 고른 행에도 보이는 표시가 있다', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', webkitKeepsColors)
  await openStory(page, 'menu--escape', 'light')
  await forceColors(page)
  // play가 버튼에 남긴 초점을 뺀다. 남아 있으면 마우스로 열어도 키보드 초점으로 친다.
  await page.mouse.click(400, 400)
  await page.getByRole('button', { name: '더 보기' }).click()
  for (const name of ['복제', '삭제']) {
    const row = page.getByRole('menuitem', { name })
    await row.hover()
    await expect(row).toHaveAttribute('data-highlighted')
    await expect(page.locator(':focus-visible')).toHaveCount(0)
    await expectVisibleEdge(row, 'outline', '2px')
  }
  await expect(page.getByRole('menuitem', { name: '이름 바꾸기' })).toHaveCSS('outline-style', 'none')
  await expectVisibleEdge(page.getByRole('menu'), 'outline')
})
