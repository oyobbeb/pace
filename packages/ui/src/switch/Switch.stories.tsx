import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent } from 'storybook/test'
import { motionEnded, tokenColor } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Switch } from './Switch'

const meta = {
  component: Switch,
  parameters: {
    pace: {
      summary: '설정 하나를 켜고 끈다. 이름을 눌러도 되고, 누를 수 있는 자리는 보이는 것보다 조금 넓다. 이름은 화면에서 감춰도 화면 낭독기가 읽는다. 폼을 되돌리면 처음 값으로 돌아간다. 앱이 checked를 주면 앱의 값 그대로다.',
      useWhen: '누르는 즉시 적용되는 설정에 쓴다. 이름에는 켰을 때 일어나는 일을 적는다. 켜고 꺼도 이름은 바꾸지 않는다.',
      avoidWhen: '저장을 눌러야 적용되거나 여럿 가운데 고르는 일에는 Checkbox를 쓴다. 이름이 이미 있어 Field로 감싸지 않는다.',
      keyboard: [
        ['Tab', '스위치로 초점을 옮긴다. 비활성인 것은 건너뛴다'],
        ['Space, Enter', '켜거나 끈다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { label: '새 댓글 알림', onCheckedChange: fn() },
} satisfies Meta<typeof Switch>
export default meta
type Story = StoryObj<typeof meta>

/** 화면에 보이는 모양. 역할이 있는 요소는 그보다 넓고 보이지 않는다. */
const shapeOf = (control: Element) => control.firstElementChild!
const middleOf = ({ top, bottom }: DOMRect) => (top + bottom) / 2

/** 손잡이에서 모양의 왼쪽 끝과 오른쪽 끝까지의 거리 */
async function gapsOf(control: Element) {
  await motionEnded()
  const shape = shapeOf(control).getBoundingClientRect()
  const knob = shapeOf(control).firstElementChild!.getBoundingClientRect()
  return [knob.left - shape.left, shape.right - knob.right]
}

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const control = canvas.getByRole('switch', { name: '새 댓글 알림' })
    await userEvent.tab()
    await expect(control).toHaveFocus()
    const { outlineWidth, outlineOffset, outlineColor } = getComputedStyle(shapeOf(control))
    await expect([outlineWidth, outlineOffset, outlineColor]).toEqual(['2px', '2px', tokenColor('--focus-ring')])
    await expect(await gapsOf(control)).toEqual([3, 17])
    await userEvent.keyboard(' ')
    await expect(control).toBeChecked()
    await expect(await gapsOf(control)).toEqual([17, 3])
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(true)
    await userEvent.keyboard('{Enter}')
    await expect(control).not.toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(false)
    await userEvent.click(canvas.getByText('새 댓글 알림'))
    await expect(control).toBeChecked()
    await userEvent.click(control)
    await expect(control).not.toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledTimes(4)
  },
}

/** 비활성인 것은 테두리가 점선이다. 켜졌는지는 비활성이어도 손잡이의 자리로 알아본다. */
export const States: Story = {
  render: args => (
    <div className="grid grid-cols-2 gap-3">
      <Switch {...args} label="꺼짐" />
      <Switch {...args} label="꺼짐, 비활성" disabled />
      <Switch {...args} label="켜짐" defaultChecked />
      <Switch {...args} label="켜짐, 비활성" defaultChecked disabled />
    </div>
  ),
  play: async ({ canvas, args }) => {
    const paint = (name: string) => {
      const shape = shapeOf(canvas.getByRole('switch', { name }))
      return [getComputedStyle(shape).borderColor, getComputedStyle(shape).backgroundColor, getComputedStyle(shape.firstElementChild!).backgroundColor]
    }
    await expect(paint('꺼짐')).toEqual([tokenColor('--border-strong'), tokenColor('--bg-raised'), tokenColor('--text-tertiary')])
    await expect(paint('켜짐').slice(1)).toEqual([tokenColor('--control-checked'), tokenColor('--control-on-checked')])

    for (const [name, gaps] of [['꺼짐, 비활성', [3, 17]], ['켜짐, 비활성', [17, 3]]] as const) {
      await expect(paint(name)).toEqual([tokenColor('--border-default'), tokenColor('--bg-inset'), tokenColor('--text-disabled')])
      await expect(getComputedStyle(canvas.getByText(name)).color).toBe(tokenColor('--text-disabled'))
      const control = canvas.getByRole('switch', { name })
      await userEvent.click(control)
      await userEvent.click(canvas.getByText(name))
      await expect(await gapsOf(control)).toEqual(gaps)
    }
    await expect(args.onCheckedChange).not.toHaveBeenCalled()
  },
}

/** 이름이 왼쪽에 이미 있으면 스위치의 이름은 감춘다. 화면 낭독기는 그대로 읽는다. */
export const LabelHidden: Story = {
  args: { labelHidden: true },
  render: args => (
    <div className="flex w-80 justify-between text-ui">
      <span>댓글</span>
      <Switch {...args} />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const control = canvas.getByRole('switch', { name: '새 댓글 알림' })
    await expect(canvas.getByText('새 댓글 알림').getBoundingClientRect().width).toBe(1)
    await expect(shapeOf(control).getBoundingClientRect().right).toBe(canvasElement.querySelector('.w-80')!.getBoundingClientRect().right)
  },
}

const LONG = `지난 분기에 만든 휴가 신청서에 댓글이 달리면 알린다. https://pace.example/${'a'.repeat(60)}`

/** 여러 줄이면 스위치는 첫 줄에 맞는다. 스위치의 왼쪽 끝은 위아래 글과 맞고, 누를 수 있는 자리만 밖으로 3px 나온다. */
export const LongLabel: Story = {
  render: args => (
    <div className="m-1 grid w-60 gap-3 text-ui">
      <p>알림</p>
      <Switch {...args} label={LONG} />
      <div className="flex gap-2">
        <Switch {...args} label={LONG} />
        <span className="shrink-0">새 기능</span>
      </div>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector('.w-60')!.scrollWidth).toBe(240)
    const text = canvas.getByText('알림').getBoundingClientRect()
    const labels = canvas.getAllByText(LONG)
    for (const [i, control] of canvas.getAllByRole('switch').entries()) {
      const target = control.getBoundingClientRect()
      const shape = shapeOf(control).getBoundingClientRect()
      await expect([target.width, target.height, shape.width, shape.height]).toEqual([38, 24, 32, 18])
      await expect(shape.left).toBe(text.left)
      const [firstLine] = labels[i]!.getClientRects()
      const { lineHeight } = getComputedStyle(labels[i]!)
      await expect(middleOf(shape)).toBe(firstLine!.top + parseFloat(lineHeight) / 2)
      // 넓힌 자리는 모서리까지 눌린다. 옆의 것이 덮으면 넓힌 뜻이 없다.
      await expect(control).toContainElement(document.elementFromPoint(target.left + 1, target.top + 1) as HTMLElement)
      await expect(control).toContainElement(document.elementFromPoint(target.right - 1, target.bottom - 1) as HTMLElement)
    }
  },
}

/** 브라우저 글자 크기를 두 배로 키워도 스위치는 첫 줄에 맞는다. */
export const LargeText: Story = {
  ...LongLabel,
  tags: ['no-screenshot'],
  play: async context => {
    document.documentElement.style.fontSize = '32px'
    try {
      await expect(getComputedStyle(context.canvas.getByText('알림')).lineHeight).toBe('40px')
      await LongLabel.play!(context)
    } finally {
      document.documentElement.style.fontSize = ''
    }
  },
}

/** 폼은 켜진 것만 보낸다. */
export const InForm: Story = {
  render: () => (
    <form className="grid justify-items-start gap-3">
      <Switch name="comments" label="새 댓글 알림" defaultChecked />
      <Switch name="mentions" label="나를 부른 글 알림" />
      <Switch name="digest" label="하루 요약" defaultChecked disabled />
    </form>
  ),
  play: async ({ canvas, canvasElement }) => {
    const sent = () => [...new FormData(canvasElement.querySelector('form')!)]
    await expect(sent()).toEqual([['comments', 'on']])
    await userEvent.click(canvas.getByRole('switch', { name: '나를 부른 글 알림' }))
    await userEvent.click(canvas.getByRole('switch', { name: '새 댓글 알림' }))
    await expect(sent()).toEqual([['mentions', 'on']])
  },
}

/** 유리에서 고른 행은 바탕이 어두워져 테두리와 손잡이도 한 단계 진해진다. */
export const OnGlass: Story = {
  render: args => (
    <div className="glass-regular w-60 rounded-popover p-1">
      <div className="row rounded-menu-item bg-fill-hover px-2 py-1.5" data-highlighted=""><Switch {...args} label="고른 행" /></div>
      <div className="row rounded-menu-item px-2 py-1.5"><Switch {...args} label="다른 행" /></div>
      <div className="row rounded-menu-item px-2 py-1.5"><Switch {...args} label="켜짐" defaultChecked /></div>
    </div>
  ),
  play: async ({ canvas }) => {
    const paint = (name: string) => {
      const shape = shapeOf(canvas.getByRole('switch', { name }))
      return [getComputedStyle(shape).borderColor, getComputedStyle(shape.firstElementChild!).backgroundColor]
    }
    await expect(paint('고른 행')).toEqual([tokenColor('--glass-border-on-fill'), tokenColor('--text-secondary')])
    await expect(paint('다른 행')).toEqual([tokenColor('--border-strong'), tokenColor('--text-tertiary')])
  },
}
