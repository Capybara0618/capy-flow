import type { NextConfig } from 'next'

const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '')
if (origin && (!origin.startsWith('https://') || new URL(origin).origin !== origin)) {
  throw new Error('NEXT_PUBLIC_SITE_URL 仅接受 HTTPS 站点根地址，请移除路径、参数和凭据。')
}
const filing = process.env.NEXT_PUBLIC_ICP_NUMBER
if (origin === 'https://capyflow.cn' && !filing) {
  throw new Error('正式构建需要已获批的浙江网站备案号。本机演练使用 https://preflight.invalid。')
}
if (filing && (origin !== 'https://capyflow.cn' || !/^浙ICP备[0-9]+号-[1-9][0-9]*$/.test(filing))) {
  throw new Error('请核对正式域名和浙江网站备案号，须包含网站序号。')
}

// These entry points never share a route manifest or a build directory.
const studio = process.env.CAPY_STUDIO === '1'
const live = process.env.CAPY_DEPLOY === 'live'
if (studio && (live ? origin !== 'https://capyflow.cn' || !filing : !!(origin || filing))) {
  throw new Error('全栈正式版需配套域名与备案号，预览和本机版禁止混用。')
}

const config: NextConfig = {
  env: {NEXT_PUBLIC_CAPY_READER: studio?'1':'0'},
  pageExtensions: ['shared.tsx', studio ? 'studio.tsx' : 'site.tsx'],
  typescript: {tsconfigPath: studio ? 'tsconfig.studio.json' : 'tsconfig.json'},
  ...(studio ? {distDir: '.next-studio'} : {output: 'export' as const}),
  trailingSlash: true,
  reactStrictMode: true,
  devIndicators: false,
  poweredByHeader: false,
  experimental: {cpus: 3}
}
export default config
