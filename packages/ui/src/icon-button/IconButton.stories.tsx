import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'
import { motionEnded } from '../../.storybook/assertions'
import type { PaceDoc } from '../../.storybook/doc'
import { Menu, MenuItem } from '../menu/Menu'
import { IconButton } from './IconButton'

const meta = {
  title: 'IconButton',
  component: IconButton,
  parameters: {
    pace: {
      summary: '아이콘만 있는 버튼이다. label이 화면 낭독기가 읽는 이름이 되고, 마우스를 올리거나 초점이 오면 툴팁으로 뜬다.',
      useWhen: '자리가 좁고 아이콘의 뜻이 널리 알려져 있을 때. 닫기, 더 보기, 도구 모음의 버튼이 그렇다.',
      avoidWhen: '화면에서 가장 중요한 일이나 뜻이 낯선 일에는 글자가 있는 Button을 쓴다. 터치 화면에서는 툴팁이 뜨지 않는다.',
      keyboard: [
        ['Tab', '버튼으로 초점을 옮기고 이름을 띄운다. 꺼진 버튼에도 초점이 간다'],
        ['Enter, Space', '버튼을 누른다. 꺼진 버튼에서는 아무 일도 없다'],
        ['Esc', '이름만 숨긴다. 초점은 버튼에 남는다'],
      ],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { icon: 'ellipsis', label: '더 보기', onClick: fn() },
} satisfies Meta<typeof IconButton>
export default meta
type Story = StoryObj<typeof meta>

// 버튼의 이름은 aria-label이라, 글자로 찾으면 툴팁만 나온다.
const nameShown = (name: string) => waitFor(() => expect(screen.getByText(name)).toBeVisible())
const nameGone = (name: string) => waitFor(() => expect(screen.queryByText(name)).not.toBeInTheDocument())

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: '더 보기' })).toHaveFocus()
    await nameShown('더 보기')
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{ }')
    await expect(args.onClick).toHaveBeenCalledTimes(2)
    await nameGone('더 보기')
  },
}

const samples = [
  ['ghost', 'ellipsis', '더 보기'],
  ['secondary', 'copy', '복제'],
  ['primary', 'check', '완료'],
  ['danger', 'trash-2', '삭제'],
] as const

export const Variants: Story = {
  render: () => (
    <div className="grid justify-items-start gap-4">
      {samples.map(([variant, icon, label]) => (
        <div key={variant} className="flex items-center gap-3">
          <IconButton variant={variant} icon={icon} label={label} size="sm" />
          <IconButton variant={variant} icon={icon} label={label} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const [, , name] of samples) {
      const sizes = canvas.getAllByRole('button', { name }).map(button => button.getBoundingClientRect())
      await expect(sizes.map(({ width, height }) => [width, height])).toEqual([[28, 28], [32, 32]])
    }
  },
}

/** 눌리지 않을 뿐, 무슨 버튼인지는 알 수 있어야 한다. */
export const Disabled: Story = {
  args: { disabled: true },
  render: args => (
    <div className="flex items-center gap-3">
      {samples.map(([variant, icon, label]) => <IconButton key={variant} {...args} variant={variant} icon={icon} label={label} />)}
    </div>
  ),
  play: async ({ canvas, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: '더 보기' })).toHaveFocus()
    await nameShown('더 보기')
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{ }')
    for (const [, , name] of samples) await userEvent.click(canvas.getByRole('button', { name }))
    await expect(args.onClick).not.toHaveBeenCalled()
    await userEvent.hover(canvas.getByRole('button', { name: '완료' }))
    await nameShown('완료')
  },
}

/** Menu가 넘긴 props와 ref는 툴팁을 지나 진짜 버튼까지 가야 한다. */
export const MenuTrigger: Story = {
  render: args => (
    <Menu trigger={<IconButton {...args} />}>
      <MenuItem onSelect={fn()}>이름 바꾸기</MenuItem>
    </Menu>
  ),
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole('button', { name: '더 보기' })
    await userEvent.tab()
    await nameShown('더 보기')
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('menuitem', { name: '이름 바꾸기' })).toHaveFocus())
    await nameGone('더 보기')
    await motionEnded()
    await expect(args.onClick).toHaveBeenCalledOnce()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(screen.getByRole('menu', { name: '더 보기' })).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    await waitFor(() => expect(button).toHaveFocus())
  },
}

export const DisabledMenuTrigger: Story = {
  ...MenuTrigger,
  tags: ['no-screenshot'],
  args: { disabled: true },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: '더 보기' })
    await userEvent.click(button)
    await userEvent.tab()
    await expect(button).toHaveFocus()
    for (const key of ['{Enter}', '{ }', '{ArrowDown}']) await userEvent.keyboard(key)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
  },
}

/** 객체를 펼쳐 넘기면 타입 검사를 지나간다. 그래도 밖에서 이름과 겉모습을 바꾸지 못한다. */
export const SpreadProps: Story = {
  tags: ['no-screenshot'],
  render: args => {
    const extra = { style: { width: 120 }, className: 'x', 'aria-label': '다른 이름', 'aria-labelledby': 'other' }
    return <><IconButton {...args} {...extra} /><span id="other">다른 이름</span></>
  },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: '더 보기' })
    await expect(button).not.toHaveAttribute('style')
    await expect(button).not.toHaveClass('x')
  },
}
