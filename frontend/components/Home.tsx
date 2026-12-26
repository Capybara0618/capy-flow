import Hero21 from './Hero21'
import PageMeta from './PageMeta'
import Link from 'next/link'
import { type ReactNode, useEffect, useRef, useState } from 'react'

const reactions = ['水豚身边亮起一颗星星', '耳机旁冒出一颗爱心', '水豚身边闪过两颗星星']
function Pat() {
  const [reaction, setReaction] = useState<number | null>(null)
  const last = useRef(-1)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  function respond() {
    const choices = reactions.map((_, i) => i).filter(i => i !== last.current)
    last.current = choices[Math.floor(Math.random() * choices.length)]
    setReaction(last.current)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setReaction(null), 950)
  }
  return (
    <>
      <button id="pat" aria-label="摸摸水豚" onClick={respond}>
        {reaction !== null &&
          <svg key={reaction} className={'spark r' + reaction} viewBox="0 0 40 40" aria-hidden="true">
            {reaction === 1 ? <path d="M20 35 5 20C-6 8 11-2 20 10 29-2 46 8 35 20Z" /> :
              <path d="M16 4Q17 19 31 20Q17 21 16 36Q15 21 1 20Q15 19 16 4" />}
            {reaction === 2 && <path d="M32 0Q33 7 40 8Q33 9 32 16Q31 9 24 8Q31 7 32 0" />}
          </svg>}
      </button>
      <span className="sr" role="status">{reaction === null ? '' : reactions[reaction]}</span>
    </>
  )
}

export default function Home({children, mascot}: {children?: ReactNode; mascot?: ReactNode}) {
  return (
    <main className="home">
      <PageMeta path="/" description="我是黄金椰猪，欢迎来到男豚领域。这里是我的个人网站椰猪之家，Capy Flow." />
      <h1 className="words"><span className="sr">Capy Flow.</span></h1>
      <div className="stage" data-landing={mascot ? "ready" : undefined}>
        <Hero21 />
        {mascot ?? <Pat/>}
      </div>
      <p className="hello"><span className="sr">我是黄金椰猪，欢迎来到男豚领域</span></p>
      {!mascot && <Link className="intro" href="/me/" prefetch={false}>认识黄金椰猪
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7" /></svg>
      </Link>}
      {children}
    </main>
  )
}
