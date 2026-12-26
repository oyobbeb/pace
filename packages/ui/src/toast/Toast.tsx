import { Toast } from '@base-ui/react/toast'
import { createContext, type ReactElement, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../icon/Icon'
import { IconButton } from '../icon-button/IconButton'
import { BASE, VARIANTS } from '../internal/button'

export type ToastOptions = {
  /** 한 문장. 화면 낭독기도 이 글만 읽는다. */
  message: string
  /**
   * danger는 읽던 것을 끊고 바로 읽히며, 닫을 때까지 남는다.
   * @default 'neutral'
   */
  tone?: 'neutral' | 'success' | 'danger'
  /** 누르면 한 번만 실행하고 토스트를 닫는다. */
  action?: { label: string; onSelect: () => void }
}

type ToastContextValue = {
  /** 돌려준 함수는 그 토스트를 닫는다. 이미 닫혔으면 아무 일도 하지 않는다. */
  show: (toast: ToastOptions) => () => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

/** show는 늘 같은 함수다. 효과의 의존성 목록에 넣어도 효과가 다시 돌지 않는다. */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast는 ToastProvider 안에서만 쓸 수 있다')
  return context
}

/** 앱 전체를 한 번만 감싼다. */
export function ToastProvider({ children }: { children: ReactNode }): ReactElement {
  return (
    <Toast.Provider>
      <Toaster>{children}</Toaster>
    </Toast.Provider>
  )
}

function Toaster({ children }: { children: ReactNode }) {
  const { toasts, add, close } = Toast.useToastManager<ToastOptions>()
  /** 토스트로 오기 전에 초점이 있던 곳 */
  const cameFrom = useRef<HTMLElement>(null)

  const { context, dismiss } = useMemo(() => {
    const dismiss = (id: string) => {
      const focused = document.activeElement as HTMLElement
      const holder = focused.closest<HTMLElement>('[data-toast]')?.dataset.toast
      close(id)
      // Base UI는 다른 토스트가 닫힐 때도 쓰고 있던 버튼에서 초점을 뺏는다.
      if (holder && holder !== id) focused.focus()
      // 그리고 F6이나 마우스로 온 초점만 돌려보낸다. Tab으로 온 초점은 여기 남아 토스트와 함께 사라진다.
      if (holder === id && document.activeElement === focused) cameFrom.current?.focus()
    }
    const context: ToastContextValue = {
      show: toast => {
        const id = add({ data: toast, timeout: toast.tone === 'danger' ? 0 : toast.action ? 10_000 : 5_000 })
        return () => dismiss(id)
      },
    }
    return { context, dismiss }
  }, [add, close])

  // 둘만 보인다. 대화상자까지 셋이 흐린 면의 한도다. 새것이 오면 오래된 것을 가리되, 쓰고 있는 것은 두고 다른 것을 가린다.
  const [newest, ...older] = toasts
  const inUse = (state: string) => older.find(({ ref }) => ref?.current?.matches(state))
  const second = inUse(':focus-within') ?? inUse(':hover') ?? older[0]

  return (
    <ToastContext value={context}>
      {children}
      <Toast.Portal>
        <div className="sr-only">
          <div aria-live="polite">{toasts.map(({ id, data }) => data!.tone !== 'danger' && <Announcement key={id}>{data!.message}</Announcement>)}</div>
          <div aria-live="assertive">{toasts.map(({ id, data }) => data!.tone === 'danger' && <Announcement key={id}>{data!.message}</Announcement>)}</div>
        </div>
        <Toast.Viewport
          aria-label="알림"
          // 기본값 polite는 버튼의 이름까지 읽는다. off로 끄면 대화상자가 열릴 때 Base UI가 토스트를 화면 낭독기에게서 감춘다. 빈 값은 끈 것과 같으면서 감추지 않는다.
          aria-live={'' as 'off'}
          // Popover는 밖을 누르거나 초점이 밖으로 나가면 닫힌다. 앞의 것은 Popover.tsx가, 뒤의 것은 Base UI가 보고 토스트를 누른 것은 넘어간다.
          data-toasts
          data-base-ui-click-trigger
          onFocus={({ currentTarget, relatedTarget }) => {
            if (relatedTarget instanceof HTMLElement && !currentTarget.contains(relatedTarget)) cameFrom.current = relatedTarget
          }}
          // 대화상자 위의 토스트에서 누른 Esc가 대화상자까지 닫지 않게 한다.
          onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}
          className={VIEWPORT}
        >
          {toasts.map(toast => <Item key={toast.id} toast={toast} hidden={toast !== newest && toast !== second} dismiss={() => dismiss(toast.id)} />)}
        </Toast.Viewport>
      </Toast.Portal>
    </ToastContext>
  )
}

