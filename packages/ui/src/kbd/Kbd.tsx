import type { ReactElement } from 'react'

export type KbdProps = {
  /** 글자판에 적힌 대로 쓴다. 11px라서 한글은 넣지 않는다. */
  children: string
}

export function Kbd({ children }: KbdProps): ReactElement {
  return (
    <kbd className="inline-block min-w-4.5 rounded-xs border border-default px-1 py-px text-center font-sans text-micro whitespace-nowrap text-tertiary">
      {children}
    </kbd>
  )
}
