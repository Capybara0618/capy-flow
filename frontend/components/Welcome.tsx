import {useEffect,useLayoutEffect,useRef} from 'react'

const lines={
  lean:['往左一点……对，这儿。','再摸一下，我就开工。','嗯。今天也辛苦你啦。'],
  sniff:['你兜里有橘子吗？','闻到了，周末的味道。','咦，谁带了椰汁？'],
  shy:['啊啾。','鼻子也要歇会儿。'],
  paw:['这两只手，够抱个椰子。','没偷懒。在给肚子充电。','再摸就要打呼了。'],
  cup:['分你一边耳机？','嘘，马上到我喜欢的部分。','右耳朵先听懂了。'],
  toe:['脚在打拍子呢。','别挠，豚也怕痒。'],
  ear:['听见啦。','这只耳朵今天值班。'],
  wake:['我没睡，在想事。','嗯？已经明天了？'],
  day:['云好像一团椰蓉。','发呆也可以一起。','想好啦。再坐会儿。'],
  night:['月亮也戴耳机吗？','今天就慢一点吧。','困了就明天再来。'],
  bookmark:['书签还在这儿。','上次那一页，帮你留着呢。'],
  music:['等这首听完再走。','这段我会。哒，哒哒。']
}

// The entrance runs on first paint, even while the bundle is loading. Never
// hold a control, a restored scroll position or the real-time rig behind it.
function useLanding(anchor:React.RefObject<HTMLSpanElement|null>) {
  useLayoutEffect(()=>{
    const stage=anchor.current!.parentElement!
    const root=document.documentElement
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    const events=new AbortController()
    const opts={signal:events.signal,passive:true,capture:true}
    function settle(){
      events.abort()
      delete stage.dataset.landing
      delete root.dataset.welcome
    }
    const drop=stage.getAnimations().find(a=>(a as CSSAnimation).animationName==='capy-drop')
    if(!drop||reduced.matches||document.hidden||scrollY>0){settle();return}
    const end=()=>{if(!events.signal.aborted)settle()}
    void drop.finished.then(end,end)
    for(const type of ['pointerdown','keydown','wheel','touchstart','pagehide','resize'])
      window.addEventListener(type,settle,opts)
    window.addEventListener('scroll',()=>{if(scrollY>0)settle()},opts)
    reduced.addEventListener('change',settle,opts)
    document.addEventListener('visibilitychange',settle,opts)
    return settle
  },[anchor])
}

export function Welcome(){
  const start=useRef<HTMLSpanElement>(null)
  const quip=useRef<HTMLSpanElement>(null)
  useLanding(start)
  useEffect(()=>{
    const bubble=quip.current!
    const stage=bubble.parentElement!
    const root=document.documentElement
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    const events=new AbortController()
    const opts={signal:events.signal}
    let hide=0,last=-Infinity
    const seen=new Map<string,number>()
    function dismiss(){
      window.clearTimeout(hide)
      bubble.hidden=true
      bubble.textContent=''
    }
    function speak(action:keyof typeof lines,quiet=false){
      if(!Object.hasOwn(lines,action)||document.hidden||document.querySelector('dialog[open]'))return
      const now=performance.now()
      if(now-last<600||quiet&&last!==-Infinity)return
      last=now
      const choices=lines[action]
      const previous=seen.get(action)
      const index=previous===undefined?Math.floor(Math.random()*choices.length):
        (previous+1+Math.floor(Math.random()*(choices.length-1)))%choices.length
      seen.set(action,index)
      if(quiet)bubble.setAttribute('aria-live','off')
      else bubble.setAttribute('aria-live','polite')
      bubble.textContent=choices[index]
      bubble.hidden=false
      for(const a of bubble.getAnimations())a.currentTime=0
      window.clearTimeout(hide)
      hide=window.setTimeout(dismiss,3100)
    }
    stage.addEventListener('capy:react',event=>speak((event as CustomEvent).detail),opts)
    document.addEventListener('visibilitychange',dismiss,opts)
    document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()},opts)
    window.addEventListener('scroll',()=>{if(!bubble.hidden)dismiss()},{...opts,passive:true})
    // One unprompted thought at most in the current tab. Never during reading.
    const idle=window.setTimeout(()=>{
      if(reduced.matches||scrollY>10||document.hidden||last!==-Infinity||document.querySelector('dialog[open]'))return
      try{
        if(sessionStorage.getItem('capy.thought'))return
        sessionStorage.setItem('capy.thought','1')
      }catch{return}
      speak(document.querySelector('.front-story .read-again')?'bookmark':root.dataset.playing==='true'?'music':root.dataset.theme==='night'?'night':'day',true)
    },14500)
    return ()=>{events.abort();clearTimeout(idle);clearTimeout(hide)}
  },[])
  return <>
    <span ref={start} className="capy-start" aria-hidden="true"/>
    <span className="capy-landing-mark" aria-hidden="true"><i/><i/><i/><i/></span>
    <span className="capy-quip" hidden ref={quip} aria-live="polite" aria-atomic="true"/>
  </>
}
