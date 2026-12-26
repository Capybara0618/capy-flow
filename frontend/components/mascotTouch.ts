import type {Action,createMotion} from './mascotMotion'

// Shared joint coordinates. The room uses the inverse of the sofa projection in mascotRig.
const regions=['额头','鼻尖','耳朵','耳机','肚子','脚尖']
const announcements={
  sniff:'水豚凑过来，轻轻嗅了两下',shy:'水豚往后缩了缩鼻子',ear:'水豚抖了抖耳朵',
  paw:'水豚把小爪子往胸前拢了拢',toe:'水豚轻晃了一下脚尖',cup:'水豚歪头听了听，耳罩闪了闪',
  lean:'水豚迎着手心蹭了蹭',wake:'水豚抖抖耳朵，伸了个懒腰',
  purr:'水豚闭着眼跟着手指蹭了蹭，脸颊有点红'
}
const actions:Action[]=['lean','sniff','ear','cup','paw','toe']
const spots=[[612,184],[425,304],[765,151],[853,329],[566,610],[565,873]]
function area(x:number,y:number){
  if(y>745)return 5
  if(y>475)return 4
  if(x>=762&&y>212)return 3
  if(y<218 && (x<563||x>702))return 2
  if(x<555&&y>217)return 1
  return 0
}

type Press={
  id:number;x:number;y:number;extreme:number;direction:number
  held:boolean;happy:boolean;cancelled:boolean
}

