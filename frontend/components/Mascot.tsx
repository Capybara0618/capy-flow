import {useEffect,useRef} from 'react'
import {mountRig,type Pose} from './mascotRig'

// Coordinates are in the native 21 plate, shared by desktop, compact and both lights.
const regions=['额头','鼻尖','耳朵','耳机','肚子','脚尖']
const announcements={
  sniff:'水豚凑过来，轻轻嗅了两下',shy:'水豚往后缩了缩鼻子',ear:'水豚抖了抖耳朵',
  paw:'水豚把小爪子往胸前拢了拢',toe:'水豚轻晃了一下脚尖',cup:'水豚歪头听了听，耳罩闪了闪',
  lean:'水豚迎着手心蹭了蹭',wake:'水豚抖抖耳朵，伸了个懒腰'
}
type Action=keyof typeof announcements
const actions:Action[]=['lean','sniff','ear','cup','paw','toe']
const clamp=(x:number)=>Math.max(-1,Math.min(1,x))
function pulse(t:number,start:number,length:number){
  const x=(t-start)/length
  return x<0||x>1?0:Math.sin(x*Math.PI)**2
}
function area(x:number,y:number){
  if(y>745)return 5
  if(y>475)return 4
  if(x>=762&&y>212)return 3
  if(y<218 && (x<563||x>702))return 2
  if(x<555&&y>217)return 1
  return 0
}

