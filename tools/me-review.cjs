const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../phase-03')
const url=require('url').pathToFileURL(path.join(dir,'42-me.html'))
if(['Regular','Medium','Bold'].every(s=>fs.existsSync(path.join(__dirname,'ResourceHanRoundedCN-'+s+'.ttf'))))url.search='fonts'
;(async()=>{
 const browser=await require('playwright').chromium.launch({channel:'msedge'})
 try{
  const errors=[]
  for(const w of [1440,390,320,361,768,1024]){
   const desktop=w===1440,phone=w===390
   const p=await browser.newPage({viewport:{width:w,height:w===320?620:desktop?900:844},colorScheme:'light'})
   p.setDefaultTimeout(5000)
   p.on('pageerror',e=>errors.push(e.message))
   p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
   const snap=async name=>{
    await p.evaluate(async()=>{
     await document.fonts.ready
     await Promise.all(Array.from(document.images).filter(i=>i.src).map(i=>i.decode()))
     const image=new Image()
     image.src=getComputedStyle(document.querySelector('.portrait'),'::before').backgroundImage.slice(5,-2)
     await image.decode()
    })
    await p.mouse.move(0,0)
    await p.evaluate(()=>scrollTo(0,0))
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(name)await p.screenshot({path:path.join(dir,name+'.png'),fullPage:true})
   }
   const prefix=desktop?'43-':'44-'
   await p.goto(url.href)
   assert.equal(await p.getAttribute('#github','href'),'https://github.com/Capybara0618')
   assert.equal(await p.locator('dt').count(),3)
   await p.evaluate(()=>document.fonts.ready)
   assert.equal(await p.locator('h1').evaluate(el=>Math.round(el.clientHeight/parseFloat(getComputedStyle(el).lineHeight))),w>760?1:2)
   await snap(desktop||phone?prefix+'day':w===320?'44-small':null)
   await p.click(w>760?'#theme':'#menu')
   await p.click('[data-mode=dark]:visible')
   assert(await p.isVisible('.night .portrait'))
   await snap(desktop||phone?prefix+'night':null)
   await p.click(w>760?'#theme':'#menu')
   await p.click('[data-mode=auto]:visible')
   const quiet=new URL(url)
   quiet.searchParams.set('quiet','')
   await p.goto(quiet.href)
   assert(await p.isHidden('#listening'))
   await snap(phone?'44-quiet':null)
   for(const [id,target] of [['reviews','.filters [aria-pressed=true]'],['rain','#room'],['song','#panel[open]']]){
    await p.goto(url.href)
    await p.click('#'+id)
    await p.waitForSelector(target)
    if(id==='reviews')assert.equal(await p.textContent(target),'乐评豚')
    if(id==='rain')assert.equal(await p.getAttribute(target,'data-sky'),'rain')
    if(id==='song')assert.equal(await p.textContent('#panelTitle'),'隔壁亮着灯')
    await p.goBack()
    await p.waitForSelector('#hello')
   }
   if(desktop){
    for(const page of ['01-writing','21-lab','33-moments','38-listening','06-reading']){
     if(page==='06-reading')await p.goto(new URL('06-reading.html?story=review',url).href)
     else{
      const label={'01-writing':'写作','21-lab':'实验室','33-moments':'碎片','38-listening':'听歌房'}[page]
      await p.locator('.nav button',{hasText:label}).click()
      await p.waitForURL(u=>u.pathname.endsWith(page+'.html'))
     }
     await p.locator('.nav button',{hasText:'我'}).click()
     await p.waitForSelector('#hello')
    }
   }
   await p.close()
   console.log(w,'OK')
  }
  assert.deepEqual(errors,[])
  const board=await browser.newPage({viewport:{width:780,height:600}})
  const img=name=>'data:image/png;base64,'+fs.readFileSync(path.join(dir,name+'.png')).toString('base64')
  await board.setContent('<!doctype html><body style="margin:0;display:flex">'+['44-day','44-night'].map(n=>'<img width="390" src="'+img(n)+'">').join(''))
  await board.screenshot({path:path.join(dir,'45-phones.png'),fullPage:true})
 }finally{await browser.close()}
})()