/** 읽힌 다음에는 지운다. 남아 있으면 화면을 훑을 때 같은 글이 토스트에서 한 번 더 나온다. */
function Announcement({ children }: { children: string }) {
  const [said, setSaid] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSaid(true), 1000)
    return () => clearTimeout(timer)
  }, [])
  return said ? null : <p>{children}</p>
}

// 대화상자는 토스트보다 나중에 그려진다. z가 없으면 토스트가 그 어두운 층 밑에 깔린다.
const VIEWPORT = 'pointer-events-none fixed inset-x-4 bottom-4 z-1 mx-auto flex w-fit flex-col items-center gap-2 rounded-toast outline-offset-4 outline-focus focus-visible:outline-2'
const SURFACE = 'group glass-regular appear pointer-events-auto max-w-110 rounded-toast text-ui text-primary'
// 유리의 윤곽선은 테두리 몫이라, 초점 링은 안쪽 요소가 그린다.
const CONTENT = 'flex items-start gap-2 rounded-toast p-1.5 pl-4 -outline-offset-2 outline-focus group-focus-visible:outline-2'

const icons = { neutral: undefined, success: 'circle-check', danger: 'circle-alert' } as const
const INKS = { neutral: '', success: 'text-success', danger: 'text-danger' }

type ItemProps = {
  toast: Toast.Root.ToastObject<ToastOptions>
  hidden: boolean
  dismiss: () => void
}

function Item({ toast, hidden, dismiss }: ItemProps) {
  const { message, tone = 'neutral', action } = toast.data!
  const icon = icons[tone]
  // 사라지는 동안에도 눌린다. 두 번 누르기의 둘째가 여기에 온다.
  const leaving = toast.transitionStatus === 'ending'
  return (
    <Toast.Root
      toast={toast}
      data-toast={toast.id}
      swipeDirection={[]}
      hidden={hidden}
      // Base UI는 넷째부터 스스로 inert를 준다. 쓰고 있는 것이면 초점이 body로 떨어지므로, 보이는 것에는 false로 덮는다.
      inert={hidden}
      onKeyDown={event => { if (event.key === 'Escape') dismiss() }}
      onMouseDown={event => { if (leaving) event.preventDefault() }}
      className={SURFACE}
    >
      <div className={CONTENT}>
        {icon && <span className={`my-1.5 flex h-lh items-center ${INKS[tone]}`}><Icon name={icon} /></span>}
        {/* 한 줄에 다 들어가지 않으면 버튼이 글 밑으로 내려간다. 닫기는 늘 오른쪽 위에 있다. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
          <Toast.Title render={<p />} className="min-w-0 py-1.5 wrap-anywhere">{message}</Toast.Title>
          {action && (
            <Toast.Action
              onClick={() => {
                if (leaving) return
                dismiss()
                action.onSelect()
              }}
              className={`${BASE} ${VARIANTS.secondary} ml-auto min-h-icon-button-md px-button-padding-sm`}
            >
              {action.label}
            </Toast.Action>
          )}
        </div>
        <IconButton icon="x" label="닫기" onClick={dismiss} />
      </div>
    </Toast.Root>
  )
}
