import { Button as BaseButton } from '@base-ui/react/button'
import type { ComponentPropsWithRef } from 'react'

export type ButtonProps = Omit<ComponentPropsWithRef<'button'>, 'className' | 'style'> & {
  /** @default 'secondary' */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  /** @default 'md' */
  size?: 'sm' | 'md' | 'lg'
}

const BASE = [
  'inline-flex items-center justify-center rounded-button text-ui font-medium whitespace-nowrap',
  'outline-offset-2 outline-focus focus-visible:outline-2 data-disabled:text-disabled',
].join(' ')

// 투명한 테두리는 강제 색 모드에서 보인다. 없으면 버튼이 그냥 글자처럼 보인다.
const VARIANTS = {
  // 비활성 글자는 파란 바탕에서 읽히지 않아 바탕도 바꾼다.
  primary: 'border border-transparent bg-accent text-on-accent not-data-disabled:hover:bg-accent-hover data-disabled:bg-inset',
  secondary: 'border border-default bg-raised text-primary not-data-disabled:hover:bg-hover',
  ghost: 'border border-transparent text-primary not-data-disabled:hover:bg-fill-hover',
  danger: 'border border-transparent bg-danger-subtle text-danger not-data-disabled:hover:border-danger',
}

// 높이를 고정하지 않는다. 브라우저 글자 크기를 키우면 버튼도 함께 커져야 한다.
const SIZES = {
  sm: 'min-h-control-sm px-button-padding-sm',
  md: 'min-h-control-md px-button-padding-md',
  lg: 'min-h-control-lg px-button-padding-lg',
}

export function Button({ variant = 'secondary', size = 'md', ...props }: ButtonProps) {
  // 객체를 펼쳐 넘긴 style은 타입이 막지 못한다.
  return <BaseButton {...props} style={undefined} className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]}`} />
}
