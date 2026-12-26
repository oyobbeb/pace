import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { TextField } from '../text-field/TextField'
import { Tab, TabList, TabPanel, Tabs, type TabsProps } from './Tabs'

const meta = {
  component: Tabs,
  parameters: {
    pace: {
      summary: '같은 것을 보는 방법 몇 가지를 한자리에서 바꿔 가며 보여 준다. 탭을 고르면 내용이 바로 바뀐다.',
      useWhen: '할 일을 목록과 달력으로 보여 주거나, 한 사람의 정보를 갈래로 나눌 때. TabList의 label에는 무엇을 바꾸는지 적는다. defaultValue가 없으면 비활성이 아닌 첫 탭을 고른다. 고른 탭이 없어지거나 비활성이 되어도 그렇게 하고, onValueChange는 부르지 않는다. value를 주면 앱이 준 값을 그대로 따르고, 맞는 탭이 없으면 아무것도 고르지 않는다. 탭과 내용의 자리와 간격은 감싼 요소로 정한다. 감춘 내용은 지우지 않아 적던 글이 남는다. 대신 모든 내용을 처음부터 그리므로, 무거운 내용은 앱이 value를 보고 고른 다음에 넣는다. 탭이 자리보다 많으면 양쪽에 화살표가 생긴다. 마우스로는 화살표를 누르고, 손가락으로는 옆으로 민다.',
      avoidWhen: '다른 화면으로 가는 것은 링크로 만든다. 값을 골라 저장하는 것은 Select로 받는다. 차례대로 해야 하는 일을 나누는 데에는 쓰지 않는다.',
      keyboard: [
        ['Tab', '고른 탭으로 간다. 한 번 더 누르면 내용으로 간다'],
        ['←, →', '앞뒤 탭으로 옮기고 바로 고른다. 끝에서는 반대쪽으로 돈다. 비활성인 탭에는 멈추기만 하고 고르지 않는다'],
        ['Home, End', '첫 탭, 마지막 탭으로 옮기고 바로 고른다'],
        ['Enter, Space', '초점이 있는 탭을 고른다. 고른 탭이 없을 때 쓴다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: {
    onValueChange: fn(),
    children: (
      <>
        <TabList label="할 일 보기">
          <Tab value="list">목록</Tab>
          <Tab value="board">보드</Tab>
          <Tab value="calendar">달력</Tab>
        </TabList>
        <TabPanel value="list">할 일을 급한 것부터 차례로 본다.</TabPanel>
        <TabPanel value="board">할 일을 상태마다 나누어 본다.</TabPanel>
        <TabPanel value="calendar">할 일을 끝낼 날에 놓고 본다.</TabPanel>
      </>
    ),
  },
  decorators: [Story => <div className="grid gap-4 text-ui"><Story /></div>],
} satisfies Meta<typeof Tabs>
export default meta
type Story = StoryObj<typeof meta>

type Canvas = ReturnType<typeof within>

const tab = (canvas: Canvas, name: string) => canvas.getByRole('tab', { name })
const focused = (element: () => Element) => waitFor(() => expect(element()).toHaveFocus())

/** 탭 하나만 골라져 있고, 그 탭의 이름이 붙은 내용만 보인다. 기다리지 않는다. 앞의 내용이 한 프레임이라도 함께 보이면 화면이 튄다. */
async function expectShown(canvas: Canvas, name: string) {
  await expect(canvas.getByRole('tabpanel')).toHaveAccessibleName(name)
  await expect(canvas.getAllByRole('tab', { selected: true })).toEqual([tab(canvas, name)])
}

async function press(canvas: Canvas, key: string, name: string) {
  await userEvent.keyboard(`{${key}}`)
  await focused(() => tab(canvas, name))
}

async function expectRing(element: Element, color: `--${string}` = '--focus-ring') {
  const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(element)
  await expect([outlineStyle, outlineWidth, outlineOffset, outlineColor]).toEqual(['solid', '2px', '2px', tokenColor(color)])
}

/** 목록은 밖으로 나간 것을 자른다. 초점 링은 탭보다 사방 4px 넓다. 스크롤 자리는 정수로 맞춰져 반 픽셀까지 어긋난다. */
const expectWhole = (element: HTMLElement) => waitFor(() => {
  const list = element.closest('[role=tablist]')!.getBoundingClientRect()
  const { left, right, top, bottom } = element.getBoundingClientRect()
  expect(Math.min(left - list.left, list.right - right, top - list.top, list.bottom - bottom)).toBeGreaterThanOrEqual(3.5)
})

export const Keyboard: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole('tablist')).toHaveAccessibleName('할 일 보기')
    await userEvent.tab()
    await focused(() => tab(canvas, '목록'))
    await expectRing(tab(canvas, '목록'))
    for (const [key, name] of [['ArrowRight', '보드'], ['ArrowRight', '달력'], ['ArrowRight', '목록'], ['End', '달력'], ['Home', '목록'], ['ArrowLeft', '달력'], ['ArrowLeft', '보드']] as const) {
      await press(canvas, key, name)
      await expectShown(canvas, name)
    }
    await expect(args.onValueChange).toHaveBeenCalledTimes(7)
    await expect(args.onValueChange).toHaveBeenLastCalledWith('board')
    await userEvent.tab()
    await focused(() => canvas.getByRole('tabpanel', { name: '보드' }))
    await expectRing(canvas.getByRole('tabpanel'))
    await userEvent.tab({ shift: true })
    await focused(() => tab(canvas, '보드'))
    await userEvent.tab()
    await expect(args.onValueChange).toHaveBeenCalledTimes(7)
  },
}

