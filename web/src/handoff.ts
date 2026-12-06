export type Member = { id: string; name: string; awayFrom: string; awayUntil: string }
export type Message = { id: string; author: string; body: string }
export type Task = {
  id: string; title: string; messageId: string; assigneeId: string; dueDate: string; version: number
}
export type Board = {
  workspace: string
  members: Member[]
  messages: Message[]
  tasks: Task[]
  document: { title: string; body: string }
}
export type Command =
  | { action: 'sendMessage'; body: string }
  | { action: 'createTask'; messageId: string; title: string; assigneeId: string; dueDate: string }
  | { action: 'reassignTask'; taskId: string; version: number; assigneeId: string; dueDate: string }
  | { action: 'setLeave'; assigneeId: string; awayFrom: string; awayUntil: string }

export class CommandError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

type NativeReply = { status: number; body: unknown }
type Operation = Command['action'] | 'snapshot'
type NativeBridge = {
  postMessage(input: { operation: Operation; payload?: object }): Promise<NativeReply>
}

function desktopBridge(): NativeBridge | undefined {
  return (window as Window & { webkit?: { messageHandlers?: { paceAPI?: NativeBridge } } })
    .webkit?.messageHandlers?.paceAPI
}

export async function readBoard(signal?: AbortSignal): Promise<Board> {
  const native = desktopBridge()
  if (native) {
    const reply = await native.postMessage({ operation: 'snapshot' })
    if (signal?.aborted) throw new DOMException('Request aborted', 'AbortError')
    if (reply.status !== 200) throw new Error('워크스페이스에 연결할 수 없어요.')
    return reply.body as Board
  }
  const response = await fetch('/api/handoff', { signal, cache: 'no-store' })
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('인계 데스크에 연결할 수 없어요.')
  }
  return response.json()
}

export async function submit(command: Command, commandId: string): Promise<{ id?: string }> {
  const { action, ...fields } = command
  const payload = { ...fields, commandId }
  const native = desktopBridge()
  let status: number
  let body: { id?: string; message?: string; error?: string } | null
  if (native) {
    const reply = await native.postMessage({ operation: action, payload })
    status = reply.status
    body = reply.body as typeof body
  } else {
    const response = await fetch('/api/handoff/' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    status = response.status
    body = await response.json().catch(() => null)
  }
  if (status < 200 || status >= 300 || !body) {
    throw new CommandError(status, body?.message ?? body?.error ?? '저장하지 못했어요. 다시 시도해 주세요.')
  }
  return body
}

export function onLeave(person: Member | undefined, date: string): boolean {
  return !!(person?.awayFrom && person.awayUntil && date >= person.awayFrom && date <= person.awayUntil)
}

export function shortDate(iso: string): string {
  const [, month, day] = iso.split('-')
  return Number(month) + '월 ' + Number(day) + '일'
}

// All-day leave is recorded on the workspace's Korean calendar.
export function today(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}
