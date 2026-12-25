const statuses = ['experimental', 'ready', 'deprecated'] as const

export type PaceDoc = {
  summary: string
  useWhen: string
  avoidWhen: string
  /** 키보드로 하는 일이 없는 컴포넌트는 빈 배열로 그렇다고 적는다. */
  keyboard: [keys: string, action: string][]
  status: (typeof statuses)[number]
  /** 사람이 접근성을 확인한 날. YYYY-MM-DD. ready에만 필수다. */
  a11yReviewed?: string
}

const isFilled = (value: unknown) => typeof value === 'string' && value.trim() !== ''
/** 2월 30일을 3월 2일로 넘겨 읽는 브라우저가 있어, 읽은 날을 다시 적어 견준다. */
const isDate = (value: unknown) => typeof value === 'string' && new Date(value).toJSON()?.slice(0, 10) === value

/** 스토리의 parameters.pace가 문서 노릇을 하는지 본다. 빠진 것은 한 번에 모두 알린다. */
export function assertDoc(title: string, doc: unknown): asserts doc is PaceDoc {
  const { summary, useWhen, avoidWhen, keyboard, status, a11yReviewed } = (doc ?? {}) as Record<keyof PaceDoc, unknown>
  const problems: string[] = []

  const empty = Object.entries({ summary, useWhen, avoidWhen }).filter(([, value]) => !isFilled(value))
  if (empty.length > 0) problems.push(`빈 항목: ${empty.map(([name]) => name).join(', ')}`)

  const isRow = (row: unknown) => Array.isArray(row) && row.length === 2 && row.every(isFilled)
  if (!Array.isArray(keyboard) || !keyboard.every(isRow)) problems.push('keyboard는 [키, 하는 일]의 배열이어야 한다')
  if (!statuses.some(known => known === status)) problems.push(`status는 ${statuses.join(', ')} 가운데 하나여야 한다`)
  if (a11yReviewed === undefined) {
    if (status === 'ready') problems.push('ready에는 a11yReviewed가 있어야 한다')
  } else if (!isDate(a11yReviewed)) {
    problems.push('a11yReviewed는 YYYY-MM-DD로 적은 실제 날짜여야 한다')
  }

  if (problems.length > 0) throw new Error(`${title}: parameters.pace: ${problems.join('. ')}`)
}
