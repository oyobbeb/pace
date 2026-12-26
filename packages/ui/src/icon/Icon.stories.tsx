import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import type { PaceDoc } from '../../.storybook/doc'
import { Icon, type IconName } from './Icon'

const meta = {
  component: Icon,
  parameters: {
    pace: {
      summary: '글자 옆에 두는 작은 그림이다. 색은 옆 글자를 따라간다.',
      useWhen: '글자를 더 빨리 알아보게 할 때. 옆에 글자가 없으면 label로 뜻을 적는다.',
      avoidWhen: '누를 수 있는 아이콘에는 IconButton을, 사람을 나타낼 때는 Avatar를 쓴다.',
      keyboard: [],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { name: 'pencil' },
} satisfies Meta<typeof Icon>
export default meta
type Story = StoryObj<typeof meta>

/** 같은 뜻에는 늘 같은 아이콘을 쓴다. */
const MEANINGS: Record<IconName, string> = {
  check: '골랐음',
  'chevron-down': '펼치기',
  'chevron-left': '왼쪽으로',
  'chevron-right': '오른쪽으로',
  'circle-alert': '오류',
  'circle-check': '성공',
  copy: '복제',
  ellipsis: '더 보기',
  minus: '일부만 골랐음',
  pencil: '이름 바꾸기, 고치기',
  'trash-2': '삭제',
  user: '사람',
  x: '닫기',
}

export const All: Story = {
  render: () => (
    <ul className="grid grid-cols-2 gap-3 text-ui">
      {(Object.keys(MEANINGS) as IconName[]).map(name => (
        <li key={name} className="flex items-center gap-2">
          <Icon name={name} />
          <Icon name={name} size="md" />
          <span className="font-mono">{name}</span>
          <span className="text-secondary">{MEANINGS[name]}</span>
        </li>
      ))}
    </ul>
  ),
  play: async ({ canvas, canvasElement }) => {
    const widths = Array.from(canvasElement.querySelectorAll('svg'), icon => icon.getBoundingClientRect().width)
    await expect(widths).toEqual(Object.keys(MEANINGS).flatMap(() => [16, 18]))
    await expect(canvas.queryByRole('img')).not.toBeInTheDocument()
  },
}

export const Label: Story = {
  args: { name: 'circle-alert', label: '오류' },
  render: args => <p className="text-danger"><Icon {...args} /></p>,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: '오류' })).toBeVisible()
  },
}
