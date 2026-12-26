import type { Meta, StoryObj } from '@storybook/react-vite'
import { type FormEvent, useState } from 'react'
import { expect, fireEvent, fn, userEvent } from 'storybook/test'
import { tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { TextField } from './TextField'

const meta = {
  title: 'TextField',
  component: TextField,
  parameters: {
    pace: {
      summary: '글을 한 줄 적는다. 너비는 감싼 요소를 채운다. 한글을 조합하는 중에 누른 Enter는 글자만 끝내고, 보내기로 치지 않는다.',
      useWhen: '이름, 제목, 주소처럼 짧은 글을 받을 때. Field로 감싸 이름을 붙인다. Field 없이 쓰면 aria-label을 준다.',
      avoidWhen: '여러 줄은 Textarea로, 정해진 것 가운데 하나를 고르는 일은 Select로 받는다. placeholder에는 예만 적는다. 글을 적으면 사라져서 이름이나 도움말이 되지 못한다.',
      keyboard: [
        ['Tab', '입력란으로 초점을 옮긴다'],
        ['Enter', 'onEnter를 부른다. 없으면 감싼 폼을 보낸다. 한글을 조합하는 중에는 글자만 끝낸다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { 'aria-label': '휴가 이름', placeholder: '예: 여름휴가', onValueChange: fn(), onEnter: fn() },
  decorators: [Story => <div className="w-80"><Story /></div>],
} satisfies Meta<typeof TextField>
export default meta
type Story = StoryObj<typeof meta>

const heightOf = (element: Element) => element.getBoundingClientRect().height

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole('textbox', { name: '휴가 이름' })
    await userEvent.tab()
    await expect(input).toHaveFocus()
    await expect(getComputedStyle(input).outlineWidth).toBe('2px')
    await expect(getComputedStyle(input).outlineColor).toBe(tokenColor('--focus-ring'))
    await expect(input.getBoundingClientRect().width).toBe(320)
    await userEvent.keyboard('여름')
    await expect(input).toHaveValue('여름')
    await expect(args.onValueChange).toHaveBeenLastCalledWith('여름')
  },
}

/** axe는 placeholder와 적은 글을 재지 않는다. */
export const Ink: Story = {
  render: args => (
    <div className="grid gap-3">
      <TextField {...args} />
      <TextField {...args} aria-label="적은 이름" defaultValue="여름휴가" />
    </div>
  ),
  play: async ({ canvas }) => {
    const ink = (element: Element, pseudo?: string) => {
      const { color, fontSize, fontWeight } = getComputedStyle(element, pseudo)
      return [color, fontSize, fontWeight]
    }
    await expect(ink(canvas.getByLabelText('휴가 이름'), '::placeholder')).toEqual([tokenColor('--text-tertiary'), '14px', '400'])
    await expect(ink(canvas.getByLabelText('적은 이름'))).toEqual([tokenColor('--text-primary'), '14px', '400'])
  },
}

export const Sizes: Story = {
  render: args => (
    <div className="grid gap-3">
      <TextField {...args} size="sm" />
      <TextField {...args} size="md" />
      <TextField {...args} size="lg" />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('textbox').map(heightOf)).toEqual([28, 36, 40])
  },
}

export const Disabled: Story = {
  render: args => (
    <div className="grid gap-3">
      <TextField {...args} disabled />
      <TextField {...args} disabled aria-label="적은 이름" defaultValue="여름휴가" />
    </div>
  ),
  play: async ({ canvas, args }) => {
    for (const input of canvas.getAllByRole('textbox')) await userEvent.type(input, '가{Enter}')
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await expect(args.onEnter).not.toHaveBeenCalled()
  },
}

function Checklist() {
  const [text, setText] = useState('')
  const [items, setItems] = useState<string[]>([])
  return (
    <div className="grid gap-2 text-ui">
      <TextField
        aria-label="할 일"
        value={text}
        onValueChange={setText}
        onEnter={() => { setItems([...items, text]); setText('') }}
      />
      <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
    </div>
  )
}

/** 진짜 조합은 tests/composition.spec.ts가 본다. 여기서는 브라우저마다 다른 두 Enter를 흉내 낸다. */
export const Hangul: Story = {
  render: () => <Checklist />,
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: '할 일' })
    await userEvent.type(input, '회의록 정리')
    await fireEvent.keyDown(input, { key: 'Enter', keyCode: 13, isComposing: true })
    // Safari는 조합을 끝낸 다음에 그 Enter를 이렇게 보낸다.
    await fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
    await expect(canvas.queryByRole('listitem')).not.toBeInTheDocument()
    await fireEvent.keyDown(input, { key: 'Enter', keyCode: 13 })
    await expect(canvas.getAllByRole('listitem').map(item => item.textContent)).toEqual(['회의록 정리'])
    await expect(input).toHaveValue('')
  },
}

const onSubmit = fn((event: FormEvent) => event.preventDefault())

/** onEnter가 없으면 Enter가 폼을 보낸다. 있으면 onEnter만 부른다. */
export const InForm: Story = {
  render: ({ onEnter }) => (
    <form onSubmit={onSubmit} className="grid gap-3">
      <TextField aria-label="제목" />
      <TextField aria-label="태그" onEnter={onEnter} />
      <button type="submit" hidden />
    </form>
  ),
  play: async ({ canvas, args }) => {
    onSubmit.mockClear()
    await userEvent.type(canvas.getByRole('textbox', { name: '태그' }), '연차{Enter}')
    await expect(args.onEnter).toHaveBeenCalledOnce()
    await expect(onSubmit).not.toHaveBeenCalled()
    await userEvent.type(canvas.getByRole('textbox', { name: '제목' }), '여름휴가{Enter}')
    await expect(onSubmit).toHaveBeenCalledOnce()
  },
}

/** 긴 값은 입력란 안에서 옆으로 움직인다. 좁은 줄에서도 옆의 것을 밀어내지 않는다. */
export const LongValue: Story = {
  args: { defaultValue: '가'.repeat(300) },
  render: args => (
    <div className="flex w-40 items-center gap-2 text-ui">
      <TextField {...args} />
      <span className="shrink-0">저장됨</span>
    </div>
  ),
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox')
    await expect(input.scrollWidth).toBeGreaterThan(input.clientWidth)
    const row = input.parentElement!
    await expect(row.scrollWidth).toBe(160)
    await expect(canvas.getByText('저장됨').getBoundingClientRect().left - input.getBoundingClientRect().right).toBe(8)
  },
}

/** 브라우저 글자 크기를 두 배로 키운 사람에게도 글자가 잘리지 않는다. */
export const LargeText: Story = {
  ...Sizes,
  tags: ['no-screenshot'],
  play: async ({ canvas }) => {
    document.documentElement.style.fontSize = '32px'
    try {
      for (const input of canvas.getAllByRole('textbox')) {
        await expect(getComputedStyle(input).lineHeight).toBe('40px')
        await expect(input.clientHeight).toBeGreaterThanOrEqual(40)
      }
    } finally {
      document.documentElement.style.fontSize = ''
    }
  },
}

/** 객체를 펼쳐 넘기면 타입 검사를 지나간다. 그래도 밖에서 다시 칠하지 못한다. */
export const SpreadStyle: Story = {
  tags: ['no-screenshot'],
  render: args => {
    const extra = { style: { width: 120 }, className: 'x' }
    return <TextField {...args} {...extra} />
  },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox')
    await expect(input).not.toHaveAttribute('style')
    await expect(input).not.toHaveClass('x')
  },
}
