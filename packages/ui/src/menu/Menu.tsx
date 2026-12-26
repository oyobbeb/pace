import { Menu as BaseMenu } from '@base-ui/react/menu'
import { Children, type ReactElement, type ReactNode } from 'react'
import { Icon, type IconName } from '../icon/Icon'
import { POPUP, ROW } from '../internal/popup'
import { typedKeys } from '../internal/typed-keys'

export type MenuProps = {
  /** 메뉴를 여는 버튼 */
  trigger: ReactElement
  children: ReactNode
  /**
   * 버튼의 어느 쪽 끝에 맞출지
   * @default 'start'
   */
  align?: 'start' | 'end'
}

export type MenuItemProps = {
  children: ReactNode
  onSelect: () => void
  icon?: IconName
  /** 화면에 보여 주기만 한다. 키는 앱이 듣는다. */
  shortcut?: string
  /** @default 'default' */
  tone?: 'default' | 'danger'
  disabled?: boolean
}

const TONES = {
  default: 'data-highlighted:bg-fill-hover',
  // 유리 위 반투명 채움에서는 빨간 글자가 4.5:1이 안 된다. 그래서 불투명한 바탕을 깐다.
  danger: 'text-danger data-highlighted:bg-danger-subtle',
}

export function Menu({ trigger, children, align = 'start' }: MenuProps): ReactElement {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner align={align} sideOffset={4}>
          <BaseMenu.Popup className={`${POPUP} rounded-menu p-1`}>{children}</BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  )
}

export function MenuItem({ children, onSelect, icon, shortcut, tone = 'default', disabled }: MenuItemProps): ReactElement {
  // {name}에게 보내기는 글자 둘로 온다.
  const texts = Children.toArray(children)
  return (
    <BaseMenu.Item
      label={texts.every(text => typeof text !== 'object') ? typedKeys(texts.join('')) : undefined}
      disabled={disabled}
      onClick={() => onSelect()}
      className={`${ROW} ${TONES[tone]}`}
    >
      {icon && <Icon name={icon} />}
      <span className="min-w-0">{children}</span>
      {shortcut && <span className="ml-auto shrink-0 pl-4 text-caption text-tertiary in-data-disabled:text-disabled">{shortcut}</span>}
    </BaseMenu.Item>
  )
}

export function MenuSeparator(): ReactElement {
  return <BaseMenu.Separator className="mx-2 my-1 border-t border-subtle" />
}
