import {readFileSync,writeFileSync} from 'node:fs'

// Use the actual exported canonical URLs, including builds configured via .env.
const urls = ['out/index.html', 'out/me/index.html'].map(file =>
  readFileSync(file, 'utf8').match(/<link rel="canonical" href="([^"]+)"/)?.[1])
const [home,me] = urls
if (!home && !me) {
  writeFileSync('out/robots.txt', 'User-agent: *\nDisallow: /\n')
  console.log('Local preview, no public origin or sitemap.')
} else {
  if (!home?.startsWith('https://') || me !== home + 'me/') throw Error('Check exported canonical URLs')
  writeFileSync('out/robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + home + 'sitemap.xml\n')
  writeFileSync('out/sitemap.xml', [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(url => '  <url><loc>' + url + '</loc></url>'),
    '</urlset>\n',
  ].join('\n'))
}
