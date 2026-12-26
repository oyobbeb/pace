import type { Meta, StoryObj } from '@storybook/react-vite'
import { Component, type ComponentProps, type FormEvent, type ReactNode, useState } from 'react'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { Checkbox } from '../checkbox/Checkbox'
import { Select } from '../select/Select'
import { Switch } from '../switch/Switch'
import { Tab, TabList, TabPanel, Tabs } from '../tabs/Tabs'
import { TextField } from '../text-field/TextField'
import { Textarea } from '../textarea/Textarea'
import { Field } from './Field'

const meta = {
  component: Field,
  parameters: {
    pace: {
      summary: '입력란 하나에 이름을 붙이고, 도움말과 오류를 그 아래에 적는다. 화면 낭독기는 입력란에 초점이 오면 셋을 모두 읽고, 오류는 뜨는 순간에도 읽는다.',
      useWhen: 'TextField, Textarea, Select를 폼에 둘 때 늘 감싼다. 값이 틀렸는지는 앱이 정한다. 틀렸으면 error에 무엇을 고쳐야 하는지 적고, 고치면 뺀다. 꼭 채워야 하면 입력란에 required를 준다. 화면 낭독기에 알릴 뿐이라, 비었는지는 앱이 본다. 브라우저는 비어 있어도 폼을 보낸다.',
      avoidWhen: '목록 위의 거르기처럼 옆을 보면 뜻을 아는 입력란에는 aria-label만 준다. Checkbox와 Switch는 이름이 이미 있어 감싸지 않는다. 감싸면 오류가 난다.',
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
    <form onSubmit={submit} className="grid justify-items-start gap-4">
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

    // 고치다가 비워도 테두리만 붉게 남지는 않는다.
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

type Person = 'seoyeon' | 'jihun'
const people: { value: Person; label: string }[] = [{ value: 'seoyeon', label: '김서연' }, { value: 'jihun', label: '박지훈' }]

type Saved = { assignee: Person; mail: boolean; push: boolean }
const firstSaved: Saved = { assignee: 'seoyeon', mail: true, push: true }

/** 저마다 처음 값이 있는 것, 없는 것, 앱이 값을 쥔 것이 있다. */
function Settings({ saved, ...form }: ComponentProps<'form'> & { saved: Saved }) {
  const [reviewer, setReviewer] = useState<Person>('seoyeon')
  const [sms, setSms] = useState(false)
  const [digest, setDigest] = useState(false)
  return (
    <form {...form} aria-label="휴가 알림" className="grid justify-items-start gap-3">
      <Select name="assignee" aria-label="담당자" items={people} defaultValue={saved.assignee} />
      <Select name="backup" aria-label="대신할 사람" items={people} placeholder="대신할 사람 고르기" />
      <Select name="reviewer" aria-label="검토자" items={people} value={reviewer} onValueChange={setReviewer} />
      <Checkbox name="mail" label="메일로 받기" defaultChecked={saved.mail} />
      <Checkbox name="web" label="웹으로 받기" />
      <Checkbox name="sms" label="문자로 받기" checked={sms} onCheckedChange={setSms} />
      <Switch name="push" label="푸시로 받기" defaultChecked={saved.push} />
      <Switch name="sound" label="소리 내기" />
      <Switch name="digest" label="하루 요약" checked={digest} onCheckedChange={setDigest} />
      <div className="flex gap-2">
        <Button type="submit">저장</Button>
        <Button type="reset">되돌리기</Button>
      </div>
    </form>
  )
}

const boxNames = { assignee: '담당자', backup: '대신할 사람', reviewer: '검토자' }
const toggleNames = { mail: '메일로 받기', web: '웹으로 받기', sms: '문자로 받기', push: '푸시로 받기', sound: '소리 내기', digest: '하루 요약' }

type Canvas = ReturnType<typeof within>
const box = (canvas: Canvas, name: string) => canvas.getByRole('combobox', { name })
const toggle = (canvas: Canvas, name: string) => canvas.queryByRole('checkbox', { name }) ?? canvas.getByRole('switch', { name })

/** 화면에 보이는 것과 폼이 보내는 것이 모두 이것이다. 고르지 않은 것은 뺀다. */
async function expectValues(canvas: Canvas, expected: Record<string, string>) {
  await waitFor(() => {
    const boxes = Object.entries(boxNames).map(([key, name]) => [key, people.find(({ label }) => label === box(canvas, name).textContent)?.value])
    const toggles = Object.entries(toggleNames).map(([key, name]) => [key, toggle(canvas, name).ariaChecked === 'true' && 'on'])
    expect(Object.fromEntries([...boxes, ...toggles].filter(([, value]) => value))).toEqual(expected)
  })
  await expect(Object.fromEntries([...new FormData(canvas.getByRole('form'))].filter(([, value]) => value))).toEqual(expected)
}

const before = { assignee: 'seoyeon', reviewer: 'seoyeon', mail: 'on', push: 'on' }
const changed = { assignee: 'jihun', backup: 'seoyeon', reviewer: 'jihun', web: 'on', sms: 'on', sound: 'on', digest: 'on' }

/** 앱이 쥔 값은 되돌려도 남는다. 이미 바뀐 것은 누르지 않는다. */
async function changeAll(canvas: Canvas) {
  for (const [name, key] of [['담당자', 'ㅂ'], ['대신할 사람', 'ㄱ'], ['검토자', 'ㅂ']] as const) {
    box(canvas, name).focus()
    await userEvent.keyboard(key)
  }
  for (const [key, name] of Object.entries(toggleNames)) {
    if ((toggle(canvas, name).ariaChecked === 'true') !== key in changed) await userEvent.click(toggle(canvas, name))
  }
  await expectValues(canvas, changed)
}

const kept = fn((event: FormEvent) => event.preventDefault())

/** 폼을 되돌리면 보이는 것과 보내는 것이 함께 처음 값이 되고, 초점은 있던 자리에 남는다. 앱이 쥔 값은 앱의 것이다. */
export const Reset: Story = {
  tags: ['no-screenshot'],
  render: () => <Settings saved={firstSaved} />,
  play: async ({ canvas }) => {
    await expectValues(canvas, before)
    const restored = { ...before, reviewer: 'jihun', sms: 'on', digest: 'on' }
    for (const reset of [
      () => userEvent.click(canvas.getByRole('button', { name: '되돌리기' })),
      () => canvas.getByRole<HTMLFormElement>('form').reset(),
    ]) {
      await changeAll(canvas)
      await reset()
      await expectValues(canvas, restored)
    }
    for (const control of [box(canvas, '담당자'), toggle(canvas, '메일로 받기'), toggle(canvas, '푸시로 받기')]) {
      control.focus()
      canvas.getByRole<HTMLFormElement>('form').reset()
      await expectValues(canvas, restored)
      await expect(control).toHaveFocus()
    }
  },
}

/** 앱이 onReset에서 막으면 고른 것이 그대로 남는다. */
export const ResetPrevented: Story = {
  tags: ['no-screenshot'],
  render: () => <Settings saved={firstSaved} onReset={kept} />,
  play: async ({ canvas }) => {
    await changeAll(canvas)
    await userEvent.click(canvas.getByRole('button', { name: '되돌리기' }))
    await expect(kept).toHaveBeenCalled()
    await expectValues(canvas, changed)
    // 다른 폼을 되돌린 것은 상관없다.
    const other = document.body.appendChild(document.createElement('form'))
    other.reset()
    other.remove()
    await expectValues(canvas, changed)
  },
}

function SavedByAction() {
  const [saved, setSaved] = useState(firstSaved)
  return (
    <Settings
      saved={saved}
      action={async data => {
        await Promise.resolve()
        setSaved({ assignee: data.get('assignee') as Person, mail: data.has('mail'), push: data.has('push') })
      }}
    />
  )
}

/** React는 action이 끝나면 폼을 되돌린다. 앱이 저장한 값을 처음 값으로 다시 주었으면 그 값이 된다. */
export const SentByAction: Story = {
  tags: ['no-screenshot'],
  render: () => <SavedByAction />,
  play: async ({ canvas }) => {
    await changeAll(canvas)
    await userEvent.click(canvas.getByRole('button', { name: '저장' }))
    const { backup: _, web: __, sound: ___, ...after } = changed
    await expectValues(canvas, after)
    // 되돌아간 다음에도 한 번 누르면 바로 바뀐다.
    await userEvent.click(toggle(canvas, '메일로 받기'))
    await userEvent.click(toggle(canvas, '푸시로 받기'))
    await expectValues(canvas, { ...after, mail: 'on', push: 'on' })
    await userEvent.click(canvas.getByRole('button', { name: '되돌리기' }))
    await expectValues(canvas, after)
  },
}

const left = fn()
const refs: Record<string, HTMLElement | null> = {}
/** 객체를 펼쳐 넘긴 것은 타입이 막지 못한다. */
const painted = { style: { width: 120 }, className: 'x' }

/** 폼 라이브러리가 쓰는 것을 모두 받는다. ref로 틀린 곳에 초점을 옮기고, onBlur로 다녀갔는지 알고, id로 바깥의 이름과 잇는다. */
export const ForFormLibrary: Story = {
  tags: ['no-screenshot'],
  render: () => {
    const props = (name: string) => ({
      name, id: name, required: true, onBlur: () => left(name), 'aria-describedby': 'why', ref: (element: HTMLElement | null) => { refs[name] = element }, ...painted,
    })
    return (
      <form className="grid justify-items-start gap-3 text-ui">
        <label htmlFor="assignee">담당자</label>
        <Select items={people} {...props('assignee')} />
        <span id="reviewer-name">검토자</span>
        <Select items={people} {...props('reviewer')} aria-labelledby="reviewer-name" />
        <Checkbox label="메일로 받기" value="weekly" {...props('mail')} />
        <Switch label="푸시로 받기" {...props('push')} />
        <label htmlFor="mail">메일</label>
        <label htmlFor="push">푸시</label>
        <p id="why">하나는 골라 주세요</p>
      </form>
    )
  },
  play: async ({ canvas, canvasElement }) => {
    left.mockClear()
    const controls = { assignee: box(canvas, '담당자'), reviewer: box(canvas, '검토자'), mail: canvas.getByRole('checkbox', { name: /메일로 받기/ }), push: canvas.getByRole('switch', { name: /푸시로 받기/ }) }
    for (const [name, control] of Object.entries(controls)) {
      await expect(refs[name]).toBe(control)
      await expect(control).toHaveAccessibleDescription('하나는 골라 주세요')
      await expect(control).toHaveAttribute('aria-required', 'true')
      await expect(control).not.toHaveAttribute('style')
      await expect(control).not.toHaveClass('x')
      refs[name]!.focus()
      await expect(control).toHaveFocus()
    }
    await expect(left.mock.calls.flat()).toEqual(['assignee', 'reviewer', 'mail'])
    await userEvent.click(canvas.getByText('메일'))
    await userEvent.click(canvas.getByText('푸시'))
    await expect(Object.fromEntries(new FormData(canvasElement.querySelector('form')!))).toEqual({ assignee: '', reviewer: '', mail: 'weekly', push: 'on' })

    // 목록을 여닫고 고르는 동안은 떠난 것이 아니다.
    controls.assignee.focus()
    left.mockClear()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('option', { name: '김서연' })).toHaveFocus())
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(controls.assignee).toHaveFocus())
    await expect(controls.assignee).toHaveTextContent('김서연')
    await expect(left).not.toHaveBeenCalled()
    await userEvent.tab()
    await expect(left).toHaveBeenCalledExactlyOnceWith('assignee')
    // 연 채로 Tab을 눌러 떠난 것도 떠난 것이다.
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('option', { name: '김서연' })).toHaveFocus())
    await userEvent.tab()
    await waitFor(() => expect(controls.mail).toHaveFocus())
    await expect(left.mock.calls.flat()).toEqual(['assignee', 'reviewer'])
  },
}

