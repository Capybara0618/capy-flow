import { current, commit, type Theme } from '../theme'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {images, compact} from '../sources'

export default function Hero21() {
  const plate=useRef<HTMLImageElement>(null)
  const [target,setTarget]=useState<Theme>()
  const [small,setSmall]=useState(false)
  const [error,setError]=useState(false)
  const [retry,again]=useState(0)
  useLayoutEffect(()=>{
    const media=matchMedia(compact)
    const resize=()=>{setSmall(media.matches)}
    resize()
    setTarget(current())
    function change(e:Event) {
      e.preventDefault()
      const next=(e as CustomEvent<Theme>).detail
      setTarget(pending=>pending===next?current():next)
    }
    media.addEventListener('change',resize)
    window.addEventListener('capy:theme-intent',change)
    return ()=>{
      media.removeEventListener('change',resize)
      window.removeEventListener('capy:theme-intent',change)
    }
  },[])
  useEffect(()=>{
    if(!target)return
    const img=plate.current!
    const button=document.querySelector('#theme')
    const src=images[target][small?0:1]
    const same=img.getAttribute('src')?.split('?')[0]===src
    const next=same && (img.naturalWidth||!retry)?img:new Image()
    let active=true
    setError(false)
    if(target!==current())button?.setAttribute('aria-busy','true')
    if(next!==img)next.src=src+(retry?'?retry='+retry:'')
    // Keep the same decoded DOM image from the initial HTML. A failed or
    // cancelled resize/theme swap must never replace the last good frame.
    void next.decode().then(()=>{
      if(!active)return
      img.parentElement!.className='lit '+target
      img.id='hero'
      if(next!==img)img.src=next.src
      commit(target)
      button?.removeAttribute('aria-busy')
    }).catch(()=>{
      if(!active)return
      setError(true)
      button?.removeAttribute('aria-busy')
    })
    return ()=>{active=false;button?.removeAttribute('aria-busy')}
  },[target,small,retry])
  return (
    <>

      <div className="split" aria-hidden="true" />
      <div className="pool" aria-hidden="true" />
      <svg width="0" height="0" aria-hidden="true" style={{position:'absolute'}}>
        <defs>
          <filter id="paper" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 -6 0 5.1" result="matte"/>
            <feComposite in="SourceGraphic" in2="matte" operator="in"/>
          </filter>
        </defs>
      </svg>
      <noscript><picture className="lit day">
        <source media={compact} srcSet={images.day[0]}/>
        <img id="hero" src={images.day[1]} alt="戴着耳机的水豚"/>
      </picture></noscript>
      <div className="lit" suppressHydrationWarning>
        <img ref={plate} data-plate="" suppressHydrationWarning width="1254" height="1254"
          fetchPriority="high" alt="戴着耳机、坐在黄色随身听上的水豚"/>
      </div>
      {error && <button className={'retry'+(plate.current?.naturalWidth?' overlay':'')}
        onClick={()=>again(n=>n+1)}>重新加载水豚</button>}
    </>
  )
}
