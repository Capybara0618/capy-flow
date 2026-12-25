// One small contact sheet for a fresh review. Never opens the original PNGs.
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const {sharp, root, out, sources} = require('./previews.cjs')

async function run() {
  const args = process.argv.slice(2)
  const brief = fs.readFileSync(path.join(root, 'memory/CURRENT.md'), 'utf8').split(/^## /m).slice(0, 2).join('## ').trim()
  const refs = [...brief.matchAll(/\(\.\.\/character\/previews\/([\w-]+)\.webp\)/g)].map(m => m[1])
  const names = [...new Set(args.length ? args : refs)]
  if (names.length > 3 || !names.length) throw new Error('请选择 1 至 3 张预览，例如 node tools/review.cjs 17-head-review 04-seated')
  const rows = []
  for (const name of names) {
    const src = sources.find(f => path.basename(f, '.png') === name)
    if (!src) throw new Error('未找到图稿 ' + name)
    const preview = path.join(out, name + '.webp')
    if (!fs.existsSync(preview)) throw new Error('请先运行 node tools/previews.cjs ' + name)
    const {data, info} = await sharp(preview).resize({
      width: 1080, height: 420, fit: 'inside', withoutEnlargement: true
    }).png().toBuffer({resolveWithObject: true})
    rows.push({data, info, src})
  }
  const width = Math.max(...rows.map(r => r.info.width))
  let height = 0
  const layers = rows.map(({data, info}, i) => {
    if (i) height += 6
    const top = height
    height += info.height
    return {input: data, left: Math.floor((width - info.width) / 2), top}
  })
  const board = sharp({create: {width, height, channels: 3, background: '#f5f2ed'}}).composite(layers)
  let data
  for (const quality of [83, 72, 58, 44]) {
    data = await board.clone().webp({quality}).toBuffer()
    if (data.length <= 120000) break
  }
  if (data.length > 120000) throw new Error('超过 120 KB，请减少对照图数量')
  const dest = path.join(root, '.cache', 'review', names.join('_') + '.webp')
  fs.mkdirSync(path.dirname(dest), {recursive: true})
  if (!fs.existsSync(dest) || !fs.readFileSync(dest).equals(data)) fs.writeFileSync(dest, data)
  const status = execFileSync('git', ['status','-sb','--untracked-files=normal'], {cwd: root, encoding:'utf8'}).trim().split('\n')
  console.log(status[0], '变更条目', status.length - 1)
  console.log(brief)
  console.log('从上到下对应原件', rows.map(row => row.src).join(' / '))
  console.log('本轮只需查看这张对照图', data.length, 'bytes')
  console.log(dest)
}
run().catch(e => {console.error(e.message); process.exitCode = 1})
