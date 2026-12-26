import PageMeta from '../components/PageMeta'
import Link from 'next/link'

export default function Me() {
  return (
    <main className="about">
      <PageMeta path="/me/" title="我 · 椰猪之家" description="嗨，我是黄金椰猪。水豚负责听歌，我负责写代码。来看看我常听谁的歌、为什么做这个网站，还有我的 GitHub。" />
      <section>
        <h1><b>嗨，</b>我是黄金椰猪<i /></h1>
        <div className="portrait" role="img" aria-label="歪头抱着椰子，用黄色吸管喝椰汁的毛绒水豚">
          <svg aria-hidden="true" viewBox="0 0 64 60"><path d="M20 48Q11 44 4 45M31 33Q20 18 12 15M48 23L46 6" /></svg>
        </div>
        <dl>
          <dt>你和首页那只水豚，谁是黄金椰猪？</dt>
          <dd>我。它负责听歌，我负责写代码。</dd>
          <dt>耳机里常放谁？</dt>
          <dd>河南说唱之神和 Asen。比起快嘴，我更喜欢能慢慢听进去的说唱。</dd>
          <dt>为什么做这个网站？</dt>
          <dd>想找个地方，既能写写做项目时遇到的问题，也能认真聊聊一首歌。</dd>
        </dl>
      </section>
      <footer>
        {process.env.NEXT_PUBLIC_CAPY_READER==='1'&&<Link href="/writing/" prefetch={false}>读我的文章 →</Link>}
        <a href="https://github.com/Capybara0618" target="_blank" rel="noopener noreferrer">我的 GitHub ↗</a>
        <Link href="/" prefetch={false}>返回首页</Link>
      </footer>
    </main>
  )
}
