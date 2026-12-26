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
}

export function Textarea({ rows = 3, onValueChange, ...props }: TextareaProps): ReactElement {
  return (
    <Field.Control
      // Base UI에는 textarea가 따로 없고, Control의 타입은 input의 것이다.
      {...(props as Field.Control.Props)}
      render={<textarea rows={rows} />}
      onValueChange={value => onValueChange?.(value)}
      style={undefined}
      className={`${CONTROL} ${PLACEHOLDER} block min-h-control-lg resize-y px-3 py-2`}
    />
  )
}
