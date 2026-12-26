// Check the files Git would share. Use --worktree before staging.
const {execFileSync} = require('node:child_process')
const {existsSync, lstatSync, readFileSync} = require('node:fs')
const {posix, resolve} = require('node:path')

process.chdir(resolve(__dirname, '..'))
const worktree = process.argv.includes('--worktree')
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'})
const all = git('ls-files', '-z', '--cached', ...(worktree ? ['--others', '--exclude-standard'] : []))
const files = new Set(all.split('\0').filter(name => name && (!worktree || existsSync(name))))
const errors = []
const excluded = [
  /(^|\/)(?:private|drafts|backups|filing|node_modules|\.cache|\.next(?:-studio)?|__pycache__|\.git)(\/|$)/i,
  /^(?:deploy\/(?:packages|runtime)|frontend\/out|backend\/target)\//i,
  /(^|\/)(?:\.env(?!\.example$)(?:\..*)?|作者登录码\.txt|postmaster\.pid)$/i,
  /\.(?:pem|key|p12|pfx|local|log|db|sqlite\d*|dump|bak|zip|7z|tar|gz|ttf|otf|woff2?|blend\d*)$/i
]

for (const name of ['README.md', 'frontend/package.json', 'frontend/pnpm-lock.yaml',
                    'backend/pom.xml', 'deploy/compose.yaml', 'docs/development.md']) {
  if (!files.has(name)) errors.push('缺少入口 ' + name)
}
for (const name of files) {
  if (excluded.some(pattern => pattern.test(name))) errors.push('请移出公开目录 ' + name)
  if (worktree && !lstatSync(name).isFile()) {
    errors.push('请检查文件类型 ' + name)
    continue
  }
  if (!name.endsWith('.md')) continue
  const markdown = worktree ? readFileSync(name, 'utf8') : git('show', ':' + name)
  for (const [, link] of markdown.matchAll(/\[[^\]\n]*\]\(([^)\s]+)\)/g)) {
    if (/^(?:https?:|mailto:|#)/.test(link)) continue
    const path = posix.join(posix.dirname(name), decodeURI(link.split('#')[0]))
    const dir = path.replace(/\/$/, '') + '/'
    if (!files.has(path) && ![...files].some(file => file.startsWith(dir))) {
      errors.push(name + ' 中的链接指向不存在的文件 ' + link)
    }
  }
}
if (!worktree) {
  for (const record of git('ls-files', '--stage', '-z').split('\0')) {
    if (record && !/^100(?:644|755) [0-9a-f]+ 0\t/.test(record)) {
      errors.push('请检查暂存文件类型或冲突 ' + record.split('\t')[1])
    }
  }
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log('PASS', worktree ? '工作区' : '暂存区', files.size, '个文件，公开范围和文档链接检查通过')
}
