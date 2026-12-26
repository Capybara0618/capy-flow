import {createContext, useContext, useEffect, useRef, useState, type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {useRouter} from 'next/router'
import Link from 'next/link'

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
  const [pending,setPending]=useState(false)
  const [error,setError]=useState(false)
  const [position,setPosition]=useState(0)
  const [duration,setDuration]=useState(0)
  const [volume,setVolume]=useState(.7)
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
  useEffect(()=>{ if(audio.current)audio.current.volume=volume },[volume])
  function start(id:Song, list:Song[]=queue, autoplay=true) {
    const el=audio.current!
    const seq=++attempt.current
    setActive(true);setError(false);collapse(false)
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
    progress.current=audio.current.currentTime=Math.max(0,Math.min(duration,second))
    setPosition(progress.current)
  }
  const media=<audio ref={audio} preload="none"
    onPlaying={()=>{setPlaying(true);setPending(false);setError(false)}}
    onWaiting={()=>{if(!audio.current?.paused){setPlaying(false);setPending(true)}}}
    onPause={()=>{setPlaying(false);setPending(false)}}
    onError={()=>{setPlaying(false);setPending(false);setError(true)}}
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
      else {seek(0);setActive(false);setPlaying(false);setPending(false)}
    }}/>
  return {media,active,playing,error,pending,current,queue,position,duration,volume,collapsed,collapse,setVolume,
    skip,toggle,start,seek,enqueue}
}
const Context=createContext<ReturnType<typeof useControls>|null>(null)
export const usePlayer=()=>useContext(Context)!

export function PlayerProvider({children}:{children:ReactNode}) {
  const player=useControls()
  const {pathname}=useRouter()
  const [inline,setInline]=useState(false)
  useEffect(()=>{
    const deck=document.querySelector('.listen-inline .listen-keys')
    if(!deck){setInline(false);return}
    const watch=new IntersectionObserver(([item])=>setInline(item.isIntersecting))
    watch.observe(deck)
    return ()=>watch.disconnect()
  },[pathname])
  useEffect(()=>{
    if(pathname.startsWith('/studio') && player.active && (player.playing||player.pending))player.toggle()
  },[pathname,player.active,player.playing,player.pending])
  return <Context.Provider value={player}>{children}{player.media}
    {player.active && !inline && !pathname.startsWith('/studio') && <Mini/>}
  </Context.Provider>
}

