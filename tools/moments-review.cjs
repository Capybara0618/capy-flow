const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../phase-03')
const url=require('url').pathToFileURL(path.join(dir,'33-moments.html'))
if(['Regular','Medium','Bold'].every(s=>fs.existsSync(path.join(__dirname,'ResourceHanRoundedCN-'+s+'.ttf'))))url.search='fonts'
;(async()=>{
 const b=await require('playwright').chromium.launch({channel:'msedge'})
 try{
 const errors=[]
 for(const w of [1440,390,320,361,768,1024]){
  const desk=w===1440,phone=w===390
  const p=await b.newPage({viewport:{width:w,height:desk?1040:w===320?620:844},colorScheme:'light'})
  p.setDefaultTimeout(3500)
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  const settle=async()=>{await p.evaluate(()=>document.fonts.ready);await p.mouse.move(0,0);await p.waitForTimeout(140)}
  const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const shot=async(name,fullPage=false)=>{await settle();await p.screenshot({path:path.join(dir,name+'.png'),fullPage})}
  const prefix=desk?'34-':'35-'
  const screen=async name=>{await settle();await fits();if(desk||phone)await shot(prefix+name)}
  await p.goto(url.href)
  await p.evaluate(()=>Promise.all(Array.from(document.images).filter(i=>i.getAttribute('src')).map(i=>i.decode())))
  await screen('day')
  if(w===320)await shot('35-small')
  assert.equal(await p.locator('section.day:first-child article').count(),2)
  assert.equal(await p.locator('.song').count(),1)
  await p.click('.song')
  assert((await p.textContent('dialog[open]')).includes('未接入'))
  await p.keyboard.press('Escape')
  await p.emulateMedia({colorScheme:'dark'})
  await p.waitForSelector('html.night')
  await p.evaluate(()=>scrollTo(0,0))
  await screen('night')
  await p.click('#river .dots')
  await screen('actions')
  await p.click('#river .act button:first-child')
  assert.equal(await p.textContent('#river .heart span'),'13')
  await p.click('#river .heart')
  assert.equal(await p.textContent('#river .heart span'),'12')
  await p.locator('#river .comment').first().click()
  await p.fill('#river input','海盐')
  await p.fill('#river textarea','那天刚好赶上日落。')
  await p.evaluate(()=>document.querySelector('#river .composeEnd').scrollIntoView({block:'end'}))
  if(phone)await p.evaluate(()=>scrollBy(0,32))
  await screen('reply')
  await p.click('#river .composeEnd button')
  assert.equal(await p.textContent('#river .talk span'),'3')
  assert((await p.locator('#river .comment').last().textContent()).includes('回复 柚子'))
  await p.click('#bus .dots')
  await p.click('#bus .act button:last-child')
  await p.click('#demoLink')
  assert.equal(new URL(p.url()).hash,'#bus')
  assert.equal(await p.getAttribute('#bus .more','aria-expanded'),'true')
  assert(await p.isVisible('#bus .by small'))
  await screen('shared')
  await p.click('#bus .more')
  await p.emulateMedia({colorScheme:'light'})
  await p.evaluate(()=>document.querySelector('#studio').closest('section').scrollIntoView())
  await screen('grid')
  assert(await p.evaluate(()=>Array.from(document.querySelectorAll('#studio .gallery img')).every(im=>Math.abs(im.width-im.height*.75)<2)))
  const y=await p.evaluate(()=>scrollY)
  await p.locator('#studio .gallery button').first().click()
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.textContent('#photoNumber'),'2 / 3')
  await p.click('#after')
  assert(await p.isDisabled('#after'))
  await p.click('#before')
  await p.keyboard.press('Escape')
  assert(Math.abs(await p.evaluate(()=>scrollY)-y)<3)
  for(const m of ['2026-11','2025-12','2025-10','2026-12']){
   const mobile=w<=760
   if(mobile){
    await p.click('#chooseMonth')
    if(phone&&m==='2026-11')await shot('35-month')
   }
   await p.click((mobile?'#months':'#calendar')+' button[data-month="'+m+'"]')
   await settle()
   assert.equal(await p.getAttribute('#calendar [aria-current]','data-month'),m)
   assert.equal(await p.evaluate(()=>document.activeElement.closest('.day')?.dataset.month),m)
  }
  await p.click(w<=760?'#mobileBar .recent':'aside .recent')
  assert.equal(await p.evaluate(()=>scrollY),0)
  await p.goto(url.href+'#gone-entry')
  await p.waitForSelector('#gone')
  await p.click('#gone button')
  await p.goto(url.href+'#bus')
  await p.waitForSelector('#bus .by small')
  assert.equal(await p.getAttribute('#bus .more','aria-expanded'),'true')
  if(desk){
   for(const [name,index] of [['01-writing.html',0],['21-lab.html',1]]){
    await p.locator('.nav button').nth(index).click()
    await p.waitForURL('**/'+name+'*')
    await p.locator('.nav button').nth(2).click()
    await p.waitForURL('**/33-moments.html*')
   }
  }
  await p.close()
  console.log(w,'OK')
 }
 assert.deepEqual(errors,[])
 const board=await b.newPage({viewport:{width:780,height:844}})
 const img=name=>'data:image/png;base64,'+fs.readFileSync(path.join(dir,name+'.png')).toString('base64')
 await board.setContent('<!doctype html><body style="margin:0;display:flex">'+['35-day','35-shared'].map(n=>'<img width="390" src="'+img(n)+'">').join(''))
 await board.screenshot({path:path.join(dir,'36-phones.png')})
 }finally{await b.close()}
})()
