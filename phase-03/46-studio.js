// Offline design review. No account, network, credentials or persistent storage.
const $=s=>document.querySelector(s)
const params=new URLSearchParams(location.search)
if(params.has('fonts'))for(const [name,weight] of [['Regular','400'],['Medium','500'],['Bold','700']]){
 document.fonts.add(new FontFace('Yuan','url(../tools/ResourceHanRoundedCN-'+name+'.ttf)',{weight}))
}
const paths={
 menu:'M3 7h18M3 17h18',x:'M5 5l14 14M5 19 19 5',
 sun:'M7 12a5 5 0 1 1 10 0 5 5 0 1 1-10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M20 4l-1.5 1.5M4 20l1.5-1.5M20 20l-1.5-1.5',
 moon:'M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
 key:'M11 12a6 6 0 1 1 2 2l-3 3H7v3H3v-4Z',
 exit:'M10 3H4v18h6M9 12h13m-5-5 5 5-5 5',
 工作台:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 草稿箱:'M3 5h18v15H3zM3 14h5l1 2h6l1-2h5M8 9h8',
 写作:'M13 4H4v16h16v-9M18 2l4 4-10 10H8v-4Z',
 实验室:'M8 3h8M10 3v6L3 19q-1 2 2 2h14q3 0 2-2L14 9V3M7 14h10',
 碎片:'M3 6h5l2-3h4l2 3h5v14H3zM8 13a4 4 0 1 1 8 0 4 4 0 1 1-8 0',
 音乐:'M9 17V5l12-2v12M9 9l12-2M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
 评论:'M3 4h18v13H9l-6 4ZM8 9h8M8 13h5',
 媒体库:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 8h1',
 访问统计:'M4 20v-7M12 20V4M20 20V9',
 个人资料:'M8 7a4 4 0 1 1 8 0 4 4 0 1 1-8 0M4 21a8 7 0 0 1 16 0',
 网站设置:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0'
}
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
for(const b of document.querySelectorAll('[data-icon]'))b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon))
function paint(night){
 document.documentElement.classList.toggle('night',night)
 $('#theme').innerHTML=icon(night?'moon':'sun')
 $('#theme').setAttribute('aria-pressed',String(night))
}
paint(matchMedia('(prefers-color-scheme:dark)').matches)
$('#theme').onclick=()=>paint(!document.documentElement.classList.contains('night'))
const modal=$('#modal'),content=$('#content'),narrow=matchMedia('(max-width:970px)')
const actions=['写文章','发碎片','更新项目','分享音乐']
const kinds=['写作','碎片','实验室','音乐']
const messages=[
 ['柚子','寄明信片时，可以把趴睡的那只水豚带上吗？','水豚邮局','12 分钟前'],
 ['阿川','加上那两行测试以后，终于看出差别了。','让 AI 读代码，先给它哪些上下文？','1 小时前']
]
const initial=[
 ['写作','听歌房的雨，是怎么下起来的？','项目记录','今天 18:24','最开始，我只想在窗户上画几滴雨。后来发现，窗外暗下来以后，沙发旁的灯也该亮了。'],
 ['写作','让 AI 读代码，先给它哪些上下文？','已发布 · 有新草稿','今天 16:20','我把同一个问题问了两遍。第二遍多给了一条报错和两行测试。'],
 ['碎片','下班路上，遇到一盏椰子形状的灯','未发布','昨天 21:03','下班路上，遇到一盏椰子形状的灯。']
]
let drafts=[],backup=false,shortcut=params.get('to')==='moment'
function btn(text,fn,primary=false){
 const b=document.createElement('button')
 b.textContent=text
 if(primary)b.className='primary'
 b.onclick=fn
 content.append(b)
 return b
}
function openPanel(title,description=''){
 content.replaceChildren()
 $('#dialogTitle').textContent=title
 if(description){
  const p=document.createElement('p')
  p.textContent=description
  content.append(p)
 }
 if(!modal.open)modal.showModal()
 else $('#close').focus()
}
$('#close').onclick=()=>modal.close()
function gate(alt=false,message=''){
 backup=alt
 $('#studio').hidden=true
 $('#gate').hidden=true
 $('#gateTitle').textContent=alt?'备用登录':'作者登录'
 $('#intro').textContent=alt?'独立于 GitHub，仅限作者本人。':'仅限黄金椰猪本人使用。'
 if(shortcut)$('#intro').textContent+='登录后继续发碎片。'
 $('#notice').textContent=message
 $('#notice').hidden=!message
 $('#enter').innerHTML=icon('key')+(alt?'演示备用登录成功':'使用 GitHub 登录')
 $('#other').textContent=alt?'返回 GitHub 登录':'使用备用方式'
 $('#gate').hidden=false
 document.title=$('#gateTitle').textContent+' · Capy Studio'
 updateMenu()
 scrollTo(0,0)
 $('#gateTitle').focus({preventScroll:true})
}
$('#other').onclick=()=>gate(!backup)
$('#enter').onclick=()=>{
 if(backup)return enter()
 openPanel('模拟 GitHub 授权','选择一种结果查看后续画面。不会打开 GitHub 或读取任何账号信息。')
 btn('作者授权成功',enter,true)
 btn('取消授权',()=>reject('已取消授权。你可以重新登录，或使用备用方式。'))
 btn('账号不匹配',()=>reject('这个账号不是本站作者。请切换 GitHub 账号，或使用备用方式。'))
}
function reject(text){modal.close();gate(false,text);$('#enter').focus()}
function updateMenu(){$('#menu').hidden=$('#studio').hidden||!narrow.matches}
narrow.onchange=updateMenu
let publishing,posted=[]
function manageArticles(){
 modal.close()
 publishing.open()
}
function syncBoard(b,visible){
 drafts=drafts.filter(row=>row.book!==b)
 if(visible){
  const v=b.versions[0]
  const row=['写作',v.title,b.live?'已发布 · 有新草稿':v.meta.kind,'刚刚',v.body,v.meta]
  row.book=b
  drafts.unshift(row)
 }
 renderDrafts()
}
function enter(){
 modal.close()
 $('#gate').hidden=true
 $('#studio').hidden=false
 document.title='工作台 · Capy Studio'
 drafts=initial.map(row=>row.slice())
 publishing=createPublishing(syncBoard,()=>$('#continue').focus())
 drafts[0].book=publishing.data[0]
 drafts[1].book=publishing.data[1]
 const queued=publishing.data[2]
 const scheduled=['写作',queued.versions[0].title,'已定时','昨天 19:16']
 scheduled.book=queued
 drafts.push(scheduled)
 renderDrafts()
 updateMenu()
 scrollTo(0,0)
 $('.title h1').focus({preventScroll:true})
 if(shortcut){shortcut=false;edit('碎片')}
}
function editMoment(row,read=false){
 modal.close()
 openMoment({
  archive:posted,read,draft:read?row:row?.moment||{words:row?.[4]||'',images:[],song:null,home:false},
  done:(action,m)=>{
   if(action==='save'||action==='published'){
    drafts=drafts.filter(d=>d!==row)
    if(action==='save'){
     const label=Array.from(m.words.trim().split('\n')[0]).slice(0,40).join('')||m.images.length+' 张照片'
     const next=['碎片',label,'未发布','刚刚',m.words]
     next.moment=m
     drafts.unshift(next)
    }
    renderDrafts()
   }
   if(action!=='published')$('#continue').focus({preventScroll:true})
  }
 })
}
function edit(kind,row){
 if(kind==='碎片')return editMoment(row)
 if(kind==='写作'){
  modal.close()
  publishing.edit(row?.book)
  return
 }
 const title=actions[kinds.indexOf(kind)]
 openPanel(row?'继续写':title,row?row[1]:'')
 const input=document.createElement('textarea')
 input.maxLength=2000
 input.placeholder={写作:'写下标题或第一段…',碎片:'此刻想说点什么？',实验室:'记下项目名称和新进展…',音乐:'写下歌名和推荐理由…'}[kind]
 input.setAttribute('aria-label',title)
 input.value=row?row[4]:''
 const tip=document.createElement('small')
 tip.textContent='离线试写，退出登录或刷新后清空，不会公开。'
 content.append(input,tip)
 const save=btn('暂存到工作台',()=>{
  const text=input.value.trim()
  if(!text)return
  drafts=drafts.filter(d=>d!==row)
  drafts.unshift([kind,row?row[1]:Array.from(text.split('\n')[0]).slice(0,40).join(''),row?row[2]:'未发布','刚刚',text])
  renderDrafts()
  modal.close()
  $('#continue').focus()
 },true)
 input.oninput=()=>{save.disabled=!input.value.trim()}
 input.oninput()
 input.focus()
}
function draftRow(row){
 const b=document.createElement('button')
 b.className='row'
 b.innerHTML=icon(row[0])+'<span><strong class="entry"></strong><small></small></span><time></time>'
 b.querySelector('strong').textContent=row[1]
 b.querySelector('small').textContent=row[0]+' · '+row[2]
 b.querySelector('time').textContent=row[3]
 b.onclick=()=>edit(row[0],row)
 return b
}
function renderDrafts(){
 const row=drafts[0]
 $('#continue').textContent=row?'继续写':'写文章'
 if(!row){
  $('#resumeLabel').textContent='草稿箱'
  $('#last').textContent='还没有草稿'
  $('#info').textContent='开始写下一个故事吧。'
  $('#continue').onclick=()=>edit('写作')
  $('#recent').replaceChildren()
  return
 }
 $('#resumeLabel').textContent='上次写到这里'
 $('#last').textContent=row[1]
 $('#info').textContent=row[2]+' · '+row[3]+' 暂存'
 $('#continue').onclick=()=>edit(row[0],row)
 $('#recent').replaceChildren(...drafts.slice(1,3).map(draftRow))
}
function commentRow([who,text,article,time],i){
 const b=document.createElement('button')
 b.className='row comment'
 b.innerHTML='<span class="avatar '+(i?'second':'')+'"></span><span><span class="by"><strong>'+who+'</strong><time>'+time+'</time></span><span class="entry">'+text+'</span></span>'
 b.onclick=()=>{openPanel(who+' 的评论',text);btn('查看原文 · '+article,()=>{window.open(i?'06-reading.html?story=context':'25-post.html','_blank','noopener')})}
 return b
}
$('#messages').append(...messages.map(commentRow))
const views=[5,3,2,1,2,5,12,17,20,16,18,25,32,24,19,18,21,22,24]
$('.graph').innerHTML=views.map((v,i)=>'<i title="'+i+' 时 · '+v+' 次浏览" style="height:'+v*3+'%"></i>').join('')
const links={
 '媒体库':[['水豚邮局','25-post.html'],['听歌房','38-listening.html']],
 '个人资料':[['查看「我」','42-me.html']],
 '网站设置':[['查看外观方案','../phase-02/50-feedback.html'],['查看首页选读','../phase-02/28-home-day.png']]
}
function go(label){
 if(label==='工作台'){modal.close();scrollTo(0,0);$('.title h1').focus();return}
 if(label==='exit'){
  openPanel('退出登录','本次试写会随演示结束而清空。')
  btn('确认退出',()=>{modal.close();drafts=[];posted=[];publishing=null;content.replaceChildren();$('#recent').replaceChildren();$('#last').textContent='';gate()},true)
  btn('留在工作台',()=>modal.close())
 }else if(label==='草稿箱'){
  openPanel('草稿箱')
  btn('文章管理与发布',manageArticles,true)
  content.append(...drafts.map(draftRow))
 }else if(label==='评论'){
  openPanel('评论')
  content.append(...messages.map(commentRow))
 }else if(label==='访问统计'){
  openPanel(label,'12 月 24 日 00:00 至 18:30，共 286 次浏览，124 位独立访客。最高的一小时是 12 时，32 次浏览。')
  content.insertAdjacentHTML('beforeend','<small>离线样例，仅用于检查统计排版。</small>')
 }else if(kinds.includes(label)){
  openPanel(label)
  btn(actions[kinds.indexOf(label)],()=>edit(label),true)
  if(label==='写作')btn('文章管理与发布',manageArticles)
  if(label==='碎片')for(const item of posted)btn('已发表 · '+(Array.from(item.words.trim()).slice(0,18).join('')||item.images.length+' 张照片'),()=>editMoment(item,true))
  content.append(...drafts.filter(d=>d[0]===label).map(draftRow))
 }else if(links[label]){
  openPanel(label,'此处先预览关联页面，管理功能另行审图。')
  for(const [text,url] of links[label])btn(text,()=>{window.open(url,'_blank','noopener')})
 }
}
function action(label,k){
 const b=document.createElement('button')
 b.innerHTML=icon(k)+label
 b.onclick=()=>k===label?go(k):edit(k)
 if(k==='工作台')b.setAttribute('aria-current','page')
 return b
}
function fillNav(el){
 for(const label of ['工作台','草稿箱','','写作','实验室','碎片','音乐','','评论','媒体库','访问统计','','个人资料','网站设置']){
  el.append(label?action(label,label):document.createElement('hr'))
 }
}
fillNav($('#side nav'))
$('#menu').onclick=()=>{
 openPanel('导航')
 const nav=document.createElement('nav')
 fillNav(nav)
 content.append(nav)
 btn('退出登录',()=>go('exit'))
}
for(const b of document.querySelectorAll('[data-action]'))b.onclick=()=>go(b.dataset.action)
actions.forEach((label,i)=>$('#quick').append(action(label,kinds[i])))
gate()
