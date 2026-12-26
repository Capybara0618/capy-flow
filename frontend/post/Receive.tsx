import {useEffect,useRef,useState} from 'react'
import {Meta,Modal} from '../reader/ui'
import {Compose} from './Compose'
import {paperArt,Postcard} from './Postcard'
import {gone,initial,post,reason,until,type Card,type Letter} from './api'

export default function Receive({inbox=false}:{inbox?:boolean}) {
  const [token,setToken]=useState<string|null>(null)
  useEffect(()=>{
    const read=()=>setToken(location.hash.slice(1))
    read()
    window.addEventListener('hashchange',read)
    window.addEventListener('pageshow',read)
    const clear=()=>setToken(null)
    window.addEventListener('pagehide',clear)
    return ()=>{
      window.removeEventListener('hashchange',read)
      window.removeEventListener('pageshow',read)
      window.removeEventListener('pagehide',clear)
    }
  },[])
  return <main className="postal post-reader">
    <Meta title="水豚邮局" description="私人信件，请保管好链接。"/>
    <Read key={token} token={token} inbox={inbox}/>
  </main>
}

function Read({token,inbox}:{token:string|null;inbox:boolean}) {
  const [letter,show]=useState<Letter|null>(null)
  const [status,tell]=useState('')
  const [busy,wait]=useState(false)
  const [expired,hide]=useState(false)
  const [dialog,ask]=useState<'withdraw'|'report'|'reply'|null>(null)
  const [reply,change]=useState<Card>(initial)
  const [preview,view]=useState(false)
  const [reported,flag]=useState(false)
  const [sent,done]=useState(false)
  const [folded,fold]=useState(false)
  const [returning,store]=useState(false)
  const skip=useRef<(()=>void)|null>(null)
  const card=letter?.card
  const [turning,setTurning]=useState(false)
  function turnPaper(duration:number) {
    if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    setTurning(true)
    return new Promise<void>(resolve=>{
      const finish=()=>{clearTimeout(timer);skip.current=null;setTurning(false);resolve()}
      const timer=setTimeout(finish,duration)
      skip.current=finish
    })
  }
  useEffect(()=>()=>skip.current?.(),[])
  useEffect(()=>{
    if (!letter||expired) return
    const check=()=>{if(Date.parse(letter.expires)<=Date.now())hide(true)}
    check()
    const timer=setInterval(check,1000)
    let stale=false
    // A different device may have withdrawn a card while this tab was in the background.
    const refresh=async()=>{
      if(document.hidden||busy)return
      try {
        const data=await post<Letter>(inbox?'inbox':'open',{key:token})
        if(!stale&&data.replied!==letter.replied) show(data)
      } catch(error) {
        if(!stale&&gone(error))hide(true)
      }
    }
    const reset=()=>{show(null);ask(null);view(false);tell('')}
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('pagehide',reset)
    return ()=>{
      stale=true
      clearInterval(timer)
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('pagehide',reset)
    }
  },[letter,expired,token,busy,inbox])

  async function act(action:'read'|'withdraw'|'report'|'reply') {
    if (busy||token===null) return
    wait(true); tell(''); ask(null)
    try {
      const key=token
      if (action==='read') {
        // Decode only the public artwork while the private request and flap turn are in flight.
        void paperArt().catch(()=>{})
        const [data]=await Promise.all([post<Letter>(inbox?'inbox':'open',{key}),!letter&&turnPaper(280)])
        show(data)
        if(data.card&&!inbox&&!folded)change({recipient:data.card.sender,sender:data.card.recipient,message:'',pose:'喝椰汁'})
        fold(false)
      } else if(action==='reply') {
        await post('reply',{key,card:reply})
        view(false); done(true); tell('回信已放进对方的取信凭条。')
      } else if(action==='withdraw') {
        await post('withdraw',{key})
        show(null);hide(true)
      } else {
        await post('report',{key})
        flag(true); tell('举报已提交给站主。')
      }
    } catch(e) {
      if(gone(e)) hide(true)
      else tell(reason(e))
    } finally {skip.current?.();wait(false)}
  }
  async function closeLetter() {
    store(true)
    await turnPaper(160)
    show(null);fold(true);store(false);tell('')
    document.querySelector('.post-reader')?.scrollIntoView({block:'nearest'})
  }
  if(expired) return <section className="post-empty"><h1>这封信已失效或被撤回</h1><a href="/post/">自己写一张 →</a></section>
  if(!letter)return <section className={'post-empty'+(busy?' post-opening':folded?' post-refolded':'')}>
    <button className="post-envelope" onClick={()=>act('read')} aria-label={inbox?'查看凭条':'打开信封'} disabled={busy||token===null}>
      <span/><i/><em aria-hidden="true"/><b>水豚邮局</b>
      <span className="post-flap" aria-hidden="true"/>
      <strong className="post-seal" aria-hidden="true">豚</strong>
    </button>
    <h1>{inbox?'取信凭条':'有一封信给你'}<i/></h1>
    {busy?<button className="post-solid" disabled={!turning} onClick={()=>skip.current?.()}>{turning?'跳过动效':'正在拆信…'}</button>:
      <button className="post-solid" disabled={token===null} onClick={()=>act('read')}>{inbox?'查看回信':'拆开看看'}</button>}
    <p role="status">{status}</p>
  </section>
  return <>
    <div className="post-lead"><h1>{preview?'预览回信':inbox?'取信凭条':'水豚邮局'}<i/></h1></div>
    <div className={'post-send'+(returning?' post-folding':'')+(sent?' post-replied':'')}>
      {card?<div>
        <Postcard key={preview?'reply':'original'} card={preview?reply:card} actions={!preview}/>
        <p className="post-letter">{(preview?reply:card).message}</p>
      </div>:<div className="post-wait"><div className="maker"/><h2>还没有回信</h2></div>}
      <div className="post-panel" inert={returning}>
        {preview?<><h2>寄回这张卡片？</h2><p>对方可以用凭条领取。每封信只能回一次，回信不会延长保留时间。</p>
          <div className="post-actions">
            <button className="post-solid" disabled={busy} onClick={()=>act('reply')}>确认回信</button>
            <button disabled={busy} onClick={()=>ask('reply')}>返回修改</button>
            <button disabled={busy} onClick={()=>view(false)}>看原信</button>
          </div></>:<>
          <h2>{inbox?card?'收到回信啦':'信件仍然有效':letter.replied||sent?'已经回过信了':'想回一封吗？'}</h2>
          <p>{inbox?'凭条仅供自己使用，请妥善保管。':'请保管好链接。每封信只能回一次。'}</p>
          <div className="post-actions">
            {inbox?<><button className="post-solid" disabled={busy} onClick={()=>act('read')}>刷新回信</button>
              <button disabled={busy} onClick={()=>ask('withdraw')}>撤回链接</button></>:
              !letter.replied&&!sent?<button className="post-solid" disabled={busy} onClick={()=>ask('reply')}>回一封</button>:<a href="/post/">自己写一张 →</a>}
            {card&&!reported&&<button className="post-link" disabled={busy} onClick={()=>ask('report')}>举报</button>}
            <button className="post-link" disabled={busy} onClick={closeLetter}>收起信件</button>
          </div>
        </>}
        <small>有效至 {until(letter.expires)}</small>
        <p role="status">{busy?'正在处理…':status}</p>
      </div>
    </div>
    {dialog==='reply'&&<Compose card={reply} change={change} reply close={()=>ask(null)} done={()=>{ask(null);view(true)}}/>}
    {(dialog==='withdraw'||dialog==='report')&&<Modal name="post-confirm" label="请确认" close={()=>ask(null)}>
      <h2>{dialog==='withdraw'?'撤回这封信？':'举报这张明信片？'}</h2>
      <p>{dialog==='withdraw'?'原信、回信和凭条都会立即失效。已保存到设备的图片无法收回。':'站主将看到这张明信片的内容，以便处理举报。'}</p>
      <div className="post-actions">
        <button data-first onClick={()=>ask(null)}>取消</button>
        <button className="post-solid" onClick={()=>act(dialog)}>{dialog==='withdraw'?'确认撤回':'确认举报'}</button>
      </div>
    </Modal>}
  </>
}
