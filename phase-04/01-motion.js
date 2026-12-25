// Motion study only. The clock drives visual states and has no audio source.
const $=selector=>document.querySelector(selector)
const html=document.documentElement,params=new URLSearchParams(location.search)
if(params.has('fonts'))for(const [name,weight] of [['Regular','400'],['Medium','500'],['Bold','700']]){
 document.fonts.add(new FontFace('Yuan','url(../tools/ResourceHanRoundedCN-'+name+'.ttf)',{weight}))
}
const phone=matchMedia('(max-width:760px)'),dark=matchMedia('(prefers-color-scheme:dark)'),calm=matchMedia('(prefers-reduced-motion:reduce)')
const home=$('#origin'),dot=$('#dot'),wave=$('#wave'),seek=$('#wave input'),deck=$('#deck'),slider=$('#progress input'),badge=$('#compact'),dialog=$('dialog[aria-labelledby=guide]')
const toggles=document.querySelectorAll('[data-toggle]'),spools=document.querySelectorAll('.reel,.tape i')
const times=[210,240,184,202,192]
let mode='idle',index=0,elapsed=0,stamp=0,frame=0,flight=null,geometry,away=false,folded=false,drag=null,transition,manualTheme=false
const duration=()=>times[index]
let prefersReduced=calm.matches
const reduced=()=>$('#reduce')?.checked??prefersReduced
const moving=()=>mode==='playing'&&!document.hidden&&!dialog?.open
const hasProgress=()=>['playing','paused','wait'].includes(mode)
const fmt=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const glyph=state=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+(state==='playing'?'<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>':state==='wait'?'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>':'<path d="M7 5l11 7-11 7z"/>')+'</svg>'
function theme(night){
 html.classList.toggle('night',night)
 $('#smallArt').srcset='../phase-02/31-mobile-'+(night?'night':'day')+'.png'
 $('#theme').setAttribute('aria-pressed',String(night))
 $('#theme').innerHTML=night?'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg>':'<svg viewBox="0 0 24 24"><path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/></svg>'
}
$('#theme').onclick=()=>{manualTheme=true;theme(!html.classList.contains('night'));measure()}
dark.onchange=()=>{if(!manualTheme){theme(dark.matches);measure()}}
theme(dark.matches)
function buildWave(){
 const count=phone.matches?56:72
 let lines=''
 for(let i=0;i<count;i++){
  const n=i*72/count
  const amp=[10,17,26,36,44,54,61].reduce((a,x,k)=>a+[8,18,6,20,12,14,6][k]*Math.exp(-((x-n)**2)/[4,7,5,6,4,8,5][k]),0)
  const height=Math.max(.1,amp*(.48+.55*Math.sin(2*n)**2))
  lines+='M'+(3+494*i/(count-1))+' '+(22-height)+'v'+height*2
 }
 $('#wave svg').innerHTML='<path d="'+lines+'"/>'
}
function measure(){
 const a=home.getBoundingClientRect(),b=wave.getBoundingClientRect()
 geometry={x:a.left+a.width/2,y:a.top+a.height/2+scrollY,size:a.width*.91,left:b.left+4,width:b.width-8,base:b.top+b.height/2+scrollY}
 visibility()
 position()
}
// Route down the free margin first, then travel along the waveform below the welcome text.
function position(){
 dot.hidden=away||mode==='outside'||mode==='error'
 if(dot.hidden||!geometry)return
 const g=geometry,land=g.left+g.width*elapsed/duration()
 let u=hasProgress()?1:0
 if(flight){
  const t=clamp(flight.age/flight.ms,0,1)
  const eased=t*t*(3-2*t)
  u=flight.from+(flight.to-flight.from)*eased
  flight.current=u
  if(t===1)flight=null
 }
 const reach=phone.matches ? .72 : .56
 const vertical=Math.min(1,u/reach)
 const x=g.x+(land-g.x)*Math.pow(Math.max(0,(u-reach*.55)/(1-reach*.55)),1.7)
 const y=g.y+(g.base-g.y)*Math.sin(vertical*Math.PI/2)
 const size=g.size+(phone.matches?12-g.size:16-g.size)*Math.min(1,u*1.8)
 dot.style.transform='translate3d('+(x-8)+'px,'+(y-8)+'px,0) scale('+size/16+')'
}
function fly(to){
 if(reduced()||away||scrollY+parseFloat(getComputedStyle(html).getPropertyValue('--head'))>geometry.y){flight=null;return}
 const from=flight?.current??(1-to)
 flight={from,current:from,to,age:0,ms:(to?420:320)*($('#slow')?.checked?4:1)}
}
function sync(){
 const active=hasProgress(),playing=mode==='playing'
 for(const button of toggles){
  if(button.id!=='hardware')button.innerHTML=glyph(mode)
  button.setAttribute('aria-label',mode==='wait'?'结束模拟缓冲':playing?'暂停演示':'播放演示')
 }
 $('#external').hidden=mode!=='outside'
 $('#failure').hidden=mode!=='error'
 $('#local').hidden=$('#hardware').hidden=mode==='outside'||mode==='error'
 home.style.background=mode==='outside'||mode==='error'?'transparent':''
 seek.disabled=!active
 badge.classList.toggle('paused',!playing)
 badge.setAttribute('aria-label','展开迷你播放器，'+(playing?'演示播放中':mode==='wait'?'模拟缓冲':'已暂停'))
 $('#track strong').textContent=tracks[index][0]
 $('#track small').textContent=mode==='wait'?'缓冲中':tracks[index][1]
 $('#caption').textContent=({idle:'',wait:'模拟缓冲 · 点按继续',paused:'已暂停',playing:tracks[index][0]+' · '+tracks[index][1],ended:'演示结束'})[mode]||''
 for(const input of [slider,seek])input.max=duration()
 $('#progress time:last-child').textContent=fmt(duration())
 measure()
 paint()
 run()
}
function paint(){
 for(const input of [slider,seek]){
  input.value=elapsed
  input.setAttribute('aria-valuetext',fmt(elapsed)+' / '+fmt(duration()))
 }
 slider.style.setProperty('--percent',elapsed/duration()*100+'%')
 $('#progress time').textContent=fmt(elapsed)
 for(const reel of spools){
  if(away===reel.classList.contains('reel'))continue
  reel.style.transform=reduced()?'none':'rotate('+elapsed*110+'deg)'
 }
 position()
}
function run(){
 cancelAnimationFrame(frame)
 stamp=performance.now()
 if(moving()||flight)frame=requestAnimationFrame(step)
}
function step(now){
 const delta=Math.max(0,now-stamp)
 stamp=now
 if(flight)flight.age+=delta
 if(moving())elapsed+=delta/1000
 if(elapsed>=duration()&&mode==='playing'){finish();return}
 paint()
 if(moving()||flight)frame=requestAnimationFrame(step)
}
function finish(){
 elapsed=duration()
 mode='ended';folded=false;fly(0)
 sync()
}
function toggle(){
 if(mode==='playing'){
  mode='paused';flight=null
 }else{
  if(!hasProgress()){elapsed=0;fly(1)}
  mode='playing'
 }
 sync()
}
for(const b of toggles)b.onclick=toggle
for(const input of [slider,seek])input.oninput=()=>{
 elapsed=Number(input.value);flight=null
 if(elapsed===duration())finish()
 else paint()
}
function skip(n){
 index=(index+n+tracks.length)%tracks.length
 elapsed=0;flight=null;sync()
}
$('#prev').onclick=()=>skip(-1)
$('#next').onclick=()=>skip(1)
function level(open){
 $('#level').hidden=!open
 $('#volume').setAttribute('aria-expanded',String(open))
}
$('#volume').onclick=()=>{level($('#level').hidden);if(!$('#level').hidden)$('#level').focus()}
$('#level').oninput=e=>{
 e.target.style.setProperty('--percent',e.target.value+'%')
 $('#volume').setAttribute('aria-label','演示音量 '+e.target.value+'%')
 $('#volume path').setAttribute('d','M3 10h4l5-5v14l-5-5H3z'+(Number(e.target.value)?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 9l6 6m0-6-6 6'))
}
$('#level').style.setProperty('--percent','60%')
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#volume,#level'))level(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#level').hidden){level(false);$('#volume').focus()}})
function visibility(){
 const before=away
 away=geometry.base-scrollY<=$('header').offsetHeight
 if(before!==away){flight=null;paint()}
 const mini=away&&hasProgress()
 badge.hidden=!mini||!folded
 const hidden=!mini||folded
 if(hidden!==deck.hidden){
  if(hidden)level(false)
  transition?.cancel()
  deck.hidden=hidden
  if(!hidden&&!reduced()){
   const from=phone.matches?'0 26px':'0 18px'
   transition=deck.animate([{opacity:0,translate:from},{opacity:1,translate:'0 0'}],{duration:280,easing:'cubic-bezier(.18,.7,.24,1)'})
  }
 }
}
window.addEventListener('scroll',()=>{visibility();position()},{passive:true})
$('#fold').onclick=()=>{folded=true;visibility();badge.focus({preventScroll:true})}
badge.onclick=()=>{folded=false;visibility();$('#miniPlay').focus({preventScroll:true})}
function dock(x,y){
 const limitX=innerWidth-deck.offsetWidth-14,limitY=innerHeight-deck.offsetHeight-20
 const top=Math.min(limitY,$('header').offsetHeight+110)
 deck.style.left=clamp(x,14,limitX)+'px';deck.style.top=clamp(y,top,limitY)+'px'
}
deck.onpointerdown=e=>{
 if(phone.matches||e.button!==0||e.target.closest('input,button'))return
 transition?.cancel()
 const box=deck.getBoundingClientRect()
 drag={id:e.pointerId,x:e.clientX-box.left,y:e.clientY-box.top}
 deck.setPointerCapture(e.pointerId)
}
deck.onpointermove=e=>{if(drag?.id===e.pointerId)dock(e.clientX-drag.x,e.clientY-drag.y)}
deck.onlostpointercapture=e=>{
 if(drag?.id!==e.pointerId)return
 drag=null
 if(phone.matches||deck.hidden)return
 const r=deck.getBoundingClientRect()
 dock(r.left+r.width/2>innerWidth/2?innerWidth:0,r.top)
 if(!reduced())transition=deck.animate([{translate:(r.left-deck.offsetLeft)+'px 0'},{translate:'0 0'}],{duration:180,easing:'ease-out'})
}
window.onresize=()=>{drag=null;deck.style.left=deck.style.top='';buildWave();measure()}
document.onvisibilitychange=()=>{flight=null;paint();run()}
function reduce(){flight=null;transition?.cancel();paint()}
calm.onchange=e=>{
 prefersReduced=e.matches
 if(dialog)$('#reduce').checked=prefersReduced
 reduce()
}
if(dialog){
 $('#reduce').checked=calm.matches
 $('#reduce').onchange=reduce
 $('#settings').onclick=()=>{flight=null;paint();dialog.showModal();run()}
 $('#close').onclick=()=>dialog.close()
 dialog.onclose=run
}
function scenario(name){
 dialog.close()
 flight=null;folded=false
 const wasActive=hasProgress()
 mode='idle'
 if(name==='start'||name==='reset'){
  scrollTo(0,0)
  elapsed=0;index=0
  deck.style.left=deck.style.top=''
  $('#level').value=60;$('#level').dispatchEvent(new Event('input'))
  sync()
  if(name==='start')toggle()
  return
 }
 if(name==='wait'){
  if(!wasActive){elapsed=0;scrollTo(0,0)}
  mode='wait'
 }else if(name==='end'){
  elapsed=duration()-3;mode='playing'
 }else{
  mode=name;elapsed=0;scrollTo(0,0)
 }
 sync()
}
for(const b of document.querySelectorAll('[data-scene]'))b.onclick=()=>scenario(b.dataset.scene)
$('#retry').onclick=()=>{mode='idle';sync();toggle()}
$('#external').onclick=e=>{
 e.preventDefault()
 $('#outsideNote').showModal()
}
buildWave()
sync()
document.fonts.ready.then(measure)
