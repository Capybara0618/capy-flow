const fs=require('fs'),path=require('path'),cp=require('child_process')
const dir=path.resolve(__dirname,'../phase-02')
const {chromium}=require('playwright')
const ink='#181714',mute='#68635D',paper='#FCFAF6',hair='#D5D0C8',yellow='#FFC32C'
const img=(f,x,y,w,h,id='')=>{let type=f.endsWith('svg')?'svg+xml':'png';return '<image '+id+' x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" xlink:href="data:image/'+type+';base64,'+fs.readFileSync(path.join(dir,f)).toString('base64')+'"/>'}
let fonts=[],body=[],put=s=>body.push(s)
const T=(s,x,y,z=18,w=500,c=ink,a='left',l=0)=>{let n=fonts.push([s,x,y,z,w,c,a,l]);put('%%'+n+'%%')}
const box=(x,y,w,h,c=ink)=>put('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>')
const line=(d,w=2,c=ink)=>put('<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
const circle=(x,y,r,f='none',s='none',w=0)=>put('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>')
const link=(s,x,y,z=16,right=false)=>{T(s,x,y,z,500,ink,right?'right':'left');box(right?x-s.length*z:x,y+7,s.length*z,1.25)}
function draw(full){
body=[];fonts=[]
const H=full?2780:900
box(0,0,1440,H,paper)
put('<svg y="56" width="1440" height="538" viewBox="0 0 1448 541" overflow="hidden">'+img('01-day-night.png',0,0,1448,1086)+'</svg>')
put('<defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#FCFAF6"/><stop offset="1" stop-color="#FCFAF6" stop-opacity="0"/></linearGradient></defs>')
box(0,55,1440,24,'url(#fade)')
put('<g transform="translate(0 595) scale(1 -1)">')
box(0,0,1440,24,'url(#fade)')
put('</g>')
put(img('marks/front/header-day.svg',61,21,180,50.77))
for(let [s,x] of [['写作',801],['实验室',879],['碎片',976],['听歌房',1054],['我',1151]])T(s,x,53,19,700)
circle(1231,45,5.3,'none',ink,1.9)
for(let j=0;j<8;j++){let u=Math.PI*j/4;line('M'+(1231+Math.cos(u)*8.8)+' '+(45+Math.sin(u)*8.8)+' l'+(Math.cos(u)*2.4)+' '+(Math.sin(u)*2.4),1.8)}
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
box(64,752,1312,2)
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
box(64,1168,1312,2)
T('正在做',62,1238,42,700)
link('去实验室',1376,1233,17,true)
put(img('22-tape.png',656,1282,720,405.2153))
T('Capy Flow   /   设计中',65,1343,16,500,mute)
T('按下播放，',62,1419,41,700)
T('Flow 末尾的句号去哪了？',62,1476,41,700)
T('试试右边的播放键。只演示动画，不会切歌。',65,1540,18,400,mute)
link('看设计手记',65,1628,18)
box(64,1784,1312,2)
T('最近的碎片',62,1854,42,700)
T('那天在听',895,1854,42,700)
put(img('23-street.png',64,1898,756,504))
put('<defs><linearGradient id="wax" x1="0" x2="0.75" y1="0.1" y2="1"><stop stop-color="#10100f"/><stop offset=".26" stop-color="#383735"/><stop offset=".54" stop-color="#141413"/><stop offset=".86" stop-color="#31302f"/><stop offset="1" stop-color="#111"/></linearGradient></defs>')
circle(984,1987,87,'url(#wax)',ink,2)
for(let i=41;i<=84;i+=2.55)circle(984,1987,i,'none','#ffffff25',.6)
circle(984,1987,35,yellow)
circle(984,1987,29,'none','#291f1933',1)
circle(984,1987,5,paper,ink,1.5)
T('日落大道',1103,1988,30,700)
T('梁博',1104,2028,18,400,mute)
T('这首歌的前奏一响，',896,2161,23,500)
T('脚步就慢下来了。',896,2202,23,500)
T('走到桥下的时候，刚好唱到副歌。',897,2267,18,400,mute)
link('去听歌房',898,2370,17)
T('耳机里还剩半首歌，就绕了点路。',64,2442,19,500)
T('2026.12.06',820,2441,15,400,mute,'right',1)
box(64,2540,1312,2)
put(img('21-sleep.png',54,2566,260,130))
T('今天就到这儿，豚先睡了。',335,2643,29,700)
link('认识黄金椰猪',1105,2639,16)
link('回到顶部',1376,2639,16,true)
box(64,2708,1312,1,hair)
T('© 2026 黄金椰猪',65,2751,14,400,mute)
T('Capy Flow',1376,2751,15,700,mute,'right')
}
let type=cp.spawnSync('python',['-X','utf8','day-type.py'],{input:JSON.stringify(fonts),encoding:'utf8',maxBuffer:4000000,cwd:__dirname})
if(type.status)throw Error(type.stderr)
let {defs,runs}=JSON.parse(type.stdout)
let svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1440" height="'+H+'" viewBox="0 0 1440 '+H+'"><title>Capy Flow · 浅色首页</title><defs>'+defs+'</defs>'+body.join('').replace(/%%(\d+)%%/g,(_,i)=>runs[i-1])+'</svg>'
let file=path.join(dir,full?'24-home-day':'25-home-room')
fs.writeFileSync(file+'.svg',svg)
return [file,H]
}
;(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
for(let full of [true,false]){
let [file,height]=draw(full)
let p=await browser.newPage({viewport:{width:1440,height}})
await p.goto(require('url').pathToFileURL(file+'.svg').href)
await p.waitForLoadState('networkidle')
console.log(await p.evaluate(()=>[document.documentElement.tagName,document.querySelectorAll('image').length,document.querySelectorAll('parsererror').length]))
await p.screenshot({path:file+'.png'})
if(full) await p.screenshot({path:path.join(dir,'24-first.png'),clip:{x:0,y:0,width:1440,height:900}})
await p.close()
}
}finally{await browser.close()}
})()
