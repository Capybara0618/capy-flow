// Rebuild small review copies. Source PNGs remain unchanged.
const fs = require('node:fs')
const path = require('node:path')
// Resolve the local installation first, then the Node runtime's bundled packages.
const sharp = require(require.resolve('sharp', {paths: [__dirname, path.dirname(process.execPath), path.resolve(process.execPath, '../..')]}))
const root = path.resolve(__dirname, '..')
const out = path.join(root, 'character', 'previews')
const sources = [
  ...fs.readdirSync(path.join(root, 'character')).filter(s => /^\d+-.*\.png$/.test(s)).map(s => 'character/' + s),
  'phase-02/01-day-night.png', 'phase-02/13-mascot.png', 'phase-02/14-side-back.png'
]

async function build(only = []) {
  const selected = only.length ? sources.filter(src => only.includes(path.basename(src, '.png'))) : sources
  const names = new Set(selected.map(src => path.basename(src, '.png')))
  if (names.size !== selected.length || only.some(id => !names.has(id))) {
    throw new Error('请使用唯一的文件名，不含扩展名，例如 17-head-review')
  }
  fs.mkdirSync(out, {recursive: true})
  for (const src of selected) {
    const name = path.basename(src, '.png') + '.webp'
    const pipeline = sharp(path.join(root, src)).resize({
      width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true
    })
    let data
    for (const quality of [85, 78, 70, 60]) {
      data = await pipeline.clone().webp({quality}).toBuffer()
      if (data.length <= 300000) break
    }
    if (data.length > 300000) throw new Error('预览超出 300 KB，需调整尺寸 ' + name)
    const target = path.join(out, name)
    if (!fs.existsSync(target) || !data.equals(fs.readFileSync(target))) fs.writeFileSync(target, data)
    console.log(name, Math.ceil(data.length / 1000), 'KB')
  }
}
module.exports = {sharp, build, root, out, sources}
if (require.main === module) build(process.argv.slice(2)).catch(e => {console.error(e); process.exitCode = 1})