/** 그림은 찍지 않는다. userEvent의 클릭 뒤에는 진짜 마우스와 달리 초점 링이 남는다. */
export const Pointer: Story = {
  tags: ['no-screenshot'],
  play: async ({ canvas, args }) => {
    await userEvent.click(tab(canvas, '목록'))
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await userEvent.click(tab(canvas, '달력'))
    await expectShown(canvas, '달력')
    await userEvent.click(tab(canvas, '달력'))
    await expect(args.onValueChange).toHaveBeenCalledExactlyOnceWith('calendar')
  },
}

/** 한 글자짜리 탭도 24px보다 넓다. 고른 탭은 옆의 탭을 밀지 않는다. */
export const Look: Story = {
  args: {
    defaultValue: 'mine',
    children: (
      <TabList label="누구의 휴가">
        <Tab value="all">전체</Tab>
        <Tab value="mine">나</Tab>
        <Tab value="team">같은 팀</Tab>
        <Tab value="i">i</Tab>
        <Tab value="past" disabled>지난 휴가</Tab>
      </TabList>
    ),
  },
  play: async ({ canvas }) => {
    const ink = (name: string) => {
      const { color, fontSize, fontWeight } = getComputedStyle(tab(canvas, name))
      return [color, fontSize, fontWeight]
    }
    const rects = () => canvas.getAllByRole('tab').map(element => element.getBoundingClientRect().toJSON() as DOMRect)
    await expect(ink('나')).toEqual([tokenColor('--text-primary'), '14px', '500'])
    await expect(ink('전체')).toEqual([tokenColor('--text-secondary'), '14px', '500'])
    await expect(ink('지난 휴가')).toEqual([tokenColor('--text-disabled'), '14px', '500'])
    await expect(getComputedStyle(tab(canvas, '나')).backgroundColor).toBe(tokenColor('--bg-raised'))
    await expect(canvas.getByRole('tablist').parentElement!.getBoundingClientRect().height).toBe(32)
    for (const { width, height } of rects()) {
      await expect(width).toBeGreaterThanOrEqual(24)
      await expect(height).toBe(28)
    }
    await document.fonts.ready
    const before = rects()
    await userEvent.click(tab(canvas, '전체'))
    await expect(tab(canvas, '전체')).toHaveAttribute('aria-selected', 'true')
    await expect(rects()).toEqual(before)
    await userEvent.click(tab(canvas, '나'))
    await expect(tab(canvas, '나')).toHaveAttribute('aria-selected', 'true')
    tab(canvas, '나').blur()
  },
}

