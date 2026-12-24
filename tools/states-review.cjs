const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../phase-03')
const file=name=>require('url').pathToFileURL(path.join(dir,name+'.html'))
const fonts=['Regular','Medium','Bold'].every(s=>fs.existsSync(path.join(__dirname,'ResourceHanRoundedCN-'+s+'.ttf')))
;(async()=>{
 const browser=await require('playwright').chromium.launch({channel:'msedge'})
 try{
  const errors=[]
  for(const w of [1440,390,320,361,760,761,1024,667]){
   const desktop=w===1440,phone=w===390
   const p=await browser.newPage({viewport:{width:w,height:desktop?960:w===320?620:w===667?375:844},colorScheme:'light'})
   p.setDefaultTimeout(4000)
   p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
   p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
   const goto=async(state,hash='')=>{
    const target=file(state?'33-moments':'70-missing')
    if(fonts)target.searchParams.set('fonts','')
    if(state)target.searchParams.set('state',state)
    target.hash=hash
    await p.goto(target.href)
   }
   const snap=async name=>{
    await p.evaluate(async()=>{
     await document.fonts.ready
     const camera=document.querySelector('.camera')
     if(camera){
      const i=new Image()
      i.src=getComputedStyle(camera).backgroundImage.slice(5,-2)
      await i.decode()
     }
    })
    await p.mouse.move(0,0)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),w+' '+name)
    if(desktop||phone||w===320&&name==='missing')await p.screenshot({path:path.join(dir,(desktop?'71-':phone?'72-':'72-small-')+name+'.png')})
   }
   await goto()
   await p.locator('#rewind img').evaluate(i=>i.decode())
   await snap('missing')
   assert(await p.evaluate(()=>document.querySelector('#home').getBoundingClientRect().bottom<=innerHeight))
   await p.click('#rewind')
   assert(await p.isVisible('#rewind.tucked'))
   await snap('retry-tape')
   await p.keyboard.press('Enter')
   assert(await p.isVisible('#rewind:not(.tucked)'))
   await p.mouse.click(5,5)
   await p.emulateMedia({colorScheme:'dark'})
   await p.waitForSelector('html.night')
   await snap('night')
   assert.match(await p.getAttribute('#home','href'),w<=760?/31-mobile-night/:/28-home-night/)
   assert.match(await p.getAttribute('#lookup','href'),/46-search.html#night/)
   await p.emulateMedia({reducedMotion:'reduce',colorScheme:'light'})
   await p.waitForSelector('#rewind:disabled')
   assert.equal(await p.textContent('#hint'),'')
   assert(await p.isVisible('#home')&&await p.isVisible('#lookup'))
   if(w<=760){
    await p.click('#menu')
    assert.equal(await p.locator('#routes a').count(),5)
    await p.click('#close')
   }
   await p.click('#lookup')
   await p.waitForSelector('dialog[open]')
   await p.emulateMedia({reducedMotion:'no-preference'})
   await goto('empty')
   await snap('empty')
   assert(await p.isHidden('#retry')&&await p.isHidden('#mobileBar'))
   assert.equal(await p.locator('article').count(),0)
   await p.click('#readMore')
   assert.match(p.url(),/01-writing.html/)
   await goto('error','bus')
   await snap('error')
   await p.click('#retry')
   assert(await p.isDisabled('#retry'))
   await p.waitForSelector('#bus .by small:visible')
   await snap('restored')
   assert.equal(await p.getAttribute('#bus .more','aria-expanded'),'true')
   assert.equal(new URL(p.url()).hash,'#bus')
   assert.equal(new URL(p.url()).searchParams.has('state'),false)
   await goto('offline')
   await p.click('#retry')
   await p.waitForSelector('#retry:enabled')
   assert.match(await p.textContent('#stateNote'),/还是没连上/)
   await snap('offline')
   await p.click('#retry')
   await p.waitForSelector('#river')
   assert.equal(await p.locator('#river').count(),1)
   assert(await p.isHidden('#timelineState'))
   if(desktop||phone){
    await p.route('**/70-rewind.png',r=>r.abort())
    await goto()
    await p.waitForSelector('main.noArt')
    assert(await p.isVisible('#home')&&await p.isVisible('#lookup'))
    await p.keyboard.press('Control+k')
    await p.waitForSelector('dialog[open]')
   }
   if(desktop||phone){
    await goto('error','gone-entry')
    await p.click('#retry')
    await p.waitForSelector('#gone:visible')
    await p.click('#gone button')
    assert.equal(new URL(p.url()).hash,'')
   }
   await p.close()
   console.log(w,'OK')
  }
  assert.deepEqual(errors,[])
  const board=await browser.newPage({viewport:{width:792,height:844}})
  const img=name=>'data:image/png;base64,'+fs.readFileSync(path.join(dir,'72-'+name+'.png')).toString('base64')
  for(const [name,...pair] of [['poses','missing','retry-tape'],['states','empty','error']]){
   await board.setContent('<!doctype html><body style="margin:0;display:flex;gap:12px;background:#e1dbd1">'+pair.map(n=>'<img width="390" src="'+img(n)+'">').join(''))
   await board.screenshot({path:path.join(dir,'73-'+name+'.png')})
  }
 }finally{await browser.close()}
})()
