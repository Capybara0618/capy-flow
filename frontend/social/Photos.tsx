import {memo,useEffect,useRef,useState,type CSSProperties,type PointerEvent} from 'react'
import {Modal,Close} from '../reader/ui'
import {mediaPath} from './model'

export default memo(function Photos({ids,descriptions}:{ids:string[];descriptions?:Record<string,string>}) {
  const [index,open]=useState<number|null>(null)
  const [direction,point]=useState(0)
  const [missing,fail]=useState(false)
  const [loading,load]=useState(false)
  const [size,fit]=useState<CSSProperties>()
  const stage=useRef<HTMLDivElement>(null)
  const source=useRef<HTMLDivElement>(null)
  const start=useRef<{x:number;y:number;id:number}|null>(null)
  const closing=useRef(false)
  const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
  function choose(i:number,shift=0){
    if(closing.current)return
    // Reuse the thumbnail's intrinsic dimensions so the dialog never collapses between slides.
    const image=source.current?.children[i]?.querySelector('img')
    const ratio=image?.naturalHeight ? image.naturalWidth/image.naturalHeight : 0
    fit(ratio&&image?{width:'min(96vw,'+image.naturalWidth+'px,'+78*ratio+'dvh)',aspectRatio:ratio}:undefined)
    load(true);fail(false);point(shift);open(i)
  }
  function move(step:number){
    if(index!==null&&ids.length>1)choose((index+ids.length+step)%ids.length,step)
  }
  function reset(){
    start.current=null
    stage.current?.style.removeProperty('--cf-drag')
    stage.current?.classList.remove('moving')
  }
  function drag(e:PointerEvent<HTMLDivElement>) {
    if(start.current?.id!==e.pointerId||still())return
    const x=e.clientX-start.current.x
    if(Math.abs(x)>6){
      e.currentTarget.classList.add('moving')
      e.currentTarget.style.setProperty('--cf-drag',Math.sign(x)*Math.min(Math.abs(x)*.78,160)+'px')
    }
  }
  function release(e:PointerEvent<HTMLDivElement>){
    if(start.current?.id!==e.pointerId)return
    const dx=e.clientX-start.current.x,dy=e.clientY-start.current.y
    reset()
    if(Math.abs(dx)>Math.max(35,Math.abs(dy)*1.15))move(dx<0?1:-1)
  }
  function close(){
    if(closing.current)return
    const panel=stage.current
    const thumbnail=index===null?null:source.current?.children[index]
    if(!panel||!thumbnail||still()||!panel.animate){open(null);return}
    const from=panel.getBoundingClientRect(),to=thumbnail.getBoundingClientRect()
    const x=to.left-from.left+(to.width-from.width)/2,y=to.top-from.top+(to.height-from.height)/2
    const scale=Math.max(.2,Math.min(.85,to.width/from.width))
    closing.current=true
    panel.animate([{opacity:1},{opacity:0,transform:'translate('+x+'px,'+y+'px) scale('+scale+')'}],
      {duration:176,easing:'cubic-bezier(.35,0,.82,.62)',fill:'forwards'})
      .finished.catch(()=>{}).then(()=>{closing.current=false;open(null)})
  }
  useEffect(()=>{
    if(index===null)return
    const key=(e:KeyboardEvent)=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();move(e.key==='ArrowLeft'?-1:1)
      }
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[index,ids.length])
  if(!ids.length)return null
  const alt=(i:number)=>descriptions?.[ids[i]]?.trim()||'碎片配图 '+(i+1)
  return <>
    <div ref={source} className={'cf-photos'+(ids.length===1?' single':'')}>
      {ids.map((id,i)=><button type="button" key={id} aria-label={'查看第 '+(i+1)+' 张照片'}
        aria-description={descriptions?.[id]?.trim()||undefined} onClick={()=>choose(i)}>
        <img loading="lazy" decoding="async" src={mediaPath(id)} alt={alt(i)}/>
      </button>)}
    </div>
    {index!==null && <Modal name="cf-photo" label="浏览照片" close={close}>
      <Close onClick={close}/>
      <div className={'cf-photo-stage'+(ids.length>1?' album':'')} ref={stage} key={ids[index]}
        aria-busy={loading} style={missing?undefined:size}
        onPointerDown={e=>{
          if(!e.isPrimary||e.button!==0||ids.length<2){reset();return}
          start.current={x:e.clientX,y:e.clientY,id:e.pointerId}
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={drag} onPointerUp={release} onPointerCancel={reset} onLostPointerCapture={reset}>
        {missing?<p role="status">这张照片暂时无法加载。</p>:
          <img src={mediaPath(ids[index])} alt={alt(index)} draggable={false} decoding="async"
            className={loading?'cf-loading':direction>0?'cf-next':direction<0?'cf-prev':'cf-zoom'}
            onLoad={()=>load(false)} onError={()=>{load(false);fail(true)}}/>}
      </div>
      {ids.length>1&&<div className="cf-row">
        <button onClick={()=>move(-1)}>上一张</button>
        <span aria-live="polite">{index+1} / {ids.length}
          {descriptions?.[ids[index]]&&<span className="sr">{alt(index)}</span>}
          <span className="cf-film" aria-hidden="true"><i style={{width:100/ids.length+'%',transform:'translateX('+index*100+'%)'}}/></span>
        </span>
        <button onClick={()=>move(1)}>下一张</button>
      </div>}
    </Modal>}
  </>
})
