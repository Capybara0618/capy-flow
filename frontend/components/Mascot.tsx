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
function ease(x:number){
  const u=Math.max(0,Math.min(1,x))
  return u*u*(3-2*u)
}
function gesture(t:number,delay:number,inTime:number,hold:number,outTime:number){
  return ease((t-delay)/inTime)*(1-ease((t-delay-inTime-hold)/outTime))
}
// Closed-form damped springs keep momentum when another touch interrupts a pose.
// A lost frame never makes the ear or lead unstable, even at variable frame rates.
function spring(speed:number,damping=.79){
  const a=speed*damping,w=speed*Math.sqrt(1-damping*damping)
  let value=0,velocity=0
  return (target:number,dt:number)=>{
    const d=value-target,b=(velocity+a*d)/w
    const decay=Math.exp(-a*dt),c=Math.cos(w*dt),s=Math.sin(w*dt)
    const next=decay*(d*c+b*s)
    velocity=decay*w*(b*c-d*s)-a*next
    value=target+next
    return value
  }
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
  let rig:Awaited<ReturnType<typeof mountRig>>|undefined
  let loading:AbortController|undefined
  let running=false,visible=false,dead=false,lostContext=false
  let landing=stage.hasAttribute('data-landing'),settledAt=-10
  let previous=0,clock=0,frame=0,queued=0,loaded=''
  let sampled=0,slowFrames=0,economyUntil=0,wasPlaying=false,pausedAt=-10
  let action:Action|undefined
  let onset=0,quiet=0,snooze=0,beat=0,level=0
  let looking=0,height=0,lookedAt=-10,approach=-10,side=1
  let lastScroll=-1000,scrollY0=window.scrollY,slowUntil=0
  let phrase=3.85,direction=1,second=.75,breathing=0
  const eyes=spring(10,.83),vertical=spring(9),tilt=spring(13),neck=spring(20,.8)
  const turn=spring(17),roll=spring(16,.75),nearEar=spring(37,.54),farEar=spring(31,.58)
  const cable=spring(14,.43),tip=spring(11,.54),cup=spring(36,.57)
  const leftPaw=spring(17),rightPaw=spring(14),rightFoot=spring(24,.64),leftFoot=spring(19,.71)
  const muzzle=spring(36),chin=spring(22,.72),chest=spring(13)
  let lastRoll=0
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
    shell.dispatchEvent(new CustomEvent('capy:react',{bubbles:true,detail:what}))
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
    if(press?.held){onset=Math.max(onset,clock-.43);window.clearTimeout(clear)
      clear=window.setTimeout(()=>{delete shell.dataset.action;status.textContent=''},940)}
    clearTimeout(timer);press=undefined;looking=0;height=0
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
    if((e.pointerType==='mouse'||press?.held)&&running){
      const {x,y}=position(e)
      const strength=1-ease((Math.hypot(x-611,(y-376)*.78)-378)/362)
      if(!strength){looking=0;height=0;return}
      if(clock-lookedAt>3.5)approach=clock
      lookedAt=clock
      looking=clamp((x-597)/345)*strength
      height=clamp((y-344)/451)*strength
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
  const leave=()=>{if(!press){looking=0;height=0}}
  function pose(dt:number):Pose{
    clock+=dt
    const playing=root.dataset.playing==='true'
    if(wasPlaying&&!playing)pausedAt=clock
    wasPlaying=playing
    level+=(Number(playing)-level)*(1-Math.exp(-dt*(playing?4:7)))
    // Variations in phrase length, direction and emphasis prevent a metronomic loop.
    if(playing||level>.01)beat+=dt
    else beat=0
    if(beat>=phrase){
      beat-=phrase
      phrase=3.5+1.7*Math.random()
      direction=Math.random()<.68?-direction:direction
      second=Math.random()<.20?0:.46+Math.random()*.43
    }
    quiet=playing||press||clock-lookedAt<.6?0:quiet+dt
    snooze+=(Number(quiet>(root.dataset.theme==='night'?33:55))-snooze)*(1-Math.exp(-dt*(quiet?1.15:4)))
    if(clock>=idleAt&&!action&&!press&&!playing&&snooze<.4){
      idleIndex=(idleIndex+1+Math.floor(Math.random()*2))%3
      ambient=(['ear','sniff','toe'] as const)[idleIndex]
      ambientStart=clock;idleAt=clock+7+Math.random()*10
    }
    const elapsed=press?.held ? Math.min(.43,clock-onset) : clock-onset
    if(elapsed>1.58)action=undefined
    if(clock-ambientStart>1.5)ambient=undefined
    const which=action||ambient,t=action?elapsed:clock-ambientStart
    const respond=which?gesture(t,0,.21,.16,.72):0
    const gather=which?pulse(t,0,.17):0
    const settle=which?pulse(t,.82,.64):0
    const snort=which==='sniff'?pulse(t,.02,.26)+.64*pulse(t,.37,.35):0
    const wake=which==='wake'?gesture(t,.13,.44,.14,.72):0
    const flick=which==='ear'||which==='wake'
    const paw=which==='paw'?respond:0
    const shy=which==='shy'?respond:0
    const adjust=which==='cup'?respond:0
    const lean=which==='lean'?respond:0
    const settled=clock-settledAt
    const landingNod=pulse(settled,0,.32)-.44*pulse(settled,.30,.5)
    const welcome=pulse(clock-approach,.03,.8)
    const attention=(press?.held?1:1-.79*ease((clock-lookedAt-1.28)/1.86))*(1-snooze)
    const horizontal=eyes(looking*attention,dt)
    const upDown=vertical(height*attention,dt)
    const reach=tilt(side,dt)

    const listen=level*(1-.93*respond)
    const period=beat/phrase
    const nod=listen*(-.16*pulse(period,0,.071)+pulse(period,.048,.15)
      +second*pulse(period,.25,.176)-.31*pulse(period,.49,.39))
    const sway=listen*direction*(pulse(period,.31,.64)-.27*pulse(period,.02,.32))
    const ring=listen*(pulse(period,.121,.092)+second*pulse(period,.31,.12))
    const tap=which==='toe'?pulse(t,.06,.41)+.45*pulse(t,.48,.49):0

    // The quiet pause after exhalation varies slowly from breath to breath.
    breathing=(breathing+dt*(1-.21*snooze+.055*level)/(4.48+.27*Math.sin(.46*clock)+.16*Math.sin(.91*clock)))%1
    const inhale=gesture(breathing,0,.385,.024,.526)
    const sigh=inhale*(1-.32*snooze)+.09*Math.sin(breathing*2*Math.PI)
    const angle=roll(-.028*nod+.048*sway+.059*lean*reach+.048*adjust
      +.024*(flick?respond*side:0)+.022*horizontal+.013*landingNod+.006*sigh,dt)
    const angularVelocity=dt>0?clamp((angle-lastRoll)/(dt*.34)):0
    lastRoll=angle
    // The short lead at the cup responds before the suspended loop. The fixed
    // jack has no weight on either spring, so the plug never skates along the case.
    const tension=cable(.72*nod+.67*adjust-.8*angularVelocity+.31*lean*reach+.46*landingNod,dt)
    const flip=(start:number)=>pulse(t,start,.21)-.41*pulse(t,start+.16,.17)+.44*pulse(t,start+.36,.24)
    const nearDelay=side>0?0:.105
    const farDelay=side>0 ? .115 : 0
    const rightTwitch=(flick?flip(nearDelay):0)+.6*pulse(settled,.18,.25)
      +.38*pulse(clock-pausedAt,.18,.26)+.29*ring+.21*welcome+.31*adjust-.18*angularVelocity
    const leftTwitch=(flick?flip(farDelay):0)+.47*pulse(settled,.31,.3)
      +.2*nod+.19*pulse(clock-approach,.25,.38)+.13*angularVelocity
    const nuzzle=lean*(1+.12*Math.sin(clock*5))
    return {
      breath:chest(sigh+.69*paw+.83*wake+.13*welcome+.17*snort-.19*gather-.08*settle,dt),
      pitch:neck(.078*nod+.091*snooze-.047*shy-.053*nuzzle-.067*wake+.031*upDown
        -.021*welcome+.022*landingNod+.011*gather-.008*settle+.009*Math.sin(6.28*breathing),dt),
      roll:angle,
      yaw:turn(.058*horizontal+.045*nuzzle*reach-.035*snort+.062*shy+.027*sway
        -.009*welcome+.009*Math.sin(4.3*breathing)*sigh,dt),
      left:leftPaw(.15*sigh+1.02*paw+.54*wake-.18*snooze-.13*gather+.13*nod,dt),
      right:rightPaw(.15*sigh+.86*paw+.63*wake-.2*snooze-.09*gather+.08*sway
        +(which==='cup' ? .99*gesture(t,.12,.24,.11,.65):0),dt),
      toe:rightFoot(tap+.37*nod+.14*landingNod,dt),
      farToe:leftFoot((which==='toe' ? .65*pulse(t,.23,.49):0)+.30*listen*pulse(period,.20,.26),dt),
      sniff:muzzle(snort+.18*welcome-.14*shy,dt),
      chin:chin(.42*snort+.8*wake+.5*nuzzle+.28*sigh+.37*nod,dt),
      ear:nearEar(rightTwitch,dt),farEar:farEar(leftTwitch,dt),
      cup:cup((ring+adjust)*Math.sin(clock*31)+.25*angularVelocity,dt),light:ring+.54*adjust,
      wire:tension,tail:tip(tension*.89-.20*angularVelocity,dt)
    }
  }
  function loop(now:number){
    if(!running||!rig)return
    // During a fast swipe keep the last composed frame. Do not keep uploading
    // textures or compete with scroll and page compositing for GPU time.
    // Use actual frame delivery, not a device or browser blacklist. Keep
    // hysteresis so a single missed frame cannot switch the cadence.
    if(sampled&&now>=slowUntil){
      slowFrames=Math.max(0,Math.min(10,slowFrames+(now-sampled>30?2:-1)))
      if(slowFrames>=8)economyUntil=now+5000
    }
    sampled=now
    if(now>=slowUntil){
      const delta=(now-previous)/1000
      const alert=action||ambient||root.dataset.playing==='true'||clock-lookedAt<1.5||clock-settledAt<1.2
      const economy=now<economyUntil
      if(delta>=(alert&&!economy ? .0157 : economy&&!alert ? .048 : .032)){
        previous=now
        rig.frame(pose(Math.min(delta,.065)))
      }
    }
    frame=requestAnimationFrame(loop)
  }
  function scroll(){
    if(!running)return
    const now=performance.now(),moved=Math.abs(window.scrollY-scrollY0)
    if(moved>28||moved>Math.max(4,(now-lastScroll)*.60))slowUntil=now+107
    lastScroll=now;scrollY0=window.scrollY
    looking=0;height=0
  }
  function prepare(){
    const job=loading=new AbortController()
    mountRig(canvas,job.signal).catch(()=>null).then(result=>{
      if(dead||job.signal.aborted){result?.dispose();return}
      rig=result;loading=undefined
      schedule()
    })
  }
  function refresh(){
    if(dead)return
    const img=stage.querySelector<HTMLImageElement>('#hero')
    const arriving=stage.hasAttribute('data-landing')
    const show=visible&&!document.hidden&&!reduce.matches&&!arriving
    const ready=img?.complete&&img.naturalWidth>0
    if(!show||!ready||lostContext){
      cancelAnimationFrame(frame);running=false;sampled=0
      shell.dataset.awake='false';canvas.hidden=true
      if(arriving)landing=true
      if(!visible||document.hidden||reduce.matches){
        release();action=undefined;ambient=undefined;quiet=0;looking=0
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
        if(!action&&!press&&window.scrollY<12)settledAt=clock
        landing=false
      }
      if(loaded!==img.currentSrc){rig.load(img);loaded=img.currentSrc}
      rig.frame(pose(0))
      canvas.hidden=false
      if(!running){
        running=true;previous=performance.now();scrollY0=window.scrollY;frame=requestAnimationFrame(loop)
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
  const events=new AbortController()
  const opts={signal:events.signal}
  button.addEventListener('pointerdown',down,opts)
  button.addEventListener('pointerup',up,opts)
  button.addEventListener('pointercancel',release,opts)
  stage.addEventListener('pointermove',move,{...opts,passive:true})
  stage.addEventListener('pointerleave',leave,opts)
  window.addEventListener('scroll',scroll,{...opts,passive:true})
  button.addEventListener('keydown',keys,opts)
  button.addEventListener('click',click,opts)
  // A resize can replace the image without changing the theme. Load does not bubble.
  stage.addEventListener('load',schedule,{...opts,capture:true})
  window.addEventListener('capy:theme-changed',refresh,opts)
  document.addEventListener('visibilitychange',refresh,opts)
  reduce.addEventListener('change',refresh,opts)
  canvas.addEventListener('webglcontextlost',lost,opts)
  canvas.addEventListener('webglcontextrestored',()=>{lostContext=false;schedule()},opts)
  return ()=>{
    dead=true;running=false;events.abort();loading?.abort()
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
