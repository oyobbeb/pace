import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox'
import type { ReactElement } from 'react'
import { Icon } from '../icon/Icon'
import { SHAPE, TARGET, ToggleLabel, type ToggleProps } from '../internal/toggle'
import { useFormValue } from '../internal/use-form-value'

export type CheckboxProps = ToggleProps & {
  /** 이름을 화면에서만 감춘다. 표의 행처럼 옆을 보면 무엇을 고르는지 알 때 쓴다. */
  labelHidden?: boolean
  /** 여럿 가운데 일부만 골랐다는 표시. 누르면 onCheckedChange를 부를 뿐이고, 표시는 앱이 바꾼다. */
  indeterminate?: boolean
  /**
   * 골랐을 때 폼이 name으로 보내는 값
   * @default 'on'
   */
  value?: string
}

export function Checkbox({ label, labelHidden, checked, defaultChecked = false, indeterminate, onCheckedChange, required, ...props }: CheckboxProps): ReactElement {
  const [current, pick, input] = useFormValue(checked, defaultChecked)
  return (
    <ToggleLabel label={label} hidden={labelHidden}>
      <BaseCheckbox.Root
        aria-required={required}
        {...props}
        inputRef={input}
        checked={current}
        indeterminate={indeterminate}
        onCheckedChange={next => { pick(next); onCheckedChange?.(next) }}
        style={undefined}
        className={TARGET}
      >
        <span className={`${SHAPE} size-4.5 rounded-checkbox`}>
          <BaseCheckbox.Indicator className="data-unchecked:hidden">
            <Icon name={indeterminate ? 'minus' : 'check'} />
          </BaseCheckbox.Indicator>
        </span>
      </BaseCheckbox.Root>
    </ToggleLabel>
  )
}