/** 비활성인 탭에는 멈춰서 읽어 주지만 고르지는 못한다. 보던 내용은 그대로다. */
export const DisabledTab: Story = {
  args: {
    children: (
      <>
        <TabList label="할 일 보기">
          <Tab value="list">목록</Tab>
          <Tab value="board" disabled>보드</Tab>
          <Tab value="calendar">달력</Tab>
        </TabList>
        <TabPanel value="list">할 일을 급한 것부터 차례로 본다.</TabPanel>
        <TabPanel value="board">할 일을 상태마다 나누어 본다.</TabPanel>
        <TabPanel value="calendar">할 일을 끝낼 날에 놓고 본다.</TabPanel>
      </>
    ),
  },
  play: async ({ canvas, args }) => {
    await userEvent.tab()
    await press(canvas, 'ArrowRight', '보드')
    await expect(tab(canvas, '보드')).toHaveAttribute('aria-disabled', 'true')
    await userEvent.keyboard('{Enter} ')
    await userEvent.click(tab(canvas, '보드'))
    await expectShown(canvas, '목록')
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await press(canvas, 'ArrowRight', '달력')
    await expectShown(canvas, '달력')
    await expect(args.onValueChange).toHaveBeenCalledExactlyOnceWith('calendar')
    await press(canvas, 'ArrowLeft', '보드')
    await expectShown(canvas, '달력')
    await expectRing(tab(canvas, '보드'))
  },
}

const MONTHS = Array.from({ length: 12 }, (_, i) => `${i + 1}월`)

function Year({ value: initial, ...args }: Omit<TabsProps<string>, 'children'>) {
  const [value, setValue] = useState(initial)
  const [months, setMonths] = useState(MONTHS)
  return (
    <>
      <Tabs {...args} value={value} onValueChange={next => { args.onValueChange?.(next); setValue(next) }}>
        <TabList label="달">{months.map(month => <Tab key={month} value={month}>{month}</Tab>)}</TabList>
        {months.map(month => <TabPanel key={month} value={month}>{month}에 쓴 휴가가 없다.</TabPanel>)}
      </Tabs>
      <div className="flex gap-2">
        <Button onClick={() => setValue('12월')}>12월로</Button>
        <Button onClick={() => setMonths(['지난해', ...MONTHS])}>지난해 더하기</Button>
      </div>
    </>
  )
}

const arrows = (canvas: Canvas) => {
  const buttons: HTMLElement[] = canvas.getAllByRole('button', { hidden: true })
  return buttons.filter(button => button.ariaHidden === 'true')
}

/** 자리가 모자라면 목록만 옆으로 움직인다. 화살표는 탭을 보여 줄 뿐 고르지 않는다. 키보드는 화살표에 멈추지 않는다. */
export const ManyTabs: Story = {
  args: { value: '8월', children: null },
  decorators: [Story => <div className="grid w-80 justify-items-start gap-4"><Story /></div>],
  render: args => <Year {...args} />,
  play: async ({ canvas, args }) => {
    const list = canvas.getByRole('tablist')
    const track = list.parentElement!.getBoundingClientRect()
    await expect([track.width, track.height]).toEqual([320, 32])
    await expect(list.scrollHeight).toBe(list.clientHeight)
    await expectWhole(tab(canvas, '8월'))

    const [back, forward] = arrows(canvas) as [HTMLElement, HTMLElement]
    await userEvent.tab()
    await focused(() => tab(canvas, '8월'))
    for (const [key, name] of [['End', '12월'], ['ArrowRight', '1월'], ['ArrowLeft', '12월'], ['Home', '1월']] as const) {
      await press(canvas, key, name)
      await expectWhole(tab(canvas, name))
    }
    await expect(args.onValueChange).toHaveBeenCalledTimes(4)

    const left = () => list.scrollLeft
    await userEvent.click(back)
    await expect(left()).toBe(0)
    for (let clicks = 0; clicks < 6; clicks++) await userEvent.click(forward)
    await expectWhole(tab(canvas, '12월'))
    await expect(tab(canvas, '1월')).toHaveFocus()
    await expect(args.onValueChange).toHaveBeenCalledTimes(4)
    await expectShown(canvas, '1월')
    await userEvent.click(back)
    await userEvent.click(tab(canvas, '6월'))
    await expectWhole(tab(canvas, '6월'))
  },
}

