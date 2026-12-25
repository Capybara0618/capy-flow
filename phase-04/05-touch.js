// The homepage provides the theme, motion preference and silent player clock.
const canvas=$('#mascot canvas'),report=$('#response')
const {PI,sin,cos,min,max,abs}=Math
const startYaw=-.72,startPitch=.08
let attentionX=0,attentionY=0,lastInterest=-Infinity
const interest={x:0,y:0}
const stillness=()=>sleeping||reduced()||!!action
function notice(e){
 if(e.pointerType!=='mouse'||gesture||stillness())return
 const r=canvas.getBoundingClientRect()
 interest.x=clamp((e.clientX-r.left)/r.width*2-1,-1,1)
 interest.y=clamp((e.clientY-r.top)/r.height*2-.64,-1,1)
 lastInterest=clock
}
function follow(dt){
 const attentive=clock-lastInterest<1.6&&!gesture&&!stillness()
 const approach=1-Math.exp(-dt*(attentive?5.6:3.4))
 attentionX+=((attentive?interest.x:0)-attentionX)*approach
 attentionY+=((attentive?interest.y:0)-attentionY)*approach
}
let rig,visible=true,lastFrame,handle,gesture,timer,releaseTimer,action=null,sleeping=false,noseCount=0,lastNose=-Infinity
let yaw=startYaw,pitch=startPitch,clock=0,prev=performance.now(),idle=0,blinkAt=10,nextIdle=0
const fromBehind=()=>cos(yaw)<-.18
const isNight=()=>html.classList.contains('night')
function resetIdle(){
 idle=clock;blinkAt=clock+9+Math.random()*8
}
const lines={
 nose:['它嗅了嗅，鼻尖轻轻动了一下。','又来？它往后缩了缩。','好啦，先让它把鼻子藏一会儿。'],
 brow:'它抬起头，朝你的手蹭了蹭。',belly:'它吸了一口气，把两只爪子抱紧了。',rump:'它挪了挪屁股，又坐稳了。',back:'它放松了肩膀，轻轻靠过来。',
 sleep:'它打起了盹。轻点一下，叫醒它。',wake:'耳朵动了动，它伸了个懒腰。',
 rub:'它正顺着你的手轻轻蹭。',stroke:'它放松下来，靠着你的手。'
}
for(const side of ['left','right']){
 const label=side==='left'?'左':'右'
 Object.assign(lines,{
  [side+'Ear']:label+'耳抖了一下，脑袋也轻轻偏了偏。',
  [side+'Cup']:'它抬起'+label+'爪，把耳机扶正了。',
  [side+'Paw']:'它把'+label+'爪搭了过来。',
  [side+'Foot']:'它缩了缩'+label+'脚，又轻轻放下。',
  [side+'Shoulder']:label+'耳先动了一下，它回头看了看。'
 })
}
function respond(key,auto=false){
 if(!key||key==='deck')return
 if(key==='play'){
  if(!$('#hardware').hidden)$('#hardware').click()
  return
 }
 if(sleeping)key='wake'
 if(!lines[key])return
 if(!auto&&action?.hold)stopDrag(true)
 if(key==='nose'){
  const now=performance.now()
  noseCount=now-lastNose<=2500?min(3,noseCount+1):1
  lastNose=now
 }else if(!auto){lastNose=-Infinity;noseCount=0}
 sleeping=key==='sleep'
 const duration=({wake:1.55,sleep:1.9,rub:1.85,stroke:1.85,nose:[0,.84,1.12,1.95][noseCount]})[key]||1.18
 action={key,start:clock,duration,side:key.startsWith('right')?-1:1,count:noseCount,auto}
 if(!auto)report.textContent=key==='nose'?lines.nose[noseCount-1]:lines[key]
 resetIdle()
 clearTimeout(releaseTimer)
 if(reduced())releaseTimer=setTimeout(()=>{action=null;draw()},850)
 draw()
}

