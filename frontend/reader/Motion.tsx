import {useEffect, useLayoutEffect, useRef} from 'react'
import {useRouter} from 'next/router'
import {toggle} from '../theme'

const calm='(prefers-reduced-motion: reduce)'
const limit=(v:number)=>Math.max(0,Math.min(1,v))

// The hero defers its palette change until the second image is ready. Let the
// browser capture the new palette after that swap, with a bound for offline use.
export function revealTheme(button:HTMLElement) {
  if(!document.startViewTransition || matchMedia(calm).matches)return toggle()
  const b=button.getBoundingClientRect()
  const root=document.documentElement
  const x=b.left+b.width/2,y=b.top+b.height/2
  root.style.setProperty('--sun-x',x+'px')
  root.style.setProperty('--sun-y',y+'px')
  root.style.setProperty('--sun-size',Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+'px')
  const transition=document.startViewTransition(()=>new Promise<void>(resolve=>{
    const finish=()=>{
      window.removeEventListener('capy:theme-changed',finish)
      clearTimeout(timeout)
      resolve()
    }
    const timeout=window.setTimeout(finish,450)
    window.addEventListener('capy:theme-changed',finish)
    toggle()
  }))
  void transition.ready.catch(()=>{}) // rapid clicks can skip a snapshot
}

// Drive the artwork from measured positions. A wheel, touch, scrollbar or
// keyboard scroll uses the same reversible timeline, without scroll trapping.
export function Motion({page}:{page:string}) {
  const {events}=useRouter()
  const ribbon=useRef<HTMLDivElement>(null)
  const previous=useRef(page)
  useEffect(()=>{
    const bar=ribbon.current!
    const start=(url:string,{shallow}:{shallow:boolean})=>{
      if(!shallow && new URL(url,location.href).pathname!==location.pathname)bar.dataset.loading='true'
    }
    const stop=()=>{delete bar.dataset.loading}
    events.on('routeChangeStart',start)
    events.on('routeChangeError',stop)
    events.on('routeChangeComplete',stop)
    return ()=>{
      events.off('routeChangeStart',start)
      events.off('routeChangeError',stop)
      events.off('routeChangeComplete',stop)
    }
  },[events])
  useLayoutEffect(()=>{
    const head=document.querySelector('header')
    const main=document.querySelector('main')
    if(!main||!head)return
    const reduced=matchMedia(calm)
    const scenes=[...main.querySelectorAll<HTMLElement>('[data-scene]')]
    const stage=main.querySelector<HTMLElement>('.stage')
    const line=head.querySelector<HTMLElement>('.journey')
    const values=new Map<HTMLElement,string>()
    if(previous.current!==page&&!reduced.matches)main.dataset.arrival='true'
    previous.current=page
    let frame=0
    const draw=()=>{
      frame=0
      const h=innerHeight, y=scrollY
      const end=document.documentElement.scrollHeight-h
      const progress=limit(y/Math.max(1,end))
      const positions=scenes.map(el=>{
        if(reduced.matches)return 1
        const rect=el.getBoundingClientRect()
        // Start the card only when its pocket comes into view. End at the
        // last available scroll position even on a short page or tall screen.
        const scene=el.dataset.scene
        const begin=scene==='envelope' ? .63 : scene==='sleeve' ? .82 : .97
        const span=scene==='envelope' ? .44 : scene==='sleeve' ? .48 : .32+.38*Math.min(1,rect.height/h)
        const start=rect.top+y-h*begin
        const finish=Math.min(end,start+h*span)
        return y>=finish ? 1 : limit((y-start)/(finish-start))
      })
      head.toggleAttribute('data-scrolled',y>12)
      if(line)line.style.transform='scaleX('+progress+')'
      if(stage)stage.style.setProperty('--drift',String(reduced.matches?0:limit(y/(h*.55))))
      scenes.forEach((el,i)=>{
        const value=positions[i].toFixed(3)
        if(values.get(el)===value)return
        el.style.setProperty('--turn',value)
        el.toggleAttribute('data-entered',positions[i]>.06)
        values.set(el,value)
      })
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw)}
    const resize=new ResizeObserver(schedule)
    resize.observe(main)
    resize.observe(document.body)
    draw()
    reduced.addEventListener('change',schedule)
    window.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('resize',schedule)
    return ()=>{
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener('resize',schedule)
      window.removeEventListener('scroll',schedule)
      reduced.removeEventListener('change',schedule)
      delete main.dataset.arrival
    }
  },[page])
  return <div className="page-ribbon" ref={ribbon} aria-hidden="true"><i/></div>
}
