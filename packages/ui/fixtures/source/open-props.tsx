import type { ComponentProps } from 'react'

const BASE = 'text-caption'

export const Badge = (props: ComponentProps<'span'>) => <span className={BASE} {...props} />
