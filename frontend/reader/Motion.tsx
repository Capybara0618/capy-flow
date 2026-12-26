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
  const restoring=useRef<{path:string;y?:number}|null>(null)
  useEffect(()=>{
    const bar=ribbon.current!
    const note=bar.querySelector('span')!
    let pending:string|undefined,delay=0,detail=0
    const clear=()=>{
      window.clearTimeout(delay)
      window.clearTimeout(detail)
      pending=undefined
      delete bar.dataset.loading
      note.textContent=''
      document.querySelector('main')?.removeAttribute('aria-busy')
    }
    // Native traversal can restore the old scroll position while Next is
    // still resolving the new page, which can then reset it to zero. Retain
    // just a few positions by history entry. No URLs or content are stored.
    const positions=new Map<string,number>()
    let currentKey=history.state?.key
    const remember=()=>{
      if(typeof currentKey!=='string')return
      positions.set(currentKey,scrollY)
      if(positions.size>40)positions.delete(positions.keys().next().value!)
    }
    const historyMove=()=>{
      remember()
      currentKey=history.state?.key
      restoring.current={path:location.pathname,y:positions.get(currentKey)}
    }
    window.addEventListener('popstate',historyMove,true)
    const start=(url:string,{shallow}:{shallow:boolean})=>{
      const path=new URL(url,location.href).pathname
      if(path!==restoring.current?.path)restoring.current=null
      if(shallow||path===location.pathname)return
      remember()
      clear()
      pending=url
      // No flash on fast transitions. Keep the current view interactive while
      // Next resolves the destination, without simulating a completion ratio.
      delay=window.setTimeout(()=>{
        bar.dataset.loading='true'
        document.querySelector('main')?.setAttribute('aria-busy','true')
      },140)
      detail=window.setTimeout(()=>{
        const name=path.startsWith('/writing/') ? (path==='/writing/'?'写作':'文章')
          : path.startsWith('/moments/')?'碎片':path.startsWith('/listen/')?'听歌房'
          : path.startsWith('/post/')?'水豚邮局':path.startsWith('/lab/')?'实验室':path==='/'?'首页':'页面'
        note.textContent='正在打开'+name+'…'
      },680)
    }
    const stop=(url:string)=>{
      currentKey=history.state?.key
      restoring.current=null
      if(url===pending)clear()
    }
    const error=(_:unknown,url:string)=>stop(url)
    events.on('routeChangeStart',start)
    events.on('routeChangeError',error)
    events.on('routeChangeComplete',stop)
    return ()=>{
      clear()
      window.removeEventListener('popstate',historyMove,true)
      events.off('routeChangeStart',start)
      events.off('routeChangeError',error)
      events.off('routeChangeComplete',stop)
    }
  },[events])
  useLayoutEffect(()=>{
    const head=document.querySelector('header')
    const main=document.querySelector('main')
    if(!main||!head)return
    const reduced=matchMedia(calm)
    const stage=main.querySelector<HTMLElement>('.stage')
    const line=head.querySelector<HTMLElement>('.journey')
    const returned=restoring.current
    restoring.current=null
    let restoreFrame=0
    if(returned?.path===location.pathname){
      main.setAttribute('data-restored','')
      const y=returned.y
      if(y!==undefined&&!location.hash&&['/','/writing/','/listen/','/moments/','/lab/','/me/'].includes(returned.path)
        &&!new URLSearchParams(location.search).has('back')){
        restoreFrame=requestAnimationFrame(()=>{
          if(main.isConnected&&Math.abs(scrollY-y)>1)scrollTo({top:y,behavior:'instant'})
        })
      }
    }
    else if(previous.current!==page&&!reduced.matches)main.dataset.arrival='true'
    previous.current=page
    let frame=0,dirty=true,h=0,end=0,drift=-1,lastY=-1
    const timeline=CSS.supports('animation-timeline:scroll(root block)')
    let scenes:{el:HTMLElement;start:number;finish:number;last:number}[]=[]
    function measure(){
      h=innerHeight
      end=document.documentElement.scrollHeight-h
      const y=scrollY
      scenes=[...main!.querySelectorAll<HTMLElement>('[data-scene]')].map(el=>{
        const rect=el.getBoundingClientRect()
        const scene=el.dataset.scene
        const begin=scene==='envelope' ? .63 : scene==='sleeve' ? .82 : .97
        const span=scene==='envelope' ? .44 : scene==='sleeve' ? .48 : .32+.38*Math.min(1,rect.height/h)
        const start=rect.top+y-h*begin
        return {el,start,finish:Math.min(end,start+h*span),last:-1}
      })
      dirty=false
    }
    const draw=()=>{
      frame=0
      // Only read layout on resize/content changes. Scrolling uses document
      // coordinates and writes only to layers whose positions really changed.
      if(dirty)measure()
      const y=scrollY
      head.toggleAttribute('data-scrolled',y>12)
      if(line&&!timeline&&lastY!==y)line.style.transform='scaleX('+limit(y/Math.max(1,end))+')'
      lastY=y
      const offset=reduced.matches?0:limit(y/(h*.55))
      if(stage&&offset!==drift){
        stage.style.setProperty('--drift',String(offset))
        drift=offset
      }
      for(const scene of scenes){
        const ratio=reduced.matches||y>=scene.finish?1:limit((y-scene.start)/(scene.finish-scene.start))
        if(ratio===scene.last)continue
        scene.el.style.setProperty('--turn',ratio.toFixed(3))
        scene.el.toggleAttribute('data-entered',ratio>.06)
        scene.last=ratio
      }
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw)}
    const invalidate=()=>{dirty=true;lastY=-1;schedule()}
    const resize=new ResizeObserver(invalidate)
    // A private letter swaps its subtree when the local URL fragment is read.
    // Measure those discrete swaps on the next frame instead of observing an
    // intermediate zero-height envelope and its parent in the same layout pass.
    const letter=main.classList.contains('post-reader')
    const changes=letter?new MutationObserver(invalidate):null
    if(changes){
      changes.observe(main,{childList:true,subtree:true})
      main.addEventListener('load',invalidate,true)
    }else{
      resize.observe(main)
      resize.observe(document.body)
    }
    draw()
    reduced.addEventListener('change',schedule)
    window.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('resize',invalidate)
    return ()=>{
      cancelAnimationFrame(frame)
      cancelAnimationFrame(restoreFrame)
      changes?.disconnect()
      main.removeEventListener('load',invalidate,true)
      resize.disconnect()
      window.removeEventListener('resize',invalidate)
      window.removeEventListener('scroll',schedule)
      reduced.removeEventListener('change',schedule)
      delete main.dataset.arrival
      main.removeAttribute('data-restored')
    }
  },[page])
  return <div className="page-ribbon" ref={ribbon}>
    <i aria-hidden="true"/><span role="status"/>
  </div>
}
