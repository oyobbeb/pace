import { expect } from 'storybook/test'

/** 토큰의 색을 getComputedStyle이 돌려주는 꼴로 읽는다. */
export function tokenColor(variable: `--${string}`) {
  const probe = document.body.appendChild(document.createElement('span'))
  probe.style.color = `var(${variable})`
  const { color } = getComputedStyle(probe)
  probe.remove()
  return color
}

/** 유리 위에서 고른 행의 흐린 글자는 한 단계 진해야 읽힌다. 그 규칙은 행에 row 클래스가 있어야 먹는다. */
export async function expectRowInk(row: Element): Promise<void> {
  const faint = [...row.querySelectorAll('.text-tertiary')]
  await expect(faint, '행에 .text-tertiary가 있어야 색을 볼 수 있다').not.toHaveLength(0)
  for (const element of faint) {
    await expect(getComputedStyle(element).color, '고른 행의 .text-tertiary는 --text-secondary 색이어야 한다').toBe(tokenColor('--text-secondary'))
  }
}

const glass = ':is(.glass-thin, .glass-regular, .glass-pane)'

/** 겹친 유리는 글자 대비를 보증한 계산에 없는 면이다. */
export function expectNoNestedGlass(root: ParentNode = document): void {
  const nested = root.querySelector(`${glass} ${glass}`)
  if (nested) throw new Error(`겹친 유리: "${nested.parentElement?.closest(glass)?.className}" 안에 "${nested.className}"`)
}
