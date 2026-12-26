import type {mountRig} from './mascotRig'
import {createMotion} from './mascotMotion'
import {bindTouch} from './mascotTouch'

// Both seats use the same springs, media clock and GPU lifecycle. The room
// has a different projection, lighting and button layout.
export function animate(shell:HTMLElement,canvas:HTMLCanvasElement,sofa=false){
  const stage=sofa?shell:shell.parentElement!
  const root=document.documentElement
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const audio=document.querySelector('audio')
  const events=new AbortController()
  const opts={signal:events.signal}
  const motion=createMotion()
  const touch=bindTouch(shell,motion,events.signal,sofa)
  const night=()=>sofa?stage.dataset.light==='false':root.dataset.theme==='night'
  let rig:Awaited<ReturnType<typeof mountRig>>|undefined
  let loading:AbortController|undefined
  let running=false,visible=false,dead=false,lostContext=false
  let landing=stage.hasAttribute('data-landing'),dark=night()
  let previous=0,next=0,frame=0,queued=0,loaded=''
  let sampled=0,slowFrames=0,economyUntil=0
  let lastScroll=-1000,scrollY0=window.scrollY,slowUntil=0

  function draw(dt:number){
    const playing=root.dataset.playing==='true'
    rig!.frame(motion.pose(dt,night(),playing,
      playing&&audio?audio.currentSrc:'',playing&&audio?audio.currentTime:0))
    if(shell.hasAttribute('data-asleep')!==motion.asleep)shell.toggleAttribute('data-asleep',motion.asleep)
  }
  function loop(now:number){
    if(!running||!rig||!canvas.isConnected)return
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
    import('./mascotRig').then(({mountRig})=>mountRig(canvas,job.signal,sofa)).catch(()=>null).then(result=>{
      if(dead||job.signal.aborted){result?.dispose();return}
      rig=result;loading=undefined
      schedule()
    })
  }
  function refresh(){
    if(dead||!canvas.isConnected)return
    const img=stage.querySelector<HTMLImageElement>(sofa?'.room-plate':'#hero')
    const shade=sofa?stage.querySelector<HTMLImageElement>('.room-shadow'):null
    const source=(img?.currentSrc||'')+(shade?.currentSrc||'')
    const arriving=stage.hasAttribute('data-landing')
    touch.invalidate()
    const covered=!!document.querySelector('dialog[open]')
    const show=visible&&!document.hidden&&!reduce.matches&&!arriving&&!covered
    const ready=img?.complete&&img.naturalWidth>0&&(!shade||shade.complete&&shade.naturalWidth>0)
    if(!show||!ready||lostContext){
      cancelAnimationFrame(frame);running=false;sampled=0
      shell.dataset.awake='false'
      if(!covered||reduce.matches||!ready||lostContext||loaded!==source)canvas.hidden=true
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
      if(loaded!==source){
        rig.load(img,shade)
        if(sofa&&loaded)motion.light()
        loaded=source
      }else if(sofa&&dark!==night())motion.light()
      dark=night()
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
    shell.dataset.awake='false';touch.cancel();motion.rest()
  }
  const view=new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()})
  view.observe(stage)
  const resize=new ResizeObserver(schedule)
  resize.observe(shell)
  const sources=new MutationObserver(records=>{
    if(records.some(item=>item.target===stage||item.target instanceof HTMLImageElement))schedule()
  })
  sources.observe(stage,{subtree:true,attributes:true,attributeFilter:['src','id','data-landing','data-sky','data-light']})
  window.addEventListener('scroll',scroll,{...opts,passive:true})
  // A menu or sheet can cover a visible canvas without an intersection change.
  window.addEventListener('capy:modal',schedule,opts)
  // A resize can replace the image without changing the theme. Load does not bubble.
  stage.addEventListener('load',schedule,{...opts,capture:true})
  if(!sofa)window.addEventListener('capy:theme-changed',()=>{motion.light();refresh()},opts)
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
