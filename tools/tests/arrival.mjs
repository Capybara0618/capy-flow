// These tests require only the local QA site. Defer bundles, not the HTML or images.
import assert from 'node:assert/strict'
import {browser,setup,button,engine,finish,fits} from './browser.mjs'

try {
  for (const reducedMotion of ['reduce','no-preference']) {
    const ctx=await setup(390,844)
    const p=await ctx.newPage()
    await p.emulateMedia({reducedMotion})
    await p.addInitScript(()=>{
      window.firstTouches=[]
      document.addEventListener('capy:react',e=>window.firstTouches.push(e.detail))
    })
    let release
    const gate=new Promise(r=>{release=r})
    const chunks=/\/_next\/static\/.*\.js(\?|$)/
    await p.route(chunks,async r=>{await gate;await r.continue()})
    try {
      await p.goto('/?theme=night',{waitUntil:'commit'})
      await p.waitForFunction(()=>document.querySelector('#hero')?.naturalWidth>0)
      await p.locator('.listen-round').waitFor()
      assert.equal(await p.locator('meta[name=theme-color]').getAttribute('content'),'#1c1b19')
      assert.equal(await p.locator('html').getAttribute('data-player-ready'),null)
      await p.locator('.early-menu summary').click()
      assert.ok(await p.locator('.early-menu a[href="/writing/"]').isVisible())
      await p.locator('.early-menu summary').click()
      await p.locator('.stage').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)))
      const hero=await p.locator('#hero').boundingBox()
      await p.mouse.click(hero.x+hero.width*.34,hero.y+hero.height*.25)
      await p.locator('html[data-early-pat] .mascot-heart').waitFor({timeout:1500})
      await p.locator('.listen-round').click()
      await p.locator('#early-note').filter({hasText:'随身听正在准备…'}).waitFor({timeout:1500})
      assert.equal(await p.locator('audio').getAttribute('src'),null)
    } finally {release()}
    await p.waitForSelector('html[data-playing=true]')
    assert.equal(await p.locator('#early-note').textContent(),'')
    assert.equal(await p.locator('html').getAttribute('data-early-pat'),null)
    assert.deepEqual(await p.evaluate(()=>window.firstTouches),['sniff'],'首次轻触只交给水豚一次')
    await fits(p,'延迟脚本')
    await ctx.close()
    console.log('PASS',engine,reducedMotion,'慢脚本有主图与导航，首击只启动一次')
  }
  const ctx=await setup(320,660)
  const p=await ctx.newPage()
  await p.addInitScript(()=>{
    const native=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(name,...options){
      if(name.includes('webgl'))return null
      return native.call(this,name,...options)
    }
  })
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.goto('/?theme=day')
  await p.waitForSelector('.mascot-scene[data-awake=true]')
  assert.ok(await p.locator('.mascot-skin').isHidden())
  assert.equal(await p.locator('#hero').evaluate(el=>el.naturalWidth>0&&getComputedStyle(el).opacity==='1'),true)
  await button(p,'摸摸水豚').press('Enter')
  await p.locator('.capy-quip').waitFor()
  const art=await p.locator('#hero').getAttribute('src')
  await p.route('**/listening-21.*.webp',r=>r.abort())
  await p.setViewportSize({width:1220,height:800})
  await p.locator('.retry').waitFor()
  assert.equal(await p.locator('#hero').getAttribute('src'),art)
  assert.ok(await p.locator('#hero').evaluate(img=>img.naturalWidth>0))
  await p.unroute('**/listening-21.*.webp')
  await p.locator('.retry').click()
  await p.waitForFunction(()=>document.querySelector('#hero')?.currentSrc.includes('listening-21.'))
  console.log('PASS',engine,'禁用 WebGL 静态反馈、跨宽度换图失败保留、重试')
  const plain=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:640}})
  await plain.goto(new URL('/writing/',p.url()).href)
  await plain.locator('.early-menu summary').click()
  await plain.locator('.early-menu a[href="/listen/"]').click()
  assert.equal(new URL(plain.url()).pathname,'/listen/')
  await plain.close()
  console.log('PASS',engine,'无脚本手机可跨栏目导航')
  await finish()
} finally { await browser.close() }