function turn(dx,dy){
 const back=fromBehind()
 yaw+=dx
 pitch=clamp(pitch+dy,-PI/2,PI/2)
 if(back!==fromBehind()){
  selection=0
  noseCount=0;lastNose=-Infinity
  action=null
 }
 resetIdle()
 draw()
}
function posture(){
 const key=action?.key
 const fixedPose=key?.endsWith('Ear') ? .33 : .44
 const t=reduced()?fixedPose:action?clamp((clock-action.start)/action.duration,0,1):0
 const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}
 const pulse=(delay=0,up=.3,down=.52)=>smooth((t-delay)/up)*(1-smooth((t-down)/(1-down)))
 const soft=reduced()
 const a=pulse()
 const sign=action?.side||1
 const sleepy=sleeping?(soft?1:key==='sleep'?smooth(t):1):key==='wake'&&!soft?1-smooth(t*2.3):0
 const cycle=(clock+.12*sin(clock*.78))%5.2
 // Keep the low loop of the cable in frame at oblique elevations.
 const reach=1.95*cos(pitch)+abs(sin(pitch)*(2.22*sin(yaw)+.396*cos(yaw)))
 const zoom=min(1-.048*sin(2*pitch)**2,2.248/reach)
 const f={yaw,pitch,zoom,night:isNight(),reel:soft?0:elapsed*110*PI/180,breath:soft?0:.052*smooth(cycle<2.2?cycle/2.2:(5.2-cycle)/3),
  nod:sleepy*.41,turn:0,tilt:-sleepy*.097,lean:0,hug:0,guard:0,sniff:0,relax:-sleepy*.08,
  leftEar:0,rightEar:0,leftCup:0,rightCup:0,leftFoot:0,rightFoot:0,leftPaw:0,rightPaw:0}
 // A slow settling of the shoulders and two short sniffs, independent
 // of the breathing cycle. A nearby hand briefly catches its attention.
 if(!soft&&!sleepy&&key!=='wake'){
  const rest=1-a
  const snoutPhase=(clock+2.3)%12.7
  const sniff=Math.exp(-((snoutPhase-4)**2)/.017)+.7*Math.exp(-((snoutPhase-4.34)**2)/.025)
  f.sniff=sniff*rest
  f.nod+=rest*(.021*sin(clock*1.26)-.038*sniff+.117*attentionY)
  f.tilt+=rest*(.019*sin(clock*.84)-.063*attentionX)
  f.turn=rest*(.057*sin(clock*.62)+.216*attentionX*cos(yaw))
  f.shift=rest*.023*sin(clock*.84)
  f.relax+=rest*.022*sin(clock*1.26-.45)
  f.leftEar=rest*.042*sin(clock*1.31)
  f.rightEar=rest*.037*sin(clock*1.31-.68)
 }
 if(!action)return f
 if(key==='wake'){
  f.leftEar=sin(t*31)*pulse(0,.08,.18)*.34;f.rightEar=f.leftEar*.77
  f.nod-=pulse(.18,.31,.54)*.15;f.leftPaw=f.rightPaw=pulse(.21,.32,.66)
 }else if(key==='nose'){
  f.sniff=sin(t*PI*3)**2*a
  if(action.count===1){f.lean=.07*sin(t*2*PI)*a;f.nod=-.048*a}
  if(action.count===2){f.nod=-.172*a;f.lean=-.125*a;f.tilt=.064*a}
  if(action.count===3){f.nod=.16*a;f.turn=-.39*a;f.guard=pulse(.065,.24,.73)}
 }else if(key==='brow'||key==='rub'){
  f.nod=-.159*a;f.lean=.085*a;f.tilt=sin(t*PI*2)*.14*a
 }else if(key==='belly'){
  f.breath-=.106*a;f.hug=a;f.nod=.1*a
 }else if(key.endsWith('Ear')){
  f[key]=sin(t*23)*pulse(0,.07,.29)*.49;f.tilt=-sign*.093*a
 }else if(key.endsWith('Cup')){
  f.tilt=-sign*.165*pulse(0,.19,.39);f[key]=pulse(.105,.32,.65)
 }else if(key.endsWith('Paw')||key.endsWith('Foot')){
  f[key]=a+sin(t*PI*4)*.14*a
 }else if(key.endsWith('Shoulder')){
  f[sign===1?'leftEar':'rightEar']=sin(t*23)*pulse(0,.07,.25)*.44
  f.turn=sign*.58*pulse(.14,.32,.61);f.tilt=-sign*.09*a
 }else if(key==='rump'){f.shift=.095*a*sin(PI*t*2);f.tilt=-f.shift}
 else if(key==='back'||key==='stroke'){f.lean=-.08*a;f.tilt=.106*a}
 if(action.hold||action.release){
  const amount=action.release?1-smooth(t):1
  f.turn=action.dx*.23*amount;f.tilt=-action.dx*.155*amount;f.nod=(action.dy*.11-.08)*amount;f.lean=(fromBehind()?-.062:.078)*amount
 }
 return f
}
function draw(){
 if(!rig||!visible||document.hidden)return
 lastFrame=posture()
 $('#mascot').style.setProperty('--shade',String(clamp(1-abs(pitch)*1.63,0,1)))
 rig.render(lastFrame)
}

