import { Html, Head, Main, NextScript } from 'next/document'
import { images, compact } from '../sources'

// Resolve the explicit preview, saved preference, then OS preference before loading the page.
const init = `
  (function () {
    var theme = new URLSearchParams(location.search).get('theme')
    if (theme !== 'day' && theme !== 'night') {
      try {theme = localStorage.getItem('capyflow.theme')} catch {}
    }
    if (theme !== 'day' && theme !== 'night')
      theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'
    document.documentElement.dataset.theme = theme
    if(location.pathname !== '/') return
    var art = document.createElement('link')
    art.rel='preload'
    art.as='image'
    art.fetchPriority='high'
    art.href=${JSON.stringify(images)}[theme][matchMedia(${JSON.stringify(compact)}).matches?0:1]
    document.head.appendChild(art)
    ${process.env.CAPY_STUDIO==='1'?`
    var nav=performance.getEntriesByType('navigation')[0]
    if(!location.hash && (!nav || nav.type!=='back_forward') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.style.setProperty('--first-frame','url("'+art.href+'")')
      document.documentElement.dataset.welcome='true'
    }`:''}
  })()
`

export default function Document() {
  return (
    <Html lang="zh-CN">
      <Head>
        <script dangerouslySetInnerHTML={{__html:init}} />
        {process.env.CAPY_STUDIO === '1' && !process.env.NEXT_PUBLIC_SITE_URL && <link rel="stylesheet" href="/_preview/fonts.css" />}
        <link rel="icon" type="image/svg+xml" href="/icon.svg" />
        <link rel="icon" type="image/svg+xml" href="/icon-night.svg" media="(prefers-color-scheme: dark)" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <noscript><style>{'#theme, #pat, .requires-js {display:none}'}</style></noscript>
      </Head>
      <body><Main/><NextScript/></body>
    </Html>
  )
}
