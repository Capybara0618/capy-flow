const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../phase-03')
const url=require('url').pathToFileURL(path.join(dir,'46-studio.html'))
if(['Regular','Medium','Bold'].every(s=>fs.existsSync(path.join(__dirname,'ResourceHanRoundedCN-'+s+'.ttf'))))url.search='fonts'
;(async()=>{
 const browser=await require('playwright').chromium.launch({channel:'msedge'})
 try{
  const errors=[]
  for(const w of [1440,390,320,361,768,1024,971,741]){
   const desktop=w===1440,phone=w===390
   const p=await browser.newPage({viewport:{width:w,height:w===320?640:desktop?980:844},colorScheme:'light'})
   p.setDefaultTimeout(4500)
   p.on('pageerror',e=>errors.push(e.message))
   p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
   const snap=async(name,full=true)=>{
    await p.evaluate(async()=>{
     await document.fonts.ready
     const pic=new Image()
     pic.src=getComputedStyle(document.querySelector('.maker')).backgroundImage.slice(5,-2)
     await pic.decode()
    })
    await p.mouse.move(0,0)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('dialog[open]')].every(e=>e.scrollWidth<=e.clientWidth)),w+' '+name)
    if(desktop||phone||w===320&&name==='board')await p.screenshot({path:path.join(dir,(desktop?'47-':phone?'48-':'48-small-')+name+'.png'),fullPage:full})
   }
   const click=sel=>p.click(sel)
   const pick=text=>p.locator('#content').getByRole('button',{name:text,exact:true}).click()
   const login=async text=>{await click('#enter');await pick(text)}
   const logout=async()=>{
    if(w<=970){await click('#menu');await pick('退出登录')}
    else await click('#side>button')
    await pick('确认退出')
    assert(await p.isHidden('#studio'))
   }
   await p.goto(url.href)
   await snap('login')
   for(const [name,label] of [['cancel','取消授权'],['reject','账号不匹配']]){
    await login(label)
    assert(await p.isHidden('#studio')&&await p.isVisible('#notice'))
    await snap(name)
   }
   await click('#other')
   await snap('backup')
   await click('#enter')
   assert(await p.isVisible('#studio'))
   await logout()
   await login('作者授权成功')
   await snap('board')
   await click('#theme')
   await snap('night')
   await click('#theme')
   if(w<=970){await click('#menu');await snap('menu',false);await pick('工作台')}
   for(let i=0;i<4;i++){
    await p.locator('#quick button').nth(i).click()
    if(!i){
     assert(await p.isVisible('#headline'))
     await click('#eBack')
    }else if(i>=2){
     assert(await p.isVisible('#libraryDesk textarea'))
     await click('#libraryDesk [data-lib=back]')
    }else{
     assert(await p.isVisible('textarea'))
     await p.keyboard.press('Escape')
    }
   }
   await click('#continue')
   await click('#blocks .piece:first-child')
   await p.fill('#blocks textarea','追加一行内容，检查暂存。')
   await click('#eBack')
   await click('#continue')
   assert.equal(await p.textContent('#blocks .piece:first-child'),'追加一行内容，检查暂存。')
   await click('#eBack')
   await click('#drafts .head button')
   await snap('drafts',false)
   await click('#close')
   await click('#comments .row')
   assert.match(await p.textContent('#dialogTitle'),/柚子/)
   await click('#close')
   await click('#stats button')
   assert.equal(await p.textContent('#preferences .sFigures strong'),'286')
   await click('#preferences [data-pref=back]')
   await logout()
   const direct=new URL(url)
   direct.searchParams.set('to','moment')
   await p.goto(direct.href)
   await login('取消授权')
   await login('账号不匹配')
   if(phone){await click('#other');await click('#enter')}
   else await login('作者授权成功')
   assert.equal(await p.textContent('#compose h1'),'发碎片')
   assert(await p.evaluate(()=>document.activeElement.tagName==='TEXTAREA'))
   await p.fill('textarea','下班前，先把那扇窗修好了。')
   await snap('moment',false)
   await click('#mSave')
   assert.equal(await p.textContent('#last'),'下班前，先把那扇窗修好了。')
   await click('#continue')
   await p.fill('textarea','一'.repeat(300))
   await click('#mSave')
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await p.reload()
   assert(await p.isHidden('#studio'))
   await p.close()
   console.log(w,'OK')
  }
  assert.deepEqual(errors,[])
  const board=await browser.newPage({viewport:{width:780,height:844}})
  const img=name=>'data:image/png;base64,'+fs.readFileSync(path.join(dir,name+'.png')).toString('base64')
  await board.setContent('<!doctype html><body style="margin:0;display:flex;align-items:flex-start">'+['48-login','48-board'].map(n=>'<img width="390" src="'+img(n)+'">').join(''))
  await board.screenshot({path:path.join(dir,'49-phones.png')})
 }finally{await browser.close()}
})()
