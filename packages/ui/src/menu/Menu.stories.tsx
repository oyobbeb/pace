import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fireEvent, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { expectRowInk, motionEnded, tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { Menu, MenuItem, MenuSeparator } from './Menu'

const onSelect = fn()

const meta = {
  component: Menu,
  parameters: {
    pace: {
      summary: '버튼을 누르면 그 옆에 할 일 목록을 띄운다. 항목을 고르면 일이 일어나고 메뉴는 닫힌다.',
      useWhen: '한 대상에 할 수 있는 일이 여럿이고, 늘 보여 줄 만큼 자주 쓰지는 않을 때. 되돌리기 어려운 일은 danger로 하고 맨 아래에 따로 둔다.',
      avoidWhen: '값을 하나 고를 때는 Select를, 글이나 입력란을 띄울 때는 Popover를 쓴다.',
      keyboard: [
        ['Enter, Space, ↓', '메뉴를 열고 첫 항목으로 간다'],
        ['↑, ↓', '앞뒤 항목으로 옮긴다. 끝에서는 반대쪽으로 돈다'],
        ['Home, End', '첫 항목, 마지막 항목으로 간다'],
        ['글자', '그 글자로 시작하는 항목으로 간다'],
        ['Enter, Space', '고른 항목을 실행하고 닫는다. 꺼진 항목에서는 아무 일도 없다'],
        ['Esc', '실행하지 않고 닫는다. 초점은 버튼으로 돌아간다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: {
    trigger: <Button>더 보기</Button>,
    children: (
      <>
        <MenuItem icon="pencil" shortcut="F2" onSelect={onSelect}>이름 바꾸기</MenuItem>
        <MenuItem icon="copy" shortcut="⌘D" onSelect={onSelect}>복제</MenuItem>
        <MenuSeparator />
        <MenuItem icon="trash-2" shortcut="⌫" tone="danger" onSelect={onSelect}>삭제</MenuItem>
      </>
    ),
  },
  beforeEach: () => { onSelect.mockClear() },
} satisfies Meta<typeof Menu>
export default meta
type Story = StoryObj<typeof meta>

type Canvas = ReturnType<typeof within>

const item = (name: string | RegExp) => screen.getByRole('menuitem', { name })

/** 키를 누른 다음에는 초점을 기다린다. data-highlighted만 기다리면 메뉴가 열리는 중에 첫 항목으로 되돌아간다. */
const focused = (element: () => Element) => waitFor(() => expect(element()).toHaveFocus())

async function openWithKeyboard(canvas: Canvas, first: string | RegExp) {
  canvas.getByRole('button', { name: '더 보기' }).focus()
  await userEvent.keyboard('{Enter}')
  await focused(() => item(first))
  await motionEnded()
}

async function expectClosed(canvas: Canvas) {
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  await focused(() => canvas.getByRole('button', { name: '더 보기' }))
}

export const Keyboard: Story = {
  play: async ({ canvas }) => {
    await openWithKeyboard(canvas, /이름 바꾸기/)
    await userEvent.keyboard('{ArrowDown}')
    await focused(() => item(/복제/))
    await expectRowInk(item(/복제/))
    const { outlineWidth, outlineOffset, outlineColor } = getComputedStyle(item(/복제/))
    await expect([outlineWidth, outlineOffset, outlineColor]).toEqual(['2px', '-2px', tokenColor('--focus-ring')])
    await userEvent.keyboard('{Enter}')
    await expect(onSelect).toHaveBeenCalledTimes(1)
    await expectClosed(canvas)
  },
}

export const Pointer: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: '더 보기' }))
    // 마우스로 열면 초점이 popup에 온다. 그때 보이는 윤곽선은 브라우저 기본 링(auto)이 아니라 유리의 것이어야 한다.
    await focused(() => screen.getByRole('menu'))
    const style = getComputedStyle(screen.getByRole('menu'))
    await expect(style.outlineStyle).toBe('solid')
    // 유리의 blur까지 움직이면 프레임마다 뒤를 다시 흐려야 한다. Base UI가 첫 프레임에는 움직임을 끄므로 기다린다.
    await waitFor(() => expect(style.transitionProperty).toBe('opacity, scale'))
    // WebKit에서 Base UI는 움직인 거리가 0인 이벤트를 무시한다. userEvent.hover가 만드는 이벤트가 그렇다.
    await fireEvent.mouseMove(item(/복제/), { movementY: 1 })
    await waitFor(() => expect(item(/복제/)).toHaveAttribute('data-highlighted'))
    await expectRowInk(item(/복제/))
  },
}

