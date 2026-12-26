import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import { type ReactElement, type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../icon/Icon'

export type TabsProps<Value extends string> = {
  /** 맞는 탭이 없으면 아무 탭도 고르지 않는다. */
  value?: Value
  /** 없으면 비활성이 아닌 첫 탭을 고른다. */
  defaultValue?: Value
  /** 사람이 다른 탭을 골랐을 때만 부른다. */
  onValueChange?: (value: Value) => void
  children: ReactNode
}

export type TabListProps = {
  /** 화면 낭독기가 읽는 이름이다. */
  label: string
  children: ReactNode
}

export type TabProps = {
  value: string
  children: ReactNode
  disabled?: boolean
}

export type TabPanelProps = {
  /** 이 내용을 여는 Tab의 value */
  value: string
  children: ReactNode
}

// 상자를 만들지 않는다. TabList와 TabPanel을 어디에 놓을지는 앱이 감싼 요소로 정한다.
export function Tabs<Value extends string>({ value, defaultValue, onValueChange, children }: TabsProps<Value>): ReactElement {
  return (
    <BaseTabs.Root
      value={value}
      defaultValue={defaultValue}
      // 고른 탭이 없어지거나 비활성이 되면 Base UI가 다른 탭을 고르고 이것을 부른다. 사람이 골랐으면 reason이 'none'이다.
      onValueChange={(next: Value, { reason }) => { if (reason === 'none') onValueChange?.(next) }}
      className="contents"
    >
      {children}
    </BaseTabs.Root>
  )
}

const TRACK = 'fill-capsule flex min-w-0 rounded-button bg-fill-hover text-ui font-medium text-secondary'
// 스크롤하는 요소는 밖으로 나간 초점 링을 자른다. 안쪽 여백 4px가 링의 자리이고, 음수 여백이 그 절반을 되돌려 높이는 32px다.
const LIST = 'no-scrollbar relative -m-0.5 flex min-w-0 scroll-px-1 gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain p-1'

export function TabList({ label, children }: TabListProps): ReactElement {
  const list = useRef<HTMLDivElement>(null)
  const [before, setBefore] = useState(false)
  const [after, setAfter] = useState(false)

  const measure = () => {
    const { scrollLeft, scrollWidth, clientWidth, parentElement } = list.current!
    // 화살표가 차지한 자리까지 쳐서 잰다. 5px는 링의 자리와 반올림이다.
    const overflows = scrollWidth - parentElement!.clientWidth > 5
    setBefore(overflows && scrollLeft > 1)
    setAfter(overflows && scrollWidth - clientWidth - scrollLeft > 1)
  }

  useLayoutEffect(() => {
    const element = list.current!
    const update = () => {
      const tab = element.querySelector<HTMLElement>('[data-active]')
      // scrollIntoView는 페이지까지 움직인다.
      if (tab) element.scrollLeft = Math.min(tab.offsetLeft - 4, Math.max(element.scrollLeft, tab.offsetLeft + tab.offsetWidth + 4 - element.clientWidth))
      measure()
    }
    const resizes = new ResizeObserver(update)
    resizes.observe(element)
    const watchTabs = () => {
      // 글꼴이 늦게 오면 목록의 크기는 그대로인데 탭의 너비가 바뀐다.
      for (const tab of element.children) resizes.observe(tab)
      update()
    }
    watchTabs()
    // Base UI는 키보드로 옮길 때만 목록을 움직이고, 고른 탭이 바뀐 것을 밖에 알려 주지 않는다.
    const changes = new MutationObserver(watchTabs)
    changes.observe(element, { attributeFilter: ['data-active'], childList: true, subtree: true })
    return () => {
      resizes.disconnect()
      changes.disconnect()
    }
  }, [])

  const scroll = (direction: 1 | -1) => { list.current!.scrollLeft += direction * list.current!.clientWidth / 2 }
  const overflows = before || after
  return (
    <div className="flex max-w-full min-w-0">
      <div className={TRACK}>
        {overflows && <Arrow icon="chevron-left" enabled={before} onClick={() => scroll(-1)} />}
        <BaseTabs.List ref={list} activateOnFocus aria-label={label} onScroll={measure} className={LIST}>{children}</BaseTabs.List>
        {overflows && <Arrow icon="chevron-right" enabled={after} onClick={() => scroll(1)} />}
      </div>
    </div>
  )
}

/** 마우스로 가려진 탭을 보는 버튼. 키보드와 화면 낭독기는 이것 없이 모든 탭에 가므로 둘에게서 감춘다. */
function Arrow({ icon, enabled, onClick }: { icon: 'chevron-left' | 'chevron-right'; enabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-hidden
      tabIndex={-1}
      onMouseDown={event => event.preventDefault()}
      onClick={onClick}
      className={`flex w-8 shrink-0 items-center justify-center rounded-button ${enabled ? 'hover:text-primary' : 'text-disabled forced-colors:invisible'}`}
    >
      <Icon name={icon} />
    </button>
  )
}

const TAB =
  'min-h-control-sm rounded-button px-3 whitespace-nowrap outline-offset-2 outline-focus focus-visible:outline-2 not-data-disabled:hover:text-primary data-disabled:text-disabled'
// 다크에서는 bg-raised가 트랙보다 어두워, 테두리가 없으면 눌려 들어간 것처럼 보인다. 테두리만큼 안쪽 여백을 줄여, 골라도 옆의 탭이 밀리지 않는다.
const CHOSEN = 'data-active:border data-active:border-default data-active:bg-raised data-active:px-2.75 data-active:shadow-plate more-contrast:data-active:border-strong not-data-disabled:data-active:text-primary'
const OFF = 'forced-colors:not-data-active:data-disabled:border forced-colors:not-data-active:data-disabled:border-dashed'

export function Tab({ value, children, disabled }: TabProps): ReactElement {
  return (
    <BaseTabs.Tab
      value={value}
      disabled={disabled}
      // Base UI는 초점이 오기만 해도 고른다. 고른 탭이 없을 때 Tab으로 지나가면 첫 탭이 열린다. 화살표로 옮겨 온 초점만 고르게 한다.
      onFocus={event => { if (!event.currentTarget.parentElement!.contains(event.relatedTarget)) event.preventBaseUIHandler() }}
      className={`${TAB} ${CHOSEN} ${OFF}`}
    >
      {children}
    </BaseTabs.Tab>
  )
}

// Base UI는 움직임이 끝나기를 기다리느라 앞의 내용을 한 프레임 늦게 감춘다. 그동안 두 내용이 위아래로 함께 보인다.
// 바로 돌아온 내용에는 그 표시가 한 프레임 더 남는다. 닫힌 것만 inert다.
const PANEL = 'rounded-sm outline-offset-2 outline-focus focus-visible:outline-2 data-ending-style:inert:hidden'

/** 감춘 내용도 지우지 않는다. 적던 글이 탭을 오가도 남는다. */
export function TabPanel({ value, children }: TabPanelProps): ReactElement {
  return <BaseTabs.Panel value={value} keepMounted className={PANEL}>{children}</BaseTabs.Panel>
}
