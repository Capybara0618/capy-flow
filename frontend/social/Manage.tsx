import {useEffect,useState} from 'react'
import {storyPath} from '../reader/model'
import {chinaTime,failure,momentPath,social,type Comment,type Media} from './model'
import {Avatar} from './Comments'
import Photos from './Photos'

const states={pending:'待审核',public:'公开',hidden:'已隐藏'}
export function Moderation(){
  const [items,setItems]=useState<Comment[]>([])
  const [state,filter]=useState<Comment['state']>('pending')
  const [notice,setNotice]=useState('')
  const [reply,setReply]=useState('')
  const [body,setBody]=useState('')
  const [busy,setBusy]=useState(false)
  function load(){
    social<Comment[]>('/api/owner/comments').then(setItems).catch(e=>setNotice(failure(e)))
  }
  useEffect(load,[])
  async function act(c:Comment,action:'hidden'|'public'|'reply'){
    if(action!=='reply'&&!confirm(action==='hidden'?'隐藏后，这条评论及下方的回复都不再公开。':
      '确认公开此评论？原内容和上级评论公开时，已通过的回复也会一起显示。'))return
    setBusy(true);setNotice('')
    try{
      if(action==='reply'){
        await social('/api/public/comments/'+c.subject,{body,parentId:c.id})
        setBody('');setReply('')
      }else await social('/api/owner/comments/'+c.id,{state:action})
      load();setNotice(action==='reply'?'作者回复已发表。':'审核状态已更新。')
    }catch(e){setNotice(failure(e))}
    finally{setBusy(false)}
  }
  const filtered=items.filter(c=>c.state===state)
  return <>
    <div className="cf-row"><h2>评论管理</h2><button onClick={load}>刷新</button></div>
    <div className="cf-tabs">{(Object.keys(states) as Comment['state'][]).map(s=>
      <button key={s} aria-pressed={state===s} onClick={()=>filter(s)}>
        {states[s]} {items.filter(c=>c.state===s).length}
      </button>)}</div>
    <p role="status">{notice}</p>
    {!filtered.length&&<p>暂时没有{states[state]}的评论。</p>}
    {filtered.map(c=>{
      const article=c.subject.startsWith('p-')
      const parent=c.parentId&&items.find(x=>x.id===c.parentId)
      return <article key={c.id} className="cf-note">
        <Avatar name={c.nickname} author={c.author}/>
        <div>
          <strong>{c.nickname}</strong>{c.author&&<b className="cf-stamp">作者</b>}
          <p><small>{chinaTime(c.createdAt)} · <a href={article?storyPath(c.subject):momentPath(c.subject)}>
            查看原{article?'文章':'碎片'} ↗</a></small></p>
          {parent&&<small>回复 {parent.nickname}　{parent.body.slice(0,45)}</small>}
          <p>{c.body}</p>
          {!c.visible&&c.state==='public'&&<small>原内容或上级评论未公开，此条暂不可见。</small>}
          <div className="cf-row cf-tools">
            {c.visible&&<button onClick={()=>{setReply(c.id);setBody('')}} disabled={busy}>回复</button>}
            {c.state!=='public'&&<button onClick={()=>act(c,'public')} disabled={busy}>{c.state==='pending'?'审核通过':'恢复'}</button>}
            {c.state!=='hidden'&&<button onClick={()=>act(c,'hidden')} disabled={busy}>隐藏</button>}
          </div>
          {c.id===reply&&<div><textarea autoFocus aria-label="作者回复" maxLength={500} rows={3} value={body}
            onChange={e=>setBody(e.target.value)}/>
            <div className="cf-row">
              <button onClick={()=>setReply('')}>取消</button>
              <button className="pill primary" disabled={busy||!body.trim()} onClick={()=>act(c,'reply')}>发表回复</button>
            </div>
          </div>}
        </div>
      </article>
    })}
  </>
}

export function Library(){
  const [items,setItems]=useState<Media[]>([])
  const [filter,select]=useState('全部')
  const [needle,search]=useState('')
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  function load(){social<Media[]>('/api/owner/media').then(setItems).catch(e=>setNotice(failure(e)))}
  useEffect(load,[])
  async function move(m:Media){
    if(!m.recycled&&!confirm('将这张未引用的照片移入回收区？之后可以恢复。'))return
    setBusy(true)
    try{
      await social('/api/owner/media/'+m.id,{recycled:!m.recycled})
      setNotice(m.recycled?'照片已恢复。':'照片已移至回收区。')
      load()
    }catch(e){setNotice(failure(e))}
    finally{setBusy(false)}
  }
  const rows=items.filter(m=>(filter==='回收区'?m.recycled:!m.recycled&&(filter==='全部'||!m.refs.length))&&
    [m.id,m.mime,...m.refs].join(' ').toLowerCase().includes(needle.toLowerCase().trim()))
  return <>
    <h2>媒体库</h2>
    <p className="cf-muted">草稿、公开内容和文章历史都计入引用。原照片保留在回收区，可以恢复。</p>
    <div className="cf-tabs">{['全部','未引用','回收区'].map(k=>
      <button key={k} aria-pressed={filter===k} onClick={()=>select(k)}>{k}</button>)}</div>
    <input type="search" placeholder="搜索编号、格式或引用位置" aria-label="搜索媒体库" value={needle}
      onChange={e=>search(e.target.value)}/>
    <p role="status">{notice}</p>
    <small>{rows.length} 张照片</small>
    {rows.map(m=><article key={m.id} className="cf-media">
      <Photos ids={[m.id]}/>
      <div><strong>{m.id.slice(0,8)} · {m.mime.split('/')[1].toUpperCase()}</strong>
        <p><small>{chinaTime(m.createdAt)} · {Math.ceil(m.size/1024)} KB</small></p>
        {m.refs.length?<details><summary>查看 {m.refs.length} 处引用</summary>
          <ul>{m.refs.map((ref,i)=><li key={i}>{ref}</li>)}</ul>
        </details>:<button disabled={busy} onClick={()=>move(m)}>{m.recycled?'恢复照片':'移入回收区'}</button>}
      </div>
    </article>)}
  </>
}
