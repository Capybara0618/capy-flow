import {useEffect, useState} from 'react'

type Bookmark = {id:string, ratio:number, percent:number}

function valid(value:unknown): value is Bookmark {
  if (!value || typeof value !== 'object') return false
  const v = value as Bookmark
  return typeof v.id==='string' && Number.isFinite(v.ratio) && v.ratio>=0 && v.ratio<=1 &&
    Number.isInteger(v.percent) && v.percent>0 && v.percent<100
}
const bound = (n:number) => Math.min(1,Math.max(0,n))
const top = (el:Element) => el.getBoundingClientRect().top+window.scrollY
// Keep the reading cursor below both sticky rows on narrow windows.
const readingLine = () => Math.max(
  innerWidth<=760 ? 118 : innerWidth<=1250 ? 138 : 88,
  Math.min(152,innerHeight*.16)
)
const sections = () => [...document.querySelectorAll<HTMLElement>('.story-body h2')]

export default function useReading(slug:string,preview:boolean) {
  const [active,setActive] = useState(0)
  const [saved,setSaved] = useState<Bookmark|null>(null)
  const [percent,setPercent] = useState(0)
  const key = 'capy.writing.progress.v1.'+slug
  useEffect(()=>{
    if (preview) return
    const article = document.querySelector('.story-body')!
    const headers = sections()
    const nodes:Element[] = [article,...headers]
    const bottom = ()=>article.getBoundingClientRect().bottom+scrollY
    const extent = ()=>bottom()-innerHeight
    const anchor = nodes.findIndex(el=>el.id===location.hash.slice(1))
    if (anchor>0) nodes[anchor].scrollIntoView()
    if (!location.hash && scrollY<10 && extent()>300) {
      try {
        const v: unknown = JSON.parse(localStorage.getItem(key)||'null')
        if (valid(v) && nodes.some(el=>el.id===v.id)) setSaved(v)
      } catch {}
    }
    let frame = 0
    let scrolled = false
    let dirty = false
    const measure = ()=>{
      frame = 0
      const end = extent()
      const fraction = end<=1 ? 1 : bound(scrollY/end)
      const line = scrollY+readingLine()
      const index = Math.max(0,nodes.findLastIndex(node=>top(node)<=line))
      const done = end<=1 || scrollY>=end-2
      const next = done?100:Math.min(99,Math.round(fraction*100))
      setActive(done ? Math.max(0,headers.length-1) : Math.max(0,index-1))
      setPercent(next)
      if (!dirty) return
      dirty = false
      if (scrollY>100) {setSaved(null);scrolled=true}
      try {
        if (done || (scrollY<30 && scrolled)) {
          localStorage.removeItem(key)
        } else if (end>300 && scrollY>140 && next>0) {
          const from = top(nodes[index])
          const until = index+1<nodes.length ? top(nodes[index+1]) : bottom()
          const ratio = bound((line-from)/Math.max(1,until-from))
          localStorage.setItem(key, JSON.stringify({id:nodes[index].id,ratio,percent:next}))
        }
      } catch {}
    }
    const schedule = ()=>{if (!frame) frame=requestAnimationFrame(measure)}
    const move = ()=>{dirty=true;schedule()}
    const flush = ()=>{if (frame) cancelAnimationFrame(frame);measure()}
    measure()
    const observer = new ResizeObserver(schedule)
    observer.observe(article)
    window.addEventListener('scroll',move,{passive:true})
    window.addEventListener('resize',schedule)
    window.addEventListener('pagehide',flush)
    return ()=>{
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll',move)
      window.removeEventListener('resize',schedule)
      window.removeEventListener('pagehide',flush)
    }
  },[key,preview])
  function dismiss() {
    setSaved(null)
    try {localStorage.removeItem(key)} catch {}
  }
  function resume() {
    if (!saved) return
    setSaved(null)
    requestAnimationFrame(()=>{
      const article = document.querySelector<HTMLElement>('.story-body')!
      const nodes = [article,...sections()]
      const i = nodes.findIndex(el=>el.id===saved.id)
      if (i<0) return
      const begin = top(nodes[i])
      const end = i+1<nodes.length?top(nodes[i+1]):top(article)+article.getBoundingClientRect().height
      scrollTo(0,begin+saved.ratio*(end-begin)-readingLine())
      nodes[i].focus({preventScroll:true})
    })
  }
  return {active,saved,percent,dismiss,resume}
}
