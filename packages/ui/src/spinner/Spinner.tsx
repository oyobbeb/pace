import { LoaderCircle } from 'lucide-react'
import type { ReactElement } from 'react'

export type SpinnerProps = {
  /**
   * 화면 낭독기가 읽는 글이다. 화면에는 보이지 않는다.
   * @default '불러오는 중'
   */
  label?: string
}

export function Spinner({ label = '불러오는 중' }: SpinnerProps): ReactElement {
  return (
    <span role="status" className="inline-block align-middle">
      <LoaderCircle aria-hidden className="size-icon-md animate-spin reduce-motion:animate-pulse" />
      <span className="sr-only">{label}</span>
    </span>
  )
}
