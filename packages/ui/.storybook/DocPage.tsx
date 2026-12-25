import { DocsContainer, type DocsContainerProps, Stories, Title, Unstyled, useOf } from '@storybook/addon-docs/blocks'
import type { PropsWithChildren } from 'react'
import { create } from 'storybook/theming'
import type { PaceDoc } from './doc'

const surface = { appContentBg: 'var(--bg-canvas)', appPreviewBg: 'var(--bg-canvas)' }
const THEMES = { light: create({ base: 'light', ...surface }), dark: create({ base: 'dark', ...surface }) }

/** Storybook의 문서 틀은 늘 밝다. 그대로 두면 다크에서 우리 글자가 흰 바탕에 묻힌다. */
export function DocContainer({ context, children }: PropsWithChildren<DocsContainerProps>) {
  const { theme } = context.getStoryContext(context.storyById()).globals
  return <DocsContainer context={context} theme={THEMES[theme === 'dark' ? 'dark' : 'light']}>{children}</DocsContainer>
}

export function DocPage() {
  const { preparedMeta } = useOf('meta', ['meta'])
  const doc: PaceDoc | undefined = preparedMeta.parameters.pace
  return (
    <>
      <Title />
      {doc && <Doc {...doc} />}
      <Stories />
    </>
  )
}

function Doc({ summary, useWhen, avoidWhen, keyboard, status, a11yReviewed }: PaceDoc) {
  const facts = [
    ['쓸 때', useWhen],
    ['쓰지 않을 때', avoidWhen],
    ['상태', status],
    ['접근성 확인', a11yReviewed ?? '아직 안 함'],
  ]
  return (
    <Unstyled>
      <div className="mb-12 grid gap-6 font-sans text-ui-reading text-primary">
        <p>{summary}</p>
        <dl className="grid gap-3">
          {facts.map(([term, description]) => (
            <div key={term}>
              <dt className="text-meta text-secondary">{term}</dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
        {keyboard.length > 0 && <Keyboard rows={keyboard} />}
      </div>
    </Unstyled>
  )
}

function Keyboard({ rows }: { rows: PaceDoc['keyboard'] }) {
  return (
    <table className="w-full text-left">
      <caption className="pb-2 text-left text-title-sm">키보드</caption>
      <thead className="text-meta text-secondary">
        <tr className="border-b border-default">
          <th className="py-2 pr-4 font-medium">키</th>
          <th className="py-2 font-medium">하는 일</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([keys, action]) => (
          <tr key={keys} className="border-b border-subtle">
            <td className="py-2 pr-4 font-mono text-ui">{keys}</td>
            <td className="py-2">{action}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
