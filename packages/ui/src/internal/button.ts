/** Button과 IconButton이 함께 쓰는 겉모습. 크기는 쓰는 쪽이 더한다. */
export const BASE =
  'inline-flex items-center justify-center rounded-button text-ui font-medium whitespace-nowrap outline-offset-2 outline-focus focus-visible:outline-2 data-disabled:text-disabled'

// 투명한 테두리는 강제 색 모드에서 보인다. 없으면 버튼이 그냥 글자처럼 보인다.
export const VARIANTS = {
  // 비활성 글자는 파란 바탕에서 읽히지 않아 바탕도 바꾼다.
  primary: 'border border-transparent bg-accent text-on-accent not-data-disabled:hover:bg-accent-hover data-disabled:bg-inset',
  secondary: 'border border-default bg-raised text-primary not-data-disabled:hover:bg-hover',
  ghost: 'border border-transparent text-primary not-data-disabled:hover:bg-fill-hover',
  danger: 'border border-transparent bg-danger-subtle text-danger not-data-disabled:hover:border-danger',
}
