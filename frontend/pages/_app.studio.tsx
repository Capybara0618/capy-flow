import type {AppProps} from 'next/app'
import {useEffect} from 'react'
import {PageShell, ThemeSwitch} from '../components/PageShell'
import {Navigation} from '../reader/Navigation'
import {PlayerProvider} from '../listen/Player'
import '../styles/site.css'
import '../styles/reading.css'
import '../styles/search.css'
import 'katex/dist/katex.min.css'
import '../styles/prose.css'
import '../styles/studio.css'
import '../styles/manager.css'
import '../styles/editor.css'
import '../styles/post.css'
import '../styles/social.css'
import '../styles/listen.css'
import '../styles/discover.css'

export default function App({Component, pageProps, router}: AppProps) {
  const admin = router.pathname.startsWith('/studio')
  // Server-rendered prose and user content also contain ordinary anchors.
  // Keep navigation inside the reader without capturing downloads or fragment links.
  useEffect(()=>{
    if(admin) return
    function follow(e:MouseEvent) {
      if(e.defaultPrevented || e.button!==0 || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return
      const a=e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[href]')
      if(!a || a.target || a.hasAttribute('download') || a.origin!==location.origin || a.hash) return
      if(!/^\/(?:$|(?:writing|me|lab|post|moments|listen)\/)/.test(a.pathname))return
      e.preventDefault()
      void router.push(a.pathname+a.search)
    }
    document.addEventListener('click',follow)
    return ()=>document.removeEventListener('click',follow)
  },[admin,router])
  const navigation = !admin && (
    <Navigation pathname={router.pathname}><ThemeSwitch /></Navigation>
  )
  const key=router.pathname+String(router.query.slug||router.query.id||'')
  return <PlayerProvider><PageShell navigation={navigation}>
    <Component key={admin ? router.pathname : key} {...pageProps} />
  </PageShell></PlayerProvider>
}
