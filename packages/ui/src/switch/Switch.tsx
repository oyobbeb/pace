import { Switch as BaseSwitch } from '@base-ui/react/switch'
import type { ReactElement } from 'react'
import { SHAPE, TARGET, ToggleLabel } from '../internal/toggle'

export type SwitchProps = {
  label: string
  /** 이름을 화면에서만 감춘다. 설정 목록처럼 이름이 다른 자리에 이미 적혀 있을 때 쓴다. */
  labelHidden?: boolean
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  name?: string
}

const KNOB =
  'size-3 rounded-capsule border border-transparent bg-current transition-transform duration-120 not-data-checked:text-tertiary data-checked:translate-x-3.5 data-disabled:text-disabled reduce-motion:transition-none'

export function Switch({ label, labelHidden, checked, defaultChecked, onCheckedChange, disabled, name }: SwitchProps): ReactElement {
  return (
    <ToggleLabel label={label} hidden={labelHidden}>
      <BaseSwitch.Root
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={next => onCheckedChange?.(next)}
        disabled={disabled}
        name={name}
        className={TARGET}
      >
        <span className={`${SHAPE} flex h-4.5 w-8 items-center rounded-capsule px-0.5`}>
          <BaseSwitch.Thumb className={KNOB} />
        </span>
      </BaseSwitch.Root>
    </ToggleLabel>
  )
}