export const Escape: Story = {
  play: async ({ canvas }) => {
    await openWithKeyboard(canvas, /이름 바꾸기/)
    await userEvent.keyboard('{Escape}')
    await expectClosed(canvas)
    await expect(onSelect).not.toHaveBeenCalled()
  },
}

/** 한글 자판은 낱자를 키마다 따로 보낸다. 이름에 값을 끼워 넣은 항목도 똑같이 찾는다. */
export const Typing: Story = {
  tags: ['no-screenshot'],
  args: {
    children: (
      <>
        <MenuItem onSelect={onSelect}>이름 바꾸기</MenuItem>
        <MenuItem onSelect={onSelect}>{'김서연'}에게 보내기</MenuItem>
        <MenuItem onSelect={onSelect}>{3}명 모두 삭제</MenuItem>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await openWithKeyboard(canvas, /이름 바꾸기/)
    await userEvent.keyboard('ㄱㅣㅁ')
    await focused(() => item(/보내기/))
    await userEvent.keyboard('{Home}')
    await focused(() => item(/이름 바꾸기/))
    // 앞에 친 글자와 이어지지 않을 만큼 기다린다.
    await new Promise(resolve => setTimeout(resolve, 600))
    await userEvent.keyboard('3ㅁㅕ')
    await focused(() => item(/삭제/))
    await expect(onSelect).not.toHaveBeenCalled()
  },
}

export const Danger: Story = {
  play: async ({ canvas }) => {
    await openWithKeyboard(canvas, /이름 바꾸기/)
    await userEvent.keyboard('{End}')
    await focused(() => item(/삭제/))
    const { backgroundColor, color } = getComputedStyle(item(/삭제/))
    await expect(backgroundColor).toBe(tokenColor('--status-danger-subtle'))
    await expect(color).toBe(tokenColor('--status-danger-text'))
    await expectRowInk(item(/삭제/))
  },
}

export const DisabledItem: Story = {
  args: {
    children: (
      <>
        <MenuItem icon="pencil" shortcut="F2" onSelect={onSelect}>이름 바꾸기</MenuItem>
        <MenuItem icon="copy" shortcut="⌘D" disabled onSelect={onSelect}>복제</MenuItem>
        <MenuItem icon="trash-2" shortcut="⌫" tone="danger" disabled onSelect={onSelect}>삭제</MenuItem>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await openWithKeyboard(canvas, /이름 바꾸기/)
    for (const text of [item(/삭제/), screen.getByText('⌫')]) {
      await expect(getComputedStyle(text).color).toBe(tokenColor('--text-disabled'))
    }
    await userEvent.keyboard('{ArrowDown}')
    await focused(() => item(/복제/))
    await userEvent.keyboard('{Enter}')
    await userEvent.click(item(/복제/))
    await expect(onSelect).not.toHaveBeenCalled()
    await expect(screen.getByRole('menu')).toBeVisible()
  },
}

export const FirstItemDisabled: Story = {
  args: {
    children: (
      <>
        <MenuItem disabled onSelect={onSelect}>이름 바꾸기</MenuItem>
        <MenuItem onSelect={onSelect}>복제</MenuItem>
      </>
    ),
  },
  play: ({ canvas }) => openWithKeyboard(canvas, '복제'),
}

const LONG_URL = `https://pace.example/${'a'.repeat(300)}`

/** 여러 줄이 되어도 글자가 행의 위아래에 붙지 않고, 끊을 곳이 없는 글자도 메뉴를 옆으로 밀지 않는다. 한 줄짜리 행의 높이는 그대로다. */
export const LongLabel: Story = {
  args: {
    children: (
      <>
        <MenuItem icon="pencil" shortcut="F2" onSelect={onSelect}>이름 바꾸기</MenuItem>
        <MenuItem icon="copy" shortcut="⌘D" onSelect={onSelect}>
          <span className="block" style={{ width: 160 }}>지난 분기에 만든 휴가 신청서를 모두 새 양식으로 옮겨서 복제</span>
        </MenuItem>
        <MenuItem shortcut="⌘L" onSelect={onSelect}>{LONG_URL}</MenuItem>
        <MenuItem onSelect={onSelect}>보관</MenuItem>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await openWithKeyboard(canvas, /이름 바꾸기/)
    for (const name of [/이름 바꾸기/, '보관']) {
      await expect(item(name).getBoundingClientRect().height).toBe(32)
    }
    const label = screen.getByText(/지난 분기/).getBoundingClientRect()
    const row = item(/지난 분기/).getBoundingClientRect()
    await expect(label.height).toBe(60)
    await expect(label.top - row.top).toBeGreaterThanOrEqual(4)
    await expect(row.bottom - label.bottom).toBeGreaterThanOrEqual(4)
    const popup = screen.getByRole('menu')
    await expect(popup.scrollWidth).toBe(popup.clientWidth)
  },
}

export const LongList: Story = {
  args: {
    children: Array.from({ length: 60 }, (_, i) => <MenuItem key={i} onSelect={onSelect}>항목 {i + 1}</MenuItem>),
  },
  play: async ({ canvas }) => {
    await openWithKeyboard(canvas, '항목 1')
    await userEvent.keyboard('{End}')
    await focused(() => item('항목 60'))
    const popup = screen.getByRole('menu').getBoundingClientRect()
    const last = item('항목 60').getBoundingClientRect()
    await expect(popup.height).toBeLessThanOrEqual(innerHeight)
    await expect(last.top).toBeGreaterThanOrEqual(popup.top)
    await expect(last.bottom).toBeLessThanOrEqual(popup.bottom)
  },
}

// 다크에서 채도를 뺀 것이 화면에 드러나려면 메뉴 뒤에 진한 색이 넓게 있어야 한다. 분류 색만으로는 모자라 강조색을 섞는다.
const EVENTS = [
  ['bg-accent', '디자인 검토 회의, 김서연과 박지훈'],
  ['bg-category-1', '결제 오류 대응 회의록 함께 정리하기'],
  ['bg-accent', '박지훈 휴가, 12월 28일부터 31일까지'],
  ['bg-category-3', '2027년 1분기 제품 계획 발표'],
] as const

/** 메뉴의 유리 재질을 보는 자리다. 뒤에 있는 일정의 색은 은은하게 비치고, 글자는 흐려져 메뉴 글자를 방해하지 않는다. */
export const GlassOverContent: Story = {
  decorators: [Story => (
    <div className="grid w-80 justify-items-start gap-2">
      <Story />
      <ul className="grid w-full gap-1 text-title-sm">
        {EVENTS.map(([color, title]) => <li key={title} className={`rounded-sm px-3 py-1 text-on-accent ${color}`}>{title}</li>)}
      </ul>
    </div>
  )],
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: '더 보기' }))
    await focused(() => screen.getByRole('menu'))
    await motionEnded()
    const popup = screen.getByRole('menu').getBoundingClientRect()
    const content = canvas.getByRole('list', { hidden: true }).getBoundingClientRect()
    await expect(popup.top).toBeLessThan(content.top)
    await expect(popup.bottom).toBeGreaterThan(content.top + content.height / 2)
    await expect(popup.right).toBeLessThan(content.right)
  },
}

export const AlignEnd: Story = {
  args: { align: 'end' },
  decorators: [Story => <div className="pl-40"><Story /></div>],
  play: async ({ canvas }) => {
    await openWithKeyboard(canvas, /이름 바꾸기/)
    const trigger = canvas.getByRole('button', { name: '더 보기' }).getBoundingClientRect()
    const popup = screen.getByRole('menu').getBoundingClientRect()
    await expect(popup.right).toBeCloseTo(trigger.right, 0)
    await expect(popup.top - trigger.bottom).toBeCloseTo(4, 0)
  },
}

export const AtEdge: Story = {
  parameters: { layout: 'fullscreen', docs: { story: { inline: false, height: '240px' } } },
  decorators: [Story => <div className="flex h-screen items-end justify-end"><Story /></div>],
  play: async ({ canvas }) => {
    await openWithKeyboard(canvas, /이름 바꾸기/)
    const { top, right, bottom, left } = screen.getByRole('menu').getBoundingClientRect()
    await expect(top).toBeGreaterThanOrEqual(0)
    await expect(left).toBeGreaterThanOrEqual(0)
    await expect(right).toBeLessThanOrEqual(innerWidth)
    await expect(bottom).toBeLessThanOrEqual(innerHeight)
  },
}
