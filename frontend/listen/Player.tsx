import {createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {useRouter} from 'next/router'
import Link from 'next/link'
import {Wave} from './Wave'
import {Pocket} from './Pocket'
import {useScrub} from './useScrub'
import {useMediaControls} from './useMediaControls'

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
  const [collapsed,setCollapsed]=useState(false)
  const collapse=(closed:boolean)=>setCollapsed(closed)
  const [ready,setReady]=useState(false)
  const attempt=useRef(0)
  const resume=useRef(0)
  const progress=useRef(0)
  const saveTimer=useRef<number|undefined>(undefined)
  const deck=useRef({current,queue})
  const owner=useRef('')
  const lastSaved=useRef(0)
  const requested=useRef(false)
  // Only a user gesture can take over the shared bookmark. In particular an
  // older tab's pagehide and automatic track changes must not win it back.
  function save(claim=false){
    if(!claim&&!owner.current)return
    lastSaved.current=Date.now()
    try{
      if(!owner.current)owner.current=Date.now()+'-'+Math.random().toString(36).slice(2)
      if(!claim&&JSON.parse(localStorage.getItem(key)||'null')?.owner!==owner.current)return
      localStorage.setItem(key,JSON.stringify({...deck.current,owner:owner.current,volume:volume.current,time:progress.current}))
    }catch{}
  }
  function setVolume(level:number,restore=false){
    volume.current=limit(level)
    const el=audio.current
    if(el){
      // Some mobile devices defer volume to their physical controls.
      el.muted=volume.current===0
      try{el.volume=volume.current}catch{}
      setMuted(el.muted||el.volume===0)
    }
    if(!restore)claimDrag()
  }
  const dragging=useRef(false)
  function claimDrag(){
    if(!dragging.current)save(true)
    dragging.current=true
    window.clearTimeout(saveTimer.current)
    saveTimer.current=window.setTimeout(()=>{dragging.current=false;save()},220)
  }
  useEffect(()=>{
    function restore(){
      if(owner.current||audio.current?.hasAttribute('src'))return
      try {
        const saved=JSON.parse(localStorage.getItem(key)||'null')
        if(saved && playable(saved.current)){
          const list:Song[]=Array.isArray(saved.queue)?saved.queue.filter(playable):[]
          const queue=list.includes(saved.current)?Array.from(new Set(list)):all
          deck.current={current:saved.current,queue}
          setCurrent(saved.current)
          setQueue(queue)
          if(typeof saved.volume==='number')volume.current=limit(saved.volume)
          resume.current=progress.current=Number.isFinite(saved.time)&&saved.time>0?saved.time:0
        }
      }catch{}
      setVolume(volume.current,true)
    }
    restore()
    setReady(true)
    const sync=(event:StorageEvent)=>{if(event.key===key)restore()}
    const flush=()=>save()
    const hide=()=>{if(document.hidden)flush()}
    window.addEventListener('storage',sync)
    window.addEventListener('pagehide',flush)
    document.addEventListener('visibilitychange',hide)
    return ()=>{
      window.clearTimeout(saveTimer.current)
      window.removeEventListener('storage',sync)
      window.removeEventListener('pagehide',flush)
      document.removeEventListener('visibilitychange',hide)
    }
  },[])
  function start(id:Song, list:Song[]=queue, autoplay=true,manual=true) {
    const el=audio.current!
    const seq=++attempt.current
    requested.current=autoplay
    setActive(true);setError(false)
    deck.current={current:id,queue:list.includes(id)?list:all}
    setQueue(deck.current.queue)
    if(id!==current) {
      resume.current=progress.current=0
      setDuration(0);setCurrent(id);setPlaying(false)
    }
    save(manual)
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
    resume.current=progress.current
    save()
    setHeard(false);setPlaying(false);setPending(false);setError(true)
  }
  function pause(manual=true){
    requested.current=false
    ++attempt.current
    audio.current?.pause()
    save(manual)
    setPending(false);setPlaying(false)
  }
  function toggle() {
    if(requested.current&&!error)pause()
    else start(current)
  }
  function skip(direction:number){
    if(queue.length===1 && duration)seek(0)
    start(queue[(queue.indexOf(current)+direction+queue.length)%queue.length],queue,requested.current||!active)
  }
  function enqueue(id:Song){
    if(current===id)return
    const next=queue.includes(id)?queue.filter(song=>song!==id):[...queue,id]
    deck.current={current,queue:next}
    setQueue(next)
    save(true)
  }
  function seek(second:number){
    if(!duration||!audio.current||error)return
    if(second>=duration-.05){
      if(queue.indexOf(current)===queue.length-1){finish(true);return}
      if(!audio.current.paused){advance(true);return}
      // Paused scrubbing must not start the next song.
      second=duration-.08
    }
    progress.current=audio.current.currentTime=Math.max(0,Math.min(duration,second))
    claimDrag()
  }
  function advance(manual=false){
    const next=queue[queue.indexOf(current)+1]
    if(next)start(next,queue,true,manual)
    else finish(manual)
  }
  function finish(manual=false){
    pause(false)
    if(audio.current)audio.current.currentTime=0
    progress.current=resume.current=0
    setActive(false);setHeard(false);collapse(false);save(manual)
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
      requested.current=false;setPlaying(false);setPending(false);save()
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
    onTimeUpdate={({currentTarget:el})=>{
      if(!el.readyState||el.error||resume.current)return
      progress.current=el.currentTime
      if(Date.now()-lastSaved.current>=4000)save()
    }}
    onEnded={({currentTarget:el})=>{if(el.ended)advance()}}/>
  return {media,audio,ready,active,heard,playing,error,pending,current,queue,duration,volume,muted,collapsed,collapse,setVolume,
    skip,toggle,start,seek,enqueue,pause}
}
const Context=createContext<(ReturnType<typeof useControls>&{inline:boolean})|null>(null)
export const usePlayer=()=>useContext(Context)!

export function PlayerProvider({children}:{children:ReactNode}) {
  const player=useControls()
  const {pathname,query}=useRouter()
  const admin=pathname.startsWith('/studio')
  const [inline,setInline]=useState(true)
  const article=pathname==='/writing/[slug]'?String(query.slug):''
  const [autoFold,setAutoFold]=useState('')
  const opened=useRef('')
  const folded=player.collapsed||!!article&&autoFold===article
  const collapse=(closed:boolean)=>{
    opened.current=closed?'':article
    setAutoFold('')
    player.collapse(closed)
  }
  useMediaControls(player,originals[player.current].title,!admin&&player.active)
  useEffect(()=>{
    if(!player.ready)return
    document.documentElement.dataset.playerReady='true'
    window.dispatchEvent(new Event('capy:player-ready'))
    return ()=>{delete document.documentElement.dataset.playerReady}
  },[player.ready])
  useEffect(()=>{
    opened.current=''
    setAutoFold('')
    if(!article||!player.active)return
    const read=()=>{
      if(opened.current!==article&&!document.activeElement?.closest('.listen-mini'))setAutoFold(article)
    }
    if(document.querySelector('.story-body[data-reading]'))read()
    window.addEventListener('capy:reading-start',read)
    return ()=>window.removeEventListener('capy:reading-start',read)
  },[article,player.active])
  useEffect(()=>{
    if(article)window.dispatchEvent(new Event('capy:player-geometry'))
  },[article,player.active,folded])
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
    if(admin && player.active && (player.playing||player.pending))player.pause(false)
  },[admin,player.active,player.playing,player.pending])
  return <Context.Provider value={{...player,inline,collapsed:folded,collapse}}>{player.media}{children}
    {!admin && <span className="sr" role="status" aria-atomic="true" id="listen-status">
      {!inline && player.active && (player.error?(folded?'播放失败，展开播放器可重试':'播放失败，请重试'):player.pending?'正在缓冲':player.playing?
        '正在播放'+originals[player.current].title:'已暂停')}
    </span>}
    {player.active && !admin && <Mini visible={!inline}/>}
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
function ProgressRail({mini,expanded}:{mini:boolean;expanded:boolean}){
  const {audio,inline,duration,error,seek}=usePlayer()
  const elapsed=useRef<HTMLSpanElement>(null)
  const range=useRef<HTMLInputElement>(null)
  const visible=mini||inline||expanded
  const {value:preview,change}=useScrub(range,duration,visible&&!error,seek)
  useLayoutEffect(()=>{
    const el=audio.current, field=range.current, text=elapsed.current
    if(!el||!field||!text||!visible)return
    const update=()=>{
      if(document.hidden)return
      const value=duration?(preview.current??el.currentTime):0
      const stamp=time(value)
      const label=stamp+' / '+time(duration)
      if(text.textContent!==stamp)text.textContent=stamp
      if(field.getAttribute('aria-valuetext')!==label)field.setAttribute('aria-valuetext',label)
      field.value=String(value)
      field.style.backgroundSize=(duration?value/duration*100:0)+'% 4px'
    }
    update()
    field.addEventListener('capy:scrub',update)
    el.addEventListener('timeupdate',update)
    el.addEventListener('seeking',update)
    document.addEventListener('visibilitychange',update)
    return ()=>{
      field.removeEventListener('capy:scrub',update)
      el.removeEventListener('timeupdate',update)
      el.removeEventListener('seeking',update)
      document.removeEventListener('visibilitychange',update)
    }
  },[audio,duration,visible,preview])
  return <div className="listen-rail">
    <span ref={elapsed}/>
    <input ref={range} aria-label="播放进度" type="range" min="0" max={duration||1} step=".01"
      disabled={!duration||error} defaultValue="0" onChange={change}/>
    <span>{duration?time(duration):'--:--'}</span>
  </div>
}
export function Transport({mini=false,expanded=false}:{mini?:boolean;expanded?:boolean}) {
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
    <ProgressRail mini={mini} expanded={expanded}/>
    {!mini&&(p.pending||p.error) && <small className="listen-notice" role={p.inline||expanded?'status':undefined}>{p.error?'暂时无法播放，请重试': '正在缓冲…'}</small>}
  </div>
}
function Reels(){
  return <span className="listen-reels" aria-hidden="true"><i/><i/></span>
}

