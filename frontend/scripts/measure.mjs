import {start} from './serve.mjs'
import {chromium} from 'playwright'
import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
import {mkdirSync, writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const dir=fileURLToPath(new URL('../../.cache/site/perf-'+Date.now()+'/',import.meta.url))
mkdirSync(dir,{recursive:true})
console.log(dir)
const {base,server}=await start({slow:true})
const browser=await chromium.launch({channel:'msedge'})
const rows=[]
async function run(width,theme,round,count=1) {
  const mobile=width===390
  const pages=await Promise.all(Array.from({length:count}, async()=>{
    const p=await browser.newPage({
      viewport:{width,height:mobile?844:900},deviceScaleFactor:mobile?2:1,
      isMobile:mobile,hasTouch:mobile,colorScheme:theme==='day'?'light':'dark',serviceWorkers:'block'
    })
    const cdp=await p.context().newCDPSession(p)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
    await p.addInitScript(()=>{
      window.samples=[]
      window.shifts=0
      new PerformanceObserver(l=>l.getEntries().forEach(e=>samples.push({ms:e.startTime,id:e.element?.id,size:e.size}))).observe({type:'largest-contentful-paint',buffered:true})
      new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)shifts+=e.value})).observe({type:'layout-shift',buffered:true})
    })
    return p
  }))
  const group=await Promise.all(pages.map(async(p,i)=>{
    const name=[width,theme,round,i+1].join('-')
    await p.goto(base,{waitUntil:'load'})
    await p.waitForTimeout(450)
    const data=await p.evaluate(()=>{
      const resources=['navigation','resource'].flatMap(k=>performance.getEntriesByType(k))
        .filter(e=>e.name.startsWith(location.origin)).map(e=>({
          file:new URL(e.name).pathname,bytes:e.transferSize,body:e.encodedBodySize,
          start:Math.round(e.startTime),end:Math.round(e.responseEnd),status:e.responseStatus
        }))
      return {paints:samples,lcp:samples.at(-1)?.ms,cls:shifts,resources,
        bytes:resources.reduce((s,r)=>s+r.bytes,0),visible:document.visibilityState}
    })
    if(data.paints.at(-1)?.id!=='hero')console.log(name, data.paints)
    assert.equal(data.visible,'visible')
    assert.equal(data.paints.at(-1)?.id,'hero')
    assert(data.resources.every(e=>e.status===200 && e.bytes>0))
    const art=data.resources.filter(e=>e.file.endsWith('.webp'))
    assert.equal(art.length,1)
    assert(art[0].file.includes((theme==='day'?(mobile?'mobile-21.':'listening-21.'):(mobile?'mobile-night21.':'large-night21.'))))
    await p.screenshot({path:dir+name+'.png'})
    await p.click('#pat')
    await p.waitForSelector('.spark',{timeout:2000})
    await p.close()
    return {name,width,theme,round,...data}
  }))
  rows.push(...group)
  console.log(width,theme,round,group.map(r=>[r.bytes,r.lcp,r.cls]))
  writeFileSync(dir+'timing.json',JSON.stringify({version:browser.version(),date:new Date().toISOString(),rows},null,2))
}
try {
  for(let n=1;n<=5;n++)for(const theme of ['day','night'])await run(390,theme,'solo'+n)
  for(const theme of ['day','night']){
    await run(390,theme,'shared',3)
    await run(1440,theme,'desktop')
  }
  const layers=[]
  for(const [theme,top] of [['day',12],['night',798]]) {
    for(const [width,left,w] of [[1440,12,1238],[390,1262,358]]){
      const runs=rows.filter(x=>x.width===width && x.theme===theme && x.round!=='shared').sort((a,b)=>a.lcp-b.lcp)
      const median=runs[Math.floor(runs.length/2)]
      console.log('median',width,theme,median.bytes,median.lcp)
      if(width===390)assert(median.lcp<=2500 && runs.every(r=>r.bytes<=500000))
      const input=await sharp(dir+median.name+'.png').resize(w,774,{fit:'fill'}).png().toBuffer()
      layers.push({input,left,top})
    }
  }
  await sharp({create:{width:1632,height:1584,channels:3,background:'#dcd9d3'}})
    .composite(layers).webp({quality:88,effort:5}).toFile(dir+'preview.webp')
} finally {await browser.close();server.close()}
