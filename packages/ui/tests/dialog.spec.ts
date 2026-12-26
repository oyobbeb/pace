import { type Page, expect, test } from '@playwright/test'
import { openStory } from './open-story'

// 스크롤 막대를 숨기면 막대가 사라질 때 화면이 밀리는지 볼 수 없다.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

const OUTSIDE = [20, 580] as const

async function drag(page: Page, from: readonly [number, number], to: readonly [number, number]) {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 10 })
  await page.mouse.up()
}

/** 닫히는 움직임이 끝날 만큼 기다린 다음 본다. 바로 보면 닫히는 중에도 열려 있다고 나온다. */
async function expectStaysOpen(page: Page) {
  await page.waitForTimeout(300)
  await expect(page.getByRole('dialog')).toBeVisible()
}

test('밖을 누르면 닫히고, 한쪽 끝만 밖인 끌기로는 닫히지 않는다', async ({ page }) => {
  await openStory(page, 'dialog--confirm', 'light')
  const text = (await page.getByText('되돌릴 수 없어요').boundingBox())!
  const inside = [text.x + 30, text.y + 8] as const
  await drag(page, inside, OUTSIDE)
  await expectStaysOpen(page)
  expect(await page.evaluate(() => getSelection()!.toString())).not.toBe('')
  await drag(page, OUTSIDE, inside)
  await expectStaysOpen(page)

  await page.mouse.click(...OUTSIDE)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '휴가 지우기' })).toBeFocused()
})

