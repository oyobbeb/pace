import { expect, test } from '@playwright/test'
import { openStory } from './open-story'

test('Select의 초점 링은 마우스로 고르면 없고 키보드를 쓰면 있다', async ({ page }) => {
  await openStory(page, 'select--in-form', 'light')
  const box = page.getByRole('combobox', { name: '담당자' })
  // play가 남긴 키보드 초점을 뺀다.
  await page.mouse.click(700, 500)
  await box.click()
  await page.getByRole('option', { name: '김서연' }).click()
  await expect(box).toHaveText('김서연')
  await expect(box).toBeFocused()
  await expect(box).toHaveCSS('outline-style', 'none')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option', { name: '김서연' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(box).toBeFocused()
  await expect(box).toHaveCSS('outline-style', 'solid')
})
