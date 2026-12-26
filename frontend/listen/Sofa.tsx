import {useEffect,useRef} from 'react'
import type {Sky} from './Catalog'
import {animate} from '../components/mascotStage'
import type {Action} from '../components/mascotMotion'
import room from '../assets/listening/room.webp'
import moon from '../assets/listening/moon.webp'
import dusk from '../assets/listening/dusk.webp'
import rain from '../assets/listening/rain.webp'
import sun from '../assets/listening/sun.webp'

const windows={room,dusk,rain,sun}
const lines={
  ear:['听着呢。两只都在听。','耳朵比我先醒。'],
  sniff:['你是不是带了点心？','嗯，沙发上有阳光的味道。'],
  shy:['鼻子有点痒。','差点打了个喷嚏。'],
  paw:['往里坐，沙发还有空。','抱枕分你一半。'],
  rain:['听，雨点也在打拍子。','外面下雨，里面下歌。'],
  dark:['小点声，月亮睡着了。','我在练习闭眼听歌。'],
  playing:['嘘，听到这一段了吗？','脚尖先跟上了。'],
  wake:['刚刚梦见自己会弹琴。','嗯？到哪一首了？'],
  purr:['再往左一点点。对，那里。','呼噜。刚才是低音。']
}

function topic(what:Action,scene:DOMStringMap){
  if(what==='wake'||what==='sniff'||what==='purr'||what==='shy')return what
  if(scene.playing==='true')return 'playing'
  if(scene.light==='false')return 'dark'
  if(scene.sky==='rain')return 'rain'
  return what==='ear'||what==='cup'?'ear':'paw'
}

// The original layers are also the shader textures and the static fallback.
// Only the central seat is redrawn. The lamp, books and windows stay sharp.
export function Sofa({sky,light}:{sky:Sky;light:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const quip=useRef<HTMLSpanElement>(null)
  useEffect(()=>{
    const seat=canvas.current!.parentElement!,bubble=quip.current!
    const dispose=animate(seat,canvas.current!,true)
    const events=new AbortController()
    const opts={signal:events.signal}
    const seen=new Map<string,number>()
    let hide=0
    const dismiss=()=>{clearTimeout(hide);bubble.hidden=true}
    seat.addEventListener('capy:sofa',e=>{
      const kind=topic((e as CustomEvent<{what:Action}>).detail.what,seat.dataset)
      const index=((seen.get(kind)??-1)+1)%lines[kind].length
      seen.set(kind,index)
      bubble.textContent=lines[kind][index]
      bubble.hidden=false
      for(const a of bubble.getAnimations())a.currentTime=0
      clearTimeout(hide)
      hide=window.setTimeout(dismiss,3200)
    },opts)
    window.addEventListener('capy:modal',dismiss,opts)
    document.addEventListener('visibilitychange',dismiss,opts)
    document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()},opts)
    return ()=>{clearTimeout(hide);events.abort();dispose()}
  },[])
  const base=sky==='room'&&!light?moon:windows[sky]
  return <>
    <img alt="" className="room-plate" src={base.src} draggable={false}/>
    {!light&&(sky==='dusk'||sky==='rain')&&<img alt="" className="room-shadow" src={moon.src} draggable={false}/>}
    <canvas ref={canvas} hidden className="room-pet" aria-hidden="true"/>
    {light&&sky==='sun'&&<img alt="" className="room-glow" src={room.src} draggable={false}/>}
    <span className="sr" id="sofa-keys">上下键选择位置，回车或空格轻触，左右键轻抚，Home 键恢复随机回应。</span>
    <span className="sr" role="status"/>
    <span className="mascot-touch" aria-hidden="true"/>
    <span ref={quip} hidden aria-live="polite" aria-atomic="true" className="listen-bubble"/>
  </>
}
