import Link from 'next/link'
import {useEffect,useState} from 'react'
import {Meta} from '../reader/ui'
import {greetings,initial,poses,type Card} from './api'
import {Compose,Poses,Shuffle} from './Compose'
import {Delivery} from './Delivery'
import {Postcard} from './Postcard'

// Only hand off in-memory text on client-side navigation between the two desks.
let handoff:Card|undefined
export default function Desk({lab=false}:{lab?:boolean}) {
  const [card,change]=useState(initial)
  const [editing,edit]=useState(false)
  const [ready,send]=useState(false)
  useEffect(()=>{
    const params=new URLSearchParams(location.search)
    const pose=params.get('pose')
    if(handoff) {change(handoff);handoff=undefined}
    else if (pose&&poses.includes(pose)) change({...initial,pose})
    if (!lab && params.get('compose')==='1') edit(true)
  },[lab])
  const title=ready?'明信片写好了':lab?'实验室':'水豚邮局'
  return <main className="postal">
    <Meta title={title} description="挑一只水豚，给朋友寄张明信片。"/>
    <div className="post-lead">
      {!lab&&!ready&&<Link href="/lab/" onClick={()=>{handoff=card}}>← 实验室</Link>}
      <h1>{title}<i/></h1>
      <div className="maker" aria-hidden="true"/>
    </div>
    {ready?<Delivery card={card} edit={()=>edit(true)} again={()=>{change(initial);send(false)}}/>:<>
      <section className="post-feature">
        <div className="post-heading">
          {lab?<><small>互动作品　/　01</small><h2><Link href="/post/" onClick={()=>{handoff=card}}>水豚邮局</Link></h2></>:<h2>挑一只水豚送信</h2>}
          <p>把今天想说的话，写成一张明信片。</p>
        </div>
        <Postcard card={card} change={change}/>
        <div>
          <Poses card={card} change={change}/>
          <div className="post-actions">
            <button className="post-solid" onClick={()=>edit(true)}>写明信片</button>
            {greetings.includes(card.message)&&<Shuffle card={card} change={change}/>}
          </div>
        </div>
      </section>
      {!lab&&<section className="post-notes">
        <h2>寄信之前</h2>
        <p>只想送张图，可以直接存到手机。想等朋友回信，生成拆信链接后记得把取信凭条留给自己。</p>
        <details><summary>信件会保存在哪里？</summary>
          <p>试写和存图都在浏览器里进行。生成链接或确认寄出后，邮局才会保存信件。链接不进入公开列表、搜索和 RSS。请勿写入敏感信息。</p>
          <p>从生成链接算起，90 天后原信和回信一起失效。凭条可以提前撤回两封信，已经存到设备上的图片无法收回。</p>
        </details>
      </section>}
    </>}
    {editing&&<Compose card={card} change={change} close={()=>{edit(false);send(false)}}
      done={()=>{edit(false);send(true)}}/>}
  </main>
}
