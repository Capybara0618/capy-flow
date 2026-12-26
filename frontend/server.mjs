import {createServer, request} from 'node:http'
import {readFileSync, existsSync} from 'node:fs'
import next from 'next'
import {settings,recording,discovery} from './runtime.mjs'

process.env.CAPY_STUDIO = '1'
const config=settings(process.env)
const {bind:hostname,port,api:backend,origin,live}=config
process.env.CAPY_API = backend.origin
const web = next({dev:false,dir:process.cwd(),hostname,port})
await web.prepare()
const handle = web.getRequestHandler()
const fonts = new Map()
const faces = []
for (const weight of [400,500,700]) {
  const file = '../.cache/studio/reader-fonts/'+weight+'.woff'
  if (!live && existsSync(file)) {
    const url = '/_preview/font/'+weight+'.woff'
    fonts.set(url,readFileSync(file))
    faces.push('@font-face{font-family:ReaderRounded;src:url("'+url+'") format("woff");font-weight:'+weight+';font-display:swap}')
  }
}

function proxy(req,res,path) {
  const headers = {host:backend.host}
  for (const name of ['accept','content-type','content-length','cookie','x-csrf-token'])
    if (req.headers[name]) headers[name]=req.headers[name]
  const upstream = request({hostname:backend.hostname, port:backend.port, path, method:req.method,headers}, incoming=>{
    // The OAuth callback may return a redirect built from the internal host.
    const location=incoming.headers.location
    if(location?.startsWith(backend.origin+'/studio/'))
      incoming.headers.location=origin+location.slice(backend.origin.length)
    for (const name of ['content-type','set-cookie','location','www-authenticate','vary'])
      if (incoming.headers[name]) res.setHeader(name,incoming.headers[name])
    res.setHeader('Cache-Control','private, no-store')
    res.writeHead(incoming.statusCode||502)
    incoming.pipe(res)
  })
  upstream.setTimeout(25000,()=>upstream.destroy())
  upstream.on('error',()=>{
    if (!res.headersSent) res.writeHead(503,{'Content-Type':'application/json; charset=utf-8'})
    res.end(JSON.stringify({message:'文章服务暂时无法连接，请稍后重试'}))
  })
  req.on('aborted',()=>upstream.destroy())
  req.pipe(upstream)
}

createServer(async(req,res)=>{
  const path=(req.url||'/').split('?')[0]
  if (!live || /^\/(studio|api|_next|_preview|post\/(open|inbox))(\/|$)/.test(path))
    res.setHeader('X-Robots-Tag','noindex, nofollow')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','SAMEORIGIN')
  if (req.headers.host!==config.host) return res.writeHead(400).end()
  if (recording(path,req,res)) return
  if (path==='/robots.txt'||path==='/sitemap.xml') return discovery(path,res,config)
  if (live && path.startsWith('/_preview/')) return res.writeHead(404).end()
  if(path==='/_preview/fonts.css') return res.writeHead(200,{'Content-Type':'text/css','Cache-Control':'no-store'}).end(faces.join('\n'))
  if (fonts.has(path)) return res.writeHead(200,{'Content-Type':'font/woff','Cache-Control':'private, max-age=60'}).end(fonts.get(path))
  if (path==='/reading/feed.xml') return proxy(req,res,'/api/public/feed')
  if (path==='/reading/search.json') return proxy(req,res,'/api/public/search')
  if (path.startsWith('/api/')) {
    if (!['GET','HEAD'].includes(req.method) && req.headers.origin && req.headers.origin!==origin)
      return res.writeHead(403).end()
    return proxy(req,res,req.url)
  }
  if (!path.startsWith('/_next/static/')) res.setHeader('Cache-Control','private, no-store')
  try { await handle(req,res) } catch {
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }
}).listen(port,hostname,()=>console.log('Capy Flow',config.mode,port))
