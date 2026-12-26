import {setup,button,login,shot,fits,browser,finish,engine} from './browser.mjs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'

const guest=await setup()
const p=await guest.newPage()
const writer=await setup()
const c=await writer.newPage()
const media=()=>p.locator('audio').evaluate(a=>({src:a.currentSrc,pos:a.currentTime,paused:a.paused}))
const waitForSong=async(name)=>p.waitForFunction(name=>{
  const el=document.querySelector('audio')
  return !!el && el.currentSrc.includes('/audio/'+name+'.mp3') && !el.paused && el.currentTime>.15
},name,{timeout:12000})
const click=label=>button(p,label).first().click()
const scratch='测试磁带 '+randomUUID().slice(0,7)
let tapeId,trackId,headers
async function remove(path,id) {
  if(!id)return
  const res=await writer.request.delete('/api/owner/'+path+'/'+id,{headers})
  assert.equal(res.status(),200)
}
try {
  for(const id of ['sun','rain']){
    const res=await guest.request.get('/audio/'+id+'.mp3',{headers:{Range:'bytes=101-500'}})
    assert.equal(res.status(),206)
    assert.equal((await res.body()).length,400)
  }
  await p.goto('/listen/')
  await p.locator('.listen-scene').waitFor()
  assert.equal((await media()).src,'')
  await shot(p,'listen-day')
  await click('标出物件')
  await click('磁带架')
  await p.getByRole('dialog').getByRole('button',{name:/下班路上/}).click()
  const stage=p.locator('.listen-scene')
  assert.equal(await stage.getAttribute('data-sky'),'dusk')
  await click('窗户')
  await button(p,'雨夜').focus()
  await p.keyboard.press('Enter')
  await click('关灯')
  await click('黑胶唱片')
  assert.equal(await stage.getAttribute('data-sky'),'rain')
  assert.equal(await stage.getAttribute('data-light'),'false')
  assert.equal((await media()).src,'')
  await click('最近在听')
  await click('收藏 雨落在窗台')
  await click('我的收藏')
  assert.equal(await p.locator('.listen-shelf .listen-row').count(),1)
  await p.locator('.listen-shelf .listen-track').click()
  await click('移出队列')
  await click('加入队列')
  await p.keyboard.press('Escape')
  await p.getByRole('dialog').waitFor({state:'hidden'})
  await click('播放')
  await waitForSong('sun')
  await click('下一首')
  await waitForSong('rain')
  await click('暂停')
  assert.ok((await media()).paused)
  await p.locator('.listen-inline input[aria-label="播放进度"]').focus()
  await p.keyboard.press('ArrowRight')
  await p.evaluate(()=>{document.querySelector('audio').dataset.uninterrupted='yes'})
  await click('播放')
  const before=await media()
  await p.locator('header a[href="/writing/"]').first().click()
  await p.waitForURL('**/writing/')
  await p.locator('.listen-mini').waitFor()
  assert.equal(await p.locator('audio').getAttribute('data-uninterrupted'),'yes')
  await p.waitForFunction(pos=>document.querySelector('audio').currentTime>pos,before.pos)
  const handle=await p.locator('.listen-handle').boundingBox()
  assert.ok(handle)
  await p.mouse.move(handle.x+40,handle.y+52)
  await p.mouse.down()
  await p.mouse.move(225,450,{steps:8})
  await p.mouse.up()
  await p.waitForFunction(()=>document.querySelector('.listen-mini').getBoundingClientRect().left<35)
  await click('收起播放器')
  await p.locator('header .listen-compact').waitFor()
  assert.equal((await media()).paused,false)
  await click('展开播放器')
  await click('暂停')
  await shot(p,'listen-mini')
  assert.ok((await media()).paused)
  await p.goto('/listen/')
  await p.locator('.listen-shelf .listen-row').first().waitFor()
  await p.waitForFunction(()=>document.querySelector('.listen-scene').dataset.sky==='rain')
  assert.equal(await p.locator('.listen-shelf .listen-row').count(),1)
  assert.ok((await media()).paused)
  await click('切换到深色')
  for(const width of [1440,768,390,320]){
    await p.setViewportSize({width,height:width<450?730:960})
    await fits(p,'听歌房 '+width)
    await shot(p,'listen-night-'+width)
    await click('磁带架')
    await p.getByRole('dialog').waitFor()
    await fits(p,'磁带架 '+width)
    await p.keyboard.press('Escape')
    await p.getByRole('dialog').waitFor({state:'hidden'})
  }
  console.log('PASS',engine,'真实音频区间请求、播放/暂停、切歌、跨页续播、收藏、灯光、键盘、320px')
  await c.goto('/studio/')
  await login(c)
  const session=await (await writer.request.get('/api/session')).json()
  headers={'X-CSRF-TOKEN':session.csrf}
  const visitor=await (await guest.request.get('/api/session')).json()
  const track={id:'',title:scratch,artist:'QA',album:'',local:false,note:'测试条目',url:'https://music.163.com.evil.invalid/song?id=1'}
  const endpoint='/api/owner/tracks'
  const denied=await guest.request.post(endpoint,{data:track,headers:{'X-CSRF-TOKEN':visitor.csrf}})
  assert.ok([401,403].includes(denied.status()))
  assert.equal((await writer.request.post(endpoint,{headers,data:track})).status(),422)
  await c.goto('/listen/?manage=1')
  const manager=c.locator('#listen-manager')
  await manager.waitFor()
  await manager.getByLabel('名称',{exact:true}).fill(scratch)
  await manager.getByLabel('歌手或创建者').fill('QA')
  await manager.getByLabel('网易云音乐单曲或歌单链接').fill('https://music.163.com/#/song?id=1&userid=99')
  await button(c,'保存并公开').click()
  await manager.getByText('已保存，访客现在可以看到了。',{exact:true}).waitFor()
  const saved=(await (await guest.request.get('/api/public/tracks')).json()).find(t=>t.title===scratch)
  trackId=saved.id
  assert.equal(saved.local,false)
  assert.equal(saved.url,'https://music.163.com/song?id=1')
  const data={id:'',title:scratch,sky:'rain',light:false,items:['rain',trackId,'sun']}
  const create=await writer.request.post('/api/owner/tapes',{headers,data})
  assert.equal(create.status(),200)
  const tape=(await create.json()).find(t=>t.title===scratch)
  tapeId=tape.id
  assert.deepEqual(tape.items,data.items)
  await p.goto('/listen/?track='+trackId)
  const out=p.getByRole('dialog').getByRole('link',{name:/去网易云听/})
  assert.equal(await out.getAttribute('href'),saved.url)
  assert.equal(await out.getAttribute('target'),'_blank')
  assert.equal((await media()).src,'')
  await remove('tracks',trackId);trackId=undefined
  const remaining=(await (await guest.request.get('/api/public/tapes')).json()).find(t=>t.id===tapeId)
  assert.deepEqual(remaining.items,['rain','sun'])
  await remove('tapes',tapeId);tapeId=undefined
  console.log('PASS',engine,'作者权限、外链规范化、歌单顺序、下架同步，未访问外部平台')
  await p.goto('/')
  await p.locator('#hero').waitFor()
  for(const width of [320,390,1440]){
    await p.setViewportSize({width,height:width<450?760:980})
    await fits(p,'首页随身听 '+width)
    await button(p,'按下随身听播放键').click()
    await p.waitForFunction(()=>document.documentElement.dataset.playing==='true')
    await p.locator('.listen-home[data-dot=wave]').waitFor()
    assert.equal(await p.locator('.listen-flight:visible').count(),1)
    const wave=await p.locator('.listen-wave').boundingBox()
    assert.ok(wave.y>0 && wave.y+wave.height<=(width<450?760:980))
    await button(p,'按下随身听暂停键').click()
    assert.equal((await media()).paused,true)
    const slider=p.getByRole('slider',{name:'首屏播放进度'})
    await slider.focus()
    await slider.press('Home')
    await slider.press('ArrowRight')
    await p.waitForFunction(()=>Math.abs(document.querySelector('audio').currentTime-1)<.15)
    await shot(p,'home-wave-'+width)
    await slider.press('End')
    await p.locator('.listen-home[data-dot=heading]').waitFor()
    assert.equal(await p.locator('.listen-flight:visible').count(),0)
  }
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.setViewportSize({width:390,height:844})
  await p.evaluate(()=>{scrollTo(0,0);document.querySelector('.listen-home').dataset.timeline=''})
  await p.evaluate(()=>{
    const deck=document.querySelector('.listen-home')
    new MutationObserver(records=>{
      for(const item of records)deck.dataset.timeline+=item.oldValue+' '
    }).observe(deck,{attributes:true,attributeFilter:['data-dot'],attributeOldValue:true})
  })
  await p.locator('.listen-round').click()
  await p.locator('.listen-home[data-dot=wave]').waitFor()
  await p.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}))
  await p.locator('.listen-mini').waitFor()
  await p.evaluate(()=>{
    const wave=document.querySelector('.listen-wave')
    window.waveWrites=0
    window.waveWatch=new MutationObserver(entries=>{window.waveWrites+=entries.length})
    window.waveWatch.observe(wave,{attributes:true,characterData:true,subtree:true})
  })
  const offscreen=await media()
  await p.waitForFunction(t=>document.querySelector('audio').currentTime>t+.5,offscreen.pos)
  assert.equal(await p.evaluate(()=>{window.waveWatch.disconnect();return window.waveWrites}),0,'离屏时不应更新波形')
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
  await p.locator('.listen-mini').waitFor({state:'hidden'})
  await p.locator('.listen-flight').waitFor()
  await p.getByRole('slider',{name:'首屏播放进度'}).press('End')
  await p.locator('.listen-home[data-dot=heading]').waitFor()
  assert.match(await p.locator('.listen-home').getAttribute('data-timeline'),/landing.*wave.*returning/)
  console.log('PASS',engine,'首页实体键、波形进度、黄点飞行及归位、减少动态、迷你吸附和导航收纳')
  // Keep an actual audio request pending, then fail it and verify a real retry.
  await p.goto('/')
  let release
  const gate=new Promise(resolve=>{release=resolve})
  const failed='**/audio/*.mp3'
  await p.locator('.listen-hardware').waitFor()
  if(engine==='webkit'){
    // Win WebKit uses its own media loader, bypassing Playwright routing.
    // Direct just this first source request to a missing file on the QA server.
    // The browser emits the real media error and the retry uses the real song.
    await p.evaluate(()=>{
      const el=document.querySelector('audio')
      const src=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src')
      Object.defineProperty(el,'src',{configurable:true,get:src.get,set(){
        delete this.src
        src.set.call(this,'/audio/qa-unavailable.mp3')
      }})
    })
  }else await p.route(failed,async route=>{
    await gate
    await route.fulfill({status:503,body:'QA unavailable'})
  })
  await p.locator('.listen-round').click()
  try {
    if(engine!=='webkit')await p.locator('.listen-caption [role=status]').filter({hasText:'正在缓冲'}).waitFor()
    assert.equal(await p.locator('.listen-flight:visible').count(),0)
  } finally {release()}
  await p.locator('.listen-round[aria-label="重试播放"]').waitFor()
  await p.unroute(failed)
  await p.locator('.listen-round').click()
  await p.waitForFunction(()=>document.documentElement.dataset.playing==='true')
  await p.locator('.listen-round').click()
  assert.ok((await media()).paused)
  console.log('PASS',engine,'离屏零波形写入、真实音频等待、服务不可用与重试恢复')
  await finish()
} finally {
  if(browser.isConnected()){
    await remove('tapes',tapeId)
    await remove('tracks',trackId)
    await browser.close()
  }
}
