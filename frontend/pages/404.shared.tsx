import Head from 'next/head'
import Link from 'next/link'

export default function Missing() {
  return (
    <main className="missing">
      <Head>
        <title>页面未找到 · 椰猪之家</title>
        <meta name="robots" content="noindex" />
      </Head>
      <h1>404<i /></h1>
      <p>没找到这个页面。</p>
      <Link href="/" prefetch={false}>返回首页</Link>
    </main>
  )
}
