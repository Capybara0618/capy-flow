import {createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {useRouter} from 'next/router'
import Link from 'next/link'
import {Wave} from './Wave'

// A tiny closed catalogue keeps the player independent of page loads. Never
// treat a URL returned by the recommendation API as a media source.
export const originals = {
  sun: {title:'午后的橘子汽水', src:'/audio/sun.mp3'},
  rain: {title:'雨落在窗台', src:'/audio/rain.mp3'}
}
export type Song = keyof typeof originals
const all: Song[] = ['sun','rain']
export function playable(id:string):id is Song { return Object.hasOwn(originals,id) }
const key='capy.listening.deck.v1'
const time=(t:number)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const limit=(n:number)=>Math.min(1,Math.max(0,Number.isFinite(n)?n:0))
function useControls() {
  const audio=useRef<HTMLAudioElement>(null)
  const [current,setCurrent]=useState<Song>('sun')
  const [queue,setQueue]=useState<Song[]>(all)
  const [playing,setPlaying]=useState(false)
  const [active,setActive]=useState(false)
  const [heard,setHeard]=useState(false)
  const [pending,setPending]=useState(false)
  const [error,setError]=useState(false)
  const [duration,setDuration]=useState(0)
  const volume=useRef(.7)
  const [muted,setMuted]=useState(false)
  const [collapsed,collapse]=useState(false)
  const [ready,setReady]=useState(false)
  const attempt=useRef(0)
  const resume=useRef(0)
  const progress=useRef(0)
  const saveTimer=useRef<number|undefined>(undefined)
  const saveNow=useRef(()=>{})
  const requested=useRef(false)
  function saveSoon(){
    window.clearTimeout(saveTimer.current)
    saveTimer.current=window.setTimeout(()=>saveNow.current(),220)
  }
  function setVolume(level:number){
    volume.current=limit(level)
    const el=audio.current
    if(el){
      // Some mobile devices defer volume to their physical controls.
      el.muted=volume.current===0
      try{el.volume=volume.current}catch{}
      setMuted(el.muted||el.volume===0)
    }
    saveSoon()
  }
  useEffect(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem(key)||'null')
      if(saved && playable(saved.current)){
        const list:Song[]=Array.isArray(saved.queue)?saved.queue.filter(playable):[]
        setCurrent(saved.current)
        if(list.includes(saved.current))setQueue(Array.from(new Set(list)))
        if(typeof saved.volume==='number')volume.current=limit(saved.volume)
        if(Number.isFinite(saved.time) && saved.time>0){
          resume.current=progress.current=saved.time
        }
      }
    }catch{}
    setVolume(volume.current)
    setReady(true)
    return ()=>window.clearTimeout(saveTimer.current)
  },[])
  useEffect(()=>{
    if(!ready)return
    const save=()=>{
      try{ localStorage.setItem(key,JSON.stringify({current,queue,volume:volume.current,time:progress.current})) }catch{}
    }
    saveNow.current=save
    saveSoon()
    window.addEventListener('pagehide',save)
    return ()=>window.removeEventListener('pagehide',save)
  },[ready,current,queue,playing])
  function start(id:Song, list:Song[]=queue, autoplay=true) {
    const el=audio.current!
    const seq=++attempt.current
    requested.current=autoplay
    setActive(true);setError(false)
    setQueue(list.includes(id)?list:all)
    if(id!==current) {
      resume.current=progress.current=0
      setDuration(0);setCurrent(id);setPlaying(false)
    }
    if(el.getAttribute('src')!==originals[id].src || el.error || error) {
      el.src=originals[id].src
      el.load()
    }
    if(!autoplay){el.pause();setPlaying(false);setPending(false);return}
    setPending(true)
    void el.play().catch(()=>{
      if(seq===attempt.current)fail()
    })
  }
  function fail(){
    requested.current=false
    setHeard(false);setPlaying(false);setPending(false);setError(true)
  }
  function pause(){
    requested.current=false
    ++attempt.current
    audio.current?.pause()
    setPending(false);setPlaying(false)
  }
  function toggle() {
    if(requested.current&&!error)pause()
    else start(current)
  }
  function skip(direction:number,force=false){
    if(queue.length===1 && duration)seek(0)
    start(queue[(queue.indexOf(current)+direction+queue.length)%queue.length],queue,force||requested.current||!active)
  }
  function enqueue(id:Song){
    if(current!==id)setQueue(old=>old.includes(id)?old.filter(song=>song!==id):[...old,id])
  }
  function seek(second:number){
    if(!duration||!audio.current||error)return
    if(second>=duration-.05){finish();return}
    progress.current=audio.current.currentTime=Math.max(0,Math.min(duration,second))
    if(audio.current.paused)saveSoon()
  }
  function finish(){
    pause()
    if(audio.current)audio.current.currentTime=0
    progress.current=resume.current=0
    setActive(false);setHeard(false);collapse(false);saveSoon()
  }
  const media=<audio ref={audio} preload="none"
    onVolumeChange={({currentTarget:el})=>setMuted(el.muted||el.volume===0)}
    onPlaying={({currentTarget:el})=>{
      if(el.paused||el.error)return
      requested.current=true
      setHeard(true);setPlaying(true);setPending(false);setError(false)
    }}
    onWaiting={({currentTarget:el})=>{
      if(requested.current&&!el.paused&&!el.error){setPlaying(false);setPending(true)}
    }}
    onPause={({currentTarget:el})=>{
      if(!el.paused)return
      requested.current=false;setPlaying(false);setPending(false)
    }}
    onError={({currentTarget:el})=>{if(el.error)fail()}}
    onLoadedMetadata={event=>{
      const el=event.currentTarget
      if(Number.isFinite(el.duration)) {
        setDuration(el.duration)
        if(resume.current && resume.current<el.duration-.25)el.currentTime=resume.current
        resume.current=0
      }
    }}
    onTimeUpdate={event=>{progress.current=event.currentTarget.currentTime}}
    onEnded={()=>{
      if(queue.indexOf(current)<queue.length-1)skip(1,true)
      else finish()
    }}/>
  return {media,audio,active,heard,playing,error,pending,current,queue,duration,volume,muted,collapsed,collapse,setVolume,
    skip,toggle,start,seek,enqueue,pause}
}
const Context=createContext<(ReturnType<typeof useControls>&{inline:boolean})|null>(null)
export const usePlayer=()=>useContext(Context)!

