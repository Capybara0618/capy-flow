export type Theme = 'night' | 'day'
// Match the browser chrome to the paper behind the fixed navigation bar.
export const paper = {day:'#fcfaf6',night:'#1c1b19'} as const
export function current(): Theme {
  return document.documentElement.dataset.theme === 'night' ? 'night' : 'day'
}
export function commit(next: Theme) {
  if (current() === next) return
  document.documentElement.dataset.theme = next
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',paper[next])
  try {localStorage.setItem('capyflow.theme',next)} catch {}
  window.dispatchEvent(new Event('capy:theme-changed'))
}
export function toggle() {
  const next = current() === 'day' ? 'night' : 'day'
  // A mounted hero can defer the change until its replacement has loaded.
  const intent = new CustomEvent('capy:theme-intent',{cancelable:true,detail:next})
  if (window.dispatchEvent(intent)) commit(next)
}
