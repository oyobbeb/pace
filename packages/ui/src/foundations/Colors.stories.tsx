import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ReactNode } from 'react'

const meta = { tags: ['foundation'] } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

// Tailwind는 소스에 그대로 적힌 이름만 클래스로 만든다. 이름을 조립하지 않는다.
const BACKGROUNDS = [
  'bg-canvas', 'bg-panel', 'bg-sidebar', 'bg-raised', 'bg-inset', 'bg-hover', 'bg-active', 'bg-selected',
  'bg-accent', 'bg-accent-hover', 'bg-accent-subtle', 'bg-checked',
  'bg-fill-hover', 'bg-fill-pressed', 'bg-fill-selected', 'bg-overlay',
  'bg-success-hover', 'bg-warning-hover', 'bg-danger-hover', 'bg-info-hover',
]
const BORDERS = [
  'border-subtle', 'border-default', 'border-strong', 'border-invalid',
  'border-success', 'border-warning', 'border-danger', 'border-info',
]
const TEXTS = ['text-primary', 'text-secondary', 'text-tertiary', 'text-accent']
const TEXTS_ON_FILL = [
  ['text-on-accent', 'bg-accent'],
  ['text-on-checked', 'bg-checked'],
] as const

const STATUSES = [
  ['성공', 'bg-success-subtle text-success', 'bg-success'],
  ['주의', 'bg-warning-subtle text-warning', 'bg-warning'],
  ['위험', 'bg-danger-subtle text-danger', 'bg-danger'],
  ['정보', 'bg-info-subtle text-info', 'bg-info'],
] as const
const CATEGORIES = [
  ['분류 1', 'bg-category-1-subtle text-category-1', 'bg-category-1'],
  ['분류 2', 'bg-category-2-subtle text-category-2', 'bg-category-2'],
  ['분류 3', 'bg-category-3-subtle text-category-3', 'bg-category-3'],
  ['분류 4', 'bg-category-4-subtle text-category-4', 'bg-category-4'],
  ['분류 5', 'bg-category-5-subtle text-category-5', 'bg-category-5'],
  ['분류 6', 'bg-category-6-subtle text-category-6', 'bg-category-6'],
  ['분류 7', 'bg-category-7-subtle text-category-7', 'bg-category-7'],
  ['분류 8', 'bg-category-8-subtle text-category-8', 'bg-category-8'],
] as const

export const Roles: Story = {
  render: () => (
    <div className="grid gap-8">
      <Section title="바탕">
        {BACKGROUNDS.map(name => (
          <Swatch key={name} name={name}>
            <div className={`h-12 rounded-md border border-subtle ${name}`} />
          </Swatch>
        ))}
      </Section>
      <Section title="글자">
        {TEXTS.map(name => (
          <Swatch key={name} name={name}><p className={`py-3 text-title-sm ${name}`}>휴가 신청</p></Swatch>
        ))}
        {TEXTS_ON_FILL.map(([name, fill]) => (
          <Swatch key={name} name={name}><p className={`rounded-md px-3 py-3 text-title-sm ${fill} ${name}`}>휴가 신청</p></Swatch>
        ))}
        <Swatch name="text-disabled">
          <button type="button" disabled className="py-3 text-title-sm text-disabled">휴가 신청</button>
        </Swatch>
      </Section>
      <Section title="테두리와 초점 링">
        {BORDERS.map(name => (
          <Swatch key={name} name={name}><div className={`h-12 rounded-md border ${name}`} /></Swatch>
        ))}
        <Swatch name="outline-focus">
          <div className="h-12 rounded-md outline-2 -outline-offset-2 outline-focus" />
        </Swatch>
      </Section>
    </div>
  ),
}

export const StatusAndCategory: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-12">
      <Pairs title="상태 색" rows={STATUSES} />
      <Pairs title="분류 색" rows={CATEGORIES} />
    </div>
  ),
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-title-sm">{title}</h2>
      <ul className="grid grid-cols-4 gap-4">{children}</ul>
    </section>
  )
}

function Swatch({ name, children }: { name: string; children: ReactNode }) {
  return (
    <li>
      {children}
      <code className="mt-1 block font-mono text-caption text-secondary">{name}</code>
    </li>
  )
}

function Pairs({ title, rows }: { title: string; rows: readonly (readonly [name: string, subtle: string, solid: string])[] }) {
  return (
    <section>
      <h2 className="mb-3 text-title-sm">{title}</h2>
      <ul className="grid gap-2 text-ui font-medium">
        {rows.map(([name, subtle, solid]) => (
          <li key={name} className="flex gap-2">
            <span className={`w-24 rounded-sm px-3 py-1 ${subtle}`}>{name}</span>
            <span className={`w-24 rounded-sm px-3 py-1 text-on-accent ${solid}`}>{name}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
