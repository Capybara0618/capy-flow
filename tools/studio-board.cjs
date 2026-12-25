// Render the same live WebGL scene from several angles. No image deformation.
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const sharp=require('sharp')
const assert=require('node:assert/strict')
const file=s=>path.resolve(__dirname,'../phase-04/'+s)
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:940},colorScheme:'light',reducedMotion:'no-preference'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.clock.install({time:new Date('2026-12-25T08:00:00Z')})
  await p.clock.pauseAt(new Date('2026-12-25T08:01:00Z'))
  await p.goto(pathToFileURL(file('05-touch.html')).href+'?fonts')
  await p.evaluate(()=>document.fonts.ready)
  await p.mouse.move(0,0)
  const pose=async(a,b,t,night)=>{
   const error=await p.evaluate(([a,b,t,night])=>{
    if(isNight()!==night)theme(night)
    visible=true;clock=t;yaw=a;pitch=b
    draw()
    return canvas.getContext('webgl2').getError()
   },[a,b,t,night])
   assert.equal(error,0)
   await p.evaluate(()=>document.querySelector('#art').decode())
  }
  const home=-.72
  await pose(home,.12,1.76,true)
  await p.screenshot({path:file('06-night.png')})
  await p.setViewportSize({width:432,height:860})
  await p.evaluate(()=>resize())
  const width=432,height=318
  const capture=()=>p.screenshot({clip:{x:0,y:149,width,height}})
  const panels=[]
  for(const [i,[a,b]] of [[home,.12],[0,.14],[Math.PI/2,.15],[Math.PI,.24],[-Math.PI/2,.15],[-.42,1.1]].entries()){
   await pose(a,b,.4+i*.5,i>=3)
   panels.push({input:await capture(),left:i%3*width,top:Math.floor(i/3)*height})
  }
  await sharp({create:{width:width*3,height:height*2,channels:3,background:'#fcfaf6'}}).composite(panels).png().toFile(file('09-studio.png'))
  const frames=[],delay=[]
  const frame=async(ms=80)=>{
   frames.push(await sharp(await capture()).removeAlpha().raw().toBuffer())
   delay.push(ms)
  }
  for(let i=0;i<=76;i++){
   const t=i/76,s=t*t*(3-2*t)
   const angle=home+Math.PI*2*s
   const pitch=.12+.57*Math.sin(Math.PI*t)**2
   await pose(angle,pitch,1.5+i*.08,true)
   await frame(i===0?400:80)
  }
  for(let i=1;i<=22;i++){
   await pose(home,.12,7.58+i*.08,true)
   await frame(i===22?420:80)
  }
  const gif=file('09-orbit.gif')
  await sharp(Buffer.concat(frames),{raw:{width,height:height*frames.length,pageHeight:height,channels:3}})
   .gif({delay,loop:0,effort:4,dither:.22,interFrameMaxError:5}).toFile(gif)
  const m=await sharp(gif).metadata()
  assert(m.pages>75&&m.height===height)
  assert.deepEqual(errors,[])
  console.log('Studio views and full orbit:',m.pages,'frames')
 }finally{await browser.close()}
})()
