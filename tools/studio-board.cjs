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
  await p.evaluate(()=>Promise.all([document.fonts.ready,plushImage.decode()]))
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
  await pose(home,.08,1.76,true)
  await p.screenshot({path:file('06-night.png')})
  // Compare actual page pixels at native size. Keep the same crop on both
  // sides. The left panel comes directly from the approved desktop art.
  await p.setViewportSize({width:1448,height:940})
  await p.evaluate(()=>resize())
  const ref=file('../phase-02/01-day-night.png')
  const pair=[]
  for(const [i,night] of [false,true].entries()){
   await pose(home,.08,0,night)
   const original=await sharp(ref).extract({left:548,top:543*i,width:401,height:533}).png().toBuffer()
   const current=await p.screenshot({clip:{x:548,y:78,width:401,height:533}})
   pair.push({input:original,left:0,top:i*533},{input:current,left:405,top:i*533})
   const pixels=async source=>sharp(source).removeAlpha().raw().toBuffer()
   const [a,b]=await Promise.all([pixels(original),pixels(current)])
   // Compare stable landmark interiors separately from floor and page lighting.
   const patches=[[30,113,144,182],[107,79,198,159],[236,116,282,175],[90,238,212,321],[55,403,238,485]]
   for(const [l,t,r,d] of patches){
    let error=0
    for(let y=t;y<d;y++)for(let x=l;x<r;x++)for(let k=0;k<3;k++){
     const o=(y*401+x)*3+k
     error+=Math.abs(a[o]-b[o])
    }
    const mean=error/((r-l)*(d-t)*3)
    console.log(night?'night':'day',l,t,'RGB mean absolute difference',mean.toFixed(2))
    assert(mean<10)
   }
  }
  await sharp({create:{width:806,height:1066,channels:3,background:'#dfd7ce'}})
   .composite(pair).png().toFile(file('10-match.png'))
  await p.setViewportSize({width:432,height:860})
  await p.evaluate(()=>resize())
  const width=432,height=318
  const capture=()=>p.screenshot({clip:{x:0,y:149,width,height}})
  const panels=[]
  for(const [i,[a,b]] of [[home,.08],[0,.14],[Math.PI/2,.15],[Math.PI,.24],[-Math.PI/2,.15],[-.42,1.1]].entries()){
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
   const pitch=.08+.57*Math.sin(Math.PI*t)**2
   await pose(angle,pitch,1.5+i*.08,true)
   await frame(i===0?400:80)
  }
  for(let i=1;i<=22;i++){
   await pose(home,.08,7.58+i*.08,true)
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
