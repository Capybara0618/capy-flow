import {useEffect,useRef,useState} from 'react'
import {Modal,Close} from '../reader/ui'
import {mediaPath} from './model'

export default function Photos({ids}:{ids:string[]}) {
  const [index,open]=useState<number|null>(null)
  const start=useRef(0)
  function move(step:number){
    open(i=>i===null?null:(i+ids.length+step)%ids.length)
  }
  useEffect(()=>{
    if(index===null)return
    const key=(e:KeyboardEvent)=>{
      if(e.key==='ArrowLeft')move(-1)
      if(e.key==='ArrowRight')move(1)
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[index,ids.length])
  if(!ids.length)return null
  const close=()=>open(null)
  return <>
    <div className={'cf-photos'+(ids.length===1?' single':'')}>
      {ids.map((id,i)=><button type="button" key={id} aria-label={'查看第 '+(i+1)+' 张照片'} onClick={()=>open(i)}>
        <img loading="lazy" src={mediaPath(id)} alt={'碎片配图 '+(i+1)}/>
      </button>)}
    </div>
    {index!==null && <Modal name="cf-photo" label="浏览照片" close={close}>
      <Close onClick={close}/>
      <img src={mediaPath(ids[index])} alt={'碎片配图 '+(index+1)}
        onTouchStart={e=>start.current=e.touches[0].clientX}
        onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>50)move(dx<0?1:-1)}}/>
      {ids.length>1&&<div className="cf-row">
        <button onClick={()=>move(-1)}>上一张</button><span aria-live="polite">{index+1} / {ids.length}</span>
        <button onClick={()=>move(1)}>下一张</button>
      </div>}
    </Modal>}
  </>
}
