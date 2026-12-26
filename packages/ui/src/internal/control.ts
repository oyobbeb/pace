/** 테두리로만 알아보는 입력 요소의 겉모습. 높이와 안쪽 여백은 쓰는 쪽이 더한다. button에도 맞는 것만 둔다. */
export const CONTROL =
  'w-full rounded-field border border-strong bg-raised text-ui text-primary outline-offset-2 outline-focus focus-visible:outline-2 aria-invalid:border-invalid data-disabled:border-dashed data-disabled:border-default data-disabled:bg-inset data-disabled:text-disabled'

/** 글을 적는 요소에만 더한다. */
export const PLACEHOLDER = 'placeholder:text-tertiary data-disabled:placeholder:text-disabled'

/** 한 줄짜리 요소의 크기. 나란히 두면 높이가 같다. 높이를 고정하지 않는다. 브라우저 글자 크기를 키우면 함께 커져야 한다. */
export const CONTROL_SIZES = {
  sm: 'min-h-control-sm px-2',
  md: 'min-h-control-md px-3',
  lg: 'min-h-control-lg px-3',
}
