import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox'
import type { ReactElement } from 'react'
import { Icon } from '../icon/Icon'
import { SHAPE, TARGET, ToggleLabel } from '../internal/toggle'

export type CheckboxProps = {
  label: string
  /** 이름을 화면에서만 감춘다. 표의 행처럼 옆을 보면 무엇을 고르는지 알 때 쓴다. */
  labelHidden?: boolean
  checked?: boolean
  defaultChecked?: boolean
  /** 여럿 가운데 일부만 골랐다는 표시. 누르면 onCheckedChange를 부를 뿐이고, 표시는 앱이 바꾼다. */
  indeterminate?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  name?: string
}

export function Checkbox({ label, labelHidden, checked, defaultChecked, indeterminate, onCheckedChange, disabled, name }: CheckboxProps): ReactElement {
  return (
    <ToggleLabel label={label} hidden={labelHidden}>
      <BaseCheckbox.Root
        checked={checked}
        defaultChecked={defaultChecked}
        indeterminate={indeterminate}
        onCheckedChange={next => onCheckedChange?.(next)}
        disabled={disabled}
        name={name}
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
