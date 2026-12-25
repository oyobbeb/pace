import { Menu as BaseMenu } from '@base-ui/react/menu'
import type { LucideIcon } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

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
  icon?: LucideIcon
  /** 화면에 보여 주기만 한다. 키는 앱이 듣는다. */
  shortcut?: string
  /** @default 'default' */
  tone?: 'default' | 'danger'
  disabled?: boolean
}

// 유리에는 outline 클래스를 쓰지 않는다. 유리의 투명한 윤곽선이 대비 증가와 강제 색에서 테두리가 되고, 초점이 올 때 브라우저 기본 링도 막는다.
const POPUP = 'glass-regular max-h-(--available-height) max-w-(--available-width) overflow-y-auto rounded-menu p-1 text-ui text-primary'

// row가 있어야 고른 행의 흐린 글자가 진해진다(tokens.css). 강제 색에서는 고른 행의 바탕색이 사라져 윤곽선으로 보여 준다.
const ROW = 'row flex min-h-row-menu cursor-default items-center gap-2 rounded-menu-item px-2 py-1 select-none -outline-offset-2 outline-focus focus-visible:outline-2 data-disabled:text-disabled forced-colors:data-highlighted:outline-2'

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
          <BaseMenu.Popup className={POPUP}>{children}</BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  )
}

export function MenuItem({ children, onSelect, icon: Icon, shortcut, tone = 'default', disabled }: MenuItemProps): ReactElement {
  return (
    <BaseMenu.Item disabled={disabled} onClick={() => onSelect()} className={`${ROW} ${TONES[tone]}`}>
      {Icon && <Icon aria-hidden className="size-icon-sm shrink-0" />}
      <span className="min-w-0">{children}</span>
      {shortcut && <span className="ml-auto shrink-0 pl-4 text-caption text-tertiary in-data-disabled:text-disabled">{shortcut}</span>}
    </BaseMenu.Item>
  )
}

export function MenuSeparator(): ReactElement {
  return <BaseMenu.Separator className="mx-2 my-1 border-t border-subtle" />
}
