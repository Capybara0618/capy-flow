import { Html, Head, Main, NextScript } from 'next/document'
import { images, compact } from '../sources'
import { paper } from '../theme'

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
    var bar = document.querySelector('meta[name=theme-color]')
    if(bar)bar.content=${JSON.stringify(paper)}[theme]
    if(location.pathname !== '/') return
    var art = document.createElement('link')
    art.id='first-plate'
    art.rel='preload'
    art.as='image'
    art.fetchPriority='high'
    art.href=${JSON.stringify(images)}[theme][matchMedia(${JSON.stringify(compact)}).matches?0:1]
    document.head.appendChild(art)
    ${process.env.CAPY_STUDIO==='1'?`
    var nav=performance.getEntriesByType('navigation')[0]
    if(!location.hash && (!nav || nav.type!=='back_forward') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.dataset.welcome='true'
    }`:''}
  })()
`

// This runs immediately after the server HTML, before Next's deferred chunks.
// The same image stays mounted through hydration, motion changes and resizing.
const land = `
  (function(){
    var img=document.querySelector('img[data-plate]')
    var preload=document.getElementById('first-plate')
    if(!img||!preload)return
    var root=document.documentElement
    img.parentNode.classList.add(root.dataset.theme)
    img.id='hero'
    img.src=preload.getAttribute('href')
    var note=document.getElementById('early-note')
    if(!note)return
    // A quick tap can land before React. Show the heart immediately, then
    // pass only the last location to the real gesture handler, once.
    var pat=document.getElementById('pat'),spot,expiry
    function forget(){
      clearTimeout(expiry)
      spot=null
      delete root.dataset.earlyPat
    }
    function tap(event){
      if(!pat||event.target!==pat||root.dataset.petReady)return
      event.preventDefault()
      event.stopImmediatePropagation()
      var b=pat.parentNode.getBoundingClientRect()
      forget()
      spot=event.detail===0?{x:610,y:173}:
        {x:(event.clientX-b.left)*1254/b.width,y:(event.clientY-b.top)*1254/b.height}
      root.dataset.earlyPat='true'
      expiry=setTimeout(forget,4000)
    }
    if(pat){
      document.addEventListener('click',tap,true)
      window.addEventListener('scroll',forget,{passive:true})
      window.addEventListener('pagehide',forget,{once:true})
      document.addEventListener('visibilitychange',forget)
      window.addEventListener('capy:pet-ready',function(){
        document.removeEventListener('click',tap,true)
        window.removeEventListener('scroll',forget)
        document.removeEventListener('visibilitychange',forget)
        var point=spot
        forget()
        if(point&&pat.isConnected&&!document.hidden&&!document.querySelector('dialog[open]'))
          pat.dispatchEvent(new CustomEvent('capy:early-pat',{detail:point}))
      },{once:true})
    }
    var queued=null,timer
    function cancel(){
      clearTimeout(timer)
      queued=null
      note.textContent=''
      delete root.dataset.waitingPlay
    }
    function capture(event){
      var btn=event.target.closest && event.target.closest('.listen-round')
      if(!btn||root.dataset.playerReady==='true')return
      event.preventDefault()
      event.stopImmediatePropagation()
      if(queued){cancel();return}
      queued=btn
      note.textContent='随身听正在准备…'
      root.dataset.waitingPlay='true'
      timer=setTimeout(function(){
        cancel()
        note.textContent='加载较慢，请稍后再点播放'
      },8000)
    }
    document.addEventListener('click',capture,true)
    window.addEventListener('pagehide',cancel,{once:true})
    document.addEventListener('visibilitychange',function(){if(document.hidden)cancel()})
    window.addEventListener('capy:player-ready',function(){
      document.removeEventListener('click',capture,true)
      var btn=queued
      cancel()
      if(btn&&btn.isConnected&&!document.hidden)btn.click()
    },{once:true})
  })()
`

export default function Document() {
  return (
    <Html lang="zh-CN">
      <Head>
        <meta name="theme-color" content={paper.day}/>
        <script dangerouslySetInnerHTML={{__html:init}} />
        {process.env.CAPY_STUDIO === '1' && !process.env.NEXT_PUBLIC_SITE_URL && <link rel="stylesheet" href="/_preview/fonts.css" media="print" id="preview-fonts"/>}
        <link rel="icon" type="image/svg+xml" href="/icon.svg" />
        <link rel="icon" type="image/svg+xml" href="/icon-night.svg" media="(prefers-color-scheme: dark)" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <noscript><style>{'#theme, #pat, .requires-js {display:none}'}</style></noscript>
      </Head>
      <body>
        <Main/>
        {process.env.CAPY_STUDIO==='1'&&<span id="early-note" role="status"/>}
        <script dangerouslySetInnerHTML={{__html:land}}/>
        <NextScript/>
      </body>
    </Html>
  )
}
