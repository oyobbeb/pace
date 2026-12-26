import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { motionEnded } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { Checkbox } from '../checkbox/Checkbox'
import { Field } from '../field/Field'
import { IconButton } from '../icon-button/IconButton'
import { Select } from '../select/Select'
import { TextField } from '../text-field/TextField'
import { Popover, type PopoverProps } from './Popover'

const meta = {
  component: Popover,
  parameters: {
    pace: {
      summary: '버튼을 누르면 그 옆에 작은 판을 띄운다. 뒤의 화면은 계속 쓸 수 있고, 밖을 누르면 닫힌다. 토스트를 누르거나 초점이 토스트로 가는 것은 밖으로 치지 않는다.',
      useWhen: '거르기나 이름 바꾸기처럼 입력란 한둘이면 되는 일, 또는 버튼에 딸린 설명을 보여 줄 때. 버튼만 보아도 무엇인지 알면 titleHidden으로 제목을 감춘다. 화면 낭독기는 감춘 제목도 읽는다. 너비는 내용에 맞고 320px를 넘지 않는다.',
      avoidWhen: '할 일을 고르는 목록은 Menu로 만든다. 답하기 전에는 다른 일을 하면 안 되거나 적던 것을 잃을 수 있으면 Dialog를 쓴다. 이름 하나만 보여 줄 때는 Tooltip을 쓴다.',
      keyboard: [
        ['Enter, Space', '열고 안의 첫 입력란이나 버튼으로 간다. 글뿐이면 판 자신에 초점이 있다'],
        ['Tab', '안에서 다음으로 간다. 끝에서 누르면 닫히고, 여는 버튼의 다음으로 간다'],
        ['Shift+Tab', '안에서 앞으로 간다. 처음에서 누르면 여는 버튼으로 간다'],
        ['Esc', '닫는다. 초점은 버튼으로 돌아간다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: {
    trigger: <Button>거르기</Button>,
    title: '거르기',
    children: (
      <div className="grid gap-3">
        <Checkbox label="내가 낸 것만" />
        <Checkbox label="지난 휴가도 보기" />
      </div>
    ),
    onOpenChange: fn(),
  },
} satisfies Meta<typeof Popover>
export default meta
type Story = StoryObj<typeof meta>

type Canvas = ReturnType<typeof within>

const popover = (name = '거르기') => screen.getByRole('dialog', { name })
const checkbox = (name: string) => screen.getByRole('checkbox', { name })
const focused = (element: () => Element) => waitFor(() => expect(element()).toHaveFocus())

async function open(canvas: Canvas, name: string, first: () => Element) {
  canvas.getByRole('button', { name }).focus()
  await userEvent.keyboard('{Enter}')
  await focused(first)
  await motionEnded()
}

async function expectClosed(canvas: Canvas, name: string) {
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  await focused(() => canvas.getByRole('button', { name }))
}

export const Keyboard: Story = {
  play: async ({ canvas, args }) => {
    await open(canvas, '거르기', () => checkbox('내가 낸 것만'))
    await userEvent.keyboard(' ')
    await expect(checkbox('내가 낸 것만')).toBeChecked()
    await userEvent.tab()
    await focused(() => checkbox('지난 휴가도 보기'))
    await userEvent.keyboard('{Escape}')
    await expectClosed(canvas, '거르기')
    await expect(args.onOpenChange).toHaveBeenCalledTimes(2)
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false)

    await open(canvas, '거르기', () => checkbox('내가 낸 것만'))
    const trigger = canvas.getByRole('button', { name: '거르기' }).getBoundingClientRect()
    await expect(popover().getBoundingClientRect().top).toBe(trigger.bottom + 4)
  },
}

/** 글뿐이면 초점은 판 자신에 있다. 길면 판 안에서 화살표와 End로 읽는다. */
export const TextOnly: Story = {
  args: {
    trigger: <IconButton icon="circle-alert" label="휴가 규칙" />,
    title: '휴가 규칙',
    titleHidden: true,
    children: <p>휴가는 쓰기 사흘 전까지 내고, 대신할 사람에게 먼저 알린다. 급하면 먼저 쉬고 나중에 내도 된다.</p>,
  },
  play: async ({ canvas }) => {
    await open(canvas, '휴가 규칙', () => popover('휴가 규칙'))
    await expect(screen.getByRole('heading', { name: '휴가 규칙' }).getBoundingClientRect().width).toBe(1)
    await expect(popover('휴가 규칙').getBoundingClientRect().width).toBe(344)
  },
}

/** 자리가 모자라면 판 안에서 움직이고 창 밖으로 나가지 않는다. */
export const Tall: Story = {
  args: {
    ...TextOnly.args,
    titleHidden: false,
    children: <div className="grid gap-3">{Array.from({ length: 60 }, (_, i) => <p key={i}>{i + 1}. 휴가는 쓰기 사흘 전까지 낸다.</p>)}</div>,
  },
  play: async ({ canvas }) => {
    await open(canvas, '휴가 규칙', () => popover('휴가 규칙'))
    const { top, bottom } = popover('휴가 규칙').getBoundingClientRect()
    await expect(top).toBeGreaterThanOrEqual(0)
    await expect(bottom).toBeLessThanOrEqual(innerHeight)
    await expect(popover('휴가 규칙').scrollTop).toBe(0)
  },
}

const SIDES = { top: '위', left: '왼쪽', right: '오른쪽', bottom: '아래' } as const
type Side = keyof typeof SIDES

/** 버튼의 끝에 맞춘다. 끝은 align으로 고른다. */
export const Sides: Story = {
  render: () => (
    <div className="grid justify-items-center gap-16 px-40 py-24">
      {(Object.keys(SIDES) as Side[]).map(side => (
        <Popover key={side} side={side} align="end" title={`${SIDES[side]}에 뜬다`} trigger={<Button>{SIDES[side]}</Button>}>긴 설명은 여기에 적는다</Popover>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const rects = {} as Record<Side, { button: DOMRect; panel: DOMRect }>
    for (const [side, name] of Object.entries(SIDES) as [Side, string][]) {
      await open(canvas, name, () => popover(`${name}에 뜬다`))
      rects[side] = { button: canvas.getByRole('button', { name }).getBoundingClientRect(), panel: popover(`${name}에 뜬다`).getBoundingClientRect() }
      await userEvent.keyboard('{Escape}')
      await expectClosed(canvas, name)
    }
    const { top, bottom, left, right } = rects
    await expect(top.panel.bottom).toBeCloseTo(top.button.top - 4, 0)
    await expect(bottom.panel.top).toBeCloseTo(bottom.button.bottom + 4, 0)
    await expect(left.panel.right).toBeCloseTo(left.button.left - 4, 0)
    await expect(right.panel.left).toBeCloseTo(right.button.right + 4, 0)
    await expect(bottom.panel.right).toBeCloseTo(bottom.button.right, 0)
    await expect(right.panel.bottom).toBeCloseTo(right.button.bottom, 0)
    await open(canvas, '오른쪽', () => popover('오른쪽에 뜬다'))
  },
}

const people = [
  { value: 'seoyeon', label: '김서연' },
  { value: 'jihun', label: '박지훈' },
]

function Rename(args: PopoverProps) {
  const [open, setOpen] = useState(false)
  const change = (next: boolean) => { args.onOpenChange?.(next); setOpen(next) }
  return (
    <Popover {...args} open={open} onOpenChange={change}>
      <div className="grid gap-3">
        <Field label="휴가 이름"><TextField onEnter={() => change(false)} /></Field>
        <Field label="대신할 사람"><Select items={people} placeholder="사람 고르기" /></Field>
      </div>
    </Popover>
  )
}

/** 앱이 닫을 때도 초점은 버튼으로 돌아간다. 안에서 연 목록은 Esc로 그것만 닫힌다. */
export const Controlled: Story = {
  args: { trigger: <Button>고치기</Button>, title: '휴가 고치기' },
  render: args => <Rename {...args} />,
  play: async ({ canvas, args }) => {
    const name = () => screen.getByRole('textbox', { name: '휴가 이름' })
    await open(canvas, '고치기', name)
    await userEvent.keyboard('여름휴가{Enter}')
    await expectClosed(canvas, '고치기')
    await expect(args.onOpenChange).toHaveBeenCalledTimes(2)

    await open(canvas, '고치기', name)
    await userEvent.tab()
    const select = () => screen.getByRole('combobox', { name: '대신할 사람' })
    await focused(select)
    await userEvent.keyboard('{Enter}')
    await focused(() => screen.getByRole('option', { name: '김서연' }))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    await focused(select)
    await expect(popover('휴가 고치기')).toBeVisible()
    await expect(args.onOpenChange).toHaveBeenCalledTimes(3)
  },
}
