import assert from 'node:assert/strict'
import {browser,button,engine,finish,fits,setup,shot} from './browser.mjs'

const c=await setup(1280,800)
const p=await c.newPage()
p.setDefaultTimeout(12000)
await p.emulateMedia({reducedMotion:'no-preference'})
await p.addInitScript(()=>{
  window.drops=0
  document.addEventListener('animationstart',event=>{
    if(event.animationName==='capy-drop')window.drops++
  })
})
const talk=async()=>{
  const r=await p.locator('#hero').boundingBox()
  await p.mouse.click(r.x+r.width*.33,r.y+r.height*.25)
  await p.waitForFunction(()=>document.querySelector('.capy-quip')?.textContent)
}
const stage=p.locator('.stage')
const bubble=p.locator('.capy-quip')
try{
  await p.goto('/?theme=day')
  await p.locator('.mascot-scene[data-awake=true]').waitFor()
  assert.equal(await p.evaluate(()=>window.drops),1)
  assert.equal(await stage.getAttribute('data-landing'),null)
  await talk()
  const line=await bubble.textContent()
  assert.ok(line)
  await p.waitForTimeout(690)
  await talk()
  assert.notEqual(await bubble.textContent(),line)
  await p.keyboard.press('Escape')
  assert.equal(await bubble.isVisible(),false)
  console.log('PASS',engine,'首访落座、动作台词、重复摸鼻、Esc 收起')
  const route='**/_next/data/**/writing.json*'
  let release
  const gate=new Promise(resolve=>{release=resolve})
  await p.route(route,async req=>{await gate;await req.continue()})
  try{
    await p.locator('.reader-nav a[href="/writing/"]').click()
    await p.getByText('正在打开写作…').waitFor()
    assert.ok(await p.locator('.home[aria-busy=true]').isVisible())
    assert.ok(await p.locator('.listen-round').isEnabled())
    await fits(p,'慢速切页')
  }finally{release()}
  await p.locator('.archive').waitFor()
  await p.unroute(route)
  await p.locator('.page-ribbon[data-loading]').waitFor({state:'detached'})
  assert.equal(await p.locator('.page-ribbon span').textContent(),'')
  // Simulate a partial public feed without taking down the isolated API.
  let injected=false
  await p.route('**/_next/data/**/index.json*',async req=>{
    const reply=await req.fetch()
    const data=await reply.json()
    data.pageProps.incomplete=true
    injected=true
    await req.fulfill({response:reply,json:data})
  },{times:1})
  await p.locator('header .brand').click()
  await p.locator('.mascot-scene[data-awake=true]').waitFor()
  assert.equal(await p.evaluate(()=>window.drops),1,'站内返回不重复入场')
  assert.equal(injected,true)
  await p.locator('.front-retry button').click()
  await p.locator('.front-retry').waitFor({state:'detached'})
  assert.equal(await p.evaluate(()=>window.drops),1,'重试不重播')
  console.log('PASS',engine,'延迟请求有说明、旧页面仍可操作、返回不重播')
  for(const width of [320,390,768]){
    await p.setViewportSize({width,height:760})
    await p.goto('/?theme=night')
    await p.locator('.mascot-scene[data-awake=true]').waitFor()
    const play=p.locator('.listen-round')
    const before=await play.boundingBox()
    await talk()
    await fits(p,'窄屏台词 '+width)
    const after=await play.boundingBox()
    assert.ok(Math.abs(after.y-before.y)<1)
    const bounds=await bubble.boundingBox()
    assert.ok(bounds.x>0&&bounds.x+bounds.width<width)
    if(width===320)await shot(p,'welcome-320')
    await p.evaluate(()=>window.scrollTo(0,260))
    await bubble.waitFor({state:'hidden'})
  }
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.goto('/?theme=day')
  await button(p,'摸摸水豚').waitFor()
  await talk()
  assert.equal(await p.evaluate(()=>window.drops),0)
  assert.equal(await bubble.evaluate(el=>getComputedStyle(el).animationName),'none')
  assert.equal(await p.locator('audio').getAttribute('src'),null)
  console.log('PASS',engine,'移动端台词不挤播放器、滚动收起、减少动态、无自动播放')
  await finish()
}finally{await browser.close()}
