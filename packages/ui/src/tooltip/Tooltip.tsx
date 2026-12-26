import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'
import { type ReactElement, useCallback, useRef } from 'react'

export type TooltipProps = {
  /** 화면 낭독기는 이 글을 읽지 않는다. children에 이름이 따로 있어야 한다. */
  label: string
  /** 화면에 보여 주기만 한다. 키는 앱이 듣는다. */
  shortcut?: string
  /**
   * 자리가 모자라면 반대쪽에 뜬다.
   * @default 'top'
   */
  side?: 'top' | 'bottom' | 'left' | 'right'
  /** 툴팁이 설명하는 버튼 하나 */
  children: ReactElement
}

// 유리가 아니라 종이다. 투명한 테두리는 강제 색 모드에서 보인다. 거기서는 그림자가 사라진다.
const PAPER =
  'appear flex max-w-60 items-baseline gap-2 rounded-tooltip border border-transparent bg-raised px-2 py-1 text-meta text-primary shadow-plate'

export function Tooltip({ label, shortcut, side = 'top', children }: TooltipProps): ReactElement {
  const actions = useRef<BaseTooltip.Root.Actions>(null)
  // Base UI의 Dialog와 Popover는 안에서 마우스로 띄운 툴팁이 있는 줄 몰라, Esc에 저부터 닫는다. 그래서 여기서 먼저 받는다.
  const closeFirst = useCallback((popup: HTMLElement | null) => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !popup?.hasAttribute('data-open')) return
      event.stopPropagation()
      actions.current?.close()
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [])
  return (
    <BaseTooltip.Root actionsRef={actions}>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal>
        {/* 토스트와 같은 z다. 문서에서 더 뒤에 있어, 토스트의 닫기 버튼에 뜬 툴팁이 위의 토스트에 가리지 않는다. */}
        <BaseTooltip.Positioner side={side} sideOffset={8} className="z-1">
          <BaseTooltip.Popup ref={closeFirst} className={PAPER}>
            <span className="min-w-0">{label}</span>
            {shortcut && <span className="shrink-0 text-caption text-tertiary">{shortcut}</span>}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}
