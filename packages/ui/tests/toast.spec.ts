import { type Page, expect, test } from '@playwright/test'
import { openStory } from './open-story'

const toast = (page: Page, message: string | RegExp) => page.getByRole('dialog', { name: message })
const DELETED = '휴가를 지웠어요'
const FAILED = /^저장하지 못했어요/

const windowFocus = (page: Page, type: 'focus' | 'blur') => page.evaluate(type => window.dispatchEvent(new Event(type)), type)

/** 시계를 멈춘 다음 스토리의 버튼으로 토스트를 새로 띄운다. play가 남긴 것은 먼저 닫는다. */
async function openWithClock(page: Page, story: string, opener: string) {
  await page.clock.install()
  await openStory(page, story, 'light')
  for (const close of await page.getByRole('button', { name: '닫기' }).all()) await close.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // 토스트의 시계를 세우는 것을 치운다. 마우스는 토스트 자리에 남아 있고, play는 창이 초점을 잃은 것처럼 해 두었다.
  await page.mouse.move(5, 5)
  await windowFocus(page, 'focus')
  await page.clock.pauseAt(Date.now() + 60_000)
  await page.getByRole('button', { name: opener }).click()
  await page.clock.runFor(200)
}

/** 시간은 다 됐고, 남은 것은 사라지는 움직임이다. 그것은 브라우저의 시계로 움직여, 멈춘 시계로는 끝나지 않는다. */
async function expectGone(page: Page, message: string) {
  await page.clock.resume()
  await expect(toast(page, message)).toHaveCount(0, { timeout: 2000 })
}

for (const [name, story, opener, message, seconds] of [
  ['5초', 'toast--neutral', '링크 복사', '링크를 복사했어요', 5],
  ['action이 있으면 10초', 'toast--undo', '휴가 지우기', DELETED, 10],
] as const) {
  test(`${name} 뒤에 사라진다`, async ({ page }) => {
    await openWithClock(page, story, opener)
    await page.clock.runFor(seconds * 1000 - 400)
    await expect(toast(page, message)).toBeVisible()
    await page.clock.runFor(400)
    await expectGone(page, message)
  })
}

test('danger는 스스로 사라지지 않는다', async ({ page }) => {
  await openWithClock(page, 'toast--danger', '저장')
  await page.clock.runFor(60 * 60 * 1000)
  await expect(toast(page, FAILED)).toBeVisible()
})

for (const [name, stop, resume] of [
  ['마우스가 토스트에 있는', page => toast(page, DELETED).hover(), page => page.mouse.move(5, 5)],
  ['초점이 토스트에 있는', page => page.keyboard.press('F6'), page => page.keyboard.press('F6')],
  ['창이 초점을 잃은', page => windowFocus(page, 'blur'), page => windowFocus(page, 'focus')],
] as [string, ...((page: Page) => Promise<unknown>)[]][]) {
  test(`${name} 동안 시계가 멈추고, 끝나면 남은 만큼만 돈다`, async ({ page }) => {
    await openWithClock(page, 'toast--undo', '휴가 지우기')
    await page.clock.runFor(6000)
    await stop!(page)
    await page.clock.runFor(60_000)
    await expect(toast(page, DELETED)).toBeVisible()
    await resume!(page)
    await page.clock.runFor(3000)
    await expect(toast(page, DELETED)).toBeVisible()
    await page.clock.runFor(1000)
    await expectGone(page, DELETED)
  })
}

test('밀려난 danger는 자리가 나면 스스로 돌아와 닫을 때까지 남는다', async ({ page }) => {
  await openWithClock(page, 'toast--third-hides-oldest', '저장')
  await page.getByRole('button', { name: '휴가 지우기' }).click()
  await page.getByRole('button', { name: '링크 복사' }).click()
  await page.clock.runFor(200)
  await expect(toast(page, FAILED)).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(2)
  await page.clock.runFor(5000)
  await expectGone(page, '링크를 복사했어요')
  await expect(toast(page, FAILED)).toBeVisible()
  await page.clock.fastForward(60 * 60 * 1000)
  await expectGone(page, DELETED)
  await expect(toast(page, FAILED)).toBeVisible()
})

