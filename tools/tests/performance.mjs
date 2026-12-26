// Run on an idle machine. Only loopback services are sampled. Timings are
// laboratory observations, never field INP or a substitute for device tests.
import {browser,origin,result,engine,finish} from './browser.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'

const baseURL=process.argv.includes('--demo')?'http://127.0.0.1:3370':origin
const entries=[]
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)]
try{
  assert.equal(engine,'edge','需要 Edge 的性能观察与网络仿真支持')
  for(const mode of ['desktop','phone']){
    for(let run=1;run<=3;run++){
      const phone=mode==='phone'
      const ctx=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1366,height:816},
        locale:'zh-CN',isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,baseURL})
      const p=await ctx.newPage()
      const cdp=await ctx.newCDPSession(p)
      await cdp.send('Network.enable')
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
      if(phone){
        await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
        await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:120,downloadThroughput:500000,uploadThroughput:200000})
      }
      await p.addInitScript(()=>{
        const data=window.sample={long:[],lcp:[],shifts:0,ready:null}
        const watch=(type,fn)=>new PerformanceObserver(list=>list.getEntries().forEach(fn)).observe({type,buffered:true})
        watch('longtask',e=>{if(e.startTime<5000)data.long.push(e.duration)})
        watch('largest-contentful-paint',e=>data.lcp.push([Math.round(e.startTime),e.element?.id||e.element?.tagName]))
        watch('layout-shift',e=>{if(!e.hadRecentInput)data.shifts+=e.value})
        function tick(t){
          if(document.querySelector('.listen-hardware'))data.ready=Math.round(t)
          else if(t<12500)requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
      const response=await p.goto('/?theme=day',{waitUntil:'domcontentloaded',timeout:40000})
      assert.equal(response.status(),200)
      await p.waitForFunction(ms=>performance.now()>=ms,phone?8500:5000,{timeout:30000})
      const row=await p.evaluate(()=>{
        const resources=performance.getEntriesByType('resource')
        const early=resources.filter(e=>e.startTime<5000)
        const size=list=>Math.round(list.reduce((n,e)=>n+e.transferSize,0)/1024)
        const data=window.sample
        return {
          ttfb:Math.round(performance.getEntriesByType('navigation')[0].responseStart),
          fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
          lcp:data.lcp.at(-1)?.[0],element:data.lcp.at(-1)?.[1],ready:data.ready,
          maxTask:Math.max(0,...data.long),shifts:data.shifts,
          kib:size(early),fontKiB:size(early.filter(e=>e.name.includes('.woff'))),
          songs:resources.filter(e=>e.name.includes('.mp3')).length,
          pictures:resources.filter(e=>/(mobile-|listening-|large-night)\w*21\./.test(e.name)).length,
          hero:document.getElementById('hero')?.naturalWidth>0
        }
      })
      entries.push({mode,run,...row})
      writeFileSync(join(result,'studio-performance.json'),JSON.stringify({edge:browser.version(),entries},null,2)+'\n')
      console.log(mode,run,JSON.stringify(row))
      assert.ok(row.ready&&row.hero&&row.lcp,'主图和控件必须在观察期内出现')
      assert.equal(row.songs,0,'首次播放前不可下载音频')
      assert.equal(row.pictures,1,'首页只能请求一张主图')
      assert.ok(row.shifts<=.1,'首屏布局偏移超出预算')
      await ctx.close()
    }
    const rows=entries.filter(r=>r.mode===mode)
    const fields=['ttfb','fcp','lcp','ready','maxTask','kib']
    console.log('MEDIAN',mode,Object.fromEntries(fields.map(f=>[f,median(rows.map(r=>r[f]))])))
  }
  await finish()
}finally{await browser.close()}
