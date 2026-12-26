import { Field as BaseField } from '@base-ui/react/field'
import type { ReactElement } from 'react'
import { Icon } from '../icon/Icon'

export type FieldProps = {
  label: string
  description?: string
  /** 무엇을 고쳐야 하는지 적는다. 있으면 입력란이 틀렸다고 표시된다. */
  error?: string
  /** TextField, Textarea, Select 가운데 하나 */
  children: ReactElement
}

export function Field({ label, description, error, children }: FieldProps): ReactElement {
  return (
    // dirty를 켜 두면 Base UI가 빈 required를 스스로 틀렸다고 표시한다. 그러면 까닭 없이 테두리만 붉다.
    <BaseField.Root invalid={Boolean(error)} dirty={false} className="flex w-full min-w-0 flex-col">
      <BaseField.Label className="mb-1.5 text-ui font-medium">{label}</BaseField.Label>
      {children}
      {description && <BaseField.Description className="mt-1.5 text-meta text-secondary">{description}</BaseField.Description>}
      {/* Base UI는 오류를 입력란의 설명으로만 잇는다. 뜨는 순간 읽히려면 이 요소가 오류보다 먼저 있어야 한다. */}
      <div aria-live="polite">
        {error && (
          <BaseField.Error match className="mt-1.5 flex gap-1 text-meta text-danger">
            <span className="flex h-lh items-center"><Icon name="circle-alert" /></span>
            <span className="min-w-0">{error}</span>
          </BaseField.Error>
        )}
      </div>
    </BaseField.Root>
  )
}
