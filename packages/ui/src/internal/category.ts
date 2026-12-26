/** 분류 색 여덟 가지. Tailwind와 oxlint는 통째로 적은 이름만 본다. */
export const CATEGORIES = {
  1: 'bg-category-1-subtle text-category-1',
  2: 'bg-category-2-subtle text-category-2',
  3: 'bg-category-3-subtle text-category-3',
  4: 'bg-category-4-subtle text-category-4',
  5: 'bg-category-5-subtle text-category-5',
  6: 'bg-category-6-subtle text-category-6',
  7: 'bg-category-7-subtle text-category-7',
  8: 'bg-category-8-subtle text-category-8',
}

export type Category = keyof typeof CATEGORIES
