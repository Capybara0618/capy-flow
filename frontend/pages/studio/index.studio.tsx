import editorStyles from '../../styles/editor.module.css'
import managerStyles from '../../styles/manager.module.css'
import 'katex/dist/katex.min.css'
import Head from 'next/head'
import {useCallback,useEffect,useRef,useState} from 'react'
import {api,message,readRoute,urlFor,type Route,type Session,type Go} from '../../studio/client'
import {Top,SignIn,Empty,Sheet} from '../../studio/Controls'
import Board from '../../studio/Board'
import Manager from '../../studio/Manager'
import Editor from '../../studio/Editor'

export default function Studio() {
  const [session,setSession]=useState<Session>()
  const [error,setError]=useState('')
  const [expired,setExpired]=useState(false)
  const [route,setRoute]=useState<Route>({view:'home'})
  const current=useRef<Route>({view:'home'})
  const dirty=useRef(false)
  const go:Go=useCallback((next,replace=false)=>{
    current.current=next
    dirty.current=false
    history[replace?'replaceState':'pushState'](history.state,'',urlFor(next))
    setRoute(next)
    if(!replace) scrollTo(0,0)
  },[])

  const load=useCallback(async()=>{
    try {
      const state=await api.session()
      setError('')
      if (!state.authenticated && dirty.current) setExpired(true)
      else setSession(state)
    }catch(e){setError(message(e))}
  },[])

  useEffect(()=>{
    current.current=readRoute()
    setRoute(current.current)
    void load()
    function pop() {
      if (dirty.current && !confirm('还有内容尚未同步。确定离开并丢弃本页改动吗？')) {
        history.pushState(history.state,'',urlFor(current.current))
        return
      }
      dirty.current=false
      current.current=readRoute()
      setRoute(current.current)
    }
    const restored=(e:PageTransitionEvent)=>{if (e.persisted) void load()}
    const loggedOut=(e:StorageEvent)=>{
      if (e.key==='capy.studio.logout') {
        if(dirty.current) setExpired(true)
        else {setSession(undefined);void load()}
      }
    }
    window.addEventListener('popstate',pop)
    window.addEventListener('pageshow',restored)
    window.addEventListener('storage',loggedOut)
    return ()=>{
      window.removeEventListener('popstate',pop)
      window.removeEventListener('pageshow',restored)
      window.removeEventListener('storage',loggedOut)
    }
  },[load])

  const authNeeded=useCallback(()=>setExpired(true),[])
  const logout=async()=>{
    try {
      setSession(await api.logout())
      try {localStorage.setItem('capy.studio.logout',String(Date.now()))} catch {}
      go({view:'home'},true)
    } catch(e) { setError(message(e)) }
  }
  const view=route.view
  const name=view==='edit'?'写文章':view==='home'?'工作台':'文章管理'
  return <div className={'studio '+editorStyles.owner+' '+managerStyles.owner}>
    <Head>
      <title>{(session?.authenticated?name:'作者登录')+' · Capy Studio'}</title>
      <meta name="robots" content="noindex,nofollow"/>
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
    </Head>
    {error && <div className="service-note" role="alert">{error} <button onClick={load}>重试</button></div>}
    {!session?<><Top/><Empty message={error?'未能连接工作台':'正在打开工作台…'}/></>
      :!session.authenticated?<><Top/><main className="signin-page">
        <div className="signin-wrap">
          <div className="maker" role="img" aria-label="戴着护目镜，用笔记本写作的水豚"/>
          <SignIn info={session} done={s=>{setSession(s);go(route,true)}}/>
        </div>
      </main></>
      :view==='edit'?<Editor key={route.id||'new'} route={route} go={go} dirty={dirty} authNeeded={authNeeded}/>
      :view==='home'?<Board go={go} logout={logout} authNeeded={authNeeded}/>
      :<Manager route={route} go={go} logout={logout} authNeeded={authNeeded}/>}
    {expired && session && <Sheet label="请重新登录" close={()=>setExpired(false)}>
      <p>登录状态已失效。本页内容会保留，登录后可继续操作。</p>
      <SignIn info={session} compact done={s=>{setSession(s);setExpired(false)
        window.dispatchEvent(new Event('capy:reauth'))}}/>
    </Sheet>}
  </div>
}
