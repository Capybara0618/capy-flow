// Local prototype. No data leaves the page, and the visitor mockups stay unchanged.
const studioMessages=[
 ['柚子','寄明信片时，可以把趴睡的那只水豚带上吗？','水豚邮局','12 分钟前','25-post.html'],
 ['阿川','加上那两行测试以后，终于看出差别了。','让 AI 读代码，先给它哪些上下文？','1 小时前','06-reading.html?story=context'],
 ['海盐','这条路好适合慢慢走。','河边的碎片','昨天 18:02','33-moments.html#river'],
 ['小满','可以写写听歌房里的灯是怎么切换的吗？','听歌房的雨，是怎么下起来的？','昨天 15:24',''],
 ['山雀','这段随记让我想起了以前住过的楼。','有些说唱，为什么听起来像在耳边聊天？','12 月 21 日','06-reading.html?story=review']
]
function createLibrary(exit,onComments){
 const original=structuredClone(tracks)
 const comments=studioMessages.map(([name,words,source,time,link],i)=>({name,words,source,time,link,state:i===3?1:i===4?2:0,replies:[],draft:''}))
 const labels=['作品','音乐','评论','媒体库']
 const titles=['实验室作品','音乐收藏','评论管理','媒体库']
 const stages=['设计中','开发中','已上线','已归档']
 const sky=['晴夜','雨夜','黄昏','午后']
 const media=[
  ['趴睡的水豚','../phase-02/21-sleep.png','戴着耳机趴睡的黄金椰猪',['碎片 · 午睡']],
  ['黄色随身听','../phase-02/22-tape.png','黄色随身听与磁带的特写',['碎片 · 随身听']],
  ['听歌房 · 雨夜','37-rain.png','雨夜的窗边，水豚坐在沙发上',['听歌房 · 雨夜','写作 · 听歌房的雨']],
  ['河边的黄昏','../phase-02/23-street.png','夕阳下的河边小路',['碎片 · 河边']],
  ['听歌房 · 午后','37-sun.png','阳光从窗边照进听歌房',['听歌房 · 午后']],
  ['听歌房 · 黄昏','37-dusk.png','城市日落与沙发旁的暖灯',['听歌房 · 黄昏']],
  ['隔壁亮着灯','12-sleeve.svg','隔壁亮着灯的单曲封面',[]],
  ['潮水来信','38-coast.svg','海岸与落日的专辑封面',[]],
  ['楼道里的风','38-stairs.svg','金色阶梯的专辑封面',[]],
  ['戴耳机的水豚','../phase-02/13-mascot.png','戴耳机的水豚与黄色随身听',['首页 · 欢迎语']],
  ['月光与沙发','37-moon.png','关灯后月光照在沙发上',['听歌房 · 晴夜']],
  ['水豚侧面与背面','../phase-02/14-side-back.png','水豚造型对照图',[]]
 ].map(([name,src,alt,used],id)=>({name,src,alt,used,id}))
 const image=id=>media.find(x=>x.id===id)
 const rows=[
  [{name:'水豚邮局',note:'用五种水豚造型，做一张明信片。',state:'设计中',cover:0,star:true,demo:'',code:'',progress:'已经可以选水豚、写祝福、预览卡片。',visible:true},
   {name:'Capy Flow',note:'看看标题里的黄点怎么跑进播放器。',state:'设计中',cover:1,star:false,demo:'',code:'https://github.com/Capybara0618/capy-flow',progress:'首页、听歌房和五个栏目的设计已确认。',visible:true}],
  tracks.map(([name,artist,art,note],i)=>({name,artist,track:i,cover:media.find(m=>m.src===art).id,note,star:i===0,url:'',visible:true})),
  tapes.map(([name,s,light,color,ids])=>({name,state:({night:'晴夜',rain:'雨夜',dusk:'黄昏',sun:'午后'})[s],light,ids:ids.slice(),cover:({night:10,rain:2,dusk:5,sun:4})[s],visible:true,url:''})),
  albums.map(([name,artist,year,art,ids],i)=>({name,artist,year,cover:media.find(m=>m.src===art).id,ids:ids.slice(),star:!i,visible:true,note:i?'想起退潮后踩过的那片沙滩。':'喜欢这张专辑里没剪掉的声音。'}))
 ]
 const edits=new Map()
 const replies=['公开','待审核','已隐藏']
 const h=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const img=m=>'<img src="'+h(m.src)+'" alt="'+h(m.alt)+'">'
 const btn=(id,label,cls='',extra='')=>'<button data-lib="'+id+'" class="'+cls+'" '+extra+'>'+label+'</button>'
 const field=(key,label,val,hint='')=>'<label>'+label+'<input name="'+key+'" value="'+h(val)+'" placeholder="'+h(hint)+'"></label>'
 const area=(key,label,val)=>'<label>'+label+'<textarea rows="2" name="'+key+'">'+h(val)+'</textarea></label>'
 const check=(label,key,on)=>'<label class="dCheck"><input type="checkbox" name="'+key+'" '+(on?'checked':'')+'>'+label+'</label>'
 const select=(key,label,items,val)=>'<label>'+label+'<select name="'+key+'">'+items.map(t=>'<option '+(val===t?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'
 let root,modal,body,tab=0,type=0,index=0,working,filter=0,query='',replying=-1,deep=false,backFocus,disposed=false
 const $=s=>root.querySelector(s)
 const get=()=>rows[type][index]
 const draftOf=r=>edits.get(r)||r
 const canUse=id=>rows[1][id]?.visible
 function close(){
  if(!exit)return
  modal.close()
  root.remove()
  root=null
  document.body.classList.remove('managing')
  for(const el of document.querySelectorAll('body>header,#studio'))el.inert=false
  backFocus?.focus({preventScroll:true})
  exit()
 }
 function open(page=0,quick=false){
  if(!root){
   root=document.createElement('div')
   root.id='libraryDesk'
   root.innerHTML='<header>'+(exit?btn('back','←','','aria-label="返回工作台"'):'')+'<div class="wordmark"><span class="face"></span>Capy Studio</div><div class="dTabs"></div><small>离线演示</small>'+btn('theme','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z"/></svg>','','aria-label="切换深浅色"')+'</header><main><div class="dHeading"></div><div class="dHint" role="status" hidden></div><div id="dView"></div></main><dialog aria-labelledby="dTitle"><div class="head"><h2 id="dTitle"></h2>'+btn('close','✕','','aria-label="关闭"')+'</div><div id="dDialog"></div></dialog>'
   backFocus=document.activeElement
   if(exit)for(const el of document.querySelectorAll('body>header,#studio'))el.inert=true
   document.body.append(root)
   document.body.classList.add('managing')
   modal=$('dialog');body=$('#dDialog')
   root.onclick=click
   root.oninput=input
   root.onkeydown=e=>{if(e.key==='Escape'&&!modal.open&&exit)close()}
  }
  tab=page;type=tab===1?1:0;index=0;filter=0;query='';replying=-1;deep=quick
  root.tabIndex=-1;root.style.outline='none';root.focus({preventScroll:true})
  if(quick&&tab===1)return add()
  draw()
 }
 function panel(title,content){
  $('#dTitle').textContent=title;body.innerHTML=content
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
 }
 function notice(msg){
  $('.dHint').hidden=!msg
  $('.dHint').textContent=msg
 }
 function draw(msg=''){
  modal.close()
  root.classList.toggle('deep',tab<2&&deep)
  root.scrollTop=0
  $('.dTabs').innerHTML=labels.map((t,i)=>btn('tab-'+i,t,'','aria-pressed="'+(tab===i)+'"')).join('')
  $('.dHeading').innerHTML='<h1>'+titles[tab]+'</h1>'+(tab<2?btn('add','＋ '+['新建作品','添加单曲','新建歌单','添加专辑'][type],'primary'):tab===3?btn('upload','＋ 添加图片','primary'):'')
  notice(msg)
  if(tab===2)return inbox()
  if(tab===3)return gallery()
  working=structuredClone(draftOf(get()))
  const sub=tab===1?'<div class="dFilters dMusicTabs">'+['单曲','磁带歌单','专辑'].map((t,i)=>btn('type-'+(i+1),t,'','aria-pressed="'+(type===i+1)+'"')).join('')+'</div>':''
  const list=rows[type].map((r,i)=>{
   const v=draftOf(r)
   const info=type===0?v.state:type===1?v.artist:type===2?v.state+' · '+v.ids.length+' 首':v.artist+' · '+v.year
   const flag=!r.visible?' · 草稿':edits.has(r)?' · 有修改':r.star?(type===1?' · 最近在听':' · 精选'):''
   return btn('row-'+i,img(image(v.cover))+'<span><strong>'+h(v.name||'未命名')+'</strong><small>'+h(info)+flag+'</small></span>','dRow','aria-current="'+(i===index)+'"')
  }).join('')
  $('#dView').innerHTML=sub+'<div class="dSplit"><div class="dIndex">'+list+'<small class="dFoot">改动先留在草稿里，确认后更新预览。<br>仅在本页演示，刷新后清空。</small></div><div class="dDetail">'+btn('list','← 返回列表','dBackList')+'<div id="dSummary"></div><div class="dForm"></div></div></div>'
  form()
 }
 function summary(v,preview=false){
  const meta=[v.state,v.artist,v.state+(v.light?' · 开灯':' · 关灯'),v.artist+' · '+v.year][type]
  const text=type===2?v.ids.map(n=>rows[1][n].name).join('、'):v.note
  return '<div class="dLine dSummary '+(type?'dSong':'')+'">'+img(image(v.cover))+'<div><small>'+h(meta)+(v.star?(type===1?' · 最近在听':' · 精选'):'')+'</small><h2>'+h(v.name||'未命名')+'</h2><p>'+h(text)+'</p>'+(preview||type===2?'':btn('pick','更换封面','dLink'))+'</div></div>'
 }
 function form(){
  const v=working
  $('#dSummary').innerHTML=summary(v)
  let html='<div class="dTwo">'+field('name',['作品名称','歌名','歌单名称','专辑名称'][type],v.name)+
    (type===0?select('state','作品状态',stages,v.state):type===2?select('state','窗景',sky,v.state):field('artist','歌手',v.artist))+'</div>'
  if(type===0){
   html+=area('note','一句话介绍',v.note)+field('progress','最新进展',v.progress)
   html+='<div class="dTwo">'+field('demo','体验地址',v.demo,'暂不开放时留空')+field('code','源码地址',v.code,'公开仓库链接')+'</div>'
   html+=check('设为实验室精选作品','star',v.star)
  }else if(type===1){
   html+=area('note','听歌随记',v.note)+field('url','网易云单曲分享链接',v.url,'粘贴分享地址，可暂时留空')+
    '<small class="dHelp">只记录链接。留空时保留随记，不显示收听入口。</small>'+check('设为「最近在听」推荐','star',v.star)
  }else{
   html+=type===2?check('选这盘磁带时打开落地灯','light',v.light)+field('url','网易云歌单分享链接',v.url,'可暂时留空'):field('year','发行年份',v.year)+area('note','收藏理由',v.note)+check('设为精选专辑','star',v.star)
   html+='<div class="dPair"><h3>曲目顺序</h3>'+btn('choose','选择歌曲','dLink')+'</div><div class="dColumn">'+v.ids.map((n,i)=>'<div class="dPair dClip"><span>'+String(i+1).padStart(2,'0')+'　'+h(rows[1][n].name)+'</span><div class="dGroup">'+btn('up-'+i,'↑','','aria-label="上移第 '+(i+1)+' 首" '+(!i?'disabled':''))+btn('down-'+i,'↓','','aria-label="下移第 '+(i+1)+' 首" '+(i===v.ids.length-1?'disabled':''))+'</div></div>').join('')+'</div>'
  }
  $('.dForm').innerHTML=html+'<div class="dError" hidden role="alert"></div><div class="dPair dSave"><small id="dState">'+(edits.has(get())?'已暂存 · 本页':get().visible?'已公开 · 示例':'草稿 · 仅自己可见')+'</small><div class="dGroup">'+btn('reset','放弃修改')+btn('review',get().visible?'预览更新':'预览发布','primary')+'</div></div>'
 }
 function mark(){
  edits.set(get(),structuredClone(working))
  $('#dState').textContent='已暂存 · 本页'
  $('#dSummary').innerHTML=summary(working)
  $('.dError').hidden=true
  const row=$('.dRow[aria-current=true]')
  row.querySelector('strong').textContent=working.name||'未命名'
  row.querySelector('small').textContent=get().visible?'有修改 · 未更新':'草稿 · 仅自己可见'
  notice('')
 }
 function add(){
  const blank=rows[type].findIndex(r=>!r.visible&&!edits.has(r))
  if(blank>=0){index=blank;deep=true;draw();$('[name=name]').focus();return}
  const empty={name:'',artist:'',note:'',year:'',url:'',code:'',demo:'',progress:'',state:type===2?'晴夜':'设计中',light:false,ids:[],cover:[0,6,10,8][type],visible:false}
  rows[type].push(empty)
  index=rows[type].length-1;deep=true;draw()
  $('[name=name]').focus()
 }
 function review(){
  const v=working
  let error=''
  if(!v.name.trim())error='请填写名称。'
  else if([1,3].includes(type)&&!v.artist.trim())error='请填写歌手。'
  else if(type>=2&&!v.ids.length)error='请至少选一首歌。'
  else if(type===3&&!/^\d{4}$/.test(v.year))error='发行年份请填四位数字。'
  else if(type===0&&v.state==='已上线'&&!v.demo.trim())error='请补充已上线作品的体验地址。'
  for(const value of [v.demo,v.code,v.url].filter(Boolean)){
   try{if(!['https:','http:'].includes(new URL(value).protocol))throw Error()}
   catch{error='链接格式不完整，请填入 http 或 https 地址。'}
  }
  if(error){$('.dError').hidden=false;$('.dError').textContent=error;$('.dError').scrollIntoView({block:'nearest'});return}
  let info=''
  if(type===0){
   info='<p>'+h(v.progress)+'</p><small class="dHelp">'+(v.state==='已归档'?'归档后隐藏体验入口，保留作品记录。':v.demo?'体验入口 · '+h(v.demo):'没有体验地址，仅展示作品进展。')+(v.code?'<br>查看源码 · '+h(v.code):'')+'</small>'
  }else if(type!==3)info='<p>'+(v.url?'去网易云听 · '+h(v.url):'暂时无法收听，保留文字记录。')+'</p>'
  if(type===3)info='<p>'+v.ids.map(n=>h(rows[1][n].name)).join('、')+'</p>'
  const prior=rows[type].find(r=>r!==get()&&r.star)
  if(v.star&&prior)info+='<p>将替换「'+h(prior.name)+'」的推荐位置。</p>'
  panel('访客预览',summary(v,true)+info+'<small class="dHelp">只更新本次演示，不会修改线上内容。</small>'+btn('commit',get().visible?'确认更新':'确认发布','primary dWide')+btn('close','返回修改','dWide'))
 }
 function commit(){
  if(working.star)for(const row of rows[type]){
   if(!row.star)continue
   row.star=false
   if(edits.has(row))edits.get(row).star=false
  }
  const row=get()
  Object.assign(row,working,{visible:true})
  edits.delete(row)
  if(type===1){
   const entry=[row.name,row.artist,image(row.cover).src,row.note]
   if(row.track==null)row.track=tracks.length
   tracks[row.track]=entry
  }
  draw('已更新「'+row.name+'」的演示内容。')
 }

 function inbox(){
  const chips=['全部',...replies].map((name,i)=>btn('filter-'+i,name+' '+comments.filter(c=>!i||c.state===i-1).length,'','aria-pressed="'+(filter===i)+'"')).join('')
  const threads=comments.map((c,i)=>{
   if(filter&&c.state!==filter-1)return ''
   const link=c.link?'<a class="dCommentLink" href="'+c.link+'" target="_blank" rel="noopener">'+h(c.source)+'</a>':h(c.source)
   const repliesHTML=c.replies.map(t=>'<div class="dReply"><small>黄金椰猪　·　作者</small><p>'+h(t)+'</p></div>').join('')
   const actions=c.state===0?btn('reply-'+i,replying===i?'收起回复':'回复','dLink')+btn('hide-'+i,'隐藏','aux'):c.state===1?btn('approve-'+i,'通过并公开','dLink')+btn('hide-'+i,'隐藏'):btn('approve-'+i,'恢复公开','dLink')
   const replyBox=replying===i&&c.state===0?'<div class="dReplyBox"><textarea id="dResponse" maxlength="500" placeholder="回复 '+h(c.name)+'…" aria-label="作者回复">'+h(c.draft)+'</textarea><div class="dPair"><small>以作者身份公开回复</small>'+btn('send-'+i,'模拟回复','primary',c.draft.trim()?'':'disabled')+'</div></div>':''
   return '<div class="dThread" data-thread="'+i+'"><span class="avatar '+(i%2?'second':'')+'"></span><div><div class="dPair"><strong>'+h(c.name)+'</strong><span class="dLiveBadge">'+replies[c.state]+' · '+c.time+'</span></div><p class="dText">'+h(c.words)+'</p><small>来自　'+link+'</small>'+repliesHTML+'<div class="dGroup">'+actions+'</div>'+replyBox+'</div></div>'
  }).join('')
  $('#dView').innerHTML='<div class="dFilters">'+chips+'</div><div class="dComments"><div>'+(threads||'<div class="dQuiet">这里暂时没有留言。</div>')+'</div><div class="dNotes"><h3>留言与回复</h3><p>普通留言直接公开。待审核的留言通过后才会显示。</p><p>隐藏留言时，一起收起它下面的回复。恢复后整段对话重新显示。</p><p>这里只演示操作，不会发送消息。</p></div></div>'
 }
 function moderate(i,state){
  const c=comments[i]
  panel(state?'隐藏这段对话？':'公开这段对话？','<small>'+h(c.name)+' · '+h(c.source)+'</small><p>'+h(c.words)+'</p><small class="dHelp">'+(state?'留言和下面的回复会一起隐藏，之后可以恢复。':'留言和已有回复会一起公开。')+'</small>'+btn('moderate-'+i+'-'+state,state?'确认隐藏':'确认公开','primary dWide')+btn('close','取消','dWide'))
 }
 function use(m){
  const list=m.used.slice()
  rows.forEach((group,i)=>{
   const label=['作品','单曲','磁带','专辑'][i]+' · '
   for(const r of group){
    const draft=edits.get(r)
    if(r.cover===m.id&&(r.visible||!draft))list.push(label+(r.name||'未命名')+(r.visible?'':' · 草稿'))
    if(draft?.cover===m.id)list.push(label+(draft.name||'未命名')+' · 草稿')
   }
  })
  return list
 }
 function tile(m,selecting=false){
  const refs=use(m)
  return btn((selecting?'cover-':'asset-')+m.id,img(m)+'<strong>'+h(m.name)+'</strong>'+(selecting?'':'<small>'+(refs.length?refs.length+' 处引用':'未引用')+'</small>'),'dTile')
 }
 function matches(){
  const result=media.filter(m=>{
   const refs=use(m)
   return (!filter||(filter===1?refs.length:!refs.length))&&[m.name,m.alt,...refs].join(' ').toLowerCase().includes(query.toLowerCase())
  })
  $('#dGrid').innerHTML=result.map(m=>tile(m)).join('')||'<p class="dQuiet">没有符合条件的图片。</p>'
 }
 function gallery(){
  $('#dView').innerHTML='<div class="dPair dMediaTools"><div class="dSwt">'+['全部','使用中','未引用'].map((t,i)=>btn('filter-'+i,t,'','aria-pressed="'+(i===filter)+'"')).join('')+'</div><div class="dSearch"><input id="dSearch" type="search" value="'+h(query)+'" aria-label="搜索图片" placeholder="搜索图片名称、描述或引用位置"></div></div><div id="dGrid" class="dShelf"></div><input type="file" id="dUpload" accept="image/png,image/jpeg,image/webp" multiple hidden><small class="dFoot">图片只保留在当前页面。引用位置来自演示记录，刷新后清空本次添加。</small>'
  if(removed.length)$('.dSwt').insertAdjacentHTML('beforeend',btn('trash','回收区 · '+removed.length,'dLink'))
  matches()
  $('#dUpload').onchange=async e=>{
   const files=Array.from(e.target.files)
   e.target.value=''
   if(!files.length)return
   let valid=0
   for(const file of files){
    if(!/^image\/(png|jpeg|webp)$/.test(file.type))continue
    const src=URL.createObjectURL(file)
    const preview=new Image()
    preview.src=src
    try{await preview.decode()}catch{URL.revokeObjectURL(src);continue}
    if(disposed){URL.revokeObjectURL(src);return}
    const id=Math.max(...media.map(m=>m.id),...removed.map(m=>m.id))+1
    media.unshift({id,name:file.name,alt:'',src,used:[],local:true})
    valid++
   }
   if(root&&tab===3){
    query='';filter=0
    draw('本页已添加 '+valid+' 张图片。'+(valid===files.length?'':'部分文件无法读取，请选 PNG、JPEG 或 WebP。'))
   }
  }
 }
 function asset(id){
  const m=image(id),used=use(m)
  panel('图片详情','<img class="dFull" src="'+h(m.src)+'" alt="'+h(m.alt)+'">'+field('alt','图片描述',m.alt,'描述图片中的内容')+
   '<p><strong>'+h(m.name)+'</strong></p><small class="dHelp" id="dRefs">'+(used.length?'使用位置 · '+used.length+' 处'+used.map(t=>'<span>'+h(t)+'</span>').join(''):'当前没有引用')+'</small>'+
   btn('alt-'+id,'保存描述','primary dWide')+(used.length?'<small class="dHelp">移除前，请先替换引用这张图片的内容。</small>':btn('remove-'+id,'移入回收区','dDanger dWide')))
 }
 function input(e){
  const el=e.target
  if(el.id==='dSearch'){query=el.value;matches();return}
  if(el.id==='dResponse'){
   comments[replying].draft=el.value
   $('.dReplyBox button').disabled=!el.value.trim();return
  }
  if(!el.closest('.dForm')||!el.name)return
  working[el.name]=el.type==='checkbox'?el.checked:el.value
  if(type===2)working.cover=({晴夜:10,雨夜:2,黄昏:5,午后:4})[working.state]
  mark()
 }
 const removed=[]
 function click(e){
  const button=e.target.closest('[data-lib]')
  if(!button)return
  const [key,num,flag]=button.dataset.lib.split('-'),i=Number(num)
  switch(key){
   case 'back':close();break
   case 'theme':document.documentElement.classList.toggle('night');break
   case 'tab':open(i);break
   case 'type':type=i;index=0;deep=false;draw();break
   case 'row':index=i;deep=true;draw();break
   case 'list':deep=false;draw();break
   case 'close':modal.close();break
   case 'add':add();break
   case 'reset':{
    const r=get()
    edits.delete(r)
    if(!r.visible){
     if(type===1)for(const item of [...rows[2],...rows[3],...edits.values()]){
      if(item.ids)item.ids=item.ids.map(n=>n>index?n-1:n)
     }
     rows[type].splice(index,1);index=0;deep=false
    }
    draw('已放弃未确认的修改。')
    break
   }
   case 'review':review();break
   case 'commit':commit();break
   case 'pick':panel('从媒体库选封面','<div class="dShelf dPicks">'+media.map(m=>tile(m,true)).join('')+'</div>');break
   case 'cover':working.cover=i;mark();modal.close();break
   case 'choose':panel('选择歌曲',rows[1].map((r,n)=>canUse(n)?check(h(r.name)+' · '+h(r.artist),'track'+n,working.ids.includes(n)):'').join('')+btn('apply','完成','primary dWide'));break
   case 'apply':{
    const picked=Array.from(body.querySelectorAll('input:checked')).map(el=>Number(el.name.slice(5)))
    working.ids=[...new Set([...working.ids.filter(n=>picked.includes(n)),...picked])]
    modal.close();form();mark();break
   }
   case 'up':case 'down':{
    const to=i+(key==='up'?-1:1)
    working.ids.splice(to,0,working.ids.splice(i,1)[0])
    form();mark();break
   }
   case 'filter':filter=i;draw();break
   case 'reply':replying=replying===i?-1:i;inbox();$('#dResponse')?.focus();break
   case 'send':{
    const c=comments[i]
    if(!c.draft.trim())return
    c.replies.push(c.draft.trim());c.draft='';replying=-1
    draw('回复已添加到本页演示。');break
   }
   case 'hide':moderate(i,2);break
   case 'approve':moderate(i,0);break
   case 'moderate':
    comments[i].state=Number(flag);replying=-1;onComments?.(comments)
    draw(flag==='2'?'对话已隐藏，可在「已隐藏」中恢复。':'对话已公开。');break
   case 'upload':$('#dUpload').click();break
   case 'asset':asset(i);break
   case 'alt':image(i).alt=$('[name=alt]').value;draw('图片描述已保存在本页。');break
   case 'remove':
    if(!use(image(i)).length){
     removed.push(media.splice(media.indexOf(image(i)),1)[0])
     draw('图片已移入回收区。')
    }
    break
   case 'trash':panel('回收区',removed.map(m=>btn('revive-'+m.id,'恢复「'+h(m.name)+'」','dWide')).join(''));break
   case 'revive':media.unshift(removed.splice(removed.findIndex(m=>m.id===i),1)[0]);filter=0;query='';draw('已恢复图片。');break
  }
 }
 function dispose(){
  disposed=true
  for(const img of [...media,...removed])if(img.local)URL.revokeObjectURL(img.src)
  tracks.splice(0,tracks.length,...original)
 }
 function featured(){
  const work=rows[0].find(r=>r.star&&r.visible)
  const song=rows[1].find(r=>r.star&&r.visible)
  return {
   project:work?{name:work.name,state:work.state,cover:image(work.cover).src}:null,
   song:song?tracks[song.track]:null
  }
 }
 return {open,dispose,featured}
}