function Mini({visible}:{visible:boolean}) {
  const p=usePlayer()
  const [pocket,showPocket]=useState(false)
  const {asPath}=useRouter()
  useEffect(()=>{
    showPocket(false)
    const wide=matchMedia('(min-width:761px)')
    const dismiss=()=>{if(wide.matches)showPocket(false)}
    wide.addEventListener('change',dismiss)
    return ()=>wide.removeEventListener('change',dismiss)
  },[asPath,visible,p.collapsed])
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
  const notice=p.error?'error':p.pending?'pending':undefined
  if(p.collapsed){
    const badge=<button className="listen-compact" aria-label="展开播放器" title={originals[p.current].title}
      data-notice={notice} aria-describedby="listen-status" data-playing={p.playing} onClick={()=>{
        p.collapse(false)
        requestAnimationFrame(()=>document.querySelector<HTMLElement>('.listen-mini .listen-play')?.focus({preventScroll:true}))
      }}><Reels/></button>
    const slot=document.getElementById('capy-compact-slot')
    return slot?createPortal(badge,slot):badge
  }
  return <><aside ref={box} className="listen-mini" aria-label="随身听" data-playing={p.playing} data-notice={notice}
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
      window.dispatchEvent(new Event('capy:player-geometry'))
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        snap.current=el.animate([{transform:'translateX('+(x-target)+'px)'},{transform:'translateX(0)'}],
          {duration:180,easing:'cubic-bezier(.16,.78,.3,1)'})
    }}>
    <div className="listen-handle" title="拖动随身听" aria-hidden="true"/>
    <Reels/>
    <button className="pocket-key" type="button" aria-haspopup="dialog" aria-label="打开口袋随身听" onClick={()=>showPocket(true)}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 10 5-5 5 5"/></svg>
    </button>
    <Link className="listen-mini-title" href={'/listen/?track='+p.current} prefetch={false}>
      <strong>{originals[p.current].title}</strong>
      <small>{p.error?'失败 · 重试':p.pending?'缓冲中…':p.playing?'播放中':'已暂停'}</small>
    </Link>
    <Transport mini/>
  </aside>
  {pocket&&<Pocket current={p.current} playing={p.playing} skip={p.skip}
    status={p.error?'播放失败':p.pending?'正在缓冲':p.playing?'正在播放':'已暂停'}
    queue={p.queue.map(id=>({id,title:originals[id].title}))}
    choose={id=>id===p.current?p.toggle():p.start(id)} close={()=>showPocket(false)}>
    <Transport expanded/>
  </Pocket>}
  </>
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
    <button className="listen-round" aria-label={p.error?'重试播放':pause?'暂停':'播放'} aria-busy={!p.ready} onClick={p.toggle}
      title={pause?'暂停':'播放 '+originals[p.current].title}>
      <Glyph name={pause?'pause':'play'}/>
    </button>
    <Wave active={active} audio={p.audio} playing={p.playing} error={p.error} current={p.current}
      inline={p.inline} clock={clock} duration={p.duration} seek={p.seek}/>
    <div className="listen-caption">
      <Link href={'/listen/?track='+p.current} prefetch={false}>{originals[p.current].title} · Capy Flow ↗</Link>
      <span role={p.inline?'status':undefined}>{state}</span>
      {p.muted&&<button className="listen-unmute" onClick={()=>p.setVolume(.7)}>取消静音</button>}
      <time ref={clock} hidden={!active||!p.duration}/>
    </div>
  </section>
}
