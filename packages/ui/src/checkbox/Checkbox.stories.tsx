import type { Meta, StoryObj } from '@storybook/react-vite'
import { type FormEvent, useState } from 'react'
import { expect, fn, userEvent } from 'storybook/test'
import { tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Button } from '../button/Button'
import { Checkbox } from './Checkbox'

const meta = {
  component: Checkbox,
  parameters: {
    pace: {
      summary: '하나를 고르거나 뺀다. 이름을 눌러도 되고, 누를 수 있는 자리는 보이는 네모보다 조금 넓다. 이름은 화면에서 감춰도 화면 낭독기가 읽는다. 폼을 되돌리면 처음 값으로 돌아간다. 앱이 checked를 주면 앱의 값 그대로다.',
      useWhen: '여럿 가운데 몇 개를 고를 때, 또는 폼에서 저장을 눌러야 적용되는 예, 아니요를 받을 때. 전체를 고르는 칸에서 일부만 골랐으면 indeterminate를 준다.',
      avoidWhen: '누르는 즉시 적용되는 설정에는 Switch를 쓴다. 이름이 이미 있어 Field로 감싸지 않는다.',
      keyboard: [
        ['Tab', '체크박스로 초점을 옮긴다. 비활성인 것은 건너뛴다'],
        ['Space', '고르거나 뺀다'],
        ['Enter', '고르지 않고, 감싼 폼을 보낸다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { label: '끝난 일도 보기', onCheckedChange: fn() },
} satisfies Meta<typeof Checkbox>
export default meta
type Story = StoryObj<typeof meta>

/** 화면에 보이는 네모. 역할이 있는 요소는 그보다 넓고 보이지 않는다. */
const shapeOf = (checkbox: Element) => checkbox.firstElementChild!
const middleOf = ({ top, bottom }: DOMRect) => (top + bottom) / 2

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const checkbox = canvas.getByRole('checkbox', { name: '끝난 일도 보기' })
    await userEvent.tab()
    await expect(checkbox).toHaveFocus()
    const { outlineWidth, outlineOffset, outlineColor } = getComputedStyle(shapeOf(checkbox))
    await expect([outlineWidth, outlineOffset, outlineColor]).toEqual(['2px', '2px', tokenColor('--focus-ring')])
    await userEvent.keyboard(' ')
    await expect(checkbox).toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(true)
    await userEvent.click(canvas.getByText('끝난 일도 보기'))
    await expect(checkbox).not.toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(false)
    await userEvent.click(checkbox)
    await expect(checkbox).toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledTimes(3)
  },
}

/** 비활성인 것은 테두리가 점선이다. 골랐는지는 비활성이어도 표시로 알아본다. */
export const States: Story = {
  render: args => (
    <div className="grid grid-cols-2 gap-3">
      <Checkbox {...args} label="고르지 않음" />
      <Checkbox {...args} label="고르지 않음, 비활성" disabled />
      <Checkbox {...args} label="골랐음" defaultChecked />
      <Checkbox {...args} label="골랐음, 비활성" defaultChecked disabled />
      <Checkbox {...args} label="일부만 골랐음" indeterminate />
      <Checkbox {...args} label="일부만 골랐음, 비활성" indeterminate disabled />
    </div>
  ),
  play: async ({ canvas, args }) => {
    const paint = (name: string) => {
      const { borderColor, backgroundColor, color } = getComputedStyle(shapeOf(canvas.getByRole('checkbox', { name })))
      return [borderColor, backgroundColor, color]
    }
    const checked = [tokenColor('--control-checked'), tokenColor('--control-on-checked')]
    await expect(paint('고르지 않음').slice(0, 2)).toEqual([tokenColor('--border-strong'), tokenColor('--bg-raised')])
    await expect(paint('골랐음').slice(1)).toEqual(checked)
    await expect(paint('일부만 골랐음').slice(1)).toEqual(checked)

    for (const [name, state] of [['고르지 않음, 비활성', 'false'], ['골랐음, 비활성', 'true'], ['일부만 골랐음, 비활성', 'mixed']] as const) {
      await expect(paint(name)).toEqual([tokenColor('--border-default'), tokenColor('--bg-inset'), tokenColor('--text-disabled')])
      await expect(getComputedStyle(canvas.getByText(name)).color).toBe(tokenColor('--text-disabled'))
      const checkbox = canvas.getByRole('checkbox', { name })
      await userEvent.click(checkbox)
      await userEvent.click(canvas.getByText(name))
      await expect(checkbox).toHaveAttribute('aria-checked', state)
    }
    await expect(args.onCheckedChange).not.toHaveBeenCalled()
  },
}

const TASKS = ['회의록 정리', '디자인 검토', '배포 확인']

function TaskList() {
  const [picked, setPicked] = useState(TASKS.slice(0, 1))
  const all = picked.length === TASKS.length
  return (
    <div className="grid gap-3 text-ui">
      <div className="flex gap-2">
        <Checkbox label="모두 선택" labelHidden checked={all} indeterminate={picked.length > 0 && !all} onCheckedChange={next => setPicked(next ? TASKS : [])} />
        <span className="text-secondary">{picked.length}개 골랐음</span>
      </div>
      {TASKS.map(task => (
        <Checkbox
          key={task}
          label={task}
          checked={picked.includes(task)}
          onCheckedChange={next => setPicked(next ? [...picked, task] : picked.filter(other => other !== task))}
        />
      ))}
    </div>
  )
}

/** 일부만 고른 채로 누르면 모두 고른다. 이름은 감췄어도 화면 낭독기가 읽는다. */
export const SelectAll: Story = {
  render: () => <TaskList />,
  play: async ({ canvas }) => {
    const all = canvas.getByRole('checkbox', { name: '모두 선택' })
    await expect(canvas.getByText('모두 선택').getBoundingClientRect().width).toBe(1)
    await expect(all).toHaveAttribute('aria-checked', 'mixed')
    await userEvent.click(all)
    await expect(all).toHaveAttribute('aria-checked', 'true')
    for (const task of TASKS) await expect(canvas.getByRole('checkbox', { name: task })).toBeChecked()
    await userEvent.click(all)
    await expect(all).toHaveAttribute('aria-checked', 'false')
    for (const task of TASKS) await expect(canvas.getByRole('checkbox', { name: task })).not.toBeChecked()
    await userEvent.click(canvas.getByRole('checkbox', { name: TASKS[0]! }))
    await expect(all).toHaveAttribute('aria-checked', 'mixed')
  },
}

const LONG = `지난 분기에 만든 휴가 신청서를 모두 새 양식으로 옮긴다. https://pace.example/${'a'.repeat(60)}`

/** 여러 줄이면 네모는 첫 줄에 맞는다. 네모의 왼쪽 끝은 위아래 글과 맞고, 누를 수 있는 자리만 밖으로 3px 나온다. */
export const LongLabel: Story = {
  render: args => (
    <div className="m-1 grid w-60 gap-3 text-ui">
      <p>옮길 것</p>
      <Checkbox {...args} label={LONG} />
      <div className="flex gap-2">
        <Checkbox {...args} label={LONG} />
        <span className="shrink-0">필수</span>
      </div>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector('.w-60')!.scrollWidth).toBe(240)
    const text = canvas.getByText('옮길 것').getBoundingClientRect()
    const labels = canvas.getAllByText(LONG)
    for (const [i, checkbox] of canvas.getAllByRole('checkbox').entries()) {
      const target = checkbox.getBoundingClientRect()
      const shape = shapeOf(checkbox).getBoundingClientRect()
      await expect([target.width, target.height, shape.width, shape.height]).toEqual([24, 24, 18, 18])
      await expect(shape.left).toBe(text.left)
      const [firstLine] = labels[i]!.getClientRects()
      const { lineHeight } = getComputedStyle(labels[i]!)
      await expect(middleOf(shape)).toBe(firstLine!.top + parseFloat(lineHeight) / 2)
      // 넓힌 자리는 모서리까지 눌린다. 옆의 것이 덮으면 넓힌 뜻이 없다.
      await expect(checkbox).toContainElement(document.elementFromPoint(target.left + 1, target.top + 1) as HTMLElement)
      await expect(checkbox).toContainElement(document.elementFromPoint(target.right - 1, target.bottom - 1) as HTMLElement)
    }
  },
}

/** 브라우저 글자 크기를 두 배로 키워도 네모는 첫 줄에 맞는다. */
export const LargeText: Story = {
  ...LongLabel,
  tags: ['no-screenshot'],
  play: async context => {
    document.documentElement.style.fontSize = '32px'
    try {
      await expect(getComputedStyle(context.canvas.getByText('옮길 것')).lineHeight).toBe('40px')
      await LongLabel.play!(context)
    } finally {
      document.documentElement.style.fontSize = ''
    }
  },
}

const onSubmit = fn((event: FormEvent) => event.preventDefault())

/** 폼은 고른 것만 보낸다. */
export const InForm: Story = {
  render: () => (
    <form onSubmit={onSubmit} className="grid justify-items-start gap-3">
      <Checkbox name="mail" label="메일로 받기" defaultChecked />
      <Checkbox name="push" label="푸시로 받기" />
      <Checkbox name="sms" label="문자로 받기" defaultChecked disabled />
      <Button type="submit">저장</Button>
    </form>
  ),
  play: async ({ canvas, canvasElement }) => {
    onSubmit.mockClear()
    const sent = () => [...new FormData(canvasElement.querySelector('form')!)]
    await expect(sent()).toEqual([['mail', 'on']])
    await userEvent.click(canvas.getByRole('checkbox', { name: '푸시로 받기' }))
    await userEvent.click(canvas.getByRole('checkbox', { name: '메일로 받기' }))
    await expect(sent()).toEqual([['push', 'on']])
    await expect(onSubmit).not.toHaveBeenCalled()
    await userEvent.keyboard('{Enter}')
    await expect(onSubmit).toHaveBeenCalledOnce()
    await expect(sent()).toEqual([['push', 'on']])
  },
}

/** 유리에서 고른 행은 바탕이 어두워져 테두리도 한 단계 진해진다. */
export const OnGlass: Story = {
  render: args => (
    <div className="glass-regular w-60 rounded-popover p-1">
      <div className="row rounded-menu-item bg-fill-hover px-2 py-1.5" data-highlighted=""><Checkbox {...args} label="고른 행" /></div>
      <div className="row rounded-menu-item px-2 py-1.5"><Checkbox {...args} label="다른 행" /></div>
      <div className="row rounded-menu-item px-2 py-1.5"><Checkbox {...args} label="골랐음" defaultChecked /></div>
    </div>
  ),
  play: async ({ canvas }) => {
    const border = (name: string) => getComputedStyle(shapeOf(canvas.getByRole('checkbox', { name }))).borderColor
    await expect([border('고른 행'), border('다른 행')]).toEqual([tokenColor('--glass-border-on-fill'), tokenColor('--border-strong')])
  },
}
