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

const titles=['写作','实验室','碎片','听歌房','我']
const descriptions=['技术学习、项目记录、生活随笔和乐评豚','试试水豚邮局，看看我做的小工具','随手拍下的照片和几句话','一起听歌，翻翻我的唱片收藏','关于黄金椰猪，以及我最近在忙什么']
const frames=[0,447,899,1289,1747,2172]
const group=(s='')=>put('<g '+s+'>'),pop=()=>put('</g>')
function draw(W,H,night,compact=false){
;[ink,mute,paper,hair]=night?['#F4F1EA','#B5AEA4','#1C1B19','#4A4742']:['#181714','#68635D','#FCFAF6','#D5D0C8']
let desk=W>600,mode=night?'night':'day',L=desk?64:W<=340?16:20,R=W-L,cy=desk?46:35
const thin=night?'#49453f':'#d8d3ca',hint=night?'#b8b0a6':'#6e6962',act=night?yellow:ink
body=[];fonts=[]
box(0,0,W,H,paper)
put('<defs>'+img(night?'34-roles-night.png':'20-roles-poses.png',0,0,2172,724,'id="strip"')+'<linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="'+paper+'"/><stop offset="1" stop-color="'+paper+'" stop-opacity="0"/></linearGradient></defs>')
const role=(i,cx,center,h)=>{
let a=frames[i],w=frames[i+1]-a,sc=h/546
group('transform="translate('+(cx-sc*w/2)+' '+(center-sc*373)+') scale('+sc+')"')
put('<svg x="0" y="0" width="'+w+'" height="724" viewBox="'+a+' 0 '+w+' 724" overflow="hidden"><use xlink:href="#strip" style="mix-blend-mode:'+(night?'lighten':'darken')+'"/></svg>')
for(let [tx,ty,an,wd,ht] of [[-1,-1,0,w+2,86],[w+1,725,180,w+2,74],[-1,725,-90,726,14],[w+1,-1,90,726,14]]){
group('transform="translate('+tx+' '+ty+') rotate('+an+')"')
box(0,0,wd,ht,'url(#fade)');pop()
}
pop()
}
function search(x,y){
circle(x-2,y-2,8,'none',ink,2.15);line('M'+(x+4)+' '+(y+4)+'l6 6',2.15)
}
function close(x,y){line('M'+(x-8)+' '+(y-8)+'l16 16m0 -16l-16 16',2.2)}
put(img('marks/front/header-'+mode+'.svg',L-2,desk?21:15,desk?180:144,desk?50.77:40.61))
if(desk){
search(1125,cy)
T('搜索',1147,52,17,500)
put('<rect x="1195" y="33" width="58" height="26" rx="6" fill="none" stroke="'+hair+'"/>')
T('Ctrl + K',1224,51,13,500,mute,'center')
T('关闭',1301,52,17,500)
close(1365,46)
}else {search(R-57,cy);close(R-11,cy)}
const top=desk?129:compact?75:92,bottom=desk?764:compact?H-76:H-100
let rh=(bottom-top)/5
let size=desk?68:compact?29:36
if(desk){
put('<style> .item {outline:none;cursor:default} .item .details,.item .period,.item .outline{opacity:0} .item .details,.item .period {pointer-events:none} .item:focus-visible .outline{opacity:1} .item .tag{opacity:1}  '+
['.stage:not(:has(.item:hover,.item:focus)) .item.start','.stage:not(:has(.item:focus-visible)) .item:hover','.stage:not(:has(.item:hover)) .item:focus','.item:focus-visible'].map(k=>k+' .details,'+k+' .period,'+k+' .tag{opacity:1} '+k+' .title use{fill:'+ink+'} '+k+' .tag use{fill:'+act+'}').join(' ')+'</style>')
}
group('class="stage"')
for(let i=0;i<5;i++){
let y=top+i*rh,mid=y+rh/2,tx=desk?144:L+(compact?37:44)
let title=titles[i]
if(desk){
if(i)box(L,y,625,1,thin)
group('class="item '+(i===0?'start':'')+'" tabindex="0" aria-label="'+title+'" id="section'+i+'"')
box(L,y,625,rh,'transparent')
put('<rect class="outline" x="53" y="'+(y+9)+'" width="646" height="'+(rh-18)+'" rx="12" fill="none" stroke="'+act+'" stroke-width="2.4"/>')
group('class="details"')
role(i,1056,415,512)
T(descriptions[i],1056,746,19,500,mute,'center')
pop()
}else{

group('id="section'+i+'"')
role(i,R-(compact?39:50),mid,Math.min(rh*.73,99))
}
group('class="tag"')
T('0'+(i+1),L,mid+(desk?17:compact?7:9),desk?20:15,500,mute)
pop()
group('class="title"')
T(title,tx,mid+size*.35,size,700,desk?(night?'#b9b2a9':'#706b65'):ink,'left',desk?-1:0)
pop()
if(desk){
group('class="period"')
circle(tx+title.length*67+20,mid+size*.29,10.7,yellow)
pop()
}
pop()
}
pop()
if(!desk)for(let i=1;i<5;i++)box(L,Math.round(top+rh*i),R-L,1,thin)
const bar=desk?807:bottom+Math.round((H-bottom)*.14)
box(L,bar,R-L,1,night?'#757069':'#bcb7af')
const by=desk?855:bar+(H-bar)*.48
T('外观',L,by+6,desk?17:15,500,mute)
let choice=night?2:0
for(let [j,s] of ['跟随系统','浅色','深色'].entries()){
let x=desk?[202,311,396][j]:[Math.round(W*.423),Math.round(W*.696),R-22][j],sz=desk?17:15
let selected=j===choice
if(selected){
if(night)box(x-s.length*sz/2,by+13,s.length*sz,3,yellow)
else box(x-s.length*sz/2-2,by+2,s.length*sz+4,7,yellow)
}
T(s,x,by+6,sz,selected?700:500,selected?ink:mute,'center')
}
if(desk)put(img('marks/wordmark-'+mode+'.svg',R-136,by-14,138,28.65))
let type=cp.spawnSync('python',['-X','utf8','postcard-type.py'],{input:JSON.stringify(fonts),encoding:'utf8',maxBuffer:4000000,cwd:__dirname})
if(type.status)throw Error(type.stderr)
let {defs,runs}=JSON.parse(type.stdout)
let svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><title>Capy Flow · '+(night?'深':'浅')+'色探索菜单</title><defs>'+defs+'</defs>'+body.join('').replace(/%%(\d+)%%/g,(_,i)=>runs[i-1])+'</svg>'

let file=path.join(dir,(desk?'35-menu-':compact?'37-compact-':'36-menu-phone-')+mode)
if(desk)svg=svg.replace('width="1440" height="900"','width="100%" height="100%" style="background:'+paper+'"')
fs.writeFileSync(file+'.svg',svg)
return file
}