function tick(now){
 handle=0
 if(!visible||document.hidden||!rig||reduced())return
 const dt=max(0,min(.16,(now-prev)*.001))
 clock+=dt;prev=now
 follow(dt)
 if(action&&!action.hold&&clock-action.start>=action.duration){
  action=null
 }
 if(!action&&!sleeping&&!gesture){
  if(mode!=='playing'&&clock-idle>(isNight()?33:55))respond('sleep',true)
  else if(clock>blinkAt){
   const start=idle
   respond(['leftEar','rightFoot','rightEar','leftPaw'][nextIdle++%4],true)
   idle=start
  }
 }
 draw()
 handle=requestAnimationFrame(tick)
}
function refresh(){
 cancelAnimationFrame(handle);handle=0
 prev=performance.now()
 if(visible&&!document.hidden){
  draw()
  if(!reduced()&&rig)handle=requestAnimationFrame(tick)
 }
}
function stopDrag(cancel=false){
 clearTimeout(timer)
 const last=gesture;gesture=null
 if(!last)return
 if(canvas.hasPointerCapture(last.id))canvas.releasePointerCapture(last.id)
 if(last.mode==='hold'){
  if(action?.hold){
   action.hold=false;action.release=true;action.start=clock;action.duration=.6
  }
 }else if(!cancel&&last.mode==='tap')respond(last.hit)
}
canvas.onpointerdown=e=>{
 if(!e.isPrimary){stopDrag(true);return}
 if(e.button!==0||!rig||!lastFrame)return
 stopDrag(true)
 canvas.setPointerCapture(e.pointerId)
 const hit=rig.sample(lastFrame,e.clientX,e.clientY)
 if(!hit){canvas.releasePointerCapture(e.pointerId);return}
 gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,mode:'tap',hit}
 resetIdle()
 if(!reduced()&&hit!=='deck'&&hit!=='play'&&!sleeping)timer=setTimeout(()=>{
  if(gesture?.mode!=='tap')return
  gesture.mode='hold'
  respond(fromBehind()?'stroke':'rub')
  Object.assign(action,{hold:true,dx:0,dy:0})
 },350)
}
canvas.onpointerleave=()=>{lastInterest=-Infinity}
canvas.onpointermove=e=>{
 if(!gesture)return notice(e)
 if(gesture.id!==e.pointerId)return
 const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
 if(gesture.mode==='hold'){
  if(Math.hypot(dx,dy)>canvas.clientWidth*.23)return stopDrag(true)
  if(action?.hold){action.dx=clamp(dx/48,-1,1);action.dy=clamp(dy/48,-1,1)}
  return
 }
 if(gesture.mode==='tap'&&Math.hypot(dx,dy)>=8){
  clearTimeout(timer)
  if(e.pointerType==='touch'&&abs(dy)>abs(dx))return stopDrag(true)
  gesture.mode='turn'
 }
 if(gesture.mode==='turn')turn((dx-gesture.dx)*5.7/canvas.clientWidth,-(dy-gesture.dy)*3.5/canvas.clientHeight)
 gesture.dx=dx;gesture.dy=dy
}
canvas.onpointerup=e=>{if(e.pointerId===gesture?.id)stopDrag()}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===gesture?.id)stopDrag(true)}
canvas.oncontextmenu=e=>e.preventDefault()

