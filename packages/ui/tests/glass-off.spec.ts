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

/** 유리 하나가 열린 채 끝나는 스토리들이다. */
const surfaces = [['메뉴', 'menu--pointer'], ['팝오버', 'popover--keyboard'], ['대화상자', 'dialog--confirm'], ['토스트', 'toast--danger']] as const

async function openGlass(page: Page, story: string, theme: 'light' | 'dark') {
  await openStory(page, story, theme)
  return page.locator('.glass-regular')
}

async function expectVisibleEdge(element: Locator, property: 'outline' | 'border', width = '1px', line = 'solid') {
  await expect(element).toHaveCSS(property, new RegExp(`^${width} ${line} rgb\\(`))
  const canvas = await element.page().locator('body').evaluate(body => getComputedStyle(body).backgroundColor)
  await expect(element).not.toHaveCSS(`${property}-color`, canvas)
}

const motions: [name: string, reduce: (page: Page) => Promise<unknown>, moving: string[]][] = [
  ['기본', async () => {}, ['opacity', 'scale']],
  ['동작 줄이기', page => page.emulateMedia({ reducedMotion: 'reduce' }), ['opacity']],
  ['macOS 셸의 동작 줄이기', page => page.evaluate(() => (document.documentElement.dataset.osMotion = 'reduce')), ['opacity']],
]

for (const [surface, story] of surfaces) {
  for (const theme of themes) {
    test(`${surface}의 기본은 유리다 (${theme})`, async ({ page }) => {
      const popup = await openGlass(page, story, theme)
      await expect(popup).toHaveCSS('backdrop-filter', /blur\(24px\)/)
      await expect(popup).toHaveCSS('background-color', /^rgba\(/)
    })

    for (const [name, turnOff, skipInWebkit] of switches) {
      test(`${name}: ${surface}의 면이 단단하다 (${theme})`, async ({ page, browserName }) => {
        test.skip(browserName === 'webkit' && skipInWebkit !== undefined, skipInWebkit)
        const popup = await openGlass(page, story, theme)
        await turnOff(page)
        await expect(popup).toHaveCSS('backdrop-filter', 'none')
        // 알파가 1이면 rgba가 아니라 rgb로 나온다.
        await expect(popup).toHaveCSS('background-color', /^rgb\(/)
      })
    }

    test(`대비 증가: ${surface}에 진한 테두리가 있다 (${theme})`, async ({ page }) => {
      const popup = await openGlass(page, story, theme)
      await raiseContrast(page)
      const borderStrong = await page.evaluate(() => {
        const probe = document.body.appendChild(document.createElement('span'))
        probe.style.color = 'var(--border-strong)'
        return getComputedStyle(probe).color
      })
      await expect(popup).toHaveCSS('outline', `1px solid ${borderStrong}`)
    })
  }

  test(`강제 색: ${surface}에 보이는 테두리가 있다`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', webkitKeepsColors)
    const popup = await openGlass(page, story, 'light')
    await forceColors(page)
    await expectVisibleEdge(popup, 'outline')
  })

  for (const [name, reduce, moving] of motions) {
    test(`${name}: ${surface}의 ${moving.join('와 ')}만 바뀐다`, async ({ page }) => {
      const popup = await openGlass(page, story, 'light')
      await reduce(page)
      const started = await popup.evaluate(element => {
        element.setAttribute('data-ending-style', '')
        return element.getAnimations().map(animation => (animation as CSSTransition).transitionProperty)
      })
      expect(started.sort()).toEqual(moving)
    })
  }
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

for (const [name, turnOn, skipInWebkit] of [
  ['강제 색', forceColors, webkitKeepsColors],
  ['대비 증가', raiseContrast],
  ['macOS 셸의 대비 증가', page => page.evaluate(() => (document.documentElement.dataset.osContrast = 'more'))],
] as [string, (page: Page) => Promise<unknown>, string?][]) {
  test(`${name}: 고른 탭에만 실선 테두리가 있고, 초점 링은 그 밖에 떨어져 있다`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit' && skipInWebkit !== undefined, skipInWebkit)
    // 달력을 골랐고, 초점은 비활성인 보드에 있다.
    await openStory(page, 'tabs--disabled-tab', 'light')
    await turnOn(page)
    const tab = (name: string) => page.getByRole('tab', { name })
    await expectVisibleEdge(tab('달력'), 'border')
    await expect(tab('달력')).toHaveCSS('outline-style', 'none')
    await expect(tab('목록')).toHaveCSS('border-width', '0px')
    await expect(tab('보드')).toHaveCSS('border', /^(0px|1px dashed)/)
    await expectVisibleEdge(tab('보드'), 'outline', '2px')
    await page.keyboard.press('ArrowRight')
    await expect(tab('달력')).toBeFocused()
    await expectVisibleEdge(tab('달력'), 'border')
    await expectVisibleEdge(tab('달력'), 'outline', '2px')
    await expect(tab('달력')).toHaveCSS('outline-offset', '2px')
  })
}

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
