import {useEffect,useRef,useState} from 'react'
import roles from '../assets/reading/roles-day.webp'
import {poses,save,type Card} from './api'

const cuts=[0,447,899,1289,1747,2172]
const load=(src:string)=>{
  const image=new Image()
  image.src=src
  return image.decode().then(()=>image)
}
let art:Promise<HTMLImageElement[]>|undefined
function draw(canvas:HTMLCanvasElement,card:Card,[sheet,stamp]:HTMLImageElement[]) {
  const g=canvas.getContext('2d')!
  g.fillStyle='#fdf8f2'
  g.fillRect(0,0,1440,810)
  const index=Math.max(0,poses.indexOf(card.pose))
  const w=cuts[index+1]-cuts[index], ratio=sheet.naturalWidth/2172
  g.globalCompositeOperation='darken'
  g.drawImage(sheet,cuts[index]*ratio,0,w*ratio,sheet.naturalHeight,337-w*.57,-8,w*1.14,826)
  g.globalCompositeOperation='source-over'
  g.fillStyle='#d9c8b6'
  g.fillRect(667,76,2,658)
  g.fillStyle='#865932'
  g.font='700 30px sans-serif'
  g.fillText('水 豚 邮 局',735,122)
  g.font='bold 19px sans-serif'
  g.fillText('C A P Y   P O S T',737,156)
  g.fillStyle='#ffc32c'
  g.fillRect(1224,66,140,146)
  g.fillStyle='#fdf8f2'
  for(let i=0;i<7;i++) {
    for(const y of [66,212]) {g.beginPath();g.arc(1234+i*20,y,5,0,Math.PI*2);g.fill()}
    for(const x of [1224,1364]) {g.beginPath();g.arc(x,77+i*20,5,0,Math.PI*2);g.fill()}
  }
  g.drawImage(stamp,1250,80,88,88)
  g.fillStyle='#382313'
  g.font='bold 18px sans-serif'
  g.fillText('CAPY FLOW',1240,192)
  g.fillStyle='#4b3423'
  const font=(size:number)=> size+'px KaiTi, STKaiti, "Kaiti SC", "Microsoft Yahei", serif'
  g.font=font(46)
  g.fillText('给 '+card.recipient,735,263,550)
  const lines:string[]=[]
  let size=62
  for(;size>=30;size-=2) {
    lines.length=0
    g.font=font(size)
    for(const paragraph of card.message.split('\n')) {
      let line=''
      for(const char of paragraph) {
        if (line && g.measureText(line+char).width>608) {lines.push(line);line=''}
        line+=char
      }
      lines.push(line)
    }
    if (lines.length*size*1.38<=318) break
  }
  lines.forEach((line,i)=>g.fillText(line,735,475+(i-(lines.length-1)/2)*size*1.38,616))
  g.textAlign='right'
  g.font=font(46)
  g.fillText('— '+card.sender,1352,704,610)
  g.textAlign='left'
}

export function Postcard({card,actions=false}:{card:Card;actions?:boolean}) {
  const ref=useRef<HTMLCanvasElement>(null)
  const [file,setFile]=useState<File|null>(null)
  const [failed,setFailed]=useState(false)
  const [notice,setNotice]=useState('')
  useEffect(()=>{
    let active=true
    setFile(null)
    setFailed(false)
    art??=Promise.all([load(roles.src),load('/icon.svg')])
    art.then(images=>{
      if (!active||!ref.current) return
      const canvas=ref.current
      draw(canvas,card,images)
      if (actions) canvas.toBlob(blob=>{
        if (active && blob) setFile(new File([blob],'水豚明信片.png',{type:'image/png'}))
        else if(active) setNotice('无法导出图片，请使用系统截图')
      })
    }).catch(()=>{art=undefined;if(active)setFailed(true)})
    return ()=>{active=false}
  },[card,actions])
  const label='给 '+card.recipient+' 的明信片，'+card.pose+'的水豚。'+card.message+' —— '+card.sender
  return <>
    <div className="post-desk">
      {failed?<p>{label}</p>:<canvas ref={ref} width="1440" height="810" role="img" aria-label={label}/>}
    </div>
    {actions&&<div className="post-export">
      {failed?<small>图片暂时无法加载，文字仍可阅读</small>:<button disabled={!file} onClick={()=>file&&save(file,file.name)}>保存图片</button>}
      {file&&navigator.canShare?.({files:[file]})&&<button onClick={()=>navigator.share({files:[file]}).catch(error=>{
        if(error.name!=='AbortError')setNotice('分享未成功，请先保存图片')
      })}>分享图片</button>}
      <small role="status">{notice}</small>
    </div>}
  </>
}
