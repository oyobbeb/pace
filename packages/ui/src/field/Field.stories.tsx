import type { Meta, StoryObj } from '@storybook/react-vite'
import { type FormEvent, useState } from 'react'
import { expect, userEvent } from 'storybook/test'
import { tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { TextField } from '../text-field/TextField'
import { Field } from './Field'

const meta = {
  component: Field,
  parameters: {
    pace: {
      summary: '입력란 하나에 이름을 붙이고, 도움말과 오류를 그 아래에 적는다. 화면 낭독기는 입력란에 초점이 오면 셋을 모두 읽고, 오류는 뜨는 순간에도 읽는다.',
      useWhen: 'TextField, Textarea, Select를 폼에 둘 때 늘 감싼다. 값이 틀렸는지는 앱이 정한다. 틀렸으면 error에 무엇을 고쳐야 하는지 적고, 고치면 뺀다.',
      avoidWhen: '목록 위의 거르기처럼 옆을 보면 뜻을 아는 입력란에는 aria-label만 준다. Checkbox와 Switch는 이름이 이미 있어 감싸지 않는다.',
      keyboard: [
        ['Tab', '입력란으로 초점을 옮긴다. 이름과 도움말에는 멈추지 않는다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { label: '휴가 이름', children: <TextField /> },
  decorators: [Story => <div className="w-80"><Story /></div>],
} satisfies Meta<typeof Field>
export default meta
type Story = StoryObj<typeof meta>

const DESCRIPTION = '팀 달력에 이 이름으로 보인다'
const ERROR = '휴가 이름을 적어 주세요'

export const Default: Story = {
  args: { description: DESCRIPTION, children: <TextField placeholder="예: 여름휴가" /> },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: '휴가 이름' })
    await userEvent.click(canvas.getByText('휴가 이름'))
    await expect(input).toHaveFocus()
    await expect(input).toHaveAccessibleDescription(DESCRIPTION)
    await expect(input).not.toHaveAttribute('aria-invalid')
  },
}

/** 초점 링과 붉은 테두리는 함께 보인다. 뜻은 색이 아니라 아이콘과 글로 전한다. */
export const Invalid: Story = {
  args: { description: DESCRIPTION, error: ERROR },
  play: async ({ canvas }) => {
    await userEvent.tab()
    const input = canvas.getByRole('textbox', { name: '휴가 이름' })
    await expect(input).toHaveFocus()
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(input).toHaveAccessibleDescription(`${DESCRIPTION} ${ERROR}`)
    const { borderColor, outlineColor, outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(input)
    await expect(borderColor).toBe(tokenColor('--border-invalid'))
    await expect([outlineColor, outlineStyle, outlineWidth, outlineOffset]).toEqual([tokenColor('--focus-ring'), 'solid', '2px', '2px'])
    await expect(canvas.getByText(ERROR).parentElement!.querySelector('.lucide-circle-alert')).toBeVisible()
  },
}

function Request() {
  const [error, setError] = useState<string>()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(new FormData(event.currentTarget).get('name') ? '이미 있는 이름입니다' : ERROR)
  }
  return (
    <form noValidate onSubmit={submit} className="grid justify-items-start gap-4">
      <Field label="휴가 이름" description={DESCRIPTION} error={error}>
        <TextField name="name" required onValueChange={() => setError(undefined)} />
      </Field>
      <Button type="submit">신청</Button>
    </form>
  )
}

/** 오류는 버튼을 누른 다음에 뜬다. 초점을 옮기지 않아도 화면 낭독기가 읽고, 고치기 시작하면 모두 사라진다. */
export const ErrorComesAndGoes: Story = {
  render: () => <Request />,
  play: async ({ canvas, canvasElement }) => {
    const input = canvas.getByRole('textbox', { name: '휴가 이름' })
    const submit = canvas.getByRole('button', { name: '신청' })
    // 오류와 함께 생긴 요소는 읽히지 않을 수 있다. 오류가 뜨기 전부터 있던 것이어야 한다.
    const live = canvasElement.querySelector('[aria-live="polite"]')!
    const expectNoError = async () => {
      await expect(live).toBeEmptyDOMElement()
      await expect(input).not.toHaveAttribute('aria-invalid')
      await expect(input).toHaveAccessibleDescription(DESCRIPTION)
      await expect(getComputedStyle(input).borderColor).toBe(tokenColor('--border-strong'))
    }
    await expectNoError()

    await userEvent.click(submit)
    await expect(live).toHaveTextContent(ERROR)
    await expect(submit).toHaveFocus()
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await userEvent.type(input, '여름휴가')
    await expectNoError()

    // 비운 required는 브라우저도 틀렸다고 한다. 그래도 글 없이 테두리만 붉게 남지는 않는다.
    await userEvent.click(submit)
    await expect(live).toHaveTextContent('이미 있는 이름입니다')
    await userEvent.clear(input)
    await expectNoError()
    await userEvent.click(submit)
  },
}

/** 브라우저가 형식이 틀렸다고 해도 앱이 error를 주지 않으면 틀렸다고 표시하지 않는다. */
export const NativeRules: Story = {
  args: { label: '이메일', children: <TextField type="email" /> },
  play: async ({ canvas }) => {
    const input = canvas.getByRole<HTMLInputElement>('textbox', { name: '이메일' })
    await userEvent.type(input, '김서연{Enter}')
    await expect(input.validity.valid).toBe(false)
    await expect(input).not.toHaveAttribute('aria-invalid')
  },
}

const URL = `https://pace.example/${'a'.repeat(60)}`

/** 긴 글은 줄을 바꾸고, 끊을 곳이 없는 글자도 옆으로 밀지 않는다. */
export const LongText: Story = {
  args: {
    label: '지난 분기에 만든 휴가 신청서를 모두 새 양식으로 옮길 때 쓸 이름',
    description: `이름을 짓는 법은 ${URL} 에 있다`,
    error: `다른 신청서가 이미 쓰는 이름입니다. ${URL} 에서 확인하고 다른 이름을 적어 주세요`,
  },
  play: async ({ canvas, canvasElement }) => {
    const container = canvasElement.querySelector('.w-80')!
    await expect(container.scrollWidth).toBe(320)
    await expect(canvas.getByRole('textbox').getBoundingClientRect().width).toBe(320)
  },
}

/** 한쪽에만 긴 오류가 떠도 두 입력란은 줄을 똑같이 나누고 위를 맞춘다. */
export const SideBySide: Story = {
  render: () => (
    <div className="flex gap-3">
      <Field label="시작일"><TextField defaultValue="12월 30일" /></Field>
      <Field label="종료일" error={`시작일보다 늦은 날을 적어 주세요. ${URL}`}><TextField defaultValue="12월 28일" /></Field>
    </div>
  ),
  play: async ({ canvas }) => {
    const [start, end] = canvas.getAllByRole('textbox').map(input => input.getBoundingClientRect())
    await expect([start!.width, end!.width]).toEqual([154, 154])
    await expect(start!.top).toBe(end!.top)
  },
}
