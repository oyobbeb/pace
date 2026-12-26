import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import type { PaceDoc } from '../../.storybook/doc'
import { Skeleton } from './Skeleton'

const meta = {
  component: Skeleton,
  parameters: {
    pace: {
      summary: '내용이 오기 전에 그 자리를 잡아 두는 회색 면이다. 감싼 요소를 가득 채운다. 크기는 감싼 요소의 너비와 높이로 정한다.',
      useWhen: '목록이나 카드처럼 곧 올 내용의 모양을 알 때. 내용과 같은 크기로 두면 내용이 와도 화면이 밀리지 않는다.',
      avoidWhen: '짧게 끝나는 일이나 모양을 모르는 내용에는 Spinner를 쓴다. 화면 낭독기는 Skeleton을 건너뛴다. 기다리는 중이라고 알려야 하면 Spinner를 함께 둔다.',
      keyboard: [],
      status: 'experimental',
    } satisfies PaceDoc,
  },
} satisfies Meta<typeof Skeleton>
export default meta
type Story = StoryObj<typeof meta>

export const Shapes: Story = {
  render: () => (
    <div className="flex w-80 items-center gap-3">
      <div className="size-10"><Skeleton shape="circle" /></div>
      <div className="grid grow gap-2">
        <div className="h-4 w-32"><Skeleton /></div>
        <div className="h-3"><Skeleton /></div>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const sizes = Array.from(canvasElement.querySelectorAll('[aria-hidden="true"]'), skeleton => skeleton.getBoundingClientRect())
    await expect(sizes.map(({ width, height }) => [width, height])).toEqual([[40, 40], [128, 16], [268, 12]])
  },
}

export const ReducedMotion: Story = {
  tags: ['no-screenshot'],
  decorators: [Story => <div className="h-4 w-32"><Story /></div>],
  play: async ({ canvasElement }) => {
    const skeleton = canvasElement.querySelector('[aria-hidden="true"]')!
    await expect(skeleton.getAnimations()).toHaveLength(1)
    document.documentElement.dataset.osMotion = 'reduce'
    try {
      await expect(skeleton.getAnimations()).toHaveLength(0)
    } finally {
      delete document.documentElement.dataset.osMotion
    }
  },
}
