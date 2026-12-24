const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../phase-03')
const url=require('url').pathToFileURL(path.join(dir,'01-writing.html'))
if(['Regular','Medium','Bold'].every(s=>fs.existsSync(path.join(__dirname,'ResourceHanRoundedCN-'+s+'.ttf'))))url.search='fonts'
;(async()=>{
 const b=await require('playwright').chromium.launch({channel:'msedge'})
 try{
 const errors=[]
 for(const w of [1440,390,320,768]){
  const desk=w===1440,phone=w===390
  const p=await b.newPage({viewport:{width:w,height:desk?1024:w===320?568:844},deviceScaleFactor:w<500?2:1,colorScheme:'light'})
  p.setDefaultTimeout(4000)
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  p.on('requestfailed',r=>{if(r.failure().errorText!=='net::ERR_ABORTED')errors.push(r.url())})
  const settle=async()=>{await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('article img')].map(i=>i.decode()))});await p.mouse.move(0,0);await p.waitForTimeout(100)}
  const shot=async name=>{await settle();await p.screenshot({path:path.join(dir,name+'.png')})}
  const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.goto(url.href)
  for(const [story,idx] of [['project',2],['essay',3],['review',4]]){
   await p.emulateMedia({colorScheme:'light'})
   await p.locator('.filters button').nth(idx).click()
   const row=p.locator('[data-story='+story+']')
   await p.evaluate(()=>scrollTo(0,65))
   const saved=await p.evaluate(()=>scrollY)
   await row.click()
   await p.waitForURL('**/06-reading.html*')
   await p.waitForSelector('body[data-story='+story+']')
   await settle()
   await fits()
   assert(!await p.isVisible('.resume'))
   assert.equal(await p.locator('h1').textContent(),await p.locator('title').textContent().then(t=>t.split(' · ')[0]))
   assert.equal(await p.locator('#rail .toc button').count(),story==='essay'?0:3)
   assert.equal(await p.isVisible('#contents'),story!=='essay'&&!desk)
   assert.equal(await p.locator('audio,video').count(),0)
   if(desk)await shot('13-'+story)
   if(phone)await shot('14-'+story)
   if(w===320&&story==='review')await shot('14-small')
   await p.emulateMedia({colorScheme:'dark'})
   await p.waitForSelector('html.night')
   if(desk&&story==='review')await shot('13-review-night')
   if(phone&&story==='review')await shot('14-review-night')
   await p.click('.zoom');assert(await p.isVisible('#lightbox'))
   await p.keyboard.press('Escape');assert(!await p.isVisible('#lightbox'))
   if(story==='project'){
    for(const i of [1,2,0]){
     await p.locator('.steps button').nth(i).click()
     await settle()
     assert((await p.textContent('figcaption')).startsWith('0'+(i+1)))
     if(desk&&i===1)await shot('13-final')
    }
    await p.click('#storyboard')
    await p.click('#lightbox button')
   }
   if(story==='review'){
    await p.click('#room')
    assert((await p.textContent('dialog[open]')).includes('虚构'))
    await p.click('#close')
   }
   if(story!=='essay'){
    if(!desk)await p.click('#contents')
    await p.click((desk?'#rail':'#sheet')+' .toc button')
   }
   // Stop midway through the article, independent of the comment thread length.
   await p.evaluate(()=>scrollTo(0,(document.querySelector('article').getBoundingClientRect().bottom+scrollY+80-innerHeight)*.45))
   await settle()
   await p.locator('.back').last().evaluate(el=>el.click())
   await p.waitForURL('**/01-writing.html*')
   await settle()
   assert.equal(await p.locator('.filters button').nth(idx).getAttribute('aria-pressed'),'true')
   assert(Math.abs(await p.evaluate(()=>scrollY)-saved)<3)
   if(w===390){
    await row.click()
    await p.waitForURL('**/06-reading.html*')
    await settle()
    assert(await p.isVisible('.resume'))
    await p.click('#go')
    await settle()
    assert(await p.evaluate(()=>scrollY>100))
    await p.locator('.back').last().evaluate(el=>el.click())
    await p.waitForURL('**/01-writing.html*')
    await settle()
   }
   console.log(w,story,'OK')
  }
  await p.close()
 }
 assert.deepEqual(errors,[])
 const board=await b.newPage({viewport:{width:1170,height:844}})
 const img=name=>'data:image/png;base64,'+fs.readFileSync(path.join(dir,name+'.png')).toString('base64')
 await board.setContent('<!doctype html><body style="margin:0;display:flex">'+['14-project','14-essay','14-review-night'].map(s=>'<img width="390" src="'+img(s)+'">').join(''))
 await board.screenshot({path:path.join(dir,'15-phones.png')})
 }finally{await b.close()}
})()
