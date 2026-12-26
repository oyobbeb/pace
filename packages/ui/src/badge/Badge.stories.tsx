import type { Meta, StoryObj } from '@storybook/react-vite'
import { Fragment } from 'react'
import { expect } from 'storybook/test'
import type { PaceDoc } from '../../.storybook/doc'
import { Icon } from '../icon/Icon'
import { Badge, type BadgeProps } from './Badge'

const meta = {
  component: Badge,
  parameters: {
    pace: {
      summary: '상태나 분류를 한두 낱말로 붙이는 작은 이름표다. 누를 수 없다.',
      useWhen: '제목이나 목록 옆에서 상태를 알릴 때는 tone을, 휴가 종류처럼 좋고 나쁨이 없는 갈래를 나눌 때는 category를 쓴다. 긴 제목과 한 줄에 둘 때는 shrink-0을 준 요소로 감싼다. 그러지 않으면 배지도 함께 줄어든다.',
      avoidWhen: '색만으로 뜻을 전하지 않는다. 뜻은 글자로 적는다. 누르는 것에는 Button을 쓴다. 고른 행의 개수는 바탕 없이 글자로만 적는다.',
      keyboard: [],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { children: '초안' },
} satisfies Meta<typeof Badge>
export default meta
type Story = StoryObj<typeof meta>

// @ts-expect-error -- 색 하나가 두 가지를 뜻하지 못하게 타입이 막는다.
void ({ children: '연차', tone: 'danger', category: 1 } satisfies BadgeProps)

const tones = [
  ['neutral', '초안'],
  ['accent', '새 글'],
  ['success', '승인'],
  ['warning', '마감 임박'],
  ['danger', '반려'],
  ['info', '검토 중'],
] as const
const categories = [
  [1, '연차'],
  [2, '반차'],
  [3, '병가'],
  [4, '출장'],
  [5, '교육'],
  [6, '재택'],
  [7, '외근'],
  [8, '경조사'],
] as const

const heightOf = (element: Element) => element.getBoundingClientRect().height

export const Variants: Story = {
  render: () => (
    <div className="grid justify-items-start gap-3 text-ui">
      <div className="flex gap-2">{tones.map(([tone, label]) => <Badge key={tone} tone={tone}>{label}</Badge>)}</div>
      <div className="flex gap-2">{categories.map(([category, label]) => <Badge key={category} category={category}>{label}</Badge>)}</div>
      <p>12월 휴가 신청 <Badge>3</Badge></p>
      <Badge tone="danger"><Icon name="circle-alert" /> 결제 실패</Badge>
    </div>
  ),
  play: async ({ canvas }) => {
    for (const label of ['초안', '경조사', '3', '결제 실패']) {
      await expect(heightOf(canvas.getByText(label).parentElement!), label).toBe(20)
    }
  },
}

const long = '지난 분기에 만든 휴가 신청서를 모두 새 양식으로 옮기는 중'

/** 긴 글은 한 줄로 두고 끝을 줄인다. 띄어쓰기가 없어도, 옆에 다른 글이 있어도 줄을 옆으로 밀지 않는다. */
export const LongLabel: Story = {
  render: () => (
    <div className="grid w-60 gap-3 text-ui">
      {[long, '지난분기휴가신청서모두새양식으로옮기는중'].map(label => (
        <Fragment key={label}>
          <div><Badge tone="info">{label}</Badge></div>
          <div className="flex items-center gap-2"><span className="shrink-0">휴가 신청</span><Badge tone="info">{label}</Badge></div>
        </Fragment>
      ))}
      <div className="flex min-w-0 items-center gap-2"><span className="truncate">{long}</span><div className="shrink-0"><Badge tone="success">승인</Badge></div></div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const container = canvasElement.querySelector('.grid')!
    await expect(container.scrollWidth).toBe(240)
    const badges = Array.from(container.querySelectorAll('.text-info'), heightOf)
    await expect(badges).toEqual([20, 20, 20, 20])
  },
}
