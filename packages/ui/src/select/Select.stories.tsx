import type { Meta, StoryObj } from '@storybook/react-vite'
import { type FormEvent, useState } from 'react'
import { expect, fireEvent, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { expectRowInk, motionEnded, tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { Field } from '../field/Field'
import { TextField } from '../text-field/TextField'
import { Select, type SelectProps } from './Select'

const people = [
  { value: 'seoyeon', label: '김서연' },
  { value: 'jihun', label: '박지훈' },
  { value: 'doyun', label: '이도윤' },
  { value: 'haeun', label: '최하은' },
]

const meta = {
  component: Select,
  parameters: {
    pace: {
      summary: '정해진 것 가운데 하나를 고른다. 누르면 상자 아래에 목록이 뜨고, 고르면 닫히며 상자에 고른 것이 남는다. 너비는 감싼 요소를 채운다. 폼을 되돌리면 처음 값으로 돌아간다. 앱이 value를 주면 앱의 값 그대로다.',
      useWhen: '담당자나 상태처럼 고를 것이 정해져 있을 때. Field로 감싸 이름을 붙인다. Field 없이 쓰면 aria-label이나 aria-labelledby를 준다. 고른 것이 없으면 value에 빈 글자를 준다. value가 items에 없으면 아이디를 드러내지 않고 placeholder를 보여 준다. 값은 바꾸지 않아 폼도 그 값을 그대로 보낸다.',
      avoidWhen: '누르는 즉시 일이 일어나는 목록은 Menu로 만든다. 예와 아니요는 Checkbox나 Switch로 받는다.',
      keyboard: [
        ['Tab', '상자로 초점을 옮긴다'],
        ['Enter, Space, ↑, ↓', '목록을 열고 고른 항목으로 간다. 고른 것이 없으면 첫 항목으로, ↑이면 마지막 항목으로 간다'],
        ['↑, ↓', '앞뒤 항목으로 옮긴다. 끝에서는 멈춘다'],
        ['Home, End', '첫 항목, 마지막 항목으로 간다'],
        ['글자', '그 글자로 시작하는 항목으로 간다. 목록이 닫혀 있으면 열지 않고 바로 고른다'],
        ['Enter, Space', '항목을 고르고 닫는다. 꺼진 항목에서는 아무 일도 없다'],
        ['Esc', '고르지 않고 닫는다. 초점은 상자로 돌아간다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { items: people, 'aria-label': '담당자', placeholder: '담당자 고르기', onValueChange: fn() },
  decorators: [Story => <div className="w-60"><Story /></div>],
} satisfies Meta<typeof Select>
export default meta
type Story = StoryObj<typeof meta>

type Canvas = ReturnType<typeof within>

const box = (canvas: Canvas, name = '담당자') => canvas.getByRole('combobox', { name })
const option = (name: string) => screen.getByRole('option', { name })
const focused = (element: () => Element) => waitFor(() => expect(element()).toHaveFocus())

async function open(canvas: Canvas, key: string, first: string, name?: string) {
  box(canvas, name).focus()
  await userEvent.keyboard(key)
  await focused(() => option(first))
  await motionEnded()
}

async function expectClosed(canvas: Canvas) {
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
  await focused(() => box(canvas))
}

/** 마우스로 골랐을 때 링이 없는지는 tests/select.spec.ts가 본다. userEvent의 클릭은 브라우저가 마우스로 치지 않는다. */
async function expectRing(element: Element) {
  const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(element)
  await expect([outlineStyle, outlineWidth, outlineOffset, outlineColor]).toEqual(['solid', '2px', '2px', tokenColor('--focus-ring')])
}

export const Keyboard: Story = {
  args: { defaultValue: 'doyun' },
  play: async ({ canvas, args }) => {
    for (const key of ['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}']) {
      await open(canvas, key, '이도윤')
      await userEvent.keyboard('{Escape}')
      await expectClosed(canvas)
    }
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await expectRing(box(canvas))

    await open(canvas, '{Enter}', '이도윤')
    await userEvent.keyboard('{Home}')
    await focused(() => option('김서연'))
    await userEvent.keyboard('{End}')
    await focused(() => option('최하은'))
    await userEvent.keyboard('{ArrowDown}')
    await focused(() => option('최하은'))
    await userEvent.keyboard('{ArrowUp}{ArrowUp}')
    await focused(() => option('박지훈'))
    await userEvent.keyboard('{Enter}')
    await expect(args.onValueChange).toHaveBeenCalledExactlyOnceWith('jihun')
    await expectClosed(canvas)
    await expect(box(canvas)).toHaveTextContent('박지훈')

    await open(canvas, '{Enter}', '박지훈')
    await expect(option('박지훈')).toHaveAttribute('aria-selected', 'true')
    await expect(option('박지훈').querySelector('.lucide-check')).toBeVisible()
    await expectRowInk(option('박지훈'))
    await expect(document.querySelectorAll('.glass-regular')).toHaveLength(1)
  },
}

/** 그림은 찍지 않는다. userEvent의 클릭 뒤에는 진짜 마우스와 달리 상자에 초점 링이 남는다. */
export const Pointer: Story = {
  tags: ['no-screenshot'],
  play: async ({ canvas, args }) => {
    await userEvent.click(box(canvas))
    await focused(() => screen.getByRole('listbox'))
    await motionEnded()
    await expect(screen.getByRole('listbox').getBoundingClientRect().width).toBe(box(canvas).getBoundingClientRect().width)
    // WebKit에서 Base UI는 움직인 거리가 0인 이벤트를 무시한다. userEvent.hover가 만드는 이벤트가 그렇다.
    await fireEvent.mouseMove(option('박지훈'), { movementY: 1 })
    await waitFor(() => expect(option('박지훈')).toHaveAttribute('data-highlighted'))
    await userEvent.click(option('박지훈'))
    await expect(args.onValueChange).toHaveBeenCalledExactlyOnceWith('jihun')
    await expectClosed(canvas)
  },
}

/** 한글 자판은 낱자를 키마다 따로 보낸다. 목록이 닫혀 있으면 열지 않고 바로 고른다. */
export const Typing: Story = {
  play: async ({ canvas, args }) => {
    await open(canvas, '{ArrowUp}', '최하은')
    await userEvent.keyboard('ㅂㅏㄱ')
    await focused(() => option('박지훈'))
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')
    await expectClosed(canvas)
    await expect(box(canvas)).toHaveTextContent('담당자 고르기')

    await userEvent.keyboard('ㅇㅣ')
    await waitFor(() => expect(box(canvas)).toHaveTextContent('이도윤'))
    await expect(args.onValueChange).toHaveBeenCalledExactlyOnceWith('doyun')
    await expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  },
}

const statuses = [
  { value: 'todo', label: '할 일', icon: 'minus' },
  { value: 'review', label: '검토 중', icon: 'pencil' },
  { value: 'blocked', label: '막힘', icon: 'circle-alert', disabled: true },
  { value: 'done', label: '끝남', icon: 'circle-check' },
] as const

/** 아이콘은 목록과 상자에 똑같이 붙는다. 꺼진 항목에도 멈춰서 읽어 주지만 고르지는 못한다. */
export const IconsAndDisabledOption: Story = {
  args: { items: statuses, defaultValue: 'review', 'aria-label': '상태' },
  play: async ({ canvas, args }) => {
    await expect(box(canvas, '상태').querySelector('.lucide-pencil')).toBeVisible()
    await open(canvas, '{Enter}', '검토 중', '상태')
    await userEvent.keyboard('{ArrowDown}')
    await focused(() => option('막힘'))
    await expect(option('막힘')).toHaveAttribute('aria-disabled', 'true')
    await expect(getComputedStyle(option('막힘')).color).toBe(tokenColor('--text-disabled'))
    await userEvent.keyboard('{Enter}')
    await userEvent.click(option('막힘'))
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await expect(screen.getByRole('listbox')).toBeVisible()
  },
}

const heightOf = (element: Element) => element.getBoundingClientRect().height

/** 같은 크기의 TextField와 나란히 두면 높이와 글자가 맞는다. */
export const Sizes: Story = {
  decorators: [Story => <div className="w-80"><Story /></div>],
  render: args => (
    <div className="grid gap-3">
      {(['sm', 'md', 'lg'] as const).map(size => (
        <div key={size} className="flex gap-2">
          <TextField size={size} aria-label="제목" placeholder="제목 적기" />
          <Select {...args} size={size} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('combobox').map(heightOf)).toEqual([28, 36, 40])
    await expect(canvas.getAllByRole('textbox').map(heightOf)).toEqual([28, 36, 40])
    for (const control of [...canvas.getAllByRole('combobox'), ...canvas.getAllByRole('textbox')]) {
      await expect(control.getBoundingClientRect().width).toBe(156)
    }
  },
}

/** 브라우저 글자 크기를 두 배로 키운 사람에게도 글자가 잘리지 않는다. */
export const LargeText: Story = {
  ...Sizes,
  tags: ['no-screenshot'],
  play: async ({ canvas }) => {
    document.documentElement.style.fontSize = '32px'
    try {
      for (const control of canvas.getAllByRole('combobox')) {
        await expect(getComputedStyle(control).lineHeight).toBe('40px')
        await expect(control.clientHeight).toBeGreaterThanOrEqual(40)
      }
    } finally {
      document.documentElement.style.fontSize = ''
    }
  },
}

/** 안내 글은 TextField의 placeholder와 같은 색이고, 고른 것은 본문 색이다. */
export const Ink: Story = {
  render: args => (
    <div className="grid gap-3">
      <TextField aria-label="제목" placeholder="제목 적기" />
      <Select {...args} />
      <Select {...args} aria-label="고른 담당자" defaultValue="jihun" />
      <Select {...args} aria-label="비활성" disabled />
      <Select {...args} aria-label="고른 비활성" defaultValue="jihun" disabled />
    </div>
  ),
  play: async ({ canvas, args }) => {
    const ink = (element: Element, pseudo?: string) => {
      const { color, fontSize, fontWeight } = getComputedStyle(element, pseudo)
      return [color, fontSize, fontWeight]
    }
    const text = (name: string) => ink(within(box(canvas, name)).getByText(/담당자 고르기|박지훈/))
    await expect(text('담당자')).toEqual(ink(canvas.getByRole('textbox'), '::placeholder'))
    await expect(text('담당자')).toEqual([tokenColor('--text-tertiary'), '14px', '400'])
    await expect(text('고른 담당자')).toEqual([tokenColor('--text-primary'), '14px', '400'])
    for (const name of ['비활성', '고른 비활성']) {
      await expect(text(name)).toEqual([tokenColor('--text-disabled'), '14px', '400'])
      await userEvent.click(box(canvas, name))
      await expect(box(canvas, name)).toBeDisabled()
    }
    await expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    await expect(args.onValueChange).not.toHaveBeenCalled()
  },
}

const DESCRIPTION = '일을 맡을 사람에게 알림이 간다'
const ERROR = '담당자를 골라 주세요'

/** 틀렸는지는 Field의 error만 정한다. 열었다가 고르지 않고 닫아도 틀렸다고 하지 않는다. */
export const InField: Story = {
  render: args => (
    <div className="grid gap-4">
      <Field label="담당자" description={DESCRIPTION}><Select {...args} aria-label={undefined} /></Field>
      <Field label="검토자" error={ERROR}><Select {...args} aria-label={undefined} /></Field>
    </div>
  ),
  play: async ({ canvas }) => {
    const assignee = box(canvas)
    await expect(assignee).toHaveAccessibleDescription(DESCRIPTION)
    await open(canvas, '{Enter}', '김서연')
    await userEvent.keyboard('{Escape}')
    await expectClosed(canvas)
    await userEvent.tab()
    const reviewer = box(canvas, '검토자')
    await expect(reviewer).toHaveFocus()
    await expect(assignee).not.toHaveAttribute('aria-invalid')
    await expect(getComputedStyle(assignee).borderColor).toBe(tokenColor('--border-strong'))

    await expect(reviewer).toHaveAttribute('aria-invalid', 'true')
    await expect(reviewer).toHaveAccessibleDescription(ERROR)
    await expect(getComputedStyle(reviewer).borderColor).toBe(tokenColor('--border-invalid'))
    await expectRing(reviewer)
  },
}

const LONG = `지난 분기에 만든 휴가 신청서를 모두 새 양식으로 옮기는 일 ${'가'.repeat(300)}`

/** 긴 이름은 상자 안에서 줄이고, 목록에서는 줄을 바꿔 모두 보여 준다. 좁은 줄에서도 옆의 것을 밀어내지 않는다. */
export const LongLabel: Story = {
  args: { items: [{ value: 'long', label: LONG, icon: 'pencil' }, { value: 'short', label: '회의록 정리' }], defaultValue: 'long', 'aria-label': '할 일' },
  render: args => (
    <div className="grid gap-3 text-ui">
      <Select {...args} />
      <div className="flex items-center gap-2">
        <Select {...args} aria-label="좁은 줄의 할 일" />
        <span className="shrink-0">저장됨</span>
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    for (const [name, width] of [['할 일', 240], ['좁은 줄의 할 일', undefined]] as const) {
      const control = box(canvas, name)
      const { left, right, height } = control.getBoundingClientRect()
      if (width) await expect(right - left).toBe(width)
      await expect(height).toBe(36)
      const arrow = control.querySelector('.lucide-chevron-down')!.getBoundingClientRect()
      await expect([arrow.width, right - arrow.right]).toEqual([16, 13])
    }
    const row = box(canvas, '좁은 줄의 할 일').parentElement!
    await expect(row.scrollWidth).toBe(240)

    await open(canvas, '{Enter}', LONG, '할 일')
    const list = screen.getByRole('listbox')
    await expect(list.scrollWidth).toBe(list.clientWidth)
    await expect(list.getBoundingClientRect().right).toBeLessThanOrEqual(innerWidth)
    await expect(screen.getByText(LONG, { selector: '[role=option] *' }).getBoundingClientRect().height).toBeGreaterThan(20)
  },
}

/** 상자보다 긴 이름이 있으면 목록이 넓어진다. 왼쪽 끝은 상자와 맞고, 위아래에 자리가 넉넉해도 상자를 가리지 않는다. */
export const NarrowBox: Story = {
  args: { items: [...people, { value: 'partner', label: '외부 협력사 디자인 담당자' }], defaultValue: 'doyun' },
  decorators: [Story => <div className="mt-40 ml-40 w-24"><Story /></div>],
  play: async ({ canvas }) => {
    await open(canvas, '{Enter}', '이도윤')
    const list = screen.getByRole('listbox').getBoundingClientRect()
    const { left, bottom, width } = box(canvas).getBoundingClientRect()
    await expect([list.left, list.top]).toEqual([left, bottom + 4])
    await expect(list.width).toBeGreaterThan(width)
    await expect(heightOf(option('외부 협력사 디자인 담당자'))).toBe(32)
  },
}

/** 60개면 목록 안에서 움직이고, 고른 것이 보이는 채로 열린다. */
export const LongList: Story = {
  args: { items: Array.from({ length: 60 }, (_, i) => ({ value: `${i + 1}`, label: `${i + 1}번 회의실` })), defaultValue: '48', 'aria-label': '회의실' },
  play: async ({ canvas }) => {
    const list = () => screen.getByRole('listbox')
    const expectInside = async (name: string) => {
      const row = option(name).getBoundingClientRect()
      const frame = list().getBoundingClientRect()
      await expect(row.top).toBeGreaterThanOrEqual(frame.top)
      await expect(row.bottom).toBeLessThanOrEqual(frame.bottom)
    }
    const openFar = async () => {
      await open(canvas, '{Enter}', '48번 회의실', '회의실')
      await expectInside('48번 회의실')
    }
    await openFar()
    await expect(list().getBoundingClientRect().bottom).toBeLessThanOrEqual(innerHeight)
    await expect(list().getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    await userEvent.keyboard('{Home}')
    await focused(() => option('1번 회의실'))
    await expectInside('1번 회의실')
    await userEvent.keyboard('{End}')
    await focused(() => option('60번 회의실'))
    await expectInside('60번 회의실')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    await openFar()
  },
}

/** 아래에 자리가 없으면 상자 위에 뜬다. 그때도 상자를 가리지 않는다. */
export const AtBottom: Story = {
  parameters: { layout: 'fullscreen', docs: { story: { inline: false, height: '240px' } } },
  decorators: [Story => <div className="flex h-screen items-end"><Story /></div>],
  play: async ({ canvas }) => {
    await open(canvas, '{Enter}', '김서연')
    const list = screen.getByRole('listbox').getBoundingClientRect()
    await expect(list.top).toBeGreaterThanOrEqual(0)
    await expect(box(canvas).getBoundingClientRect().top - list.bottom).toBe(4)
  },
}

function Assignee(args: SelectProps<string>) {
  const [value, setValue] = useState('left-the-team')
  return (
    <div className="grid justify-items-start gap-3">
      <Select {...args} value={value} onValueChange={next => { args.onValueChange?.(next); setValue(next) }} />
      <Button onClick={() => setValue('')}>비우기</Button>
    </div>
  )
}

/** 담당자가 팀을 떠난 뒤처럼 value가 items에 없을 때다. 아이디를 드러내지 않고 placeholder를 보여 준다. */
export const UnknownValue: Story = {
  render: args => <Assignee {...args} />,
  play: async ({ canvas, args }) => {
    await expect(box(canvas)).toHaveTextContent(/^담당자 고르기$/)
    await open(canvas, '{Enter}', '김서연')
    await expect(screen.queryByRole('option', { selected: true })).not.toBeInTheDocument()
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await userEvent.keyboard(' ')
    await expect(args.onValueChange).toHaveBeenCalledExactlyOnceWith('seoyeon')
    await expectClosed(canvas)
    await expect(box(canvas)).toHaveTextContent('김서연')
    await userEvent.click(canvas.getByRole('button', { name: '비우기' }))
    await expect(box(canvas)).toHaveTextContent(/^담당자 고르기$/)
    await expect(args.onValueChange).toHaveBeenCalledOnce()
  },
}

const onSubmit = fn((event: FormEvent) => event.preventDefault())

function Task() {
  const [items, setItems] = useState(people)
  return (
    <form onSubmit={onSubmit} className="grid justify-items-start gap-3">
      <Select name="assignee" aria-label="담당자" items={items} defaultValue="jihun" placeholder="담당자 고르기" />
      <Select name="reviewer" aria-label="검토자" items={items} placeholder="검토자 고르기" />
      <Select name="author" aria-label="만든 사람" items={items} defaultValue="haeun" disabled />
      <Button type="submit">저장</Button>
      <Button onClick={() => setItems(people.filter(({ value }) => value !== 'doyun'))}>이도윤 빼기</Button>
    </form>
  )
}

/** 폼은 name으로 값을 보낸다. 고른 사람이 목록에서 빠져도 값은 그대로다. 비활성인 것은 보내지 않는다. */
export const InForm: Story = {
  render: () => <Task />,
  play: async ({ canvas, canvasElement }) => {
    onSubmit.mockClear()
    const sent = () => Object.fromEntries(new FormData(canvasElement.querySelector('form')!))
    await expect(sent()).toEqual({ assignee: 'jihun', reviewer: '' })
    await open(canvas, '{Enter}', '박지훈')
    await userEvent.keyboard('{ArrowDown}')
    await focused(() => option('이도윤'))
    await userEvent.keyboard('{Enter}')
    await expectClosed(canvas)
    await expect(sent()).toEqual({ assignee: 'doyun', reviewer: '' })
    await expect(onSubmit).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: '저장' }))
    await expect(onSubmit).toHaveBeenCalledOnce()

    await userEvent.click(canvas.getByRole('button', { name: '이도윤 빼기' }))
    await expect(box(canvas)).toHaveTextContent(/^담당자 고르기$/)
    await expect(sent()).toEqual({ assignee: 'doyun', reviewer: '' })
  },
}
