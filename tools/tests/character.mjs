import assert from 'node:assert/strict'
import {browser,button,engine,setup,finish,fits,shot} from './browser.mjs'
import {finger} from './touch.mjs'

const c=await setup(390,844,true)
const p=await c.newPage()
p.setDefaultTimeout(14000)
await p.emulateMedia({reducedMotion:'no-preference'})
await p.addInitScript(()=>{
  window.actions=[]
  window.draws=0
  document.addEventListener('capy:react',event=>window.actions.push(event.detail))
  const gl=window.WebGLRenderingContext?.prototype
  if(!gl)return
  const draw=gl.drawElements
  gl.drawElements=function(...args){
    if(this.canvas.classList.contains('mascot-skin'))window.draws++
    return draw.apply(this,args)
  }
})
const touch=await finger(p)
const hero=p.locator('#hero')
const scene=p.locator('.mascot-scene')
const hit=p.locator('#pat')
const wait=()=>p.locator('.mascot-scene[data-awake=true]').waitFor()
const acts=()=>p.evaluate(()=>window.actions)
const frames=()=>p.evaluate(()=>window.draws)
try{
  await p.goto('/?theme=day')
  await wait()
  const r=await hero.boundingBox()
  const x=Math.round(r.x+r.width*.47),y=Math.round(r.y+r.height*.265)
  const deck=p.locator('.listen-round')
  const top=(await deck.boundingBox()).y
  await touch.start(x,y)
  assert.ok(await p.locator('.mascot-scene[data-touch]').count(),'按下应立即标记触点')
  for(const offset of [13,28,42,29,8,-14,-32,2,25])await touch.move(x+offset,y+1)
  assert.equal(await scene.getAttribute('data-action'),'purr')
  await shot(p,'scratch')
  await touch.end()
  assert.deepEqual(await acts(),['lean','purr'])
  assert.equal(await scene.getAttribute('data-touch'),null)
  assert.ok(Math.abs((await deck.boundingBox()).y-top)<1)
  assert.equal(await p.locator('audio').getAttribute('src'),null)
  await p.keyboard.press('Escape')
  await p.locator('.capy-quip').waitFor({state:'hidden'})
  console.log('PASS',engine,'抚摸往返只奖励一次、无补发轻触、无音频和位移')
  if(engine==='edge'){
    await touch.start(x,y)
    await touch.cancel()
    await p.waitForTimeout(440)
    assert.equal(await scene.getAttribute('data-touch'),null)
    assert.equal((await acts()).length,2)
    // Wait for native momentum to end before resetting the viewport. A fast
    // fling can outlive a fixed delay, particularly on a busy compositor.
    await p.evaluate(()=>document.addEventListener('scrollend',()=>{window.atRest=true},{once:true}))
    await touch.drag(x,y,1,-125)
    await p.waitForFunction(()=>scrollY>12&&window.atRest)
    assert.equal((await acts()).length,2)
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
    await p.waitForFunction(()=>scrollY===0)
    await wait()
    console.log('PASS',engine,'原生触摸取消和竖滑不触发抚摸')
  }
  await p.touchscreen.tap(r.x+r.width*.337,r.y+r.height*.244)
  assert.equal((await acts()).at(-1),'sniff')
  assert.equal((await acts()).length,3)
  await p.waitForTimeout(210)
  await shot(p,'sniff')
  await button(p,'探索菜单').tap()
  await p.locator('#explore[open]').waitFor()
  await p.locator('.mascot-scene[data-awake=false]').waitFor()
  const paused=await frames()
  await p.waitForTimeout(390)
  assert.equal(await frames(),paused)
  await p.keyboard.press('Escape')
  await wait()
  if(paused)await p.waitForFunction(n=>window.draws>n,paused)
  console.log('PASS',engine,'触摸轻点只处理一次，弹层遮挡时停绘、关闭后恢复')
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.setViewportSize({width:320,height:620})
  await hit.focus()
  await p.keyboard.press('ArrowDown')
  assert.equal(await p.locator('.mascot-touch').evaluate(el=>getComputedStyle(el).opacity),'1')
  await p.keyboard.press('ArrowRight')
  assert.equal((await acts()).at(-1),'purr')
  assert.ok(await p.locator('.mascot-skin').isHidden())
  assert.equal(await p.locator('.mascot-joy').evaluate(el=>getComputedStyle(el).animationName),'none')
  await fits(p,'320 键盘抚摸')
  await p.keyboard.press('Tab')
  assert.equal(await scene.getAttribute('data-keyspot'),null)
  console.log('PASS',engine,'键盘提示点、左右键抚摸、窄屏和减少动效')
  await finish()
}finally{await browser.close()}
