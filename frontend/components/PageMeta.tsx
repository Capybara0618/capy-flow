import Head from 'next/head'

const name = '椰猪之家'
const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '')
const imageAlt = '椰猪之家 · Capy Flow. 戴着耳机的水豚坐在黄色随身听上'

type Props = { path: '/' | '/me/', title?: string, description: string }

export default function PageMeta({path, title = name, description}: Props) {
  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta property="og:locale" content="zh_CN" />
      <meta property="og:site_name" content={name} />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      {origin ? <>
        <link rel="canonical" href={origin + path} />
        <meta property="og:url" content={origin + path} />
        <meta property="og:image" content={origin + '/share.jpg'} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={imageAlt} />
        <meta name="twitter:card" content="summary_large_image" />
      </> : <meta name="robots" content="noindex" />}
    </Head>
  )
}
