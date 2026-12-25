import type { Meta, StoryObj } from '@storybook/react-vite'
import type { FormEvent } from 'react'
import { expect, fn, userEvent } from 'storybook/test'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from './Button'

const meta = {
  component: Button,
  parameters: {
    pace: {
      summary: '눌러서 무언가를 실행한다. 기본은 secondary이고, primary는 한 화면에 하나만 둔다.',
      useWhen: '저장, 보내기, 취소처럼 그 자리에서 일이 일어날 때. 되돌리기 어려운 일은 danger로 한다.',
      avoidWhen: '다른 화면으로 옮겨 갈 때는 링크를, 아이콘만 있을 때는 IconButton을 쓴다.',
      keyboard: [
        ['Tab', '버튼으로 초점을 옮긴다'],
        ['Enter, Space', '버튼을 누른다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { children: '저장', onClick: fn() },
} satisfies Meta<typeof Button>
export default meta
type Story = StoryObj<typeof meta>

const samples = [
  ['primary', '저장'],
  ['secondary', '취소'],
  ['ghost', '더 보기'],
  ['danger', '삭제'],
] as const
const HEIGHTS = { sm: 28, md: 36, lg: 40 } as const

const heightOf = (element: Element) => element.getBoundingClientRect().height

/** 토큰의 색을 getComputedStyle이 돌려주는 꼴로 읽는다. */
function tokenColor(variable: `--${string}`) {
  const probe = document.body.appendChild(document.createElement('span'))
  probe.style.color = `var(${variable})`
  const { color } = getComputedStyle(probe)
  probe.remove()
  return color
}

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole('button', { name: '저장' })
    await userEvent.tab()
    await expect(button).toHaveFocus()
    await expect(getComputedStyle(button).outlineWidth).toBe('2px')
    await expect(getComputedStyle(button).outlineColor).toBe(tokenColor('--focus-ring'))
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{ }')
    await expect(args.onClick).toHaveBeenCalledTimes(2)
  },
}

export const Variants: Story = {
  render: () => (
    <div className="grid justify-items-start gap-4">
      {samples.map(([variant, label]) => (
        <div key={variant} className="flex items-center gap-3">
          <Button variant={variant} size="sm">{label}</Button>
          <Button variant={variant} size="md">{label}</Button>
          <Button variant={variant} size="lg">{label}</Button>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const [, name] of samples) {
      await expect(canvas.getAllByRole('button', { name }).map(heightOf)).toEqual(Object.values(HEIGHTS))
    }
  },
}

export const Disabled: Story = {
  args: { disabled: true },
  render: args => (
    <div className="flex items-center gap-3">
      {samples.map(([variant, label]) => (
        <Button key={variant} {...args} variant={variant}>{label}</Button>
      ))}
    </div>
  ),
  play: async ({ canvas, args }) => {
    for (const button of canvas.getAllByRole('button')) await userEvent.click(button)
    await expect(args.onClick).not.toHaveBeenCalled()
  },
}

const onSubmit = fn((event: FormEvent) => event.preventDefault())

export const InForm: Story = {
  render: () => (
    <form onSubmit={onSubmit} className="flex items-center gap-3">
      <Button>취소</Button>
      <Button variant="primary" type="submit">보내기</Button>
    </form>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: '취소' }))
    await expect(onSubmit).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: '보내기' }))
    await expect(onSubmit).toHaveBeenCalledOnce()
  },
}

/** 브라우저 글자 크기를 두 배로 키운 사람에게도 글자가 잘리지 않는다. */
export const LargeText: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: '저장' })
    document.documentElement.style.fontSize = '32px'
    try {
      await expect(button.scrollHeight).toBeLessThanOrEqual(button.clientHeight)
    } finally {
      document.documentElement.style.fontSize = ''
    }
  },
}

export const LongLabel: Story = {
  args: { children: '다음 주 휴가 신청서 보내기' },
  decorators: [Story => <div style={{ width: 120 }}><Story /></div>],
  play: async ({ canvas }) => {
    await expect(heightOf(canvas.getByRole('button'))).toBe(HEIGHTS.md)
  },
}

/** 객체를 펼쳐 넘기면 타입 검사를 지나간다. 그래도 밖에서 다시 칠하지 못한다. */
export const SpreadStyle: Story = {
  render: () => {
    const extra = { style: { width: 120 }, className: 'x' }
    return <Button {...extra}>저장</Button>
  },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: '저장' })
    await expect(button).not.toHaveAttribute('style')
    await expect(button).not.toHaveClass('x')
  },
}

// 직접 적으면 타입이 막는다. 아래 둘이 통과하기 시작하면 타입 검사가 실패한다.
// @ts-expect-error className은 받지 않는다
// oxlint-disable-next-line better-tailwindcss/no-unknown-classes -- 타입이 막는지만 본다. 진짜 클래스가 아니다
void (<Button className="x">저장</Button>)
// @ts-expect-error style은 받지 않는다
void (<Button style={{ width: 120 }}>저장</Button>)
