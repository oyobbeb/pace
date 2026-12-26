import { Popover as BasePopover } from '@base-ui/react/popover'
import type { ReactElement, ReactNode } from 'react'
import { POPUP } from '../internal/popup'
import { useOverflow } from '../internal/use-overflow'

export type PopoverProps = {
  /** 여닫는 버튼 */
  trigger: ReactElement
  /** 화면 낭독기가 읽는 이름이다. */
  title: string
  /** 제목을 화면에서만 감춘다. 버튼만 보아도 무엇인지 알 때 쓴다. */
  titleHidden?: boolean
  children: ReactNode
  /**
   * 버튼의 어느 쪽 끝에 맞출지
   * @default 'start'
   */
  align?: 'start' | 'end'
  /**
   * 자리가 모자라면 반대쪽에 뜬다.
   * @default 'bottom'
   */
  side?: 'top' | 'bottom' | 'left' | 'right'
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function Popover({ trigger, title, titleHidden, children, align = 'start', side = 'bottom', open, onOpenChange }: PopoverProps): ReactElement {
  const [overflows, popup] = useOverflow()
  return (
    <BasePopover.Root
      open={open}
      onOpenChange={(next, details) => {
        // 토스트는 밖이 아니다. 적던 것을 두고 토스트의 버튼만 누를 수 있어야 한다.
        if (details.reason === 'outside-press' && (details.event.target as Element).closest('[data-toasts]')) details.cancel()
        else onOpenChange?.(next)
      }}
    >
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner align={align} side={side} sideOffset={4}>
          <BasePopover.Popup ref={popup} tabIndex={overflows ? 0 : -1} className={`${POPUP} rounded-popover p-3`}>
            <div className="max-w-80">
              <BasePopover.Title className={titleHidden ? 'sr-only' : 'mb-3 font-semibold'}>{title}</BasePopover.Title>
              {children}
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}
