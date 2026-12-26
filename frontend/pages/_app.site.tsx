import type {AppProps} from 'next/app'
import Link from 'next/link'
import {PageShell, ThemeSwitch} from '../components/PageShell'
import '../styles/site.css'

export default function App({Component, pageProps, router}: AppProps) {
  const navigation = <>
    <Link href="/me/" className="me" prefetch={false} aria-current={router.pathname === '/me' ? 'page' : undefined}>我</Link>
    <ThemeSwitch />
  </>
  return <PageShell navigation={navigation}><Component {...pageProps} /></PageShell>
}