;(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
for(let [width,height,night] of [[1440,900,false],[1440,900,true],[390,844,false],[390,844,true],[320,568,false]]){
let file=draw(width,height,night,width<350),desk=width>600
let p=await browser.newPage({viewport:{width,height},deviceScaleFactor:desk?1:2})
await p.goto(require('url').pathToFileURL(file+'.svg').href)
console.log(path.basename(file),await p.evaluate(()=>[document.querySelectorAll('parsererror').length,Array.from(document.querySelectorAll('[aria-label]:not(.item)')).filter(el=>{let r=el.getBoundingClientRect();return r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight}).map(el=>el.getAttribute('aria-label'))]))
const shot=n=>p.screenshot({path:n+'.png'})
if(!desk)await shot(file)
else{
let active=()=>p.evaluate(()=>[...document.querySelectorAll('.item')].filter(el=>getComputedStyle(el.querySelector('.details')).opacity==1).map(el=>el.id))
console.log(await active())
for(let i=0;i<5;i++){
await p.mouse.move(356,192+127*i)
if((await active()).join('')!=='section'+i)throw Error('hover '+i)
if((night&&i===3)||(!night&&i===0))await shot(file)
if(!night&&i===2)await shot(path.join(dir,'35-camera'))
}
await p.mouse.move(138,445)
for(let i=0;i<5;i++){
await p.keyboard.press('Tab')
let a=await active()
console.log('tab',i,a)
if(a.join('')!=='section'+i)throw Error('tab '+i)
if(!night&&i===1)await shot(path.join(dir,'35-focus'))
}
}
await p.close()
}
let duo=await browser.newPage({viewport:{width:780,height:844},deviceScaleFactor:1.5})
await duo.setContent('<style>body{margin:0;overflow:hidden;display:flex}</style>'+['day','night'].map(m=>'<img width="390" height="844" src="data:image/png;base64,'+fs.readFileSync(path.join(dir,'36-menu-phone-'+m+'.png')).toString('base64')+'"/>').join(''))
await duo.screenshot({path:path.join(dir,'36-menu-phones.png')})
}finally{await browser.close()}
})()
