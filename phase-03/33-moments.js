// Fictional sample posts. Reactions and comments only live in this tab.
const posts=[
 {id:'river',date:'2026-12-06',at:'17:46',text:'耳机里还剩半首歌，就绕了点路。',photos:[['23-street','傍晚的河边小路，树影里有个骑车的人',1536,1024]],song:true,likes:12,comments:[['柚子','这条路好适合慢慢走。'],['黄金椰猪','每到傍晚，树影就会一直铺到桥边。','柚子',true]]},
 {id:'bus',date:'2026-12-06',at:'12:13',text:'午休在站台坐了一会儿，旁边的大爷问我等哪趟车。',extra:'我说我不等车，只是坐一坐。他笑了，说他也是。\n\n我们就这么看着两辆车开过。第三辆靠站的时候，他忽然站起来跟我挥手，说这趟得坐了，要回去给小孙女做饭。',likes:6},
 {id:'studio',date:'2026-12-03',at:'21:05',text:'今天给水豚拍了几张工作照。正面、背面，还有它听到喜欢的歌时的样子。',photos:[['13-mascot','水豚坐在黄色随身听上',1536,1024],['14-side-back','水豚的侧面和背面',1536,1024],['15-listening','水豚听歌的三个瞬间',2020,778]],likes:18,comments:[['海盐','最后一张，耳机快被它捂热了。']]},
 {id:'tape',date:'2026-11-26',at:'20:41',photos:[['22-tape','随身听特写',1672,941]],likes:7},
 {id:'book',date:'2026-11-12',at:'10:20',text:'翻到去年读了一半的书，书签是一张已经褪色的电影票。\n电影名字看不清了，座位号还在，七排六座。',likes:3},
 {id:'sleep',date:'2026-10-08',at:'15:17',text:'今天的水豚又睡在了键盘上。',photos:[['21-sleep','抱着耳机睡着的水豚',1774,887]],likes:14},
 {id:'rain',date:'2026-09-15',at:'08:50',text:'下雨天，楼下的早餐店把棚子又往外支了一点。排队的人刚好都站进去了。',likes:5},
 {id:'turn',date:'2025-12-31',at:'23:57',text:'今年最后三分钟，把桌面上叫「新建文件夹」的文件夹都改了名字。',likes:10},
 {id:'orange',date:'2025-10-04',at:'13:32',text:'剥了一个橘子，整间屋子都闻得到。',likes:2}
]
const icons={
 heart:'M12 21S2 15 2 8.5C2 3 8 1 12 6c4-5 10-3 10 2.5C22 15 12 21 12 21Z',
 talk:'M21.5 11c0 5-4 8.5-9.5 8.5-1.3 0-2.6-.2-3.8-.6L3 21l1.4-4.6A8.1 8.1 0 0 1 2.5 11C2.5 6 7 2.5 12 2.5S21.5 6 21.5 11Z',
 music:'M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v8H5a2 2 0 0 1-2-2zm18 0h-4v8h2a2 2 0 0 0 2-2z'
}
const svg=id=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[id]+'"/></svg>'
const viewer=$('#viewer'),picker=$('#picker'),share=$('#share')
let album=[],photo=0,touchX=0
function displayPhoto(i){
 photo=Math.max(0,Math.min(i,album.length-1))
 const [file,alt]=album[photo]
 $('#viewer img').src='../phase-02/'+file+'.png'
 $('#viewer img').alt=alt
 $('#photoNumber').textContent=(photo+1)+' / '+album.length
 $('#paging').hidden=album.length===1
 $('#before').disabled=photo===0
 $('#after').disabled=photo===album.length-1
}
$('#before').onclick=()=>displayPhoto(photo-1)
$('#after').onclick=()=>displayPhoto(photo+1)
viewer.onkeydown=e=>{
 if(e.key==='ArrowRight')displayPhoto(photo+1)
 if(e.key==='ArrowLeft')displayPhoto(photo-1)
}
viewer.ontouchstart=e=>{touchX=e.touches.length===1?e.touches[0].clientX:null}
viewer.ontouchend=e=>{
 const dx=e.changedTouches[0].clientX-touchX
 if(touchX!==null&&Math.abs(dx)>45)displayPhoto(photo+(dx<0?1:-1))
}
for(const b of document.querySelectorAll('.dismiss'))b.onclick=()=>b.closest('dialog').close()
function closeActions(){
 for(const panel of document.querySelectorAll('.act:not([hidden])')){
  panel.hidden=true
  panel.previousElementSibling.setAttribute('aria-expanded','false')
 }
}
document.addEventListener('click',e=>{if(!e.target.closest('.meta'))closeActions()})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  const menu=$('.act:not([hidden])')
  if(menu){menu.previousElementSibling.focus({preventScroll:true});closeActions()}
 }
})
function buildPost(post){
 const el=document.createElement('article')
 el.id=post.id;el.tabIndex=-1
 el.setAttribute('aria-label',post.date+' '+post.at+' 的碎片')
 el.innerHTML='<div class="by"><span class="face"></span>黄金椰猪<small hidden>分享定位</small></div><div class="contents"></div>'
 const body=el.querySelector('.contents')
 if(post.text){
  const text=document.createElement('p')
  text.className='wording';text.textContent=post.text;body.append(text)
  if(post.extra){
   const b=document.createElement('button')
   b.className='more'
   function expand(open){
    b.setAttribute('aria-expanded',open)
    b.textContent=open?'收起':'展开全文'
    text.textContent=post.text+(open?'\n'+post.extra:'')
   }
   b.onclick=()=>expand(b.getAttribute('aria-expanded')!=='true')
   post.expand=expand;expand(false);body.append(b)
  }
 }
 if(post.photos){
  const group=document.createElement('div')
  group.className=post.photos.length===1?'gallery single':'gallery'
  post.photos.forEach(([file,alt,w,h],i)=>{
   const b=document.createElement('button')
   const img=new Image(w,h)
   img.src='../phase-02/'+file+'.png';img.alt=alt
   b.setAttribute('aria-label','放大查看'+alt)
   b.append(img)
   b.onclick=()=>{album=post.photos;displayPhoto(i);viewer.showModal()}
   group.append(b)
  })
  body.append(group)
 }
 if(post.song){
  const song=document.createElement('button')
  song.className='song'
  song.innerHTML=svg('music')+'日落大道 <span>· 梁博</span>'
  song.onclick=()=>show('日落大道 · 梁博','那天在听','这首歌的前奏一响，脚步就慢下来了。走到桥下的时候，刚好唱到副歌。\n\n离线预览未接入播放服务。')
  body.append(song)
 }
 const meta=document.createElement('div')
 meta.className='meta'
 meta.innerHTML='<time datetime="'+post.date+'T'+post.at+'">'+post.at+'</time><div class="counts"><button class="reaction heart" aria-label="点赞" aria-pressed="false">'+svg('heart')+'<span>'+post.likes+'</span></button><button class="reaction talk" aria-label="评论">'+svg('talk')+'<span></span></button></div><button class="dots" aria-label="更多操作" aria-expanded="false"><svg viewBox="0 0 30 20" aria-hidden="true"><circle cx="5" cy="10" r="2.2"/><circle cx="15" cy="10" r="2.2"/><circle cx="25" cy="10" r="2.2"/></svg></button><div class="act" hidden><button>赞</button><button>评论</button><button>复制链接</button></div>'
 const thread=document.createElement('div')
 thread.className='thread'
 const form=document.createElement('form')
 form.className='composer';form.hidden=true
 form.innerHTML='<div class="identity"><strong></strong><button type="button">取消</button></div><div class="editorBox"><input aria-label="昵称" placeholder="昵称" maxlength="24" autocomplete="off" required><textarea aria-label="评论内容" maxlength="500" placeholder="写下你的想法…" required></textarea></div><div class="composeEnd"><small>发布后，昵称和内容将公开</small><button type="submit">发布评论</button></div>'
 const sent=document.createElement('div');sent.className='sent';sent.setAttribute('role','status')
 body.append(meta,thread,form,sent)
 const heart=meta.querySelector('.heart'),talk=meta.querySelector('.talk'),dots=meta.querySelector('.dots'),act=meta.querySelector('.act')
 const [like,comment,copy]=act.children
 let liked=false,replyTo='',timer
 like.onclick=heart.onclick=()=>{
  closeActions();liked=!liked
  heart.setAttribute('aria-pressed',liked)
  heart.querySelector('span').textContent=post.likes+Number(liked)
  like.textContent=liked?'取消赞':'赞'
  heart.setAttribute('aria-label',liked?'取消赞':'点赞')
  heart.focus({preventScroll:true})
 }
 dots.onclick=()=>{
  const open=act.hidden
  closeActions();act.hidden=!open;dots.setAttribute('aria-expanded',open)
 }
 copy.onclick=()=>{
  closeActions();$('#demoLink').href='#'+post.id
  share.showModal()
 }
 const nick=form.querySelector('input'),message=form.querySelector('textarea')
 function compose(who=''){
  closeActions();form.hidden=false;replyTo=who
  form.querySelector('strong').textContent=who?'回复 '+who:'写评论'
  form.querySelector('[type=submit]').textContent=who?'发布回复':'发布评论'
  form.scrollIntoView({block:'nearest'})
  ;(nick.value?message:nick).focus({preventScroll:true})
 }
 comment.onclick=talk.onclick=()=>compose()
 form.querySelector('.identity button').onclick=()=>{form.hidden=true;talk.focus({preventScroll:true})}
 function count(){
  talk.querySelector('span').textContent=thread.childElementCount
 }
 function append(nickname,text,reply,owner=false){
  const b=document.createElement('button')
  b.className='comment'
  b.setAttribute('aria-label','回复 '+nickname+'，'+text)
  b.innerHTML='<span class="face'+(owner?'':' guest')+'"></span><span><strong></strong></span>'
  const strong=b.querySelector('strong')
  strong.textContent=nickname
  if(owner){
   const mark=document.createElement('span')
   mark.className='ownerTag';mark.textContent='作者';strong.append(mark)
  }else b.firstChild.style.backgroundPosition=[1,27,51,75.5,100][nickname.codePointAt(0)%5]+'% 34%'
  if(reply){
   const ref=document.createElement('em')
   ref.textContent='回复 '+reply+'：'
   b.lastChild.append(ref)
  }
  b.lastChild.append(document.createTextNode(text))
  b.onclick=()=>compose(nickname)
  thread.append(b);count()
 }
 for(const row of post.comments||[])append(...row)
 count()
 form.onsubmit=e=>{
  e.preventDefault()
  if(!nick.value.trim()||!message.value.trim()){
   const empty=!nick.value.trim()?nick:message
   empty.value='';empty.reportValidity();return
  }
  append(nick.value.trim(),message.value.trim(),replyTo)
  message.value='';form.hidden=true;sent.textContent='已在本页预览，未发送。'
  clearTimeout(timer);timer=setTimeout(()=>sent.textContent='',3000)
  thread.lastChild.focus({preventScroll:true})
  thread.lastChild.scrollIntoView({block:'nearest'})
 }
 return el
}
function startTimeline(){
const months=new Map(),days=[]
let last='',group,year=''
for(const post of posts){
 if(post.date!==last){
  last=post.date
  const [y,m,d]=last.split('-')
  const section=document.createElement('section')
  section.className='day';section.dataset.month=y+'-'+m
  section.innerHTML='<h2><time datetime="'+last+'">'+m+'.'+d+'</time><small>星期'+'日一二三四五六'[new Date(last+'T12:00:00').getDay()]+'</small></h2><div></div>'
  days.push(section);$('#days').append(section)
  group=section.lastChild
  if(!months.has(section.dataset.month))months.set(section.dataset.month,section)
 }
 group.append(buildPost(post))
}
function clearShare(){
 $('#gone').hidden=true
 for(const label of document.querySelectorAll('.by small'))label.hidden=true
 if(location.hash)history.replaceState(null,'',location.pathname+location.search)
}
let picked=null
function jump(section){
 clearShare()
 section.scrollIntoView()
 picked={day:section,y:scrollY}
 section.querySelector('article').focus({preventScroll:true})
 track()
}
for(const [key,first] of months){
 const [y,m]=key.split('-')
 for(const panel of [$('#calendar'),$('#months')]){
  if(year!==y){
   const strong=document.createElement('strong')
   strong.textContent=y;panel.append(strong)
  }
  const b=document.createElement('button')
  b.textContent=Number(m)+' 月'
  b.dataset.month=key;b.setAttribute('aria-label',y+'年'+m+'月')
  b.onclick=()=>{picker.close();jump(first)}
  panel.append(b)
 }
 year=y
}
function track(){
 const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-1
 if(picked&&Math.abs(picked.y-scrollY)>1)picked=null
 const day=picked?picked.day:bottom?days.at(-1):days.findLast(d=>d.getBoundingClientRect().top<=(narrow.matches?80:42))||days[0]
 const key=day.dataset.month
 const [y,m]=key.split('-')
 $('#chooseMonth span').textContent=y+' 年 '+Number(m)+' 月'
 for(const b of document.querySelectorAll('button[data-month]')){
  if(b.dataset.month===key)b.setAttribute('aria-current','date')
  else b.removeAttribute('aria-current')
 }
}
$('#chooseMonth').onclick=()=>{picker.showModal();$('#months [aria-current]').focus()}
window.addEventListener('scroll',track,{passive:true})
window.addEventListener('resize',track)
function recent(){
 picked=null;clearShare();scrollTo(0,0);$('h1').focus({preventScroll:true})
}
for(const b of document.querySelectorAll('.recent'))b.onclick=recent
$('.nav [aria-current]').onclick=recent
function locate(){
 picked=null
 const key=location.hash.slice(1)
 for(const label of document.querySelectorAll('.by small'))label.hidden=true
 const post=posts.find(p=>p.id===key)
 $('#gone').hidden=!key||!!post
 if(post){
  post.expand?.(true)
  const el=document.getElementById(post.id)
  el.querySelector('.by small').textContent=post.date.replaceAll('-','.')+' · 分享定位'
  el.querySelector('.by small').hidden=false
  const section=el.closest('.day')
  ;(el.previousElementSibling?el:section).scrollIntoView()
  picked={day:section,y:scrollY}
  el.focus({preventScroll:true})
 }else if(key)$('#gone').scrollIntoView()
 track()
}
$('#demoLink').onclick=e=>{
 e.preventDefault();share.close()
 if(location.hash!==e.currentTarget.hash)history.pushState(null,'',e.currentTarget.hash)
 locate()
}
window.addEventListener('hashchange',locate)
document.fonts.ready.then(locate)
track()

}
const state=params.get('state')
if(!['empty','error','offline'].includes(state))startTimeline()
else showTimelineState(state)
function showTimelineState(kind){
 const panel=$('#timelineState'),retry=$('#retry'),empty=kind==='empty'
 const parts=[$('#mobileBar'),$('.layout'),$('footer')]
 for(const node of parts)node.hidden=true
 $('#readMore').hidden=!empty
 $('#readMore').href='01-writing.html'+(params.has('fonts')?'?fonts':'')
 retry.hidden=empty
 $('#stateTitle').textContent=empty?'还没有公开的碎片':'碎片没加载出来'
 $('#stateNote').textContent=empty?'等攒下几张照片、几句日常，就放在这里。':'网络可能断开了，稍后再试一次吧。'
 $('#blankPhoto').toggleAttribute('hidden',!empty)
 $('#connection').toggleAttribute('hidden',empty)
 $('#badge').textContent=empty?'…':'!'
 panel.hidden=false
 $('.nav [aria-current]').onclick=()=>{$('h1').focus();scrollTo(0,0)}
 let attempts=0
 retry.onclick=()=>{
  if(retry.disabled)return
  retry.disabled=true
  retry.textContent='加载中…'
  $('#stateNote').textContent='正在重新加载碎片。'
  setTimeout(()=>{
   if(kind==='offline'&&attempts++===0){
    $('#stateNote').textContent='还是没连上。检查网络后，可以再试一次。'
    retry.disabled=false
    retry.textContent='再试一次'
    retry.focus({preventScroll:true})
    return
   }
   panel.hidden=true
   for(const node of parts)node.hidden=false
   const url=new URL(location.href)
   url.searchParams.delete('state')
   history.replaceState(null,'',url.href)
   $('h1').focus({preventScroll:true})
   startTimeline()
  },650)
 }
}
