import Link from 'next/link'
import {useLayoutEffect,useRef,type ReactNode} from 'react'
import {Modal,Close} from '../reader/ui'
import type {Song} from './Player'

type Track={id:Song;title:string}
type Props={
  children:ReactNode;queue:Track[];current:Song;playing:boolean;status:string
  close:()=>void;skip:(n:number)=>void;choose:(id:Song)=>void
}

function Sleeve({song,playing,multiple,skip}:{
  song:Track;playing:boolean;multiple:boolean;skip:(n:number)=>void
}){
  const surface=useRef<HTMLDivElement>(null)
  const step=useRef(skip)
  useLayoutEffect(()=>{step.current=skip},[skip])
  useLayoutEffect(()=>{
    if(!multiple)return
    const el=surface.current!,album=el.querySelector<HTMLElement>('.pocket-album')!
    const calm=matchMedia('(prefers-reduced-motion: reduce)')
    const events=new AbortController(),opts={signal:events.signal}
    let frame=0,anim:Animation|undefined
    let drag:{id:number;x:number;y:number;dx:number;offset:number;horizontal:boolean}|undefined
    const slide=(distance:number)=>'translate3d('+distance+'px,0,0) rotate('+distance*.05+'deg)'
    function settle(change=false){
      if(!drag)return
      cancelAnimationFrame(frame);frame=0
      const {offset,dx,horizontal}=drag
      drag=undefined
      album.style.removeProperty('transform')
      el.removeAttribute('data-next')
      if(change&&horizontal&&Math.abs(dx)>=44)step.current(dx<0?1:-1)
      else if(Math.abs(offset)>0&&!calm.matches)
        anim=album.animate([{transform:slide(offset)},{transform:slide(0)}],
          {duration:240,easing:'cubic-bezier(.14,.83,.26,1)'})
    }
    const cancel=()=>settle()
    el.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||drag)return
      anim?.cancel()
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,offset:0,dx:0,horizontal:false}
      el.setPointerCapture(e.pointerId)
    },opts)
    el.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(!drag.horizontal){
        if(Math.abs(dy)>7&&Math.abs(dy)>Math.abs(dx)){cancel();return}
        if(Math.abs(dx)<8)return
        drag.horizontal=true
      }
      drag.dx=dx
      drag.offset=Math.tanh(dx/124)*85
      if(!frame)frame=requestAnimationFrame(()=>{
        frame=0
        if(!drag)return
        el.dataset.next=Math.abs(drag.dx)<44?'':drag.dx<0?'right':'left'
        if(!calm.matches)album.style.transform=slide(drag.offset)
      })
    },opts)
    el.addEventListener('touchmove',e=>{
      if(drag?.horizontal&&e.touches.length===1&&e.cancelable)e.preventDefault()
    },{...opts,passive:false})
    el.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId)settle(true)},opts)
    el.addEventListener('pointercancel',cancel,opts)
    el.addEventListener('lostpointercapture',cancel,opts)
    window.addEventListener('blur',cancel,opts)
    window.addEventListener('resize',cancel,opts)
    return ()=>{
      events.abort();cancelAnimationFrame(frame);anim?.cancel()
    }
  },[multiple,song.id])
  return <div ref={surface} className="pocket-sleeve" aria-hidden="true" data-spin={playing}>
    {multiple&&<><i/><i/></>}
    <div className="pocket-album">
      <span className="vinyl"><i/></span>
      <span className="listen-cover" data-cover={song.id}/>
    </div>
  </div>
}

export function Pocket({children,queue,current,playing,status,close,skip,choose}:Props){
  const index=queue.findIndex(t=>t.id===current)
  const track=queue[index]
  return <Modal name="listen-pocket" label="口袋随身听" close={close}>
    <div className="sheet-heading">
      <h2>随身听<span aria-hidden="true">.</span></h2>
      <Close onClick={close}/>
    </div>
    <Sleeve key={current} song={track} playing={playing} multiple={queue.length>1} skip={skip}/>
    <div className="pocket-song" aria-live="polite" aria-atomic="true">
      <strong>{track.title}</strong>
      <small>{status}　·　Capy Flow</small>
    </div>
    {children}
    <div className="pocket-heading">
      <h3>播放队列 <span>{index+1} / {queue.length}</span></h3>
      <Link href={'/listen/?track='+current} prefetch={false} onClick={close}>听歌随记 ↗</Link>
    </div>
    {queue.map((song,i)=><button key={song.id} className="pocket-row" aria-current={current===song.id?'true':undefined}
      onClick={()=>choose(song.id)}>
      <span className="listen-cover" data-cover={song.id} aria-hidden="true"/>
      {song.title}
      {current===song.id?<span className="pocket-bars" aria-hidden="true" data-playing={playing}><i/><i/><i/></span>:
        <small aria-hidden="true">0{i+1}</small>}
    </button>)}
  </Modal>
}