// A single focus stop for the whole animal, with no visible controls.
let selection=0
const faceKeys=[['nose','鼻尖'],['brow','额头'],['leftEar','左耳'],['rightEar','右耳'],['leftCup','左耳机'],['rightCup','右耳机'],['belly','肚子'],['leftPaw','左前爪'],['rightPaw','右前爪'],['leftFoot','左脚'],['rightFoot','右脚']]
const rearKeys=[['back','后背'],['leftShoulder','左肩'],['rightShoulder','右肩'],['rump','臀部']]
const positions=()=>fromBehind()?rearKeys:faceKeys
canvas.onkeydown=e=>{
 const k=e.key
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','Enter',' '].includes(k))return
 e.preventDefault()
 if(e.shiftKey&&(k==='ArrowUp'||k==='ArrowDown')){
  turn(0,k==='ArrowUp'?PI/12:-PI/12)
  report.textContent='视角 '+Math.round(pitch*180/PI)+' 度'
 }else if(k==='Home'){
  stopDrag(true)
  action=null;selection=0;noseCount=0;lastNose=-Infinity
  turn(startYaw-yaw,startPitch-pitch)
 }else if(k==='ArrowLeft'||k==='ArrowRight'){
  turn(k==='ArrowRight'?PI/8:-PI/8,0)
  report.textContent=fromBehind()?'背面':'正面或侧面'
 }else if(k==='ArrowUp'||k==='ArrowDown'){
  const list=positions()
  selection=(selection+(k==='ArrowDown'?1:-1)+list.length)%list.length
  report.textContent=list[selection][1]
 }else if(!e.repeat)respond(positions()[selection][0])
}
canvas.onclick=e=>{if(e.detail===0&&!e.pointerType)respond(positions()[selection][0])}
function resize(){
 const side=Math.round(min(canvas.clientWidth*min(devicePixelRatio,1.5),900))
 if(!side)return
 if(canvas.width!==side)canvas.width=canvas.height=side
 draw()
}
function fallback(){
 stopDrag(true)
 cancelAnimationFrame(handle)
 clearTimeout(releaseTimer)
 rig=null
 $('#mascot').hidden=true
 $('#stage').classList.remove('live')
}
try{if(!params.has('still'))rig=makeCapy(canvas)}catch(err){console.warn('保留首页原画',err)}
if(rig){
 plushImage.decode().then(draw,fallback)
 canvas.addEventListener('webglcontextlost',fallback)
 $('#mascot').hidden=false
 resize()
 $('#stage').classList.add('live')
 new ResizeObserver(resize).observe(canvas)
 new MutationObserver(draw).observe(html,{attributes:true,attributeFilter:['class']})
 calm.addEventListener('change',()=>{
  stopDrag(true)
  clearTimeout(releaseTimer)
  action=null;sleeping=false
  lastInterest=-Infinity;attentionX=attentionY=0
  resetIdle();refresh()
 })
 new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting
  if(!visible)stopDrag(true)
  refresh()
 }).observe(canvas)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopDrag(true)
  refresh()
 })
 resetIdle();refresh()
}
