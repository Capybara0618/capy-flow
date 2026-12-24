const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../phase-03')
const url=require('url').pathToFileURL(path.join(dir,'01-writing.html'))
if(['Regular','Medium','Bold'].every(s=>fs.existsSync(path.join(__dirname,'ResourceHanRoundedCN-'+s+'.ttf'))))url.search='fonts'
;(async()=>{
const b=await require('playwright').chromium.launch({channel:'msedge'})
try{
const errors=[]
for(const w of [1440,390,320,768,1024]){
 const desktop=w===1440, phone=w===390
 const p=await b.newPage({viewport:{width:w,height:desktop?940:w===320?568:844},deviceScaleFactor:w<500?2:1,colorScheme:'light'})
 p.setDefaultTimeout(3500)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('requestfailed',r=>{if(r.failure().errorText!=='net::ERR_ABORTED')errors.push(r.url())})
 await p.goto(url.href)
 const shot=async(name,fullPage=false)=>{
  await p.evaluate(()=>document.fonts.ready)
  await p.mouse.move(0,0)
  await p.waitForTimeout(150)
  await p.screenshot({path:path.join(dir,name+'.png'),fullPage})
 }
 await p.evaluate(()=>document.fonts.ready)
 const filters=p.locator('.filters button'),rows=p.locator('.row')
 assert.equal(await rows.count(),12)
 assert.deepEqual(await p.locator('.year').allTextContents(),['2026','2025','2024'])
 assert(await p.evaluate(()=>[...document.querySelectorAll('time')].every((el,i,a)=>!i||el.dateTime<a[i-1].dateTime)))
 const fits=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.filters').scrollWidth<=document.querySelector('.filters').clientWidth+1)
 assert(await fits())
 if(desktop){await shot('02-day');await shot('02-long',true)}
 if(phone)await shot('03-day')
 if(w===320)await shot('03-small')
 for(const i of [1,2,3,4,0]){
  await filters.nth(i).click()
  assert.equal(await rows.count(),[12,3,3,3,3][i])
  if(i)assert((await p.locator('.kind').allTextContents()).every(s=>s===['','技术学习','项目记录','生活随笔','乐评豚'][i]))
  if(desktop&&i===2)await shot('04-projects')
  assert(await fits())
  assert.equal(await p.locator(".kind").first().isVisible(),i===0)
 }
 await p.click('#rss')
 assert(await p.isVisible('dialog'))
 await p.keyboard.press('Escape')
 if(w>760){
  await p.click('#theme')
  await p.click('#options [data-mode=dark]')
 }else{
  await p.click('#menu')
  await p.click('#menuModes [data-mode=dark]')
 }
 await p.mouse.move(0,0)
 await p.waitForSelector('html.night')
 if(desktop)await shot('02-night')
 if(phone)await shot('03-night')
 await filters.nth(1).click()
 if(phone)await shot('04-technology')
 const sample=rows.last()
 await sample.scrollIntoViewIfNeeded()
 const top=await p.evaluate(()=>scrollY)
 await sample.click()
 assert(await p.isVisible('dialog'))
 await p.click('#close')
 assert.equal(await p.evaluate(()=>scrollY),top)
 assert(await sample.evaluate(el=>el===document.activeElement))
 assert.equal(await rows.count(),3)
 await filters.nth(0).click()
 await rows.last().scrollIntoViewIfNeeded()
 const before=await p.evaluate(()=>scrollY)
 await rows.last().click()
 await p.keyboard.press('Escape')
 assert.equal(await p.evaluate(()=>scrollY),before)
 await p.click('#top');assert.equal(await p.evaluate(()=>scrollY),0)
 await p.close();console.log(w,'OK')
}
assert.deepEqual(errors,[])
const board=await b.newPage({viewport:{width:780,height:844}})
const png=name=>'data:image/png;base64,'+fs.readFileSync(path.join(dir,name+'.png')).toString('base64')
await board.setContent('<!doctype html><body style="margin:0;display:flex"><img width="390" src="'+png('03-day')+'"><img width="390" src="'+png('04-technology')+'">')
await board.screenshot({path:path.join(dir,'05-phones.png')})
}finally{await b.close()}
})()
