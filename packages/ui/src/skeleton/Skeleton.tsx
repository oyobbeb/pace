import type { ReactElement } from 'react'

export type SkeletonProps = {
  /** @default 'bar' */
  shape?: 'bar' | 'circle'
}

const SHAPES = {
  bar: 'rounded-sm',
  circle: 'rounded-capsule',
}

/** 감싼 요소를 가득 채운다. 너비와 높이는 그 요소에 준다. */
export function Skeleton({ shape = 'bar' }: SkeletonProps): ReactElement {
  // 투명한 테두리는 강제 색 모드에서 보인다. 거기서는 바탕색이 사라져 화면이 빈 것처럼 보인다.
  return <span aria-hidden className={`block size-full animate-pulse border border-transparent bg-active reduce-motion:animate-none ${SHAPES[shape]}`} />
}
