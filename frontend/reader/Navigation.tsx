import {useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {revealTheme} from './Motion'
import {Close, Icon, Modal} from './ui'
import Search from './Search'

const routes = [
  ['/writing','写作','文章归档'], ['/lab','实验室','水豚邮局'], ['/moments','碎片','照片和近况'],
  ['/listen','听歌房','歌单与随记'], ['/me','我','认识黄金椰猪']
] as const

export function Navigation({pathname,children}: {pathname:string,children:ReactNode}) {
  const [panel, show] = useState<'search'|'menu'|null>(null)
  const [pet,select]=useState(0)
  const router=useRouter()
  const nav=useRef<HTMLElement>(null)
  function underline(target?:EventTarget|null) {
    const el=nav.current
    if(!el)return
    const link=target instanceof Element&&target.closest('a') || el.querySelector<HTMLAnchorElement>('a[aria-current]')
    el.style.setProperty('--stroke',(link?.offsetWidth||0)+'px')
    if(link)el.style.setProperty('--start',link.offsetLeft+'px')
  }
  useLayoutEffect(()=>{
    const resize=new ResizeObserver(()=>underline())
    resize.observe(nav.current!)
    underline()
    return ()=>resize.disconnect()
  },[pathname])
  useEffect(()=>{
    const root=document.documentElement
    root.dataset.navReady='true'
    return ()=>{delete root.dataset.navReady}
  },[])
  useEffect(()=>{
    show(null)
    return ()=>{document.querySelector('details.early-menu[open]')?.removeAttribute('open')}
  },[router.asPath])
  useEffect(()=>{
    const open = (event: KeyboardEvent)=>{
      if (event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      if (document.querySelector('dialog[open]')) return
      show('search')
    }
    document.addEventListener('keydown',open)
    return ()=>document.removeEventListener('keydown',open)
  },[])
  const close = ()=>show(null)
  const links = (explore=false)=>routes.map(([path,name,detail],i)=>
    <Link key={path} href={path+'/'} prefetch={false} onClick={close}
      onMouseEnter={()=>select(i)} onFocus={()=>select(i)}
      aria-current={pathname.startsWith(path)||(path==='/lab'&&pathname.startsWith('/post'))?'page':undefined}>
      <span className={'nav-character role-'+i} aria-hidden="true"/>{name}
      {explore&&<small aria-hidden="true">{detail}<svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5"/></svg></small>}
    </Link>)
  return <>
    <span className="journey" aria-hidden="true"/>
    <nav className="reader-nav" aria-label="栏目" ref={nav}
      onMouseOver={e=>underline(e.target)} onMouseLeave={()=>underline()}
      onFocus={e=>underline(e.target)} onBlur={()=>underline()}>
      {links()}
    </nav>
    <details className="early-menu" suppressHydrationWarning>
      <summary aria-label="栏目菜单"><Icon name="menu"/></summary>
      <div>{routes.map(([path,name])=><a key={path} href={path+'/'}>{name}</a>)}</div>
    </details>
    <div className="reader-tools requires-js">
      <span id="capy-compact-slot"/>
      {children}
      <button aria-label="全站搜索" aria-keyshortcuts="Control+k Meta+k" aria-haspopup="dialog" onClick={()=>show('search')}><Icon name="search"/></button>
      <button aria-label="探索菜单" aria-haspopup="dialog" onClick={()=>show('menu')}><Icon name="menu"/></button>
    </div>
    {panel === 'search' && <Search close={close}/>}
    {panel === 'menu' && <Modal name="explore" label="探索菜单" close={close}>
      <div className="menu-head">
        <Link href="/" className="brand" aria-label="椰猪之家，回到首页" onClick={close}/>
        <Close onClick={close}/>
      </div>
      <div className="menu-body">
        <nav aria-label="页面">{links(true)}</nav>
        <div key={pet} className={'menu-pet role-'+pet} aria-hidden="true"/>
      </div>
      <div className="menu-foot">
        <button onClick={event=>revealTheme(event.currentTarget)}><Icon name="sun"/>切换昼夜</button>
        <button onClick={()=>show('search')}><Icon name="search"/>全站搜索</button>
      </div>
    </Modal>}
  </>
}
