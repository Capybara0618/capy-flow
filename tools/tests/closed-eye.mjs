import assert from 'node:assert/strict'
import {sharp} from './browser.mjs'

// Sample the stitched line in the original joint frame. A nod moves the
// line, so measure its thickness rather than checking an absolute pixel.
// The ear cup can enter the outer quarter during a lean. Sample the central
// half only, keeping the same band count and original thickness limits.
export async function closedEye(p,sofa=false){
  const box=await p.locator(sofa?'.listen-scene':'#hero').boundingBox()
  const scale=sofa?box.width*.73/1600:box.width/1254
  const x=box.x+box.width*(sofa?847/1600:682/1254)
  const y=box.y+box.height*(sofa?193/800:245/1254)
  const clip={x:Math.round(x-48*scale),y:Math.round(y-56*scale),
    width:Math.round(96*scale),height:Math.round(112*scale)}
  const {data,info}=await sharp(await p.screenshot({clip})).removeAlpha().raw().toBuffer({resolveWithObject:true})
  const columns=[]
  for(let x=Math.ceil(info.width*.25);x<info.width*.75;x++){
    let longest=0,run=0
    for(let y=0;y<info.height;y++){
      const i=3*(info.width*y+x)
      if(data[i]<101&&data[i+1]<70&&data[i+2]<60)longest=Math.max(longest,++run)
      else run=0
    }
    columns.push(longest)
  }
  const bands=columns.sort((a,b)=>b-a).slice(0,Math.ceil(info.width*.15))
  const thickness=bands.reduce((n,m)=>n+m,0)*96/(bands.length*info.width)
  assert.ok(thickness>=5&&thickness<23,'保留原画闭眼线条，当前厚度 '+thickness.toFixed(1))
  console.log('PASS',sofa?'听歌房':'首页','触摸后仍闭眼，原画坐标厚度',thickness.toFixed(1))
}

export async function closedDuringNuzzle(p,sofa=false){
  const button=p.locator(sofa?'.ls-pet':'#pat')
  const scene=p.locator(sofa?'.listen-scene':'.mascot-scene')
  for(const direction of ['ArrowLeft','ArrowRight']){
    await button.press(direction)
    assert.equal(await scene.getAttribute('data-action'),'purr')
    await p.waitForTimeout(270)
    await closedEye(p,sofa)
  }
  await button.blur()
}
