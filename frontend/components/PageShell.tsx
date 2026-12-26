import { toggle } from '../theme'
import type { ReactNode } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import { useEffect, useState } from 'react'

export function ThemeSwitch({onSwitch}:{onSwitch?:(button:HTMLButtonElement)=>void}) {
  const [night, setNight] = useState(false)
  useEffect(() => {
    const update = () => setNight(document.documentElement.dataset.theme === 'night')
    update()
    window.addEventListener('capy:theme-changed',update)
    return () => window.removeEventListener('capy:theme-changed',update)
  }, [])
  return (
    <button id="theme" aria-label={night ? '切换到浅色' : '切换到深色'} onClick={event=>onSwitch ? onSwitch(event.currentTarget) : toggle()}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="5.2" />
        <path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6M18.4 18.4 20 20M4 20l1.6-1.6M18.4 5.6 20 4" />
      </svg>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z" /></svg>
    </button>
  )
}

export function PageShell({navigation, children}: {navigation?: ReactNode; children: ReactNode}) {
  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      {navigation && (
        <header>
          <Link href="/" className="brand" prefetch={false} aria-label="椰猪之家，回到首页" />
          {navigation}
        </header>
      )}
      {children}
      {process.env.NEXT_PUBLIC_ICP_NUMBER && (
        <div role="contentinfo" aria-label="网站备案" className="filing">
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
            {process.env.NEXT_PUBLIC_ICP_NUMBER}
          </a>
        </div>
      )}
    </>
  )
}
