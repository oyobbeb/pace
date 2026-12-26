import type { ReactElement, ReactNode } from 'react'

/** 누를 수 있는 자리. 그린 모양보다 사방 3px 넓고, 음수 여백이 그만큼을 되돌려 모양이 위아래 글의 왼쪽 끝에 맞는다. */
export const TARGET = 'group/toggle flex -m-0.75 p-0.75 outline-none'

/** 그린 모양의 색과 테두리. 크기와 모서리는 쓰는 쪽이 더한다. 투명한 테두리는 강제 색 모드에서 보인다. */
export const SHAPE =
  'border border-strong bg-raised text-on-checked outline-offset-2 outline-focus group-focus-visible/toggle:outline-2 group-not-data-unchecked/toggle:border-transparent group-not-data-unchecked/toggle:bg-checked group-data-disabled/toggle:border-dashed group-data-disabled/toggle:border-default group-data-disabled/toggle:bg-inset group-data-disabled/toggle:text-disabled'

/** 이름을 오른쪽에 적는다. 이름을 눌러도 켜지고 꺼진다. relative가 없으면 숨긴 이름과 input이 스크롤 영역을 벗어나 페이지를 늘린다. */
export function ToggleLabel({ label, hidden, children }: { label: string; hidden?: boolean; children: ReactNode }): ReactElement {
  return (
    <label className="relative flex w-fit gap-2 text-ui has-data-disabled:text-disabled">
      <span className="flex h-lh items-center">{children}</span>
      <span className={hidden ? 'sr-only' : 'wrap-anywhere'}>{label}</span>
    </label>
  )
}
