import {setup,button,login,shot,fits,browser,finish,saved,engine} from './browser.mjs'
import assert from 'node:assert/strict'

const ctx=await setup(390,844)
const p=await ctx.newPage()
const sizes=[320,360,375,390,430,560,561,740,741,768,939,940,1024,1251,1440]
const snapshots=new Set([320,390,1440])
async function audit(name,dialog=false) {
  for(const width of sizes) {
    await p.setViewportSize({width,height:width<450?width===320?660:844:960})
    await p.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
    await fits(p,name+' '+width)
    if (name==='schedule' && width<=390) {
      const rect=await button(p,'确认定时发布').boundingBox()
      assert.ok(rect && rect.y+rect.height<=p.viewportSize().height && rect.y>=0,'确认按钮在首屏内')
    }
    const bad=await p.evaluate(dialog=>{
      const root=dialog?document.querySelector('dialog[open]'):document
      if(!root)return ['no-dialog']
      const list=[...root.querySelectorAll('button,select,textarea,input:not([hidden]),.wordmark,.studio-side,.article-card,.board-grid,.top-right')]
      const expanded=list.filter(el=>{
        if(el.offsetWidth===0||!el.getClientRects().length)return false
        const rect=el.getBoundingClientRect()
        return (rect.left < -1||rect.right>innerWidth+1)&&!el.closest('.format-bar')
      })
      const bar=[...root.querySelectorAll('.editor-top .save-state,.editor-top .segment,.editor-top .wordmark,.editor-top .top-right')]
        .filter(el=>el.offsetWidth>0)
      for(let i=0;i<bar.length;i++) for(let j=i+1;j<bar.length;j++) {
        const a=bar[i],b=bar[j]
        if(a.contains(b)||b.contains(a)) continue
        const l=a.getBoundingClientRect(),r=b.getBoundingClientRect()
        if(Math.min(l.right,r.right)>Math.max(l.left,r.left)+1&&Math.min(l.bottom,r.bottom)>Math.max(l.top,r.top)+1)
          expanded.push(a,b)
      }
      return expanded.map(el=>el.className||el.tagName)
    },dialog)
    assert.deepEqual(bad,[],name+' '+width+' 超出屏幕或重叠 '+bad.join(', '))
    if(snapshots.has(width))await shot(p,name+'-'+width)
  }
  console.log('PASS',engine,name,sizes.length+' 档宽度')
  await p.setViewportSize({width:390,height:844})
}
let stage='login'
try {
  await p.goto('/studio/?theme=day')
  await p.getByLabel('本机登录码').waitFor()
  await audit('signin')
  await button(p,'切换到深色').click()
  await shot(p,'signin-night')
  await login(p)
  stage='board'
  await p.locator('.board-grid').waitFor()
  await audit('board-night')
  await button(p,'写文章').click()
  stage='editor'
  await p.getByLabel('文章标题').fill('水豚手边的几页日记')
  await button(p,'Markdown').click()
  await p.getByLabel('Markdown 正文').fill('风把窗帘吹开了。\n\n## 河边的早餐\n\n~~~ts\nconst near = '+JSON.stringify('散步看水豚'.repeat(30))+'\n~~~\n\n## 下午的雨\n\n| 一 | 二 | 三 | 四 |\n|---|---|---|---|\n| a | b | c | d |')
  await button(p,'可视化').click()
  await saved(p)
  await audit('visual-night')
  await button(p,'更多编辑操作').click()
  await button(p,'文章设置').click()
  await p.getByRole('dialog').getByLabel('摘要').fill('一部短短的日记。')
  await shot(p,'settings-night')
  await button(p,'关闭').click()
  await button(p,'切换到浅色').click()
  await saved(p)
  await button(p,'预览').click()
  const frame=p.frameLocator('iframe')
  await frame.locator('.story-body').waitFor()
  for(const size of ['手机','电脑']) {
    await button(p,size).click()
    await shot(p,'mobile-preview-'+size)
    await fits(p)
    assert.ok(await frame.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  await button(p,'发布设置').click()
  stage='schedule'
  await p.getByLabel('定时发布',{exact:true}).check()
  await audit('schedule',true)
  await button(p,'返回').click()
  stage='manager'
  await audit('manager')
  await button(p,'返回草稿箱').click()
  await audit('list')
  await finish()
} catch(e) {
  if(stage!=='login') await shot(p,'error-'+stage).catch(()=>{})
  throw e
} finally {await browser.close()}
