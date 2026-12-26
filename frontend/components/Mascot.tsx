import {useEffect,useRef} from 'react'
import type {mountRig} from './mascotRig'
import {createMotion} from './mascotMotion'
import {bindTouch} from './mascotTouch'

function animate(shell:HTMLDivElement,canvas:HTMLCanvasElement){
  const stage=shell.parentElement!
  const root=document.documentElement
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const audio=document.querySelector('audio')
  const events=new AbortController()
  const opts={signal:events.signal}
  const motion=createMotion()
  const touch=bindTouch(shell,motion,events.signal)
  let rig:Awaited<ReturnType<typeof mountRig>>|undefined
  let loading:AbortController|undefined
  let running=false,visible=false,dead=false,lostContext=false
  let landing=stage.hasAttribute('data-landing')
  let previous=0,next=0,frame=0,queued=0,loaded=''
  let sampled=0,slowFrames=0,economyUntil=0
  let lastScroll=-1000,scrollY0=window.scrollY,slowUntil=0

  function draw(dt:number){
    const playing=root.dataset.playing==='true'
    rig!.frame(motion.pose(dt,root.dataset.theme==='night',playing,
      playing&&audio?audio.currentSrc:'',playing&&audio?audio.currentTime:0))
    if(shell.hasAttribute('data-asleep')!==motion.asleep)shell.toggleAttribute('data-asleep',motion.asleep)
  }
  function loop(now:number){
    if(!running||!rig)return
    // Pay for only the frames we present. Carry the fractional interval across
    // ticks (e.g. 144 Hz), discard missed deadlines instead of catching up.
    if(sampled&&now>=slowUntil){
      slowFrames=Math.max(0,Math.min(10,slowFrames+(now-sampled>30?2:-1)))
      if(slowFrames>=8)economyUntil=now+5000
    }
    sampled=now
    if(now>=slowUntil){
      const alert=motion.active||root.dataset.playing==='true'
      const rate=now<economyUntil?(alert?30:16):(alert?60:motion.asleep?16:30)
      const span=1000/rate
      if(now>=next-.8||now-previous>=span-.8){
        next=Math.min(now+span,next+span)
        if(next<=now)next=now+span
        const dt=Math.min((now-previous)/1000,.084)
        previous=now
        draw(Math.max(0,dt))
      }
    }
    frame=requestAnimationFrame(loop)
  }
  function scroll(){
    touch.invalidate()
    if(!running)return
    const now=performance.now(),moved=Math.abs(window.scrollY-scrollY0)
    if(moved>28||moved>Math.max(4,(now-lastScroll)*.60))slowUntil=now+107
    lastScroll=now;scrollY0=window.scrollY
  }
  function prepare(){
    const job=loading=new AbortController()
    import('./mascotRig').then(({mountRig})=>mountRig(canvas,job.signal)).catch(()=>null).then(result=>{
      if(dead||job.signal.aborted){result?.dispose();return}
      rig=result;loading=undefined
      schedule()
    })
  }
  function refresh(){
    if(dead)return
    const img=stage.querySelector<HTMLImageElement>('#hero')
    const arriving=stage.hasAttribute('data-landing')
    touch.invalidate()
    const covered=!!document.querySelector('dialog[open]')
    const show=visible&&!document.hidden&&!reduce.matches&&!arriving&&!covered
    const ready=img?.complete&&img.naturalWidth>0
    if(!show||!ready||lostContext){
      cancelAnimationFrame(frame);running=false;sampled=0
      shell.dataset.awake='false'
      if(!covered||reduce.matches||!ready||lostContext||loaded!==img?.currentSrc)canvas.hidden=true
      if(arriving)landing=true
      if(!visible||document.hidden||reduce.matches||covered){
        touch.cancel();motion.rest()
        shell.removeAttribute('data-asleep')
        if(!arriving)landing=false
      }
      return
    }
    if(rig===undefined){
      if(!loading)prepare()
      return
    }
    shell.dataset.awake='true'
    if(!rig)return
    try{
      if(landing){
        if(!shell.dataset.action&&window.scrollY<12)motion.land()
        landing=false
      }
      if(loaded!==img.currentSrc){rig.load(img);loaded=img.currentSrc}
      draw(0)
      canvas.hidden=false
      if(!running){
        running=true;next=previous=performance.now();scrollY0=window.scrollY;frame=requestAnimationFrame(loop)
      }
    }catch{
      cancelAnimationFrame(frame);running=false
      canvas.hidden=true;rig?.dispose();rig=null
    }
  }
  function schedule(){cancelAnimationFrame(queued);queued=requestAnimationFrame(refresh)}
  function lost(e:Event){
    e.preventDefault()
    loading?.abort();loading=undefined;lostContext=true
    canvas.hidden=true;loaded='';running=false;rig=undefined;cancelAnimationFrame(frame)
  }
  const view=new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()})
  view.observe(stage)
  const resize=new ResizeObserver(schedule)
  resize.observe(shell)
  const sources=new MutationObserver(records=>{
    if(records.some(item=>item.target===stage||item.target instanceof HTMLImageElement))schedule()
  })
  sources.observe(stage,{subtree:true,attributes:true,attributeFilter:['src','id','data-landing']})
  window.addEventListener('scroll',scroll,{...opts,passive:true})
  // A menu or sheet can cover a visible canvas without an intersection change.
  window.addEventListener('capy:modal',schedule,opts)
  // A resize can replace the image without changing the theme. Load does not bubble.
  stage.addEventListener('load',schedule,{...opts,capture:true})
  window.addEventListener('capy:theme-changed',()=>{motion.light();refresh()},opts)
  document.addEventListener('visibilitychange',refresh,opts)
  reduce.addEventListener('change',refresh,opts)
  canvas.addEventListener('webglcontextlost',lost,opts)
  canvas.addEventListener('webglcontextrestored',()=>{lostContext=false;schedule()},opts)
  return ()=>{
    dead=true;running=false;events.abort();loading?.abort()
    view.disconnect();resize.disconnect();sources.disconnect()
    cancelAnimationFrame(frame);cancelAnimationFrame(queued)
    rig?.dispose()
  }
}

