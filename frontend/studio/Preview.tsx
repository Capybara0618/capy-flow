import {useEffect,useRef,useState} from 'react'
import {current} from '../theme'
import {Close,Modal} from '../reader/ui'
import {Mark} from './Controls'
import type {Entry} from './client'

type Props = {entry:Entry;number:number;close:()=>void;publish?:()=>void;restore?:()=>void}
export default function Preview({entry,number,close,publish,restore}:Props) {
  const [phone,setPhone]=useState(()=>window.innerWidth<640)
  const [size,setSize]=useState({width:960,height:640})
  const holder=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const el=holder.current!
    const observer=new ResizeObserver(()=>{
      setSize({width:el.clientWidth,height:el.clientHeight})
    })
    observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  const width=phone?Math.max(320,Math.min(390,size.width)):Math.max(1280,size.width)
  const scale=Math.min(1,size.width/width)
  const src='/studio/preview/?id='+entry.id+'&n='+number+'&theme='+current()
  return <Modal name="studio-preview" label="文章预览" close={close}>
    <div className="studio preview-pane">
      <div className="preview-top">
        <div className="preview-name"><strong>预览</strong><small>第 {number} 版</small></div>
        <div className="segment" aria-label="预览尺寸" role="group">
          <button aria-pressed={!phone} onClick={()=>setPhone(false)}><Mark name="desktop"/>电脑</button>
          <button aria-pressed={phone} onClick={()=>setPhone(true)}><Mark name="mobile"/>手机</button>
        </div>
        <div className="preview-ops">
          {restore && <button className="pill" onClick={restore}>恢复此版</button>}
          {publish && <button className="pill primary" onClick={publish}>发布设置</button>}
          <Close onClick={close}/>
        </div>
      </div>
      <div className="preview-wrap" ref={holder}>
        <div style={{width:width*scale,height:size.height}}>
          <iframe title="文章阅读预览" src={src} style={{width,height:size.height/scale,transform:'scale('+scale+')'}}/>
        </div>
      </div>
    </div>
  </Modal>
}
