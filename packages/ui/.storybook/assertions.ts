import { expect, waitFor } from 'storybook/test'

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

/**
 * 나타나거나 사라지는 움직임이 끝나기를 기다린다. 그 전에는 크기와 대비를 틀리게 잰다.
 * 끝이 없는 움직임(Spinner, Skeleton)은 기다리지 않는다.
 */
export async function motionEnded(): Promise<void> {
  // Base UI는 투명한 첫 모습을 한 프레임 그린 다음에야 움직임을 시작한다.
  await waitFor(() => expect(document.querySelector('[data-starting-style]')).toBeNull())
  const ending = document.getAnimations().filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity)
  // 도중에 사라진 것은 finished가 실패로 끝난다.
  await Promise.allSettled(ending.map(({ finished }) => finished))
}

const glass = ':is(.glass-thin, .glass-regular, .glass-pane)'

/** 겹친 유리는 글자 대비를 보증한 계산에 없는 면이다. */
export function expectNoNestedGlass(root: ParentNode = document): void {
  const nested = root.querySelector(`${glass} ${glass}`)
  if (nested) throw new Error(`겹친 유리: "${nested.parentElement?.closest(glass)?.className}" 안에 "${nested.className}"`)
}

/** 유리의 투명한 실선은 대비 증가와 강제 색에서 테두리가 된다. outline-none이나 outline-0을 달면 그 테두리가 사라진다. */
export function expectGlassEdges(): void {
  for (const element of document.querySelectorAll(glass)) {
    const { outlineStyle, outlineWidth } = getComputedStyle(element)
    if (outlineStyle !== 'solid' || outlineWidth === '0px') throw new Error(`테두리가 없는 유리: "${element.className}"`)
  }
}

/** 화면에 나온 글자를 포털까지 모두 본다. display: none인 것은 뺀다. Storybook이 자기 안내 화면을 그렇게 숨겨 둔다. */
export function expectReadableType(): void {
  for (const element of document.querySelectorAll('body, body *')) {
    const text = Array.from(element.childNodes, node => (node instanceof Text ? node.data : '')).join('').trim()
    if (!text || !element.checkVisibility()) continue
    const { fontSize, fontWeight } = getComputedStyle(element)
    if (/\p{Script=Hangul}/u.test(text) && parseFloat(fontSize) < 12) throw new Error(`12px보다 작은 한글: ${fontSize} "${text}"`)
    if (!['400', '500', '600'].includes(fontWeight)) throw new Error(`400, 500, 600이 아닌 굵기: ${fontWeight} "${text}"`)
  }
}
