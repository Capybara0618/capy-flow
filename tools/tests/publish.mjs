import {setup,button,text,login,shot,fits,browser,finish,sampleImage,entry,audience,saved,engine} from './browser.mjs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'

const writer=await setup()
const guest=await setup()
const p=await writer.newPage()
const v=await guest.newPage()
const click=async label=>button(p,label).click()
const publicTitle='听歌房的雨，是怎么下起来的？'
const hidden='私人修改-'+randomUUID().slice(0,10)
const body=[
  '最开始，我只想在窗户上画几滴雨。后来发现，窗外暗下来以后，沙发旁的灯也该亮了。',
  '## 先把窗和灯分开',
  '第一版里，选「下班路上」就会亮灯。试了几次，我发现了一个小问题。',
  '~~~js\nfunction nextTape(next) {\n  return next + 1\n}\n~~~',
  '## 四盘磁带，四种光',
  '| 时间 | 窗景 |\n| --- | --- |\n| 清晨 | 小雨 |\n| 入夜 | 星光 |',
  '在 $t = 2$ 的时候，音量轻轻落下。',
  '$$\n\\sum_{i=1}^n i = \\frac{n(n+1)}2\n$$',
  '## 留一盏灯',
  '> 听歌随记 · [窗边的雨](https://example.org/listen/one)',
  '图片位置'
].join('\n\n')
let stage='login'
try {
  await p.goto('/studio/')
  await login(p)
  await click('写文章')
  await p.getByLabel('文章标题').fill(publicTitle)
  await p.getByRole('combobox',{name:'分类'}).selectOption('project')
  await p.getByLabel('摘要').fill('点一盘磁带，窗外就下起雨。做听歌房时，我把窗景和灯光拆成了两个开关。')
  await p.getByLabel('标签').fill('Capy Flow，交互设计')
  await click('Markdown')
  const source=p.getByLabel('Markdown 正文')
  await source.fill(body)
  await source.evaluate(el=>{el.setSelectionRange(el.value.length-4,el.value.length);el.dispatchEvent(new Event('select',{bubbles:true}))})
  await source.press('End')
  await p.locator('input[type=file][accept*="image/png"]').setInputFiles(await sampleImage())
  await p.waitForFunction(()=>document.querySelector('.source-input')?.value.includes('/api/media/'))
  const raw=await source.inputValue()
  const photo=raw.match(/!\[文章配图\]\((\/api\/media\/[0-9a-f-]+)\)/)
  assert.ok(photo)
  const original=body.replace('图片位置','').replace('## 先把窗和灯分开',photo[0]+'\n\n## 先把窗和灯分开').trim()
  await source.fill(original)
  await click('可视化')
  const id=await saved(p)
  assert.equal(await p.locator('.prose table').count(),1)
  assert.equal(await p.locator('.prose .katex').count(),2)
  assert.equal(await p.locator('.prose pre code .hljs-keyword').count()>0,true)
  await p.evaluate(()=>scrollTo(0,0))
  await shot(p,'writing')
  await click('Markdown')
  assert.equal(await source.inputValue(),original)
  await click('可视化')
  let data=await entry(writer,id)
  const slug=data.slug
  stage='draft'
  await audience(guest,slug,null)
  assert.equal((await guest.request.get(photo[1])).status(),404)
  await click('预览')
  const frame=p.frameLocator('iframe')
  await frame.locator('.story-body table').waitFor()
  const previewLink=await p.locator('iframe').getAttribute('src')
  await v.goto(previewLink)
  await v.locator('.preview-info').filter({hasText:'登录'}).waitFor()
  assert.ok(!(await v.locator('body').innerText()).includes(publicTitle))
  assert.equal(await frame.locator('.story-body .katex').count(),2)
  await click('手机')
  await p.waitForFunction(()=>document.querySelector('iframe').clientWidth<=390)
  await shot(p,'phone-preview')
  await click('电脑')
  await p.waitForFunction(()=>document.querySelector('iframe').clientWidth>=1280)
  await shot(p,'desk-preview')
  console.log('PASS',engine,'双模式无损、图文表格公式、作者预览和访客隔离')
  stage='publish'
  await click('发布设置')
  await p.locator('.publish-form').waitFor()
  await p.getByLabel('在首页置顶').check()
  await click('确认发布')
  await p.locator('.public-state a').waitFor()
  await audience(guest,slug,publicTitle,true)
  assert.equal((await guest.request.get(photo[1])).status(),200)
  await v.goto('/writing/'+slug+'/')
  await v.locator('.story-body img').waitFor()
  await fits(v,'reader')
  assert.equal(await v.locator('.story-body .katex').count(),2)
  assert.equal(await v.locator('.story-body table').count(),1)
  assert.equal(await v.locator('.story-body a').getAttribute('href'),'https://example.org/listen/one')
  await shot(v,'article')
  await v.getByRole('button',{name:'放大文章配图'}).click()
  await v.getByRole('dialog',{name:'大图预览'}).waitFor()
  await v.keyboard.press('Escape')
  await v.locator('#lightbox').waitFor({state:'hidden'})
  // The reader intentionally moves focus on the frame after closing a possible TOC dialog.
  for(const n of [2,1,3,2,1]) {
    await v.locator('.rail .toc a').nth(n-1).click()
    await v.waitForFunction(id=>document.activeElement?.id===id,'section-'+n,{timeout:1600})
    assert.ok(await v.locator('#section-'+n).evaluate(el=>{
      const rect=el.getBoundingClientRect()
      return rect.top>=0 && rect.top<innerHeight
    }))
  }
  await v.goto('/writing/')
  await button(v,'项目记录').click()
  await v.locator('[href*="'+slug+'"]').first().waitFor()
  await v.keyboard.press('Control+k')
  await v.locator('dialog input').fill('窗景和灯光')
  await v.locator('dialog').getByText(publicTitle,{exact:false}).first().waitFor()
  await v.keyboard.press('Escape')
  await shot(v,'archive')
  console.log('PASS',engine,'实际发布、首页置顶、阅读、分类、搜索和 RSS')
  stage='private edit'
  const published=await entry(writer,id)
  await click('编辑文章')
  await p.getByLabel('文章标题').fill(hidden)
  await click('Markdown')
  await source.fill('更新中的正文 '+hidden)
  await saved(p)
  await audience(guest,slug,publicTitle,true)
  for(const path of ['/','/writing/','/reading/search.json','/reading/feed.xml','/writing/'+slug+'/']) {
    const response=await guest.request.get(path)
    assert.ok(!(await response.text()).includes(hidden),path)
  }
  await click('保存并返回')
  await p.locator('.timeline').waitFor()
  await click('恢复第 '+published.draftNo+' 版')
  await click('恢复为新草稿')
  await text(p,publicTitle).first().waitFor()
  await p.locator('.publish-form').waitFor({state:'hidden'})
  const restored=await entry(writer,id)
  assert.equal(restored.title,publicTitle)
  assert.equal(restored.liveNo,published.draftNo)
  assert.ok(restored.draftNo>restored.liveNo+1)
  await shot(p,'history')
  await click('更新设置')
  await click('确认更新')
  await p.locator('.publish-form').waitFor({state:'hidden'})
  data=await entry(writer,id)
  assert.equal(data.draftNo,data.liveNo)
  console.log('PASS',engine,'旧版持续可读、历史恢复与作者确认更新')
  stage='withdraw'
  await click('更多文章操作')
  await click('撤回发布')
  await click('撤回发布')
  await p.locator('.publish-form').waitFor({state:'hidden'})
  await audience(guest,slug,null)
  assert.equal((await guest.request.get(photo[1])).status(),404)
  await click('更多文章操作')
  await click('移入回收站')
  await click('移入回收站')
  await click('恢复到草稿箱')
  await click('恢复为草稿')
  await p.locator('.publish-form').waitFor({state:'hidden'})
  data=await entry(writer,id)
  assert.equal(data.liveNo,null)
  assert.equal(data.trashedAt,null)
  await audience(guest,slug,null)
  console.log('PASS',engine,'撤回五处同步、图片撤下、回收站恢复仅作者可见')
  await finish()
} catch(e) {
  console.error('测试环节',stage)
  if(stage!=='login') await shot(p,'error-publish').catch(()=>{})
  throw e
} finally {
  await browser.close()
}