export function bindTouch(shell:HTMLElement,motion:ReturnType<typeof createMotion>,signal:AbortSignal,sofa=false){
  const stage=sofa?shell:shell.parentElement!
  const button=shell.querySelector<HTMLButtonElement>(sofa?'.ls-pet':'#pat')!
  const status=shell.querySelector<HTMLElement>('.sr[role=status]')!
  const mark=shell.querySelector<HTMLElement>('.mascot-touch')!
  const feedback=shell.querySelector<SVGElement>('.mascot-feedback')
  let lastNose=-10,noseCount=0,selected=-1
  let action:Action|undefined,press:Press|undefined
  let timer=0,clear=0,rect:DOMRect|undefined
  const position=(e:MouseEvent)=>{
    const b=rect??=shell.getBoundingClientRect()
    const u=(e.clientX-b.left)/b.width,v=(e.clientY-b.top)/b.height
    return sofa?{x:682+(u*1600-847)/.73,y:245+(v*800-193)/.73}:{x:1254*u,y:1254*v}
  }
  const locate=(x:number,y:number)=>{
    mark.style.left=(sofa?(847+(x-682)*.73)/16:x/12.54)+'%'
    mark.style.top=(sofa?(193+(y-245)*.73)/8:y/12.54)+'%'
  }
  const forget=()=>{
    delete shell.dataset.action
    status.textContent=''
  }
  const engage=(what:Action,x:number)=>{
    if(motion.asleep)what='wake'
    if(what==='sniff'){
      const time=performance.now()/1000
      noseCount=time-lastNose<2.5?noseCount+1:1
      lastNose=time
      if(noseCount>1)what=noseCount%2===0?'shy':'paw'
    }
    action=what
    motion.engage(what,x,press?.held&&what!=='wake')
    shell.dataset.action=what
    if(sofa)shell.dispatchEvent(new CustomEvent('capy:sofa',{detail:{what,x}}))
    else shell.dispatchEvent(new CustomEvent('capy:react',{bubbles:true,detail:what}))
    status.textContent=announcements[what]
    feedback?.querySelectorAll('.mascot-heart,.mascot-glint,.mascot-wisp,.mascot-joy,.mascot-tap').forEach(el=>{
      el.getAnimations().forEach(a=>{a.currentTime=0})
    })
    clearTimeout(clear)
    if(!press?.held)clear=window.setTimeout(forget,1450)
  }
  const release=()=>{
    if(press?.held)clear=window.setTimeout(forget,940)
    clearTimeout(timer);press=undefined
    delete shell.dataset.touch
    motion.leave()
  }
  const cancel=()=>{
    if(!press)return
    release()
    clearTimeout(clear)
    forget()
  }
  const move=(e:PointerEvent)=>{
    if(!e.isPrimary||press&&press.id!==e.pointerId)return
    if(press){
      const dx=e.clientX-press.x,dy=e.clientY-press.y
      if(press.cancelled)return
      // Never capture vertical scrolling or count jitter as a stroke. The
      // browser owns pan-y and pinch throughout, including after a long press.
      if(Math.abs(dy)>(press.held?44:9)&&Math.abs(dy)>Math.abs(dx)*.75){
        if(press.held)cancel()
        else{press.cancelled=true;clearTimeout(timer);delete shell.dataset.touch}
        return
      }
      if(!press.held&&Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.5){
        clearTimeout(timer)
        press.held=true
        engage('lean',position(e).x)
      }
      if(!press.held)return
      const {x,y}=position(e)
      if(x<170||x>1080||y<0||y>985){cancel();return}
      const threshold=Math.max(18,rect!.width*(sofa ? .03 : .066))
      if(!press.direction&&Math.abs(dx)>=threshold)press.direction=Math.sign(dx)
      if(press.direction*(e.clientX-press.extreme)>0)press.extreme=e.clientX
      if(!press.happy&&press.direction*(press.extreme-e.clientX)>=threshold){
        press.happy=true
        engage('purr',x)
      }
      motion.look(x,y)
    }else if(e.pointerType==='mouse'&&shell.dataset.awake==='true'){
      const {x,y}=position(e)
      motion.look(x,y)
    }
  }
  const down=(e:PointerEvent)=>{
    if(!e.isPrimary||e.button!==0)return
    release()
    rect=undefined
    const {x,y}=position(e)
    press={id:e.pointerId,x:e.clientX,y:e.clientY,extreme:e.clientX,direction:0,held:false,happy:false,cancelled:false}
    button.setPointerCapture(e.pointerId)
    delete shell.dataset.keyspot;selected=-1
    locate(x,y)
    shell.dataset.touch='true'
    if(!motion.asleep)motion.look(x,y)
    timer=window.setTimeout(()=>{
      if(!press||press.cancelled)return
      press.held=true;engage('lean',x)
      motion.look(x,y)
    },350)
  }
  const up=(e:PointerEvent)=>{
    if(!press||press.id!==e.pointerId)return
    if(!press.held&&!press.cancelled&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<10){
      const {x,y}=position(e)
      engage(actions[area(x,y)],x)
    }
    release()
  }
  const click=(e:MouseEvent)=>{
    if(e.detail!==0)return
    const choices=actions.filter(k=>k!==action)
    const what=selected<0?choices[Math.floor(Math.random()*choices.length)]:actions[selected]
    engage(what,spots[actions.indexOf(what)][0])
  }
  const keys=(e:KeyboardEvent)=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      if(!e.repeat)engage('purr',e.key==='ArrowLeft'?400:760)
      return
    }
    if(!['ArrowUp','ArrowDown','Home'].includes(e.key))return
    e.preventDefault()
    selected=e.key==='Home'?-1:((selected<0&&e.key==='ArrowUp'?0:selected)+(e.key==='ArrowUp'?-1:1)+regions.length)%regions.length
    shell.toggleAttribute('data-keyspot',selected>=0)
    if(selected>=0)locate(spots[selected][0],spots[selected][1])
    status.textContent=selected<0?'随机回应':regions[selected]+'，按回车或空格轻触'
  }
  const leave=()=>{if(!press)motion.leave()}
  const opts={signal}
  if(!sofa)button.addEventListener('capy:early-pat',event=>{
    const {x,y}=(event as CustomEvent<{x:number;y:number}>).detail
    engage(actions[area(x,y)],x)
  },opts)
  button.addEventListener('pointerdown',down,opts)
  button.addEventListener('pointerup',up,opts)
  button.addEventListener('pointercancel',cancel,opts)
  button.addEventListener('lostpointercapture',cancel,opts)
  button.addEventListener('blur',()=>{delete shell.dataset.keyspot;selected=-1},opts)
  stage.addEventListener('pointermove',move,{...opts,passive:true})
  stage.addEventListener('pointerleave',leave,opts)
  button.addEventListener('keydown',keys,opts)
  button.addEventListener('click',click,opts)
  window.addEventListener('blur',cancel,opts)
  signal.addEventListener('abort',()=>{clearTimeout(timer);clearTimeout(clear)},{once:true})
  return {cancel,invalidate(){rect=undefined;leave()}}
}