/** 다른 탭에 갔다가 바로 돌아와도 내용이 한 프레임도 비지 않는다. */
export const BackAtOnce: Story = {
  tags: ['no-screenshot'],
  play: async ({ canvas }) => {
    const shown: string[] = []
    for (const name of ['보드', '목록']) {
      tab(canvas, name).click()
      await Promise.resolve()
      shown.push(canvas.getAllByRole('tabpanel').map(panel => panel.textContent).join())
    }
    await expect(shown).toEqual(['할 일을 상태마다 나누어 본다.', '할 일을 급한 것부터 차례로 본다.'])
  },
}

/** 창을 좁혔다가 다시 넓혀 탭이 꼭 맞게 들어가면 화살표는 사라진다. */
export const FitsAgain: Story = {
  tags: ['no-screenshot'],
  play: async ({ canvas }) => {
    const frame = canvas.getByRole('tablist').parentElement!.parentElement!
    const { width } = canvas.getByRole('tablist').parentElement!.getBoundingClientRect()
    frame.style.width = `${width - 20}px`
    await waitFor(() => expect(frame.querySelectorAll('button[aria-hidden]')).toHaveLength(2))
    frame.style.width = `${Math.ceil(width)}px`
    await waitFor(() => expect(frame.querySelectorAll('button[aria-hidden]')).toHaveLength(0))
  },
}

/** 앱이 다른 탭을 고르거나 앞에 탭을 더해도, 글꼴이 늦게 와 탭의 너비가 바뀌어도 고른 탭이 보인다. 목록이 화면 밖에 있어도 페이지는 움직이지 않는다. */
export const ChosenByApp: Story = {
  ...ManyTabs,
  tags: ['no-screenshot'],
  play: async ({ canvas, canvasElement, args }) => {
    await expectWhole(tab(canvas, '8월'))
    await userEvent.click(canvas.getByRole('button', { name: '지난해 더하기' }))
    await expect(tab(canvas, '지난해')).toBeInTheDocument()
    await expectWhole(tab(canvas, '8월'))
    const list = canvas.getByRole('tablist')
    const { scrollWidth } = list
    list.style.letterSpacing = '8px'
    await expect(list.scrollWidth).toBeGreaterThan(scrollWidth + 80)
    await expectWhole(tab(canvas, '8월'))
    list.style.letterSpacing = ''
    canvasElement.style.paddingTop = '200vh'
    try {
      canvas.getByRole('button', { name: '12월로' }).click()
      await waitFor(() => expect(tab(canvas, '12월')).toHaveAttribute('aria-selected', 'true'))
      await expectShown(canvas, '12월')
      await expectWhole(tab(canvas, '12월'))
      await expect(scrollY).toBe(0)
      await expect(args.onValueChange).not.toHaveBeenCalled()
    } finally {
      canvasElement.style.paddingTop = ''
    }
  },
}

/** 브라우저 글자 크기를 두 배로 키운 사람에게도 글자가 잘리지 않고, 이름은 한 줄이다. */
export const LargeText: Story = {
  tags: ['no-screenshot'],
  args: Look.args,
  decorators: [Story => <div className="w-80"><Story /></div>],
  play: async ({ canvas }) => {
    document.documentElement.style.fontSize = '32px'
    try {
      const list = canvas.getByRole('tablist')
      await waitFor(() => expect(arrows(canvas)).toHaveLength(2))
      await expect(list.scrollHeight).toBe(list.clientHeight)
      for (const element of canvas.getAllByRole('tab')) {
        await expect(getComputedStyle(element).lineHeight).toBe('40px')
        await expect(element.clientHeight).toBeGreaterThanOrEqual(40)
        await expect(element.clientHeight).toBeLessThan(80)
        await expect(element.scrollWidth).toBe(element.clientWidth)
      }
      await expectWhole(tab(canvas, '나'))
    } finally {
      document.documentElement.style.fontSize = ''
    }
  },
}

const EVENTS = [
  ['bg-accent', '디자인 검토 회의, 김서연과 박지훈'],
  ['bg-category-1', '결제 오류 대응 회의록 함께 정리하기'],
  ['bg-category-3', '2027년 1분기 제품 계획 발표'],
] as const

