import {useLayoutEffect,useRef,type ChangeEvent,type RefObject} from 'react'

type Contact={
  id:number;x:number;y:number;left:number;width:number;horizontal:boolean
}

// Scrubbing on a touchscreen is a preview until the finger lifts. The range
// remains a real, keyboard-operable control. Vertical pans belong to the page.
export function useScrub(range:RefObject<HTMLInputElement|null>,duration:number,
  enabled:boolean,seek:(second:number)=>void){
  const value=useRef<number|null>(null)
  const action=useRef(seek)
  const busy=useRef(false)
  useLayoutEffect(()=>{action.current=seek},[seek])
  useLayoutEffect(()=>{
    const field=range.current
    if(!field||!duration||!enabled)return
    const bar=field.parentElement!
    const events=new AbortController()
    const opts={signal:events.signal}
    let contact:Contact|undefined,frame=0,release=0
    function refresh(){
      frame=0
      field!.dispatchEvent(new Event('capy:scrub'))
    }
    function reset(commit=false){
      if(!contact)return
      const next=value.current
      contact=undefined
      value.current=null
      cancelAnimationFrame(frame)
      bar.removeAttribute('data-scrub')
      // Ignore a trailing native range change from the same touch sequence.
      clearTimeout(release)
      release=window.setTimeout(()=>{busy.current=false},0)
      if(commit&&next!==null)action.current(next)
      refresh()
    }
    const cancel=()=>reset()
    function sample(x:number){
      const ratio=Math.min(1,Math.max(0,(x-contact!.left)/contact!.width))
      value.current=duration*ratio
      if(!frame)frame=requestAnimationFrame(refresh)
    }
    function start(e:PointerEvent){
      if(e.pointerType==='mouse'||!e.isPrimary||e.button!==0||contact)return
      const box=field!.getBoundingClientRect()
      if(box.width<=0)return
      e.preventDefault()
      clearTimeout(release)
      busy.current=true
      contact={id:e.pointerId,x:e.clientX,y:e.clientY,left:box.left,width:box.width,horizontal:false}
      field!.setPointerCapture(e.pointerId)
      bar.setAttribute('data-scrub','')
      sample(e.clientX)
    }
    function move(e:PointerEvent){
      if(!contact||contact.id!==e.pointerId)return
      const dx=Math.abs(e.clientX-contact.x),dy=Math.abs(e.clientY-contact.y)
      if(!contact.horizontal&&dy>7&&dy>dx)return cancel()
      if(dx>7)contact.horizontal=true
      sample(e.clientX)
    }
    function end(e:PointerEvent){
      if(contact?.id!==e.pointerId)return
      move(e)
      reset(true)
    }
    field.addEventListener('pointerdown',start,opts)
    field.addEventListener('pointermove',move,opts)
    field.addEventListener('pointerup',end,opts)
    field.addEventListener('pointercancel',cancel,opts)
    field.addEventListener('lostpointercapture',cancel,opts)
    window.addEventListener('blur',cancel,opts)
    window.addEventListener('resize',cancel,opts)
    window.addEventListener('capy:modal',cancel,opts)
    document.addEventListener('visibilitychange',cancel,opts)
    return ()=>{
      events.abort()
      cancelAnimationFrame(frame)
      clearTimeout(release)
      bar.removeAttribute('data-scrub')
      value.current=null
      busy.current=false
    }
  },[range,duration,enabled])
  const change=(e:ChangeEvent<HTMLInputElement>)=>{
    if(!busy.current)seek(Number(e.currentTarget.value))
  }
  return {value,change}
}
