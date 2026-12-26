import {start} from './serve.mjs'
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'

const {server,base}=await start()
const b=process.argv.includes('--webkit') ? await webkit.launch() : await chromium.launch({channel:'msedge'})
try {
  const errors=[]
  for(const [width,scale] of [[320,2],[390,3],[1440,1]]){
    const srcs=[]
    const freshNight = async () => {
      const page=await b.newPage({viewport:{width,height:900},deviceScaleFactor:scale,isMobile:width<760,colorScheme:'light'})
      page.setDefaultTimeout(5000)
      page.on('pageerror',e=>errors.push(e.message))
      page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('.webp'))srcs.push(r.url())})
      await page.goto(base+'/?theme=night')
      await page.locator('#hero').evaluate(i=>i.decode())
      return page
    }
    let p=await freshNight()
    const theme=()=>p.getAttribute('html','data-theme')
    const art=()=>p.locator('#hero').evaluate(img=>img.currentSrc)
    const geometry=()=>p.evaluate(()=>['.stage','#hero','.hello','.intro'].map(s=>{
      const r=document.querySelector(s).getBoundingClientRect()
      return [r.x,r.y,r.width,r.height]
    }))
    const light=width===320?'mobile-21.':'listening-21.'
    const dark=width===320?'mobile-night21.':'large-night21.'
    assert.equal(srcs.length,1)
    assert((await art()).includes(dark))
    const before=await geometry()
    const pattern='**/'+light+'*.webp'
    await p.route(pattern,async r=>{await wait(850);await r.continue().catch(()=>{})})
    await p.click('#theme')
    await p.waitForSelector('[aria-busy=true]')
    assert.equal(await theme(),'night')
    assert((await art()).includes(dark))
    await p.click('#theme')
    await wait(950)
    assert.equal(await theme(),'night')
    // A completed but cancelled image may be in WebKit's memory cache.
    // Start a fresh context so the failure case really makes a request.
    await p.close()
    p=await freshNight()
    await p.route(pattern,r=>r.abort())
    await p.click('#theme')
    await p.waitForSelector('.retry')
    assert.equal(await theme(),'night')
    assert((await art()).includes(dark))
    await p.unrouteAll()
    await p.click('.retry')
    await p.waitForSelector('html[data-theme=day]')
    assert((await art()).includes(light))
    assert.deepEqual(await geometry(),before)
    await p.click('#theme')
    await p.waitForSelector('html[data-theme=night]')
    assert.deepEqual(await geometry(),before)
    await p.goto(base+'/')
    assert.equal(await theme(),'night')
    if (width===320) {
      for (const [w,h,expected] of [[844,390,'large-night21.'],[320,720,dark]]) {
        await p.setViewportSize({width:w,height:h})
        await p.waitForFunction(name=>document.querySelector('#hero')?.currentSrc.includes(name),expected)
        await p.locator('#hero').evaluate(i=>i.decode())
        assert.equal(await theme(),'night')
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w)
      }
    }
    await p.close()
    console.log(width,scale,'PASS cold selection, cancellation, failed swap, retry, layout, saved mode')
  }
  assert.deepEqual(errors,[])
} finally {await b.close(); server.close()}
