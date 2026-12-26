import {useEffect, useState, type ReactNode} from 'react'
import {toggle} from '../theme'
import {Close, Icon, Modal} from './ui'
import Search from './Search'

export function Navigation({pathname,children}: {pathname:string,children:ReactNode}) {
  const [panel, show] = useState<'search'|'menu'|null>(null)
  const writing = pathname.startsWith('/writing')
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
  const links = <>
    <a href="/writing/" aria-current={writing ? 'page':undefined}>写作</a>
    <a href="/me/" aria-current={pathname === '/me' ? 'page':undefined}>我</a>
  </>
  return <>
    <nav className="reader-nav" aria-label="栏目">{links}</nav>
    <div className="reader-tools requires-js">
      {children}
      <button aria-label="搜索写作" aria-keyshortcuts="Control+k Meta+k" aria-haspopup="dialog" onClick={()=>show('search')}><Icon name="search"/></button>
      <button aria-label="探索菜单" aria-haspopup="dialog" onClick={()=>show('menu')}><Icon name="menu"/></button>
    </div>
    {panel === 'search' && <Search close={close}/>}
    {panel === 'menu' && <Modal name="explore" label="探索菜单" close={close}>
      <div className="menu-head">
        <a className="brand" href="/" aria-label="椰猪之家，回到首页"/>
        <Close onClick={close}/>
      </div>
      <div className="menu-body">
        <nav aria-label="页面">
          <a href="/" aria-current={pathname==='/'?'page':undefined}>首页</a>
          {links}
        </nav>
        <div className="menu-pet" aria-hidden="true"/>
      </div>
      <div className="menu-foot">
        <button onClick={toggle}><Icon name="sun"/>切换昼夜</button>
        <button onClick={()=>show('search')}><Icon name="search"/>搜索写作</button>
      </div>
    </Modal>}
  </>
}
