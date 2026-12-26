import {setup,button,shot,fits,browser,finish,engine} from './browser.mjs'
import assert from 'node:assert/strict'

const guest=await setup()
const p=await guest.newPage()
const links=['/writing/','/lab/','/moments/','/listen/','/me/']
try{
  await p.goto('/')
  assert.equal(await p.locator('audio').getAttribute('src'),null)
  assert.deepEqual(await p.locator('header nav a').evaluateAll(list=>list.map(a=>a.pathname)),links)
  await shot(p,'discover-home')
  await button(p,'全站搜索').click()
  const term=p.getByRole('combobox')
  await term.fill('橘子汽水')
  await p.locator('#results [role=option]').filter({hasText:'午后的橘子汽水'}).waitFor()
  await term.press('Enter')
  await p.waitForURL('**/listen/?track=sun')
  await p.locator('.listen-scene').waitFor()
  await p.getByRole('dialog',{name:'听歌随记'}).waitFor()
  await p.keyboard.press('Escape')
  await p.locator('#listen-popup').waitFor({state:'hidden'})
  await p.keyboard.press('Control+k')
  await term.fill('明信片')
  await term.press('Enter')
  await p.waitForURL('**/post/')
  await button(p,'写明信片').waitFor()
  for(const width of [320,390,768,1024,1440]){
    await p.setViewportSize({width,height:width<500?720:930})
    await p.goto('/?theme='+(width===320||width===1440?'night':'day'))
    await p.locator('.listen-hardware').waitFor()
    await fits(p,'首页 '+width)
    const overlap=await p.locator('header').evaluate(header=>{
      const brand=header.querySelector('.brand').getBoundingClientRect()
      const links=[...header.querySelectorAll('nav a,button')].filter(a=>a.getBoundingClientRect().width)
      return brand.width<115 || links.some(a=>a.getBoundingClientRect().left<brand.right-1)
    })
    assert.equal(overlap,false,'header '+width)
    await button(p,'探索菜单').focus()
    await p.keyboard.press('Enter')
    await p.locator('#explore[open]').waitFor()
    await fits(p,'菜单 '+width)
    if(width===320||width===1440)await shot(p,'discover-menu-'+width)
    await p.keyboard.press('Escape')
    await p.locator('#explore').waitFor({state:'hidden'})
    assert.ok(await button(p,'探索菜单').evaluate(el=>document.activeElement===el))
    if(width===390||width===320)await shot(p,'discover-home-'+width)
  }
  console.log('PASS',engine,'首页、站内跳转、全站搜索、键盘菜单、窄屏及减少动效')
  for(const path of ['/api/owner/articles','/api/owner/moments','/api/owner/comments','/api/owner/post/reports']) {
    assert.equal((await guest.request.get(path)).status(),401,path)
  }
  for(const path of ['/','/post/open/','/post/inbox/','/studio/','/lab/','/listen/','/moments/']){
    const response=await guest.request.get(path)
    assert.equal(response.status(),200,path)
    assert.match(response.headers()['x-robots-tag'],/noindex/)
  }
  assert.equal((await guest.request.get('/sitemap.xml')).status(),404)
  console.log('PASS',engine,'预览禁止收录、后台访问限制')
  await finish()
} finally {await browser.close()}
