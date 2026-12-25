// Validate the working tree against tracked names, including case on Windows.
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
process.chdir(path.resolve(__dirname, '..'))
// During design reviews include new files without changing the Git index.
const working = process.argv.includes('--worktree')
const flags = working ? ['--cached', '--others', '--exclude-standard'] : ['--cached']
const files = new Set(execFileSync('git', ['ls-files', '-z', ...flags], {encoding: 'utf8'}).split('\0').filter(Boolean))
let links = 0, previews = 0
const errors = new Set()

function check(file, raw) {
  const ref = raw.split(/[?#]/, 1)[0]
  if (!ref || /^(?:[a-z]+:|\/\/)/i.test(ref)) return
  const target = path.posix.join(path.posix.dirname(file), decodeURIComponent(ref))
  links++
  if (!files.has(target)) errors.add(file + ' → ' + target)
}

for (const file of files) {
  if (!fs.existsSync(file)) {
    errors.add('工作区缺少 ' + file)
    continue
  }
  if (/^character\/\d+-.*\.png$/.test(file)) {
    check(file, 'previews/' + path.basename(file, '.png') + '.webp')
  }
  if (/^character\/previews\/.*\.webp$/.test(file)) {
    previews++
    const data = fs.readFileSync(file)
    if (data.length > 300000 || data.toString('ascii', 8, 12) !== 'WEBP') errors.add('预览异常 ' + file)
  }
  if (!/\.(md|html|css)$/.test(file)) continue
  const text = fs.readFileSync(file, 'utf8').replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1')
  if (file.endsWith('.md')) {
    for (const m of text.matchAll(/\]\(([^\s)]+)\)/g)) check(file, m[1])
  } else {
    for (const m of text.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) check(file, m[1])
    for (const m of text.matchAll(/url\(\s*["']?([^"'()\s]+)["']?\s*\)/gi)) check(file, m[1])
  }
}
console.log(`已检查 ${files.size} 个${working ? '工作区' : '跟踪'}文件，${links} 处本地引用，${previews} 张角色预览。`)
if (errors.size) {
  console.error([...errors].join('\n'))
  process.exitCode = 1
}