export function PlayerProvider({children}:{children:ReactNode}) {
  const player=useControls()
  const {pathname}=useRouter()
  const [inline,setInline]=useState(true)
  useLayoutEffect(()=>{
    const root=document.documentElement
    root.dataset.playing=String(player.playing&&!player.muted)
    return ()=>{delete root.dataset.playing}
  },[player.playing,player.muted])
  useLayoutEffect(()=>{
    const deck=document.querySelector('.listen-wave,.listen-inline .listen-keys')
    if(!deck){setInline(false);return}
    if(!player.active){setInline(true);return}
    let observer:IntersectionObserver
    const observe=()=>{
      observer?.disconnect()
      // Observe the 50% crossing rather than forcing two synchronous layout
      // measurements on each scroll tick through the whole page.
      const inset=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mast'))||0
      const bar=deck.getBoundingClientRect()
      const middle=bar.top+bar.height/2
      setInline(middle>inset&&middle<innerHeight)
      observer=new IntersectionObserver(([entry])=>setInline(entry.intersectionRatio>=.5),
        {rootMargin:'-'+inset+'px 0px 0px',threshold:.5})
      observer.observe(deck)
    }
    window.addEventListener('resize',observe)
    observe()
    return ()=>{
      observer.disconnect()
      window.removeEventListener('resize',observe)
    }
  },[pathname,player.active])
  useEffect(()=>{
    if(pathname.startsWith('/studio') && player.active && (player.playing||player.pending))player.pause()
  },[pathname,player.active,player.playing,player.pending])
  return <Context.Provider value={{...player,inline}}>{player.media}{children}
    {player.active && !pathname.startsWith('/studio') && <Mini visible={!inline}/>}
  </Context.Provider>
}

