import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { type ReactElement, type ReactNode, useRef } from 'react'
import { IconButton } from '../icon-button/IconButton'
import { useOverflow } from '../internal/use-overflow'

export type DialogProps = {
  title: string
  /** 화면 낭독기는 대화상자가 열릴 때 제목에 이어 이 글을 읽는다. */
  description?: string
  children?: ReactNode
  /** 끝내는 버튼들. 하려던 일을 맨 끝에 둔다. 본문이 길어도 늘 보인다. */
  footer?: ReactNode
  /** 여는 버튼. 메뉴의 항목처럼 버튼이 아닌 것으로 열 때는 없이 open으로 연다. */
  trigger?: ReactElement
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * 너비 440px와 640px. 창이 좁으면 함께 좁아진다.
   * @default 'sm'
   */
  size?: 'sm' | 'md'
  /**
   * false면 밖을 눌러도 닫히지 않는다. Esc와 닫기 버튼은 그대로 닫는다.
   * @default true
   */
  dismissible?: boolean
}

const SIZES = {
  sm: 'max-w-110',
  md: 'max-w-160',
}

// 어두운 층은 유리의 형제다. 조상이 되어 흐려지면 유리에 뒤가 비치지 않는다.
const OVERLAY = 'fixed inset-0 bg-overlay transition-opacity duration-120 data-ending-style:opacity-0 data-starting-style:opacity-0'
const FRAME = 'fixed inset-0 flex items-center justify-center p-4'
const SURFACE = 'glass-regular appear flex max-h-full w-full flex-col overflow-y-auto rounded-dialog text-ui text-primary shadow-dialog'
// 안쪽 여백은 초점 링과 Checkbox가 밖으로 나가는 만큼보다 넓다. 스크롤하는 요소는 그 밖을 자른다.
const BODY = 'min-h-0 overflow-y-auto border-subtle px-6 pt-2 -outline-offset-2 outline-focus focus-visible:outline-2'

export function Dialog({ title, description, children, footer, trigger, open, onOpenChange, size = 'sm', dismissible = true }: DialogProps): ReactElement {
  const popup = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [overflows, body] = useOverflow()
  return (
    <BaseDialog.Root open={open} onOpenChange={next => onOpenChange?.(next)} disablePointerDismissal={!dismissible}>
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal>
        {/* forceRender가 없으면 대화상자 위에 연 대화상자는 아래 것을 어둡게 하지 않아, 어느 것이 위인지 헷갈린다. */}
        <BaseDialog.Backdrop forceRender className={OVERLAY} />
        {/* 밖을 눌러도 초점은 안에 남는다. 초점이 빠지면, 닫히지 않는 대화상자에서 Shift+Tab이 뒤의 화면으로 나간다. */}
        <BaseDialog.Viewport onMouseDown={event => { if (event.target === event.currentTarget) event.preventDefault() }} className={FRAME}>
          <BaseDialog.Popup
            ref={popup}
            // 손가락으로 열면 입력란으로 가지 않는다. 화면 자판이 올라와 대화상자를 가린다.
            initialFocus={openedBy => openedBy === 'touch' ? popup.current : firstStop(popup.current!, content.current!.parentElement!)}
            className={`${SURFACE} ${SIZES[size]}`}
          >
            <div className="flex shrink-0 gap-4 px-6 pt-6 pb-1 text-title-sm">
              <BaseDialog.Title className="min-w-0 flex-1">{title}</BaseDialog.Title>
              <span className="-mr-1.75 flex h-lh items-center">
                <DialogClose><IconButton icon="x" label="닫기" /></DialogClose>
              </span>
            </div>
            <div className="dialog-body flex flex-col">
              <div
                ref={body}
                {...(overflows && { role: 'region', 'aria-label': title })}
                // -1이면 넘치다가 줄어들어도 있던 초점이 남는다.
                tabIndex={overflows ? 0 : -1}
                // 글이 줄과 줄 사이에서 잘리면 더 있는 줄 모른다. 선이 있으면 안다.
                className={`${BODY} ${footer ? 'pb-2' : 'rounded-b-dialog pb-6'} ${overflows ? (footer ? 'border-y' : 'border-t') : ''}`}
              >
                <div ref={content}>
                  {description && <BaseDialog.Description className="text-secondary not-last:mb-4">{description}</BaseDialog.Description>}
                  {children}
                </div>
              </div>
            </div>
            {footer && <div className="flex shrink-0 flex-wrap justify-end gap-2 px-6 pt-4 pb-6">{footer}</div>}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}

/** 자기가 들어 있는 Dialog를 닫는 버튼으로 만든다. */
export function DialogClose({ children }: { children: ReactElement }): ReactElement {
  return <BaseDialog.Close render={children} />
}

const reachable = (element: HTMLElement) => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0

/**
 * 열 때 초점이 갈 곳. 본문의 첫 입력란이고, 없거나 스크롤해야 보이면 그 글을 읽을 본문이다. 입력란으로 바로 가면 앞의 글을 건너뛴다.
 * 창이 낮아 본문까지 스크롤해야 보이면 대화상자다.
 */
function firstStop(popup: HTMLElement, body: HTMLElement): HTMLElement {
  const bottom = (element: HTMLElement) => element.getBoundingClientRect().bottom
  const control = Array.from(body.querySelectorAll<HTMLElement>('*')).find(reachable)
  // footer가 없으면 본문과 대화상자의 끝이 같은데, 나타나며 커지는 동안에는 소수점 아래가 어긋난다.
  const end = Math.min(bottom(body), bottom(popup)) + 1
  return [control, body].find(stop => stop && reachable(stop) && bottom(stop) < end) ?? popup
}
