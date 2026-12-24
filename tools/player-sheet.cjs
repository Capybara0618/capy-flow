const fs=require('fs'),path=require('path'),cp=require('child_process')
const dir=path.resolve(__dirname,'../phase-02')
const {chromium}=require('playwright')
const yellow='#FFC32C'
let ink,mute,paper,hair
const img=(f,x,y,w,h,id='')=>{let type=f.endsWith('svg')?'svg+xml':'png';return '<image '+id+' x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" xlink:href="data:image/'+type+';base64,'+fs.readFileSync(path.join(dir,f)).toString('base64')+'"/>'}
let fonts=[],body=[],put=s=>body.push(s)
const T=(s,x,y,z=18,w=500,c=ink,a='left',l=0)=>{let n=fonts.push([s,x,y,z,w,c,a,l]);put('%%'+n+'%%')}
const box=(x,y,w,h,c=ink)=>put('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>')
const line=(d,w=2,c=ink)=>put('<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
const circle=(x,y,r,f='none',s='none',w=0)=>put('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>')
const link=(s,x,y,z=16,right=false)=>{T(s,x,y,z,500,ink,right?'right':'left');box(right?x-s.length*z:x,y+7,s.length*z,1.25)}


const group=(s='')=>put('<g '+s+'>'),pop=()=>put('</g>')
const at=(x,y,k=1)=>group('transform="translate('+x+' '+y+') scale('+k+')"')
const round=(x,y,w,h,r,f,stroke='none',sw=1)=>put('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>')
const dark='#211D19'
function tape(x,y,w,small=false){
at(x,y,w/96)
round(0,0,96,39,7,'#ffe3a1')
round(0,-1.5,96,39,7,'#765226')
round(2,1,92,35,5,'url(#glass)','#342617')
for(let x of [23,73]){
circle(x,18,17,'#201b19','#130f0a',.7)
circle(x,18,13,'#b2a18b','#fcf2d9',1)
circle(x,18,10,'#eee2d1')
circle(x,18,7.1,'#392e24')
for(let i=0;i<6;i++){let j=i*1.047;line('M'+(x+5.8*Math.cos(j))+' '+(18+5.8*Math.sin(j))+' l'+(2.2*Math.cos(j))+' '+(2.2*Math.sin(j)),1.7,'#eee2d1')}
}
round(40,14.5,16,7,2.5,'#100e0b')
for(let i=0;i<3;i++)line('M'+(44+4*i)+' 16.5v3',1,'#877466')
pop()
}
function cassette(x,y,w){
at(x,y,w/52)
round(0,1,52,33,5,'#9a6915');round(0,0,52,32,5,'url(#shell)','#a66f16',.8)
round(4,4,44,20,3,'#fff1cf')
round(5,6,42,3,1,dark)
round(8,11,36,11,5,dark)
for(let i of [14,38]){circle(i,16.5,4,'#fff3d4');circle(i,16.5,2,dark)}
box(22,15,8,3,'#a99277')
put('<path d="M11 31l2.5-5h25L41 31Z" fill="#bb7c17"/>')
circle(17,29,1.3,dark);circle(35,29,1.3,dark)
pop()
}
function action(id,dest,x,y,label,draw,w=44,h=44){
put('<a id="'+id+'" aria-label="'+label+'" href="#'+dest+'" transform="translate('+x+' '+y+')" style="cursor:pointer"><title>'+label+'</title>')
draw()
put('<rect class="hit" x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" rx="8" fill="transparent"/></a>')
}
function pauseicon(playing,x,y,mobile){
action(playing?'pause':'resume',playing?'paused':'playing',x,y,playing?'预览暂停':'预览继续播放',()=>{
let fg=mobile?paper:'#fff6df'
if(!mobile)circle(0,1,21,'#ae7217')
circle(0,0,20,mobile?ink:'url(#key)')
if(playing){round(-6.4,-7.5,4.5,15,1,fg);round(1.9,-7.5,4.5,15,1,fg)}
else put('<path d="M-4.7 -8.5L9 0L-4.7 8.5Z" fill="'+fg+'"/>')
})
}
function notes(x,y,k){
at(x,y,k)
group('transform="rotate(14)"')
put('<path d="M0 0v-17q9 3 8 9q-3-3-6-3v12Z" fill="'+ink+'"/><ellipse cx="-2" cy="1" rx="4.3" ry="3.2" fill="'+ink+'"/>')
pop()
group('transform="translate(17 10) rotate(12)"')
put('<path d="M0 0v-16l13 -5v16h-2v-11l-9 3v13Z" fill="#EBA313"/><ellipse cx="-2" cy="0" rx="4" ry="3" fill="#EBA313"/><ellipse cx="9" cy="-5" rx="4" ry="3" fill="#EBA313"/>')
pop();pop()
}
function miniCapy(x,y,w){
at(x,y,w/112.2)
put('<ellipse cx="56" cy="1" rx="39" ry="4.7" fill="#45200c" opacity=".32" filter="url(#soft)"/>')
put('<use xlink:href="#capy" y="-116.4"/>')
pop()
}
function draw(W,H,night){
;[ink,mute,paper,hair]=night?['#F4F1EA','#B5AEA4','#1C1B19','#4A4742']:['#181714','#68635D','#FCFAF6','#D5D0C8']
const desk=W>600, mode=night?'night':'day',L=desk?64:W<360?16:20,R=W-L
body=[];fonts=[]
put('<defs>'+img('38-capy.png',0,0,112.2,140.2,'id="capy"')+
'<filter id="soft" x="-50%" y="-120%" width="200%" height="340%"><feGaussianBlur stdDeviation="2.3"/></filter><filter id="shadow" x="-50%" y="-80%" width="200%" height="300%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#291b0b" flood-opacity=".21"/></filter>'+
'<linearGradient id="shell" x1="0" y1="0" x2="0.22" y2="1"><stop stop-color="#ffda61"/><stop offset=".13" stop-color="#ffcc37"/><stop offset=".76" stop-color="#ffc02c"/><stop offset="1" stop-color="#ffb618"/></linearGradient>'+
'<linearGradient id="glass" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#30261d"/><stop offset=".55" stop-color="#66513d"/><stop offset="1" stop-color="#37281e"/></linearGradient>'+
'<linearGradient id="key" x1="0" x2=".28" y1="0" y2="1"><stop stop-color="#484139"/><stop offset=".68" stop-color="#27221e"/><stop offset="1" stop-color="#15120f"/></linearGradient></defs>')
put('<g id="playing"/><g id="paused"/><g id="fold"/><g id="foldpaused"/><style>.ispaused,.collapsed,.restorepaused{display:none} #paused:target~.expanded .isplaying,#fold:target~.expanded,#foldpaused:target~.expanded,#foldpaused:target~.collapsed .restoreplaying{display:none}#paused:target~.expanded .ispaused,#fold:target~.collapsed,#foldpaused:target~.collapsed,#foldpaused:target~.collapsed .restorepaused{display:inline}a:focus-visible{outline:none}a:focus-visible .hit{stroke:#99722b;stroke-width:2}</style>')
box(0,0,W,H,paper)
if(desk){
put(img('marks/front/header-'+(night?'night':'day')+'.svg',61,21,180,50.77))
for(let [s,x] of [['写作',801],['实验室',879],['碎片',976],['听歌房',1054],['我',1151]])T(s,x,53,19,700)
if(night) line('M1241 48.3A10.3 10.3 0 1 1 1228 35a9.4 9.4 0 0 0 13 13.3Z',2.05)
else{
circle(1231,45,5.3,'none',ink,1.9)
for(let j=0;j<8;j++){let u=Math.PI*j/4;line('M'+(1231+Math.cos(u)*8.8)+' '+(45+Math.sin(u)*8.8)+' l'+(Math.cos(u)*2.4)+' '+(Math.sin(u)*2.4),1.8)}
}
circle(1295,43,8,'none',ink,2.3)
line('M1301 49l6 6M1352 41h23M1352 49h23',2.4)

}else{
put(img('marks/front/header-'+mode+'.svg',L-2,15,W<360?122:144,W<360?34.4:40.61))
circle(R-59,33,7.9,'none',ink,2.2);line('M'+(R-53)+' 39l6 6 M'+(R-21)+' 31h20 M'+(R-21)+' 39h20',2.3)
}
box(0,desk?94:69,W,1,hair)
let x=desk?390:L,a=desk?660:W-2*L
let y=desk?188:119
T('生活随笔',x,y,desk?16:14,500,mute)
T('2026.12.06',x+a,y,desk?16:14,400,mute,'right',.7)
if(desk){T('一首歌还没放完，我决定再走一站',x-1,254,36,700);y=295}
else {T('一首歌还没放完，',x-1,168,27,700);T('我决定再走一站',x-1,205,27,700);y=231}
box(x,y,a,1,hair)
y+=desk?56:42
const paragraphs=[
'走到公交站的时候，耳机里的前奏刚响起来。车已经来了，我往旁边让了一步，给后面赶过来的人腾了个位置。',
'等我反应过来，车门已经关上了。',
'下一站在桥那头。从这里走过去，沿河那条路刚好背着风。于是我把手机塞回口袋，顺着栏杆往前走。',
'前面有个骑车的人，车筐里装着一把很长的葱。每过一道石板缝，葱尖就跟着点一下头。有几下居然和耳机里的鼓点对上了。',
'我跟在后面看了好一阵，直到他拐进一条小巷。',
'快到桥下时，河面上只剩窄窄的一条亮光。我停下来拍了一张，才发现那首歌早就放完了。']
const size=desk?18:17,lh=desk?33:30,n=Math.floor(a/size)
let rows=[]
for(let p of paragraphs){
while(p.length){
let end=Math.min(p.length,n)
if(p.length>end && p.length-end<=3)end=p.length-6
while('。，？！、'.includes(p[end]))end--
rows.push([p.slice(0,end),y]);p=p.slice(end);y+=lh
}
y+=desk?22:18
}
for(let [s,v] of rows)if(v<(desk?H-5:H-156))T(s,x,v,size,400)
if(!desk){
group('class="collapsed"')
for(let [s,v] of rows)if(v>=H-156&&v<H-9)T(s,x,v,size,400)
pop()
}
group('class="expanded"')

if(desk){
at(1096,748)
group('filter="url(#shadow)"')
round(0,0,308,119,21,'#955a14')
round(0,0,308,116.5,21,'#e49a18')
round(0,0,308,112,20,'url(#shell)','#ffc633',1.3)
pop()
line('M8 13Q11 5 23 5H286Q298 5 301 14',1.2,'#ffdf7b')
round(0,1,308,113,20,'none','#71410025',1.2)
tape(16,28,94)
miniCapy(7,0,113)
T('日落大道',126,40,19,700,dark)
T('梁博',126,64,14,500,'#50350F')
T('01:32',16,96,12.5,500,dark)
T('04:00',292,96,12.5,500,dark,'right')
line('M61 91H245',3.5,'#985a093d')
line('M61 91H131.53',3.5,dark)
circle(131.53,91,5,dark)
for(let play of [true,false]){
group('class="'+(play?'isplaying':'ispaused')+'"')
if(play)notes(117,-77,.85)
pauseicon(play,242,47,false)
action(play?'collapse':'collapse-paused',play?'fold':'foldpaused',285,27,'预览收起',()=>line('M-7 0h14',2.3,dark),40,40)
pop()
}
pop()
}else{
at(0,H-108)
box(0,0,W,108,night?'#272521':'#fffdf8')
box(0,0,W,1,hair)
const aw=W<360?53:64
at(L,36,aw/64)
round(0,1,64,32,6,'#9a6416')
round(0,0,64,31,6,'url(#shell)','#e5a219',.7)
tape(9,8,46)
miniCapy(0,0,60)
pop()
const songX=L+aw+(W<360?10:16)
T('日落大道',songX,34,17,700)
T('梁博',songX,57,14,400,mute)
if(W>=360)T('01:32',songX+43,57,13,400,mute)
line('M'+L+' 82H'+R,3.5,hair)
let cursor=L+(R-L)*92/240
line('M'+L+' 82H'+cursor,3.5,ink)
circle(cursor,82,5,yellow,dark,1.15)
for(let play of [true,false]){
group('class="'+(play?'isplaying':'ispaused')+'"')
if(play)notes(L+aw-4,-11,.49)
pauseicon(play,R-68,39,true)
action(play?'collapse':'collapse-paused',play?'fold':'foldpaused',R-14,39,'预览收起',()=>line('M-8 -4L0 4L8 -4',2.3,ink))
pop()
}
pop()
}
pop()
group('class="collapsed"')
for(let play of [true,false]){
group('class="'+(play?'restoreplaying':'restorepaused')+'"')
action(play?'expand':'expand-paused',play?'playing':'paused',desk?735:R-106,desk?46:35,'预览展开',()=>{
cassette(desk?-19:-16,desk?-12:-10,desk?38:32)
if(!play){circle(14,9,7,ink);line('M12 6v6M16 6v6',1.8,paper)}
})
pop()
}
pop()
let type=cp.spawnSync('python',['-X','utf8','postcard-type.py'],{input:JSON.stringify(fonts),encoding:'utf8',maxBuffer:4000000,cwd:__dirname})
if(type.status)throw Error(type.stderr)
let {defs,runs}=JSON.parse(type.stdout)
let svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><title>Capy Flow · '+(night?'深':'浅')+'色播放器审图</title><defs>'+defs+'</defs>'+body.join('').replace(/%%(\d+)%%/g,(_,i)=>runs[i-1])+'</svg>'


let file=path.join(dir,(desk?'39-player-':W===390?'40-bar-':'42-small-')+mode)
if(desk)svg=svg.replace('width="1440" height="900"','width="100%" height="100%" style="background:'+paper+'"')
fs.writeFileSync(file+'.svg',svg)
return file
}
;(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
for(let [width,height,night] of [[1440,900,false],[1440,900,true],[390,844,false],[390,844,true],[320,568,false]]){
let file=draw(width,height,night),desk=width>600
let p=await browser.newPage({viewport:{width,height},deviceScaleFactor:desk?1.5:2})
await p.goto(require('url').pathToFileURL(file+'.svg').href)
let test=async(id)=>{
if(!await p.locator('#'+id).isVisible())throw Error(id+' is hidden')
await p.locator('#'+id).click({timeout:2000})
await p.mouse.move(0,0)
}
const shot=s=>p.screenshot({path:file+s+'.png'})
console.log(path.basename(file),await p.evaluate(()=>[document.querySelectorAll('parsererror').length,Array.from(document.querySelectorAll('g[aria-label]')).filter(el=>{let r=el.getBoundingClientRect();return r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight}).map(el=>el.getAttribute('aria-label'))]))
await shot('')
await test('pause')
if(desk)await shot('-paused')
await test('collapse-paused')
await test('expand-paused')
await test('resume')
await test('collapse')
if(width!==320)await shot('-compact')
await test('expand')
console.log('restored',await p.locator('#pause').isVisible())
await p.close()
}
let duo=await browser.newPage({viewport:{width:780,height:844},deviceScaleFactor:1.5})
await duo.setContent('<style>body{margin:0;overflow:hidden;display:flex}</style>'+['day','night-compact'].map(m=>'<img width="390" height="844" src="data:image/png;base64,'+fs.readFileSync(path.join(dir,'40-bar-'+m+'.png')).toString('base64')+'"/>').join(''))
await duo.screenshot({path:path.join(dir,'41-two-phones.png')})
let board=await browser.newPage({viewport:{width:864,height:406},deviceScaleFactor:1.5})
await board.setContent('<style>body{margin:0;overflow:hidden;display:flex}section{position:relative;width:432px;height:406px;overflow:hidden}img{position:absolute;right:0;bottom:0;width:1728px;height:1080px}</style>'+['day','night-paused'].map(m=>'<section><img src="data:image/png;base64,'+fs.readFileSync(path.join(dir,'39-player-'+m+'.png')).toString('base64')+'"/></section>').join(''))
await board.screenshot({path:path.join(dir,'41-player-detail.png')})
}finally{await browser.close()}
})()
