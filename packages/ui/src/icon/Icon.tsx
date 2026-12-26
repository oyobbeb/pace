import { Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Copy, Ellipsis, Minus, Pencil, Trash2, User, X } from 'lucide-react'
import type { ReactElement } from 'react'

// 앱이 쓸 수 있는 아이콘 모두. 이름은 lucide의 것을 그대로 쓴다.
const ICONS = {
  check: Check,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'circle-alert': CircleAlert,
  'circle-check': CircleCheck,
  copy: Copy,
  ellipsis: Ellipsis,
  minus: Minus,
  pencil: Pencil,
  'trash-2': Trash2,
  user: User,
  x: X,
}

export type IconName = keyof typeof ICONS

export type IconProps = {
  name: IconName
  /** @default 'sm' */
  size?: 'sm' | 'md'
  /** 옆에 글자가 없을 때 아이콘의 뜻. 없으면 화면 낭독기가 아이콘을 건너뛴다. */
  label?: string
}

const SIZES = {
  sm: 'size-icon-sm',
  md: 'size-icon-md',
}

export function Icon({ name, size = 'sm', label }: IconProps): ReactElement {
  const Drawing = ICONS[name]
  return <Drawing {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} className={`shrink-0 ${SIZES[size]}`} />
}