const glyphs={
  play:'M7 4L20 12L7 20Z',pause:'M6 5H9V19H6Z M15 5H18V19H15Z',
  next:'M4 5L16 12L4 19Z M18 5H20V19H18Z',prev:'M20 5L8 12L20 19Z M4 5H6V19H4Z',
  volume:'M3 9H7L12 5V19L7 15H3Z M16 9Q19 12 16 15 M19 6Q25 12 19 18',
  minus:'M4 12H20',expand:'M3 6H21V18H3Z M9 11a2 2 0 1 0-4 0a2 2 0 1 0 4 0 M19 11a2 2 0 1 0-4 0a2 2 0 1 0 4 0 M8 15H16'
}
function Glyph({name}:{name:keyof typeof glyphs}) {
  return <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d={glyphs[name]} fill={['minus','volume','expand'].includes(name)?'none':'currentColor'}/>
  </svg>
}
export function Transport({mini=false}:{mini?:boolean}) {
  const p=usePlayer()
  const [open,show]=useState(false)
  const pause=p.playing||p.pending
  return <div className="listen-controls">
    <div className="listen-keys">
      <button aria-label="上一首" onClick={()=>p.skip(-1)}><Glyph name="prev"/></button>
      <button className="listen-play" aria-label={p.error?'重试播放':pause?'暂停':'播放'} onClick={p.toggle}>
        <Glyph name={pause?'pause':'play'}/>
      </button>
      <button aria-label="下一首" onClick={()=>p.skip(1)}><Glyph name="next"/></button>
      <div className="listen-gain" onKeyDown={e=>{if(e.key==='Escape')show(false)}}
        onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))show(false)}}>
        <button aria-label="调整音量" aria-expanded={open} onClick={()=>show(!open)}><Glyph name="volume"/></button>
        {open && <input aria-label="音量" type="range" min="0" max="1" step=".01" value={p.volume}
          onChange={e=>p.setVolume(+e.currentTarget.value)}/>}
      </div>
      {mini && <button aria-label="收起播放器" onClick={()=>p.collapse(true)}><Glyph name="minus"/></button>}
    </div>
    <div className="listen-rail">
      <span>{time(p.position)}</span>
      <input aria-label="播放进度" type="range" min="0" max={p.duration||1} step=".1"
        disabled={!p.duration} value={p.duration?p.position:0} onChange={e=>p.seek(+e.currentTarget.value)}
        aria-valuetext={time(p.position)}/>
      <span>{p.duration?time(p.duration):'--:--'}</span>
    </div>
    {(p.pending||p.error) && <small role="status">{p.error?'暂时无法播放，请重试': '正在缓冲…'}</small>}
  </div>
}
function Mini() {
  const p=usePlayer()
  const [placement,place]=useState({left:false,top:undefined as number|undefined})
  const [drag,move]=useState<null|{x:number,y:number}>(null)
  const box=useRef<HTMLElement>(null)
  const top=(y:number)=>Math.max(56,Math.min(innerHeight-(box.current?.offsetHeight||160)-12,y-54))
  useEffect(()=>{
    const reset=()=>place(prev=>({...prev,top:undefined}))
    window.addEventListener('resize',reset)
    return ()=>window.removeEventListener('resize',reset)
  },[])
  if(p.collapsed)return <button className="listen-compact" aria-label="展开播放器" onClick={()=>p.collapse(false)}>
    <Glyph name="expand"/>{p.playing?'':' Ⅱ'}</button>
  return <aside ref={box} className={'listen-mini'+(placement.left?' left':'')} aria-label="随身听"
    data-playing={p.playing} style={drag?{top:drag.y,left:drag.x,bottom:'auto',right:'auto'}:
      placement.top===undefined?{}:{top:placement.top,bottom:'auto'}}>
    <div className="listen-handle" title="拖动随身听" aria-hidden="true"
      onPointerDown={e=>{if(innerWidth>=1100)e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))
        move({x:Math.max(0,Math.min(innerWidth-294,e.clientX-135)),y:top(e.clientY)})}}
      onPointerUp={e=>{if(drag)place({left:e.clientX<innerWidth/2,top:top(e.clientY)});move(null)}}
      onPointerCancel={()=>move(null)}/>
    <Link href={'/listen/?track='+p.current} prefetch={false}>{originals[p.current].title}</Link>
    <Transport mini/>
  </aside>
}

export function HomeDeck() {
  const p=usePlayer()
  const [stage,setStage]=useState<HTMLElement|null>(null)
  const dot=useRef<HTMLSpanElement>(null)
  const active=p.active&&!p.error
  const previous=useRef(active)
  useEffect(()=>setStage(document.querySelector<HTMLElement>('.home .stage')),[])
  useEffect(()=>{
    const ball=dot.current
    const rail=document.querySelector('.listen-home .listen-rail input')
    const title=document.querySelector('.home .words')
    if(!stage||!rail||!title||!ball||previous.current===active)return
    previous.current=active
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const mobile=matchMedia('(max-width:760px)').matches
    const box=(mobile?title:stage).getBoundingClientRect()
    const bar=rail.getBoundingClientRect()
    const x=box.left+box.width*(mobile ? .9675 : .945)
    const y=box.top+box.height*(mobile ? .66 : .53)
    if(y<0||y>innerHeight||bar.top>innerHeight)return
    const end=bar.left+(active?8:bar.width-8)
    const scale=box.width*(mobile ? .0367 : .026)/16
    const point=(x:number,y:number,size:number)=>({transform:'translate('+(x-8)+'px,'+(y-8)+'px) scale('+size+')'})
    const flight=ball.animate([point(x,y,scale),point(x-15,bar.top-65,1.2),point(end,bar.top+bar.height/2,1)],
      {duration:active?420:320,easing:'ease-in-out',direction:active?'normal':'reverse'})
    ball.hidden=false
    flight.onfinish=()=>{ball.hidden=true}
    return ()=>{flight.cancel();ball.hidden=true}
  },[active,stage])
  return <section className="listen-inline listen-home" aria-label="首页随身听" data-active={active}>
    {stage && createPortal(<button className="listen-hardware" aria-label={p.playing?'按下随身听暂停键':'按下随身听播放键'}
      onClick={p.toggle}/>,stage)}
    <span ref={dot} className="listen-flight" aria-hidden="true" hidden/>
    <Link href={'/listen/?track='+p.current} prefetch={false}>
      <small>{p.playing?'正在播放':'听歌房'}　↗</small><strong>{originals[p.current].title}</strong>
    </Link>
    <Transport/>
  </section>
}
