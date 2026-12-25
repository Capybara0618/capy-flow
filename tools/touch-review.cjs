const {chromium}=require('playwright')
const sharp=require('sharp')
const path=require('node:path')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const dir=path.resolve(__dirname,'../phase-04')
const target=name=>path.join(dir,name)
const url=pathToFileURL(target('05-touch.html')).href+'?fonts'
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:940},colorScheme:'light',hasTouch:true,reducedMotion:'no-preference'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.clock.install({time:new Date('2026-12-25T08:00:00Z')})
  await p.clock.pauseAt(new Date('2026-12-25T08:01:00Z'))
  await p.goto(url)
  await p.evaluate(()=>document.fonts.ready)
  assert(await p.evaluate(()=>!!rig))
  const click=s=>p.click(s,{timeout:6000})
  const orient=(a=0,b=.1)=>p.evaluate(([a,b])=>{
   stopDrag(true);action=null;noseCount=0;lastNose=-Infinity;sleeping=false
   turn(a-yaw,b-pitch)
  },[a,b])
  const step=dt=>p.evaluate(dt=>{clock+=dt;draw()},dt)
  const key=()=>p.evaluate(()=>action?.key)
  const snap=async name=>{
   await p.mouse.move(0,0)
   await p.screenshot({path:target(name+'.png')})
  }
  const point=async(x,y)=>{
   const r=await p.locator('canvas').boundingBox()
   return [r.x+x*r.width,r.y+y*r.height]
  }
  const hit=async(x,y,k)=>{
   await p.mouse.click(...await point(x,y))
   assert.equal(await key(),k)
  }
  for(const [width,height] of [[320,660],[361,770],[390,844],[760,990],[761,990],[881,800],[1024,768],[1440,940]]){
   await p.setViewportSize({width,height})
   assert(await p.evaluate(()=>{visible=true;resize();return document.body.scrollWidth<=innerWidth}),String(width))
  }
  await snap('06-home')
  const noPanel=async()=>assert(await p.evaluate(()=>{
   const content=document.body.innerText
   return !document.querySelector('#interact,#parts,#expand,#settings,[data-part],[data-view]')&&
    !/摸摸水豚|轻点鼻尖|打个盹|揉揉额头|凑近看看/.test(content)&&
    document.querySelector('#response').clientWidth===1
  }))
  await noPanel()
  // Hit visible geometry in the opening pose, including the keys next to the feet.
  await hit(.05,.08,undefined)
  await hit(.31,.29,'nose')
  await hit(.425,.18,'brow')
  await hit(.66,.29,'leftCup')
  await step(.56)
  assert(await p.evaluate(()=>posture().leftCup>.9))
  await hit(.5,.54,'belly') // the paw is raised, exposing the belly
  await hit(.5,.54,'leftPaw')
  await hit(.62,.695,'leftFoot')
  await step(1.5)
  await p.clock.fastForward(40)
  await hit(.53,.82,undefined) // cassette window
  assert.equal(await p.evaluate(()=>mode),'idle')
  await p.mouse.click(...await point(.69,.695))
  assert.equal(await p.evaluate(()=>mode),'playing')
  await p.clock.fastForward(490)
  await hit(.31,.29,'nose')
  assert(await p.evaluate(()=>mode==='playing'&&elapsed>0&&lastFrame.reel>0))
  await click('#play')
  assert.equal(await p.evaluate(()=>mode),'paused')
  await p.evaluate(()=>{scrollTo(0,1000);visibility()})
  assert(await p.isVisible('#deck'))
  await p.evaluate(()=>{scrollTo(0,0);visibility();visible=true;mode='idle';elapsed=0;flight=null;sync()})
  await orient()
  await hit(.5,.305,'nose')
  await step(.27)
  await hit(.5,.305,'nose')
  await step(.34)
  await hit(.5,.305,'nose')
  await step(.84)
  assert.equal(await p.evaluate(()=>posture().guard),1)
  await noPanel()
  await snap('06-guard')
  await p.clock.fastForward(2600)
  await step(1.2)
  await hit(.5,.305,'nose')
  assert.equal(await p.evaluate(()=>action.count),1)
  await orient()
  await hit(.5,.535,'belly')
  await orient(-Math.PI/2,.12)
  await hit(.53,.28,'leftCup')
  console.log('8 widths, direct hits, keys, progress, mini player, no panel passed')
  await orient(Math.PI,.18)
  await hit(.5,.3,'back')
  await hit(.41,.46,'leftShoulder')
  await hit(.59,.46,'rightShoulder')
  await orient()
  const [x,y]=await point(.5,.22)
  await p.mouse.move(x,y)
  await p.mouse.down()
  await p.clock.fastForward(340)
  assert.equal(await key(),undefined)
  await p.clock.fastForward(30)
  assert(await p.evaluate(()=>action.hold))
  await p.mouse.move(x+24,y)
  assert.equal(await p.evaluate(()=>action.dx),.5)
  await p.mouse.up()
  assert(await p.evaluate(()=>action.release&&action.key==='rub'))
  await orient()
  await p.mouse.move(x,y)
  await p.mouse.down()
  await p.mouse.move(x+90,y+24)
  await p.mouse.up()
  assert(await p.evaluate(()=>yaw>.5&&pitch<.1&&!action))
  await p.focus('canvas')
  await p.keyboard.press('Home')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  assert.equal(await key(),'brow')
  await orient()
  await step(56)
  await p.clock.fastForward(80)
  assert(await p.evaluate(()=>sleeping))
  await hit(.5,.32,'wake')
  await p.emulateMedia({reducedMotion:'reduce'})
  const until=async check=>{
   for(let i=0;i<60;i++){
    if(await p.evaluate(check))return
    await p.clock.fastForward(25)
    await p.waitForTimeout(50)
   }
   console.log(await p.evaluate(()=>[reduced(),handle,visible,document.hidden,scrollY,!!rig]),errors)
   assert.fail(String(check))
  }
  await until(()=>reduced()&&!handle)
  await hit(.5,.305,'nose')
  assert(await p.evaluate(()=>!handle&&!posture().breath&&posture().nod!==0))
  await p.emulateMedia({reducedMotion:'no-preference'})
  await until(()=>!reduced()&&!!handle)
  console.log('back, hold, drag, keyboard, sleep and reduced motion passed')
  await p.setViewportSize({width:390,height:844})
  await orient(-.72,.12)
  await p.evaluate(()=>{canvas.blur();scrollTo(0,0);resize()})
  await snap('07-home')
  for(const count of [1,2,3]){
   await p.touchscreen.tap(...await point(.31,.29))
   assert.equal(await key(),'nose')
   assert.equal(await p.evaluate(()=>action.count),count)
   await step(.32)
  }
  await orient(Math.PI,.18)
  await p.touchscreen.tap(...await point(.41,.46))
  assert.equal(await key(),'leftShoulder')
  await step(.57)
  await click('#theme')
  await snap('07-back')
  await click('#theme')
  await orient()
  await sharp({create:{width:792,height:844,channels:3,background:'#dedad1'}})
   .composite(['07-home','07-back'].map((s,i)=>({input:target(s+'.png'),left:i*402,top:0})))
   .png().toFile(target('08-phones.png'))
  await orient()
  // Sample the WebGL pose at known times, independent of the rendering device.
  const frames=[],delay=[]
  const size=await p.evaluate(()=>canvas.width)
  for(const [trigger,n] of [[false,1],[true,6],[true,8],[true,17]]){
   for(let i=0;i<n;i++){
    const data=await p.evaluate(({trigger,i})=>{
     if(trigger&&!i)respond('nose')
     clock+=.12
     draw()
     return canvas.toDataURL()
    },{trigger,i})
    frames.push(await sharp(Buffer.from(data.split(',')[1],'base64')).flatten({background:'#fcfaf6'}).removeAlpha().raw().toBuffer())
    delay.push(trigger?120:660)
   }
  }
  delay[delay.length-1]=820
  const gif=target('08-nose.gif')
  await sharp(Buffer.concat(frames),{raw:{width:size,height:size*frames.length,pageHeight:size,channels:3}})
   .gif({delay,loop:0,effort:4,dither:.25,interFrameMaxError:4}).toFile(gif)
  const meta=await sharp(gif).metadata()
  assert(meta.pages>20&&meta.height===size)
  console.log(meta.pages,'frames',size,'px')
  // A vertical finger swipe must scroll, while a horizontal one must rotate.
  const session=await p.context().newCDPSession(p)
  const swipe=async(dx,dy)=>{
   const [x,y]=await point(.5,.28)
   const finger=(type,i)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+dx*i/4,y:y+dy*i/4}]})
   await finger('touchStart',0)
   for(let i=1;i<=4;i++)await finger('touchMove',i)
   await finger('touchEnd',4)
  }
  await orient()
  await swipe(100,2)
  assert(await p.evaluate(()=>yaw>.5&&scrollY===0&&!action))
  await orient()
  await swipe(0,-125)
  await until(()=>scrollY>0)
  assert(await p.evaluate(()=>!yaw&&!action))
  await p.evaluate(()=>scrollTo(0,0))
  await p.goto(url+'&still')
  assert(await p.isHidden('#mascot'))
  assert(await p.isVisible('#art'))
  await click('#hardware')
  assert.equal(await p.evaluate(()=>mode),'playing')
  await noPanel()
  assert.deepEqual(errors,[])
  console.log('mobile tap, horizontal rotation, vertical scroll and fallback passed')
 }finally{await browser.close()}
})()
