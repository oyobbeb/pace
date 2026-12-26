import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fireEvent, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { motionEnded, tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { Checkbox } from '../checkbox/Checkbox'
import { Field } from '../field/Field'
import { IconButton } from '../icon-button/IconButton'
import { Menu, MenuItem } from '../menu/Menu'
import { Select } from '../select/Select'
import { TextField } from '../text-field/TextField'
import { Textarea } from '../textarea/Textarea'
import { Dialog, DialogClose, type DialogProps } from './Dialog'

const onDelete = fn()

const meta = {
  component: Dialog,
  parameters: {
    pace: {
      summary: '화면 한가운데에 떠서, 답할 때까지 뒤의 화면을 멈춘다. 닫으면 초점은 열기 전에 있던 자리로 돌아간다.',
      useWhen: '되돌리기 어려운 일을 하기 전에 물을 때, 또는 지금 화면을 떠나지 않고 짧은 폼을 채울 때. footer에는 취소를 먼저, 하려던 일을 맨 끝에 둔다. 닫기만 하는 버튼은 DialogClose로 감싼다. 적던 것을 잃을 수 있으면 dismissible을 false로 한다.',
      avoidWhen: '버튼 옆에 잠깐 띄우고 뒤의 화면도 계속 쓸 때는 Popover를 쓴다. 답할 것이 없는 소식은 Toast로 알린다.',
      keyboard: [
        ['Enter, Space', '여는 버튼에서 연다. 초점은 본문의 첫 입력란으로 간다. 입력란이 없으면 대화상자 자신에 있고, 스크롤해야 보이면 스크롤할 본문이나 대화상자에 있다. footer의 버튼에는 가지 않는다'],
        ['Tab, Shift+Tab', '대화상자 안에서만 돈다'],
        ['↑, ↓, Home, End', '본문이 길 때 본문에 초점이 있으면 본문을 움직인다'],
        ['Esc', '닫는다. 안에서 목록이나 메뉴, 툴팁이 열려 있으면 그것만 닫는다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: {
    trigger: <Button>휴가 지우기</Button>,
    title: '휴가를 지울까요?',
    description: '12월 28일부터 31일까지 낸 휴가를 지워요. 지운 휴가는 되돌릴 수 없어요.',
    footer: (
      <>
        <DialogClose><Button>취소</Button></DialogClose>
        <DialogClose><Button variant="danger" onClick={onDelete}>지우기</Button></DialogClose>
      </>
    ),
    onOpenChange: fn(),
  },
  beforeEach: () => { onDelete.mockClear() },
} satisfies Meta<typeof Dialog>
export default meta
type Story = StoryObj<typeof meta>

type Canvas = ReturnType<typeof within>

const dialog = (name = '휴가를 지울까요?') => screen.getByRole('dialog', { name })
const button = (name: string) => within(screen.getByRole('dialog')).getByRole('button', { name })
const focused = (element: () => Element) => waitFor(() => expect(element()).toHaveFocus())

/** 초점이 first에 온 다음 움직임이 끝나기를 기다린다. */
async function open(canvas: Canvas, name: string, first: () => Element) {
  canvas.getByRole('button', { name }).focus()
  await userEvent.keyboard('{Enter}')
  await focused(first)
  await motionEnded()
}

async function expectClosed(before: () => Element) {
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  await focused(before)
}

/** 지우는 버튼에 초점이 먼저 가면, 연 김에 누른 Enter가 지워 버린다. 그래서 초점은 대화상자 자신에 있다. */
export const Confirm: Story = {
  play: async ({ canvas, args }) => {
    await open(canvas, '휴가 지우기', dialog)
    await expect(dialog()).toHaveAccessibleDescription(/되돌릴 수 없어요/)
    await userEvent.keyboard('{Enter}')
    await expect(onDelete).not.toHaveBeenCalled()
    // 닫기 버튼의 툴팁은 초점이 저절로 와서 뜨지 않는다. 버튼의 이름은 aria-label이라 글자로 찾으면 툴팁만 나온다.
    await expect(screen.queryByText('닫기')).not.toBeInTheDocument()

    for (const name of ['닫기', '취소', '지우기', '닫기']) {
      await userEvent.tab()
      await focused(() => button(name))
    }
    await userEvent.tab({ shift: true })
    await focused(() => button('지우기'))
    await userEvent.keyboard('{Escape}')
    await expectClosed(() => canvas.getByRole('button', { name: '휴가 지우기' }))
    await expect(onDelete).not.toHaveBeenCalled()
    await expect(args.onOpenChange).toHaveBeenCalledTimes(2)
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false)

    await open(canvas, '휴가 지우기', dialog)
  },
}

/** 버튼이 하는 일은 한 번만 일어나고, 대화상자는 닫힌다. */
export const Close: Story = {
  tags: ['no-screenshot'],
  play: async ({ canvas, args }) => {
    for (const name of ['취소', '닫기', '지우기']) {
      await open(canvas, '휴가 지우기', dialog)
      await userEvent.click(button(name))
      await expectClosed(() => canvas.getByRole('button', { name: '휴가 지우기' }))
      await expect(args.onOpenChange).toHaveBeenLastCalledWith(false)
    }
    await expect(args.onOpenChange).toHaveBeenCalledTimes(6)
    await expect(onDelete).toHaveBeenCalledOnce()
  },
}

/** 대화상자 밖에서 마우스가 실제로 닿는 요소 */
const outside = () => document.elementFromPoint(5, innerHeight - 5)!

export const PressOutside: Story = {
  tags: ['no-screenshot'],
  play: async ({ canvas, args }) => {
    await open(canvas, '휴가 지우기', dialog)
    await userEvent.click(screen.getByText(/되돌릴 수 없어요/))
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(true)
    // 어두운 층은 대화상자와 같은 시간 동안 나타나고, 투명도만 바뀐다. Base UI가 첫 프레임에는 움직임을 끄므로 기다린다.
    const motion = (element: Element) => { const { transitionProperty, transitionDuration } = getComputedStyle(element); return [transitionProperty, transitionDuration] }
    await waitFor(() => expect(motion(dialog())).toEqual(['opacity, scale', '0.12s, 0.12s']))
    await waitFor(() => expect(motion(document.querySelector('.bg-overlay')!)).toEqual(['opacity', '0.12s']))
    await userEvent.click(outside())
    await expectClosed(() => canvas.getByRole('button', { name: '휴가 지우기' }))
  },
}

const people = [
  { value: 'seoyeon', label: '김서연' },
  { value: 'jihun', label: '박지훈' },
  { value: 'doyun', label: '이도윤' },
]

/** 적던 것을 잃지 않게 밖을 눌러도 닫히지 않는다. 마우스와 손가락으로도 나갈 수 있게 닫기 버튼은 늘 있다. */
export const Form: Story = {
  args: {
    trigger: <Button>휴가 내기</Button>,
    title: '휴가 내기',
    description: undefined,
    dismissible: false,
    children: (
      <div className="grid gap-4">
        <Field label="휴가 이름" description="팀 달력에 이 이름으로 보인다"><TextField placeholder="예: 여름휴가" /></Field>
        <Field label="대신할 사람" error="대신할 사람을 골라 주세요"><Select items={people} placeholder="사람 고르기" /></Field>
        <Checkbox label="팀 달력에 보이기" defaultChecked />
      </div>
    ),
    footer: (
      <>
        <DialogClose><Button>취소</Button></DialogClose>
        <Button variant="primary">내기</Button>
      </>
    ),
  },
  play: async ({ canvas, args }) => {
    const name = () => screen.getByRole('textbox', { name: '휴가 이름' })
    await open(canvas, '휴가 내기', name)
    await userEvent.click(outside())
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(true)
    await userEvent.keyboard('{Escape}')
    await expectClosed(() => canvas.getByRole('button', { name: '휴가 내기' }))
    await open(canvas, '휴가 내기', name)
    await userEvent.click(button('닫기'))
    await expectClosed(() => canvas.getByRole('button', { name: '휴가 내기' }))

    await open(canvas, '휴가 내기', name)
    // 본문은 넘칠 때 스스로 움직인다. 그 가장자리가 초점 링과 체크박스를 자르면 안 된다.
    const body = dialog('휴가 내기').querySelector('.overflow-y-auto')!
    for (const control of [name(), screen.getByRole('checkbox')]) {
      const { left, right, top, bottom } = control.getBoundingClientRect()
      const frame = body.getBoundingClientRect()
      await expect(Math.min(left - frame.left, frame.right - right, top - frame.top, frame.bottom - bottom)).toBeGreaterThanOrEqual(4)
    }
  },
}

/** 안에서 연 것이 대화상자 위에 뜨고, Esc는 그것부터 하나씩 닫는다. */
export const EscapeClosesInnermost: Story = {
  args: {
    ...Form.args,
    children: (
      <div className="flex items-center gap-2">
        <Select aria-label="대신할 사람" items={people} placeholder="사람 고르기" />
        <Menu trigger={<IconButton icon="ellipsis" label="더 보기" />}><MenuItem onSelect={fn()}>이름 바꾸기</MenuItem></Menu>
      </div>
    ),
  },
  play: async ({ canvas, args }) => {
    const select = () => screen.getByRole('combobox', { name: '대신할 사람' })
    await open(canvas, '휴가 내기', select)

    await userEvent.tab()
    await focused(() => button('더 보기'))
    await waitFor(() => expect(screen.getByText('더 보기')).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByText('더 보기')).not.toBeInTheDocument())
    await expect(button('더 보기')).toHaveFocus()

    await userEvent.keyboard('{Enter}')
    await focused(() => screen.getByRole('menuitem'))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    await focused(() => button('더 보기'))

    await userEvent.tab({ shift: true })
    await focused(select)
    await userEvent.keyboard('{Enter}')
    await focused(() => screen.getByRole('option', { name: '김서연' }))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    await focused(select)
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(true)

    await userEvent.keyboard('{Escape}')
    await expectClosed(() => canvas.getByRole('button', { name: '휴가 내기' }))

    await open(canvas, '휴가 내기', select)
    await userEvent.keyboard('{Enter}')
    await focused(() => screen.getByRole('option', { name: '김서연' }))
    await motionEnded()
    const { left, top, width, height } = screen.getByRole('listbox').getBoundingClientRect()
    await expect(document.elementFromPoint(left + width / 2, top + height / 2)!.closest('[role=listbox]')).not.toBeNull()
  },
}

const paragraphs = Array.from({ length: 60 }, (_, i) => <p key={i}>{i + 1}. 휴가는 쓰기 사흘 전까지 내고, 대신할 사람에게 먼저 알린다.</p>)

function expectInWindow(...elements: Element[]) {
  return Promise.all(elements.map(async element => {
    const { top, bottom } = element.getBoundingClientRect()
    await expect(top).toBeGreaterThanOrEqual(0)
    await expect(bottom).toBeLessThanOrEqual(innerHeight)
  }))
}

/** 창보다 긴 글은 본문 안에서 움직인다. 제목과 버튼은 늘 보이고, 초점은 본문에 있어 화살표와 End가 바로 먹는다. */
export const Tall: Story = {
  args: {
    trigger: <Button>휴가 규칙</Button>,
    title: '휴가 규칙',
    description: undefined,
    children: <div className="grid gap-3">{paragraphs}</div>,
    footer: <DialogClose><Button variant="primary">읽었어요</Button></DialogClose>,
  },
  play: async ({ canvas }) => {
    const body = () => screen.getByRole('region', { name: '휴가 규칙' })
    await open(canvas, '휴가 규칙', body)
    await expectInWindow(screen.getByRole('heading', { name: '휴가 규칙' }), button('읽었어요'), button('닫기'))
    await expect(body().scrollTop).toBe(0)
    const { outlineStyle, outlineColor } = getComputedStyle(body())
    await expect([outlineStyle, outlineColor]).toEqual(['solid', tokenColor('--focus-ring')])
    await expect(dialog('휴가 규칙').scrollHeight).toBe(dialog('휴가 규칙').clientHeight)
  },
}

/** 본문이 길고 입력란이 끝에 있으면 초점은 본문에 있다. 입력란으로 바로 가면 앞의 글을 건너뛴다. */
export const TallWithControlAtEnd: Story = {
  tags: ['no-screenshot'],
  args: { ...Tall.args, children: <div className="grid gap-3">{paragraphs}<Checkbox label="규칙을 읽었습니다" /></div> },
  play: async ({ canvas }) => {
    const body = () => screen.getByRole('region', { name: '휴가 규칙' })
    const agreed = () => screen.getByRole('checkbox')
    await open(canvas, '휴가 규칙', body)
    await expect(body().scrollTop).toBe(0)
    await userEvent.tab()
    await focused(agreed)
  },
}

/** footer가 없어도 초점은 본문에 있다. */
export const TallWithoutFooter: Story = {
  tags: ['no-screenshot'],
  args: { ...Tall.args, footer: undefined },
  play: ({ canvas }) => open(canvas, '휴가 규칙', () => screen.getByRole('region', { name: '휴가 규칙' })),
}

function Folding(args: DialogProps) {
  const [folded, setFolded] = useState(false)
  return (
    <Dialog {...args} footer={<Button onClick={() => setFolded(!folded)}>{folded ? '펼치기' : '접기'}</Button>}>
      <div className="grid gap-3">{folded ? paragraphs.slice(0, 2) : paragraphs}</div>
    </Dialog>
  )
}

/** 읽던 글이 짧아져도 초점은 그 자리에 남는다. 초점이 body로 떨어지면 화면 낭독기가 뒤의 화면으로 나간다. */
export const BodyShrinks: Story = {
  tags: ['no-screenshot'],
  args: Tall.args,
  render: args => <Folding {...args} />,
  play: async ({ canvas }) => {
    const region = () => screen.getByRole('region', { name: '휴가 규칙' })
    await open(canvas, '휴가 규칙', region)
    const body = region()
    // 앱이 줄인 것처럼 초점을 옮기지 않고 누른다.
    await fireEvent.click(button('접기'))
    await waitFor(() => expect(screen.queryByRole('region', { name: '휴가 규칙' })).not.toBeInTheDocument())
    await expect(body).toHaveFocus()
    await userEvent.tab()
    await focused(() => button('펼치기'))
    // 넘치지 않는 본문에는 Tab이 멈추지 않는다.
    await userEvent.tab()
    await focused(() => button('닫기'))
    await userEvent.tab()
    await focused(() => button('펼치기'))
  },
}

/** 비활성이거나 감춘 입력란은 건너뛰고, 쓸 수 있는 첫 입력란으로 간다. */
export const SkipsUnusable: Story = {
  tags: ['no-screenshot'],
  args: {
    ...Form.args,
    children: (
      <div className="grid gap-4">
        <TextField aria-label="낸 사람" defaultValue="김서연" disabled />
        <Checkbox label="팀 달력에 보이기" disabled />
        <div hidden><TextField aria-label="까닭" /></div>
        <TextField aria-label="휴가 이름" />
      </div>
    ),
  },
  play: ({ canvas }) => open(canvas, '휴가 내기', () => screen.getByRole('textbox', { name: '휴가 이름' })),
}

const LONG = `지난 분기에 낸 휴가를 모두 새 양식으로 옮기고 예전 것은 지울까요? https://pace.example/${'a'.repeat(60)}`

/** 긴 제목은 닫기 버튼 앞에서 줄을 바꾼다. 끊을 곳이 없는 글자도 밖으로 나가지 않는다. */
export const LongTitle: Story = {
  args: { title: LONG },
  play: async ({ canvas }) => {
    await open(canvas, '휴가 지우기', () => dialog(LONG))
    const heading = screen.getByRole('heading', { name: LONG }).getBoundingClientRect()
    const close = button('닫기').getBoundingClientRect()
    await expect(heading.right).toBeLessThanOrEqual(close.left)
    await expect(heading.height).toBeGreaterThan(26)
    await expect(dialog(LONG).scrollWidth).toBe(dialog(LONG).clientWidth)
  },
}

/** 넓은 것은 640px다. footer가 없어도 아래 여백은 같다. */
export const Wide: Story = {
  args: {
    size: 'md',
    trigger: <Button>메모 쓰기</Button>,
    title: '메모',
    description: '이 휴가를 보는 사람 모두에게 보인다.',
    children: <Textarea aria-label="메모" rows={6} placeholder="대신할 사람이 알아야 할 것을 적는다" />,
    footer: undefined,
  },
  play: async ({ canvas }) => {
    await open(canvas, '메모 쓰기', () => screen.getByRole('textbox', { name: '메모' }))
    const frame = dialog('메모').getBoundingClientRect()
    await expect(frame.width).toBe(Math.min(640, innerWidth - 32))
    await expect(frame.bottom - screen.getByRole('textbox').getBoundingClientRect().bottom).toBe(24)
  },
}

function FromMenuItem(args: DialogProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Menu trigger={<Button>더 보기</Button>}>
        <MenuItem icon="trash-2" tone="danger" onSelect={() => setOpen(true)}>지우기</MenuItem>
      </Menu>
      <Dialog {...args} open={open} onOpenChange={setOpen} />
    </>
  )
}

/** 메뉴의 항목으로 열 때는 trigger 없이 open으로 연다. 항목은 사라지고 없으니, 초점은 메뉴를 연 버튼으로 돌아간다. */
export const FromMenu: Story = {
  tags: ['no-screenshot'],
  args: { trigger: undefined },
  render: args => <FromMenuItem {...args} />,
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: '더 보기' }).focus()
    await userEvent.keyboard('{Enter}')
    await focused(() => screen.getByRole('menuitem'))
    await userEvent.keyboard('{Enter}')
    await focused(dialog)
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    await expect(dialog()).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expectClosed(() => canvas.getByRole('button', { name: '더 보기' }))
  },
}