test('마우스가 올라간 토스트는 새것이 와도 그 자리에 있다', async ({ page }) => {
  await openWithClock(page, 'toast--third-hides-oldest', '휴가 지우기')
  const undo = toast(page, DELETED).getByRole('button', { name: '실행 취소' })
  await undo.hover()
  const before = await undo.boundingBox()
  // 마우스를 옮기지 않고 누른다.
  for (const name of ['저장', '링크 복사']) await page.getByRole('button', { name }).dispatchEvent('click')
  await page.clock.runFor(200)
  await expect(toast(page, '링크를 복사했어요')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(2)
  expect(await undo.boundingBox()).toEqual(before)
})

for (const [how, act] of [
  ['마우스로', page => page.getByRole('button', { name: '실행 취소' }).click()],
  ['두 번 눌러', page => page.getByRole('button', { name: '실행 취소' }).dblclick({ delay: 5 })],
  ['Tab으로 가서', async page => { for (const key of ['Tab', 'Tab', 'Enter']) await page.keyboard.press(key) }],
  ['Tab으로 가서 Esc로', async page => { for (const key of ['Tab', 'Escape']) await page.keyboard.press(key) }],
] as [string, (page: Page) => Promise<unknown>][]) {
  test(`${how} 닫으면 초점이 있던 자리로 돌아간다`, async ({ page }) => {
    await openStory(page, 'toast--undo', 'light')
    const opener = page.getByRole('button', { name: '휴가 지우기' })
    await opener.focus()
    await act(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(opener).toBeFocused()
  })
}

test('글을 긁어도 밀려서 닫히지 않는다', async ({ page }) => {
  await openStory(page, 'toast--danger', 'light')
  const { x, y } = (await toast(page, FAILED).getByText(FAILED).boundingBox())!
  for (const [right, down] of [[120, 0], [0, 120]] as const) {
    await page.mouse.move(x + 5, y + 15)
    await page.mouse.down()
    await page.mouse.move(x + 5 + right, y + 15 + down, { steps: 5 })
    await page.mouse.up()
  }
  // 닫히는 움직임이 끝날 만큼 기다린 다음 본다.
  await page.waitForTimeout(300)
  await expect(toast(page, FAILED)).toBeVisible()
})

test.describe('대화상자가 열려 있을 때', () => {
  const MEMO = '메모를 지웠어요'
  const dialog = (page: Page) => page.getByRole('dialog', { name: '휴가 고치기' })
  /** 닫히는 움직임이 끝날 만큼 기다린 다음 본다. */
  const expectDialogStays = async (page: Page) => {
    await page.waitForTimeout(300)
    await expect(dialog(page)).toBeVisible()
  }

  test('토스트의 버튼이 마우스로 눌리고, 대화상자는 닫히지 않는다', async ({ page }) => {
    await openStory(page, 'toast--over-dialog', 'light')
    await toast(page, MEMO).getByText(MEMO).click()
    await expectDialogStays(page)
    // 스토리가 어두운 층 위에 띄운 토스트다. 가려져 있으면 click이 실패한다.
    await toast(page, MEMO).getByRole('button', { name: '실행 취소' }).click()
    await expect(toast(page, MEMO)).toHaveCount(0)
    await toast(page, FAILED).getByRole('button', { name: '닫기' }).click()
    await expect(toast(page, FAILED)).toHaveCount(0)
    await expectDialogStays(page)
    expect(await dialog(page).evaluate(element => element.contains(document.activeElement))).toBe(true)
  })

  test('Esc는 초점이 있는 토스트만 닫는다', async ({ page }) => {
    await openStory(page, 'toast--over-dialog', 'light')
    await page.keyboard.press('F6')
    await expect(page.getByRole('region', { name: '알림' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expectDialogStays(page)
    await page.keyboard.press('Tab')
    await expect(toast(page, FAILED)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(toast(page, FAILED)).toHaveCount(0)
    await expect(toast(page, MEMO)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(toast(page, MEMO)).toHaveCount(0)
    await expectDialogStays(page)
    await expect(dialog(page).getByRole('button', { name: '저장' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  // getByRole은 aria-hidden과 inert를 따르지만 브라우저가 만든 트리는 아니다. Chromium에서는 그 트리를 바로 읽는다.
  test('토스트는 접근성 트리에 남고, 버튼은 live 영역에 들지 않는다', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', '접근성 트리를 읽는 Accessibility.getFullAXTree는 Chromium에만 있다')
    await openStory(page, 'toast--over-dialog', 'light')
    const devtools = await page.context().newCDPSession(page)
    const { nodes } = await devtools.send('Accessibility.getFullAXTree')
    type Node = (typeof nodes)[number]
    const parents = new Map(nodes.flatMap(node => node.childIds?.map(id => [id, node] as const) ?? []))
    const ancestors = (node: Node): Node[] => { const parent = parents.get(node.nodeId); return parent ? [parent, ...ancestors(parent)] : [] }
    const buttons = nodes.filter(({ ignored, role }) => !ignored && role?.value === 'button')
    const inToasts = buttons.filter(button => ancestors(button).some(({ role, name }) => role?.value === 'region' && name?.value === '알림'))
    expect(inToasts.map(({ name }) => name?.value).sort()).toEqual(['닫기', '닫기', '실행 취소'])
    // 뒤의 화면에 있는 여는 버튼은 대화상자가 감췄다.
    expect(buttons.map(({ name }) => name?.value)).not.toContain('휴가 고치기')
    const isLive = ({ properties }: Node) => properties?.some(({ name, value }) => name === 'live' && value.value !== 'off')
    expect(nodes.filter(isLive)).toHaveLength(2)
    expect(buttons.filter(button => ancestors(button).some(isLive))).toEqual([])
  })
})

for (const story of ['toast--over-popover', 'toast--over-popover-in-dialog']) {
  test(`${story}: 토스트를 마우스로 눌러도 팝오버는 닫히지 않고, 초점은 적던 자리로 돌아온다`, async ({ page }) => {
    await openStory(page, story, 'light')
    const popover = page.getByRole('dialog', { name: '거르기', exact: true })
    const input = popover.getByRole('textbox')
    await input.fill('박지훈')
    const cleared = toast(page, '거르기를 지웠어요')
    await cleared.getByText('거르기를 지웠어요').click()
    await expect(cleared).toBeFocused()
    // 닫히는 움직임이 끝날 만큼 기다린 다음 본다.
    await page.waitForTimeout(300)
    await expect(popover).toBeVisible()
    await cleared.getByRole('button', { name: '실행 취소' }).click()
    await expect(cleared).toHaveCount(0)
    await expect(input).toBeFocused()
    await expect(input).toHaveValue('박지훈')
    // 토스트에 다녀온 다음에도 밖을 누르면 닫힌다.
    await page.mouse.click(5, 5)
    await expect(popover).toHaveCount(0)
  })
}

test('닫기 버튼의 툴팁은 위에 있는 토스트에 가리지 않는다', async ({ page }) => {
  // 여기서는 위의 토스트가 더 넓어 툴팁 자리를 덮는다.
  await openStory(page, 'toast--over-dialog', 'light')
  await toast(page, '메모를 지웠어요').getByRole('button', { name: '닫기' }).hover()
  const tooltip = page.locator('.rounded-tooltip')
  await expect(tooltip).toHaveText('닫기')
  await expect.poll(() => tooltip.evaluate(element => {
    const { left, top, width, height } = element.getBoundingClientRect()
    return element.contains(document.elementFromPoint(left + width / 2, top + height / 2))
  })).toBe(true)
})

for (const [size, fontSize] of [['좁은 창', 16], ['좁은 창에 두 배 글자', 32]] as const) {
  test(`${size}에서도 여백이 남고, 버튼은 줄지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 480 })
    for (const story of ['toast--long-message', 'toast--undo']) {
      await openStory(page, story, 'light')
      await page.evaluate(size => (document.documentElement.style.fontSize = `${size}px`), fontSize)
      const frame = (await page.getByRole('dialog').boundingBox())!
      expect(frame.x).toBeGreaterThanOrEqual(16)
      expect(frame.x + frame.width).toBeLessThanOrEqual(304)
      expect(frame.y + frame.height).toBe(464)
      for (const name of ['실행 취소', '닫기']) {
        const button = page.getByRole('button', { name })
        const box = (await button.boundingBox())!
        expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width - 6)
        expect(await button.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0)
        // 글자가 한 줄이다. 테두리가 1px씩 더해진다.
        expect(box.height).toBe(name === '닫기' ? 32 : Math.max(32, fontSize * 1.25 + 2))
      }
    }
    // 자리가 모자라면 버튼이 내려가고, 짧은 글은 한 줄로 남는다.
    expect((await toast(page, DELETED).getByText(DELETED).boundingBox())!.height).toBe(fontSize * 1.25 + 12)
  })
}

test('토스트 옆의 빈자리는 뒤의 화면을 막지 않는다', async ({ page }) => {
  await openStory(page, 'toast--third-hides-oldest', 'light')
  const [narrow, wide] = [(await toast(page, DELETED).boundingBox())!, (await toast(page, FAILED).boundingBox())!]
  expect(narrow.x).toBeGreaterThan(wide.x + 10)
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)!.closest('[role=region]'), [wide.x + 5, narrow.y + 20])
  expect(hit).toBeNull()
})
