import type { ComponentProps } from 'react'

const BASE = 'text-caption'

export const OpenProps = (props: ComponentProps<'span'>) => <span className={BASE} {...props} />
