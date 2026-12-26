import type {GetServerSideProps} from 'next'
import {useEffect,useRef,useState} from 'react'
import {getPublic} from '../reader/server'
import {Meta} from '../reader/ui'
import Comments,{Avatar} from './Comments'
import Photos from './Photos'
import {chinaTime,failure,momentPath,social,type Moment,type Track} from './model'

type Props={entries:Moment[];tracks:Track[];focus:string;unavailable:boolean}

export const loadTimeline:GetServerSideProps<Props>=async({res,params})=>{
  const [entries,tracks]=await Promise.all([
    getPublic<Moment[]>('moments',res).catch(()=>null),
    getPublic<Track[]>('tracks',res).catch(()=>null)
  ])
  const focus=String(params?.id||'')
  if(!entries)res.statusCode=503
  else if(focus&&!entries.some(m=>m.id===focus))res.statusCode=404
  return {props:{entries:entries||[],tracks:tracks||[],focus,unavailable:!entries}}
}

function Entry({entry,chosen,track,liked,toggle}:{entry:Moment;chosen:boolean;track?:Track;liked:boolean;toggle:()=>void}) {
  const [more,expand]=useState(chosen)
  const [show,setShow]=useState(chosen)
  const [visited,visit]=useState(chosen)
  const [reaction,react]=useState<'add'|'remove'|''>('')
  const [menu,setMenu]=useState(false)
  const [notice,setNotice]=useState('')
  const [link,setLink]=useState('')
  const [likes,setLikes]=useState(entry.likes)
  const [comments,setComments]=useState(entry.comments)
  const [busy,setBusy]=useState(false)
  const text=Array.from(entry.body)
  const path=momentPath(entry.id)
  async function like(){
    if(busy)return
    setBusy(true);setNotice('');setMenu(false)
    try{
      const result=await social<{likes:number}>('/api/public/moments/'+entry.id+'/like',{liked:!liked})
      setLikes(result.likes);react(liked?'remove':'add');toggle()
    }catch(e){setNotice(failure(e))}
    finally{setBusy(false)}
  }
  function discuss(active:boolean){
    visit(true);setShow(active);setMenu(false)
  }
  async function share(){
    const url=new URL(path,location.origin).href
    setMenu(false);setLink('')
    try{await navigator.clipboard.writeText(url);setNotice('链接已复制。')}
    catch{setLink(url);setNotice('请手动复制链接。')}
  }
  return <article id={'moment-'+entry.id} tabIndex={-1} className={'cf-entry'+(chosen?' chosen':'')}>
    <Avatar name="黄金椰猪" author/>
    <div>
      <strong>黄金椰猪</strong>{chosen && <span className="cf-stamp">分享的碎片</span>}
      {text.length>0&&<p>{text.slice(0,180).join('')}{text.length>180&&(more?
        <span className="cf-continuation">{text.slice(180).join('')}</span>:'…')}</p>}
      {text.length>180 && <button className="cf-muted" aria-expanded={more} onClick={()=>expand(!more)}>{more?'收起':'展开全文'}</button>}
      <Photos ids={entry.media} descriptions={entry.descriptions}/>
      {track&&<a className="cf-track" href={'/listen/?track='+encodeURIComponent(track.id)}>
        <b aria-hidden="true">♫</b><span>{track.title} · {track.artist}</span></a>}
      <div className="cf-row cf-actions">
        <a href={path} aria-label={'分享位置 '+chinaTime(entry.publishedAt)}><time dateTime={entry.publishedAt}>{chinaTime(entry.publishedAt).slice(-5)}</time></a>
        <button className="cf-like" aria-label={liked?'取消赞':'点赞'} aria-pressed={liked}
          aria-description={likes+' 个赞'} aria-busy={busy} data-reaction={reaction} disabled={busy} onClick={like}>
          <span className="cf-heart" aria-hidden="true">
            <svg className="glyph" viewBox="0 0 24 24"><path d="M12 21 3.7 13C-2 7 5.6-.5 12 6 18.4-.5 26 7 20.3 13Z"/></svg>
            {reaction==='add'&&<i className="cf-burst">{Array.from({length:8},(_,i)=>
              <span key={i} style={{transform:'rotate('+i*45+'deg)'}}/>)}</i>}
          </span>
          <span key={likes}>{likes}</span>
        </button>
        <button className="cf-discuss" aria-label="评论" aria-expanded={show} aria-controls={'discussion-'+entry.id} onClick={()=>discuss(!show)}>
          <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H9l-5 4v-5a4 4 0 0 1-2-3V8a4 4 0 0 1 4-4Z"/></svg>{comments}
        </button>
        <button aria-label="更多碎片操作" aria-expanded={menu} onClick={()=>setMenu(!menu)}>•••</button>
      </div>
      {menu&&<div className="cf-row cf-actions-menu">
        <button onClick={like} disabled={busy}>{liked?'取消赞':'赞'}</button>
        <button onClick={()=>discuss(true)}>评论</button>
        <button onClick={share}>复制链接</button><a href={path}>分享位置</a>
      </div>}
      <p role="status">{notice}</p>
      {link&&<input aria-label="分享链接" readOnly value={link} onFocus={e=>e.target.select()}/>}
      <div id={'discussion-'+entry.id} className={'cf-drawer'+(show?' expanded':'')} inert={!show}>
        <div>{visited&&<Comments subject={entry.id} prompt="聊聊这条碎片吧。" count={setComments}/>}</div>
      </div>
    </div>
  </article>
}