/** 얇은 유리 위에서는 초점 링이 한 단계 진하다. 글자는 유리 밖과 같은 색이다. */
export const OnThinGlass: Story = {
  decorators: [Story => (
    <div className="relative w-80">
      <ul className="grid gap-1 text-title-sm">
        {EVENTS.map(([color, title]) => <li key={title} className={`rounded-sm px-3 py-1 text-on-accent ${color}`}>{title}</li>)}
      </ul>
      <div className="glass-thin absolute top-3 left-3 rounded-floating-bar p-1.5"><Story /></div>
    </div>
  )],
  args: {
    children: (
      <TabList label="할 일 보기">
        <Tab value="list">목록</Tab>
        <Tab value="board">보드</Tab>
        <Tab value="calendar">달력</Tab>
      </TabList>
    ),
  },
  play: async ({ canvas }) => {
    await userEvent.tab()
    await press(canvas, 'ArrowRight', '보드')
    await expectRing(tab(canvas, '보드'), '--glass-focus-ring-thin')
    await expect(getComputedStyle(tab(canvas, '보드')).color).toBe(tokenColor('--text-primary'))
    await expect(getComputedStyle(tab(canvas, '목록')).color).toBe(tokenColor('--text-secondary'))
  },
}

/** 적던 글은 다른 탭에 다녀와도 남는다. 감춘 입력란에는 Tab으로 가지 못한다. */
export const KeepsInput: Story = {
  args: {
    children: (
      <>
        <TabList label="휴가 신청서">
          <Tab value="when">날짜</Tab>
          <Tab value="why">까닭</Tab>
        </TabList>
        <TabPanel value="when"><TextField aria-label="쉬는 날" /></TabPanel>
        <TabPanel value="why"><TextField aria-label="쉬는 까닭" /></TabPanel>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: '쉬는 날' }), '1월 5일')
    await userEvent.click(tab(canvas, '까닭'))
    await expectShown(canvas, '까닭')
    await expect(canvas.queryByRole('textbox', { name: '쉬는 날' })).not.toBeInTheDocument()
    await userEvent.tab()
    await focused(() => canvas.getByRole('tabpanel', { name: '까닭' }))
    await userEvent.tab()
    await focused(() => canvas.getByRole('textbox', { name: '쉬는 까닭' }))
    await userEvent.click(tab(canvas, '날짜'))
    await expectShown(canvas, '날짜')
    await expect(canvas.getByRole('textbox', { name: '쉬는 날' })).toHaveValue('1월 5일')
  },
}

/** defaultValue가 없으면 비활성이 아닌 첫 탭을 고른다. 빈 화면으로 시작하지 않는다. */
export const NoDefault: Story = {
  tags: ['no-screenshot'],
  args: {
    children: (
      <>
        <TabList label="할 일 보기">
          <Tab value="list" disabled>목록</Tab>
          <Tab value="board">보드</Tab>
          <Tab value="calendar">달력</Tab>
        </TabList>
        <TabPanel value="list">할 일을 급한 것부터 차례로 본다.</TabPanel>
        <TabPanel value="board">할 일을 상태마다 나누어 본다.</TabPanel>
        <TabPanel value="calendar">할 일을 끝낼 날에 놓고 본다.</TabPanel>
      </>
    ),
  },
  play: async ({ canvas, args }) => {
    await expectShown(canvas, '보드')
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await userEvent.tab()
    await focused(() => tab(canvas, '보드'))
  },
}

/** 지운 보기의 주소로 들어온 때처럼 value에 맞는 탭이 없으면 아무것도 고르지 않는다. Tab으로 지나가기만 해서는 고르지 않는다. */
export const UnknownValue: Story = {
  args: { value: 'gone' },
  play: async ({ canvas, args }) => {
    await expect(canvas.queryByRole('tab', { selected: true })).not.toBeInTheDocument()
    await expect(canvas.queryByRole('tabpanel')).not.toBeInTheDocument()
    await userEvent.tab()
    await focused(() => tab(canvas, '목록'))
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await userEvent.keyboard('{Enter}')
    await expect(args.onValueChange).toHaveBeenCalledExactlyOnceWith('list')
  },
}

