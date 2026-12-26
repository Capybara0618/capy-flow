import {useLayoutEffect, useRef, type RefObject} from 'react'

// Approved waveform silhouette. Only the playhead and heard portion are driven
// by media time; the waveform never pretends to be a live frequency analyser.
function outline(count:number) {
  return Array.from({length:count},(_,i)=>{
    const n=i*72/count
    const amp=[10,17,26,36,44,54,61].reduce((sum,x,k)=>
      sum+[8,18,6,20,12,14,6][k]*Math.exp(-((x-n)**2)/[4,7,5,6,4,8,5][k]),0)
    const h=Math.max(.12,amp*(.48+.55*Math.sin(2*n)**2))
    return 'M'+(3+494*i/(count-1)).toFixed(2)+' '+(22-h).toFixed(2)+'v'+(2*h).toFixed(2)
  }).join('')
}
const large=outline(72), small=outline(56)
function Bars({elapsed=false}:{elapsed?:boolean}) {
  return <svg className={elapsed?'listen-elapsed':''} viewBox="0 0 500 44" preserveAspectRatio="none" aria-hidden="true">
    <path d={large}/><path d={small}/>
  </svg>
}
const clamp=(v:number)=>Math.min(1,Math.max(0,v))
const format=(t:number)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
type Props={
  audio:RefObject<HTMLAudioElement|null>, current:string, active:boolean, playing:boolean, error:boolean,
  duration:number, position:number, seek:(n:number)=>void
}
type Flight={start:number,down:boolean,x:number,y:number,size:number,small:boolean}

export function Wave({audio,current,active,playing,error,duration,position,seek}:Props) {
  const track=useRef<HTMLDivElement>(null)
  const dot=useRef<HTMLSpanElement>(null)
  const tooltip=useRef<HTMLOutputElement>(null)
  const last=useRef({active,current})
  const flight=useRef<Flight|null>(null)
  useLayoutEffect(()=>{
    const bar=track.current!, ball=dot.current!, media=audio.current!
    if(!media)return
    const deck=bar.closest<HTMLElement>('.listen-home')!
    const calm=matchMedia('(prefers-reduced-motion: reduce)')
    const narrow=matchMedia('(max-width:760px)')
    function launch(down:boolean) {
      flight.current=null
      const mobile=narrow.matches
      const stage=document.querySelector<HTMLElement>(mobile?'.home .words':'.home .split')
      if(!stage||calm.matches||document.hidden||error)return
      const a=stage.getBoundingClientRect(), b=bar.getBoundingClientRect()
      // words-*.svg has a 708 × 147 viewBox and the circle centre at (685,97).
      // On desktop only the right hand crop of the SVG is used by .split::after.
      const width=mobile?a.width:a.width*.342*2.05
      const x=a.left+(mobile?a.width:a.width*.968)-23/708*width
      const y=a.top+a.height*(mobile ? .5 : .47)+23.5/708*width
      const head=document.querySelector('header')?.getBoundingClientRect().bottom||0
      if(y<head||b.top>innerHeight)return
      flight.current={start:performance.now(),down,x:x-b.left,y:y-(b.top+b.height/2),size:width*26/708,small:mobile}
    }
    if(last.current.active!==active)launch(active)
    else if(current!==last.current.current||!playing)flight.current=null
    last.current={active,current}
    let frame=0
    let width=bar.getBoundingClientRect().width
    function paint(now:number) {
      const ratio=Number.isFinite(media.duration)&&media.duration>0?clamp(media.currentTime/media.duration):0
      const terminal=narrow.matches?12:16
      const f=flight.current
      const t=f?clamp((now-f.start)/(f.down?420:320)):1
      if(t===1)flight.current=null
      const visible=active||!!flight.current
      const state=flight.current?(f!.down?'landing':'returning'):active?'wave':'heading'
      if(deck.dataset.dot!==state)deck.dataset.dot=state
      ball.hidden=!visible
      bar.style.setProperty('--heard',active?ratio*100+'%':'0%')
      if(!visible)return
      let x=4+(width-8)*ratio, y=0, size=terminal
      if(f){
        const eased=t*t*(3-2*t)
        const progress=f.down?eased:1-eased
        const reach=f.small ? .72 : .56
        const land=f.down?x:width-4
        x=f.x+(land-f.x)*Math.pow(Math.max(0,(progress-reach*.55)/(1-reach*.55)),1.7)
        y=f.y*(1-Math.sin(Math.min(1,progress/reach)*Math.PI/2))
        size=f.size+(terminal-f.size)*Math.min(1,progress*1.8)
      }
      ball.style.transform='translate3d('+(x-8)+'px,'+(y-8)+'px,0) scale('+size/16+')'
    }
    function run(now=performance.now()){
      paint(now)
      if(!document.hidden&&(flight.current||(playing&&!calm.matches)))frame=requestAnimationFrame(run)
    }
    function interrupt(){
      cancelAnimationFrame(frame)
      flight.current=null
      width=bar.getBoundingClientRect().width
      run()
    }
    const observer=new ResizeObserver(()=>{
      if(Math.abs(width-bar.getBoundingClientRect().width)>.5)interrupt()
    })
    observer.observe(bar)
    const scroll=()=>{if(flight.current)interrupt()}
    // At the end the audio element also seeks back to zero. That reset must
    // not cancel the flight from the far end of the bar to the title.
    const scrub=()=>{if(active)interrupt()}
    const refresh=()=>{if(!flight.current&&(!playing||calm.matches))paint(performance.now())}
    window.addEventListener('scroll',scroll,{passive:true})
    window.addEventListener('resize',interrupt)
    document.addEventListener('visibilitychange',interrupt)
    calm.addEventListener('change',interrupt)
    media.addEventListener('seeking',scrub)
    media.addEventListener('timeupdate',refresh)
    bar.addEventListener('pointerdown',interrupt)
    run()
    return ()=>{
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll',scroll)
      window.removeEventListener('resize',interrupt)
      document.removeEventListener('visibilitychange',interrupt)
      calm.removeEventListener('change',interrupt)
      media.removeEventListener('seeking',scrub)
      media.removeEventListener('timeupdate',refresh)
      bar.removeEventListener('pointerdown',interrupt)
    }
  },[active,playing,current,audio,error])
  const value=active?position:0
  return <div className="listen-wave" ref={track}
    onPointerMove={e=>{
      if(!active||!duration)return
      const r=e.currentTarget.getBoundingClientRect()
      const at=clamp((e.clientX-r.left)/r.width)
      tooltip.current!.textContent=format(at*duration)
      e.currentTarget.style.setProperty('--hover',at*100+'%')
    }}>
    <Bars/><Bars elapsed/>
    <input type="range" aria-label="首屏播放进度" min="0" max={duration||1} step=".01" disabled={!active||!duration}
      onKeyDown={e=>{
        if(!['End','Home','ArrowRight','ArrowLeft'].includes(e.key))return
        e.preventDefault()
        seek(e.key==='End'?duration:e.key==='Home'?0:value+(e.key==='ArrowRight'?1:-1))
      }}
      value={value} aria-valuetext={format(value)+' / '+format(duration)} onChange={e=>seek(+e.currentTarget.value)}/>
    <output aria-hidden="true" ref={tooltip}/>
    <span ref={dot} className="listen-flight" aria-hidden="true" hidden/>
  </div>
}
