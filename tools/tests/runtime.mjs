import test from 'node:test'
import assert from 'node:assert/strict'
import {settings,recording,discovery} from '../../frontend/runtime.mjs'

test('本机、容器预览、正式站不混用',()=>{
  const preview={CAPY_DEPLOY:'preview',CAPY_API:'http://api:3310'}
  assert.equal(settings({}).bind,'127.0.0.1')
  assert.equal(settings(preview).host,'127.0.0.1:18181')
  assert.throws(()=>settings({...preview,NEXT_PUBLIC_SITE_URL:'https://capyflow.cn'}))
  assert.throws(()=>settings({...preview,CAPY_DEPLOY:'live'}))
  assert.throws(()=>settings({CAPY_API:'https://example.org'}))
  assert.equal(settings({...preview,CAPY_DEPLOY:'live',NEXT_PUBLIC_SITE_URL:'https://capyflow.cn',
    NEXT_PUBLIC_ICP_NUMBER:'浙ICP备000000号-1'}).host,'capyflow.cn')
})
function result(){
  return {setHeader(){},writeHead(code,headers){Object.assign(this,{code,headers});return this},end(body){this.body=body}}
}
test('只有内置曲目允许分段播放',()=>{
  for(const name of ['sun','rain']) {
    const res=result()
    const play=range=>recording('/audio/'+name+'.mp3',{method:'GET',headers:{range}},res)
    play('bytes=0-7')
    assert.equal(res.code,206)
    assert.equal(res.body.length,8)
    play('bytes=-4')
    assert.equal(res.body.length,4)
    play('bytes=10-1')
    assert.equal(res.code,416)
    assert.equal(recording('/audio/../file',{},res),false)
  }
})
test('预览禁止收录，正式站地图只包含公开页面',async t=>{
  const res=result()
  await discovery('/robots.txt',res,settings({}))
  assert.match(res.body,/Disallow: \/\n/)
  const slug='p-'+'a'.repeat(36)
  t.mock.method(globalThis,'fetch',async url=>{
    assert.match(url,/\/api\/public\/articles$/)
    return Response.json([{slug},{slug:'../studio/'}])
  })
  await discovery('/sitemap.xml',res,{live:true,origin:'https://capyflow.cn',api:new URL('http://api:3310')})
  assert.match(res.body,new RegExp(slug))
  assert.doesNotMatch(res.body,/studio|inbox|\/open\//)
})
