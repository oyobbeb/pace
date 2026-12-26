import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import type { PaceDoc } from '../../.storybook/doc'
import { Kbd } from './Kbd'

const meta = {
  component: Kbd,
  parameters: {
    pace: {
      summary: '눌러야 할 키를 글자판의 키처럼 보여 준다. 보여 주기만 하고, 키는 앱이 듣는다.',
      useWhen: '도움말이나 빈 화면에서 단축키를 알려 줄 때. 이어 누르는 키는 하나씩 나누어 담는다.',
      avoidWhen: '메뉴, 툴팁, IconButton에는 shortcut을 쓴다. 글자가 11px라 한글은 담지 않는다. 한글 키 이름은 Space처럼 영어나 기호로 적는다.',
      keyboard: [],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { children: 'K' },
} satisfies Meta<typeof Kbd>
export default meta
type Story = StoryObj<typeof meta>

const shortcuts = [
  ['검색', ['⌘', 'K']],
  ['이름 바꾸기', ['F2']],
  ['보내기', ['Ctrl', 'Enter']],
  ['닫기', ['Esc']],
] as const

export const Shortcuts: Story = {
  render: () => (
    <ul className="grid justify-items-start gap-3 text-ui">
      {shortcuts.map(([action, keys]) => (
        <li key={action} className="flex items-center gap-1">{keys.map(key => <Kbd key={key}>{key}</Kbd>)}<span className="pl-1">{action}</span></li>
      ))}
    </ul>
  ),
  play: async ({ canvas }) => {
    const { width, height } = canvas.getByText('K').getBoundingClientRect()
    await expect([width, height]).toEqual([18, 18])
    await expect(canvas.getByText('Enter').getBoundingClientRect().height).toBe(18)
  },
}
