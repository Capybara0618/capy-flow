// Native dialog keeps the rest of the page inert and owns focus. Only the
// grip and the non-interactive part of the heading belong to the drag.
const compact='(max-width:760px)'
const calm='(prefers-reduced-motion: reduce)'
const shift=(y:number)=>'translate3d(0,'+y+'px,0)'
type Pull={
  id:number;start:number;last:number;time:number;speed:number;offset:number
  height:number;y:number;moving:boolean
}

export function attachSheet(el:HTMLDialogElement,close:()=>void){
  const phone=matchMedia(compact),reduced=matchMedia(calm)
  const controller=new AbortController()
  const opts={signal:controller.signal}
  let drag:Pull|undefined,frame=0,closing=false
  let animation:Animation|undefined
  function reset(){
    drag=undefined
    cancelAnimationFrame(frame);frame=0
    animation?.cancel()
    animation=undefined
    el.style.removeProperty('transform')
    el.removeAttribute('data-pulling')
    el.removeAttribute('data-leaving')
  }
  function move(from:number,to:number,duration:number,end?:()=>void){
    reset()
    if(reduced.matches||!phone.matches||Math.abs(from-to)<1){end?.();return}
    if(end)el.setAttribute('data-leaving','')
    const current=animation=el.animate([{transform:shift(from)},{transform:shift(to)}],{
      easing:end?'cubic-bezier(.44,0,.82,.47)':'cubic-bezier(.18,.82,.21,1)',
      duration,fill:'both'
    })
    current.onfinish=()=>{
      if(animation!==current)return
      if(end)end()
      else reset()
    }
  }
  function dismiss(){
    if(closing)return
    closing=true
    const h=el.offsetHeight
    const offset=drag?.y??el.getBoundingClientRect().bottom-innerHeight
    move(Math.max(0,offset),h+4,Math.max(95,185*(1-offset/h)),close)
  }
  function interrupt(){
    reset()
    if(closing)close()
  }
  function start(e:PointerEvent){
    if(!phone.matches||e.button!==0||!e.isPrimary||closing||drag)return
    const part=e.target
    if(!(part instanceof Element)||part.closest('button,a,input,select,textarea'))return
    if(!part.closest('.sheet-grip,.menu-head,.sheet-heading,.listen-heading'))return
    const box=el.getBoundingClientRect(),offset=Math.max(0,box.bottom-innerHeight)
    reset()
    el.style.transform=shift(offset)
    drag={id:e.pointerId,start:e.clientY,last:e.clientY,time:e.timeStamp,speed:0,offset,
      height:box.height,y:offset,moving:false}
    el.setPointerCapture(e.pointerId)
  }
  function pull(e:PointerEvent){
    if(!drag||e.pointerId!==drag.id)return
    const dy=e.clientY-drag.start
    if(!drag.moving){
      if(Math.abs(dy)<5)return
      el.setAttribute('data-pulling','')
      drag.moving=true
    }
    const delta=e.timeStamp-drag.time
    if(delta>0)drag.speed=(e.clientY-drag.last)/Math.max(8,delta)
    drag.last=e.clientY;drag.time=e.timeStamp
    const y=dy+drag.offset
    drag.y=y>=0?y:Math.max(-13,y*.12)
    if(!frame&&!reduced.matches)frame=requestAnimationFrame(()=>{
      frame=0
      if(drag)el.style.transform=shift(drag.y)
    })
  }
  function release(e:PointerEvent){
    if(!drag||e.pointerId!==drag.id)return
    const {y,speed,time,moving,height}=drag
    const toss=y>26&&speed>.55&&e.timeStamp-time<90
    if(e.type==='pointerup'&&moving&&(y>Math.min(108,height*.26)||toss))dismiss()
    else move(y,0,230)
  }
  // Some touch engines treat a brisk pull as the start of an inertial
  // scroll and consume the next tap to stop it. Suppress that default only
  // on this grip while a single pointer actually owns the sheet.
  for(const grip of el.querySelectorAll<HTMLElement>('.sheet-grip,.menu-head,.sheet-heading,.listen-heading')){
    grip.addEventListener('touchmove',e=>{
      if(drag&&e.touches.length===1&&e.cancelable)e.preventDefault()
    },{...opts,passive:false})
  }
  el.addEventListener('pointerdown',start,opts)
  el.addEventListener('pointermove',pull,opts)
  el.addEventListener('pointerup',release,opts)
  el.addEventListener('pointercancel',release,opts)
  el.addEventListener('lostpointercapture',release,opts)
  phone.addEventListener('change',interrupt,opts)
  reduced.addEventListener('change',interrupt,opts)
  window.addEventListener('resize',interrupt,opts)
  window.addEventListener('blur',interrupt,opts)
  if(phone.matches&&!reduced.matches)move(el.offsetHeight+4,0,310)
  return {dismiss,dispose(){controller.abort();reset()}}
}

// The on-screen keyboard can shrink only the visual viewport. Keep the
// search field and its own scrolling result list inside the usable area.
export function fitSearch(el:HTMLDialogElement){
  const viewport=window.visualViewport
  if(!viewport)return
  let frame=0
  function fit(){
    frame=0
    if(!viewport||viewport.scale!==1||!matchMedia(compact).matches){
      el.style.removeProperty('--keyboard-height')
      el.style.removeProperty('--keyboard-top')
      return
    }
    el.style.setProperty('--keyboard-height',Math.round(viewport.height)+'px')
    el.style.setProperty('--keyboard-top',Math.round(viewport.offsetTop)+'px')
  }
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(fit)}
  viewport.addEventListener('resize',schedule)
  viewport.addEventListener('scroll',schedule)
  fit()
  return ()=>{
    cancelAnimationFrame(frame)
    viewport.removeEventListener('resize',schedule)
    viewport.removeEventListener('scroll',schedule)
  }
}
