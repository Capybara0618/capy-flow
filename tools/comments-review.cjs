const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../phase-03')
const url=require('url').pathToFileURL(path.join(dir,'06-reading.html'))
if(['Regular','Medium','Bold'].every(s=>fs.existsSync(path.join(__dirname,'ResourceHanRoundedCN-'+s+'.ttf'))))url.search='fonts'
url.searchParams.set('story','project')
url.hash='tail'
;(async()=>{
 const browser=await require('playwright').chromium.launch({channel:'msedge'})
 try{
 const errors=[]
 for(const w of [1440,390,320,768]){
  const desk=w===1440,phone=w===390
  const p=await browser.newPage({viewport:{width:w,height:desk?1024:w===320?568:844},deviceScaleFactor:w<500?2:1,colorScheme:'light'})
  p.setDefaultTimeout(4000)
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  const settle=async()=>{await p.evaluate(()=>document.fonts.ready);await p.mouse.move(0,0);await p.waitForTimeout(160)}
  const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const shot=async(name,selector)=>{
   await settle()
   const opt={path:path.join(dir,name+'.png')}
   if(selector){
    const r=await p.locator(selector).boundingBox()
    const y=await p.evaluate(()=>scrollY)
    opt.clip={x:r.x-12,y:r.y+y-8,width:r.width+24,height:r.height+16}
    opt.fullPage=true
   }
   await p.screenshot(opt)
  }
  const scene=async mode=>{
   await p.selectOption('#scenario',mode)
   await p.evaluate(()=>document.querySelector('#discussion').scrollIntoView())
   await settle()
  }
  const state=s=>p.waitForSelector('#notice[data-state='+s+']')
  const count=async n=>assert.equal(await p.textContent('#count'),String(n))
  const send=async()=>{await p.click('#sendComment');assert(await p.isDisabled('#sendComment'))}
  await p.goto(url.href)
  await settle()
  await fits()
  assert.equal(await p.getAttribute('#progress','aria-valuenow'),'100')
  await count(3)
  if(desk){await shot('17-tail','#tail');await shot('17-page')}
  if(phone)await shot('18-day')
  if(w===320)await shot('18-small')
  await p.emulateMedia({colorScheme:'dark'})
  await p.waitForSelector('html.night')
  if(desk)await shot('17-night','#tail')
  if(phone)await shot('18-night')
  await p.click('#sendComment');await state('error')
  assert.equal(await p.evaluate(()=>document.activeElement.id),'nickname')
  await p.fill('#nickname','海盐')
  await p.click('#sendComment');await state('error')
  const body='我也选 C，尤其喜欢那对小耳朵。'
  await p.fill('#messageBody',body)
  assert.equal(await p.getAttribute('#notice','data-state'),'ready')
  await p.locator('.replyLink').first().click()
  assert(await p.isVisible('#target'))
  if(phone)await shot('18-reply')
  await send();await state('success');await count(4)
  assert.equal(await p.locator('.children .post').count(),2)
  await fits()
  if(desk){
   await p.waitForTimeout(3100)
   assert.equal(await p.textContent('#notice'),'')
   await count(4)
  }
  await scene('empty');await count(0)
  assert(await p.isVisible('#invitation'))
  await p.fill('#nickname','')
  if(desk)await shot('19-empty','#discussion')
  await p.fill('#nickname','黄金椰猪')
  await p.fill('#messageBody','<b>水豚</b>')
  await send();await state('success')
  await count(1)
  assert(!await p.isVisible('#invitation'))
  assert.equal(await p.locator('.ownerMark').count(),0)
  assert.equal(await p.textContent('.post p'),'<b>水豚</b>')
  await scene('pending')
  await p.fill('#nickname','阿圆')
  await p.fill('#messageBody','这是一条待审核示例')
  await send();await state('pending');await count(3)
  assert(!(await p.textContent('#thread')).includes('待审核示例'))
  if(desk)await shot('19-pending','#compose')
  await scene('failed')
  await p.fill('#messageBody',body)
  await send();await state('error');await count(3)
  assert.equal(await p.inputValue('#messageBody'),body)
  assert.equal(await p.inputValue('#nickname'),'阿圆')
  if(desk)await shot('19-retry','#compose')
  await send();await state('success');await count(4)
  assert.equal(await p.locator('.post p').first().textContent(),body)
  await scene('offline')
  assert(await p.isVisible('#loadError'))
  assert(await p.isVisible('article'))
  assert(!await p.isVisible('#compose'))
  if(desk)await shot('19-load-error','#discussion')
  await p.click('#reloadComments');await p.waitForSelector('#compose');await count(3)
  for(const story of ['essay','context','essay','project','review']){
   const direction=story==='context'||(story==='essay'&&await p.getAttribute('body','data-story')==='project')?'newer':'older'
   await p.click('#nearby .'+direction)
   await p.waitForURL(u=>u.searchParams.get('story')===story)
   await settle()
   await fits()
   assert.equal(await p.locator('#nearby a').count(),['review','context'].includes(story)?1:2)
   assert(await p.evaluate(()=>scrollY<5))
  }
  await p.evaluate(()=>document.querySelector('#tail').scrollIntoView())
  await settle()
  await scene('empty')
  assert((await p.textContent('#invitation')).includes('这首歌'))
  if(phone)await shot('18-empty')
  if(phone){
   await p.goto(new URL('16-preview.html',url).href)
   await p.waitForURL(u=>u.hash==='#tail'&&u.searchParams.get('story')==='project')
   await settle()
   assert(await p.evaluate(()=>document.querySelector('#nearby').getBoundingClientRect().top<100))
   await p.goto(new URL('01-writing.html',url).href)
   await p.locator('.filters button').nth(2).click()
   await p.evaluate(()=>scrollTo(0,65))
   const y=await p.evaluate(()=>scrollY)
   await p.click('[data-story=project]')
   await p.waitForURL(u=>u.searchParams.get('story')==='project')
   await p.click('#nearby .newer')
   await p.waitForURL(u=>u.searchParams.get('story')==='essay')
   await p.locator('.back').last().click()
   await p.waitForURL('**/01-writing.html*')
   await settle()
   assert.equal(await p.locator('.filters button').nth(2).getAttribute('aria-pressed'),'true')
   assert(Math.abs(await p.evaluate(()=>scrollY)-y)<3)
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.story),'project')
  }
  await p.close()
  console.log(w,'OK')
 }
 assert.deepEqual(errors,[])
 const board=await browser.newPage({viewport:{width:780,height:844}})
 const img=name=>'data:image/png;base64,'+fs.readFileSync(path.join(dir,name+'.png')).toString('base64')
 await board.setContent('<!doctype html><body style="margin:0;display:flex">'+['18-day','18-reply'].map(n=>'<img width="390" src="'+img(n)+'">').join(''))
 await board.screenshot({path:path.join(dir,'20-phones.png')})
 }finally{await browser.close()}
})()
