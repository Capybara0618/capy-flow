const fs=require('fs'),path=require('path'),sharp=require('sharp')
const dir=path.resolve(__dirname,'../phase-04')
const url=require('url').pathToFileURL(path.join(dir,'01-motion.html'))
if(['Regular','Medium','Bold'].every(s=>fs.existsSync(path.join(__dirname,'ResourceHanRoundedCN-'+s+'.ttf'))))url.search='fonts'
;(async()=>{
 const browser=await require('playwright').chromium.launch({channel:'msedge'})
 try{
  const width=390,height=630
  const p=await browser.newPage({viewport:{width,height:844},colorScheme:'light'})
  await p.clock.install({time:new Date('2026-12-25T08:00:00Z')})
  await p.clock.pauseAt(new Date('2026-12-25T08:01:00Z'))
  await p.goto(url.href)
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
  const frames=[],delay=[]
  async function snap(ms,hold=60){
   await p.clock.runFor(ms)
   const buffer=await p.screenshot({clip:{x:0,y:0,width,height}})
   frames.push(await sharp(buffer).removeAlpha().raw().toBuffer())
   delay.push(hold)
  }
  await snap(40,1000)
  await p.click('#settings')
  await p.check('#slow')
  await p.click('[data-scene=start]')
  await p.mouse.move(0,0)
  for(let n=0;n<28;n++)await snap(60)
  await snap(40,850)
  await p.locator('#wave input').press('End')
  for(let n=0;n<21;n++)await snap(60)
  await snap(60,680)
  const target=path.join(dir,'04-dot.gif')
  await sharp(Buffer.concat(frames),{raw:{width,height:height*frames.length,pageHeight:height,channels:3}})
   .gif({delay,loop:0,effort:4,dither:0.25,interFrameMaxError:4}).toFile(target)
  const m=await sharp(target).metadata()
  if(m.pages<32||m.height!==height)throw Error('检查动图帧数')
  console.log(m.pages,'frames',fs.statSync(target).size,'bytes')
  for(const [name,...pair] of [['phones','land','mini'],['compact','compact','external']]){
   await sharp({create:{width:792,height:844,channels:3,background:'#dedad1'}})
    .composite(pair.map((s,i)=>({input:path.join(dir,'03-'+s+'.png'),left:i*402,top:0})))
    .png().toFile(path.join(dir,'04-'+name+'.png'))
  }
 }finally{await browser.close()}
})()