test('dismissible이 false면 밖을 눌러도 닫히지 않고, 초점도 안에 남는다', async ({ page }) => {
  await openStory(page, 'dialog--form', 'light')
  await expect(page.getByRole('textbox')).toBeFocused()
  await page.mouse.click(...OUTSIDE)
  await expectStaysOpen(page)
  await expect(page.getByRole('textbox')).toBeFocused()
  await page.getByRole('button', { name: '닫기' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('안에서 마우스로 띄운 툴팁이 있으면 Esc는 그것부터 닫는다', async ({ page }) => {
  await openStory(page, 'dialog--confirm', 'light')
  const tooltip = page.locator('.rounded-tooltip')
  await page.getByRole('button', { name: '닫기' }).hover()
  await expect(tooltip).toHaveText('닫기')
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
  await expectStaysOpen(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('닫는 버튼을 두 번 눌러도 일은 한 번만 일어난다', async ({ page }) => {
  await openStory(page, 'dialog--confirm', 'light')
  const remove = page.getByRole('button', { name: '지우기', exact: true })
  await remove.evaluate(button => button.addEventListener('click', () => (document.title += '!')))
  await page.evaluate(() => (document.title = ''))
  await remove.dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.title()).toBe('!')
})

test('메뉴의 항목으로 연 대화상자를 닫으면 초점이 메뉴를 연 버튼으로 돌아간다', async ({ page }) => {
  await openStory(page, 'dialog--from-menu', 'light')
  const more = page.getByRole('button', { name: '더 보기' })
  // play가 버튼에 남긴 초점을 뺀다. Safari는 마우스로 누른 버튼에 초점을 주지 않는다.
  await page.mouse.click(700, 500)
  await expect(more).not.toBeFocused()
  await more.click()
  await page.getByRole('menuitem', { name: '지우기' }).click()
  await expect(page.getByRole('dialog')).toBeFocused()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await page.getByRole('button', { name: '취소' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(more).toBeFocused()
})

test('열려 있는 동안 뒤의 화면은 스크롤되지 않고 옆으로 밀리지도 않는다', async ({ page }) => {
  await openStory(page, 'dialog--press-outside', 'light')
  await page.addStyleTag({ content: '::-webkit-scrollbar { width: 15px } body::after { content: ""; display: block; height: 3000px }' })
  const trigger = page.getByRole('button', { name: '휴가 지우기', includeHidden: true })
  const width = () => page.evaluate(() => document.body.clientWidth)
  expect(await width()).toBe(785)
  await page.mouse.move(400, 300)
  await page.mouse.wheel(0, 10)
  await expect.poll(() => trigger.boundingBox()).toMatchObject({ x: 16, y: 6 })

  await trigger.click()
  await expect(page.getByRole('dialog')).toBeFocused()
  for (const [x, y] of [[400, 300], OUTSIDE] as const) {
    await page.mouse.move(x, y)
    await page.mouse.wheel(0, 200)
  }
  await page.waitForTimeout(300)
  expect(await trigger.boundingBox()).toMatchObject({ x: 16, y: 6 })
  expect(await width()).toBe(785)

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.mouse.wheel(0, 200)
  await expect.poll(async () => (await trigger.boundingBox())!.y).toBeLessThan(-100)
})

for (const story of ['dialog--tall', 'popover--tall']) {
  test(`End를 누르면 긴 글의 끝까지 내려간다 (${story})`, async ({ page }) => {
    await openStory(page, story, 'light')
    const last = page.getByText(/^60\. /)
    await expect(last).not.toBeInViewport()
    await page.keyboard.press('End')
    await expect(last).toBeInViewport({ ratio: 1 })
    for (const name of story === 'dialog--tall' ? ['읽었어요', '닫기'] : []) {
      await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    }
  })
}

for (const [size, width, height, fontSize] of [['좁은 창', 320, 480, 16], ['좁은 창에 두 배 글자', 320, 480, 32], ['400%로 확대한 창', 320, 200, 16]] as const) {
  test(`${size}에서도 여백이 남고, 제목이 길어도 버튼과 본문까지 닿는다`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openStory(page, 'dialog--long-title', 'light')
    await page.evaluate(size => (document.documentElement.style.fontSize = `${size}px`), fontSize)
    const dialog = page.getByRole('dialog')
    const { x, y, ...box } = (await dialog.boundingBox())!
    expect([x, box.width]).toEqual([16, 288])
    expect(y).toBeGreaterThanOrEqual(16)
    expect(y + box.height).toBeLessThanOrEqual(height - 16)
    // 옆으로는 넘치지 않고, 아래로 넘친 것은 스크롤하면 보인다.
    expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0)
    await dialog.evaluate(element => element.scrollTo(0, element.scrollHeight))
    await expect(page.getByRole('button', { name: '지우기', exact: true })).toBeInViewport({ ratio: 1 })
    // 긴 제목에 밀려 본문이 틈으로만 보이면 안 된다.
    await expect(page.getByText('12월 28일부터')).toBeInViewport({ ratio: 0.5 })
  })
}

test('입력란이 footer 자리까지만 밀려나 있어도 초점은 본문에 있다', async ({ page }) => {
  await openStory(page, 'dialog--tall-with-control-at-end', 'light')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.addStyleTag({ content: '[role=dialog] p:nth-child(n + 15) { display: none }' })
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: '휴가 규칙' })).toBeFocused()
  const [checkbox, footer, dialog] = await Promise.all([page.getByRole('checkbox'), page.getByRole('button', { name: '읽었어요' }), page.getByRole('dialog')].map(locator => locator.boundingBox()))
  expect(checkbox!.y + checkbox!.height).toBeGreaterThan(footer!.y)
  expect(checkbox!.y + checkbox!.height).toBeLessThan(dialog!.y + dialog!.height)
})

test('제목만으로 창이 차면 초점은 대화상자에 있고, 입력란까지 내려가 버리지 않는다', async ({ page }) => {
  await openStory(page, 'dialog--form', 'light')
  await page.keyboard.press('Escape')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 200 })
  await page.evaluate(() => (document.documentElement.style.fontSize = '32px'))
  await page.keyboard.press('Enter')
  await expect(dialog).toBeFocused()
  expect(await dialog.evaluate(element => element.scrollTop)).toBe(0)
})

test.describe('손가락으로 열 때', () => {
  test.use({ hasTouch: true })

  test('화면 자판이 올라오지 않게 초점은 입력란이 아니라 대화상자에 있다', async ({ page }) => {
    await openStory(page, 'dialog--form', 'light')
    await page.keyboard.press('Escape')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toHaveCount(0)
    await page.getByRole('button', { name: '휴가 내기' }).tap()
    await expect(dialog).toBeFocused()
  })
})

test('팝오버는 뒤의 화면을 막지 않는다. 다른 버튼을 한 번 누르면 닫히면서 그 버튼도 눌린다', async ({ page }) => {
  await openStory(page, 'popover--sides', 'light')
  await expect(page.getByRole('dialog', { name: '오른쪽에 뜬다' })).toBeVisible()
  await page.getByRole('button', { name: '위' }).click()
  await expect(page.getByRole('dialog', { name: '위에 뜬다' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await page.mouse.click(...OUTSIDE)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '위' })).toBeFocused()
})
