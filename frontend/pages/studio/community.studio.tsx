import Head from 'next/head'
import {useEffect,useRef,useState} from 'react'
import {api,type Session} from '../../studio/client'
import {Top,SignIn} from '../../studio/Controls'
import Compose from '../../social/Compose'
import {Moderation,Library} from '../../social/Manage'

const tabs={moments:'发碎片',comments:'评论管理',media:'媒体库'}
type Tab=keyof typeof tabs
export default function Community(){
  const [session,setSession]=useState<Session>()
  const [error,setError]=useState(false)
  const [tab,setTab]=useState<Tab>('moments')
  const dirty=useRef(false)
  function load(){
    setError(false)
    api.session().then(setSession).catch(()=>setError(true))
  }
  useEffect(()=>{
    load()
    const initial=location.hash.slice(1)
    if(initial==='comments'||initial==='media')setTab(initial)
    const leaving=(e:BeforeUnloadEvent)=>{if(dirty.current){e.preventDefault();e.returnValue=true}}
    const restore=(e:PageTransitionEvent)=>{if(e.persisted){setSession(undefined);load()}}
    const logout=(e:StorageEvent)=>{if(e.key==='capy.studio.logout'){dirty.current=false;setSession(undefined);load()}}
    addEventListener('beforeunload',leaving)
    addEventListener('pageshow',restore)
    addEventListener('storage',logout)
    return ()=>{
      removeEventListener('beforeunload',leaving)
      removeEventListener('pageshow',restore)
      removeEventListener('storage',logout)
    }
  },[])
  function change(next:Tab){
    if(next===tab || (dirty.current&&!confirm('当前内容还没保存，确定放弃修改吗？')))return
    dirty.current=false;setTab(next)
    history.replaceState(history.state,'','#'+next)
  }
  return <div className="studio">
    <Head><title>碎片与互动 · Capy Studio</title><meta name="robots" content="noindex,nofollow"/></Head>
    <Top/>
    {error?<div className="service-note">无法连接工作台。<button onClick={load}>重试</button></div>
      :!session?<p className="cf-empty">正在检查登录状态…</p>
      :!session.authenticated?<main className="signin-page"><div className="signin-wrap">
        <div className="maker" aria-hidden="true"/><SignIn info={session} done={setSession}/>
      </div></main>
      :<main className="cf-admin">
        <div className="cf-row"><a href="/studio/">← 返回工作台</a><a href="/moments/">查看碎片 ↗</a></div>
        <h1 className="dot-heading">碎片与互动</h1>
        <nav className="cf-tabs" aria-label="管理栏目">
          {(Object.keys(tabs) as Tab[]).map(k=><button key={k} aria-pressed={tab===k}
            onClick={()=>change(k)}>{tabs[k]}</button>)}
        </nav>
        {tab==='moments'?<Compose dirty={dirty}/>:tab==='comments'?<Moderation/>:<Library/>}
      </main>}
  </div>
}
