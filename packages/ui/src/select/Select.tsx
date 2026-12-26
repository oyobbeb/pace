import { Select as BaseSelect } from '@base-ui/react/select'
import { type ComponentPropsWithRef, type ReactElement, useRef } from 'react'
import { Icon, type IconName } from '../icon/Icon'
import { CONTROL, CONTROL_SIZES } from '../internal/control'
import { POPUP, ROW } from '../internal/popup'
import { typedKeys } from '../internal/typed-keys'
import { useFormValue } from '../internal/use-form-value'

export type SelectItem<Value extends string> = {
  value: Value
  label: string
  icon?: IconName
  disabled?: boolean
}

export type SelectProps<Value extends string> = Omit<ComponentPropsWithRef<'button'>, 'className' | 'style' | 'children' | 'type' | 'form' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'> & {
  items: readonly SelectItem<Value>[]
  /** 고른 것이 없으면 빈 글자를 준다. items에 없는 값이면 placeholder가 보이고, 값은 바꾸지 않는다. */
  value?: Value
  defaultValue?: Value
  onValueChange?: (value: Value) => void
  /** 상자와 목록을 모두 떠났을 때. 목록을 여닫고 고르는 동안에는 부르지 않는다. */
  onBlur?: () => void
  placeholder?: string
  /** @default 'md' */
  size?: 'sm' | 'md' | 'lg'
  /** 화면 낭독기에 꼭 골라야 한다고 알린다. 비었는지는 앱이 보고 Field의 error로 알린다. 브라우저는 막지 않고 폼을 보낸다. */
  required?: boolean
}

export function Select<Value extends string>({
  items, value, defaultValue, onValueChange, placeholder, size = 'md', disabled, name, required, onBlur, ...props
}: SelectProps<Value>): ReactElement {
  const [current, pick, input] = useFormValue<Value | null>(value, defaultValue ?? null)
  const popup = useRef<HTMLDivElement>(null)
  const chosen = items.find(item => item.value === current)
  return (
    <BaseSelect.Root
      inputRef={input}
      value={current}
      // Base UI는 같은 값을 다시 골라도, 닫힌 상자에서 글자를 칠 때마다도 부른다.
      onValueChange={next => {
        if (next === current || next === null) return
        pick(next)
        onValueChange?.(next)
      }}
      onOpenChange={(_, { reason }) => { if (reason === 'focus-out') onBlur?.() }}
      disabled={disabled}
      name={name}
    >
      <BaseSelect.Trigger
        aria-required={required}
        {...props}
        onBlur={event => { if (!popup.current?.contains(event.relatedTarget)) onBlur?.() }}
        style={undefined}
        className={`${CONTROL} ${CONTROL_SIZES[size]} flex items-center gap-2 text-left`}
      >
        <BaseSelect.Value className="flex min-w-0 flex-1 items-center gap-2">
          {chosen?.icon && <Icon name={chosen.icon} />}
          <span className={`line-clamp-1 wrap-anywhere ${chosen ? '' : 'text-tertiary in-data-disabled:text-disabled'}`}>{chosen ? chosen.label : placeholder}</span>
        </BaseSelect.Value>
        <Icon name="chevron-down" />
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        {/* 고른 항목이 items에서 빠지면 Base UI는 처음 값으로 되돌리고 onValueChange까지 부른다. 목록을 새로 만들면 그러지 않는다. */}
        <BaseSelect.Positioner key={items.map(item => item.value).join()} alignItemWithTrigger={false} align="start" sideOffset={4}>
          <BaseSelect.Popup ref={popup} className={`${POPUP} min-w-(--anchor-width) rounded-menu p-1`}>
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
