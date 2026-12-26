import {readFileSync} from 'node:fs'

export function settings(env) {
  const mode = env.CAPY_DEPLOY || 'local'
  if (!['local','preview','live'].includes(mode)) throw Error('未知运行环境')
  const live = mode==='live'
  const port = Number(env.PORT || 3300)
  const origin = mode==='local' ? 'http://127.0.0.1:'+port
    : live ? 'https://capyflow.cn' : 'http://127.0.0.1:18181'
  const api = new URL(env.CAPY_API || 'http://127.0.0.1:3310')
  if (mode==='local' ? api.hostname!=='127.0.0.1' || api.protocol!=='http:' : api.origin!=='http://api:3310')
    throw Error('请核对内部文章服务地址')
  if (live ? env.NEXT_PUBLIC_SITE_URL!==origin || !/^浙ICP备[0-9]+号-[1-9][0-9]*$/.test(env.NEXT_PUBLIC_ICP_NUMBER||'')
           : env.NEXT_PUBLIC_SITE_URL || env.NEXT_PUBLIC_ICP_NUMBER)
    throw Error('请检查站点地址与备案信息')
  return {mode,live,port,origin,api,bind:mode==='local'?'127.0.0.1':'0.0.0.0',host:new URL(origin).host}
}

// Only ship the two first-party recordings. The static V0.1 export never copies them.
const sounds = new Map()
export function recording(path, req, res) {
  if (!/^\/audio\/(sun|rain)\.mp3$/.test(path)) return false
  if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405).end();return true}
  let bytes=sounds.get(path)
  if (!bytes) {
    try {bytes=readFileSync(new URL('.'+path,import.meta.url))}
    catch {res.writeHead(404).end();return true}
    sounds.set(path,bytes)
  }
  const total=bytes.length
  const headers={'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Cache-Control':'public, max-age=86400'}
  const range=req.headers.range
  if (range && req.method!=='HEAD') {
    const match=/^bytes=(\d*)-(\d*)$/.exec(range)
    const start=match?.[1] ? Number(match[1]) : Math.max(0,total-Number(match?.[2]))
    const end=match?.[1] && match[2] ? Math.min(total-1,Number(match[2])) : total-1
    if (!match || start>end || !Number.isSafeInteger(start)) {
      res.writeHead(416,{'Content-Range':'bytes */'+total}).end()
      return true
    }
    headers['Content-Range']='bytes '+start+'-'+end+'/'+total
    bytes=bytes.subarray(start,end+1)
  }
  res.writeHead(headers['Content-Range']?206:200,{...headers,'Content-Length':bytes.length})
  res.end(req.method==='HEAD'?undefined:bytes)
  return true
}

export async function discovery(path, res, {origin,api,live}) {
  res.setHeader('Cache-Control','no-store')
  if (path==='/robots.txt') {
    res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'}).end(live?
      'User-agent: *\nDisallow: /studio/\nDisallow: /api/\nDisallow: /post/open/\nDisallow: /post/inbox/\nSitemap: '+origin+'/sitemap.xml\n':
      'User-agent: *\nDisallow: /\n')
    return
  }
  if (!live) return res.writeHead(404).end()
  const pages=['/','/me/','/writing/','/lab/','/post/','/moments/','/listen/']
  try {
    const articles=await fetch(api.origin+'/api/public/articles',{signal:AbortSignal.timeout(4000)})
    if (!articles.ok) throw Error()
    for(const a of await articles.json()) if(/^p-[0-9a-f-]{36}$/.test(a.slug)) pages.push('/writing/'+a.slug+'/')
  } catch {return res.writeHead(503,{'Retry-After':'60'}).end()}
  res.writeHead(200,{'Content-Type':'application/xml; charset=utf-8'}).end(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
    pages.map(p=>'<url><loc>'+origin+p+'</loc></url>').join('')+'</urlset>')
}