// Local hub coordinates are circular. The surrounding ellipse takes the tape
// window's camera angle into account without rotating the casing or its highlights.
function Hub({x,y}:{x:number;y:number}){
  return <g transform={'translate('+x+' '+y+') skewY(5) scale(.76 1)'}>
    <circle r="26" fill="#35271e"/>
    <g className="mascot-hub">
      {[0,60,120,180,240,300].map(a=><path key={a} transform={'rotate('+a+')'}
        d="M-4 -28h8v8l-2 1h-4l-2 -1Z" fill="url(#hub-teeth)"/>)}
      <path d="M-17 8q-5-10 2-19" fill="none" stroke="#5e4731" strokeWidth="2.5" strokeLinecap="round"/>
    </g>
  </g>
}
const star='M0 -35Q2 -3 28 0Q3 2 0 35Q-3 2-28 0Q-2-2 0-35'
const note='M-6 3V-28L21-34V-6C21 5 1 9 1-1Q1-10 15-10V-24L0-20V-1C0 12-20 16-20 6Q-20-2-6 0Z'
export default function Mascot(){
  const shell=useRef<HTMLDivElement>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const dispose=animate(shell.current!,canvas.current!)
    const root=document.documentElement
    root.dataset.petReady='true'
    window.dispatchEvent(new Event('capy:pet-ready'))
    return ()=>{delete root.dataset.petReady;dispose()}
  },[])
  return <>
    <canvas ref={canvas} className="mascot-skin" hidden aria-hidden="true"/>
    <div ref={shell} className="mascot-scene" data-awake="false">
      <button id="pat" aria-label="摸摸水豚" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home" aria-describedby="mascot-keys"/>
      <span className="sr" id="mascot-keys">上下键选择位置，回车或空格轻触，左右键轻抚，Home 键恢复随机回应。</span>
      <span className="sr" role="status"/>
      <span className="mascot-touch" aria-hidden="true"/>
      <svg className="mascot-feedback" viewBox="0 0 1254 1254" aria-hidden="true">
        <defs><linearGradient id="hub-teeth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6c5a8"/><stop offset="1" stopColor="#b38c6a"/>
        </linearGradient></defs>
        <g className="mascot-spools"><Hub x={414} y={1031}/><Hub x={579} y={1047}/></g>
        <g className="mascot-notes"><path d={note}/><path d={note}/></g>
        <g className="mascot-wisp" stroke="currentColor" fill="none" strokeWidth="7" strokeLinecap="round">
          <path d="M312 277Q288 258 274 268M310 306Q286 305 271 327"/>
        </g>
        <g className="mascot-glint"><path d={star} transform="translate(933 202)"/>
          <path d={star} transform="translate(979 151) scale(.55)"/></g>
        <g className="mascot-tap" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round">
          <path d="M446 918l-26-23m20 54-40-4"/>
        </g>
        <g className="mascot-joy" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round">
          <path d="M946 196l37-28m-29 64 51-7m-45 44 28 12"/>
        </g>
        <g className="mascot-dream" fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
          <path d="M969 213h39l-40 38h42"/><path d="M1019 130h52l-51 54h54"/>
        </g>
        <g className="mascot-heart">
          <path d="M390 141c-24-21-60-49-43-71 15-20 39-10 43 7 13-30 52-25 51 3-1 20-29 44-51 61"/>
        </g>
      </svg>
    </div>
  </>
}
