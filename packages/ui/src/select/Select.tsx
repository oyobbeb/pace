import { Select as BaseSelect } from '@base-ui/react/select'
import { type ReactElement, useRef } from 'react'
import { Icon, type IconName } from '../icon/Icon'
import { CONTROL, CONTROL_SIZES } from '../internal/control'
import { POPUP, ROW } from '../internal/popup'
import { typedKeys } from '../internal/typed-keys'

export type SelectItem<Value extends string> = {
  value: Value
  label: string
  icon?: IconName
  disabled?: boolean
}

export type SelectProps<Value extends string> = {
  items: SelectItem<Value>[]
  /** 고른 것이 없으면 빈 글자를 준다. items에 없는 값이면 placeholder가 보이고, 값은 바꾸지 않는다. */
  value?: Value
  defaultValue?: Value
  onValueChange?: (value: Value) => void
  placeholder?: string
  /** @default 'md' */
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  name?: string
  'aria-label'?: string
}

export function Select<Value extends string>({
  items, value, defaultValue, onValueChange, placeholder, size = 'md', disabled, name, 'aria-label': ariaLabel,
}: SelectProps<Value>): ReactElement {
  const picked = useRef<Value | null | undefined>(defaultValue)
  return (
    <BaseSelect.Root
      value={value}
      defaultValue={defaultValue}
      // Base UI는 같은 값을 다시 골라도, 닫힌 상자에서 글자를 칠 때마다도 부른다.
      onValueChange={next => {
        const changed = next !== (value ?? picked.current)
        picked.current = next
        if (changed && next !== null) onValueChange?.(next)
      }}
      disabled={disabled}
      name={name}
    >
      <BaseSelect.Trigger aria-label={ariaLabel} className={`${CONTROL} ${CONTROL_SIZES[size]} flex items-center gap-2 text-left`}>
        <BaseSelect.Value className="flex min-w-0 flex-1 items-center gap-2">
          {(current: Value | null) => {
            const chosen = items.find(item => item.value === current)
            if (!chosen) return <span className="line-clamp-1 wrap-anywhere text-tertiary in-data-disabled:text-disabled">{placeholder}</span>
            return (
              <>
                {chosen.icon && <Icon name={chosen.icon} />}
                <span className="line-clamp-1 wrap-anywhere">{chosen.label}</span>
              </>
            )
          }}
        </BaseSelect.Value>
        <Icon name="chevron-down" />
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        {/* 고른 항목이 items에서 빠지면 Base UI는 처음 값으로 되돌리고 onValueChange까지 부른다. 목록을 새로 만들면 그러지 않는다. */}
        <BaseSelect.Positioner key={items.map(item => item.value).join()} alignItemWithTrigger={false} align="start" sideOffset={4}>
          <BaseSelect.Popup className={`${POPUP} min-w-(--anchor-width) rounded-menu p-1`}>
            {items.map(({ value: itemValue, label, icon, disabled: itemDisabled }) => (
              <BaseSelect.Item key={itemValue} value={itemValue} label={typedKeys(label)} disabled={itemDisabled} className={`${ROW} data-highlighted:bg-fill-hover`}>
                {icon && <Icon name={icon} />}
                <BaseSelect.ItemText className="min-w-0 flex-1">{label}</BaseSelect.ItemText>
                {/* 자리는 늘 비워 둔다. 무엇을 골랐는지에 따라 목록의 너비가 달라지지 않는다. */}
                <span className="size-icon-sm shrink-0 text-tertiary in-data-disabled:text-disabled">
                  <BaseSelect.ItemIndicator><Icon name="check" /></BaseSelect.ItemIndicator>
                </span>
              </BaseSelect.Item>
            ))}
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
