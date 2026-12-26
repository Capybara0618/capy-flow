// Capture the actual homepage artwork without the interactive controls.
import {chromium} from 'playwright'
import sharp from 'sharp'
import {start} from './serve.mjs'
import {fileURLToPath} from 'node:url'

const dest = name => fileURLToPath(new URL('../public/' + name, import.meta.url))
const {base,server} = await start()
const browser = await chromium.launch({channel:'msedge'})
try {
  const page = await browser.newPage({viewport:{width:1200,height:630},colorScheme:'light'})
  await page.goto(base + '/?theme=day')
  await page.locator('#hero').evaluate(el=>el.decode())
  await page.addStyleTag({content:`
    .me, #theme, .intro {display:none}
    header {height:132px;justify-content:center}
    .brand {width:228px;height:64px;margin:0 0 8px}
    .hello {margin-top:8px}
  `})
  await page.waitForLoadState('networkidle')
  await page.screenshot({path:dest('share.jpg'),type:'jpeg',quality:93})
  const avatar = await sharp(dest('icon.svg'),{density:432}).resize(148).png().toBuffer()
  await sharp({create:{width:180,height:180,channels:3,background:'#fcfaf6'}})
    .composite([{input:avatar}]).removeAlpha().png().toFile(dest('apple-touch-icon.png'))
} finally {
  await browser.close()
  server.close()
}
