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
const round=(x,y,w,h,r,f,stroke='none',sw=1)=>put('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>')

function draw(W,night,external=false){
let mode=night?'night':'day',compact=W<375, L=W<=340?16:20,R=W-L,A=R-L,C=W/2
;[ink,mute,paper,hair]=night?['#F4F1EA','#B5AEA4','#1C1B19','#4A4742']:['#181714','#68635D','#FCFAF6','#D5D0C8']
const stroke=night?'#8f897f':ink
body=[];fonts=[]
const rule=y=>box(L,y,A,1.45,stroke)
const section=(s,y,r)=>{rule(y);T(s,L-1,y+53,32,700);if(r)link(r,R,y+48,15,true)}
const at=(x,y,sc=1)=>put('<g transform="translate('+x+' '+y+') scale('+sc+')">')
const pop=()=>put('</g>')
const nest=(x,y,w,h,vb)=>put('<svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" viewBox="'+vb+'" overflow="hidden">')
const close=()=>put('</svg>')
put('<defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="'+paper+'"/><stop offset="1" stop-color="'+paper+'" stop-opacity="0"/></linearGradient></defs>')
put(img('marks/front/header-'+mode+'.svg',L-2,15,144,40.61))
circle(R-59,33,7.9,'none',ink,2.2)
line('M'+(R-53)+' 39l6 6 M'+(R-21)+' 31h20 M'+(R-21)+' 39h20',2.3)
let markW=A*708/688, markH=markW*147/708
put(img('marks/wordmark-'+mode+'.svg',C-markW/2,76,markW,markH))
const heroY=Math.round(74+markH),heroH=Math.round(Math.min(312,A*.84)),hs=heroH/541
at(C-719*hs,heroY,hs)
put('<defs><clipPath id="stage"><path d="M420 1 H1034 V160 L898 192 V372 L904 397 L1034 438 V542 H420 V452 L508 435 L554 295 L553 232 L420 172Z"/></clipPath><filter id="softedge" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="11"/></filter><mask maskUnits="userSpaceOnUse" x="410" y="0" width="650" height="543" id="pool"><path fill="white" filter="url(#softedge)" d="M517 0H901Q951 84 876 184L889 350L921 417L991 467Q1027 530 967 539H505Q439 531 478 472L544 438L567 281L530 205Q458 130 517 0Z"/></mask></defs>')
put('<g mask="url(#pool)" clip-path="url(#stage)">'+img('01-day-night.png',0,night?-543:0,1448,1086)+'</g>')
box(400,0,650,18,'url(#fade)')
put('<g transform="translate(0 543) scale(1 -1)">')
box(400,0,650,36,'url(#fade)')
pop()
pop()
let base=heroY+heroH
T('横滑转一转',L,base+10,14,400,mute)
at(R-76,base-3,.82)
line('M0 6v-6h6m7 0h6v6m0 7v6h-6m-7 0h-6v-6',1.9,mute)
pop()
T('凑近看看',R,base+10,14,500,ink,'right')
T('我是黄金椰猪，',C+5,base+50,21,700,ink,'center')
T('欢迎来到男豚领域',C,base+80,21,700,ink,'center')
let cy=base+125
if(!external){
circle(L+22,cy,18.8,'none',ink,2)
put('<path d="M'+(L+18)+' '+(cy-8)+'l12 8-12 8Z" fill="'+ink+'"/>')
for(let j=0;j<58;j++){
let a=[6,13,23,29,37,46,51].map((v,i)=>[6,14,4,16,10,13,6][i]*Math.exp(-((v-j)**2)/[3,6,6,6,6,5,4][i])).reduce((a,b)=>a+b)
let h=Math.round(a*(.46+.58*Math.sin(2*j)**2))
line('M'+(L+57+j*(A-60)/57)+' '+(cy-h)+'v'+(2*h+.1),2.5)
}
}else{
at(C-51,cy-9)
line('M0 16v-7a10 10 0 0 1 20 0v7M0 10h4v8H0zM20 10h-4v8h4z',1.8)
pop()
link('去听歌房',C-19,cy+6,17)
}
let y=cy+46
section('文章选读',y,'全部写作')
const articleY=y
y+=73
let stories=W<=355?[['挑了六只水豚，','最后选了最困的那只'],['让 AI 读代码，','先给它哪些上下文？'],['一首歌还没放完，','我决定再走一站']]:[['挑了六只水豚，最后选了最困的那只'],['让 AI 读代码，先给它哪些上下文？'],['一首歌还没放完，我决定再走一站']]
let articleEnd=[]
for(let i=0;i<3;i++){
T('0'+(i+1),L,y+34,15,700)
for(let [j,title] of stories[i].entries())T(title,L+35,y+34+26*j,17,500)
articleEnd.push(y+40+26*(stories[i].length-1))
y+=56+26*(stories[i].length-1);box(L,y,A,1,hair)
}
y+=56
const postY=y
section('正在做',y,'去实验室')
T('水豚邮局',L-1,y+110,26,700)
T('设计中',R,y+108,14,400,mute,'right')
T('挑一只水豚，写句想说的话。',L,y+148,17,400)
if(W<=340){
T('把明信片寄到朋友的邮箱，',L,y+176,17,400)
T('等一封回信。',L,y+204,17,400)
y+=28
}else T('把明信片寄到朋友的邮箱，等一封回信。',L,y+176,17,400)
y+=200
const cardH=Math.round(A*414/692)
nest(L,y,A,cardH,'654 1282 692 414')
round(654,1282,692,414,32,night?'url(#light)':'#F3D79C',night?'#574638':'none')
put('<defs><radialGradient id="light" cx="64%" cy="7%" r="95%"><stop stop-color="#82572D"/><stop offset="0.58" stop-color="#523823"/><stop offset="1" stop-color="#30261f"/></radialGradient></defs>')
put('<defs><filter id="shadow" x="-15%" y="-15%" width="130%" height="140%"><feDropShadow dx="1" dy="7" stdDeviation="7" flood-color="'+(night?'#080603':'#634820')+'" flood-opacity="'+(night?'.58':'.19')+'"/></filter></defs>')
put('<g transform="rotate(-3 1000 1489)">')
put('<g filter="url(#shadow)">')
round(699,1320,602,338,12,'#fdf8f2')
put('</g>')
put('<svg x="740" y="1332" width="200" height="316" viewBox="894 49 400 632" overflow="hidden">'+img('20-roles-poses.png',0,0,2172,724)+'</svg>')
box(979,1353,1,272,'#decfbf')
T('POSTCARD',1005,1370,13,700,'#845f40','left',2.5)
round(1205,1345,69,79,2,'#FFC32C')
put('<rect x="1205" y="1345" width="69" height="79" fill="none" stroke="#fdf8f2" stroke-dasharray="3 4" stroke-width="6"/>')
put(img('marks/front/face-200-day.svg',1214,1353,51,51))
T('CAPY FLOW',1239,1413,8,700,'#181714','center',.55)
for(let i=0;i<3;i++)line('M1140 '+(1410+i*7)+'q14 -6 29 0t29 0t29 0',1.3,'#77563bb0')
for(let i=0;i<2;i++)box(1005,1507+i*47,260,1,'#d6c4b2')
T('祝你今天，',1005,1495,26,600,'#422e20')
T('也有空晒晒太阳。',1005,1542,26,600,'#422e20')
T('黄金椰猪',1262,1619,18,600,'#624329','right')
if(night)round(699,1320,602,338,12,'#88470524')
put('</g>')

close()
y+=cardH+10
for(let [i,s] of ['看书','敲代码','拍照','听歌','喝椰汁'].entries()){
let x=L+(i+.5)*A/5
if(i===2)round(x-18,night?35+y:24+y,36,night?3:8,2,yellow)
T(s,x,y+29,16,i===2?700:500,i===2?ink:mute,'center')
}
y+=63
round(L,y,142,48,24,night?yellow:ink)
T('写明信片',L+71,y+30,17,700,paper,'center')
link('看设计手记',R,y+29,16,true)
y+=104
let photoY=y
section('最近的碎片',y,'去看碎片')
y+=81
const ph=A*2/3
put('<defs><clipPath id="photo"><rect x="'+L+'" y="'+y+'" width="'+A+'" height="'+ph+'" rx="16"/></clipPath></defs>')
put(img('23-street.png',L,y,A,ph,'clip-path="url(#photo)"'))
y+=Math.round(ph)
T('耳机里还剩半首歌，就绕了点路。',L,y+34,17,500)
T('2026.12.06',L,y+61,14,400,mute,'left',.7)
y+=96
box(L,y,A,1,hair)
T('那天在听',L-1,y+49,25,700)
link('去听歌房',R,y+45,15,true)
y+=76
let recordW=Math.round(A*.52),sc=recordW/480
at(L-896*sc,y-1898*sc,sc)
put('<defs><linearGradient id="wax" x1="0" x2="0.75" y1="0.1" y2="1"><stop stop-color="#10100f"/><stop offset=".26" stop-color="#383735"/><stop offset=".54" stop-color="#141413"/><stop offset=".86" stop-color="#31302f"/><stop offset="1" stop-color="#111"/></linearGradient></defs>')
circle(1230,2046,144,'url(#wax)',night?'#655f54':ink,1)
for(let i=63;i<=141;i+=7)circle(1230,2046,i,'none','#ffffff28',.7)
circle(1230,2046,54,yellow)
circle(1230,2046,46,'none','#291f1933',1)
circle(1230,2046,7,paper,'#181714',1.5)
put('<defs><clipPath id="sleeve"><rect x="896" y="1898" width="296" height="296" rx="18"/></clipPath><linearGradient id="dusk" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#6f8d9c"/><stop offset=".43" stop-color="#efad79"/><stop offset=".63" stop-color="#ffcb6e"/><stop offset="1" stop-color="#773125"/></linearGradient></defs>')
put('<g clip-path="url(#sleeve)">')
box(896,1898,296,296,'url(#dusk)')
circle(1055,2064,57,'#fff3bb')
put('<path d="M896 2043L938 2053 952 2047 986 2065 1013 2067 1041 2080 1090 2068 1122 2041 1161 2039 1192 2026 V2194H896Z" fill="#8c5341"/><path d="M896 2054L962 2074 991 2075 1048 2084 1114 2073 1192 2043 V2194H896Z" fill="#493834"/><path d="M896 2071L1046 2086 1192 2066 V2194H896Z" fill="#262625"/><path d="M1043 2086L1054 2086 1187 2194H906Z" fill="#95614a"/><path d="M1048 2086L1051 2086 1154 2194H939Z" fill="#463732"/>')
line('M1049 2094l0 9 M1049 2113l-1 20 M1047 2153l-1 37',3,'#edc178')
T('日落大道',1044,1962,35,700,'#fff7e3','center',6)
T('梁博',1044,1990,15,700,'#392d28','center',5)
put('</g>')

pop()
let t=L+recordW+20
T('日落大道',t,y+148*sc-2,compact?22:24,700)
T('梁博',t,y+148*sc+30,16,400,mute)
y+=Math.round(296*sc)
T('这首歌的前奏一响，脚步就慢下来了。',L,y+39,W<=340?16:17,400)
T('走到桥下的时候，刚好唱到副歌。',L,y+68,W<=340?16:17,400)
y+=124
let footY=y
rule(y)
put(img(night?'27-sleep-night.png':'21-sleep.png',C-108,y+20,216,108))
for(let t of ['translate('+(C-109)+' '+(y+19)+') rotate(-90)','translate('+(C+109)+' '+(y+129)+') rotate(90)','translate('+(C-109)+' '+(y+19)+')','translate('+(C+109)+' '+(y+129)+') rotate(180)']){
put('<g transform="'+t+'">')
let side=t.includes('90')
box(side?-110:0,0,side?110:218,side?23:16,'url(#fade)')
pop()
}
T('今天就到这儿，豚先睡了。',C+5,y+155,21,700,ink,'center')
link('认识黄金椰猪',C-103,y+208,15)
link('回到顶部',C+101,y+208,15,true)
box(L,y+246,A,1,hair)
T('© 2026 黄金椰猪',L,y+279,14,400,mute)
T('Capy Flow',R,y+279,15,700,mute,'right')
const H=y+310
body.unshift('<rect width="'+W+'" height="'+H+'" fill="'+paper+'"/>')
let type=cp.spawnSync('python',['-X','utf8','postcard-type.py'],{input:JSON.stringify(fonts),encoding:'utf8',maxBuffer:4000000,cwd:__dirname})
if(type.status)throw Error(type.stderr)
let {defs,runs}=JSON.parse(type.stdout)
let svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><title>Capy Flow · '+(night?'深':'浅')+'色手机首页</title><defs>'+defs+'</defs>'+body.join('').replace(/%%(\d+)%%/g,(_,i)=>runs[i-1])+'</svg>'

let file=path.join(dir,external?'33-compact':W===390?'31-mobile-'+mode:'33-wide')
return {file,H,svg,articleY,articleEnd,postY,photoY,footY}
}