function monthTitle(date:string){return date.slice(0,4)+' 年 '+Number(date.slice(5,7))+' 月'}
export default function Timeline({entries,tracks,focus,unavailable}:Props){
  const [liked,setLiked]=useState<string[]>([])
  const [month,setMonth]=useState('')
  const top=useRef<HTMLHeadingElement>(null)
  const days=new Map<string,Moment[]>()
  for(const m of entries){
    const day=chinaTime(m.publishedAt).slice(0,10)
    if(!days.has(day))days.set(day,[])
    days.get(day)!.push(m)
  }
  const dates=Array.from(days.keys())
  const months=Array.from(new Set(dates.map(d=>d.slice(0,7))))
  const songs=new Map(tracks.map(track=>[track.id,track]))
  const selected=entries.find(m=>m.id===focus)
  useEffect(()=>{
    social<string[]>('/api/public/moments/likes').then(setLiked).catch(()=>{})
    if(!selected)return
    setMonth(chinaTime(selected.publishedAt).slice(0,7))
    const target=document.getElementById('moment-'+selected.id)
    target?.focus({preventScroll:true});target?.scrollIntoView()
  },[selected])
  function jump(value:string){
    setMonth(value)
    const el=value?document.getElementById('cf-month-'+value):top.current
    el?.focus({preventScroll:true})
    el?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  return <main className="cf-flow">
    <Meta title="碎片" description="黄金椰猪的照片、日常和偶尔听到的歌。"/>
    <div className="cf-heading">
      <h1 tabIndex={-1} ref={top}>碎片<i/></h1>
      {!!months.length&&<select aria-label="选择月份" value={month||months[0]} onChange={e=>jump(e.target.value)}>
        {months.map(k=><option key={k} value={k}>{monthTitle(k)}</option>)}
      </select>}
      {!!months.length&&<button onClick={()=>jump('')}>回到最近 ↑</button>}
    </div>
    {unavailable?<p className="cf-empty">暂时连不上碎片。<button onClick={()=>location.reload()}>重新加载</button></p>
      :focus&&!selected?<p className="cf-empty">这条碎片已不再公开。<a href="/moments/">浏览其他碎片</a></p>
      :!entries.length?<div className="cf-empty"><div className="portrait" aria-hidden="true"/>
        <p>第一条碎片还在路上。</p><a href="/writing/">先去读读文章 ↗</a></div>:null}
    {!!entries.length&&<div className="cf-layout">
      <nav aria-label="按月浏览">{months.map(k=><button key={k} aria-pressed={k===(month||months[0])}
        onClick={()=>jump(k)}>{monthTitle(k)}</button>)}</nav>
      <div>{Array.from(days,([day,items],n)=>{
        const key=day.slice(0,7)
        const first=dates[n-1]?.slice(0,7)!==key
        return <section className="cf-day" key={day}>
          <h2 id={first?'cf-month-'+key:undefined} tabIndex={-1}>
            <time dateTime={day}>{monthTitle(day)} {Number(day.slice(8))} 日</time>
            <small>星期{'日一二三四五六'[new Date(day).getUTCDay()]}</small>
          </h2>
          {items.map(m=><Entry key={m.id} entry={m} chosen={m.id===focus} track={songs.get(m.songId||'')}
            liked={liked.includes(m.id)}
            toggle={()=>setLiked(l=>l.includes(m.id)?l.filter(id=>id!==m.id):l.concat(m.id))}/>)}
        </section>
      })}</div>
    </div>}
  </main>
}
