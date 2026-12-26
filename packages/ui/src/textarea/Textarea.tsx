import { Field } from '@base-ui/react/field'
import type { ComponentPropsWithRef, ReactElement } from 'react'
import { CONTROL, PLACEHOLDER } from '../internal/control'

export type TextareaProps = Omit<ComponentPropsWithRef<'textarea'>, 'className' | 'style'> & {
  /**
   * 처음에 보이는 줄 수. 사용자가 아래로 늘릴 수 있다.
   * @default 3
   */
  rows?: number
  onValueChange?: (value: string) => void
  /** 화면 낭독기에 꼭 적어야 한다고 알린다. 비었는지는 앱이 보고 Field의 error로 알린다. 브라우저는 막지 않고 폼을 보낸다. */
  required?: boolean
}

export function Textarea({ rows = 3, onValueChange, required, ...props }: TextareaProps): ReactElement {
  return (
    <Field.Control
      aria-required={required}
      // Base UI에는 textarea가 따로 없고, Control의 타입은 input의 것이다.
      {...(props as Field.Control.Props)}
      render={<textarea rows={rows} />}
      onValueChange={value => onValueChange?.(value)}
      style={undefined}
      className={`${CONTROL} ${PLACEHOLDER} block min-h-control-lg resize-y px-3 py-2`}
    />
  )
}
