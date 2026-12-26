import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, screen, userEvent, waitFor } from 'storybook/test'
import { motionEnded } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { Tooltip } from './Tooltip'

const meta = {
  component: Tooltip,
  parameters: {
    pace: {
      summary: '버튼에 마우스를 올리거나 키보드로 초점을 옮기면 그 옆에 짧은 글을 띄운다.',
      useWhen: '글자가 있는 버튼에 단축키를 알려 줄 때. 아이콘만 있는 버튼에는 IconButton을 쓴다. 이름을 알아서 띄운다.',
      avoidWhen: '꼭 알아야 하는 내용은 화면에 그대로 적는다. 툴팁은 터치 화면에 뜨지 않고, 화면 낭독기도 읽지 않는다. 링크나 버튼을 담을 때는 Popover를 쓴다.',
      keyboard: [
        ['Tab', '초점이 버튼에 오면 뜨고, 떠나면 사라진다'],
        ['Esc', '툴팁만 닫는다. 초점은 버튼에 남는다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { label: '저장', shortcut: '⌘S', children: <Button>저장</Button> },
} satisfies Meta<typeof Tooltip>
export default meta
type Story = StoryObj<typeof meta>

const shown = (text: string, options?: { timeout: number }) => waitFor(() => expect(screen.getByText(text)).toBeVisible(), options)
const gone = (text: string) => waitFor(() => expect(screen.queryByText(text)).not.toBeInTheDocument())

/** Base UI는 버튼을 그린 다음에야 mouseenter를 듣는다. play가 그보다 먼저 올리기도 해서, 뜰 때까지 다시 올린다. */
const hoverUntilShown = (button: Element, text: string) => waitFor(async () => {
  await userEvent.hover(button)
  await shown(text, { timeout: 1000 })
})

export const Pointer: Story = {
  play: async ({ canvas }) => {
    await hoverUntilShown(canvas.getByRole('button', { name: '저장' }), '⌘S')
    // 유리에 흐린 면이 하나 더 늘면 동시에 셋이라는 한도를 넘기기 쉽다.
    await expect(document.querySelector('[class*="glass-"]')).toBeNull()
  },
}

export const Keyboard: Story = {
  tags: ['no-screenshot'],
  play: async ({ canvas }) => {
    await userEvent.tab()
    await shown('⌘S')
    await userEvent.keyboard('{Escape}')
    await gone('⌘S')
    await expect(canvas.getByRole('button', { name: '저장' })).toHaveFocus()
  },
}

const SIDES = { top: '위', left: '왼쪽', right: '오른쪽', bottom: '아래' } as const

export const Sides: Story = {
  render: () => (
    <div className="grid justify-items-center gap-12 px-24 py-12">
      {(Object.keys(SIDES) as (keyof typeof SIDES)[]).map(side => (
        <Tooltip key={side} side={side} label={`${SIDES[side]}에 뜬다`}><Button>{SIDES[side]}</Button></Tooltip>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const rects: Record<string, { button: DOMRect; tooltip: DOMRect }> = {}
    for (const [side, name] of Object.entries(SIDES)) {
      const button = canvas.getByRole('button', { name })
      await hoverUntilShown(button, `${name}에 뜬다`)
      await motionEnded()
      rects[side] = { button: button.getBoundingClientRect(), tooltip: screen.getByText(`${name}에 뜬다`).getBoundingClientRect() }
    }
    const { top, bottom, left, right } = rects
    await expect(top!.tooltip.bottom).toBeLessThan(top!.button.top)
    await expect(bottom!.tooltip.top).toBeGreaterThan(bottom!.button.bottom)
    await expect(left!.tooltip.right).toBeLessThan(left!.button.left)
    await expect(right!.tooltip.left).toBeGreaterThan(right!.button.right)
  },
}

const LONG = `지난 분기에 만든 휴가 신청서를 모두 새 양식으로 옮긴다 https://pace.example/${'a'.repeat(60)}`

/** 긴 글은 줄을 바꾸고, 끊을 곳이 없는 글자도 툴팁 밖으로 나가지 않는다. */
export const LongLabel: Story = {
  args: { label: LONG },
  play: async () => {
    await userEvent.tab()
    await shown(LONG)
    await motionEnded()
    const popup = screen.getByText(LONG).parentElement!
    await expect(popup.scrollWidth).toBe(popup.clientWidth)
    await expect(popup.getBoundingClientRect().width).toBe(240)
  },
}
