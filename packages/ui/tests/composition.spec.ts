import { expect, test } from '@playwright/test'
import { openStory } from './open-story'

test.skip(({ browserName }) => browserName === 'webkit', '조합을 일으키는 Input.imeSetComposition은 Chromium에만 있다')

test('한글을 조합하는 중의 Enter는 항목을 더하지 않는다', async ({ page }) => {
  await openStory(page, 'textfield--hangul', 'light')
  const input = page.getByRole('textbox', { name: '할 일' })
  const items = page.getByRole('listitem')
  await expect(items).toHaveText(['회의록 정리'])
  await input.focus()

  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Input.imeSetComposition', { text: '휴가', selectionStart: 2, selectionEnd: 2 })
  await page.keyboard.press('Enter')
  await expect(input).toHaveValue('휴가')
  await expect(items).toHaveText(['회의록 정리'])

  await devtools.send('Input.insertText', { text: '휴가' })
  await page.keyboard.press('Enter')
  await expect(items).toHaveText(['회의록 정리', '휴가'])
})

test('한글을 조합하는 중의 Esc는 대화상자를 닫지 않는다', async ({ page }) => {
  await openStory(page, 'dialog--form', 'light')
  const input = page.getByRole('textbox', { name: '휴가 이름' })
  await input.focus()

  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Input.imeSetComposition', { text: '휴가', selectionStart: 2, selectionEnd: 2 })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  await expect(input).toHaveValue('휴가')
  await expect(input).toBeFocused()

  await devtools.send('Input.insertText', { text: '휴가' })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
