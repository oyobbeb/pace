import { useEffect, useRef, useState } from 'react'
import { LeaveEditor, TaskEditor } from './Editor'
import type { Editor } from './Editor'
import { CommandError, readBoard, submit } from './handoff'
import type { Board, Command } from './handoff'

import { Brand, Icon, Inspector, Sidebar } from './Workspace'
import type { Panel } from './Workspace'

function commandID() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 15) | 64
  bytes[8] = (bytes[8]! & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export function App() {
  const [board, setBoard] = useState<Board>()
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const [draft, setDraft] = useState('')
  const [editor, setEditor] = useState<Editor>()
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const intent = useRef<{ key: string; id: string } | undefined>(undefined)

  const [panel, setPanel] = useState<Panel | null>(null)
  const panelTrigger = useRef<HTMLElement | null>(null)
  const editorTrigger = useRef<HTMLElement | null>(null)
  const revision = useRef(0)
  const timeline = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)

  useEffect(() => {
    const ac = new AbortController()
    let loading = false
    let firstRequest = true
    async function refresh() {
      if (locked.current || loading || (!firstRequest && document.hidden)) return
      firstRequest = false
      loading = true
      const generation = revision.current
      try {
        const next = await readBoard(ac.signal)
        if (!ac.signal.aborted && generation === revision.current && !locked.current) {
          setBoard(next)
          setFailed(false)
        }
      } catch {
        if (!ac.signal.aborted && generation === revision.current) setFailed(true)
      } finally { loading = false }
    }
    void refresh()
    const interval = window.setInterval(refresh, 7000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      ac.abort()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [attempt])

  const lastMessageId = board?.messages.at(-1)?.id
  useEffect(() => {
    const list = timeline.current
    if (list && pinned.current) list.scrollTop = list.scrollHeight
  }, [lastMessageId])

  const sourceId = editor?.kind === 'task' ? editor.task.messageId : editor?.kind === 'create' ? editor.message.id : undefined
  useEffect(() => {
    const list = timeline.current
    const source = sourceId && document.getElementById('message-' + sourceId)
    if (!list || !source || !list.clientHeight) return
    const item = source.getBoundingClientRect()
    const viewport = list.getBoundingClientRect()
    if (item.top < viewport.top || item.bottom > viewport.bottom) list.scrollTop += item.top - viewport.top
  }, [sourceId])

  function restore(trigger: HTMLElement | null) {
    requestAnimationFrame(() => {
      const target = trigger?.isConnected ? trigger : trigger?.id && document.getElementById(trigger.id)
      if (target) target.focus({ preventScroll: true })
    })
  }

  function select(next: Panel | null, trigger: HTMLElement) {
    if (locked.current) return
    panelTrigger.current = trigger
    setEditor(undefined)
    setError('')
    setPanel(next)
  }

  function open(next: Editor, trigger: HTMLElement) {
    if (locked.current) return
    editorTrigger.current = trigger
    setError('')
    setStatus('')
    setEditor(next)
  }

  function closeEditor() {
    setEditor(undefined)
    setError('')
    restore(editorTrigger.current)
  }

  function closePanel() {
    setPanel(null)
    setError('')
    restore(panelTrigger.current)
  }

  async function save(command: Command) {
    if (locked.current) return
    locked.current = true
    revision.current++
    setBusy(true)
    setError('')
    setStatus('')
    try {
      const key = JSON.stringify(command)
      if (intent.current?.key !== key) intent.current = { key, id: commandID() }
      const result = await submit(command, intent.current.id)
      const fresh = await readBoard()
      if (command.action === 'sendMessage') pinned.current = true
      setBoard(fresh)
      setFailed(false)
      intent.current = undefined
      if (command.action === 'sendMessage') {
        setDraft('')
        setStatus('메시지를 보냈어요.')
      } else {
        const created = command.action === 'createTask' && fresh.tasks.find(t => t.id === result.id)
        if (created) setEditor({ kind: 'task', task: created })
        else closeEditor()
        setStatus(command.action === 'createTask' ? '업무를 만들었어요.' : '변경을 저장했어요.')
      }
    } catch (cause) {
      if (cause instanceof CommandError && cause.status === 409) {
        try {
          const fresh = await readBoard()
          setBoard(fresh)
          if (command.action === 'reassignTask') {
            const changed = fresh.tasks.find(t => t.id === command.taskId)
            setEditor(changed ? { kind: 'task', task: changed } : undefined)
          }
          intent.current = undefined
          setError('다른 변경이 먼저 저장됐어요. 최신 내용을 확인한 뒤 다시 시도해 주세요.')
        } catch { setError('최신 내용을 불러오지 못했어요. 연결을 확인해 주세요.') }
      } else {
        setError(cause instanceof CommandError ? cause.message : '서버 응답을 확인하지 못했어요. 같은 내용으로 다시 시도할 수 있어요.')
      }
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  if (!board) return <div className="loading-shell"><aside className="sidebar"><Brand /></aside><main className="start">
    {failed ? <div role="alert"><h1>워크스페이스에 연결할 수 없어요</h1>
      <p>PACE 폴더에서 <code>make demo</code>를 실행한 뒤 다시 연결하세요.</p>
      <button className="solid" onClick={() => { setFailed(false); retry(n => n + 1) }}>다시 연결</button>
    </div> : <p role="status">워크스페이스를 불러오는 중…</p>}
  </main></div>

  const shared = { busy, error, close: closeEditor, save }
  const inspectorOpen = Boolean(panel || editor)
  const linkedTasks = new Map<string, Board['tasks']>()
  for (const task of board.tasks) {
    const group = linkedTasks.get(task.messageId)
    if (group) group.push(task)
    else linkedTasks.set(task.messageId, [task])
  }

  return <div className={'app-shell' + (inspectorOpen ? ' inspecting' : '')}>
    <Sidebar board={board} panel={panel} select={select} open={open} offline={failed} busy={busy} />
    <main className="channel">
      <header className="channel-head reading-width">
        <div className="channel-title"><Icon name="channel" /><h1>제품 개발</h1></div>
        <button className="member-count" onClick={e => select('people', e.currentTarget)} aria-label={'팀원 ' + board.members.length + '명 보기'}>
          <Icon name="people" />{board.members.length}명
        </button>
      </header>
      <div className="pin-row reading-width"><button className="pin" onClick={e => select('document', e.currentTarget)}>
        <Icon name="pin" /><span>{board.document.title}</span>
      </button></div>
      {!editor && error && <p role="alert" className="notice channel-error">{error}</p>}
      <div className="timeline" ref={timeline} onScroll={e => {
        const list = e.currentTarget
        pinned.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48
      }} role="region" aria-label="채널 대화" tabIndex={0}>
        {board.messages.length === 0 && <p className="empty">팀의 첫 메시지를 남겨 주세요.</p>}
        <ul className="messages reading-width">{board.messages.map(msg => {
          const author = board.members.find(m => m.id === msg.author)?.name ?? msg.author
          return <li key={msg.id} id={'message-' + msg.id} className={sourceId === msg.id ? 'source-selected' : undefined}>
            <b className="byline">{author}</b>
            <div className="message-body"><p>{msg.body}</p>
              {linkedTasks.get(msg.id)?.map(task => <button key={task.id} className="linked-task" id={'linked-' + task.id}
                aria-pressed={editor?.kind === 'task' && task.id === editor.task.id} disabled={busy}
                onClick={e => open({ kind: 'task', task }, e.currentTarget)}><Icon name="tasks" /><span>{task.title}</span><Icon name="chevron" /></button>)}
              <button className="link-btn" disabled={busy} onClick={e => open({ kind: 'create', message: msg }, e.currentTarget)}>
                <Icon name="transfer" />업무로 만들기
              </button>
            </div>
          </li>
        })}</ul>
      </div>
      <div className="compose-box reading-width"><form className="composer" onSubmit={e => {
        e.preventDefault()
        if (draft.trim()) void save({ action: 'sendMessage', body: draft.trim() })
      }}>
        <label htmlFor="message" className="sr-only">새 메시지</label>
        <textarea id="message" placeholder="#제품 개발에 메시지 보내기" value={draft}
          disabled={busy} onChange={e => setDraft(e.target.value)} onKeyDown={e => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
              e.preventDefault()
              if (draft.trim()) e.currentTarget.form?.requestSubmit()
            }
          }} required maxLength={8000} />
        <div className="compose-actions"><kbd><span className="mac-key">⌘</span><span className="other-key">Ctrl</span> ↵</kbd><button className="send" disabled={busy || !draft.trim()}>
          <span className="sr-only">보내기</span><Icon name="send" />
        </button></div>
      </form></div>
    </main>
    {!editor && panel && <Inspector board={board} panel={panel} open={open} close={closePanel} busy={busy} />}
    <p className="sr-only" role="status">{status}</p>
    {editor?.kind === 'leave' && <LeaveEditor key={editor.member.id} member={editor.member} {...shared} />}
    {editor && editor.kind !== 'leave' && <TaskEditor key={editor.kind === 'task' ? editor.task.id + ':' + editor.task.version : editor.message.id} board={board} editor={editor} {...shared} />}
  </div>
}
