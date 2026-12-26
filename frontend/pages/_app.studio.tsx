import type {AppProps} from 'next/app'
import {PageShell, ThemeSwitch} from '../components/PageShell'
import {Navigation} from '../reader/Navigation'
import '../styles/site.css'
import '../styles/reading.css'
import '../styles/search.css'
import 'katex/dist/katex.min.css'
import '../styles/prose.css'
import '../styles/studio.css'
import '../styles/manager.css'
import '../styles/editor.css'

export default function App({Component, pageProps, router}: AppProps) {
  const navigation = router.pathname !== '/studio' && (
    <Navigation pathname={router.pathname}><ThemeSwitch /></Navigation>
  )
  return <PageShell navigation={navigation}><Component {...pageProps} /></PageShell>
}
