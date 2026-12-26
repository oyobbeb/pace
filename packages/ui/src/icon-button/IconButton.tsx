import { Button as BaseButton } from '@base-ui/react/button'
import type { ReactElement } from 'react'
import type { ButtonProps } from '../button/Button'
import { Icon, type IconName } from '../icon/Icon'
import { BASE, VARIANTS } from '../internal/button'
import { Tooltip } from '../tooltip/Tooltip'

export type IconButtonProps = Omit<ButtonProps, 'children' | 'variant' | 'size' | 'aria-label' | 'aria-labelledby'> & {
  icon: IconName
  /** 화면 낭독기가 읽는 이름이고, 툴팁에 뜨는 글이다. */
  label: string
  /** 툴팁에 보여 주기만 한다. 키는 앱이 듣는다. */
  shortcut?: string
  /** @default 'ghost' */
  variant?: ButtonProps['variant']
  /** @default 'md' */
  size?: 'sm' | 'md'
}

const SIZES = {
  sm: 'size-icon-button-sm shrink-0',
  md: 'size-icon-button-md shrink-0',
}

export function IconButton({ icon, label, shortcut, variant = 'ghost', size = 'md', ...props }: IconButtonProps): ReactElement {
  return (
    <Tooltip label={label} shortcut={shortcut}>
      {/* 브라우저의 disabled는 마우스와 초점도 막는다. 그러면 꺼진 버튼의 이름을 볼 길이 없다. */}
      <BaseButton {...props} focusableWhenDisabled aria-label={label} aria-labelledby={undefined} style={undefined} className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]}`}>
        <Icon name={icon} size={size} />
      </BaseButton>
    </Tooltip>
  )
}
