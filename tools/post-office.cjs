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
function draw(full,night){
;[ink,mute,paper,hair]=night?['#F4F1EA','#B5AEA4','#1C1B19','#4A4742']:['#181714','#68635D','#FCFAF6','#D5D0C8']
let stroke=night?'#8f897f':ink
body=[];fonts=[]
const H=full?2780:900
box(0,0,1440,H,paper)
put('<svg y="56" width="1440" height="538" viewBox="0 '+(night?544:0)+' 1448 541" overflow="hidden">'+img('01-day-night.png',0,0,1448,1086)+'</svg>')
put('<defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="'+paper+'"/><stop offset="1" stop-color="'+paper+'" stop-opacity="0"/></linearGradient></defs>')
box(0,55,1440,24,'url(#fade)')
put('<g transform="translate(0 595) scale(1 -1)">')
box(0,0,1440,24,'url(#fade)')
put('</g>')
put(img('marks/front/header-'+(night?'night':'day')+'.svg',61,21,180,50.77))
for(let [s,x] of [['写作',801],['实验室',879],['碎片',976],['听歌房',1054],['我',1151]])T(s,x,53,19,700)
if(night) line('M1241 48.3A10.3 10.3 0 1 1 1228 35a9.4 9.4 0 0 0 13 13.3Z',2.05)
else{
circle(1231,45,5.3,'none',ink,1.9)
for(let j=0;j<8;j++){let u=Math.PI*j/4;line('M'+(1231+Math.cos(u)*8.8)+' '+(45+Math.sin(u)*8.8)+' l'+(Math.cos(u)*2.4)+' '+(Math.sin(u)*2.4),1.8)}
}
circle(1295,43,8,'none',ink,2.3)
line('M1301 49l6 6M1352 41h23M1352 49h23',2.4)
T('我是黄金椰猪，欢迎来到男豚领域',720,630,32,700,ink,'center',1)
line('M69 546c-12 -14 28 -16 32 -5q4 10 -25 10l5 -4m-5 4l5 4',1.5,mute)
T('拖动转一转，摸摸看',113,551,15,400,mute)
line('M1274 543v-6h6m9 0h6v6m0 7v6h-6m-9 0h-6v-6',1.6,mute)
T('凑近看看',1376,552,16,500,ink,'right')
if(full){
circle(451,690,22,'none',ink,2.2)
put('<path d="M446 681l14 9-14 9Z" fill="'+ink+'"/>')
for(let j=0;j<72;j++){
let a=[10,17,26,36,44,54,61].map((v,i)=>[8,18,6,20,12,14,6][i]*Math.exp(-((v-j)**2)/[4,7,5,6,4,8,5][i])).reduce((a,b)=>a+b)
let h=Math.round(a*(.48+.55*Math.sin(2*j)**2))
line('M'+(497+j*6.9)+' '+(690-h)+'v'+(2*h+.1),3.15)
}
}else{
line('M664 696v-7a10 10 0 0 1 20 0v7M664 690h4v8h-4zM684 690h-4v8h4z',1.8)
link('去听歌房',697,696,18)
}
box(64,752,1312,night?1.5:2,stroke)
T('文章选读',62,822,42,700)
link('全部写作',1376,817,17,true)
let stories=[['挑了六只水豚，最后选了最困的那只','项目记录'],['让 AI 读代码，先给它哪些上下文？','技术学习'],['一首歌还没放完，我决定再走一站','生活随笔']]
for(let i=0;i<(full?3:1);i++){
let y=890+i*76
T('0'+(i+1),65,y,19,700)
T(stories[i][0],153,y,20,500)
T(stories[i][1],1376,y-1,15,400,mute,'right')
if(full)box(64,y+30,1312,1,hair)
}
if(full){
box(64,1168,1312,night?1.5:2,stroke)
T('正在做',62,1238,42,700)
link('去实验室',1376,1233,17,true)
const round=(x,y,w,h,r,f,stroke='none',sw=1)=>put('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>')
T('互动作品   /   设计中',65,1327,16,500,mute)
T('水豚邮局',62,1404,48,700)
T('挑一只水豚，写句想说的话。',65,1461,20,400)
T('把明信片寄到朋友的邮箱，等一封回信。',65,1497,20,400)
for(let [s,x] of [['看书',65],['敲代码',139],['拍照',231],['听歌',305],['喝椰汁',379]]){
if(s==='拍照')round(x-5,night?1568:1555,46,night?3:9,night?1.5:4,yellow)
T(s,x,1560,18,s==='拍照'?700:500,s==='拍照'?ink:mute)
}
round(64,1611,147,50,25,night?yellow:ink)
T('写明信片',137.5,1642,17,700,paper,'center')
link('看设计手记',251,1642,17)
round(624,1282,752,414,24,night?'url(#light)':'#F3D79C',night?'#574638':'none')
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
box(64,1784,1312,night?1.5:2,stroke)
T('最近的碎片',62,1854,42,700)
T('那天在听',895,1854,42,700)
put('<defs><clipPath id="photo"><rect x="64" y="1898" width="756" height="504" rx="24"/></clipPath></defs>')
put(img('23-street.png',64,1898,756,504,'clip-path="url(#photo)"'))
put('<defs><linearGradient id="wax" x1="0" x2="0.75" y1="0.1" y2="1"><stop stop-color="#10100f"/><stop offset=".26" stop-color="#383735"/><stop offset=".54" stop-color="#141413"/><stop offset=".86" stop-color="#31302f"/><stop offset="1" stop-color="#111"/></linearGradient></defs>')
circle(1230,2046,144,'url(#wax)',night?'#655f54':ink,1)
for(let i=63;i<=141;i+=3)circle(1230,2046,i,'none','#ffffff28',.7)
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
T('日落大道',895,2258,32,700)
T('梁博',1376,2256,18,500,mute,'right')
box(896,2285,480,1,hair)
T('这首歌的前奏一响，脚步就慢下来了。',896,2337,20,400)
T('走到桥下的时候，刚好唱到副歌。',896,2376,20,400)
link('去听歌房',897,2442,17)
T('耳机里还剩半首歌，就绕了点路。',64,2442,19,500)
T('2026.12.06',820,2441,15,400,mute,'right',1)
box(64,2540,1312,night?1.5:2,stroke)
put(img(night?'27-sleep-night.png':'21-sleep.png',54,2566,260,130))
if(night){
for(let t of ['translate(53 2565) rotate(-90)','translate(315 2697) rotate(90)','translate(53 2565)','translate(315 2697) rotate(180)']){
put('<g transform="'+t+'">')
let side=t.includes('90')
box(side?-132:0,0,side?132:262,side?26:18,'url(#fade)')
put('</g>')
}
}
T('今天就到这儿，豚先睡了。',335,2643,29,700)
link('认识黄金椰猪',1105,2639,16)
link('回到顶部',1376,2639,16,true)
box(64,2708,1312,1,hair)
T('© 2026 黄金椰猪',65,2751,14,400,mute)
T('Capy Flow',1376,2751,15,700,mute,'right')
}
let type=cp.spawnSync('python',['-X','utf8','postcard-type.py'],{input:JSON.stringify(fonts),encoding:'utf8',maxBuffer:4000000,cwd:__dirname})
if(type.status)throw Error(type.stderr)
let {defs,runs}=JSON.parse(type.stdout)
let svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1440" height="'+H+'" viewBox="0 0 1440 '+H+'"><title>Capy Flow · '+(night?'深':'浅')+'色首页</title><defs>'+defs+'</defs>'+body.join('').replace(/%%(\d+)%%/g,(_,i)=>runs[i-1])+'</svg>'
let file=path.join(dir,night?(full?'28-home-night':'29-night-room'):'28-home-day')
fs.writeFileSync(file+'.svg',svg)
return [file,H]
}
;(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
for(let [full,night] of [[true,true],[false,true],[true,false]]){
let [file,height]=draw(full,night)
let p=await browser.newPage({viewport:{width:1440,height}})
await p.goto(require('url').pathToFileURL(file+'.svg').href)
await p.waitForLoadState('networkidle')
console.log(await p.evaluate(()=>[document.documentElement.tagName,document.querySelectorAll('image').length,document.querySelectorAll('parsererror').length]))
await p.screenshot({path:file+'.png'})
if(full&&night) {
for(let [n,y,h] of [['28-first',0,900],['28-night-post',1120,630],['28-night-footer',1740,1040]])await p.screenshot({path:path.join(dir,n+'.png'),clip:{x:0,y,width:1440,height:h}})
}
console.log(path.basename(file), await p.evaluate(()=>[...document.querySelectorAll('[aria-label]')].map(el=>{let r=el.getBoundingClientRect();return [el.getAttribute('aria-label'),r.x,r.y,r.right,r.bottom]}).filter(a=>a[1]<0||a[3]>1440||a[4]>innerHeight)))
await p.close()
}
}finally{await browser.close()}
})()