function animate(shell:HTMLDivElement,canvas:HTMLCanvasElement){
  const stage=shell.parentElement!
  const button=shell.querySelector('button')!
  const status=shell.querySelector<HTMLElement>('[role=status]')!
  const root=document.documentElement
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let rig:ReturnType<typeof mountRig>|undefined
  let running=false,visible=false,dead=false
  let previous=0,clock=0,frame=0,queued=0,loaded=''
  let action:Action|undefined
  let onset=0,quiet=0,snooze=0,beat=0,level=0
  let looking=0,yaw=0,tilt=0,side=1
  let lastNose=-10,noseCount=0,selected=-1
  let idleAt=8+Math.random()*3,idleIndex=Math.floor(Math.random()*3)
  let ambient:Action|undefined,ambientStart=0
  let press:{id:number;x:number;y:number;held:boolean;cancelled:boolean}|undefined
  let timer=0,clear=0
  const position=(e:MouseEvent)=>{
    const b=shell.getBoundingClientRect()
    return {x:(e.clientX-b.left)*1254/b.width,y:(e.clientY-b.top)*1254/b.height}
  }
  const engage=(what:Action)=>{
    if(snooze>.52)what='wake'
    if(what==='sniff'){
      const time=performance.now()/1000
      noseCount=time-lastNose<2.5?noseCount+1:1
      lastNose=time
      if(noseCount>1)what=noseCount%2===0?'shy':'paw'
    }
    quiet=0;ambient=undefined;idleAt=clock+8+Math.random()*9
    action=what;onset=clock
    shell.dataset.action=what
    status.textContent=announcements[what]
    const feedback=shell.querySelector<SVGElement>('.mascot-feedback')!
    feedback.querySelectorAll('.mascot-heart,.mascot-glint,.mascot-wisp').forEach(el=>{
      el.getAnimations().forEach(a=>{a.currentTime=0})
    })
    clearTimeout(clear)
    clear=window.setTimeout(()=>{
      if(!press?.held){delete shell.dataset.action;status.textContent=''}
    },1380)
  }
  const release=()=>{
    if(press?.held){onset=clock-.42;window.clearTimeout(clear)
      clear=window.setTimeout(()=>{delete shell.dataset.action;status.textContent=''},820)}
    clearTimeout(timer);press=undefined;looking=0
  }
  const move=(e:PointerEvent)=>{
    if(!e.isPrimary)return
    if(press&&press.id===e.pointerId){
      const distance=Math.hypot(e.clientX-press.x,e.clientY-press.y)
      if(distance>(press.held?64:9)){
        if(press.held)release()
        else{press.cancelled=true;clearTimeout(timer)}
        return
      }
    }
    if(e.pointerType==='mouse'||press?.held){
      const {x}=position(e)
      looking=clamp((x-597)/304)
      if(press?.held)side=looking||.1
    }
  }
  const down=(e:PointerEvent)=>{
    if(!e.isPrimary||e.button!==0)return
    release()
    const pos=position(e)
    press={id:e.pointerId,x:e.clientX,y:e.clientY,held:false,cancelled:false}
    side=pos.x>620?1:-1
    button.setPointerCapture(e.pointerId)
    timer=window.setTimeout(()=>{
      if(!press||press.cancelled)return
      press.held=true;engage('lean')
    },350)
  }
  const up=(e:PointerEvent)=>{
    if(!press||press.id!==e.pointerId)return
    if(!press.held&&!press.cancelled&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<10){
      const {x,y}=position(e)
      engage(actions[area(x,y)])
    }
    release()
  }
  const click=(e:MouseEvent)=>{
    // Pointer releases are handled above. Native keyboard and assistive activations use detail=0.
    if(e.detail!==0)return
    const choices=actions.filter(k=>k!==action)
    engage(selected<0?choices[Math.floor(Math.random()*choices.length)]:actions[selected])
  }
  const keys=(e:KeyboardEvent)=>{
    if(!['ArrowUp','ArrowDown','Home'].includes(e.key))return
    e.preventDefault()
    selected=e.key==='Home'?-1:((selected<0&&e.key==='ArrowUp'?0:selected)+(e.key==='ArrowUp'?-1:1)+regions.length)%regions.length
    status.textContent=selected<0?'随机回应':regions[selected]+'，按回车或空格轻触'
  }
  const leave=()=>{if(!press)looking=0}
  function pose(dt:number):Pose{
    clock+=dt
    const playing=root.dataset.playing==='true'
    level+=(Number(playing)-level)*(1-Math.exp(-dt*7))
    if(playing)beat+=dt
    quiet=playing||press?0:quiet+dt
    snooze+=(Number(quiet>(root.dataset.theme==='night'?33:55))-snooze)*(1-Math.exp(-dt*(quiet?1.2:4)))
    if(clock>=idleAt&&!action&&!press&&!playing&&snooze<.4){
      idleIndex=(idleIndex+1+Math.floor(Math.random()*2))%3
      ambient=(['ear','sniff','toe'] as const)[idleIndex]
      ambientStart=clock;idleAt=clock+8+Math.random()*12
    }
    const elapsed=press?.held ? .42 : clock-onset
    if(elapsed>1.38)action=undefined
    if(clock-ambientStart>1.27)ambient=undefined
    const which=action||ambient,t=action?elapsed:clock-ambientStart
    const respond=which?pulse(t,0,1.02):0
    const twice=pulse(t,.01,.31)+.7*pulse(t,.35,.37)
    const snort=which==='sniff'?twice:0
    const wake=which==='wake'?respond:0
    const ear=which==='ear'||which==='wake'?twice-.42*pulse(t,.22,.22):0
    const paw=which==='paw'?respond:0
    const shy=which==='shy'?respond:0
    const adjust=which==='cup'?respond:0
    const lean=which==='lean'?respond:0
    const phase=beat%3.72
    const listen=level*(1-respond)
    const nod=listen*(pulse(phase,.05,.59)+.83*pulse(phase,.74,.63)-.35*pulse(phase,1.65,1.53))
    const wobble=listen*pulse(phase,1.42,2.09)
    const ring=listen*(pulse(phase,.17,.25)+pulse(phase,.87,.24))+adjust
    // The paws follow the rib cage. The exhale is longer than the inhale.
    const cycle=(clock%4.85)/4.85
    const inhale=(1-Math.cos(Math.PI*(cycle<.41?cycle/.41:1+(cycle-.41)/.59)))/2
    yaw+=(looking-yaw)*(1-Math.exp(-dt*3.7))
    tilt+=(side-tilt)*(1-Math.exp(-dt*8))
    return {
      breath:inhale*(1-.36*snooze)+paw*.75+wake*.8,
      pitch:.069*nod+.092*snooze-.038*shy-.052*lean-.046*wake,
      roll:-.024*nod+.039*wobble+.052*lean*tilt+.041*adjust+.021*ear*side,
      yaw:.046*yaw+.038*lean*tilt-.027*snort+.067*shy+.026*wobble,
      left:.12*inhale+1.05*paw+.46*wake-.18*snooze,
      right:.13*inhale+.83*paw+.74*adjust+.53*wake-.2*snooze,
      toe:(which==='toe'?twice:0)+.35*nod,
      sniff:snort,ear,cup:ring*Math.sin(clock*39),light:ring,
      wire:listen*(pulse(phase,.29,.68)+pulse(phase,1.03,.74))+.72*adjust
    }
  }
  function loop(now:number){
    if(!running||!rig)return
    const delta=(now-previous)/1000
    if(delta>=(action||ambient||root.dataset.playing==='true'||Math.abs(yaw-looking)>.02?1/32:1/20)){
      previous=now
      rig.frame(pose(Math.min(delta,.09)))
    }
    frame=requestAnimationFrame(loop)
  }
  function refresh(){
    if(dead)return
    const img=stage.querySelector<HTMLImageElement>('#hero')
    const show=visible&&!document.hidden&&!reduce.matches
    shell.dataset.awake=String(show)
    const ready=img?.complete&&img.naturalWidth>0
    if(!show||!ready){
      cancelAnimationFrame(frame);running=false
      canvas.hidden=true
      if(!show){release();action=undefined;ambient=undefined;quiet=0;looking=0}
      return
    }
    try{
      if(rig===undefined)rig=mountRig(canvas)
      if(!rig)return
      const key=img.currentSrc
      if(loaded!==key){rig.load(img);loaded=key}
      rig.frame(pose(0))
      canvas.hidden=false
      if(!running){running=true;previous=performance.now();frame=requestAnimationFrame(loop)}
    }catch{
      cancelAnimationFrame(frame);running=false
      canvas.hidden=true;rig?.dispose();rig=null
    }
  }
  function schedule(){cancelAnimationFrame(queued);queued=requestAnimationFrame(refresh)}
  function lost(e:Event){
    e.preventDefault()
    canvas.hidden=true;loaded='';running=false;rig=undefined;cancelAnimationFrame(frame)
  }
  const view=new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()})
  view.observe(stage)
  const resize=new ResizeObserver(schedule)
  resize.observe(shell)
  const sources=new MutationObserver(schedule)
  sources.observe(stage,{subtree:true,attributes:true,attributeFilter:['src','id'],childList:true})
  const events=new AbortController()
  const opts={signal:events.signal}
  button.addEventListener('pointerdown',down,opts)
  button.addEventListener('pointerup',up,opts)
  button.addEventListener('pointercancel',release,opts)
  button.addEventListener('pointermove',move,opts)
  button.addEventListener('pointerleave',leave,opts)
  button.addEventListener('keydown',keys,opts)
  button.addEventListener('click',click,opts)
  // A resize can replace the image without changing the theme. Load does not bubble.
  stage.addEventListener('load',schedule,{...opts,capture:true})
  window.addEventListener('capy:theme-changed',refresh,opts)
  document.addEventListener('visibilitychange',refresh,opts)
  reduce.addEventListener('change',refresh,opts)
  canvas.addEventListener('webglcontextlost',lost,opts)
  canvas.addEventListener('webglcontextrestored',schedule,opts)
  return ()=>{
    dead=true;running=false;events.abort()
    view.disconnect();resize.disconnect();sources.disconnect()
    cancelAnimationFrame(frame);cancelAnimationFrame(queued)
    clearTimeout(timer);clearTimeout(clear);rig?.dispose()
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
  useEffect(()=>animate(shell.current!,canvas.current!),[])
  return <>
    <canvas ref={canvas} className="mascot-skin" hidden aria-hidden="true"/>
    <div ref={shell} className="mascot-scene" data-awake="false">
      <button id="pat" aria-label="摸摸水豚" aria-keyshortcuts="ArrowUp ArrowDown Home" aria-describedby="mascot-keys"/>
      <span className="sr" id="mascot-keys">上下键选择触碰位置，回车或空格轻触，Home 键恢复随机回应。</span>
      <span className="sr" role="status"/>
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
        <g className="mascot-heart">
          <path d="M390 141c-24-21-60-49-43-71 15-20 39-10 43 7 13-30 52-25 51 3-1 20-29 44-51 61"/>
        </g>
      </svg>
    </div>
  </>
}
