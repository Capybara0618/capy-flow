import {chromium,webkit} from 'playwright'
import {start} from './serve.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const dir = fileURLToPath(new URL('../../.cache/site/ui-'+Date.now()+'/', import.meta.url))
mkdirSync(dir,{recursive:true})
console.log(dir)
const {base,server} = await start()
const browser = process.argv.includes('--webkit') ? await webkit.launch() : await chromium.launch({channel:'msedge'})
console.log(browser.browserType().name(), browser.version())
try {
  const errors=[]
  const meta = async p => {
    const title = await p.title()
    assert.equal(await p.locator('meta[property="og:title"]').getAttribute('content'),title)
    assert.equal(await p.locator('meta[property="og:description"]').getAttribute('content'),
      await p.locator('meta[name=description]').getAttribute('content'))
    const canonical = p.locator('link[rel=canonical]')
    if (await canonical.count()) {
      const url = new URL(await canonical.getAttribute('href'))
      assert.equal(url.protocol,'https:')
      assert.equal(url.pathname,new URL(p.url()).pathname)
      assert.equal(await p.getAttribute('meta[property="og:url"]','content'),url.href)
      assert.equal(await p.getAttribute('meta[property="og:image"]','content'),url.origin + '/share.jpg')
      assert.equal(await p.locator('meta[name=robots]').count(),0)
    } else {
      assert.equal(await p.getAttribute('meta[name=robots]','content'),'noindex')
      assert.equal(await p.locator('meta[property="og:image"]').count(),0)
    }
  }
  for(const width of [390,1440,320,340,360,430,760,768,1280]){
    const phone=width<=760
    const p=await browser.newPage({
      viewport:{width,height:width===320?720:phone?844:900}, colorScheme:'light',
      isMobile:phone,hasTouch:phone,reducedMotion:'reduce'
    })
    p.setDefaultTimeout(4500)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    const check = async name=>{
      await p.waitForLoadState('load')
      await p.waitForTimeout(120)
      const data=await p.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect()
        return {
          width:document.documentElement.scrollWidth,
          gap:rect('.me').left-rect('.brand').right,
          hero:document.querySelector('#hero')?.offsetHeight,
          theme:document.documentElement.dataset.theme
        }
      })
      assert.equal(data.width,width)
      assert(data.gap>=20)
      if(name==='home') assert(data.hero>200)
      if([390,1440,320].includes(width))await p.screenshot({path:dir+width+'-'+name+'-'+data.theme+'.png',fullPage:true})
    }
    await p.goto(base)
    assert.equal(await p.title(),'椰猪之家')
    assert.equal(await p.getAttribute('.brand','aria-label'),'椰猪之家，回到首页')
    assert.match(await p.getAttribute('meta[name=description]','content'),/黄金椰猪.*椰猪之家/)
    await meta(p)
    await check('home')
    await p.focus('#pat')
    await p.keyboard.press('Enter')
    await p.waitForSelector('.spark')
    assert.equal(await p.locator('.spark').evaluate(e=>getComputedStyle(e).animationName),'none')
    const one=await p.locator('[role=status]').textContent()
    if(phone)await p.tap('#pat')
    else await p.keyboard.press('Space')
    assert.notEqual(await p.locator('[role=status]').textContent(),one)
    await p.focus('#theme')
    await p.keyboard.press('Space')
    await p.waitForSelector('[data-theme=night]')
    await check('home')
    await p.click('.intro')
    await p.waitForURL(base+'/me/')
    await p.waitForSelector('.portrait')
    // Next updates the document head after mounting the new page.
    await p.waitForFunction(()=>document.title==='我 · 椰猪之家')
    assert.equal(await p.title(),'我 · 椰猪之家')
    await meta(p)
    assert.equal(await p.getAttribute('footer a','href'),'https://github.com/Capybara0618')
    await check('me')
    await p.reload()
    assert.equal(await p.getAttribute('html','data-theme'),'night')
    await p.click('#theme')
    await p.waitForSelector('[data-theme=day]')
    await check('me')
    await p.click('.brand')
    await p.waitForSelector('#hero')
    await p.waitForFunction(()=>document.title==='椰猪之家')
    assert.equal(p.url(),base+'/')
    await meta(p)
    await p.emulateMedia({reducedMotion:'no-preference'})
    await p.click('#pat')
    assert.equal(await p.locator('.spark').evaluate(e=>getComputedStyle(e).animationName),'twinkle')
    await p.close()
    console.log('PASS',width)
  }
  const p=await browser.newPage({colorScheme:'dark'})
  await p.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw Error('unavailable')}})})
  assert.equal((await p.goto(base+'/missing/')).status(),404)
  assert.equal(await p.title(),'页面未找到 · 椰猪之家')
  assert.equal(await p.getAttribute('meta[name=robots]','content'),'noindex')
  await p.click('.missing a')
  await p.waitForSelector('#hero')
  assert.equal(await p.getAttribute('html','data-theme'),'night')
  await p.click('#theme')
  await p.waitForSelector('[data-theme=day]')
  const failure=await browser.newPage({viewport:{width:390,height:844},colorScheme:"light"})
  failure.setDefaultTimeout(5000)
  await failure.route("**/mobile-21.*.webp",route=>route.abort())
  await failure.goto(base)
  await failure.waitForSelector(".retry",{timeout:5000})
  await failure.unrouteAll()
  await failure.click(".retry")
  await failure.waitForFunction(()=>document.querySelector('#hero')?.naturalWidth>0)
  await failure.locator("#hero").evaluate(el=>el.decode())
  await failure.close()
  const plain = await browser.newPage({javaScriptEnabled:false})
  await plain.goto(base)
  await meta(plain)
  assert(await plain.locator('#hero').isVisible())
  await plain.click('.intro')
  await plain.waitForSelector('.portrait')
  await meta(plain)
  assert.deepEqual(errors,[])
  console.log('PASS 404, storage denied, hero failure and recovery, no JS')
} finally {await browser.close();server.close()}
