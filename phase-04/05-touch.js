const $=s=>document.querySelector(s)
const params=new URLSearchParams(location.search)
if(params.has('fonts'))for(const [name,weight] of [['Regular','400'],['Medium','500'],['Bold','700']]){
 document.fonts.add(new FontFace('Yuan','url(../tools/ResourceHanRoundedCN-'+name+'.ttf)',{weight}))
}
const canvas=$('canvas'),scene=$('#scene'),calm=$('#calm'),report=$('#report')
const reduced=matchMedia('(prefers-reduced-motion:reduce)'),dark=matchMedia('(prefers-color-scheme:dark)')
const {PI,sin,cos,min,max,abs}=Math
const clamp=(v,l,h)=>min(h,max(l,v))
const views={home:[-.72,.12],front:[0,.1],side:[-PI/2,.12],back:[PI,.18],above:[-.48,.94]}
const front=[['nose','鼻尖'],['brow','额头'],['leftEar','左耳'],['rightEar','右耳'],['leftCup','耳机'],['belly','肚子'],['leftPaw','前爪'],['leftFoot','脚尖']]
const back=[['leftShoulder','左肩'],['rightShoulder','右肩'],['back','后背'],['rump','屁股']]
let rig,expanded=false,visible=true,manual=false,lastFrame,handle,drag,timer,action=null,sleeping=false,noseCount=0,lastNose=-Infinity
let [yaw,pitch]=views.home,zoom=1,clock=0,prev=performance.now(),idle=0,blinkAt=10,nextIdle=0,showBack=false
let night=dark.matches
const still=()=>calm.checked||!rig
function renderParts(){
 showBack=cos(yaw)<-.18
 const names=showBack?back:front
 $('#parts').replaceChildren(...names.map(([key,text])=>{
  const b=document.createElement('button')
  b.dataset.part=key
  b.textContent=text
  b.onclick=()=>respond(key)
  return b
 }))
 $('#pet').textContent=showBack?'顺顺后背':'揉揉额头'
}
function resetIdle(){
 idle=clock;blinkAt=clock+9+Math.random()*8
}
function highlight(){
 for(const b of document.querySelectorAll('[data-part]'))b.classList.toggle('pressed',b.dataset.part===action?.key)
 $('#sleep').textContent=sleeping?'叫醒它':'打个盹'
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
 if(!key)return
 if(sleeping)key='wake'
 if(key==='deck'){
  report.textContent='随身听稳稳放着。点鼻尖试试。'
  return
 }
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
 report.textContent=key==='nose'?lines.nose[noseCount-1]:lines[key]
 resetIdle();highlight()
 draw()
}
function setView(name){
 if(!views[name])return
 stopDrag(true)
 ;[yaw,pitch]=views[name]
 zoom=1
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===name))
 $('#still').dataset.angle=name
 action=null;sleeping=false;noseCount=0;lastNose=-Infinity
 renderParts()
 resetIdle();highlight()
 report.textContent=still()?'选择一个部位，看看它会怎么回应。':showBack?'现在可以碰到它的肩膀和后背了。':'轻点鼻尖，或按住额头慢慢揉。'
 draw()
}
function turn(dx,dy){
 if(still())return
 yaw+=dx;pitch=clamp(pitch+dy,-.29,1.12)
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed','false')
 if(showBack!==(cos(yaw)<-.18)){
  renderParts()
  action=null
  report.textContent=showBack?'转到背后了，点点左肩或右肩。':'回到前面了，可以摸摸鼻子。'
 }
 resetIdle();draw()
}
function posture(){
 const key=action?.key
 const t=action?clamp((clock-action.start)/action.duration,0,1):0
 const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}
 const pulse=(delay=0,up=.3,down=.52)=>smooth((t-delay)/up)*(1-smooth((t-down)/(1-down)))
 const soft=still()
 const a=soft?0:pulse()
 const sign=action?.side||1
 const sleepy=sleeping?(soft?1:key==='sleep'?smooth(t):1):key==='wake'&&!soft?1-smooth(t*2.3):0
 const cycle=clock%5.2
 const f={yaw,pitch,zoom,night,breath:soft?0:.052*smooth(cycle<2.2?cycle/2.2:(5.2-cycle)/3),
  nod:sleepy*.41,turn:0,tilt:-sleepy*.097,lean:0,hug:0,guard:0,sniff:0,relax:-sleepy*.08,
  leftEar:0,rightEar:0,leftCup:0,rightCup:0,leftFoot:0,rightFoot:0,leftPaw:0,rightPaw:0}
 if(!action||soft)return f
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
  f.turn=action.dx*.23*amount;f.tilt=-action.dx*.155*amount;f.nod=(action.dy*.11-.08)*amount;f.lean=(showBack?-.062:.078)*amount
 }
 return f
}
function draw(){
 if(!rig||!visible||document.hidden)return
 lastFrame=posture()
 $('#shadow').style.opacity=String(clamp(1-pitch*.72,0,1))
 rig.render(lastFrame)
}
function tick(now){
 handle=0
 if(!visible||document.hidden||!rig||calm.checked)return
 clock+=max(0,min(.16,(now-prev)*.001));prev=now
 if(action&&!action.hold&&clock-action.start>=action.duration){
  action=null;highlight()
  if(!sleeping)report.textContent=showBack?'它又安静下来了。试试碰一边肩膀。':'它正闭着眼睛，肚子慢慢起伏。'
 }
 if(!action&&!sleeping&&!drag){
  if(clock-idle>(night?33:55))respond('sleep',true)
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
  if(!still())handle=requestAnimationFrame(tick)
 }
}
function stopDrag(cancel=false){
 clearTimeout(timer)
 const last=drag;drag=null
 if(!last)return
 if(canvas.hasPointerCapture(last.id))canvas.releasePointerCapture(last.id)
 if(last.mode==='hold'){
  if(action?.hold){
   action.hold=false;action.release=true;action.start=clock;action.duration=.6
   report.textContent='松开手，它慢慢靠了回去。'
  }
 }else if(!cancel&&last.mode==='tap')respond(last.hit)
}
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0||!rig)return
 stopDrag(true)
 canvas.setPointerCapture(e.pointerId)
 const hit=rig.sample(lastFrame,e.clientX,e.clientY)
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,mode:'tap',hit}
 resetIdle()
 if(!still()&&hit&&hit!=='deck'&&!sleeping)timer=setTimeout(()=>{
  if(drag?.mode!=='tap')return
  drag.mode='hold'
  respond(showBack?'stroke':'rub')
  Object.assign(action,{hold:true,dx:0,dy:0})
 },350)
}
canvas.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(drag.mode==='hold'){
  if(Math.hypot(dx,dy)>canvas.clientWidth*.23)return stopDrag(true)
  if(action?.hold){action.dx=clamp(dx/48,-1,1);action.dy=clamp(dy/48,-1,1)}
  return
 }
 if(drag.mode==='tap'&&Math.hypot(dx,dy)>=8){
  clearTimeout(timer)
  if(still()||(!expanded&&e.pointerType==='touch'&&abs(dy)>abs(dx)))return stopDrag(true)
  drag.mode='turn'
 }
 if(drag.mode==='turn')turn((dx-drag.dx)*5.7/canvas.clientWidth,(expanded||e.pointerType==='mouse')?-(dy-drag.dy)*2.8/canvas.clientHeight:0)
 drag.dx=dx;drag.dy=dy
}
canvas.onpointerup=e=>{if(e.pointerId===drag?.id)stopDrag()}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===drag?.id)stopDrag(true)}
canvas.oncontextmenu=e=>e.preventDefault()
let sceneScroll=0
function enlarge(open){
 stopDrag(true)
 if(open)sceneScroll=window.scrollY
 expanded=open;zoom=1
 if(open)scene.append($('#report'),$('#parts'))
 else $('#interact').prepend($('#report'),$('#parts'))
 document.body.classList.toggle('large',open)
 for(const el of document.querySelectorAll('header,.intro,#interact,footer'))el.inert=open
 $('#expand').setAttribute('aria-expanded',String(open))
 $('#expand span').textContent=open?'返回':'凑近看看'
 $('#zoom').hidden=!open||!rig
 if(open)canvas.focus({preventScroll:true})
 else{
  $('#expand').focus({preventScroll:true})
  scrollTo(0,sceneScroll)
 }
 resize()
}
function resize(){
 const side=Math.round(min(canvas.clientWidth*min(devicePixelRatio,1.5),900))
 if(!side)return
 if(canvas.width!==side)canvas.width=canvas.height=side
 draw()
}
function magnify(d){zoom=clamp(zoom+d,.75,1.45);draw()}
$('#in').onclick=()=>magnify(.1)
$('#out').onclick=()=>magnify(-.1)
$('#expand').onclick=()=>enlarge(!expanded)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&expanded){enlarge(false);return}
 if(e.target!==canvas)return
 if(e.key.startsWith('Arrow')){
  e.preventDefault()
  if(!still())turn(({ArrowLeft:-.2,ArrowRight:.2})[e.key]||0,({ArrowUp:.16,ArrowDown:-.16})[e.key]||0)
  else setView(e.key==='ArrowLeft'?'front':'back')
 }else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)respond(showBack?'back':'nose')}
 else if(e.key==='Home'){e.preventDefault();setView('home')}
 else if(expanded&&['+','=','-'].includes(e.key))magnify(e.key==='-'?-.1:.1)
})
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>setView(b.dataset.view)
$('#sleep').onclick=()=>respond('sleep')
$('#pet').onclick=()=>respond(showBack?'stroke':'rub')
function theme(on){
 night=on;document.documentElement.classList.toggle('night',night)
 $('#theme').setAttribute('aria-pressed',String(on));draw()
}
$('#theme').onclick=()=>{manual=true;theme(!night)}
dark.onchange=()=>{if(!manual)theme(dark.matches)}
function preference(){
 stopDrag(true)
 action=null;sleeping=false;lastNose=-Infinity
 resetIdle();highlight()
 report.textContent=still()?'已停用连续动作，可以切换视角。':'它正闭着眼睛，肚子慢慢起伏。'
 $('#tips').textContent=still()?'选择视角查看静态姿势，点下部位查看文字反馈。':'左右拖动转身，轻点身体试试。按住约 350 毫秒后小幅来回移动，就能持续抚摸。'
 refresh()
}
calm.onchange=preference
reduced.onchange=()=>{calm.checked=reduced.matches;preference()}
function fallback(){
 rig=null
 canvas.hidden=$('#shadow').hidden=$('#expand').hidden=true
 $('#still').hidden=false
 if(expanded)enlarge(false)
 $('[data-view=above]').hidden=true
 $('#note').textContent='当前设备使用静态参考图'
 calm.checked=true;calm.disabled=true
 setView('home');preference()
}
calm.checked=reduced.matches
theme(night)
try{if(!params.has('still'))rig=makeCapy(canvas)}catch(err){console.warn('无法初始化三维试样',err)}
if(rig){
 canvas.addEventListener('webglcontextlost',fallback)
 setView('home');resize();preference()
 new ResizeObserver(resize).observe(canvas)
 new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting
  if(!visible)stopDrag(true)
  refresh()
 }).observe(canvas)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopDrag(true)
  refresh()
 })
}else fallback()