function Rename(args: DialogProps) {
  const [open, setOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  return (
    <>
      <TextField aria-label="휴가 이름" defaultValue="여름휴가" onEnter={() => setOpen(true)} />
      <Dialog {...args} open={open} onOpenChange={next => (next ? setOpen(true) : setAsking(true))}>
        <Textarea aria-label="까닭" defaultValue="날짜가 바뀌어서" />
        <Dialog
          open={asking}
          onOpenChange={setAsking}
          title="적던 것을 버릴까요?"
          footer={(
            <>
              <DialogClose><Button>계속 적기</Button></DialogClose>
              <DialogClose><Button variant="danger" onClick={() => setOpen(false)}>버리기</Button></DialogClose>
            </>
          )}
        />
      </Dialog>
    </>
  )
}

/** trigger가 없으면 초점은 열기 전에 있던 자리로 돌아간다. 닫을지 한 번 더 물을 때는 대화상자 안에 대화상자를 둔다. Esc는 위의 것만 닫는다. */
export const AskBeforeClosing: Story = {
  args: { trigger: undefined, title: '휴가 이름을 바꾸는 까닭', description: undefined, footer: <Button variant="primary">바꾸기</Button> },
  render: args => <Rename {...args} />,
  play: async ({ canvas }) => {
    const reason = () => screen.getByRole('textbox', { name: '까닭' })
    const ask = () => dialog('적던 것을 버릴까요?')
    canvas.getByRole('textbox').focus()
    await userEvent.keyboard('{Enter}')
    await focused(reason)
    await userEvent.keyboard('{Escape}')
    await focused(ask)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('heading', { name: '적던 것을 버릴까요?' })).not.toBeInTheDocument())
    await focused(reason)
    await userEvent.keyboard('{Escape}')
    await focused(ask)
    await userEvent.click(screen.getByRole('button', { name: '버리기' }))
    await expectClosed(() => canvas.getByRole('textbox', { name: '휴가 이름' }))

    await userEvent.keyboard('{Enter}')
    await focused(reason)
    await userEvent.keyboard('{Escape}')
    await focused(ask)
  },
}
