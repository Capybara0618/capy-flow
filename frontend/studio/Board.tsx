import {useCallback,useEffect,useState} from 'react'
import {categories} from '../reader/model'
import {api,dateTime,isDraft,mustLogin,message,status,titleOf,tabOf,type Entry,type Go,type Route} from './client'
import {Top,Mark,Empty,type MarkName} from './Controls'

type Props={go:Go;logout:()=>void;authNeeded:()=>void}
const sections=[
  ['home','board','工作台'],['drafts','tray','草稿箱'],['live','paper','已发布'],['bin','bin','回收站']
] as const
const actions:[MarkName,string,Route][]=[
  ['edit','写文章',{view:'edit'}],['upload','导入 Markdown',{view:'edit',intent:'import'}],
  ['tray','管理草稿',{view:'drafts'}],['paper','已发布文章',{view:'live'}]
]

export default function Board({go,logout,authNeeded}:Props) {
  const [items,setItems]=useState<Entry[]>()
  const [error,setError]=useState('')
  const reload=useCallback(()=>{
    api.all().then(rows=>{setItems(rows);setError('')}).catch(e=>{
      if(mustLogin(e)) authNeeded()
      setError(message(e))
    })
  },[authNeeded])
  useEffect(()=>{
    reload()
    const refresh=()=>{if(!document.hidden) reload()}
    const timer=setInterval(refresh,30000)
    window.addEventListener('focus',refresh)
    window.addEventListener('capy:reauth',reload)
    return ()=>{clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('capy:reauth',reload)}
  },[reload])
  const drafts=(items||[]).filter(isDraft)
  const latest=drafts[0]
  const live=(items||[]).filter(e=>e.liveNo)
  const plans=drafts.filter(e=>e.scheduledNo).sort((a,b)=>a.publishAt!.localeCompare(b.publishAt!))
  const date=new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai'})
  return <>
    <Top home={reload}><button type="button" className="phone-logout round" aria-label="退出登录" onClick={logout}><Mark name="exit"/></button></Top>
    <div className="studio-layout">
      <nav className="studio-side" aria-label="作者导航">
        {sections.map(([view,icon,label])=>
          <button key={view} onClick={()=>go({view})} aria-current={view==='home'?'page':undefined}>
            <Mark name={icon}/>{label}</button>)}
        <a href="/writing/" target="_blank" rel="noopener"><Mark name="arrow"/>访客视角</a>
        <button className="exit" onClick={logout}><Mark name="exit"/>退出登录</button>
      </nav>
      <main className="dashboard">
        <div className="section-heading"><h1 className="dot-heading">工作台</h1><time>{date}</time></div>
        <nav aria-label="内容管理" className="studio-more">
          <a href="/studio/community/">发碎片</a>
          <a href="/studio/community/#comments">评论管理</a>
          <a href="/studio/community/#media">媒体库</a>
          <a href="/studio/post/">邮局举报</a>
          <a href="/listen/?manage=1">管理歌单</a>
        </nav>
        {error && <div className="service-note" role="alert">{error} <button onClick={reload}>重试</button></div>}
        {!items?<Empty message={error?'暂时读不到草稿':'正在读取草稿…'}/>:<div className="board-grid">
          <div className="resume-card">
            <div>
              <small>{latest?'上次写到这里':'你好，黄金椰猪'}</small>
              <h2>{latest?titleOf(latest):'今天想写点什么？'}</h2>
              <p>{latest?<>{categories[latest.category]} · <span>{dateTime(latest.modifiedAt)} 已保存</span></>:'新文章会自动保存到草稿箱。'}</p>
              <button className="pill primary" onClick={()=>go({view:'edit',id:latest?.id})}>
                {latest?'继续写':'写第一篇'}</button>
            </div>
            <div className="maker" role="img" aria-label="用笔记本写作的水豚"/>
          </div>
          <div className="quick-actions">
            {actions.map(([icon,label,route])=>
              <button key={label} onClick={()=>go(route)}><Mark name={icon}/>{label}</button>
            )}
          </div>
          <section className="board-list">
            <div className="row-title"><h2>最近草稿</h2><button onClick={()=>go({view:'drafts'})}>全部草稿</button></div>
            {drafts.slice(0,5).map(item=><button className="board-row" key={item.id}
              onClick={()=>go({view:'drafts',id:item.id})}>
              <Mark name="edit"/><span><strong>{titleOf(item)}</strong><small>{categories[item.category]} · {status(item)}</small></span>
              <time>{dateTime(item.modifiedAt)}</time>
            </button>)}
            {!drafts.length && <p className="quiet-msg">还没有草稿。写下第一行，就可以从这里继续。</p>}
          </section>
          <section className="board-numbers">
            <div className="row-title"><h2>文章概况</h2><a href="/writing/" target="_blank" rel="noopener">查看写作页 ↗</a></div>
            <div className="count-row">
              <button onClick={()=>go({view:'drafts'})}>草稿<strong>{drafts.length}</strong></button>
              <button onClick={()=>go({view:'live'})}>已发布<strong>{live.length}</strong></button>
              <button onClick={()=>go({view:'drafts',id:plans[0]?.id})}>待定时发布<strong>{plans.length}</strong></button>
            </div>
            {plans.length>0 && <div className="next-plan"><h3>下一篇定时发布</h3>
              <button onClick={()=>go({view:tabOf(plans[0]),id:plans[0].id})}>
                {plans[0].scheduledTitle}<small>{dateTime(plans[0].publishAt!)} · 北京时间</small></button></div>}
            {!plans.length && <p className="quiet-msg">当前没有定时安排。</p>}
          </section>
        </div>}
      </main>
    </div>
  </>
}