const submitted = fn((event: FormEvent) => event.preventDefault())

/** 비운 required가 감춘 탭에 있어도 폼은 보내진다. 브라우저가 막으면 어디가 틀렸는지 보여 주지 못한 채 아무 일도 일어나지 않는다. */
export const RequiredInHiddenTab: Story = {
  tags: ['no-screenshot'],
  render: () => (
    <form onSubmit={submitted} className="grid justify-items-start gap-4 text-ui">
      <Tabs>
        <TabList label="휴가 신청">
          <Tab value="when">날짜</Tab>
          <Tab value="why">까닭</Tab>
        </TabList>
        <TabPanel value="when">12월 30일 하루</TabPanel>
        <TabPanel value="why">
          <div className="grid gap-4">
            <Field label="휴가 이름"><TextField name="name" required /></Field>
            <Field label="까닭"><Textarea name="reason" required /></Field>
            <Field label="대신할 사람"><Select name="backup" items={people} required /></Field>
            <Checkbox name="agreed" label="팀에 알렸음" required />
            <Switch name="calendar" label="팀 달력에 보이기" required />
          </div>
        </TabPanel>
      </Tabs>
      <Button type="submit">신청</Button>
    </form>
  ),
  play: async ({ canvas, canvasElement }) => {
    submitted.mockClear()
    await userEvent.click(canvas.getByRole('button', { name: '신청' }))
    await expect(submitted).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('tab', { name: '까닭' }))
    const controls = canvasElement.querySelectorAll('[aria-required="true"]')
    await expect(Array.from(controls, control => control.role ?? control.localName)).toEqual(['input', 'textarea', 'combobox', 'checkbox', 'switch'])
    await expect(canvasElement.querySelector(':invalid')).toBeNull()
  },
}

class Caught extends Component<{ children: ReactNode }, { message?: string }> {
  override state: { message?: string } = {}
  static getDerivedStateFromError = ({ message }: Error) => ({ message })
  override render = () => this.state.message ?? this.props.children
}

/** Checkbox와 Switch를 감싸면 바로 알린다. 감싸면 Field의 이름이 그것들의 이름을 덮는다. */
export const AroundToggle: Story = {
  tags: ['no-screenshot'],
  render: () => (
    <div className="grid gap-3">
      <Caught><Field label="알림"><Checkbox label="메일로 받기" /></Field></Caught>
      <Caught><Field label="알림"><Switch label="푸시로 받기" /></Field></Caught>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole('checkbox')).not.toBeInTheDocument()
    await expect(canvas.queryByRole('switch')).not.toBeInTheDocument()
    await expect(canvasElement).toHaveTextContent(/Checkbox와 Switch는 이름이 이미 있다.+Checkbox와 Switch는 이름이 이미 있다/)
  },
}
