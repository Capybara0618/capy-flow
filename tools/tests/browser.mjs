// Helpers for local functional tests. The port, files and login all refer to the isolated QA instance.
import {createRequire} from 'node:module'
import {readFileSync,existsSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'

export const root=fileURLToPath(new URL('../../',import.meta.url))
const cache=join(root,'.cache','studio')
const web=join(root,'frontend')
export const result=join(cache,'checks')
mkdirSync(result,{recursive:true})
if (existsSync(join(root,'.cache/site/test-browsers')))
  process.env.PLAYWRIGHT_BROWSERS_PATH ||= join(root,'.cache/site/test-browsers')
const require=createRequire(resolve(web,'package.json'))
export const sharp=require('sharp')
const {chromium,webkit}=require('playwright')
export const engine=process.argv.includes('--webkit')?'webkit':'edge'
export const origin='http://127.0.0.1:3350'
export const browser=await (engine==='webkit'?webkit.launch():chromium.launch({channel:'msedge'}))
export const errors=[]
export async function setup(width=1440,height=980,touch=false) {
  const context=await browser.newContext({locale:'zh-CN',colorScheme:'light',reducedMotion:'reduce',
    viewport:{width,height},baseURL:origin,hasTouch:touch,isMobile:touch})
  context.on('page',p=>p.on('pageerror',ex=>errors.push(ex.message.slice(0,220))))
  await context.route('**/*',route=>{
    const url=route.request().url()
    if (!url.startsWith(origin+'/')) {
      errors.push('意外的外部请求')
      return route.abort()
    }
    return route.continue()
  })
  context.setDefaultTimeout(8000)
  return context
}
export const button=(page,name)=>page.getByRole('button',{name,exact:true})
export const text=(page,name)=>page.getByText(name,{exact:true})
export async function login(p) {
  await p.getByLabel('本机登录码').fill(readFileSync(join(cache,'qa','作者登录码.txt'),'utf8').trim())
  await button(p,'进入工作台').click()
  await p.locator('.dashboard,.manager,.editor-layout').first().waitFor()
}
export async function shot(page,name) {
  await page.evaluate(async()=>{
    await document.fonts.ready
    const art=document.querySelector('.maker,.reading-pet,.pet')
    const src=art?getComputedStyle(art).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1]:null
    if(src) {
      const image=new Image()
      image.src=src
      await image.decode()
    }
    await Promise.all([...document.images].map(el=>el.decode().catch(()=>{})))
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  })
  const buffer=await page.screenshot({animations:'disabled',path:join(result,engine+'-'+name+'.png')})
  await sharp(buffer).resize({width:850,withoutEnlargement:true}).png().toFile(join(result,engine+'-'+name+'-sm.png'))
}
export async function fits(page,label='') {
  const excess=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
  assert.ok(excess<=1,label+' 页面横向溢出 '+excess+' px')
}
export async function seeGuest(p,path) {
  const r=await p.goto(path)
  return r?.status()
}
export async function sampleImage() {
  return {name:'水豚的听歌房.png',mimeType:'image/png',buffer:await sharp(join(root,'frontend/public/share.jpg'))
    .resize({width:1200,withoutEnlargement:true}).png().toBuffer()}
}
export async function saved(p) {
  await p.locator('.save-state.saved').waitFor()
  const id=new URL(p.url()).searchParams.get('id')
  assert.ok(id)
  return id
}
export async function entry(ctx,id) {
  const response=await ctx.request.get('/api/owner/articles/'+id)
  assert.equal(response.status(),200)
  return (await response.json()).entry
}
export async function audience(ctx,slug,title,pinned=false) {
  for (const path of ['/writing/','/reading/feed.xml','/reading/search.json','/','/writing/'+slug+'/']) {
    const response=await ctx.request.get(path)
    assert.equal(response.status(),!title&&path.startsWith('/writing/p-')?404:200,path)
    const body=await response.text()
    if (!title || path==='/'&&!pinned) assert.ok(!body.includes(slug),'页面不应含有文章 '+path)
    else {
      assert.ok(body.includes(slug),'缺少文章 '+path)
      assert.ok(body.includes(title),'缺少标题 '+path)
    }
  }
}
export async function finish() {
  await browser.close()
  assert.deepEqual(errors,[])
}
