import { Input } from '@base-ui/react/input'
import type { ComponentPropsWithRef, ReactElement } from 'react'
import { CONTROL, CONTROL_SIZES, PLACEHOLDER } from '../internal/control'

export type TextFieldProps = Omit<ComponentPropsWithRef<'input'>, 'className' | 'style' | 'size'> & {
  /** @default 'md' */
  size?: 'sm' | 'md' | 'lg'
  onValueChange?: (value: string) => void
  /** Enter를 눌렀을 때. 한글을 조합하는 중에는 부르지 않는다. 있으면 Enter가 폼을 보내지 않는다. */
  onEnter?: () => void
}

export function TextField({ size = 'md', onValueChange, onEnter, onKeyDown, ...props }: TextFieldProps): ReactElement {
  return (
    <Input
      {...props}
      onValueChange={value => onValueChange?.(value)}
      onKeyDown={event => {
        onKeyDown?.(event)
        if (event.key !== 'Enter') return
        // Base UI는 Enter마다 type이나 pattern에 맞는지 보고 틀렸다고 표시한다. 틀렸는지는 Field의 error만 정한다.
        event.preventBaseUIHandler()
        // 조합 중의 Enter는 글자를 끝낼 뿐이다. Safari는 조합이 끝난 다음에 그 Enter를 229로 보낸다.
        if (!onEnter || event.nativeEvent.isComposing || event.keyCode === 229) return
        event.preventDefault()
        onEnter()
      }}
      style={undefined}
      className={`${CONTROL} ${PLACEHOLDER} ${CONTROL_SIZES[size]}`}
    />
  )
}