function Shrinking(props: Pick<TabsProps<string>, 'value' | 'defaultValue' | 'onValueChange'>) {
  const [board, setBoard] = useState<'on' | 'disabled' | 'gone'>('on')
  return (
    <div className="grid justify-items-start gap-2">
      <Tabs {...props}>
        <TabList label="할 일 보기">
          <Tab value="received" disabled>받은 일</Tab>
          <Tab value="list">목록</Tab>
          {board !== 'gone' && <Tab value="board" disabled={board === 'disabled'}>보드</Tab>}
        </TabList>
        <TabPanel value="list">할 일을 급한 것부터 차례로 본다.</TabPanel>
        {board !== 'gone' && <TabPanel value="board">할 일을 상태마다 나누어 본다.</TabPanel>}
      </Tabs>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setBoard('disabled')}>보드 끄기</Button>
        <Button size="sm" onClick={() => setBoard('gone')}>보드 없애기</Button>
      </div>
    </div>
  )
}

/** 고른 탭이 비활성이 되거나 없어지면 비활성이 아닌 첫 탭이 열린다. 사람이 고른 것이 아니라 onValueChange는 부르지 않는다. value를 주면 앱이 바꿀 때까지 그대로다. */
export const ChosenGoesAway: Story = {
  render: ({ onValueChange }) => (
    <div className="grid gap-8">
      <Shrinking defaultValue="board" onValueChange={onValueChange} />
      <Shrinking defaultValue="board" onValueChange={onValueChange} />
      <Shrinking value="board" onValueChange={onValueChange} />
    </div>
  ),
  play: async ({ canvas, args }) => {
    const chosen = () => canvas.getAllByRole('tab', { selected: true }).map(element => element.textContent)
    const click = (how: string, index: number) => userEvent.click(canvas.getAllByRole('button', { name: how })[index]!)
    await expect(chosen()).toEqual(['보드', '보드', '보드'])
    await click('보드 끄기', 0)
    await click('보드 없애기', 1)
    await click('보드 끄기', 2)
    await expect(chosen()).toEqual(['목록', '목록', '보드'])
    await expect(canvas.getAllByRole('tabpanel')).toHaveLength(3)
    await expect(canvas.getAllByRole('tabpanel', { name: '목록' })).toHaveLength(2)
    await expect(canvas.getByRole('tabpanel', { name: '보드' })).toBeVisible()
    await expect(args.onValueChange).not.toHaveBeenCalled()
  },
}

const onInnerChange = fn()

/** 안의 탭과 밖의 탭은 값이 같아도 서로 모른다. */
export const Nested: Story = {
  args: {
    children: (
      <>
        <TabList label="사람">
          <Tab value="first">김서연</Tab>
          <Tab value="second">박지훈</Tab>
        </TabList>
        <TabPanel value="first">
          <div className="grid gap-4">
            <Tabs onValueChange={onInnerChange}>
              <TabList label="김서연의 정보">
                <Tab value="first">할 일</Tab>
                <Tab value="second">휴가</Tab>
              </TabList>
              <TabPanel value="first">맡은 일이 없다.</TabPanel>
              <TabPanel value="second">남은 휴가는 사흘이다.</TabPanel>
            </Tabs>
          </div>
        </TabPanel>
        <TabPanel value="second">아직 아무것도 적지 않았다.</TabPanel>
      </>
    ),
  },
  play: async ({ canvas, canvasElement, args }) => {
    onInnerChange.mockClear()
    tab(canvas, '할 일').focus()
    await press(canvas, 'ArrowRight', '휴가')
    await press(canvas, 'ArrowRight', '할 일')
    await press(canvas, 'End', '휴가')
    await expect(onInnerChange.mock.calls).toEqual([['second'], ['first'], ['second']])
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await expect(canvas.getAllByRole('tabpanel').map(panel => panel.getAttribute('aria-labelledby')))
      .toEqual([tab(canvas, '김서연').id, tab(canvas, '휴가').id])

    tab(canvas, '김서연').focus()
    await press(canvas, 'ArrowRight', '박지훈')
    await expectShown(canvas, '박지훈')
    await press(canvas, 'ArrowLeft', '김서연')
    await expect(tab(canvas, '휴가')).toHaveAttribute('aria-selected', 'true')
    await expect(onInnerChange).toHaveBeenCalledTimes(3)
    const ids = Array.from(canvasElement.querySelectorAll('[id]'), ({ id }) => id)
    await expect(new Set(ids).size).toBe(ids.length)
  },
}
