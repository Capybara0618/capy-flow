import {createServer} from 'node:http'
import {readFileSync, readdirSync} from 'node:fs'
import {join, extname, sep, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'

const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.svg':'image/svg+xml',
  '.js':'text/javascript', '.webp':'image/webp', '.json':'application/json',
  '.jpg':'image/jpeg', '.png':'image/png', '.txt':'text/plain; charset=utf-8', '.xml':'application/xml',
}

// A single bandwidth budget shared by all test connections. No idle credit.
function limiter() {
  const active = []
  let last
  function send() {
    const now = performance.now()
    let remaining = Math.floor(Math.min(now - last, 50) * 375)
    last = now
    for (let i = active.length; i > 0; i--) {
      const record = active.shift()
      const {response, body} = record
      if (response.destroyed) continue
      const n = Math.min(body.length - record.sent, Math.floor(remaining / i))
      if (n) response.write(body.subarray(record.sent, record.sent + n))
      remaining -= n
      record.sent += n
      if (record.sent === body.length) response.end()
      else active.push(record)
    }
    if (active.length) setTimeout(send, 8)
  }
  return (response, body) => setTimeout(() => {
    if (!active.length) { last = performance.now(); setTimeout(send, 8) }
    active.push({response, body, sent: 0})
  }, 80)
}

export async function start({port = 0, slow = false, phonePreview = false} = {}) {
  const out = fileURLToPath(new URL('../out/', import.meta.url))
  const files = new Map()
  for (const name of readdirSync(out, {recursive:true})) {
    const ext = extname(name)
    if (!mime[ext]) continue
    const body = readFileSync(join(out, name))
    files.set('/' + name.split(sep).join('/'), {
      body, type:mime[ext], gzip:['.webp','.jpg','.png'].includes(ext) ? null : gzipSync(body, {level:6})
    })
  }
  if (!files.has('/404.html')) throw Error('Missing export. Run pnpm build first.')
  if (phonePreview) {
    // Local viewer only. Leave the static export and test servers unchanged.
    const body = readFileSync(new URL('./phone.html',import.meta.url))
    files.set('/_preview/phone/index.html',{body, type:mime['.html']})
  }
  const transmit = slow ? limiter() : (res, body) => res.end(body)
  const server = createServer((req,res) => {
    const uri = req.url.split('?')[0]
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
    if (uri === '/me') return res.writeHead(308,{Location:'/me/'}).end()
    const file = files.get(uri.endsWith('/') ? uri+'index.html' : uri)
    const entry = file || files.get('/404.html')
    const compressed = entry.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
    const body = compressed ? entry.gzip : entry.body
    res.writeHead(file ? 200 : 404, {
      'Content-Type':entry.type, 'Content-Length':body.length, 'Vary':'Accept-Encoding',
      'Cache-Control':slow ? 'no-store' : 'no-cache',
      'X-Content-Type-Options':'nosniff',
      ...(compressed ? {'Content-Encoding':'gzip'} : {})
    })
    if (req.method === 'HEAD') return res.end()
    transmit(res,body)
  })
  await new Promise((resolve,reject) => server.once('error', reject).listen(port,'127.0.0.1',resolve))
  return {base:'http://127.0.0.1:'+server.address().port, server}
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const phonePreview = process.argv.includes('--phone')
  const port = Number(process.env.PORT || (phonePreview ? 3101 : 3100))
  const {base} = await start({port,phonePreview})
  console.log('椰猪之家  '+base+'/')
  if (phonePreview) console.log('手机预览  '+base+'/_preview/phone/')
}
