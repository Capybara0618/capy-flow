// Exercise the full-motion UI separately from the reduced-motion post.mjs and social.mjs suites.
// browser.mjs only uses the QA origin, isolated account and local QA media.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {setup,button,finish,fits,shot,login,sampleImage,engine} from './browser.mjs'

const reader=await setup(320,760),author=await setup(1024,820)
const page=await reader.newPage()
const id=randomUUID(),target='/api/owner/moments/'+id
let receipt='',published=false
async function write(context,path,data){
  const {csrf}=await (await context.request.get('/api/session')).json()
  const headers={'X-CSRF-TOKEN':csrf}
  if(Buffer.isBuffer(data))headers['Content-Type']='image/png'
  const r=await context.request.post(path,{headers,data})
  assert.equal(r.status(),200,path)
  return r.json()
}
async function slide(locator,dx){
  const box=await locator.boundingBox()
  assert.ok(box)
  const x=box.x+box.width/2,y=box.y+box.height/2
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+dx,y,{steps:6})
  await page.mouse.up()
}
async function animated(name){
  await page.waitForFunction(key=>window.motionSeen.includes(key),name)
}
try {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.addInitScript(()=>{
    window.motionSeen=[]
    document.addEventListener('animationstart',e=>window.motionSeen.push(e.animationName))
  })
  await page.goto('/lab/?pose=拍照')
  const cycle=button(page,'切换明信片造型')
  await cycle.focus()
  await page.keyboard.press('ArrowRight')
  await page.locator('.post-poses [aria-pressed=true]').filter({hasText:'听歌'}).waitFor()
  await slide(cycle,76)
  await page.locator('.post-poses [aria-pressed=true]').filter({hasText:'拍照'}).waitFor()
  await button(page,'写明信片').click()
  await page.getByLabel('祝福语').fill('微风吹过明信片')
  await button(page,'写好了').click()
  await button(page,'生成拆信链接').click()
  const url=await page.getByLabel('拆信链接',{exact:true}).inputValue()
  receipt=new URL(await page.getByLabel('取信凭条',{exact:true}).inputValue()).hash.slice(1)
  await animated('post-strike')
  await fits(page,'邮戳与凭条')
  await page.goto(url)
  await button(page,'打开信封').click()
  await animated('post-lift')
  await button(page,'收起信件').click()
  await button(page,'拆开看看').waitFor()
  await animated('post-unseal')
  await fits(page,'重新封口')
  await shot(page,'motion-envelope')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.evaluate(()=>{window.motionSeen=[]})
  await button(page,'拆开看看').click()
  await button(page,'收起信件').waitFor()
  assert.deepEqual(await page.evaluate(()=>window.motionSeen.filter(k=>k.startsWith('post-'))),[])
  console.log('PASS',engine,'键盘换造型、拖动、盖戳、拆信、收信及减少动效')

  const a=await author.newPage()
  await a.goto('/studio/')
  await login(a)
  const sample=await sampleImage()
  const media=[]
  for(let i=0;i<2;i++)media.push((await write(author,'/api/owner/media',sample.buffer)).url.split('/').pop())
  await write(author,target,{stamp:0,action:'publish',body:'水豚的周末相册',media,home:false})
  published=true
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/moments/'+id+'/?theme=night')
  const entry=page.locator('.cf-entry.chosen')
  await button(entry,'查看第 1 张照片').click()
  await animated('cf-zoom')
  await slide(page.locator('#cf-photo img'),-68)
  await page.locator('#cf-photo img[alt="碎片配图 2"]').waitFor()
  await animated('cf-slide')
  await page.keyboard.press('ArrowLeft')
  await page.locator('#cf-photo img[alt="碎片配图 1"]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('#cf-photo').waitFor({state:'detached'})
  await button(entry,'点赞').click()
  await animated('cf-pop')
  await button(entry,'取消赞').click()
  await animated('cf-release')
  const message='风停了，照片留下来了。'
  await entry.getByLabel('评论内容').fill(message)
  await button(entry,'评论').click()
  await entry.locator('.cf-drawer[inert]').waitFor({state:'attached'})
  await button(entry,'评论').click()
  assert.equal(await entry.getByLabel('评论内容').inputValue(),message)
  await entry.getByLabel('昵称',{exact:true}).fill('水边的读者')
  await button(entry,'发表评论').click()
  await animated('cf-note-in')
  await fits(page,'窄屏相册与评论')
  await shot(page,'motion-comments')
  console.log('PASS',engine,'相册拖动、方向键、点赞反馈、保留评论草稿与新留言动效')
} finally {
  try {
    if(receipt)await write(reader,'/api/public/post/withdraw',{key:receipt})
    if(published){
      const entries=await (await author.request.get('/api/owner/moments')).json()
      await write(author,target,{action:'withdraw',stamp:entries.find(row=>row.id===id).stamp})
    }
  } finally {await finish()}
}
