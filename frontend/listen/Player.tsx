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
  const [position,setPosition]=useState(0)
  const [duration,setDuration]=useState(0)
  const [volume,setVolume]=useState(.7)
  const [muted,setMuted]=useState(false)
  const [collapsed,collapse]=useState(false)
  const [ready,setReady]=useState(false)
  const attempt=useRef(0)
  const resume=useRef(0)
  const progress=useRef(0)
  useEffect(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem(key)||'null')
      if(saved && playable(saved.current)){
        const list:Song[]=Array.isArray(saved.queue)?saved.queue.filter(playable):[]
        setCurrent(saved.current)
        if(list.includes(saved.current))setQueue(Array.from(new Set(list)))
        if(typeof saved.volume==='number')setVolume(limit(saved.volume))
        if(Number.isFinite(saved.time) && saved.time>0){
          resume.current=progress.current=saved.time
          setPosition(saved.time)
        }
      }
    }catch{}
    setReady(true)
  },[])
  useEffect(()=>{
    if(!ready)return
    const save=()=>{
      try{ localStorage.setItem(key,JSON.stringify({current,queue,volume,time:progress.current})) }catch{}
    }
    save()
    window.addEventListener('pagehide',save)
    return ()=>window.removeEventListener('pagehide',save)
  },[ready,current,queue,volume,playing])
  useEffect(()=>{
    // Mobile Safari can restrict media volume to the physical controls.
    try{if(audio.current)audio.current.volume=volume}catch{}
  },[volume])
  function start(id:Song, list:Song[]=queue, autoplay=true) {
    const el=audio.current!
    const seq=++attempt.current
    setActive(true);setError(false)
    setQueue(list.includes(id)?list:all)
    if(id!==current) {
      resume.current=progress.current=0
      setPosition(0);setDuration(0);setCurrent(id)
    }
    if(el.getAttribute('src')!==originals[id].src || el.error) {
      el.src=originals[id].src
      el.load()
    }
    if(!autoplay){el.pause();setPlaying(false);setPending(false);return}
    setPending(true)
    void el.play().catch(()=>{
      if(seq===attempt.current){setPlaying(false);setPending(false);setError(true)}
    })
  }
  function toggle() {
    if(audio.current && !audio.current.paused) {
      ++attempt.current;audio.current.pause();setPending(false);setPlaying(false)
    } else start(current)
  }
  function skip(direction:number,force=false){
    if(queue.length===1 && duration)seek(0)
    start(queue[(queue.indexOf(current)+direction+queue.length)%queue.length],queue,force||!audio.current?.paused||!active)
  }
  function enqueue(id:Song){
    if(current!==id)setQueue(old=>old.includes(id)?old.filter(song=>song!==id):[...old,id])
  }
  function seek(second:number){
    if(!duration||!audio.current)return
    if(second>=duration-.05){finish();return}
    progress.current=audio.current.currentTime=Math.max(0,Math.min(duration,second))
    setPosition(progress.current)
  }
  function finish(){
    ++attempt.current
    audio.current?.pause()
    if(audio.current)audio.current.currentTime=0
    progress.current=0
    setPosition(0);setActive(false);setHeard(false);setPlaying(false);setPending(false);collapse(false)
  }
  const media=<audio ref={audio} preload="none"
    onVolumeChange={event=>setMuted(event.currentTarget.muted)}
    onPlaying={()=>{setHeard(true);setPlaying(true);setPending(false);setError(false)}}
    onWaiting={()=>{if(!audio.current?.paused){setPlaying(false);setPending(true)}}}
    onPause={()=>{setPlaying(false);setPending(false)}}
    onError={()=>{setHeard(false);setPlaying(false);setPending(false);setError(true)}}
    onLoadedMetadata={event=>{
      const el=event.currentTarget
      if(Number.isFinite(el.duration)) {
        setDuration(el.duration)
        if(resume.current && resume.current<el.duration-.25)el.currentTime=resume.current
        resume.current=0
      }
    }}
    onTimeUpdate={event=>{progress.current=event.currentTarget.currentTime;setPosition(progress.current)}}
    onEnded={()=>{
      if(queue.indexOf(current)<queue.length-1)skip(1,true)
      else finish()
    }}/>
  return {media,audio,active,heard,playing,error,pending,current,queue,position,duration,volume,muted,collapsed,collapse,setVolume,
    skip,toggle,start,seek,enqueue}
}
const Context=createContext<ReturnType<typeof useControls>|null>(null)
export const usePlayer=()=>useContext(Context)!

