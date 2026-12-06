import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { onLeave, shortDate, today } from './handoff'
import type { Board } from './handoff'
import type { Editor } from './Editor'

export type Panel = 'tasks' | 'document' | 'people'
const views = [
  { key: 'tasks', label: '업무' },
  { key: 'document', label: '문서' },
] as const

const paths = {
  tasks: 'M9 4h10a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5V10 M2.7 5.8l2.1 2L9.1 3 M8.5 12.5H16 M8.5 16H14',
  document: 'M6.5 2.8h7.6l4.9 5v11.8a1.6 1.6 0 0 1-1.6 1.6H6.5a1.6 1.6 0 0 1-1.6-1.6V4.4a1.6 1.6 0 0 1 1.6-1.6z M14.1 3v5H19 M8.5 12h7 M8.5 15.5h5.2',
  people: 'M15.5 19.8v-1.7a4.7 4.7 0 0 0-4.7-4.7h-2a4.7 4.7 0 0 0-4.7 4.7v1.7 M13 7.4a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0z M15.1 4.7a3.2 3.2 0 0 1 .2 6 M17.2 13.6a4.7 4.7 0 0 1 3.4 4.5v1.7',
  channel: 'M9.9 3.5 7.5 20.5 M16.5 3.5l-2.4 17 M4 8.8h16.4 M3.3 15.2h16.4',
  chevron: 'm9.5 5.8 6 6.2-6 6.2',
  close: 'm6 6 12 12 M18 6 6 18',
  panel: 'M4 4.5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z M15 5v14',
  transfer: 'M8.5 6.2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2.5 M12 4h8v8 M20 4 10 14',
  send: 'M12 19V5 M5.8 11.2 12 5l6.2 6.2',
  pin: 'm8.7 3.3 11.6 5.8-1 2-2.1.1-2.4 3.7.4 2.3-1 1.9-4.5-2.3-3.2 5.1 1.7-5.8-4.5-2.3 1-1.9 2.2-.9 1.6-4.1-1.1-1.7z',
  workspace: 'm12 3 8.5 4.8L12 12.7 3.5 7.8 12 3z M3.5 12.1 12 17l8.5-4.9 M3.5 16.4l8.5 4.9 8.5-4.9',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg className="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" focusable="false" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
}

export function Brand() {
  return <div className="brand" aria-label="PACE"><i aria-hidden="true" className="brand-mark" /><b>PACE</b></div>
}

type OpenEditor = (editor: Editor, trigger: HTMLElement) => void

export function Sidebar({ board, panel, select, open, offline, busy }: {
  board: Board; panel: Panel | null; select: (panel: Panel | null, trigger: HTMLElement) => void
  open: OpenEditor; offline: boolean; busy: boolean
}) {
  const date = today()
  return <aside className="sidebar" aria-label={board.workspace}>
    <Brand />
    <nav aria-label="워크스페이스 탐색">
      <h2 className="workspace-name">{board.workspace}</h2>
      <button className={!panel ? 'selected' : ''} aria-label="제품 개발" title="제품 개발" aria-pressed={!panel}
        onClick={e => select(null, e.currentTarget)}><Icon name="channel" /><span className="nav-name">제품 개발</span></button>
      <div className="resource-links">
        {views.map(v => <button key={v.key} title={v.label} aria-label={v.label} aria-pressed={panel === v.key}
          className={panel === v.key ? 'selected' : ''} onClick={e => select(v.key, e.currentTarget)}>
          <Icon name={v.key} /><span className="nav-name">{v.label}</span>
        </button>)}
      </div>
      <button className={'team-heading' + (panel === 'people' ? ' selected' : '')} title="팀원" aria-label="팀원"
        aria-pressed={panel === 'people'} onClick={e => select('people', e.currentTarget)}>
        <Icon name="people" /><span className="nav-name">팀원</span><Icon name="chevron" />
      </button>
      <ul className="rail-members">{board.members.map(person => {
        const away = onLeave(person, date)
        return <li key={person.id}><button aria-label={person.name + ' 일정 보기'} disabled={busy}
          onClick={e => open({ kind: 'leave', member: person }, e.currentTarget)}>
          <i aria-hidden="true" className={'dot' + (away ? ' away' : '')} /><span>{person.name}</span>
          {away && <small>휴가 중</small>}
        </button></li>
      })}</ul>
    </nav>
    <div className="connection" title={offline ? '서버 연결 끊김' : '로컬 워크스페이스'}>
      <Icon name="workspace" /><span>{offline ? '서버 연결 끊김' : '로컬 워크스페이스'}</span>
    </div>
  </aside>
}

export function PanelFrame({ title, close, busy, children }: {
  title: string; close: () => void; busy: boolean; children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }) }, [title])
  return <aside className="inspector" aria-labelledby="panel-title" onKeyDown={event => {
    if (event.key === 'Escape' && !busy && !event.nativeEvent.isComposing) {
      event.stopPropagation()
      close()
    }
  }}>
    <header className="panel-head"><h2 id="panel-title" ref={heading} tabIndex={-1}>{title}</h2>
      <button className="close" aria-label="닫기" onClick={close} disabled={busy}><Icon name="close" /></button>
    </header>
    <div className="panel-body">{children}</div>
  </aside>
}

export function Inspector({ board, panel, open, close, busy }: {
  board: Board; panel: Panel; open: OpenEditor; close: () => void; busy: boolean
}) {
  const title = { tasks: '연결된 업무', document: '공유 문서', people: '팀원 일정' }[panel]
  const date = today()
  return <PanelFrame title={title} close={close} busy={busy}>
    {panel === 'document' && <article className="doc-body"><h3>{board.document.title}</h3><p>{board.document.body}</p></article>}
    {panel === 'people' && <ul className="people-list">{board.members.map(person => {
      const away = onLeave(person, date)
      return <li key={person.id}><button id={'person-' + person.id} disabled={busy} aria-label={person.name + ' 휴가 일정 편집'}
        onClick={e => open({ kind: 'leave', member: person }, e.currentTarget)}>
        <span className="person-name"><b>{person.name}</b>
          {person.awayFrom && <small>{shortDate(person.awayFrom)} ~ {shortDate(person.awayUntil)}</small>}</span>
        <span className="availability"><i className={'dot' + (away ? ' away' : '')} />{away ? '휴가 중' : '근무'}</span>
      </button></li>
    })}</ul>}
    {panel === 'tasks' && (board.tasks.length ? <ul className="task-list">{board.tasks.map(task => {
      const person = board.members.find(m => m.id === task.assigneeId)
      return <li key={task.id}><button id={'listed-task-' + task.id} disabled={busy} onClick={e => open({ kind: 'task', task }, e.currentTarget)}>
        <Icon name="tasks" /><span><strong>{task.title}</strong>
          <small>{person?.name ?? '미지정'} · {task.dueDate ? shortDate(task.dueDate) + ' 마감' : '마감 미정'}</small>
          {onLeave(person, task.dueDate) && <em className="conflict">휴가와 마감 겹침</em>}
        </span>
      </button></li>
    })}</ul> : <p className="empty-tasks">메시지에서 업무를 만들면 여기에 표시됩니다.</p>)}
  </PanelFrame>
}
