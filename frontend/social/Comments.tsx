import {memo,useCallback,useEffect,useRef,useState,type FormEvent} from 'react'
import {chinaTime,failure,social,type Comment} from './model'

type Props={subject:string;prompt?:string;count?:(n:number)=>void}

export function Avatar({name,author}:{name:string;author:boolean}) {
  const variant=author?'owner':'pet'+(Array.from(name).reduce((n,k)=>n+k.charCodeAt(0),0)%5)
  return <span className={'cf-face '+variant} aria-hidden="true"/>
}

function threads(items:Comment[]) {
  const groups=new Map<string,Comment[]>()
  for (const c of items) {
    const key=c.parentId||''
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(c)
  }
  // Newest roots first. Keep all replies at one level even when the conversation is long.
  const result:{entry:Comment;to?:string}[]=[]
  const stack=(groups.get('')||[]).slice().reverse().map(entry=>({entry,to:undefined as string|undefined}))
  while(stack.length) {
    const current=stack.pop()!
    result.push(current)
    for (const child of groups.get(current.entry.id)||[]) stack.push({entry:child,to:current.entry.nickname})
  }
  return result
}

const Notes=memo(function Notes({comments,highlight,answer}:{
  comments:Comment[];highlight:string;answer:(comment:Comment)=>void
}){
  return threads(comments).map(({entry:c,to})=>
    <div className={'cf-note'+(to?' reply':'')+(highlight===c.id?' cf-new':'')} key={c.id}>
      <Avatar name={c.nickname} author={c.author}/>
      <div>
        <strong>{c.nickname}</strong>{c.author&&<b className="cf-stamp">作者</b>}
        <p>{to&&<span className="cf-muted">回复 {to}　</span>}{c.body}</p>
        <div className="cf-row"><time dateTime={c.createdAt}>{chinaTime(c.createdAt)}</time>
          <button aria-label={'回复 '+c.nickname} onClick={()=>answer(c)}>回复</button>
        </div>
      </div>
    </div>)
})

export default function Comments({subject,prompt='读到这里，你有什么想说的？',count}:Props) {
  const [comments,setComments]=useState<Comment[]>()
  const [retry,refresh]=useState(0)
  const [unavailable,setUnavailable]=useState(false)
  const [author,setAuthor]=useState(false)
  const [name,setName]=useState('')
  const [body,setBody]=useState('')
  const [reply,setReply]=useState<Comment>()
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const [result,mark]=useState<'pending'|'public'|'error'>()
  const [highlight,light]=useState('')
  const sent=useRef<{known:Set<string>;body:string;nickname:string;parent?:string}|null>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  const answer=useCallback((comment:Comment)=>{
    setReply(comment);setNotice('');input.current?.focus()
  },[])
  const url='/api/public/comments/'+encodeURIComponent(subject)
  useEffect(()=>{
    let alive=true
    social<{authenticated:boolean}>('/api/session').then(s=>{if(alive)setAuthor(s.authenticated)}).catch(()=>{})
    return ()=>{alive=false}
  },[url])
  useEffect(()=>{
    let alive=true
    setUnavailable(false)
    social<Comment[]>(url).then(items=>{
      if(alive){
        setComments(items);count?.(items.length)
        const before=sent.current
        if(before){
          const added=items.find(c=>!before.known.has(c.id)&&before.body===c.body&&
            before.nickname===c.nickname&&before.parent===(c.parentId||undefined))
          if(added)light(added.id)
          sent.current=null
        }
      }
    }).catch(()=>{if(alive)setUnavailable(true)})
    return ()=>{alive=false}
  },[url,retry,count])
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(busy)return
    const website=new FormData(event.currentTarget).get('website')
    setBusy(true);setNotice('');mark(undefined);light('')
    try {
      const saved=await social<{state:string}>(url,{nickname:name,body,parentId:reply?.id,website})
      setBody('');setReply(undefined)
      mark(saved.state==='pending'?'pending':'public')
      if(saved.state==='public')sent.current={known:new Set(comments?.map(c=>c.id)),
        body:body.trim(),nickname:author?'黄金椰猪':name.trim(),parent:reply?.id}
      setNotice(saved.state==='pending'?'已收到，等待作者审核。':'评论已发表。')
      if(saved.state==='public')refresh(n=>n+1)
    } catch(e){mark('error');setNotice(failure(e))}
    finally{setBusy(false)}
  }
  return <section className="cf-comments" aria-label="评论">
    <h2>评论 {comments && <small>{comments.length}</small>}</h2>
    {comments?.length===0 && <p className="cf-muted">{prompt}</p>}
    <form onSubmit={submit} data-result={result} aria-busy={busy}>
      {reply && <div className="cf-row cf-answer" key={reply.id}><span>回复 {reply.nickname}</span>
        <button type="button" onClick={()=>setReply(undefined)}>取消回复</button></div>}
      <div className="cf-box">
        {author?<strong>黄金椰猪 · 作者</strong>:<input aria-label="昵称" placeholder="昵称" maxLength={24} required
          value={name} disabled={busy} onChange={e=>setName(e.target.value)}/>}
        <input hidden tabIndex={-1} autoComplete="off" name="website"/>
        <textarea aria-label="评论内容" placeholder="写下你的想法…" maxLength={500} rows={3} required ref={input}
          value={body} disabled={busy} onChange={e=>setBody(e.target.value)}/>
        <div className="cf-row"><small className="cf-count">{body.length} / 500
          <span aria-hidden="true"><i style={{transform:'scaleX('+body.length/500+')'}}/></span>
        </small>
          <button className="cf-cta" disabled={busy}>{busy?'提交中…':reply?'发表回复':'发表评论'}</button>
        </div>
      </div>
      <small>昵称和内容会公开，请勿填写联系方式等隐私信息。</small>
      <p className="cf-confirm" role="status">{notice}</p>
    </form>
    {unavailable?<p>暂时无法加载评论。<button onClick={()=>refresh(n=>n+1)}>重新加载</button></p>
      :!comments?<div className="cf-wait-note" role="status"><span className="sr">正在加载评论…</span></div>
      :<Notes comments={comments} highlight={highlight} answer={answer}/>}
  </section>
}
