import { useState } from 'react'
import type { FormEvent } from 'react'
import { PanelFrame } from './Workspace'
import { onLeave, shortDate, today } from './handoff'
import type { Board, Command, Member, Message, Task } from './handoff'

export type Editor =
  | { kind: 'create'; message: Message }
  | { kind: 'task'; task: Task }
  | { kind: 'leave'; member: Member }

type Shared = {
  save: (command: Command) => Promise<void>
  busy: boolean
  error: string
  close: () => void
}

export function LeaveEditor({ member, save, ...shared }: Shared & { member: Member }) {
  const [from, setFrom] = useState(member.awayFrom || '')
  const [until, setUntil] = useState(member.awayUntil || '')
  function send(awayFrom: string, awayUntil: string) {
    void save({ action: 'setLeave', assigneeId: member.id, awayFrom, awayUntil })
  }
  return <PanelFrame {...shared} title={member.name + '의 휴가 일정'}>
    {shared.error && <p role="alert" className="notice">{shared.error}</p>}
    <form onSubmit={e => { e.preventDefault(); send(from, until) }}>
      <fieldset disabled={shared.busy}>
        <div className="fields">
          <label>시작일<input type="date" value={from} required onChange={e => setFrom(e.target.value)} /></label>
          <label>종료일<input type="date" value={until} required min={from || undefined} onChange={e => setUntil(e.target.value)} /></label>
        </div>
        <div className="actions">
          {member.awayFrom && <button type="button" className="quiet" onClick={() => send('', '')}>일정 삭제</button>}
          <button className="solid">{shared.busy ? '저장 중…' : '일정 저장'}</button>
        </div>
      </fieldset>
    </form>
  </PanelFrame>
}

export function TaskEditor({ board, editor, save, ...shared }: Shared & { board: Board; editor: Exclude<Editor, { kind: 'leave' }> }) {
  const task = editor.kind === 'task' ? editor.task : undefined
  const source = editor.kind === 'create' ? editor.message : board.messages.find(m => m.id === editor.task.messageId)
  const [title, setTitle] = useState(task?.title ?? source?.body.slice(0, 80) ?? '')
  const [assigneeId, setAssignee] = useState(task?.assigneeId ?? board.members[0]?.id ?? '')
  const [dueDate, setDue] = useState(task?.dueDate ?? today())
  const person = board.members.find(m => m.id === assigneeId)
  const conflict = onLeave(person, dueDate)
  function send(event: FormEvent) {
    event.preventDefault()
    if (task) void save({ action: 'reassignTask', taskId: task.id, version: task.version, assigneeId, dueDate })
    else if (source) void save({ action: 'createTask', messageId: source.id, title: title.trim(), assigneeId, dueDate })
  }
  return <PanelFrame {...shared} title={task ? '업무 상세' : '대화에서 업무 만들기'}>
    {shared.error && <p role="alert" className="notice">{shared.error}</p>}
    <form onSubmit={send}>
      <fieldset disabled={shared.busy}>
        {task ? <h3 className="task-title">{task.title}</h3>
          : <label>업무 제목<input value={title} maxLength={200} required onChange={e => setTitle(e.target.value)} /></label>}
        <div className="fields">
          <label>담당자<select value={assigneeId} onChange={e => setAssignee(e.target.value)} required>
            {board.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select></label>
          <label>마감일<input type="date" required value={dueDate} onChange={e => setDue(e.target.value)} /></label>
        </div>
        {conflict && person && <p role="status" className="notice">마감일이 {person.name}님의 휴가({shortDate(person.awayFrom)} ~ {shortDate(person.awayUntil)})와 겹쳐요. 담당자나 마감일을 조정할 수 있어요.</p>}
        <div className="context">
          <h3>대화 원문</h3>
          {source ? <blockquote><b>{board.members.find(m => m.id === source.author)?.name ?? source.author}</b><p>{source.body}</p></blockquote> : <p>원문을 찾을 수 없어요.</p>}
          <h3>연결 문서</h3>
          <details><summary>{board.document.title}</summary><p>{board.document.body}</p></details>
        </div>
        <div className="actions">
          <button className="solid" disabled={!title.trim() || !assigneeId || !dueDate}>{shared.busy ? '저장 중…' : task ? '변경 저장' : '업무 만들기'}</button>
        </div>
      </fieldset>
    </form>
  </PanelFrame>
}
