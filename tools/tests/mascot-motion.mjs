import assert from 'node:assert/strict'
import test from 'node:test'
import {createRequire} from 'node:module'

const {createMotion}=createRequire(import.meta.url)('../../frontend/components/mascotMotion.ts')

// Drive only the character clock. These checks also run on machines without a GPU.
const character=()=>createMotion(()=>.38)
const frames=(m,n,night=false)=>Array.from({length:n},()=>m.pose(1/60,night,false,'',0))
test('落座后耳朵依次轻抖，凑近鼻尖时连嗅两下再恢复',()=>{
  const m=character()
  m.land()
  const entry=frames(m,140)
  assert.ok(entry[21].ear>.5&&entry[21].farEar<.1)
  assert.ok(entry[30].farEar>.35&&Math.abs(entry.at(-1).ear)<.02)
  m.engage('sniff',406)
  const sniff=frames(m,120)
  assert.ok(sniff[12].sniff>.65&&sniff[21].sniff<.2&&sniff[35].sniff>.56)
  assert.ok(Math.abs(sniff.at(-1).sniff)<.01)
})
test('抚摸能跟手换向，停留时不重复起跳，放开后有回弹',()=>{
  const m=character()
  m.engage('lean',800,true)
  m.look(828,228)
  const right=frames(m,40).at(-1)
  m.engage('purr',412,true)
  m.look(402,214)
  const left=frames(m,176).at(-1)
  assert.ok(right.yaw>.07&&left.yaw<-.07)
  assert.ok(left.blush>.95&&left.left>.36)
  m.leave()
  const rest=frames(m,118).at(-1)
  assert.ok(Math.abs(rest.roll)<.01&&rest.blush<.01&&!m.active)
})
test('夜间先睡，声音唤醒，暂停会轻抖耳朵',()=>{
  const night=character(),day=character()
  frames(night,2160,true)
  frames(day,2160)
  assert.ok(night.asleep&&!day.asleep)
  for(let i=0;i<65;i++)night.pose(1/60,true,true,'rain.mp3',i/60)
  assert.ok(!night.asleep)
  assert.ok(frames(night,20,true).at(-1).ear>.23)
  frames(day,1380)
  assert.ok(day.asleep)
})
test('切歌、跳进度和返回首页使用相同的曲目时钟',()=>{
  const m=character(),other=character()
  for(let i=0;i<180;i++){
    m.pose(1/60,false,true,'sun.mp3',i/60)
    other.pose(1/60,false,true,'rain.mp3',8+i/60)
  }
  for(const [name,s] of [['rain.mp3',22],['sun.mp3',4]]){
    for(let i=0;i<148;i++){
      const a=m.pose(1/60,false,true,name,s+i/60)
      const b=other.pose(1/60,false,true,name,s+i/60)
      if(i>65)for(const key of ['toe','farToe','pitch','roll','light'])assert.ok(Math.abs(a[key]-b[key])<.001,key)
    }
  }
})
test('连续打断动作和掉帧时关节数值有限，脸颊和线缆不越界',()=>{
  const m=character()
  const moves=['sniff','cup','ear','toe','paw','shy','lean','wake','purr']
  for(let i=0;i<4300;i++){
    if(i%13===0)m.engage(moves[i%moves.length],i%2?810:380)
    if(i%19===0)m.look(i%1000,110)
    if(i%37===0)m.light()
    const pose=m.pose([0,1/120,1/60,.083][i%4],i%780>390,i%69>4,'sun.mp3',(i/33)%27)
    assert.ok(Object.values(pose).every(Number.isFinite))
    assert.ok(pose.blush>=0&&pose.blush<=1)
    assert.ok(Math.abs(pose.pitch)<.25&&Math.abs(pose.roll)<.22&&Math.abs(pose.wire)<3)
  }
})
