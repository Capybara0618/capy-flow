import {useEffect, useState} from 'react'

type Bookmark = {id:string, ratio:number, percent:number, updatedAt?:number}

function valid(value:unknown): value is Bookmark {
  if (!value || typeof value !== 'object') return false
  const v = value as Bookmark
  return typeof v.id==='string' && Number.isFinite(v.ratio) && v.ratio>=0 && v.ratio<=1 &&
    Number.isInteger(v.percent) && v.percent>0 && v.percent<100
}
const bound = (n:number) => Math.min(1,Math.max(0,n))
const top = (el:Element) => el.getBoundingClientRect().top+window.scrollY
// A floating deck only shortens the page where it overlaps the text column.
// Measure the actual sticky rows, including zoom, wrapped text and safe areas.
function readingArea(body:DOMRect,restoring=false){
  const head=document.querySelector('header')?.getBoundingClientRect().bottom||0
  const crumbs=document.querySelector('.reading .crumbs')
  const sticky=crumbs?getComputedStyle(crumbs):null
  const bar=crumbs&&sticky?.position==='sticky'
    ? restoring ? (parseFloat(sticky.top)||0)+crumbs.getBoundingClientRect().height : crumbs.getBoundingClientRect().bottom
    : 0
  const view=window.visualViewport
  let bottom=view?Math.min(innerHeight,view.height+view.offsetTop):innerHeight
  const mini=document.querySelector('.listen-mini')
  if(mini){
    for(const el of [mini,mini.querySelector('.listen-handle')]){
      const rect=el?.getBoundingClientRect()
      if(rect&&rect.left<body.right&&rect.right>body.left&&rect.bottom>head)bottom=Math.min(bottom,rect.top)
    }
  }
  const line=Math.max(head+10,bar+8,Math.min(152,innerHeight*.16))
  return {line,bottom}
}
const sections = () => [...document.querySelectorAll<HTMLElement>('.story-body h2')]

export default function useReading(slug:string,preview:boolean) {
  const [active,setActive] = useState(0)
  const [saved,setSaved] = useState<Bookmark|null>(null)
  const [percent,setPercent] = useState(0)
  const key = 'capy.writing.progress.v1.'+slug
  useEffect(()=>{
    if (preview) return
    const article = document.querySelector<HTMLElement>('.story-body')!
    const headers = sections()
    const nodes:Element[] = [article,...headers]
    const anchor = nodes.findIndex(el=>el.id===location.hash.slice(1))
    if (anchor>0) nodes[anchor].scrollIntoView()
    const initial=article.getBoundingClientRect()
    const resumeRequested=new URLSearchParams(location.search).get('resume')==='1'
    if (!location.hash && (scrollY<10||resumeRequested) && initial.bottom+scrollY>readingArea(initial).bottom) {
      try {
        const v: unknown = JSON.parse(localStorage.getItem(key)||'null')
        if (valid(v) && nodes.some(el=>el.id===v.id)) setSaved(v)
      } catch {}
    }
    let frame = 0
    let dirty = false
    let pending:Bookmark|null=null
    let timer=0
    const write=()=>{
      window.clearTimeout(timer)
      timer=0
      if(!pending)return
      try{localStorage.setItem(key,JSON.stringify(pending))}catch{}
      pending=null
    }
    const measure = ()=>{
      frame = 0
      const rect=article.getBoundingClientRect()
      const area=readingArea(rect)
      if(scrollY>60 && rect.top<=area.line+48 && !article.hasAttribute('data-reading')){
        article.setAttribute('data-reading','')
        window.dispatchEvent(new Event('capy:reading-start'))
      }
      const end = rect.bottom+scrollY-area.bottom
      const start = Math.max(0,rect.top+scrollY-area.line)
      const fraction = bound((scrollY-start)/Math.max(1,end-start))
      const line = scrollY+area.line
      const index = Math.max(0,nodes.findLastIndex(node=>top(node)<=line))
      const done = rect.bottom<=area.bottom+1
      const next = done?100:Math.min(99,Math.round(fraction*100))
      setActive(done ? Math.max(0,headers.length-1) : Math.max(0,index-1))
      setPercent(next)
      if (!dirty) return
      dirty = false
      if (scrollY>100) setSaved(null)
      try {
        if (done && scrollY>0) {
          pending=null
          localStorage.removeItem(key)
        } else if (!done && scrollY>100 && next>0) {
          const from = top(nodes[index])
          const until = index+1<nodes.length ? top(nodes[index+1]) : rect.bottom+scrollY
          const ratio = bound((line-from)/Math.max(1,until-from))
          pending={id:nodes[index].id,ratio,percent:next,updatedAt:Date.now()}
          if(!timer)timer=window.setTimeout(write,200)
        }
      } catch {}
    }
    const schedule = ()=>{if (!frame) frame=requestAnimationFrame(measure)}
    const move = ()=>{dirty=true;schedule()}
    const flush = ()=>{if (frame) cancelAnimationFrame(frame);measure();write()}
    measure()
    const observer = new ResizeObserver(schedule)
    observer.observe(article)
    window.addEventListener('scroll',move,{passive:true})
    window.addEventListener('resize',schedule)
    window.visualViewport?.addEventListener('resize',schedule)
    window.addEventListener('capy:player-geometry',schedule)
    document.addEventListener('visibilitychange',flush)
    window.addEventListener('pagehide',flush)
    return ()=>{
      cancelAnimationFrame(frame)
      write()
      observer.disconnect()
      window.removeEventListener('scroll',move)
      window.removeEventListener('resize',schedule)
      window.visualViewport?.removeEventListener('resize',schedule)
      window.removeEventListener('capy:player-geometry',schedule)
      document.removeEventListener('visibilitychange',flush)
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
      const article = document.querySelector<HTMLElement>('.story-body')
      if(!article)return
      const nodes = [article,...sections()]
      const i = nodes.findIndex(el=>el.id===saved.id)
      if (i<0) return
      const begin = top(nodes[i])
      const end = i+1<nodes.length?top(nodes[i+1]):top(article)+article.getBoundingClientRect().height
      scrollTo(0,begin+saved.ratio*(end-begin)-readingArea(article.getBoundingClientRect(),true).line)
      nodes[i].focus({preventScroll:true})
    })
  }
  return {active,saved,percent,dismiss,resume}
}
