/** 테두리로만 알아보는 입력 요소의 겉모습. 높이와 안쪽 여백은 쓰는 쪽이 더한다. button에도 맞는 것만 둔다. */
export const CONTROL =
  'w-full rounded-field border border-strong bg-raised text-ui text-primary outline-offset-2 outline-focus focus-visible:outline-2 aria-invalid:border-invalid data-disabled:border-default data-disabled:bg-inset data-disabled:text-disabled'

/** 글을 적는 요소에만 더한다. */
export const PLACEHOLDER = 'placeholder:text-tertiary data-disabled:placeholder:text-disabled'
