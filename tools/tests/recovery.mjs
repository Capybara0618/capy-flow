import {setup,button,login,shot,browser,finish,saved,engine,entry,origin} from './browser.mjs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'

const ctx=await setup(1280,850)
const second=await setup(390,844)
const p=await ctx.newPage()
const other=await second.newPage()
const label='同步演练 '+randomUUID().slice(0,6)
const value=page=>page.getByLabel('Markdown 正文')
let stage='before'
try {
  await p.goto('/studio/')
  await login(p)
  await button(p,'写文章').click()
  await p.getByLabel('文章标题').fill(label)
  await button(p,'Markdown').click()
  await value(p).fill('写在窗边。')
  await p.keyboard.press('Control+s')
  const id=await saved(p)
  const path='/api/owner/articles/'+id
  const url='/studio/?view=edit&id='+id
  const detail=async()=>await (await ctx.request.get(path)).json()
  stage='offline'
  await ctx.setOffline(true)
  await value(p).fill('写在窗边。\n\n第二段，断网也不能丢。')
  await p.locator('.save-state.failed').waitFor()
  assert.equal(await value(p).inputValue(),'写在窗边。\n\n第二段，断网也不能丢。')
  await shot(p,'offline')
  await ctx.setOffline(false)
  await saved(p)
  const check1=await detail()
  assert.equal(check1.draft.body,await value(p).inputValue())
  assert.equal(check1.history.length,2)
  console.log('PASS',engine,'断网保留、重连自动保存、Ctrl+S')

  stage='retry'
  let intercepted=0
  const drop=async route=>{
    if(route.request().method()!=='PUT')return route.continue()
    intercepted++
    await route.fetch()
    await route.abort()
  }
  await p.route(origin+path,drop)
  await value(p).fill('这次服务端已保存，但请求没有收到回复。')
  await p.keyboard.press('Control+s')
  await p.locator('.save-state.failed').waitFor()
  assert.equal(intercepted,1)
  await p.unroute(origin+path,drop)
  await button(p,'重试保存').click()
  await saved(p)
  assert.equal((await detail()).history.length,3)
  console.log('PASS',engine,'响应丢失后重试只产生一个版本')

  stage='two devices'
  await other.goto(url)
  await login(other)
  await button(other,'Markdown').click()
  assert.equal(await value(other).inputValue(),await value(p).inputValue())
  await value(p).fill('来自电脑，仍要保留。')
  await saved(p)
  await value(other).fill('来自手机，仍要保留。')
  await other.locator('.conflict-versions').waitFor()
  await shot(other,'conflict')
  await button(other,'继续写本页内容').click()
  await saved(other)
  const result=await detail()
  assert.equal(result.draft.body,'来自手机，仍要保留。')
  assert.equal(result.history.length,6)
  assert.equal(result.history[1].source,'conflict')
  const old=await (await ctx.request.get(path+'/versions/4')).json()
  assert.equal(old.body,'来自电脑，仍要保留。')
  await value(p).fill('电脑未刷新的另一份。')
  await p.keyboard.press('Control+s')
  await button(p,'使用服务器版本').click()
  assert.equal(await value(p).inputValue(),'来自手机，仍要保留。')
  const previous=await (await ctx.request.get(path+'/versions/7')).json()
  assert.equal(previous.body,'电脑未刷新的另一份。')
  console.log('PASS',engine,'双会话冲突，两种选择均保留历史')

  stage='save in progress'
  let unblock
  const blocked=new Promise(resolve=>{unblock=resolve})
  let releaseIncoming
  const started=new Promise(resolve=>{releaseIncoming=resolve})
  const waitFirst=async route=>{
    if(route.request().method()!=='PUT')return route.continue()
    releaseIncoming()
    await blocked
    await route.continue()
  }
  await p.route(origin+path,waitFirst)
  await value(p).fill('第一行。')
  await p.keyboard.press('Control+s')
  await started
  await value(p).fill('第一行。\n\n第二行还在写。')
  unblock()
  await saved(p)
  assert.equal((await detail()).draft.body,'第一行。\n\n第二行还在写。')
  await p.unroute(origin+path,waitFirst)
  console.log('PASS',engine,'保存中继续输入，最后一次修改完整落库')

  stage='expired'
  await ctx.clearCookies()
  await value(p).fill('登录过期时输入的文本。')
  await p.keyboard.press('Control+s')
  await p.locator('.signin').waitFor()
  assert.equal(await value(p).inputValue(),'登录过期时输入的文本。')
  await login(p)
  await saved(p)
  assert.equal((await detail()).draft.body,'登录过期时输入的文本。')
  console.log('PASS',engine,'会话失效后重新登录并保留编辑')

  stage='logout'
  await button(p,'保存并返回').click()
  await button(p,'退出登录').click()
  await p.getByLabel('本机登录码').waitFor()
  assert.equal((await ctx.request.get(path)).status(),401)
  await p.goBack()
  await p.getByLabel('本机登录码').waitFor()
  assert.ok(!(await p.locator('body').innerText()).includes(label))
  assert.equal((await entry(second,id)).title,label)
  console.log('PASS',engine,'退出后返回不显示旧稿')
  await finish()
} catch(e) {
  console.error('测试环节',stage)
  throw e
} finally {await browser.close()}
