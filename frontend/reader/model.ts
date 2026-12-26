export const categories = {
  all: '全部', tech: '技术学习', project: '项目记录', essay: '生活随笔', review: '乐评豚'
} as const
export type Category = Exclude<keyof typeof categories, 'all'>
export type Filter = keyof typeof categories

export type Summary = {
  slug: string
  title: string
  category: Category
  date: string
  excerpt: string
}
export type SearchItem = Summary & {text: string}

export function asFilter(value: string | null): Filter {
  return value && Object.hasOwn(categories, value) ? value as Filter : 'all'
}

export function listing(filter: Filter) {
  return '/writing/' + (filter === 'all' ? '' : '?category=' + filter)
}

export function storyPath(slug: string) {
  return '/writing/' + encodeURIComponent(slug) + '/'
}

export function dateLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return y + ' 年 ' + m + ' 月 ' + d + ' 日'
}
