import {createServer, request} from 'node:http'
import {readFileSync, existsSync} from 'node:fs'
import next from 'next'

process.env.CAPY_STUDIO = '1'
const hostname='127.0.0.1'
const port=Number(process.env.PORT || 3300)
const backend = new URL(process.env.CAPY_API || 'http://127.0.0.1:3310')
if (backend.hostname!==hostname || backend.protocol!=='http:') throw Error('请使用本机文章服务')
process.env.CAPY_API = backend.origin
const web = next({dev:false,dir:process.cwd(),hostname,port})
await web.prepare()
const handle = web.getRequestHandler()
const fonts = new Map()
const faces = []
for (const weight of [400,500,700]) {
  const file = '../.cache/studio/reader-fonts/'+weight+'.woff'
  if (existsSync(file)) {
    const url = '/_preview/font/'+weight+'.woff'
    fonts.set(url,readFileSync(file))
    faces.push('@font-face{font-family:ReaderRounded;src:url("'+url+'") format("woff");font-weight:'+weight+';font-display:swap}')
  }
}

function proxy(req,res,path) {
  const headers = {host:backend.host}
  for (const name of ['accept','content-type','content-length','cookie','x-csrf-token'])
    if (req.headers[name]) headers[name]=req.headers[name]
  const upstream = request({hostname, port:backend.port, path, method:req.method,headers}, incoming=>{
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
  res.setHeader('X-Robots-Tag','noindex, nofollow')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','SAMEORIGIN')
  if (req.headers.host!==hostname+':'+port) return res.writeHead(400).end()
  const path=(req.url||'/').split('?')[0]
  if(path==='/_preview/fonts.css') return res.writeHead(200,{'Content-Type':'text/css','Cache-Control':'no-store'}).end(faces.join('\n'))
  if (fonts.has(path)) return res.writeHead(200,{'Content-Type':'font/woff','Cache-Control':'private, max-age=60'}).end(fonts.get(path))
  if (path==='/reading/feed.xml') return proxy(req,res,'/api/public/feed')
  if (path==='/reading/search.json') return proxy(req,res,'/api/public/search')
  if (path.startsWith('/api/')) {
    if (req.method!=='GET' && req.headers.origin && req.headers.origin!=='http://'+hostname+':'+port)
      return res.writeHead(403).end()
    return proxy(req,res,req.url)
  }
  if (!path.startsWith('/_next/static/')) res.setHeader('Cache-Control','private, no-store')
  try { await handle(req,res) } catch {
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }
}).listen(port,hostname,()=>console.log('本机预览已启动',port))
