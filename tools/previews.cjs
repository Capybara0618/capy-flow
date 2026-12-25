// Rebuild small review copies. Source PNGs remain unchanged.
const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')
const root = path.resolve(__dirname, '..')
const out = path.join(root, 'character', 'previews')
const sources = [
  ...fs.readdirSync(path.join(root, 'character')).filter(s => /^\d+-.*\.png$/.test(s)).map(s => 'character/' + s),
  'phase-02/01-day-night.png', 'phase-02/13-mascot.png', 'phase-02/14-side-back.png'
]

async function build() {
  fs.mkdirSync(out, {recursive: true})
  for (const src of sources) {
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
    fs.writeFileSync(path.join(out, name), data)
    console.log(name, Math.ceil(data.length / 1000), 'KB')
  }
}
build().catch(e => {console.error(e); process.exitCode = 1})
