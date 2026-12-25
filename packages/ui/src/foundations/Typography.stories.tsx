import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = { tags: ['foundation'] } satisfies Meta
export default meta

const STYLES = [
  ['text-title-xl', '2027년 1분기 제품 계획'],
  ['text-title-lg', '디자인팀 휴가 일정'],
  ['text-title-md', '결제 오류 대응 회의록'],
  ['text-title-sm', '이번 주에 끝낼 일'],
  ['text-doc', '배포는 목요일 오후 2시에 시작한다. 문제가 생기면 이전 버전으로 되돌리고, 원인과 다음에 할 일을 이 문서에 남긴다.'],
  ['text-chat', '시안 올렸어요. 내일 오전까지 의견 주시면 반영해서 금요일에 다시 보여 드릴게요.'],
  ['text-ui-reading', '담당자가 다음 주에 휴가라서 마감일을 12월 31일로 옮겼습니다.'],
  ['text-ui', '로그인 화면 안내 문구 고치기'],
  ['text-meta', '김서연 님이 3시간 전에 고침'],
  ['text-caption', '댓글 4개, 첨부 파일 2개'],
  ['text-micro', '⌘K 12:30 99+'],
] as const

export const Styles: StoryObj<typeof meta> = {
  render: () => (
    <dl className="grid max-w-document-measure gap-6">
      {STYLES.map(([style, sample]) => (
        <div key={style}>
          <dt className="mb-1 font-mono text-caption text-secondary">{style}</dt>
          <dd className={style}>{sample}</dd>
        </div>
      ))}
    </dl>
  ),
}
