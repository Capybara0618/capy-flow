import { current, commit, type Theme } from '../theme'
import { useEffect, useLayoutEffect, useState } from 'react'
import {images, compact} from '../sources'

export default function Hero21() {
  const [target, setTarget] = useState<Theme>()
  const [shown, setShown] = useState<Theme>()
  const [error, setError] = useState<Theme>()
  const [small, setSmall] = useState(false)
  const [attempts, setAttempts] = useState({day:0,night:0})
  useEffect(() => {
    // Pick the same URL as the preload. WebKit can fetch a detached picture's
    // fallback before React attaches the source, downloading both sizes.
    const media = window.matchMedia(compact)
    const resize = () => setSmall(media.matches)
    resize()
    media.addEventListener('change',resize)
    setTarget(current())
    const change = (e: Event) => {
      e.preventDefault()
      const next = (e as CustomEvent<Theme>).detail
      setError(undefined)
      setTarget(pending => pending === next ? current() : next)
    }
    window.addEventListener('capy:theme-intent',change)
    return () => {
      window.removeEventListener('capy:theme-intent',change)
      media.removeEventListener('change',resize)
    }
  }, [])
  // Change the palette after React swaps the visible image, before the next paint.
  useLayoutEffect(() => {
    if (shown) commit(shown)
  }, [shown])
  useEffect(() => {
    const button = document.querySelector("#theme")
    if (shown && target !== shown && !error) button?.setAttribute("aria-busy","true")
    return () => button?.removeAttribute("aria-busy")
  }, [shown, target, error])

  const layers = shown ? [shown] : []
  if (target && target !== shown && error !== target) layers.push(target)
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
      {layers.map(mode => (
        <div key={mode} className={'lit ' + mode} hidden={mode !== shown && !!shown}>
          <img id={mode === shown || !shown ? 'hero' : undefined}
            src={images[mode][small ? 0 : 1] + (attempts[mode] ? '?retry=' + attempts[mode] : '')}
            alt="戴着耳机、坐在黄色随身听上的水豚" width="1254" height="1254" fetchPriority="high"
            onLoad={() => {
              if (target === mode) {
                setShown(mode)
                setError(undefined)
              }
            }}
            onError={() => {
              if (mode === shown) setShown(undefined)
              if (mode === target) setError(mode)
            }}/>
        </div>
      ))}
      {error === target && error && (
        <button className={'retry'+(shown ? ' overlay' : '')} onClick={()=>{
          // Give a user-initiated retry a fresh URL even if the preload failed.
          setAttempts(prev=>({...prev,[error]:prev[error]+1}))
          setError(undefined)
        }}>
          重新加载水豚
        </button>
      )}
    </>
  )
}
