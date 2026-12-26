import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import type { PaceDoc } from '../../.storybook/doc'
import { Spinner } from './Spinner'

const meta = {
  component: Spinner,
  parameters: {
    pace: {
      summary: '일이 끝나기를 기다리는 동안 도는 작은 동그라미다. 색은 옆 글자를 따라간다. 화면 낭독기는 label을 읽는다.',
      useWhen: '저장이나 보내기처럼 짧게 기다리는 일의 바로 옆에 둔다. 무엇을 기다리는지 알면 label로 적는다.',
      avoidWhen: '곧 채워질 화면의 모양을 알면 Skeleton을 쓴다.',
      keyboard: [],
      status: 'experimental',
    } satisfies PaceDoc,
  },
} satisfies Meta<typeof Spinner>
export default meta
type Story = StoryObj<typeof meta>

export const Labels: Story = {
  render: () => (
    <div className="grid justify-items-start gap-3 text-ui">
      <Spinner />
      <p className="flex items-center gap-2 text-secondary"><Spinner label="파일을 올리는 중" />3개 남음</p>
    </div>
  ),
  play: async ({ canvas }) => {
    const spinners = canvas.getAllByRole('status')
    await expect(spinners.map(spinner => spinner.textContent)).toEqual(['불러오는 중', '파일을 올리는 중'])
    for (const spinner of spinners) {
      const { width, height } = spinner.getBoundingClientRect()
      await expect([width, height]).toEqual([18, 18])
      await expect(canvas.getByText(spinner.textContent).getBoundingClientRect().width).toBeLessThanOrEqual(1)
    }
  },
}

/** 도는 것을 줄여 달라고 한 사람에게는 제자리에서 흐려졌다 돌아온다. */
export const ReducedMotion: Story = {
  tags: ['no-screenshot'],
  play: async ({ canvas }) => {
    const drawing = canvas.getByRole('status').querySelector('svg')!
    const motion = () => drawing.getAnimations().map(animation => (animation as CSSAnimation).animationName)
    await expect(motion()).toEqual(['spin'])
    document.documentElement.dataset.osMotion = 'reduce'
    try {
      await expect(motion()).toEqual(['pulse'])
    } finally {
      delete document.documentElement.dataset.osMotion
    }
  },
}
