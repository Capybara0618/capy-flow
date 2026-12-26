import {useEffect,useRef,useState,type PointerEvent} from 'react'
import roles from '../assets/reading/roles-day.webp'
import {greetings,poses,save,type Card} from './api'

const cuts=[0,447,899,1289,1747,2172]
const load=(src:string)=>{
  const image=new Image()
  image.decoding='async'
  image.src=src
  return image.decode().then(()=>image)
}
let art:Promise<HTMLImageElement[]>|undefined
export function paperArt(){
  return art??=Promise.all([load(roles.src),load('/icon.svg')]).catch(error=>{
    art=undefined
    throw error
  })
}
function draw(canvas:HTMLCanvasElement,card:Card,[sheet,stamp]:HTMLImageElement[]) {
  const g=canvas.getContext('2d')!
  g.setTransform(canvas.width/1440,0,0,canvas.height/810,0,0)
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

function Postmark(){
  return <svg className="post-mark" viewBox="0 0 171 92" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="2.2">
      <circle cx="123" cy="46" r="42"/><circle cx="123" cy="46" r="37" strokeDasharray="2 2"/>
      <path d="M90 34h66M90 56h66M109 24h28M113 66h20"/>
      {[31,40,49,58].map(y=><path key={y} d={'M1 '+y+'q10-6 20 0t20 0 20 0 17 0'}/>)}
    </g>
    <text x="123" y="50" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">水豚邮局</text>
  </svg>
}

export function Postcard({card,actions=false,change,stamped=false}:{
  card:Card;actions?:boolean;change?:(value:Card)=>void;stamped?:boolean
}) {
  const ref=useRef<HTMLCanvasElement>(null)
  const desk=useRef<HTMLDivElement>(null)
  const [near,setNear]=useState(actions)
  const [painted,setPainted]=useState(false)
  const moveFrame=useRef(0)
  const last=useRef<Card|null>(null)
  const drag=useRef<{id:number;x:number;y:number}|null>(null)
  const [file,setFile]=useState<File|null>(null)
  const [failed,setFailed]=useState(false)
  const [notice,setNotice]=useState('')
  useEffect(()=>{
    // Don't decode the large character sheet or allocate a canvas below the fold.
    const el=desk.current
    if(!el||near)return
    if(!('IntersectionObserver' in window)){setNear(true);return}
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting)setNear(true)
    },{rootMargin:'240px 0px'})
    observer.observe(el)
    return ()=>observer.disconnect()
  },[near])
  useEffect(()=>()=>cancelAnimationFrame(moveFrame.current),[])
  useEffect(()=>{
    if(!near)return
    let active=true
    let frame=0
    setFile(null)
    setFailed(false)
    paperArt().then(images=>{
      if(!active)return
      frame=requestAnimationFrame(()=>paint(images))
    }).catch(()=>{if(active)setFailed(true)})
    function paint(images:HTMLImageElement[]){
      if (!active||!ref.current) return
      const canvas=ref.current
      try {draw(canvas,card,images)}
      catch {setFailed(true);return}
      setPainted(true)
      const previous=last.current
      last.current=card
      if(previous&&!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const offset=poses.indexOf(card.pose)-poses.indexOf(previous.pose)
        if(offset) {
          const direction=Math.abs(offset)===poses.length-1?-Math.sign(offset):Math.sign(offset)
          const paper=canvas.parentElement!
          paper.getAnimations().forEach(a=>a.cancel())
          paper.animate([
            {transform:'translate('+direction*29+'%,-8%) rotate('+direction*11+'deg) scale(.91)',opacity:.32},
            {transform:'translate('+direction*-2+'%,1.5%) rotate('+(-3-direction*1.5)+'deg)',offset:.75,opacity:1},
            {transform:'rotate(-3deg)'}
          ],{duration:310,easing:'cubic-bezier(.17,.7,.24,1)'})
        } else if(card.message!==previous.message&&greetings.includes(card.message)) {
          canvas.animate([{clipPath:'inset(0 53% 0 0)'},{clipPath:'inset(0 0 0 0)'}],
            {duration:270,easing:'cubic-bezier(.16,.78,.28,1)'})
        }
      }
      if (actions) canvas.toBlob(blob=>{
        if (active && blob) setFile(new File([blob],'水豚明信片.png',{type:'image/png'}))
        else if(active) setNotice('无法导出图片，请使用系统截图')
      })
    }
    return ()=>{active=false;cancelAnimationFrame(frame)}
  },[card,actions,near])
  function cycle(step:number) {
    change?.({...card,pose:poses[(poses.indexOf(card.pose)+step+poses.length)%poses.length]})
  }
  function hover(e:PointerEvent<HTMLDivElement>) {
    if(!change)return
    const el=e.currentTarget
    cancelAnimationFrame(moveFrame.current)
    moveFrame.current=requestAnimationFrame(()=>{
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
      const r=el.getBoundingClientRect()
      if(drag.current?.id===e.pointerId){
        const dx=Math.max(-.32,Math.min(.32,(e.clientX-drag.current.x)/r.width))
        el.style.setProperty('--pull',dx*78+'%')
        el.style.setProperty('--tilt',dx*17+'deg')
      } else if(e.pointerType==='mouse'){
        el.style.setProperty('--yaw',((e.clientX-r.left)/r.width-.5)*15+'deg')
        el.style.setProperty('--pitch',(.5-(e.clientY-r.top)/r.height)*13+'deg')
      }
    })
  }
  function reset(el:HTMLDivElement) {
    cancelAnimationFrame(moveFrame.current)
    drag.current=null
    for(const name of ['--pull','--tilt','--yaw','--pitch'])el.style.removeProperty(name)
  }
  const label='给 '+card.recipient+' 的明信片，'+card.pose+'的水豚。'+card.message+' —— '+card.sender
  return <>
    <div className={'post-desk'+(change?' post-play':'')} ref={desk}
      onPointerDown={e=>{
        if(!change||!e.isPrimary||e.button!==0)return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current={id:e.pointerId,x:e.clientX,y:e.clientY}
      }}
      onPointerMove={hover} onPointerCancel={e=>reset(e.currentTarget)}
      onPointerLeave={e=>{if(!drag.current)reset(e.currentTarget)}}
      onPointerUp={e=>{
        const start=drag.current
        if(!start||e.pointerId!==start.id)return
        reset(e.currentTarget)
        const dx=e.clientX-start.x,dy=e.clientY-start.y
        if(Math.abs(dx)>Math.max(32,Math.abs(dy)*1.2))cycle(dx<0?1:-1)
        else if(Math.hypot(dx,dy)<9)cycle(1)
      }}>
      {failed?<p>{label}</p>:<div className="post-paper" aria-busy={!painted}>
        {!painted&&<div className="post-print" aria-hidden="true"><span>水 豚 邮 局</span></div>}
        {near&&<canvas ref={ref} width={actions?1440:960} height={actions?810:540} role="img" aria-label={label}/>}
        {stamped&&<Postmark/>}
      </div>}
      {change&&<button type="button" className="post-cycle" aria-label="切换明信片造型"
        onClick={e=>{if(e.detail===0)cycle(1)}} onKeyDown={e=>{
          if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();cycle(e.key==='ArrowLeft'?-1:1)}
        }}/>}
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