const glyphs={
  play:'M7 4L20 12L7 20Z',pause:'M6 5H9V19H6Z M15 5H18V19H15Z',
  next:'M4 5L16 12L4 19Z M18 5H20V19H18Z',prev:'M20 5L8 12L20 19Z M4 5H6V19H4Z',
  volume:'M3 9H7L12 5V19L7 15H3Z M16 9Q19 12 16 15 M19 6Q25 12 19 18',
  minus:'M4 12H20',muted:'M3 9H7L12 5V19L7 15H3Z M16 9L22 15 M22 9L16 15'
}
function Glyph({name}:{name:keyof typeof glyphs}) {
  return <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d={glyphs[name]} fill={['minus','volume','muted'].includes(name)?'none':'currentColor'}/>
  </svg>
}
// Time is a property of the media element, not a context update. Only the
// visible rail subscribes, and it never re-renders the collection or page.
function ProgressRail({mini}:{mini:boolean}){
  const {audio,inline,duration,error,seek}=usePlayer()
  const elapsed=useRef<HTMLSpanElement>(null)
  const range=useRef<HTMLInputElement>(null)
  const visible=mini||inline
  useLayoutEffect(()=>{
    const el=audio.current, field=range.current, text=elapsed.current
    if(!el||!field||!text||!visible)return
    const update=()=>{
      if(document.hidden)return
      const value=duration?el.currentTime:0
      const stamp=time(value)
      const label=stamp+' / '+time(duration)
      if(text.textContent!==stamp)text.textContent=stamp
      if(field.getAttribute('aria-valuetext')!==label)field.setAttribute('aria-valuetext',label)
      field.value=String(value)
      if(mini)field.style.backgroundSize=(duration?value/duration*100:0)+'% 4px'
    }
    update()
    el.addEventListener('timeupdate',update)
    el.addEventListener('seeking',update)
    document.addEventListener('visibilitychange',update)
    return ()=>{
      el.removeEventListener('timeupdate',update)
      el.removeEventListener('seeking',update)
      document.removeEventListener('visibilitychange',update)
    }
  },[audio,duration,mini,visible])
  return <div className="listen-rail">
    <span ref={elapsed}/>
    <input ref={range} aria-label="播放进度" type="range" min="0" max={duration||1} step=".01"
      disabled={!duration||error} defaultValue="0" onChange={e=>seek(+e.currentTarget.value)}/>
    <span>{duration?time(duration):'--:--'}</span>
  </div>
}
export function Transport({mini=false}:{mini?:boolean}) {
  const p=usePlayer()
  const [open,show]=useState(false)
  const gain=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!open)return
    const field=gain.current!
    field.querySelector('input')?.focus({preventScroll:true})
    const dismiss=(e:PointerEvent)=>{if(!field.contains(e.target as Node))show(false)}
    document.addEventListener('pointerdown',dismiss)
    return ()=>document.removeEventListener('pointerdown',dismiss)
  },[open])
  const pause=p.playing||p.pending
  return <div className="listen-controls">
    <div className="listen-keys">
      <button aria-label="上一首" onClick={()=>p.skip(-1)}><Glyph name="prev"/></button>
      <button className="listen-play" aria-label={p.error?'重试播放':pause?'暂停':'播放'} onClick={p.toggle}>
        <Glyph name={pause?'pause':'play'}/>
      </button>
      <button aria-label="下一首" onClick={()=>p.skip(1)}><Glyph name="next"/></button>
      <div className="listen-gain" ref={gain} onKeyDown={e=>{if(e.key==='Escape'){show(false);gain.current?.querySelector('button')?.focus()}}}
        onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))show(false)}}>
        <button aria-label="调整音量" aria-expanded={open} onClick={()=>show(!open)}><Glyph name={p.muted?'muted':'volume'}/></button>
        {open && <input aria-label="音量" type="range" min="0" max="1" step=".01" defaultValue={p.volume.current}
          onChange={e=>p.setVolume(+e.currentTarget.value)}/>}
      </div>
      {mini && <button className="listen-fold" aria-label="收起播放器" onClick={()=>{
        p.collapse(true)
        requestAnimationFrame(()=>document.querySelector<HTMLElement>('.listen-compact')?.focus({preventScroll:true}))
      }}><Glyph name="minus"/></button>}
    </div>
    <ProgressRail mini={mini}/>
    {!mini&&(p.pending||p.error) && <small className="listen-notice" role="status">{p.error?'暂时无法播放，请重试': '正在缓冲…'}</small>}
  </div>
}
function Reels(){
  return <span className="listen-reels" aria-hidden="true"><i/><i/></span>
}

