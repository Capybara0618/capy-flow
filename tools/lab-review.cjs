const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../phase-03')
const url=require('url').pathToFileURL(path.join(dir,'21-lab.html'))
if(['Regular','Medium','Bold'].every(s=>fs.existsSync(path.join(__dirname,'ResourceHanRoundedCN-'+s+'.ttf'))))url.search='fonts'
;(async()=>{
 const b=await require('playwright').chromium.launch({channel:'msedge'})
 try{
 const errors=[]
 for(const w of [1440,390,320,361,768,1024]){
  const desk=w===1440,phone=w===390
  const p=await b.newPage({viewport:{width:w,height:desk?1000:w===320?620:844},colorScheme:'light'})
  p.setDefaultTimeout(3500)
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  const settle=async()=>{await p.evaluate(()=>document.fonts.ready);await p.mouse.move(0,0);await p.waitForTimeout(140)}
  const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const shot=async(name,fullPage=false)=>{await settle();await p.screenshot({path:path.join(dir,name+'.png'),fullPage})}
  const prefix=desk?'22-':'23-'
  await p.goto(url.href)
  await settle()
  await fits()
  assert(await p.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect()
   return r('#jump').right+5<=r('.maker').left&&r('.maker').top+.2*r('.maker').height>=r('header').bottom-2
  }),'title and mascot at '+w)
  if(phone||desk)await shot(prefix+'day',true)
  if(w===320)await shot('23-small',true)
  await p.emulateMedia({colorScheme:'dark'})
  await p.waitForSelector('html.night')
  await p.locator('.actions .poses button').last().click()
  await p.click('#again')
  if(phone||desk)await shot(prefix+'night',true)
  await p.click('#write')
  assert.equal(await p.inputValue('#message'),'下次见面，\n一起去海边吧。')
  await p.fill('#to','阿圆')
  await p.fill('#from','小林')
  const blessing='今天的晚霞很好看，\n想给你也留一份。'
  await p.fill('#message',blessing)
  for(const button of await p.locator('#editor .poses button').all()){
   await button.click()
   assert.equal(await p.textContent('.actions [aria-pressed=true]'),await button.textContent())
   assert.equal(await p.textContent('#live .blessing'),blessing)
  }
  if(phone||desk)await shot(prefix+'compose')
  await p.fill('#message','明天去海边看落日。'.repeat(4))
  await settle()
  assert(await p.evaluate(()=>Array.from(document.querySelectorAll('.stage')).every(s=>{
   const r=n=>s.querySelector(n).getBoundingClientRect()
   return r('.blessing').bottom<r('.sign').top+2&&s.querySelector('.blessing').scrollWidth<=s.querySelector('.blessing').clientWidth+1
  })))
  await p.keyboard.press('Escape')
  await p.click('#jump')
  assert(await p.evaluate(()=>document.activeElement.id==='index'))
  await p.click('#postEntry')
  await p.click('#write')
  assert.equal(await p.inputValue('#from'),'小林')
  assert.equal(await p.inputValue('#message'),'明天去海边看落日。'.repeat(4))
  await p.click('#editor .solid')
  await p.click('#leaveMail')
  await p.click('.returnBottom')
  await p.click('#flowEntry')
  assert(await p.isVisible('#flowView'))
  await p.click('.returnBottom')
  await p.waitForSelector('#lab')
  await p.click('#top')
  await fits()
  const single=new URL(url)
  single.searchParams.set('single','')
  single.searchParams.set('pose','看书')
  await p.goto(single.href)
  await settle()
  assert(!await p.isVisible('#works')&&!await p.isVisible('#jump'))
  assert.equal(await p.textContent('.actions [aria-pressed=true]'),'看书')
  if(desk)await shot('22-single',true)
  if(desk){
   await p.locator('.nav button').first().click()
   await p.waitForURL('**/01-writing.html*')
   await p.locator('.nav button').nth(1).click()
   await p.waitForURL('**/21-lab.html*')
   await p.click('#flowEntry')
   await p.click('#story')
   await p.waitForURL('**/06-reading.html*')
   await p.locator('.nav button').nth(1).click()
   await p.waitForURL('**/21-lab.html*')
  }
  await p.close()
  console.log(w,'OK')
 }
 assert.deepEqual(errors,[])
 const board=await b.newPage({viewport:{width:780,height:844}})
 const img=name=>'data:image/png;base64,'+fs.readFileSync(path.join(dir,name+'.png')).toString('base64')
 await board.setContent('<!doctype html><body style="margin:0;display:flex">'+['23-day','23-night'].map(n=>'<img width="390" src="'+img(n)+'">').join(''))
 await board.screenshot({path:path.join(dir,'24-phones.png'),fullPage:true})
 }finally{await b.close()}
})()
