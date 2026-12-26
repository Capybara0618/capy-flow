import assert from 'node:assert/strict'
import {closedEye,closedDuringNuzzle} from './closed-eye.mjs'
import {browser,engine,finish,fits,setup,shot,sharp} from './browser.mjs'

const context=await setup(1440,840)
const p=await context.newPage()
const scene=p.locator('.mascot-scene')
const hero=p.locator('#hero')
const button=p.locator('#pat')
const hardware=p.locator('.listen-hardware')
const mode=async value=>p.emulateMedia({reducedMotion:value})
await p.addInitScript(()=>{
  window.reactions=[]
  window.earlyFrames=0
  window.mascotFrames=0
  document.addEventListener('capy:react',e=>window.reactions.push(e.detail))
  if(typeof WebGLRenderingContext==='undefined')return
  const proto=WebGLRenderingContext.prototype
  const draw=proto.drawElements
  proto.drawElements=function(...args){
    if(this.canvas.classList?.contains('mascot-skin')){
      if(this.canvas.closest('.stage[data-landing]'))window.earlyFrames++
      window.mascotFrames++
    }
    return draw.apply(this,args)
  }
})
const frames=()=>p.evaluate(()=>window.mascotFrames)
async function point(x,y){
  const b=await hero.boundingBox()
  assert.ok(b)
  return [b.x+b.width*x/1254,b.y+b.height*y/1254]
}
async function touch(x,y,expected){
  await p.mouse.click(...await point(x,y))
  assert.equal(await scene.getAttribute('data-action'),expected)
}
async function align(){
  const a=await scene.boundingBox(),b=await hero.boundingBox()
  for(const key of ['x','y','width','height'])assert.ok(Math.abs(a[key]-b[key])<1,key+' 未对齐')
  await fits(p,'水豚')
}
try{
  await p.goto('/?theme=day')
  await button.waitFor()
  await hero.evaluate(img=>img.decode())
  await align()
  assert.equal(await frames(),0,'减少动态时不应初始化连续绘制')
  await button.focus()
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  assert.equal(await scene.getAttribute('data-action'),'sniff')
  assert.equal(await p.locator('.mascot-skin').isVisible(),false)
  assert.equal(await p.locator('.mascot-wisp').evaluate(el=>getComputedStyle(el).animationName),'none')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Space')
  assert.equal(await scene.getAttribute('data-action'),'ear')
  assert.deepEqual(await p.evaluate(()=>window.reactions),['sniff','ear'])
  await button.press('Home')
  await mode('no-preference')
  await p.locator('.mascot-scene[data-awake=true]').waitFor()
  const gl=await p.locator('.mascot-skin').isVisible()
  console.log('PASS',engine,'键盘、减少动效、布局对齐',gl?'三维关节':'静态回退')
  if(process.argv.includes('--require-gl'))assert.ok(gl,'当前验收环境必须启用水豚动态画布')
  if(gl){
    const photo=await hero.boundingBox()
    const clip={x:Math.floor(photo.x+photo.width*.32),y:Math.floor(photo.y+photo.height*.44),
      width:Math.round(photo.width*.28),height:Math.round(photo.height*.16)}
    const before=await p.screenshot({clip})
    await p.waitForTimeout(920)
    assert.notDeepEqual(await p.screenshot({clip}),before,'胸腹应有呼吸')
    assert.ok(await frames()>1)
    await touch(764,153,'ear')
    await p.waitForTimeout(225)
    await closedEye(p)
    await closedDuringNuzzle(p)
  }
  await p.mouse.move(...await point(605,232))
  await p.mouse.down()
  await p.locator('.mascot-scene[data-action=lean]').waitFor()
  await p.mouse.move(...await point(679,228),{steps:3})
  await p.mouse.up()
  assert.equal(await scene.getAttribute('data-action'),'lean')
  await touch(864,311,'cup')
  await touch(510,629,'paw')
  assert.equal(await p.locator('audio').first().evaluate(el=>el.paused),true)
  await hardware.click()
  await p.waitForSelector('html[data-playing=true]')
  const hub=p.locator('.mascot-hub').first()
  await hub.waitFor()
  const transform=()=>hub.evaluate(el=>getComputedStyle(el).transform)
  const t=await transform()
  await touch(764,153,'ear')
  await p.waitForTimeout(265)
  assert.notEqual(await transform(),t)
  assert.equal(await p.locator('audio').first().evaluate(el=>el.paused),false)
  await shot(p,'mascot-listening')
  await hardware.click()
  await p.waitForSelector('html[data-playing=false]')
  // WebKit can report a non-empty SVG child box while its parent is hidden.
  assert.equal(await p.locator('.mascot-spools').evaluate(el=>getComputedStyle(el).display),'none')
  assert.equal(await hub.evaluate(el=>getComputedStyle(el).animationName),'none')
  await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
  await p.waitForFunction(()=>document.querySelector('.stage').getBoundingClientRect().bottom<=0)
  await p.locator('.mascot-scene[data-awake=false]').waitFor()
  const paused=await frames()
  await p.waitForTimeout(180)
  assert.equal(await frames(),paused,'离屏期间仍在提交绘制')
  await p.evaluate(()=>scrollTo(0,0))
  await p.locator('.mascot-scene[data-awake=true]').waitFor()
  console.log('PASS',engine,'长按、播放器独立、双轴和离屏休眠')
  for (const width of [390,320,768]){
    await p.setViewportSize({width,height:740})
    await p.goto('/?theme=night')
    await p.locator('.mascot-scene[data-awake=true]').waitFor()
    await hero.evaluate(img=>img.decode())
    await align()
    assert.equal(await p.evaluate(()=>window.earlyFrames),0,'入场动作期间应保留原画')
    assert.deepEqual(await p.evaluate(()=>window.reactions),[],'入场与待机不应触发对话')
    const b=await hero.boundingBox()
    const clip={x:Math.round(b.x+.41*b.width),y:Math.round(b.y+.20*b.height),
      width:Math.round(.12*b.width),height:Math.round(.10*b.height)}
    const {channels}=await sharp(await p.screenshot({clip})).stats()
    assert.ok(channels[0].mean>channels[2].mean+25,'水豚面部未正常显示')
    await touch(414,314,'sniff')
    await touch(414,314,'shy')
    await touch(414,314,'paw')
    const before=await scene.getAttribute('data-action')
    const [x,y]=await point(470,339)
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+46,{steps:3});await p.mouse.up()
    assert.equal(await scene.getAttribute('data-action'),before,'拖动不应补发点击')
    assert.deepEqual(await p.evaluate(()=>window.reactions),['sniff','shy','paw'])
    if(width===390&&gl)await closedDuringNuzzle(p)
    if(width===320)await shot(p,'mascot-night')
  }
  console.log('PASS',engine,'夜间、窄屏、鼻尖连续触碰、竖划取消')
  await finish()
}finally{await browser.close()}
