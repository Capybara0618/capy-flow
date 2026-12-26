import {useCallback,useEffect,useMemo,useState} from 'react'
import {categories,storyPath} from '../reader/model'
import {firstImage} from '../reader/markdown'
import {Icon} from '../reader/ui'
import {Mark,Top,Sheet,Empty} from './Controls'
import Preview from './Preview'
import PublishDialog,{type Pending} from './PublishDialog'
import {api,dateTime,isDraft,message,mustLogin,RequestError,status,tabOf,titleOf,
  type Command,type Detail,type Entry,type Go,type Route,type Version} from './client'

type Props={route:Route;go:Go;logout:()=>void;authNeeded:()=>void}
const tabs=[['drafts','草稿箱'],['live','已发布'],['bin','回收站']] as const
const sources={write:'编辑保存',import:'导入 Markdown',restore:'从历史恢复',conflict:'另一份修改'}

export default function Manager({route,go,logout,authNeeded}:Props) {
  const [rows,setRows]=useState<Entry[]>()
  const [detail,setDetail]=useState<Detail>()
  const [query,setQuery]=useState('')
  const [preview,setPreview]=useState<number>()
  const [pending,setPending]=useState<Pending>()
  const [more,setMore]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [retry,setRetry]=useState(0)
  const tab=route.view==='live'?'live':route.view==='bin'?'bin':'drafts'
  const lists=useMemo(()=>({
    drafts:rows?.filter(isDraft)||[],
    live:rows?.filter(a=>a.liveNo)||[],
    bin:rows?.filter(a=>a.trashedAt)||[]
  }),[rows])
  const items=lists[tab].filter(a=>[a.title,a.publicTitle,categories[a.category]].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const selected=route.id||items[0]?.id
  const item=rows?.find(e=>e.id===selected)
  const current=detail?.entry.id===selected?detail:undefined
  const a=current?.entry
  const cover=useMemo(()=>current?firstImage(current.draft.body):null,[current])
  const refresh=useCallback(()=>setRetry(n=>n+1),[])
  const fail=useCallback((e:unknown)=>{
    setError(message(e))
    if(mustLogin(e)) authNeeded()
  },[authNeeded])

  useEffect(()=>{
    let active=true
    api.all().then(next=>{if (active) {setRows(next);setError('')}}).catch(e=>{if(active)fail(e)})
    return ()=>{active=false}
  },[retry,fail])
  useEffect(()=>{
    let active=true
    if (selected) api.detail(selected).then(d=>{
      if (!active) return
      setDetail(d)
    }).catch(e=>{if(active)fail(e)})
    return ()=>{active=false}
  },[selected,item?.stamp,retry,fail])
  useEffect(()=>{
    const onFocus=()=>{if(!pending&&!preview&&!busy&&!document.hidden) refresh()}
    window.addEventListener('focus',onFocus)
    window.addEventListener('capy:reauth',refresh)
    const timer=setInterval(onFocus,rows?.some(e=>e.publishAt)?6000:35000)
    return ()=>{
      clearInterval(timer)
      window.removeEventListener('focus',onFocus)
      window.removeEventListener('capy:reauth',refresh)
    }
  },[pending,preview,rows,busy,refresh])
  useEffect(()=>{
    setMore(false)
    setPreview(undefined)
    setPending(undefined)
    setError('')
  },[route.id,route.view])
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>setNotice(''),5000)
    return ()=>clearTimeout(timer)
  },[notice])
  useEffect(()=>{
    if (!pending && !preview && item && route.id && !lists[tab].some(e=>e.id===route.id))
      go({view:tabOf(item),id:route.id},true)
  },[pending,preview,item,route,lists,tab,go])
  useEffect(()=>{
    if (route.intent && a && route.id===a.id) {
      if(route.intent==='preview') setPreview(a.draftNo)
      if(route.intent==='publish' && !a.scheduledNo) setPending({op:'publish'})
      go({view:tab,id:a.id},true)
    }
  },[route,tab,a,go])

  function ask(next:Pending) {
    setMore(false)
    setPreview(undefined)
    setError('')
    setNotice('')
    setPending(next)
  }
  function restore(v:Version) {ask({op:'restore',number:v.number,title:v.title})}
  async function command(cmd:Command) {
    if (!a || busy) return
    setBusy(true)
    setError('')
    try {
      const result=await api.command(a,cmd)
      const next=result.entry
      setDetail(result)
      setPending(undefined)
      setQuery('')
      setRows(await api.all())
      go({view:tabOf(next),id:next.id},true)
      setNotice(({publish:'已发布到本机写作页',schedule:'已锁定第 '+next.scheduledNo+' 版',
        cancel:'已取消定时安排',reschedule:'已更改发布时间',withdraw:'已撤回，文章保存在草稿箱',
        restore:'已恢复为第 '+next.draftNo+' 版',undelete:'已恢复到草稿箱',trash:'已移入回收站',
        pin:next.pinned?'已置顶到首页':'已取消置顶'})[cmd.action])
    } catch(e) {
      if (e instanceof RequestError && e.status===409) {
        setPending(undefined)
        setNotice('文章已有变化，已重新读取。请核对版本后再操作。')
        refresh()
      } else fail(e)
    } finally {setBusy(false)}
  }
  const isTrash=!!a?.trashedAt
  const canPublish=a && !isTrash && !a.scheduledNo && a.liveNo!==a.draftNo
  const selectedVersion=current?.history.find(v=>v.number===preview)
  return <>
    <Top home={()=>go({view:'home'})}>
      <button className="back-home" onClick={()=>go({view:'home'})}><Icon name="back"/>工作台</button>
      <button type="button" className="round signout-button" aria-label="退出登录" onClick={logout}><Mark name="exit"/></button>
    </Top>
    <main className={'manager'+(route.id?' has-selection':'')}>
      <div className="section-heading">
        <h1 className="dot-heading">文章管理</h1>
        <button className="pill primary" onClick={()=>go({view:'edit'})}><Mark name="plus"/>写文章</button>
      </div>
      {error&&!pending && <div className="service-note" role="alert">{error} <button onClick={refresh}>重试</button></div>}
      <div className="manage-grid">
        <div className="entry-list">
          <nav aria-label="文章分组">{tabs.map(([k,label])=>
            <button aria-current={tab===k?'page':undefined} key={k} onClick={()=>{
              setQuery('');setNotice('');go({view:k})
            }}>{label} <small>{rows?lists[k].length:''}</small></button>
          )}</nav>
          {(lists[tab].length>4||query) && <label className="entry-search"><Icon name="search"/>
            <input type="search" aria-label="搜索文章" placeholder="标题或分类" value={query}
              onChange={e=>{setQuery(e.target.value);if(route.id) go({view:tab},true)}}/></label>}
          {items.map(e=>
            <button className="article-card" key={e.id} onClick={()=>{setNotice('');go({view:tab,id:e.id})}}
              aria-current={e.id===selected?'true':undefined}>
              <span>{categories[e.category]}<time>{dateTime(e.trashedAt||e.modifiedAt)}</time></span>
              <strong>{tab==='live'?e.publicTitle:titleOf(e)}</strong>
              <small className={'condition '+(e.scheduledNo?'future':e.liveNo?'live':'')}>{status(e)}</small>
            </button>
          )}
          {!items.length && rows && <p className="quiet-msg">{query?'没有找到相符的文章。':tab==='drafts'?'还没有草稿。':
            tab==='live'?'还没有发布文章。':'回收站是空的。'}</p>}
        </div>
        <div className="entry-detail">
          <button className="entry-back" onClick={()=>go({view:tab})}><Icon name="back"/>返回{tabs.find(t=>t[0]===tab)?.[1]}</button>
          {notice && <p role="status" className="notice">{notice}</p>}
          {!current||!a?<Empty message={selected&&!error?'正在读取…':error?'未能读取文章':'在这里查看文章和历史版本'}>
            {!selected && tab==='drafts' && <button className="pill primary" onClick={()=>go({view:'edit'})}>新建草稿</button>}
          </Empty>:<>
            {cover && <img src={cover} className="cover" alt="文章首图"/>}
            <div className="entry-meta"><span>{categories[a.category]}　/　第 {a.draftNo} 版</span>
              <span className="condition live">{isTrash?'已移入回收站':'已保存 · 本机'}</span></div>
            <h2>{titleOf(a)}</h2>
            {a.publishAt && <p className="schedule-note"><Mark name="clock"/>
              <span>第 {a.scheduledNo} 版将于 {dateTime(a.publishAt)}（北京时间）发布。
                {a.scheduledNo!==a.draftNo && '第 '+a.draftNo+' 版留在草稿箱。'}</span></p>}
            {a.liveNo?<p className="public-state">访客正在阅读
              <a href={storyPath(a.slug)} target="_blank" rel="noopener">第 {a.liveNo} 版《{a.publicTitle}》↗</a></p>
              :<p className="public-state">仅作者可见。</p>}
            <div className="actions">
              {!isTrash && <button className="pill" onClick={()=>go({view:'edit',id:a.id})}>{a.liveNo===a.draftNo?'编辑文章':'继续写'}</button>}
              <button className="pill" onClick={()=>setPreview(a.draftNo)}>预览</button>
              {canPublish && <button className="pill primary" onClick={()=>ask({op:'publish'})}>{a.liveNo?'更新设置':'发布设置'}</button>}
              {a.scheduledNo && <button className="pill primary" onClick={()=>ask({op:'reschedule'})}>更改时间</button>}
              {isTrash?<button className="pill primary" onClick={()=>ask({op:'undelete'})}>恢复到草稿箱</button>:
                <button className="round" aria-label="更多文章操作" onClick={()=>setMore(true)}><Mark name="more"/></button>}
            </div>
            <div className="row-title"><h2>历史版本</h2><button onClick={refresh}>刷新</button></div>
            <ol className="timeline">{current.history.map(v=>
              <li key={v.number}>
                <div><strong>第 {v.number} 版</strong>
                  {v.number===a.draftNo && <em>当前</em>}{v.number===a.liveNo && <em>公开</em>}
                  {v.number===a.scheduledNo && <em>定时</em>}
                  <small>{dateTime(v.createdAt)}　·　{sources[v.source]}</small>
                  {v.title!==a.title && <small>{v.title||'未命名文章'}</small>}
                </div>
                <button onClick={()=>setPreview(v.number)} aria-label={'查看第 '+v.number+' 版'}>查看</button>
                {!isTrash && v.number!==a.draftNo &&
                  <button onClick={()=>restore(v)} aria-label={'恢复第 '+v.number+' 版'}>恢复</button>}
              </li>
            )}</ol>
            {more && <Sheet label="更多文章操作" close={()=>setMore(false)}>
              <div className="operation-menu">
                {a.scheduledNo && <button onClick={()=>ask({op:'cancel'})}>取消定时发布</button>}
                {a.liveNo && <>
                  <button onClick={()=>{setMore(false);setPreview(a.liveNo!)}}>查看公开版</button>
                  <button onClick={()=>ask({op:'pin'})}>{a.pinned?'取消首页置顶':'在首页置顶'}</button>
                  <button className="warning" onClick={()=>ask({op:'withdraw'})}>撤回发布</button>
                </>}
                {!a.liveNo && !a.scheduledNo && <button className="warning" onClick={()=>ask({op:'trash'})}>移入回收站</button>}
              </div>
            </Sheet>}
            {pending && <PublishDialog entry={a} pending={pending} confirm={command} busy={busy} error={error}
              previous={rows?.find(e=>e.pinned)} close={()=>{setPending(undefined);setError('')}}/>}
            {preview && <Preview entry={a} number={preview} close={()=>setPreview(undefined)}
              publish={canPublish&&preview===a.draftNo?()=>ask({op:'publish'}):undefined}
              restore={!isTrash&&selectedVersion&&preview!==a.draftNo?()=>restore(selectedVersion):undefined}/>}
          </>}
        </div>
      </div>
    </main>
  </>
}
