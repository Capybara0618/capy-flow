import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {browser,button,engine,finish,fits,login,setup} from './browser.mjs'

const guest=await setup(320,720)
const owner=await setup()
const p=await guest.newPage()
const editor=await owner.newPage()
const api='/api/public/'
const article='/api/owner/articles/'+randomUUID()
async function get(path) {
  const r=await guest.request.get(path)
  assert.equal(r.status(),200,path)
  return r.json()
}
async function write(path,data,method='POST') {
  const {csrf}=await (await owner.request.get('/api/session')).json()
  const r=await owner.request.fetch(path,{method,data,headers:{'X-CSRF-TOKEN':csrf}})
  assert.equal(r.status(),200,path)
  return r.json()
}
const query=(term,source='articles')=>get(api+'lookup/'+source+'?'+new URLSearchParams({q:term}))
const seed=randomUUID().slice(0,8)
const original='橘窗%_'+seed
const next='草稿未公开'+seed
let entry
async function save(term) {
  const draft={title:'检索验收'+seed,excerpt:'雨后',category:'project',tags:'雨天'+seed,
    body:'## 木窗\n\n'+'草地'.repeat(400)+' **'+term+'** 窗外。'}
  const result=await write(article,{requestId:randomUUID(),stamp:entry?.stamp??0,draft},'PUT')
  entry=result.current.entry
}
async function action(operation) {
  const result=await write(article+'/actions',{action:operation,stamp:entry.stamp,
    ...(operation==='publish'?{number:entry.draftNo}:{})})
  entry=result.entry
}
try {
  await editor.goto('/studio/')
  await login(editor)
  try {
    await save(original)
    assert.deepEqual(await query(original),[])
    await action('publish')
    const [hit]=await query(original)
    assert.equal(hit.id,entry.slug)
    assert.ok(hit.detail.includes(original) && hit.detail.length<=98)
    assert.ok((await query('雨天'+seed)).some(h=>h.id===entry.slug))
    assert.ok((await query('项目记录')).length<=12)
    assert.ok((await query('橘')).length<=12)
    assert.ok((await query('橘子汽水','tracks')).some(h=>h.id==='sun'))
    assert.equal((await guest.request.get(api+'lookup/articles?q='+'x'.repeat(65))).status(),422)
    const home=await get(api+'home')
    assert.ok(home.stories.length<=3)
    if (home.pinned) assert.equal(home.stories[0].slug,home.pinned)
    if (home.moment) assert.ok(home.moment.media.length<=1)
    await save(next)
    assert.deepEqual(await query(next),[])
    assert.ok((await query(original)).some(h=>h.id===entry.slug))
    await action('publish')
    assert.deepEqual(await query(original),[])
    assert.ok((await query(next)).some(h=>h.id===entry.slug))
    assert.ok((await get('/reading/search.json')).find(h=>h.slug===entry.slug).text.includes(next))
    await action('withdraw')
    assert.deepEqual(await query(next),[])
    assert.ok(!(await get(api+'home')).stories.some(h=>h.slug===entry.slug))
    assert.ok(!(await get('/reading/search.json')).some(h=>h.slug===entry.slug))
    console.log('PASS',engine,'公开版本、局部正文和标签、撤回、原索引兼容、首页上限')
  } finally {
    if (entry?.liveNo) await action('withdraw')
    if (entry && !entry.trashedAt) await action('trash')
  }

  await p.goto('/?theme=night')
  const input=p.getByRole('combobox')
  const calls=[]
  let release
  const delayed=new Promise(resolve=>{release=resolve})
  let failed=true
  await p.route('**/api/public/lookup/**',async route=>{
    const url=new URL(route.request().url())
    const source=url.pathname.split('/').at(-1)
    calls.push(source)
    if (source==='articles') await delayed
    if (source==='moments' && failed) {
      failed=false
      return route.fulfill({status:503,json:{}})
    }
    return route.fulfill({json:[{id:source==='tracks'?'sun':seed,
      title:source+'柑橘',label:'测试',detail:'晚到结果'}]})
  })
  await button(p,'全站搜索').click()
  await input.evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true})))
  await input.fill('gan')
  await input.press('Enter')
  await p.waitForTimeout(275)
  assert.equal(calls.length,0,'输入法组合期间不请求或跳转')
  await input.evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})))
  await input.fill('柑橘')
  const options=p.locator('#results [role=option]')
  await options.filter({hasText:'tracks柑橘'}).waitFor()
  const chosen=input.getAttribute.bind(input,'aria-activedescendant')
  const before=await chosen()
  assert.ok(before?.includes('tracks'))
  await p.getByRole('alert').filter({hasText:'碎片'}).waitFor()
  await button(p,'重试').click()
  await options.filter({hasText:'moments柑橘'}).waitFor()
  release()
  await options.filter({hasText:'articles柑橘'}).waitFor()
  assert.equal(await chosen(),before)
  assert.equal(calls.filter(c=>c==='tracks').length,1,'只重试失败来源')
  await fits(p,'搜索 320px')
  await input.press('Enter')
  await p.waitForURL('**/listen/?track=sun')
  console.log('PASS',engine,'输入法组合、分来源重试、乱序返回、键盘稳定选择与窄屏')
  await finish()
} finally {await browser.close()}
