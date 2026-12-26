import assert from 'node:assert/strict'
import {finger} from './touch.mjs'
import {closedEye,closedDuringNuzzle} from './closed-eye.mjs'
import {browser,button,engine,setup,finish,fits,shot,sharp} from './browser.mjs'

const c=await setup(1366,880,true)
const p=await c.newPage()
p.setDefaultTimeout(14000)
const scene=p.locator('.listen-scene')
const surface=scene.locator('.room-pet')
const room=scene.locator('.room-plate')
const pet=scene.locator('.ls-pet')
const light=p.locator('.listen-actions button').nth(1)
const wait=async()=>{
  await p.locator('.listen-scene[data-awake=true]').waitFor()
  await p.waitForFunction(()=>[...document.querySelectorAll('.listen-scene img')].every(img=>img.complete&&img.naturalWidth))
}
await p.addInitScript(()=>{
  window.draws=0
  window.touches=[]
  const gl=window.WebGLRenderingContext?.prototype
  if(!gl)return
  const draw=gl.drawElements
  gl.drawElements=function(...args){
    if(this.canvas.classList.contains('room-pet'))window.draws++
    return draw.apply(this,args)
  }
})
const count=()=>p.evaluate(()=>window.draws)
const clip=async(x,y,w,h)=>{
  const b=await scene.boundingBox()
  return {x:Math.round(b.x+x*b.width),y:Math.round(b.y+y*b.height),
    width:Math.round(b.width*w),height:Math.round(b.height*h)}
}
const pixels=async clip=>sharp(await p.screenshot({clip})).removeAlpha().raw().toBuffer()
const face=async()=>sharp(await p.screenshot({clip:await clip(.46,.19,.076,.132)})).stats()
try{
  await p.goto('/listen/')
  await room.waitFor()
  await scene.evaluate(el=>el.addEventListener('capy:sofa',e=>window.touches.push(e.detail.what)))
  assert.equal(await count(),0)
  await pet.focus()
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Space')
  await scene.locator('.listen-bubble').waitFor()
  assert.ok(await surface.isHidden())
  assert.equal(await p.locator('audio').getAttribute('src'),null)
  console.log('PASS',engine,'减少动效时保留回复，不加载音乐')
  await p.keyboard.press('Escape')
  await pet.evaluate(el=>el.blur())
  await p.emulateMedia({reducedMotion:'no-preference'})
  await wait()
  const gl=await surface.isVisible()
  if(process.argv.includes('--require-gl'))assert.ok(gl,'沙发画布没有显示')
  // A lamp fade and the keyboard focus ring both reach the cassette.
  // Compare the same settled lighting and focus in the two samples.
  await p.locator('.listen-air').evaluate(el=>Promise.allSettled(el.getAnimations().filter(
    a=>a.effect.getComputedTiming().iterations!==Infinity).map(a=>a.finished)))
  const deck=await clip(.61,.602,.10,.114)
  const fixed=await pixels(deck)
  const nose=await clip(.378,.215,.058,.111)
  const rest=await pixels(nose)
  const b=await scene.boundingBox()
  await p.mouse.click(b.x+b.width*.404,b.y+b.height*.285)
  await p.mouse.move(b.x+16,b.y+b.height+15)
  await p.waitForTimeout(250)
  if(gl){
    await closedEye(p,true)
    assert.ok(!rest.equals(await pixels(nose)),'轻触鼻尖时应该嗅一下')
    const after=await pixels(deck)
    assert.equal(after.filter((n,i)=>n!==fixed[i]).length,0,'随身听机身不能跟着动')
  }
  assert.equal((await p.evaluate(()=>window.touches)).at(-1),'sniff')
  await p.mouse.click(b.x+b.width*.619,b.y+b.height*.356)
  assert.equal((await p.evaluate(()=>window.touches)).at(-1),'cup')
  const warm=await face()
  if(gl)await closedDuringNuzzle(p,true)
  await light.click()
  await wait()
  await p.waitForTimeout(370)
  const cold=await face()
  if(gl)await closedDuringNuzzle(p,true)
  assert.ok(warm.channels[0].mean>cold.channels[0].mean+24,'灯光与水豚没有一起切换')
  console.log('PASS',engine,'鼻尖、耳机及固定播放器，双色光照',gl?'动态表面':'静态回退')
  for(const sky of ['rain','dusk','sun','room']){
    await p.locator('.listen-actions button').first().click()
    await p.locator('#listen-popup[open]').waitFor()
    await p.locator('.listen-scene[data-awake=false]').waitFor()
    const paused=await count()
    await p.waitForTimeout(110)
    assert.equal(await count(),paused)
    await p.locator('.listen-skies [data-sky='+sky+']').click()
    await wait()
    assert.equal(await scene.getAttribute('data-sky'),sky)
    assert.equal(await scene.locator('.room-shadow').count(),Number(sky==='rain'||sky==='dusk'))
    if(gl)await p.waitForFunction(n=>window.draws>n,paused)
    if(sky==='rain')await shot(p,'sofa-rain')
  }
  await light.click()
  await p.setViewportSize({width:320,height:670})
  await wait()
  await fits(p,'手机听歌房')
  const small=await scene.boundingBox()
  const touch=await finger(p)
  const x=small.x+small.width*.48,y=small.y+small.height*.24
  await p.touchscreen.tap(small.x+small.width*.328,small.y+small.height*.75)
  assert.equal((await p.evaluate(()=>window.touches)).at(-1),'toe')
  await touch.start(x,y)
  for(const offset of [12,25,34,14,-18,-25,12])await touch.move(x+offset,y+1)
  await touch.end()
  assert.deepEqual((await p.evaluate(()=>window.touches)).slice(-2),['lean','purr'])
  await scene.locator('.listen-bubble').waitFor()
  assert.ok(await scene.locator('.listen-bubble').innerText())
  assert.equal(await p.locator('dialog[open]').count(),0)
  await p.keyboard.press('Escape')
  await scene.locator('.listen-bubble').waitFor({state:'hidden'})
  await button(p,'水豚').focus()
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  assert.equal((await p.evaluate(()=>window.touches)).at(-1),'sniff')
  await p.keyboard.press('ArrowRight')
  assert.equal((await p.evaluate(()=>window.touches)).at(-1),'purr')
  console.log('PASS',engine,'320 实际脚尖、往返轻抚、键盘和提示收起')
  await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight))
  await p.locator('.listen-scene[data-awake=false]').waitFor()
  const frozen=await count()
  await p.waitForTimeout(230)
  assert.equal(await count(),frozen)
  await p.evaluate(()=>scrollTo(0,0))
  await wait()
  if(gl)await p.waitForFunction(n=>window.draws>n,frozen)
  await p.emulateMedia({reducedMotion:'reduce'})
  await surface.waitFor({state:'hidden'})
  assert.ok(await room.isVisible())
  console.log('PASS',engine,'四种窗景、遮挡与离屏停绘、恢复、320、静态切换')
  await finish()
}finally{await browser.close()}
