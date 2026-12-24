// Author-only mockup. Fixed illustrative counts, no telemetry or persistent storage.
const hourlyViews=[5,3,2,1,2,5,12,17,20,16,18,25,32,24,19,18,21,22,24]
function createSettings({back,books,library,posted=[]}={}){
 const pages=['访问统计','个人资料','网站设置']
 const dates=['今天','近 7 天','近 30 天']
 const days=[125,103,158,142,184,215,164,118,144,193,172,211,251,220,164,182,229,184,236,253,299,230,196,178,242,305,238,363,217,286]
 const reports=[
  {bars:hourlyViews,from:'12 月 24 日',people:124,room:46,out:13,rank:[68,51,34,26],via:[46,31,17,6],device:[58,37,5]},
  {bars:days.slice(-7),from:'12 月 18 日至 24 日',people:732,room:275,out:71,rank:[412,323,202,129],via:[42,32,19,7],device:[63,33,4]},
  {bars:days,from:'11 月 25 日至 12 月 24 日',people:2264,room:918,out:238,rank:[1246,941,710,532],via:[37,35,22,6],device:[61,34,5]}
 ]
 const popular=[['作品','水豚邮局'],['文章','让 AI 读代码，先给它哪些上下文？'],['文章','一首歌还没放完，我决定再走一站'],['作品','Capy Flow']]
 const about={
  nick:'黄金椰猪',now:'最近在实习，空下来就琢磨 Capy Flow。听歌房里那扇窗，我想让它一碰就下雨。',github:'Capybara0618',
  q0:'你和首页那只水豚，谁是黄金椰猪？',a0:'我。它负责听歌，我负责写代码。',
  q1:'耳机里常放谁？',a1:'河南说唱之神和 Asen。比起快嘴，我更喜欢能慢慢听进去的说唱。',
  q2:'为什么做这个网站？',a2:'想找个地方，既能写写做项目时遇到的问题，也能认真聊聊一首歌。聊歌的专栏叫「乐评豚」。'
 }
 const articles=[
  ['12-21','让 AI 读代码，先给它哪些上下文？'],
  ['11-26','一首歌还没放完，我决定再走一站'],
  ['10-08','挑了六只水豚，最后选了最困的那只'],
  ['08-17','有些说唱，为什么听起来像在耳边聊天？'],
  ['05-09','一个偶尔才会失败的测试，我是怎么找到原因的']
 ].slice(books?1:0).map(([day,title])=>({live:{title,time:'2026-'+day},pinned:day==='10-08'}))
 const available=()=>[...(books||[]),...articles].filter(b=>b.live&&!b.bin).sort((a,b)=>(b.publishedAt||b.live.time).localeCompare(a.publishedAt||a.live.time))
 const details=()=>library?library.featured():{song:publicPick,project:{name:'水豚邮局',cover:'../phase-02/21-sleep.png',state:'设计中'}}
 let root,dialog,tab,range=1,point,section=0,opener,front,dirty=false
 let profile={...about}
 const $=s=>root.querySelector(s)
 const h=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const btn=(key,title,cls='',attrs='')=>'<button class="'+cls+'" data-pref="'+key+'" '+attrs+'>'+title+'</button>'
 const tabs=(key,items,chosen)=>items.map((item,i)=>btn(key+'-'+i,item,'','aria-pressed="'+(i===chosen)+'"')).join('')
 const total=arr=>arr.reduce((a,b)=>a+b,0)
 const number=n=>n.toLocaleString('en-US')
 function open(page=0,today=false){
  if(!root){
   opener=document.activeElement
   if(back)for(const el of document.querySelectorAll('body>header,#studio'))el.inert=true
   root=document.createElement('div')
   root.id='preferences'
   root.innerHTML='<header>'+(back?btn('back','←','','aria-label="返回工作台"'):'')+'<div class="wordmark"><span class="face"></span>Capy Studio</div><div class="sNav"></div><small>离线演示</small>'+btn('theme','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z"/></svg>','','aria-label="切换深浅色"')+'</header><main></main><dialog aria-labelledby="sHeading"><div class="head"><h2 id="sHeading"></h2>'+btn('close','✕','','aria-label="关闭"')+'</div><div id="sDialog"></div></dialog>'
   document.body.classList.add('configuring')
   document.body.append(root)
   dialog=$('dialog')
   root.onclick=click
   root.oninput=input
   root.onkeydown=e=>{
    if(e.key==='Escape'&&!dialog.open&&back)close()
    if(e.target.matches('[data-pref^=point-]')&&['ArrowRight','ArrowLeft'].includes(e.key)){
     e.preventDefault()
     const next=e.key==='ArrowRight'?e.target.nextElementSibling:e.target.previousElementSibling
     if(next){next.focus();next.click()}
    }
   }
  }
  tab=page
  if(!tab){range=today?0:1;point=null}
  render()
 }
 function close(){
  if(!back)return
  root.remove()
  root=null
  document.body.classList.remove('configuring')
  for(const el of document.querySelectorAll('body>header,#studio'))el.inert=false
  opener?.focus({preventScroll:true})
  back()
 }
 function render(msg=''){
  dialog.close()
  $('.sNav').innerHTML=tabs('page',pages,tab)
  $('main').innerHTML='<div class="sTop"><h1 tabindex="-1">'+pages[tab]+'</h1>'+(tab===0?'<div class="sSwitch">'+tabs('range',dates,range)+'</div>':btn('preview','预览并确认','primary'))+'</div><div id="sNotice" role="status" '+(msg?'':'hidden')+'>'+h(msg)+'</div><div id="sBody"></div>'
  if(tab===0)report()
  else if(tab===1)editProfile()
  else editHome()
  root.scrollTop=0
  $('h1').focus({preventScroll:true})
 }
 const dateAt=i=>range?(range===1?'12 月 '+(18+i):i<6?'11 月 '+(25+i):'12 月 '+(i-5))+' 日':i+' 时'
 function report(){
  const r=reports[range],max=Math.max(...r.bars)
  if(point==null)point=r.bars.indexOf(max)
  const bars=r.bars.map((n,i)=>btn('point-'+i,'<i style="height:'+n/max*100+'%"></i>','','aria-label="'+dateAt(i)+'，'+n+' 次浏览" aria-pressed="'+(i===point)+'" tabindex="'+(i===point?0:-1)+'"')).join('')
  const axis=[['00 时','06 时','12 时','18 时'],['12/18','19','20','21','22','23','24'],['11/25','12/02','12/09','12/16','12/24']][range]
  const ticks=[[0,6,12,18],[0,1,2,3,4,5,6],[0,7,14,21,29]][range]
  const tickLabels=axis.map((t,i)=>'<span style="left:'+((ticks[i]+.5)*100/r.bars.length)+'%">'+t+'</span>').join('')
  function split(title,labels,values){
   return '<section><h2>'+title+'</h2>'+labels.map((t,i)=>'<div class="sBar"><span>'+t+'</span><div><i style="width:'+values[i]+'%"></i></div><b>'+values[i]+'%</b></div>').join('')+'</section>'
  }
  const items=popular.map(([type,title],i)=>'<div class="sRank"><small>'+type+'</small><span>'+h(title)+'</span><b>'+number(r.rank[i])+'</b></div>').join('')
  $('#sBody').innerHTML='<div class="sTime"><small>'+r.from+'　截至 18:30</small>'+btn('info','统计说明','sLink')+'</div>'+
   '<div class="sStats"><div><section class="sChart"><div class="sFigures">'+[['浏览量',total(r.bars)],['独立访客',r.people],['听歌房浏览',r.room]].map(([t,n])=>'<div><small>'+t+'</small><strong>'+number(n)+'</strong></div>').join('')+'</div>'+
   '<div class="sBetween"><h2>'+(range?'每日':'每小时')+'浏览量</h2><output id="sPoint"></output></div><div class="sPlot" role="group" aria-label="浏览量，点选柱子或用左右键查看">'+bars+'</div><div class="sAxis scale'+range+'">'+tickLabels+'</div></section>'+
   '<section><div class="sBetween"><h2>热门文章与作品</h2><small>浏览量</small></div>'+items+'</section></div>'+
   '<div>'+split('访问来源',['直接访问','GitHub','搜索引擎','其他网站'],r.via)+split('设备类型',['手机','电脑','平板'],r.device)+
   '<section class="sMusic"><div class="sBetween"><h2>音乐入口</h2><img src="12-sleeve.svg" alt=""></div><p>前往网易云 <strong>'+r.out+'</strong> 次</p><small>只统计跳转点击，无法判断是否播放。</small></section></div></div>'+
   '<small class="sFoot">仅作者可见 · 示例数据，本页不采集访客信息。</small>'
  showPoint(point)
 }
 function showPoint(i){
  point=i
  for(const [n,b] of root.querySelectorAll('.sPlot button').entries()){
   b.tabIndex=n===i?0:-1
   b.setAttribute('aria-pressed',String(i===n))
  }
  $('#sPoint').textContent=dateAt(i)+' · '+reports[range].bars[i]+' 次'
 }
 const field=(key,label,limit,area=false)=>'<label>'+label+(area?'<textarea rows="3" name="'+key+'" maxlength="'+limit+'">'+h(profile[key])+'</textarea>':'<input name="'+key+'" maxlength="'+limit+'" value="'+h(profile[key])+'">')+'</label>'
 function editor(content){
  $('#sBody').innerHTML='<div class="sEdit"><div><div class="sForm">'+content+'</div><div class="sErr" role="alert" hidden></div><div class="sBetween sTools"><small id="sStatus"></small>'+btn('reset','放弃修改','sLink')+'</div></div><aside><div class="sBetween"><h2>访客预览</h2><small>仅本页</small></div><div id="sSample"></div></aside></div>'
  refresh()
 }
 function editProfile(){
  const fields=section?[0,1,2].map(i=>'<div class="sQA">'+field('q'+i,'问题 '+(i+1),48)+field('a'+i,'回答',180,true)+'</div>').join(''):
   field('nick','公开昵称',18)+field('now','最近在做',160,true)+field('github','GitHub 用户名',39)+
   '<small>只填用户名。留空可隐藏主页入口。</small><div class="sSong"><h3>最近在听</h3>'+songCard(details().song)+'<small>跟随「音乐」中确认的推荐，未推荐时隐藏。</small></div>'
  editor('<div class="sSwitch">'+tabs('section',['近况与入口','三组问答'],section)+'</div>'+fields)
 }
 function songCard(song){
  return song?'<div class="sDisc"><img src="'+h(song[2])+'" alt=""><div><strong>'+h(song[0])+'</strong><small>'+h(song[1])+'</small></div></div>':'<small>暂无公开推荐</small>'
 }
 function profileSample(){
  const v=profile,song=details().song
  return '<div class="sHello"><h2>嗨，<br>我是'+h(v.nick)+'<em></em></h2><div class="sPet" role="img" aria-label="抱着椰子的水豚"></div></div>'+
   [0,1,2].map(i=>'<h3>'+h(v['q'+i])+'</h3><p>'+h(v['a'+i])+'</p>').join('')+
   (v.now.trim()?'<hr><h3>最近在做</h3><p>'+h(v.now)+'</p>':'')+
   (song?'<h3>最近在听</h3>'+songCard(song):'')+
   (v.github.trim()?'<p class="sGithub">我的 GitHub　<small>@'+h(v.github.trim())+'</small></p>':'')
 }
 function loadHome(){
  const list=available()
  front={list,pin:list.find(b=>b.pinned)||null,hidden:new Set(list.filter(b=>b.homeHidden)),changed:false}
 }
 function editHome(){
  if(!front||!front.changed)loadHome()
  const {list,pin,hidden}=front
  const choices=list.map((b,i)=>'<div class="sChoice"><label><input type="checkbox" data-allow="'+i+'" '+(hidden.has(b)?'':'checked')+'><span>'+h(b.live.title)+'</span></label>'+
    btn('pin-'+i,pin===b?'取消置顶':'置顶','sPin','aria-pressed="'+(pin===b)+'" '+(hidden.has(b)?'disabled':''))+'</div>').join('')
  editor('<h2>首页选读</h2><p>勾选可上首页的文章。手选一篇置顶，其余按发布时间补齐，最多展示三篇。</p><div class="sChoices">'+(choices||'暂时没有公开文章。')+'</div><small>取消勾选只影响首页，文章在写作栏目仍然公开。</small>'+
   '<div class="sSong"><h3>作品、碎片与音乐</h3><p>「正在做」跟随实验室精选。最近一条允许在首页展示的碎片有配歌时，优先展示那首歌。</p><small>分别在「作品」「碎片」「音乐」中更新。</small></div>')
 }
 function homeSample(){
  const {list,pin,hidden}=front
  const selected=[...(pin?[pin]:[]),...list.filter(b=>b!==pin&&!hidden.has(b))].slice(0,3)
  const {project,song}=details()
  const moment=posted.find(m=>m.home)
  const paired=moment?.song!=null&&tracks[moment.song]
  return '<h2>文章选读<em></em></h2>'+selected.map((b,i)=>'<div class="sPick"><small>0'+(i+1)+'</small><strong>'+h(b.live.title)+'</strong>'+(b===pin?'<small class="sTag">置顶</small>':'')+'</div>').join('')+
   (selected.length?'':'<small>没有可选文章，首页将略过选读。</small>')+
   (project?'<h3>正在做</h3><div class="sDisc"><img src="'+h(project.cover)+'" alt=""><div><strong>'+h(project.name)+'</strong><small>'+h(project.state)+'</small></div></div>':'')+
   '<h3>最近的碎片</h3><p>'+h(moment?(moment.words||moment.images.length+' 张照片'):'这只水豚闭着眼睛，怎么比我还会享受音乐。')+'</p>'+
   (paired||song?'<h3>'+(paired?'那天在听':'最近在听')+'</h3>'+songCard(paired||song):'')
 }
 function refresh(){
  $('#sSample').innerHTML=tab===1?profileSample():homeSample()
  $('#sStatus').textContent=(tab===1?dirty:front.changed)?'已暂存 · 未确认':'刷新或退出后清空演示'
  $('.sErr').hidden=true
 }
 function input(e){
  const el=e.target
  if(tab===1&&el.name&&el.closest('.sForm')){
   profile[el.name]=el.value
   dirty=true
   refresh()
  }
  if(tab===2&&el.hasAttribute('data-allow')){
   const i=Number(el.dataset.allow),b=front.list[i]
   if(el.checked)front.hidden.delete(b)
   else{
    front.hidden.add(b)
    if(front.pin===b)front.pin=null
   }
   front.changed=true
   editHome()
   $('[data-allow="'+i+'"]').focus({preventScroll:true})
  }
  if($('#sNotice'))$('#sNotice').hidden=true
 }
 function panel(title,html){
  $('#sHeading').textContent=title
  $('#sDialog').innerHTML=html
  dialog.showModal()
  dialog.scrollTop=0
 }
 function preview(){
  if(tab===1){
   const missing=Object.keys(profile).find(k=>!['github','now'].includes(k)&&!profile[k].trim())
   const bad=profile.github.trim()&&!/^[a-z0-9]+(-[a-z0-9]+)*$/i.test(profile.github.trim())
   if(missing||bad){
    const key=missing||'github'
    section=/^[qa]/.test(key)?1:0
    editProfile()
    $('.sErr').textContent=missing?'请补全公开昵称和三组问答。':'请只填写 GitHub 用户名，例如 Capybara0618。'
    $('.sErr').hidden=false
    $('[name="'+key+'"]').focus()
    $('.sErr').scrollIntoView({block:'nearest'})
    return
   }
  }
  panel(tab===1?'个人页预览':'首页预览','<div class="sConfirm">'+$('#sSample').innerHTML+'</div><small>只更新当前演示，刷新或退出后清空。</small>'+btn('save','确认更新','primary')+btn('close','返回修改'))
 }
 function commit(){
  if(tab===1){
   for(const k of Object.keys(profile))profile[k]=profile[k].trim()
   Object.assign(about,profile)
   dirty=false
  }else{
   for(const b of front.list){
    b.pinned=b===front.pin
    b.homeHidden=front.hidden.has(b)
   }
   front=null
  }
  render('已更新本页的'+(tab===1?'个人资料':'首页选读')+'预览。')
 }
 function click(e){
  const button=e.target.closest('[data-pref]')
  if(!button)return
  const [key,n]=button.dataset.pref.split('-'),i=Number(n)
  switch(key){
   case 'back':close();break
   case 'page':open(i);break
   case 'theme':document.documentElement.classList.toggle('night');break
   case 'range':range=i;point=null;render();$('[data-pref="range-'+i+'"]').focus();break
   case 'point':showPoint(i);break
   case 'info':panel('统计说明','<p>浏览量包含重复访问。独立访客按所选时段去重，跨天访问只算一位。</p><p>来源与设备按浏览量计算占比。听歌房浏览已计入全站浏览量，跳转网易云单独统计。</p><p>演示时间为 2026 年 12 月 24 日 18:30，采用北京时间。今天只统计到当前时刻。</p><small>均为示例数据，不采集真实访问记录。</small>');break
   case 'section':section=i;render();$('[data-pref="section-'+i+'"]').focus();break
   case 'pin':front.pin=front.pin===front.list[i]?null:front.list[i];front.changed=true;editHome();$('#sNotice').hidden=true;$('[data-pref="pin-'+i+'"]').focus({preventScroll:true});break
   case 'preview':preview();break
   case 'save':commit();break
   case 'reset':
    if(tab===1){profile={...about};dirty=false}
    else front=null
    render('已放弃未确认的修改。')
    break
   case 'close':dialog.close();break
  }
 }
 function published(book,pin){
  if(pin){
   for(const a of articles)a.pinned=false
   book.homeHidden=false
  }
  if(front?.changed){
   front.list=available()
   if(pin)front.pin=book
   else if(front.pin===book&&!book.pinned)front.pin=null
   if(!front.list.includes(front.pin))front.pin=null
   if(pin)front.hidden.delete(book)
  }
 }
 return {open,published}
}
