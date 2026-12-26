import type { ReactElement, ReactNode } from 'react'
import { CATEGORIES, type Category } from '../internal/category'

const TONES = {
  neutral: 'bg-active text-secondary',
  accent: 'bg-accent-subtle text-accent',
  success: 'bg-success-subtle text-success',
  warning: 'bg-warning-subtle text-warning',
  danger: 'bg-danger-subtle text-danger',
  info: 'bg-info-subtle text-info',
}

/** 색은 상태(tone)나 분류(category) 가운데 하나만 뜻한다. */
export type BadgeProps = { children: ReactNode } & (
  | {
    /** @default 'neutral' */
    tone?: keyof typeof TONES
    category?: never
  }
  | { tone?: never; category?: Category }
)

// 투명한 테두리는 강제 색 모드에서 보인다. 거기서는 바탕색이 사라진다.
const BASE = 'inline-flex max-w-full rounded-capsule border border-transparent px-2 py-px align-middle text-caption font-medium'

export function Badge({ children, tone = 'neutral', category }: BadgeProps): ReactElement {
  return (
    <span className={`${BASE} ${category ? CATEGORIES[category] : TONES[tone]}`}>
      {/* truncate는 줄바꿈을 막아, 감싼 요소가 grid나 flex의 한 칸이면 그 칸을 글자 길이만큼 넓힌다. */}
      <span className="line-clamp-1 wrap-anywhere *:inline *:align-top">{children}</span>
    </span>
  )
}
