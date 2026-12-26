import {useState} from 'react'
import {Close,Modal} from '../reader/ui'
import {greetings,poses,type Card} from './api'
import {Postcard} from './Postcard'

export function Poses({card,change}:{card:Card;change:(card:Card)=>void}) {
  return <div className="post-poses" role="group" aria-label="水豚造型">
    {poses.map(p=><button type="button" key={p} aria-pressed={card.pose===p} onClick={()=>change({...card,pose:p})}>{p}</button>)}
  </div>
}

export function Compose({card:initial,change:sync,close:dismiss,done,reply=false}:{
  card:Card;change:(card:Card)=>void;close:()=>void;done:()=>void;reply?:boolean
}) {
  // Keep each keystroke in the editor. The card under the dialog can stay still.
  const [card,change]=useState(initial)
  const close=()=>{sync(card);dismiss()}
  const [error,setError]=useState('')
  const count=Array.from(card.message).length
  const field=(name:'recipient'|'sender'|'message',value:string)=>{
    setError('')
    change({...card,[name]:value})
  }
  return <Modal name="post-compose" label={reply?'写回信':'写明信片'} close={close}>
    <div className="post-row"><h2>{reply?'写回信':'写明信片'}</h2><Close onClick={close}/></div>
    <Postcard card={card} change={change}/>
    <Poses card={card} change={change}/>
    <form onSubmit={event=>{
      event.preventDefault()
      if (!card.message.trim()||!card.sender.trim()||!card.recipient.trim()) return setError('请填好昵称、祝福和署名')
      if (Array.from(card.sender.trim()).length>6||Array.from(card.recipient.trim()).length>6) return setError('昵称和署名各限 6 字')
      if(count>36||card.message.split('\n').length>3) return setError('祝福最多 36 字、3 行')
      sync({...card,recipient:card.recipient.trim(),sender:card.sender.trim(),message:card.message.trim()})
      done()
    }}>
      <div className="post-names">
        <label>收件人昵称<input data-first required value={card.recipient} maxLength={12} placeholder="最多 6 字"
          onFocus={e=>e.target.select()} onChange={e=>field('recipient',e.target.value)}/></label>
        <label>你的署名<input required value={card.sender} maxLength={12} placeholder="最多 6 字"
          onFocus={e=>e.target.select()} onChange={e=>field('sender',e.target.value)}/></label>
      </div>
      <label>祝福语 <small>{count} / 36</small>
        <textarea aria-label="祝福语" rows={3} required value={card.message} maxLength={72} onChange={e=>field('message',e.target.value)}/>
        <span aria-hidden="true" className="post-ink"><span style={{transform:'scaleX('+Math.min(1,count/36)+')'}}/></span>
      </label>
      {error&&<p role="alert">{error}</p>}
      <div className="post-row">
        {greetings.includes(card.message)&&!reply?<Shuffle card={card} change={change}/>:<small>最多写三行</small>}
        <button className="post-solid">{reply?'预览回信':'写好了'}</button>
      </div>
    </form>
  </Modal>
}

export function Shuffle({card,change}:{card:Card;change:(card:Card)=>void}) {
  return <button type="button" className="post-link" onClick={()=>change({...card,
    message:greetings[(greetings.indexOf(card.message)+1)%greetings.length]})}>换句祝福</button>
}
