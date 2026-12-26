import assert from 'node:assert/strict'
import {browser,engine,finish,setup} from './browser.mjs'

const c=await setup(1280,780)
const p=await c.newPage()
p.setDefaultTimeout(16000)
const warnings=[]
p.on('console',m=>{if(/too many active webgl contexts/i.test(m.text()))warnings.push(m.text())})
await p.emulateMedia({reducedMotion:'no-preference'})
await p.addInitScript(()=>{
  window.paintCount=0
  window.detached=0
  const gl=window.WebGLRenderingContext?.prototype
  if(!gl)return
  const draw=gl.drawElements
  gl.drawElements=function(...args){
    if(this.canvas.matches('.mascot-skin,.room-pet')){
      if(!this.canvas.isConnected)window.detached++
      window.paintCount++
    }
    return draw.apply(this,args)
  }
})
const home='.mascot-skin',sofa='.room-pet'
const wait=async selector=>{
  await p.locator(selector===home?'.mascot-scene[data-awake=true]':'.listen-scene[data-awake=true]').waitFor()
  if(process.argv.includes('--require-gl'))await p.locator(selector+':not([hidden])').waitFor()
}
async function lose(selector){
  const canvas=p.locator(selector)
  if(!await canvas.isVisible())return
  const supported=await canvas.evaluate(el=>{
    const ext=el.getContext('webgl')?.getExtension('WEBGL_lose_context')
    if(!ext)return false
    window.restoreSurface=()=>ext.restoreContext()
    ext.loseContext()
    return true
  })
  if(!supported)return
  await canvas.waitFor({state:'hidden'})
  const art=p.locator(selector===home?'#hero':'.room-plate')
  assert.ok(await art.evaluate(img=>img.naturalWidth>0&&getComputedStyle(img).opacity==='1'))
  const frozen=await p.evaluate(()=>window.paintCount)
  await p.waitForTimeout(160)
  assert.equal(await p.evaluate(()=>window.paintCount),frozen)
  await p.evaluate(()=>{window.restoreSurface();delete window.restoreSurface})
  await canvas.waitFor()
  await p.waitForFunction(n=>window.paintCount>n,frozen)
  console.log('PASS',engine,selector,'图形上下文丢失时显示原图，恢复后继续绘制')
}

try{
  await p.goto('/?theme=day')
  await wait(home)
  await lose(home)
  // Headless windows can keep all tabs visible. Exercise the same lifecycle
  // listener deterministically, without claiming an OS suspension test.
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await p.locator('.mascot-scene[data-awake=false]').waitFor()
  const frozen=await p.evaluate(()=>window.paintCount)
  await p.waitForTimeout(240)
  assert.equal(await p.evaluate(()=>window.paintCount),frozen)
  await p.evaluate(()=>{
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await wait(home)
  await p.locator('.listen-round').click()
  await p.waitForSelector('html[data-playing=true]')
  await p.locator('audio').evaluate(el=>{el.dataset.identity='original'})
  for(let i=0;i<5;i++){
    await p.locator('.reader-nav a[href="/listen/"]').click()
    await wait(sofa)
    if(i===0)await lose(sofa)
    await p.locator('header .brand').click()
    await wait(home)
    assert.equal(await p.locator('audio').getAttribute('data-identity'),'original')
    assert.equal(await p.locator('canvas.mascot-skin,canvas.room-pet').count(),1)
  }
  assert.deepEqual(warnings,[])
  assert.equal(await p.evaluate(()=>window.detached),0,'离页后的画布不能再绘制')
  assert.ok(await p.locator('audio').evaluate(el=>!el.paused&&el.currentTime>0))
  console.log('PASS',engine,'模拟页面隐藏与恢复、连续切页十次、旧画布零绘制、不中断音乐')
  await finish()
}finally{await browser.close()}
