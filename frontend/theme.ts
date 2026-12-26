export type Theme = 'night' | 'day'
export function current(): Theme {
  return document.documentElement.dataset.theme === 'night' ? 'night' : 'day'
}
export function commit(next: Theme) {
  if (current() === next) return
  document.documentElement.dataset.theme = next
  try {localStorage.setItem('capyflow.theme',next)} catch {}
  window.dispatchEvent(new Event('capy:theme-changed'))
}
export function toggle() {
  const next = current() === 'day' ? 'night' : 'day'
  // A mounted hero can defer the change until its replacement has loaded.
  const intent = new CustomEvent('capy:theme-intent',{cancelable:true,detail:next})
  if (window.dispatchEvent(intent)) commit(next)
}
