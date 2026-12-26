import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Field } from '../field/Field'
import { Textarea } from './Textarea'

const meta = {
  component: Textarea,
  parameters: {
    pace: {
      summary: '글을 여러 줄 적는다. 너비는 감싼 요소를 채우고, 높이는 오른쪽 아래 모서리를 끌어 바꾼다.',
      useWhen: '사유나 메모처럼 길이를 미리 알 수 없는 글을 받을 때. Field로 감싸 이름을 붙인다. 많이 적을 자리면 rows를 늘린다.',
      avoidWhen: '한 줄이면 되는 글은 TextField로 받는다. Enter로 보내는 채팅 입력란으로 쓰지 않는다. 여기서 Enter는 줄만 바꾼다.',
      keyboard: [
        ['Tab', '입력란으로 초점을 옮긴다. 탭 글자를 넣지 않는다'],
        ['Enter', '줄을 바꾼다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { placeholder: '예: 가족 여행', onValueChange: fn() },
  render: args => <Field label="사유"><Textarea {...args} /></Field>,
  decorators: [Story => <div className="w-80"><Story /></div>],
} satisfies Meta<typeof Textarea>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole('textbox', { name: '사유' })
    await userEvent.click(canvas.getByText('사유'))
    await expect(input).toHaveFocus()
    // 세 줄(60px)과 위아래 여백, 테두리
    await expect(input.getBoundingClientRect().height).toBe(78)
    await expect(getComputedStyle(input).resize).toBe('vertical')
    const { color, fontSize } = getComputedStyle(input, '::placeholder')
    await expect([color, fontSize]).toEqual([tokenColor('--text-tertiary'), '14px'])
    await userEvent.keyboard('첫 줄{Enter}둘째 줄')
    await expect(args.onValueChange).toHaveBeenLastCalledWith('첫 줄\n둘째 줄')
  },
}

export const Invalid: Story = {
  render: args => (
    <Field label="사유" description="팀장만 볼 수 있다" error="사유를 적어 주세요"><Textarea {...args} rows={2} /></Field>
  ),
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: '사유' })
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(input).toHaveAccessibleDescription('팀장만 볼 수 있다 사유를 적어 주세요')
    await expect(getComputedStyle(input).borderColor).toBe(tokenColor('--border-invalid'))
  },
}

export const Disabled: Story = {
  args: { disabled: true, defaultValue: '가족 여행' },
  play: async ({ canvas, args }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: '사유' }), '가')
    await expect(args.onValueChange).not.toHaveBeenCalled()
  },
}

/** 끊을 곳이 없는 글자도 옆으로 밀지 않고 줄을 바꾼다. Field 없이 써도 아래에 빈틈이 생기지 않는다. */
export const LongValue: Story = {
  args: { 'aria-label': '메모', defaultValue: `https://pace.example/${'a'.repeat(300)}` },
  render: args => <Textarea {...args} />,
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: '메모' })
    await expect(input.scrollWidth).toBe(input.clientWidth)
    const { width, height } = input.parentElement!.getBoundingClientRect()
    await expect([width, height]).toEqual([320, input.getBoundingClientRect().height])
  },
}
