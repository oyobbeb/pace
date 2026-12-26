import { Switch as BaseSwitch } from '@base-ui/react/switch'
import type { ReactElement } from 'react'
import { SHAPE, TARGET, ToggleLabel, type ToggleProps } from '../internal/toggle'
import { useFormValue } from '../internal/use-form-value'

export type SwitchProps = ToggleProps & {
  /** 이름을 화면에서만 감춘다. 설정 목록처럼 이름이 다른 자리에 이미 적혀 있을 때 쓴다. */
  labelHidden?: boolean
}

const KNOB =
  'size-3 rounded-capsule border border-transparent bg-current transition-transform duration-120 not-data-checked:text-tertiary data-checked:translate-x-3.5 data-disabled:text-disabled reduce-motion:transition-none'

export function Switch({ label, labelHidden, checked, defaultChecked = false, onCheckedChange, required, ...props }: SwitchProps): ReactElement {
  const [current, pick, input] = useFormValue(checked, defaultChecked)
  return (
    <ToggleLabel label={label} hidden={labelHidden}>
      <BaseSwitch.Root
        aria-required={required}
        {...props}
        inputRef={input}
        checked={current}
        onCheckedChange={next => { pick(next); onCheckedChange?.(next) }}
        style={undefined}
        className={TARGET}
      >
        <span className={`${SHAPE} flex h-4.5 w-8 items-center rounded-capsule px-0.5`}>
          <BaseSwitch.Thumb className={KNOB} />
        </span>
      </BaseSwitch.Root>
    </ToggleLabel>
  )
}
