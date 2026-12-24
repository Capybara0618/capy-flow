// Offline visual review. All data is editorial sample content. No audio or timers for playback.
const panel=$('#panel'),inside=$('#inside'),room=$('#room')
const views={
 night:['晴夜','37-room.png'],rain:['雨夜','37-rain.png'],dusk:['黄昏','37-dusk.png'],sun:['午后','37-sun.png']
}
const tracks=[
 ['隔壁亮着灯','小椰','12-sleeve.svg','第一段的停顿，像朋友讲到一半，回过头来看了我一眼。'],
 ['日落大道','梁博','../phase-02/23-street.png','这首歌的前奏一响，脚步就慢下来了。走到桥下的时候，刚好唱到副歌。'],
 ['靠窗的位置','林湾','38-coast.svg','下雨的时候坐在车窗边，看路灯一盏一盏地亮起来。'],
 ['钥匙串','小椰','38-stairs.svg','最后那阵叮当声，让我想起小时候在门后等人回家。'],
 ['退潮以后','林湾','38-coast.svg','阳光落到桌角，刚好够我翻完手里那几页。']
]
const tapes=[
 ['下班路上','dusk',true,'#e47444',[1,0]],
 ['写代码','rain',true,'#6993b6',[2,3]],
 ['深夜','night',false,'#8279ae',[0,2]],
 ['周末','sun',false,'#78a684',[4,3]]
]
const albums=[
 ['楼道里的风','小椰','2026','38-stairs.svg',[0,3]],
 ['潮水来信','林湾','2025','38-coast.svg',[2,4]]
]
const people=[
 ['小椰','说到一半忽然笑出来，像个坐在旁边聊天的朋友。',[0,3]],
 ['林湾','喜欢她留给海风的那几秒空白。',[2,4]],
 ['梁博','声音里有股让人缓下脚步的力量。',[1]]
]
const categories=['最近在听','专辑','歌单','歌手','乐评豚']
const suffix=params.has('fonts')?'&fonts':''
const reviewURL='06-reading.html?story=review&from=room'+suffix
const review='<a class="review textlink" href="'+reviewURL+'">阅读完整乐评</a>'
const fragment='<a class="textlink" href="33-moments.html'+(suffix?'?fonts':'')+'#river">看看那天的碎片</a>'
const songLink=i=>'<button class="textlink" data-track="'+i+'">'+tracks[i][0]+'</button>'
const tapeIcon=i=>'<span class="tape" style="--tint:'+tapes[i][3]+'" aria-hidden="true"></span>'
let sky='night',light=true,current=0,selected=-1,category=0,whisperTimer
function environment(){
 room.dataset.sky=sky
 room.classList.toggle('off',!light)
 $('#scene').src=sky==='night'&&!light?'37-moon.png':views[sky][1]
 $('#skyName').textContent=views[sky][0]
 const glyphs={
  night:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z M18 2v6m-3-3h6',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  rain:'M6 15a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 0 1 1 7H6M8 18l-1 3m6-3-1 3m6-3-1 3',
  dusk:'M2 17h20M5 21h14M6 17a6 6 0 1 1 12 0M12 3v4M3 8l3 2M21 8l-3 2'
 }
 $('.controls [data-do=sky] path').setAttribute('d',glyphs[sky])
 $('#lampName').textContent=light?'关灯':'开灯'
 for(const b of document.querySelectorAll('[data-do=lamp]'))b.setAttribute('aria-pressed',light)
 $('#scene').alt=views[sky][0]+'，'+(light?'暖灯亮着':'落地灯已关')+'，戴耳机的水豚靠在沙发上，黄色随身听在身旁'
}
function recommend(i){
 current=i
 const [name,artist,art,words]=tracks[i]
 $('#songName').textContent=name
 $('#artist').textContent=artist
 $('#songCover').src=art
 $('#thought').textContent=words
 $('.pick .pill').textContent=selected<0?'看随记':'看歌单'
 $('#source').textContent=selected<0?'随身听推荐':'场景歌单 · '+tapes[selected][0]
}
function bubble(words){
 clearTimeout(whisperTimer)
 $('#whisper').hidden=false
 $('#whisper').textContent=words
 whisperTimer=setTimeout(()=>$('#whisper').hidden=true,2800)
}
function openPanel(title,body){
 $('#panelTitle').textContent=title
 inside.innerHTML=body
 if(!panel.open)panel.showModal()
 else $('#dismiss').focus({preventScroll:true})
 panel.scrollTop=0
}
function goRoom(){
 panel.close();scrollTo(0,0);$('h1').focus({preventScroll:true})
}
function windowPanel(){
 openPanel('换个窗景','<div class="windows">'+Object.entries(views).map(([key,[title,file]])=>
 '<button data-skychoice="'+key+'" aria-pressed="'+(sky===key)+'"><img src="'+file+'" alt="">'+title+'</button>').join('')+'</div>')
}
function tapeList(){
 return tapes.map(([name,where,lit],i)=>'<button class="piece" data-tape="'+i+'">'+tapeIcon(i)+'<span><strong>'+name+'</strong><small>'+views[where][0]+' · '+(lit?'暖灯':'关灯')+'</small></span><span>'+(selected===i?'已选':'挑这盘')+'</span></button>').join('')
}
function albumList(){
 return albums.map(([name,artist,year,cover],i)=>'<button class="piece" data-album="'+i+'"><img alt="" src="'+cover+'"><span><strong>'+name+'</strong><small>'+artist+' · '+year+'</small></span><span>看曲目</span></button>').join('')
}
function songs(ids){
 return '<div class="tracks">'+ids.map((n,i)=>'<button data-track="'+n+'"><span>0'+(i+1)+'</span>'+tracks[n][0]+'　·　'+tracks[n][1]+'</button>').join('')+'</div>'
}
function showAlbum(i){
 const [name,artist,year,cover,ids]=albums[i]
 openPanel(name,'<div class="albumTop"><img src="'+cover+'" alt=""><div><strong>'+artist+'</strong><small>'+year+' · 专辑</small></div></div>'+songs(ids)+
 '<div class="entryLinks">'+(i===0?review:'')+'<button class="textlink" data-do="disc">回唱片架</button></div>')
}
function showSong(i){
 const [name,artist,art,words]=tracks[i]
 const list=selected>=0&&tapes[selected][4].includes(i)
 openPanel(name,'<div class="note"><img src="'+art+'" alt=""><div><small>'+artist+' · 听歌随记</small><p>'+words+'</p></div></div>'+
 '<div class="entryLinks">'+(i===0?review:i===1?fragment:'')+(i===1?'':'<button class="textlink" data-album="'+([0,3].includes(i)?0:1)+'">查看专辑</button>')+'</div>'+
 (list?songs(tapes[selected][4]):'')+
 '<small class="boundary">'+(i===1?'离线审图，未接入音乐服务。':'曲目与歌手均为虚构示例，暂时无法收听。')+'</small>')
}
function showShelf(i,scroll=false){
 category=i
 Array.from($('#tabs').children).forEach((b,n)=>b.setAttribute('aria-pressed',n===i))
 const body=[
 ()=>tracks.map(([name,artist,art],n)=>'<button class="row" data-track="'+n+'"><img alt="" src="'+art+'"><span><strong>'+name+'</strong><small>'+artist+'</small></span><span>听歌随记</span></button>').join(''),
 albumList,tapeList,
 ()=>people.map(([name,note,ids],n)=>'<article class="portrait" tabindex="-1"><img src="'+tracks[ids[0]][2]+'" alt=""><div><h3>'+name+'</h3><p>'+note+'</p><div class="entryLinks">'+ids.map(songLink).join('')+(n===0?review:'')+'</div></div></article>').join(''),
 ()=>'<a class="row review" href="'+reviewURL+'"><img src="12-sleeve.svg" alt=""><span><strong>有些说唱，为什么听起来像在耳边聊天？</strong><small>隔壁亮着灯 · 小椰</small></span><span>读乐评</span></a>'
 ][i]()
 $('#shelf').innerHTML=body
 if(scroll){$('#tabs').scrollIntoView();$('.portrait').focus({preventScroll:true})}
}
categories.forEach((name,i)=>{
 const b=document.createElement('button')
 b.textContent=name
 b.onclick=()=>showShelf(i)
 $('#tabs').append(b)
})
function selectTape(i){
 if(selected!==i){
  selected=i
  const [,weather,on,,ids]=tapes[i]
  sky=weather;light=on;environment();recommend(ids[0])
 }
 if(category===2)showShelf(2)
 goRoom();bubble('选好了「'+tapes[i][0]+'」')
}
let pats=0
const actions={
 lamp:()=>{light=!light;environment()},
 sky:windowPanel,
 pet:()=>bubble(['给你留了半边沙发。','要不要一起看看窗外？','耳机借你一只。'][pats++%3]),
 deck:()=>showSong(current),
 list:()=>{
  if(selected<0)return showSong(current)
  openPanel(tapes[selected][0],songs(tapes[selected][4])+'<small class="boundary">点歌名读随记，当前未接入播放服务。</small>')
 },
 poster:()=>showShelf(3,true),
 disc:()=>openPanel('我的唱片架',albumList()),
 tape:()=>openPanel('挑一盘磁带',tapeList()+'<small class="boundary">选定后会换窗景和灯光，不会自动播放。</small>')
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button')
 if(!button)return
 const d=button.dataset
 if(d.do)actions[d.do]()
 if(d.skychoice){sky=d.skychoice;environment();panel.close()}
 if('tape' in d)selectTape(+d.tape)
 if('track' in d)showSong(+d.track)
 if('album' in d)showAlbum(+d.album)
})
$('#hint').onclick=()=>$('#hint').setAttribute('aria-pressed',room.classList.toggle('markers'))
$('#dismiss').onclick=()=>panel.close()
$('#toLibrary').onclick=()=>{$('#library').scrollIntoView();$('#libraryTitle').focus({preventScroll:true})}
for(const b of document.querySelectorAll('.back'))b.onclick=goRoom
for(const b of document.querySelectorAll('.nav button'))b.onclick=()=>{
 if(b.hasAttribute('aria-current'))return goRoom()
 const page={'写作':'01-writing.html','实验室':'21-lab.html','碎片':'33-moments.html'}[b.textContent]
 if(page)location.href=page+(suffix?'?fonts':'')
 else show(b.textContent,'栏目预览','本页用于查看听歌房，其他栏目将分别审图。')
}
$('.feature .review').href=reviewURL
document.addEventListener('click',e=>{
 const a=e.target.closest('a.review')
 if(!a)return
 const target=new URL(reviewURL,location.href)
 target.searchParams.set('sky',sky)
 target.searchParams.set('light',Number(light))
 target.searchParams.set('tape',selected)
 target.searchParams.set('shelf',category)
 a.href=target.href
})
if(Object.hasOwn(views,params.get('sky')))sky=params.get('sky')
if(params.has('light'))light=params.get('light')!=='0'
if(params.has('tape')&&/^[0-3]$/.test(params.get('tape'))){
 selected=Number(params.get('tape'))
 recommend(tapes[selected][4][0])
}
showShelf(/^[0-4]$/.test(params.get('shelf'))?Number(params.get('shelf')):0)
environment()
if(params.get('note')==='river')showSong(1)
if(params.get('note')==='lamp')showSong(0)
