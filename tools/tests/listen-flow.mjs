import {setup,button,login,shot,fits,browser,finish,engine} from './browser.mjs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'

const guest=await setup(390,844)
const p=await guest.newPage()
const writer=await setup()
const article='/api/owner/articles/'+randomUUID()
const bookmark='capy.listening.deck.v1'
let published,headers
const ready=page=>page.locator('html[data-player-ready=true]').waitFor()
const playing=(page,id,position=0)=>page.waitForFunction(({id,position})=>{
  const a=document.querySelector('audio')
  return a.currentSrc.endsWith('/audio/'+id+'.mp3')&&!a.paused&&a.currentTime>=position&&a.readyState>=2
},{id,position},{timeout:12000})
const action=(name,options={})=>p.evaluate(({name,options})=>window.remote[name](options),{name,options})
const save=async(path,data,method='POST')=>{
  const result=await writer.request.fetch(path,{method,headers,data})
  assert.equal(result.status(),200,path)
  return result.json()
}
async function withdraw(){
  if(!published)return
  await save(article+'/actions',{action:'withdraw',stamp:published.stamp})
  published=null
}
try{
  // Browser automation cannot press headset keys. Expose registered handlers,
  // reject one unsupported action, and leave the audio element entirely native.
  await p.addInitScript(()=>{
    window.remote={}
    Object.defineProperty(window,'MediaMetadata',{configurable:true,value:class{
      constructor(values){Object.assign(this,values)}
    }})
    Object.defineProperty(navigator,'mediaSession',{configurable:true,value:{
      setActionHandler(name,fn){
        if(name==='seekforward')throw new Error('unsupported')
        window.remote[name]=fn
      },
      setPositionState(value){window.remote.position=value}
    }})
  })
  const idle=await guest.newPage()
  await idle.goto('/writing/')
  await ready(idle)
  await p.goto('/')
  await ready(p)
  assert.equal(await p.locator('audio').getAttribute('src'),null)
  await p.locator('.listen-round').click()
  await playing(p,'sun',.15)
  await p.waitForFunction(()=>navigator.mediaSession.playbackState==='playing')
  assert.equal(await p.evaluate(()=>navigator.mediaSession.metadata.title),'午后的橘子汽水')
  await action('pause')
  await p.getByRole('slider',{name:'首屏播放进度'}).press('End')
  assert.ok(await p.locator('audio').evaluate(a=>a.paused&&a.currentSrc.endsWith('sun.mp3')))
  await action('seekto',{seekTime:2})
  await action('play')
  await playing(p,'sun',2)
  await p.getByRole('slider',{name:'首屏播放进度'}).press('End')
  await playing(p,'rain',.2)
  await p.waitForFunction(()=>navigator.mediaSession.metadata.title==='雨落在窗台')
  await action('previoustrack')
  await playing(p,'sun',.2)
  await action('nexttrack')
  await playing(p,'rain',.2)
  await action('pause')
  await action('seekto',{seekTime:9})
  await p.waitForFunction(()=>Math.abs((window.remote.position?.position||0)-9)<.4)
  await p.locator('.listen-caption a').click()
  await p.locator('#listen-popup').waitFor()
  await p.keyboard.press('Escape')
  await p.waitForURL('**/listen/')
  await p.locator('.listen-inline .listen-gain button').click()
  await p.locator('.listen-inline [aria-label="音量"]').press('Home')
  await p.locator('.listen-inline [aria-label="音量"]').press('ArrowRight')
  await p.keyboard.press('Escape')
  await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).volume===.01,bookmark)
  await p.reload()
  await ready(p)
  assert.equal(await p.locator('audio').getAttribute('src'),null)
  await idle.close()
  const saved=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),bookmark)
  assert.equal(saved.current,'rain')
  assert.deepEqual(saved.queue,['sun','rain'])
  assert.ok(Math.abs(saved.time-9)<.5)
  assert.equal(saved.volume,.01)
  await p.locator('.listen-inline .listen-play').click()
  await playing(p,'rain',8.9)
  assert.ok(await p.locator('audio').evaluate(a=>a.currentTime<11))
  console.log('PASS',engine,'媒体控制回调、主动拖到末尾续队列、暂停拖动、跨标签保存与刷新后手动续听')

  await p.locator('audio').evaluate(a=>a.dataset.session='original')
  for(let i=0;i<2;i++){
    await button(p,'全站搜索').click()
    const field=p.getByRole('combobox')
    await field.fill('橘子汽水')
    await p.locator('#results [role=option]').filter({hasText:'午后的橘子汽水'}).waitFor()
    await field.press('Enter')
    await p.waitForURL('**/listen/?track=sun')
    await p.locator('#listen-popup').waitFor()
    await p.keyboard.press('Escape')
    await p.waitForURL('**/listen/')
    await p.locator('#listen-popup').waitFor({state:'hidden'})
  }
  await p.locator('.listen-current .listen-track').click()
  await p.locator('#listen-popup').waitFor()
  await p.goBack()
  await p.locator('#listen-popup').waitFor({state:'hidden'})
  await p.goForward()
  await p.locator('#listen-popup').waitFor()
  await p.keyboard.press('Escape')
  await p.waitForURL('**/listen/')
  assert.equal(await p.locator('audio').getAttribute('data-session'),'original')
  await button(p,'探索菜单').click()
  await p.locator('#explore a[href="/writing/"]').click()
  await p.waitForURL('**/writing/')
  await p.locator('.listen-mini').waitFor()
  await p.setViewportSize({width:320,height:720})
  await action('seekto',{seekTime:8})
  await p.waitForFunction(()=>!document.querySelector('audio').seeking)
  // Short local clips are generally buffered in full. Inject a mid-stream error
  // after a real seek, then verify a real reload and recovery at that position.
  await p.locator('audio').evaluate(a=>a.dispatchEvent(new Event('waiting')))
  await p.locator('.listen-mini[data-notice=pending] small').waitFor()
  await p.locator('audio').evaluate(a=>{
    a.pause()
    Object.defineProperty(a,'error',{configurable:true,value:{code:2}})
    a.dispatchEvent(new Event('error'))
    delete a.error
  })
  await p.locator('.listen-mini[data-notice=error] small').waitFor()
  await fits(p,'320px 迷你播放器失败提示')
  await shot(p,'listen-mobile-error')
  await button(p,'收起播放器').click()
  await p.locator('.listen-compact[data-notice=error]').waitFor()
  assert.match(await p.locator('#listen-status').textContent(),/失败/)
  await button(p,'展开播放器').click()
  await button(p,'重试播放').click()
  await playing(p,'rain',7.9)
  assert.ok(await p.locator('audio').evaluate(a=>a.currentTime<10))
  await action('pause')
  console.log('PASS',engine,'同曲随记重复搜索、后退前进、窄屏缓冲及错误提示、重试保留断点')

  const c=await writer.newPage()
  await c.goto('/studio/')
  await login(c)
  headers={'X-CSRF-TOKEN':(await (await writer.request.get('/api/session')).json()).csrf}
  const draft={title:'边听边读 '+randomUUID().slice(0,8),category:'essay',excerpt:'听读测试',tags:'',
    body:Array.from({length:8},(_,i)=>'## 小节 '+(i+1)+'\n\n'+'走到河岸的时候，雨已经停了。'.repeat(12)).join('\n\n')}
  const {current:{entry}}=await save(article,{requestId:randomUUID(),stamp:0,draft},'PUT')
  published=(await save(article+'/actions',{action:'publish',stamp:entry.stamp,number:entry.draftNo})).entry
  const progress='capy.writing.progress.v1.'+entry.slug
  await p.goto('/writing/')
  await ready(p)
  await button(p,'全站搜索').click()
  await p.getByRole('combobox').fill('雨落在窗台')
  await p.locator('#results [role=option]').filter({hasText:'雨落在窗台'}).first().click()
  await p.locator('#listen-popup').waitFor()
  await button(p,'站内播放').click()
  await p.waitForURL('**/listen/')
  await playing(p,'rain',.2)
  await button(p,'探索菜单').click()
  await p.locator('#explore a[href="/writing/"]').click()
  await p.locator('#row-'+entry.slug).click()
  await p.locator('.story-body').waitFor()
  await p.locator('.listen-mini').waitFor()
  await p.evaluate(()=>scrollTo(0,740))
  await p.locator('header .listen-compact').waitFor()
  await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)||'null')?.updatedAt>0,progress)
  // Click the actual visible logo without Playwright centering the sticky
  // element and scrolling the document by half a viewport before the click.
  const logo=await p.locator('header .brand').boundingBox()
  await p.mouse.click(logo.x+logo.width/2,logo.y+logo.height/2)
  const continuation=p.locator('.front-story').filter({hasText:draft.title})
  await continuation.locator('.read-again').waitFor()
  await continuation.click()
  await p.waitForFunction(()=>Math.abs(scrollY-740)<24&&!location.search.includes('resume='))
  await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.id==='section-2',progress)
  await p.locator('header .listen-compact').waitFor()
  await button(p,'展开播放器').click()
  await p.locator('.listen-mini').waitFor()
  await button(p,'暂停').click()
  await p.evaluate(()=>scrollBy(0,document.querySelector('.story-body').getBoundingClientRect().bottom-innerHeight+45))
  await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.percent>85,progress)
  assert.ok(+await p.locator('#reading-progress').getAttribute('aria-valuenow')<100)
  await p.locator('.listen-mini').waitFor()
  await shot(p,'listen-reader-covered')
  await p.evaluate(()=>scrollBy(0,170))
  // Storage is updated in the measurement frame, the React paint can follow it.
  await p.waitForFunction(key=>!localStorage.getItem(key)&&
    document.querySelector('#reading-progress')?.getAttribute('aria-valuenow')==='100',progress)
  assert.ok(await p.locator('.story-body').evaluate(el=>el.getBoundingClientRect().bottom<=
    document.querySelector('.listen-mini').getBoundingClientRect().top+1))
  await withdraw()
  console.log('PASS',engine,'正文首次阅读自动收起、手动展开有效、真实可见末行清除书签')
  await finish()
}finally{
  if(browser.isConnected()){
    try{await withdraw()}finally{await browser.close()}
  }
}
