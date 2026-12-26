import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'

/**
 * 폼을 되돌리면 처음 값으로 돌아가는 값이다. Base UI는 숨은 input만 되돌아가고 보이는 것은 그대로 남는다.
 * 앱이 value를 주면 늘 그 값이다. 돌려준 input은 Base UI의 inputRef에 준다.
 */
export function useFormValue<Value>(value: Value | undefined, defaultValue: Value): [current: Value, pick: (next: Value) => void, input: RefObject<HTMLInputElement | null>] {
  const [picked, setPicked] = useState<Value>()
  const input = useRef<HTMLInputElement>(null)
  const initial = value ?? defaultValue

  // 브라우저는 체크박스를 checked 속성으로 되돌리는데, React는 그 속성을 처음 한 번만 적는다.
  useLayoutEffect(() => { input.current!.defaultChecked = initial === true }, [initial])

  useEffect(() => {
    // 앱의 onReset이 막았는지는 거기까지 올라간 다음에 안다.
    const reset = (event: Event) => {
      if (!event.defaultPrevented && event.target === input.current!.form) setPicked(undefined)
    }
    window.addEventListener('reset', reset)
    return () => window.removeEventListener('reset', reset)
  }, [])

  return [value ?? picked ?? defaultValue, setPicked, input]
}
