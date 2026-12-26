import { expect, test } from '@playwright/test'
import { openStory } from './open-story'

test('잘려 보이는 탭을 두 번 누르면 그 탭만 골라지고 통째로 보인다', async ({ page }) => {
  await openStory(page, 'tabs--many-tabs', 'light')
  const list = page.getByRole('tablist')
  /** 목록의 끝에 걸친 탭과, 그 탭에서 보이는 자리 */
  const cut = await list.evaluate(element => {
    const frame = element.getBoundingClientRect()
    const tabs = Array.from(element.children, tab => ({ name: tab.textContent, rect: tab.getBoundingClientRect() }))
    const { name, rect } = tabs.find(({ rect }) => rect.left < frame.right - 8 && rect.right > frame.right)!
    return { name, x: (rect.left + frame.right) / 2, y: rect.top + rect.height / 2 }
  })
  await page.mouse.dblclick(cut.x, cut.y)
  const chosen = page.getByRole('tab', { selected: true })
  await expect(chosen).toHaveText(cut.name)
  await expect(page.getByRole('tabpanel')).toHaveAccessibleName(cut.name)
  const [frame, box] = [await list.boundingBox(), await chosen.boundingBox()]
  expect(box!.x + box!.width).toBeLessThanOrEqual(frame!.x + frame!.width)
  await expect(chosen).toHaveCSS('outline-style', 'none')
})
