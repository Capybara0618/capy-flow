import {asFilter, listing, type Filter} from './model'

const key = 'capy.writing.origin.v1'

export function remember(filter:Filter, slug:string) {
  const el = document.getElementById('row-' + slug)
  if (!el) return
  try {
    sessionStorage.setItem(key, JSON.stringify({filter, slug, top:el.getBoundingClientRect().top}))
  } catch {}
}

// Carry the originating category and article through a chain of neighbouring articles.
// A copied link never includes pixel coordinates, arbitrary paths, or search terms.
export function source(filter: Filter, slug: string) {
  return '?from=' + filter + '&at=' + encodeURIComponent(slug)
}

export function origin() {
  const params = new URLSearchParams(location.search)
  const filter = asFilter(params.get('from'))
  const slug = params.get('at') || ''
  const base = listing(filter)
  if (!/^[a-z0-9-]+$/.test(slug)) return {back: base, suffix:''}
  return {back:base + (base.includes('?')?'&':'?') + 'back=' + slug, suffix:source(filter,slug)}
}

export function restore(filter:Filter, slug:string) {
  const row = document.getElementById('row-' + slug)
  if (!row) return
  let top = Math.max(60,(innerHeight - row.offsetHeight)/2)
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (saved && saved.slug === slug && saved.filter === filter && Number.isFinite(saved.top)) {
      top = Math.max(0, Math.min(saved.top, innerHeight - row.offsetHeight))
    }
  } catch {}
  scrollBy(0,row.getBoundingClientRect().top-top)
  row.focus({preventScroll:true})
}