;(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
let H0,post
for(let [W,night,external] of [[390,false,false],[390,true,false],[320,false,true],[360,true,true],[430,false,false]]){
const {file,H,svg,...stats}=draw(W,night,external)
let p=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:2})
await p.setContent('<style>html,body{margin:0;overflow:hidden}</style>'+svg,{waitUntil:'load'})
let errors=await p.evaluate(()=>[...document.querySelectorAll('[aria-label]')].map(el=>{let r=el.getBoundingClientRect();return [el.getAttribute('aria-label'),r.x,r.y,r.right,r.bottom]}).filter(a=>a[1]<0||a[3]>innerWidth||a[4]>innerHeight))
console.log(W,night,H,stats,errors)
if(W===390){
H0=H;post=stats.postY
fs.writeFileSync(file+'.svg',svg)
await p.screenshot({path:file+'.png'})
}else if(W===320||W===360)await p.screenshot({path:path.join(dir,'33-compact-'+W+'.png'),clip:{x:0,y:0,width:W,height:W===320?720:780}})
await p.close()
}
let duo=await browser.newPage({viewport:{width:780,height:H0},deviceScaleFactor:1})
await duo.setContent('<style>body{margin:0;overflow:hidden;display:flex}</style>'+['day','night'].map(m=>'<img width="390" height="'+H0+'" src="data:image/png;base64,'+fs.readFileSync(path.join(dir,'31-mobile-'+m+'.png')).toString('base64')+'"/>').join(''))
await duo.screenshot({path:path.join(dir,'32-mobile-pair.png')})
await duo.screenshot({path:path.join(dir,'32-mobile-first.png'),clip:{x:0,y:0,width:780,height:844}})
await duo.screenshot({path:path.join(dir,'32-mobile-post.png'),clip:{x:0,y:post-12,width:780,height:600}})
}finally{await browser.close()}
})()
