import type { Meta, StoryObj } from '@storybook/react-vite'
import { Component, type ReactNode, useEffect, useRef, useState } from 'react'
import { expect, fireEvent, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { motionEnded, tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { Dialog, DialogClose } from '../dialog/Dialog'
import { Popover } from '../popover/Popover'
import { TextField } from '../text-field/TextField'
import { type ToastOptions, ToastProvider, useToast } from './Toast'

const undo = fn()

const copied: ToastOptions = { message: '링크를 복사했어요' }
const deleted: ToastOptions = { message: '휴가를 지웠어요', tone: 'success', action: { label: '실행 취소', onSelect: undo } }
const failed: ToastOptions = { message: '저장하지 못했어요. 인터넷 연결을 확인해 주세요', tone: 'danger' }

/** 누르면 그 토스트를 띄우는 버튼들 */
function Buttons({ toasts }: { toasts: Record<string, ToastOptions> }) {
  const { show } = useToast()
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(toasts).map(([name, toast]) => <Button key={name} onClick={() => show(toast)}>{name}</Button>)}
    </div>
  )
}

/** 화면 낭독기에 들릴 글. live 영역에 새로 들어온 글만 읽힌다. */
let heard: string[] = []

const meta = {
  component: ToastProvider,
  parameters: {
    pace: {
      summary: '방금 한 일이 되었는지 안 되었는지를 화면 아래에 한 문장으로 알린다. 초점은 옮기지 않고, 화면 낭독기는 그 문장만 한 번 읽는다. 5초 뒤에, 버튼이 있으면 10초 뒤에 사라지고, danger는 닫을 때까지 남는다. 마우스나 초점이 토스트에 있는 동안과 창이 초점을 잃은 동안에는 시간이 가지 않는다. 한 번에 둘까지 보인다. 셋째가 오면 가장 오래된 것이 가려졌다가, 자리가 나면 다시 보인다. 가려진 동안에도 시간은 가서, 그사이 다 되면 돌아오지 않는다. danger는 시간이 다 되는 일이 없어 반드시 돌아온다. 마우스나 초점이 가 있는 것은 오래되었어도 가리지 않는다.',
      useWhen: '한 일의 결과가 화면에 드러나지 않거나, 바로 되돌릴 수 있게 할 때. 앱 전체를 ToastProvider로 한 번 감싸고, 알릴 곳에서 useToast의 show를 부른다. 올리기가 끝났을 때처럼 앱이 먼저 닫을 일이 있으면 show가 돌려준 함수를 부른다. 안 되었을 때는 danger로 하고, 할 수 있는 일을 글에 적는다.',
      avoidWhen: '답을 들어야 하면 Dialog를, 입력란이 틀렸으면 Field의 error를 쓴다. danger가 아닌 토스트는 못 보고 지나갈 수 있으니, 꼭 알아야 하는 내용은 화면에도 남긴다.',
      keyboard: [
        ['F6', '토스트가 모인 곳으로 간다. 다시 누르면 있던 자리로 돌아간다'],
        ['Tab', '토스트, 그 안의 버튼, 다음 토스트로 간다'],
        ['Enter, Space', '버튼을 누른다. 토스트가 닫히고 초점은 다음 토스트로, 없으면 있던 자리로 간다'],
        ['Esc', '초점이 있는 토스트를 닫는다. 뒤의 대화상자와 팝오버는 그대로 있다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { children: <Buttons toasts={{ '링크 복사': copied }} /> },
  beforeEach: () => {
    undo.mockClear()
    const spoken: string[] = heard = []
    const observer = new MutationObserver(records => {
      for (const { target, addedNodes } of records) {
        const live = (target as Element).closest('[aria-live]')?.getAttribute('aria-live')
        if (live && live !== 'off') spoken.push(...Array.from(addedNodes, node => `${live}: ${node.textContent}`))
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  },
} satisfies Meta<typeof ToastProvider>
export default meta
type Story = StoryObj<typeof meta>

type Canvas = ReturnType<typeof within>

const toast = ({ message }: ToastOptions) => screen.getByRole('dialog', { name: message })
const inToast = (options: ToastOptions, name: string) => within(toast(options)).getByRole('button', { name })
const focused = (element: () => Element) => waitFor(() => expect(element()).toHaveFocus())
const gone = (options: ToastOptions) => waitFor(() => expect(screen.queryByText(options.message)).not.toBeInTheDocument())

/** 창이 초점을 잃은 것처럼 해 시계를 세운다. 돌고 있으면 그림이 찍는 때에 따라 달라진다. */
const stopClock = () => fireEvent.blur(window)

async function press(canvas: Canvas, name: string) {
  await userEvent.click(canvas.getByRole('button', { name }))
  stopClock()
  await motionEnded()
}

export const Neutral: Story = {
  play: async ({ canvas }) => {
    await press(canvas, '링크 복사')
    await expect(canvas.getByRole('button', { name: '링크 복사' })).toHaveFocus()
    await waitFor(() => expect(heard).toEqual([`polite: ${copied.message}`]))
    // 읽힌 글은 지워져 토스트에만 남는다.
    await waitFor(() => expect(screen.getAllByText(copied.message)).toHaveLength(1))

    const { left, right, bottom, height } = toast(copied).getBoundingClientRect()
    await expect(height).toBe(44)
    await expect(bottom).toBe(innerHeight - 16)
    await expect((left + right) / 2).toBeCloseTo(document.documentElement.clientWidth / 2, 0)
    const close = inToast(copied, '닫기').getBoundingClientRect()
    await expect([close.width, close.height, right - close.right, close.top - (bottom - height)]).toEqual([32, 32, 6, 6])
  },
}

/** 되돌리는 일은 두 번 눌러도 한 번만 일어난다. */
export const Undo: Story = {
  args: { children: <Buttons toasts={{ '휴가 지우기': deleted }} /> },
  play: async ({ canvas }) => {
    await press(canvas, '휴가 지우기')
    // 버튼의 이름은 섞이지 않는다.
    await waitFor(() => expect(heard).toEqual([`polite: ${deleted.message}`]))
    await userEvent.dblClick(inToast(deleted, '실행 취소'))
    await gone(deleted)
    await expect(undo).toHaveBeenCalledOnce()
    await expect(canvas.getByRole('button', { name: '휴가 지우기' })).toHaveFocus()

    await press(canvas, '휴가 지우기')
    await expect(inToast(deleted, '실행 취소').getBoundingClientRect().height).toBe(32)
    await expect(getComputedStyle(toast(deleted).querySelector('svg')!).color).toBe(tokenColor('--status-success-text'))
  },
}

/** 읽던 것을 끊고 바로 읽힌다. 스스로 사라지지 않아 닫기 버튼이 있다. */
export const Danger: Story = {
  args: { children: <Buttons toasts={{ '저장': failed }} /> },
  play: async ({ canvas }) => {
    await press(canvas, '저장')
    await waitFor(() => expect(heard).toEqual([`assertive: ${failed.message}`]))
    await userEvent.click(inToast(failed, '닫기'))
    await gone(failed)
    await expect(canvas.getByRole('button', { name: '저장' })).toHaveFocus()

    await press(canvas, '저장')
    await expect(getComputedStyle(toast(failed).querySelector('svg')!).color).toBe(tokenColor('--status-danger-text'))
    await expect(getComputedStyle(screen.getAllByText(failed.message).at(-1)!).color).toBe(tokenColor('--text-primary'))
  },
}

export const Keyboard: Story = {
  args: { children: <Buttons toasts={{ '휴가 지우기': deleted }} /> },
  play: async ({ canvas }) => {
    const opener = () => canvas.getByRole('button', { name: '휴가 지우기' })
    const list = () => screen.getByRole('region', { name: '알림' })
    const walkTo = async (...stops: (() => Element)[]) => {
      await userEvent.keyboard('{F6}')
      await focused(list)
      for (const stop of stops) {
        await userEvent.tab()
        await focused(stop)
      }
    }
    opener().focus()
    await userEvent.keyboard('{Enter}')
    await motionEnded()
    await walkTo()
    await userEvent.keyboard('{F6}')
    await focused(opener)

    await walkTo(() => toast(deleted), () => inToast(deleted, '실행 취소'))
    await userEvent.keyboard('{Enter}')
    await focused(opener)
    await gone(deleted)
    await expect(undo).toHaveBeenCalledOnce()

    await userEvent.keyboard('{Enter}')
    await walkTo(() => toast(deleted), () => inToast(deleted, '실행 취소'), () => inToast(deleted, '닫기'))
    await userEvent.keyboard(' ')
    await focused(opener)
    await gone(deleted)

    await userEvent.keyboard('{Enter}')
    await walkTo(() => toast(deleted))
    await userEvent.keyboard('{Escape}')
    await focused(opener)
    await gone(deleted)
    await expect(undo).toHaveBeenCalledOnce()

    // 초점이 있는 동안에는 시계가 서 있다.
    await userEvent.keyboard('{Enter}')
    await walkTo(() => toast(deleted))
    const { outlineWidth, outlineColor } = getComputedStyle(toast(deleted).firstElementChild!)
    await expect([outlineWidth, outlineColor]).toEqual(['2px', tokenColor('--focus-ring')])
  },
}

const three = { '저장': failed, '휴가 지우기': deleted, '링크 복사': copied }

/** 둘만 보인다. 밀려난 danger는 자리가 나면 돌아오고, 다시 읽히지는 않는다. */
export const ThirdHidesOldest: Story = {
  args: { children: <Buttons toasts={three} /> },
  play: async ({ canvas }) => {
    for (const name of Object.keys(three)) await press(canvas, name)
    await expect(screen.getAllByRole('dialog')).toEqual([toast(copied), toast(deleted)])
    await expect(toast(deleted).getBoundingClientRect().top - toast(copied).getBoundingClientRect().bottom).toBe(8)
    // 초점을 옮기지 않고 누른다.
    await fireEvent.click(inToast(copied, '닫기'))
    await waitFor(() => expect(screen.getAllByRole('dialog')).toEqual([toast(deleted), toast(failed)]))
    await expect(heard).toEqual([`assertive: ${failed.message}`, `polite: ${deleted.message}`, `polite: ${copied.message}`])
  },
}

/** 초점이 있는 토스트는 오래되었어도 가려지지 않는다. 가리면 초점이 사라진다. */
export const KeepsTheOneInUse: Story = {
  tags: ['no-screenshot'],
  args: { children: <Buttons toasts={three} /> },
  play: async ({ canvas }) => {
    await press(canvas, '저장')
    await userEvent.keyboard('{F6}')
    await userEvent.tab()
    await userEvent.tab()
    await focused(() => inToast(failed, '닫기'))
    // 초점을 옮기지 않고 누른다.
    await fireEvent.click(canvas.getByRole('button', { name: '휴가 지우기' }))
    await fireEvent.click(canvas.getByRole('button', { name: '링크 복사' }))
    await expect(screen.getAllByRole('dialog')).toEqual([toast(copied), toast(failed)])
    await expect(inToast(failed, '닫기')).toHaveFocus()
    // 닫으면 초점은 남은 토스트로, 마지막까지 닫으면 있던 자리로 간다.
    await userEvent.keyboard('{Enter}')
    await focused(() => toast(copied))
    await waitFor(() => expect(screen.getAllByRole('dialog')).toEqual([toast(copied), toast(deleted)]))
    await userEvent.keyboard('{Escape}')
    await focused(() => toast(deleted))
    await userEvent.keyboard('{Escape}')
    await focused(() => canvas.getByRole('button', { name: '저장' }))

    // 몇 개가 더 와도 그대로다.
    await press(canvas, '저장')
    await userEvent.keyboard('{F6}')
    await userEvent.tab()
    await focused(() => toast(failed))
    for (let i = 0; i < 4; i++) await fireEvent.click(canvas.getByRole('button', { name: '링크 복사' }))
    await expect(screen.getAllByRole('dialog')).toEqual([toast(copied), toast(failed)])
    await expect(toast(failed)).toHaveFocus()
  },
}

/** 대화상자가 열려 있어도 토스트는 어두운 층 위에 있고, 화면 낭독기와 키보드가 닿는다. 마우스는 tests/toast.spec.ts가 본다. */
export const OverDialog: Story = {
  args: {
    children: (
      <Dialog
        trigger={<Button>휴가 고치기</Button>}
        title="휴가 고치기"
        description="고친 내용은 팀 달력에 바로 보여요."
        footer={<DialogClose><Button>끝내기</Button></DialogClose>}
      >
        <Buttons toasts={{ '메모 지우기': { ...deleted, message: '메모를 지웠어요' }, '저장': failed }} />
      </Dialog>
    ),
  },
  play: async ({ canvas }) => {
    const memo = { message: '메모를 지웠어요' }
    const dialog = () => screen.getByRole('dialog', { name: '휴가 고치기' })
    await userEvent.click(canvas.getByRole('button', { name: '휴가 고치기' }))
    await motionEnded()
    const opener = () => within(dialog()).getByRole('button', { name: '메모 지우기' })
    await press(within(dialog()), '메모 지우기')
    await waitFor(() => expect(heard).toEqual([`polite: ${memo.message}`]))

    for (const key of ['{Escape}', '{Tab}{Enter}']) {
      await userEvent.keyboard('{F6}')
      await userEvent.tab()
      await focused(() => toast(memo))
      await userEvent.keyboard(key)
      await focused(opener)
      await gone(memo)
      await expect(dialog()).toBeVisible()
      await press(within(dialog()), '메모 지우기')
    }
    await expect(undo).toHaveBeenCalledOnce()
    await press(within(dialog()), '저장')
  },
}

const filter = (
  <Popover trigger={<Button>거르기</Button>} title="거르기">
    <div className="grid gap-3">
      <TextField aria-label="찾을 이름" />
      <Buttons toasts={{ '거르기 지우기': { ...deleted, message: '거르기를 지웠어요' } }} />
    </div>
  </Popover>
)

/** 팝오버는 밖을 누르면 닫히지만, 토스트는 밖으로 치지 않는다. 적던 글이 남고, 토스트가 닫히면 초점이 팝오버 안으로 돌아온다. 마우스는 tests/toast.spec.ts가 본다. */
export const OverPopover: Story = {
  args: { children: filter },
  play: async ({ canvas }) => {
    const cleared = { message: '거르기를 지웠어요' }
    const popover = () => screen.getByRole('dialog', { name: '거르기' })
    const input = () => within(popover()).getByRole('textbox', { name: '찾을 이름' })
    const opener = () => within(popover()).getByRole('button', { name: '거르기 지우기' })
    await userEvent.click(canvas.getByRole('button', { name: '거르기' }))
    await motionEnded()
    await userEvent.type(input(), '김서연')

    for (const key of ['{Escape}', '{Tab}{Enter}']) {
      await press(within(popover()), '거르기 지우기')
      await userEvent.keyboard('{F6}')
      await userEvent.tab()
      await focused(() => toast(cleared))
      await userEvent.keyboard(key)
      await focused(opener)
      await gone(cleared)
      await expect(input()).toHaveValue('김서연')
    }
    // 토스트에 다녀온 다음에도 팝오버는 늘 하던 대로 닫힌다.
    await userEvent.keyboard('{Escape}')
    await focused(() => canvas.getByRole('button', { name: '거르기' }))
    await userEvent.click(canvas.getByRole('button', { name: '거르기' }))
    await motionEnded()
    await press(within(popover()), '거르기 지우기')
  },
}

/** 대화상자 안의 팝오버도 같다. */
export const OverPopoverInDialog: Story = {
  tags: ['no-screenshot'],
  args: { children: <Dialog trigger={<Button>휴가 보기</Button>} title="휴가 보기">{filter}</Dialog> },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: '휴가 보기' }))
    await motionEnded()
    await OverPopover.play!({ canvas: within(screen.getByRole('dialog', { name: '휴가 보기' })) } as unknown as Parameters<NonNullable<Story['play']>>[0])
  },
}

function Uploads() {
  const { show } = useToast()
  const close = useRef<Record<string, () => void>>({})
  const names = ['계약서', '영수증']
  return (
    <div className="flex flex-wrap gap-2">
      {names.map(name => <Button key={name} onClick={() => { close.current[name] = show({ message: `${name} 올리는 중`, tone: 'danger' }) }}>{name} 올리기</Button>)}
      {names.map(name => <Button key={name} onClick={() => close.current[name]!()}>{name} 끝내기</Button>)}
    </div>
  )
}

/** show가 돌려준 함수는 그 토스트만 닫는다. 두 번 부르거나 이미 닫힌 다음에 부르면 아무 일도 없다. 초점은 닫히는 토스트에 있을 때만 옮긴다. */
export const ClosedByApp: Story = {
  tags: ['no-screenshot'],
  args: { children: <Uploads /> },
  play: async ({ canvas }) => {
    const [contract, receipt] = [{ message: '계약서 올리는 중' }, { message: '영수증 올리는 중' }]
    // 앱이 부른 것처럼 초점을 옮기지 않고 누른다.
    const finish = (name: string) => fireEvent.click(canvas.getByRole('button', { name: `${name} 끝내기` }))
    await press(canvas, '영수증 올리기')
    await press(canvas, '계약서 올리기')
    // Tab으로 온 초점은 Base UI가 돌려보내지 않는다.
    canvas.getByRole('button', { name: '계약서 올리기' }).focus()
    for (let stops = 0; stops < 5; stops++) await userEvent.tab()
    await focused(() => inToast(contract, '닫기'))

    await finish('영수증')
    await expect(inToast(contract, '닫기')).toHaveFocus()
    await finish('영수증')
    await expect(inToast(contract, '닫기')).toHaveFocus()
    await gone(receipt)
    await finish('영수증')
    await expect(inToast(contract, '닫기')).toHaveFocus()

    await finish('계약서')
    await focused(() => canvas.getByRole('button', { name: '영수증 끝내기' }))
    await gone(contract)
    await finish('계약서')
    await expect(canvas.getByRole('button', { name: '영수증 끝내기' })).toHaveFocus()
  },
}

const long: ToastOptions = { ...deleted, message: `지난 분기에 낸 휴가를 모두 새 양식으로 옮기고 예전 것은 지웠어요. ${'a'.repeat(300)}` }

/** 긴 글은 줄을 바꾸고, 끊을 곳이 없는 글자도 토스트 밖으로 나가지 않는다. 버튼은 줄지도 줄을 바꾸지도 않는다. */
export const LongMessage: Story = {
  args: { children: <Buttons toasts={{ '모두 옮기기': long }} /> },
  play: async ({ canvas }) => {
    await press(canvas, '모두 옮기기')
    const frame = toast(long)
    await expect(frame.getBoundingClientRect().width).toBe(Math.min(440, innerWidth - 32))
    await expect(frame.scrollWidth).toBe(frame.clientWidth)
    await expect(inToast(long, '실행 취소').getBoundingClientRect().height).toBe(32)
  },
}

function Leaving() {
  const { show } = useToast()
  const [here, setHere] = useState(true)
  return here ? <Button onClick={() => { show(copied); show(copied); setHere(false) }}>복사하고 떠나기</Button> : <p>떠났다</p>
}

/** 같은 글을 잇달아 띄우면 둘 다 뜬다. 띄운 컴포넌트가 바로 사라져도 토스트는 남는다. */
export const TwiceThenUnmount: Story = {
  tags: ['no-screenshot'],
  args: { children: <Leaving /> },
  play: async ({ canvas }) => {
    await press(canvas, '복사하고 떠나기')
    await expect(canvas.getByText('떠났다')).toBeVisible()
    await expect(screen.getAllByRole('dialog', { name: copied.message })).toHaveLength(2)
    await waitFor(() => expect(heard).toEqual([`polite: ${copied.message}`, `polite: ${copied.message}`]))
  },
}

const greeted = fn()

function Greeting() {
  const { show } = useToast()
  const [count, setCount] = useState(0)
  useEffect(() => {
    greeted()
    show(copied)
  }, [show])
  return <Button onClick={() => setCount(count + 1)}>{count}번 그렸다</Button>
}

/** 효과에서 띄워도 한 번만 뜬다. show가 그릴 때마다 바뀌면 효과가 끝없이 돈다. */
export const FromEffect: Story = {
  tags: ['no-screenshot'],
  args: { children: <Greeting /> },
  play: async ({ canvas }) => {
    await waitFor(() => expect(toast(copied)).toBeVisible())
    greeted.mockClear()
    await userEvent.click(canvas.getByRole('button', { name: '0번 그렸다' }))
    await expect(canvas.getByRole('button', { name: '1번 그렸다' })).toBeVisible()
    await expect(greeted).not.toHaveBeenCalled()
    await expect(screen.getAllByRole('dialog')).toHaveLength(1)
  },
}

class Caught extends Component<{ children: ReactNode }, { message?: string }> {
  override state: { message?: string } = {}
  static getDerivedStateFromError = ({ message }: Error) => ({ message })
  override render = () => this.state.message ?? this.props.children
}

/** ToastProvider를 빠뜨리면 무엇이 없는지 바로 알린다. */
export const OutsideProvider: Story = {
  tags: ['no-screenshot'],
  render: args => <Caught>{args.children}</Caught>,
  play: async ({ canvas }) => {
    await expect(canvas.getByText('useToast는 ToastProvider 안에서만 쓸 수 있다')).toBeVisible()
  },
}