function Mini({visible}:{visible:boolean}) {
  const p=usePlayer()
  const drag=useRef<null|{
    id:number,x:number,y:number,dx:number,dy:number,frame:number,origin:DOMRect,minY:number,maxY:number,maxX:number
  }>(null)
  const dock=useRef<null|{left:boolean,top:number}>(null)
  const box=useRef<HTMLElement>(null)
  const snap=useRef<Animation|null>(null)
  function bounds(el:HTMLElement){
    const maxX=innerWidth-el.offsetWidth-18
    const maxY=innerHeight-el.offsetHeight-22
    const minY=Math.min(maxY,(document.querySelector('header')?.offsetHeight||0)+116)
    return {minY,maxY,maxX}
  }
  function position(el:HTMLElement,left:boolean,y:number){
    const {minY,maxY,maxX}=bounds(el)
    const x=left?18:maxX
    el.style.left=x+'px'
    el.style.top=Math.max(0,Math.min(maxY,Math.max(minY,y)))+'px'
    el.style.right='auto'
    el.style.bottom='auto'
    el.style.transform=''
    return x
  }
  useLayoutEffect(()=>{
    const el=box.current
    if(!el)return
    function restore(){
      if(drag.current)cancelAnimationFrame(drag.current.frame)
      drag.current=null
      snap.current?.cancel()
      if(el){
        el.style.transform=''
        if(dock.current)position(el,dock.current.left,dock.current.top)
      }
    }
    restore()
    window.addEventListener('resize',restore)
    return ()=>{
      if(drag.current)cancelAnimationFrame(drag.current.frame)
      drag.current=null
      snap.current?.cancel()
      window.removeEventListener('resize',restore)
    }
  },[visible,p.collapsed])
  if(!visible)return null
  if(p.collapsed){
    const badge=<button className="listen-compact" aria-label="展开播放器" title={originals[p.current].title}
      data-playing={p.playing} onClick={()=>{
        p.collapse(false)
        requestAnimationFrame(()=>document.querySelector<HTMLElement>('.listen-mini .listen-play')?.focus({preventScroll:true}))
      }}><Reels/></button>
    const slot=document.getElementById('capy-compact-slot')
    return slot?createPortal(badge,slot):badge
  }
  return <aside ref={box} className="listen-mini" aria-label="随身听" data-playing={p.playing}
    onPointerDown={e=>{
      if(innerWidth<1100 || !e.isPrimary || e.button!==0 || (e.target as Element).closest('button,input,a,.listen-rail'))return
      const el=e.currentTarget
      snap.current?.cancel()
      const origin=el.getBoundingClientRect()
      drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,origin,dx:0,dy:0,frame:0,...bounds(el)}
      el.setPointerCapture(e.pointerId)
    }}
    onPointerMove={e=>{
      const d=drag.current
      if(d?.id!==e.pointerId)return
      const el=e.currentTarget
      // Measure once on pointerdown. Coalesce movement on the compositor,
      // committing the real layout only on release.
      d.dx=Math.min(d.maxX,Math.max(18,d.origin.left+e.clientX-d.x))-d.origin.left
      d.dy=Math.min(d.maxY,Math.max(d.minY,d.origin.top+e.clientY-d.y))-d.origin.top
      if(!d.frame)d.frame=requestAnimationFrame(()=>{
        d.frame=0
        el.style.transform='translate3d('+d.dx+'px,'+d.dy+'px,0)'
      })
    }}
    onLostPointerCapture={e=>{
      const d=drag.current
      if(d?.id!==e.pointerId)return
      drag.current=null
      cancelAnimationFrame(d.frame)
      const el=e.currentTarget,x=d.origin.left+d.dx,y=d.origin.top+d.dy
      const left=x+d.origin.width/2<innerWidth/2
      dock.current={left,top:y}
      const target=position(el,left,y)
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        snap.current=el.animate([{transform:'translateX('+(x-target)+'px)'},{transform:'translateX(0)'}],
          {duration:180,easing:'cubic-bezier(.16,.78,.3,1)'})
    }}>
    <div className="listen-handle" title="拖动随身听" aria-hidden="true"/>
    <Reels/>
    <Link className="listen-mini-title" href={'/listen/?track='+p.current} prefetch={false}>
      <strong>{originals[p.current].title}</strong>
      <small>{p.error?'点播放重试':p.pending?'缓冲中…':'Capy Flow'}</small>
    </Link>
    <Transport mini/>
  </aside>
}

export function HomeDeck() {
  const p=usePlayer()
  const clock=useRef<HTMLTimeElement>(null)
  const [stage,setStage]=useState<HTMLElement|null>(null)
  const active=p.active && p.heard && !p.error
  const pause=p.playing||p.pending
  const state=p.error?'播放失败，请重试':p.pending?'正在缓冲':p.active&&!p.playing?'已暂停':''
  useEffect(()=>setStage(document.querySelector<HTMLElement>('.home .stage')),[])
  return <section className="listen-inline listen-home" aria-label="首页随身听"
    data-playing={p.playing} data-active={active}>
    {stage && createPortal(<button className="listen-hardware" aria-label={pause?'按下随身听暂停键':'按下随身听播放键'}
      title={pause?'暂停音乐':'播放音乐'} onClick={p.toggle}/>,stage)}
    <button className="listen-round" aria-label={p.error?'重试播放':pause?'暂停':'播放'} onClick={p.toggle}
      title={pause?'暂停':'播放 '+originals[p.current].title}>
      <Glyph name={pause?'pause':'play'}/>
    </button>
    <Wave active={active} audio={p.audio} playing={p.playing} error={p.error} current={p.current}
      inline={p.inline} clock={clock} duration={p.duration} seek={p.seek}/>
    <div className="listen-caption">
      <Link href={'/listen/?track='+p.current} prefetch={false}>{originals[p.current].title} · Capy Flow ↗</Link>
      <span role="status">{state}</span>
      <time ref={clock} hidden={!active||!p.duration}/>
    </div>
  </section>
}
