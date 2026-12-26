import Head from 'next/head'
import {useRouter} from 'next/router'
import {createContext, useContext, useLayoutEffect, useRef} from 'react'
import {attachSheet,fitSearch} from './sheet'
import type {ReactNode} from 'react'

const shapes = {
  back: 'M21 12H3m7-7-7 7 7 7',
  close: 'M5 5l14 14M19 5 5 19',
  menu: 'M2 8h20M2 16h20',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6',
  rss: 'M3 19h.1M3 11a10 10 0 0 1 10 10M3 3a18 18 0 0 1 18 18',
  copy: 'M10 8h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Zm5-4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2',
  contents: 'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6M18.4 18.4 20 20M4 20l1.6-1.6M18.4 5.6 20 4',
  file: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h4',
  shuffle: 'M3 6h3c5 0 7 12 11 12h4m-4-4 4 4-4 4M3 18h3c2 0 3-2 4-4m4-6c1-1 2-2 3-2h4m-4-4 4 4-4 4',
  home: 'M2 11 12 2l10 9M5 9v12h14V9M10 21v-7h4v7',
  external: 'M13 4h7v7M9 15 20 4M9 4H4v16h16v-5',
  check: 'M4 12l5 5L20 6',
  history: 'M3 10a9 9 0 1 1 1 7M2 5v6h6M12 7v6l3 2'
}
export function Icon({name}: {name: keyof typeof shapes}) {
  return <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[name]}/>{name === 'rss' && <circle cx="4" cy="20" r="1.5" fill="currentColor"/>}</svg>
}

export function Meta({title,description}: {title: string, description: string}) {
  const {asPath}=useRouter()
  const path=asPath.split(/[?#]/)[0]
  const site=process.env.NEXT_PUBLIC_SITE_URL
  const publicPage=site && !/^\/(studio|post\/(open|inbox))(\/|$)/.test(path)
  return <Head>
    <title>{title + ' · 椰猪之家'}</title>
    <meta name="description" content={description} />
    {publicPage ? <>
      <link rel="canonical" href={site+path}/>
      <meta property="og:url" content={site+path}/>
      <meta property="og:description" content={description}/>
      <meta property="og:title" content={title+' · 椰猪之家'}/>
      <meta property="og:image" content={site+'/share.jpg'}/>
    </> : <meta name="robots" content="noindex" />}
    <link rel="alternate" type="application/rss+xml" title="椰猪之家 · 写作" href="/reading/feed.xml" />
  </Head>
}

export function Title({text}: {text: string}) {
  return <>{text.split(/(?<=，)/u).map((p,i)=><span className="phrase" key={i}>{p}</span>)}</>
}

const DismissSheet=createContext<(()=>void)|undefined>(undefined)

// A native modal traps Tab, supports Escape, and makes the page behind it inert.
export function Modal({name, label, close, children}: {
  name: string, label: string, close: () => void, children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const sheet=useRef<ReturnType<typeof attachSheet>|undefined>(undefined)
  const onClose=useRef(close)
  const pull=['explore','toc-sheet','listen-popup','listen-pocket'].includes(name)
  const dismiss=()=>sheet.current?sheet.current.dismiss():onClose.current()
  useLayoutEffect(()=>{onClose.current=close},[close])
  useLayoutEffect(() => {
    const el = dialog.current!
    const opener = document.activeElement
    // The native close/toggle event may fire after React detached the dialog.
    // Notify the persistent player and character on both sides of the swap.
    const changed=()=>window.dispatchEvent(new Event('capy:modal'))
    el.showModal()
    changed()
    el.querySelector<HTMLElement>('[data-first]')?.focus({preventScroll:true})
    if(pull)sheet.current=attachSheet(el,()=>onClose.current())
    const restore=name==='search-panel'?fitSearch(el):undefined
    return () => {
      sheet.current?.dispose()
      sheet.current=undefined
      restore?.()
      el.close()
      changed()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true})
    }
  }, [name,pull])
  return <dialog className="reader-modal" data-sheet={pull?'':undefined} id={name} ref={dialog} aria-label={label}
    onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{
      if (e.target !== e.currentTarget) return
      const b = e.currentTarget.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dismiss()
    }}>
    {pull&&<div className="sheet-grip" aria-hidden="true"/>}
    <DismissSheet.Provider value={pull?dismiss:undefined}>{children}</DismissSheet.Provider>
  </dialog>
}

export function Close({onClick}: {onClick:()=>void}) {
  const dismiss=useContext(DismissSheet)
  return <button type="button" className="close-icon" aria-label="关闭" onClick={dismiss??onClick}><Icon name="close"/></button>
}