export function PlayerProvider({children}:{children:ReactNode}) {
  const player=useControls()
  const {pathname}=useRouter()
  const [inline,setInline]=useState(false)
  useLayoutEffect(()=>{
    const root=document.documentElement
    root.dataset.playing=String(player.playing&&player.volume>0&&!player.muted)
    return ()=>{delete root.dataset.playing}
  },[player.playing,player.volume,player.muted])
  useLayoutEffect(()=>{
    const deck=document.querySelector('.listen-wave,.listen-inline .listen-keys')
    if(!deck){setInline(false);return}
    const head=document.querySelector('header')
    const measure=()=>{
      const bar=deck.getBoundingClientRect()
      const middle=bar.top+bar.height/2
      setInline(middle>(head?.getBoundingClientRect().bottom||0)&&middle<innerHeight)
    }
    const watch=new ResizeObserver(measure)
    watch.observe(deck)
    if(head)watch.observe(head)
    window.addEventListener('scroll',measure,{passive:true})
    window.addEventListener('resize',measure)
    measure()
    return ()=>{
      watch.disconnect()
      window.removeEventListener('scroll',measure)
      window.removeEventListener('resize',measure)
    }
  },[pathname,player.active])
  useEffect(()=>{
    if(pathname.startsWith('/studio') && player.active && (player.playing||player.pending))player.toggle()
  },[pathname,player.active,player.playing,player.pending])
  return <Context.Provider value={player}>{player.media}{children}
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
        <button aria-label="调整音量" aria-expanded={open} onClick={()=>show(!open)}><Glyph name={p.volume?'volume':'muted'}/></button>
        {open && <input aria-label="音量" type="range" min="0" max="1" step=".01" value={p.volume}
          onChange={e=>p.setVolume(+e.currentTarget.value)}/>}
      </div>
      {mini && <button className="listen-fold" aria-label="收起播放器" onClick={()=>{
        p.collapse(true)
        requestAnimationFrame(()=>document.querySelector<HTMLElement>('.listen-compact')?.focus({preventScroll:true}))
      }}><Glyph name="minus"/></button>}
    </div>
    <div className="listen-rail">
      <span>{time(p.position)}</span>
      <input aria-label="播放进度" type="range" min="0" max={p.duration||1} step=".1"
        disabled={!p.duration} value={p.duration?p.position:0} onChange={e=>p.seek(+e.currentTarget.value)}
        style={{backgroundSize:(p.duration?p.position/p.duration*100:0)+'% 4px'}}
        aria-valuetext={time(p.position)+' / '+time(p.duration)}/>
      <span>{p.duration?time(p.duration):'--:--'}</span>
    </div>
    {!mini&&(p.pending||p.error) && <small role="status">{p.error?'暂时无法播放，请重试': '正在缓冲…'}</small>}
  </div>
}
function Reels(){
  return <span className="listen-reels" aria-hidden="true"><i/><i/></span>
}

function Mini({visible}:{visible:boolean}) {
  const p=usePlayer()
  const drag=useRef<null|{id:number,x:number,y:number}>(null)
  const dock=useRef<null|{left:boolean,top:number}>(null)
  const box=useRef<HTMLElement>(null)
  const snap=useRef<Animation|null>(null)
  function position(el:HTMLElement,x:number,y:number){
    const maxX=innerWidth-el.offsetWidth-18
    const maxY=innerHeight-el.offsetHeight-22
    const minY=Math.min(maxY,(document.querySelector('header')?.offsetHeight||0)+116)
    el.style.left=Math.min(maxX,Math.max(18,x))+'px'
    el.style.top=Math.min(maxY,Math.max(minY,y))+'px'
    el.style.right='auto'
    el.style.bottom='auto'
  }
  useLayoutEffect(()=>{
    const el=box.current
    if(!el)return
    function restore(){
      drag.current=null
      snap.current?.cancel()
      if(el && dock.current)position(el,dock.current.left?0:innerWidth,dock.current.top)
    }
    restore()
    window.addEventListener('resize',restore)
    return ()=>window.removeEventListener('resize',restore)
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
      if(innerWidth<1100 || !e.isPrimary || e.button!==0 || (e.target as Element).closest('button,input,a'))return
      const el=e.currentTarget
      const b=el.getBoundingClientRect()
      snap.current?.cancel()
      drag.current={id:e.pointerId,x:e.clientX-b.left,y:e.clientY-b.top}
      el.setPointerCapture(e.pointerId)
    }}
    onPointerMove={e=>{
      const d=drag.current
      if(d?.id===e.pointerId)position(e.currentTarget,e.clientX-d.x,e.clientY-d.y)
    }}
    onLostPointerCapture={e=>{
      if(drag.current?.id!==e.pointerId)return
      drag.current=null
      const el=e.currentTarget, b=el.getBoundingClientRect()
      const left=b.left+b.width/2<innerWidth/2
      dock.current={left,top:b.top}
      position(el,left?0:innerWidth,b.top)
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        snap.current=el.animate([{transform:'translateX('+(b.left-el.getBoundingClientRect().left)+'px)'},{transform:'translateX(0)'}],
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
      position={p.position} duration={p.duration} seek={p.seek}/>
    <div className="listen-caption">
      <Link href={'/listen/?track='+p.current} prefetch={false}>{originals[p.current].title} · Capy Flow ↗</Link>
      <span role="status">{state}</span>
      {active && p.duration>0 && <time>{time(p.position)} / {time(p.duration)}</time>}
    </div>
  </section>
}
