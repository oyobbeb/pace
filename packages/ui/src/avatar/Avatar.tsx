import { Avatar as BaseAvatar } from '@base-ui/react/avatar'
import type { ReactElement } from 'react'
import { Icon } from '../icon/Icon'
import { CATEGORIES, type Category } from '../internal/category'
import { initials } from './initials'

export type AvatarProps = {
  /** 화면 낭독기가 읽는 이름이다. 색과 머리글자도 여기서 정한다. */
  name: string
  /** 사진 주소. 사진이 없거나, 받는 중이거나, 받지 못하면 머리글자를 보여 준다. */
  src?: string
  /** @default 'md' */
  size?: 'sm' | 'md' | 'lg'
  /** 바로 옆에 이름이 적혀 있을 때 켠다. 화면 낭독기가 같은 이름을 두 번 읽지 않는다. */
  decorative?: boolean
}

const SIZES = {
  sm: 'size-6 text-caption',
  md: 'size-8 text-caption',
  lg: 'size-10 text-ui',
}

/** 같은 이름은 늘 같은 색이다. 코드를 그냥 더해 8로 나누면 한글 이름이 두 색에 몰려서, 소수로 먼저 나눈다. */
function categoryOf(name: string) {
  const hash = Array.from(name).reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) % 997, 0)
  return (hash % 8 + 1) as Category
}

export function Avatar({ name, src, size = 'md', decorative }: AvatarProps): ReactElement {
  // 맥에서 온 한글은 낱자가 풀려 있기도 하다. 눈에는 같은데 코드가 달라 색이 달라진다.
  const person = name.normalize('NFC').trim()
  return (
    <BaseAvatar.Root
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': person || '이름 없음' })}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-capsule align-middle font-medium select-none ${SIZES[size]} ${CATEGORIES[categoryOf(person)]}`}
    >
      <BaseAvatar.Image src={src} alt="" className="size-full object-cover" />
      <BaseAvatar.Fallback>{initials(person, size) || <Icon name="user" size={size === 'sm' ? 'sm' : 'md'} />}</BaseAvatar.Fallback>
    </BaseAvatar.Root>
  )
}
