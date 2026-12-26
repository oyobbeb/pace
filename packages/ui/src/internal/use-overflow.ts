import { useCallback, useState } from 'react'

/**
 * 돌려준 ref를 단 요소가 넘치는 동안 true다. 내용은 자식 하나에 담는다.
 * 넘치는 요소에는 tabIndex 0을 준다. Safari는 넘치는 요소에 스스로 초점을 주지 않아, 글만 길면 키보드로 읽을 수 없다.
 */
export function useOverflow(): [overflows: boolean, ref: (element: HTMLElement | null) => (() => void) | undefined] {
  const [overflows, setOverflows] = useState(false)
  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(element.firstElementChild!)
    return () => observer.disconnect()
  }, [])
  return [overflows, ref]
}
