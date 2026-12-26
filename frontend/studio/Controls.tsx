import {useEffect, useState, type ReactNode} from 'react'
import {Icon,Modal,Close} from '../reader/ui'
import {current,toggle} from '../theme'
import {api,RequestError,message,type Session} from './client'

const paths={
  edit:'M15 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-9M11 16l-4 1 1-4L19 2l3 3z',
  board:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  tray:'M3 4h18v16H3zM3 13h5l1.5 3h5L16 13h5M8 8h8',
  paper:'M5 2h10l5 5v15H5zM14 2v6h6M9 12h7M9 16h5',
  bin:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  plus:'M12 4v16M4 12h16',
  exit:'M11 3H4v18h7M10 12h11m-4-4 4 4-4 4',
  moon:'M21 14A9 9 0 0 1 10 3a9 9 0 0 0 11 11Z',
  key:'M13 13a6 6 0 1 0-3-3L2 18v4h4v-3h3v-3zM16 7h.1',
  upload:'M12 16V3M7 8l5-5 5 5M4 15v6h16v-6',
  download:'M12 3v13M7 11l5 5 5-5M4 15v6h16v-6',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6l4 2',
  more:'M4 12h.5M12 12h.5M20 12h.5',
  side:'M2 4h20v16H2zM15 4v16',
  link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
  image:'M3 3h18v18H3zM3 16l6-6 5 5 3-3 4 4M17 7a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',
  table:'M2 4h20v16H2zM2 9h20M2 15h20M10 9v11',
  music:'M9 17V5l12-2v12M9 9l12-2M9 17a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0M21 15a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0',
  quote:'M4 16V9l4-4M4 10h6v7H4M14 16V9l4-4M14 10h6v7h-6',
  mobile:'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1M11 19h2',
  desktop:'M2 4h20v13H2zM12 17v4M7 21h10',
  arrow:'M8 5l7 7-7 7',
  check:'M4 12l5 5L20 6'
}
export type MarkName=keyof typeof paths
export function Mark({name}:{name:MarkName}) {
  return <svg viewBox="0 0 24 24" className={'glyph mark-'+name} aria-hidden="true"><path d={paths[name]}/></svg>
}
export function ThemeButton() {
  const [night,setNight]=useState(false)
  useEffect(()=>{
    const refresh=()=>setNight(current()==='night')
    refresh()
    window.addEventListener('capy:theme-changed',refresh)
    return ()=>window.removeEventListener('capy:theme-changed',refresh)
  },[])
  return <button type="button" className="round" onClick={toggle} aria-label={night?'切换到浅色':'切换到深色'}>
    {night?<Icon name="sun"/>:<Mark name="moon"/>}</button>
}
export function Top({home,children}:{home?:()=>void;children?:ReactNode}) {
  return <div className="studio-top">
    <button type="button" className="wordmark" onClick={home||(()=>location.assign('/studio/'))} aria-label="Capy Studio 工作台">
      <span aria-hidden="true"/>Capy Studio</button>
    <div className="top-right">{children}<span className="local-flag">{process.env.NEXT_PUBLIC_SITE_URL ? "正式站" : "预览环境"}</span><ThemeButton/></div>
  </div>
}
export function Sheet({label,children,close,wide=false}:{label:string;children:ReactNode;close:()=>void;wide?:boolean}) {
  return <Modal name={wide?'studio-wide':'studio-sheet'} label={label} close={close}>
    <div className="studio sheet-inner">
      <div className="sheet-heading"><h2>{label}</h2><Close onClick={close}/></div>
      {children}
    </div>
  </Modal>
}

export function SignIn({info,done,compact=false}:{info:Session;done:(s:Session)=>void;compact?:boolean}) {
  const [fallback,setFallback]=useState(!info.githubEnabled||compact)
  const [code,setCode]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    if(compact) return
    const cause=new URLSearchParams(location.search).get('login')
    if (cause) setError(cause==='mismatch'?'这个 GitHub 账号没有作者权限。':'授权未完成，可以再试一次。')
  },[compact])
  return <form className="signin" onSubmit={async event=>{
    event.preventDefault()
    if (busy||!code.trim()) return
    setBusy(true)
    setError('')
    try {
      const next=await api.login(code)
      if (!next.authenticated) throw Error()
      setCode('')
      done(next)
    } catch(e) {
      setError(e instanceof RequestError && e.status===401?'登录码不正确，请检查后再试。':message(e))
    } finally {setBusy(false)}
  }}>
    {!compact && <><h1 className="dot-heading">作者登录</h1><p>仅限黄金椰猪本人使用。</p></>}
    {fallback?<div className="auth-fields">
      <label>{process.env.NEXT_PUBLIC_SITE_URL ? "备用登录码" : "本机登录码"}<input name="password" type="password" value={code} onChange={e=>setCode(e.target.value)}
        autoComplete="current-password" placeholder="输入作者登录码" autoCapitalize="off" required/></label>
      <button className="pill primary" disabled={busy}><Mark name="key"/>{busy?'正在登录…':'进入工作台'}</button>
      {info.githubEnabled && !compact && <button type="button" className="pill" onClick={()=>setFallback(false)}>使用 GitHub 登录</button>}
    </div>:<div className="auth-fields">
      <a className="pill primary" href="/api/oauth2/authorization/github"><Mark name="key"/>使用 GitHub 登录</a>
      <button type="button" className="pill" onClick={()=>setFallback(true)}>使用备用方式</button>
    </div>}
    {error && <p role="alert" className="warning">{error}</p>}
    {!process.env.NEXT_PUBLIC_SITE_URL && !info.githubEnabled && !compact && <small>登录码保存在本机的「作者登录码.txt」中</small>}
  </form>
}
export function Empty({message,children}:{message:string;children?:ReactNode}) {
  return <div className="empty-panel"><p>{message}</p>{children}</div>
}
