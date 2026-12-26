/**
 * 떠 있는 유리 하나. 모서리와 안쪽 여백은 쓰는 쪽이 더한다.
 * 유리에는 outline 클래스를 쓰지 않는다. 유리의 투명한 윤곽선이 대비 증가와 강제 색에서 테두리가 되고, 초점이 올 때 브라우저 기본 링도 막는다.
 */
export const POPUP = 'glass-regular appear max-h-(--available-height) max-w-(--available-width) overflow-y-auto text-ui text-primary'

/** 떠 있는 목록의 한 행. row가 있어야 고른 행의 흐린 글자가 진해진다(tokens.css). 강제 색에서는 색이 모두 같아져, 고른 행은 윤곽선으로 비활성 행은 점선으로 보여 준다. */
export const ROW = 'row flex min-h-row-menu cursor-default items-center gap-2 rounded-menu-item px-2 py-1 select-none -outline-offset-2 outline-focus focus-visible:outline-2 data-disabled:text-disabled forced-colors:data-highlighted:outline-2 forced-colors:data-disabled:border forced-colors:data-disabled:border-dashed'
