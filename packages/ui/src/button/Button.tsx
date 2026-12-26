import { Button as BaseButton } from '@base-ui/react/button'
import type { ComponentPropsWithRef } from 'react'
import { BASE, VARIANTS } from '../internal/button'

export type ButtonProps = Omit<ComponentPropsWithRef<'button'>, 'className' | 'style'> & {
  /** @default 'secondary' */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  /** @default 'md' */
  size?: 'sm' | 'md' | 'lg'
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
