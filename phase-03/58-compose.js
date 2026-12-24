// Offline preview. Local image bytes stay in this page and are never sent to a server.
function openMoment({draft,example=false,done,archive=[],read}={}){
 const root=document.createElement('div')
 root.id='compose'
 root.innerHTML=`<header><button data-m="leave" aria-label="返回工作台" hidden></button><div class="wordmark"><span class="face"></span>Capy Studio</div><small>离线演示</small><button data-m="theme" aria-label="切换深浅色"></button></header>
<main>
 <section id="mForm">
  <div class="mHeading"><h1>发碎片</h1><div class="mCamera" role="img" aria-label="捧着相机的水豚"></div></div>
  <textarea id="mText" rows="3" placeholder="这一刻，想记下什么？" aria-label="碎片文字"></textarea>
  <div class="mFlex mTools"><button data-m="add">选照片</button><button data-m="sample">试用示例照片</button></div>
  <input id="mFiles" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden>
  <div id="mPhotos"></div>
  <div id="mOrder" class="mFlex" hidden><small>点照片调整顺序</small><button data-m="fault">模拟上传失败</button></div>
  <div id="mError" role="alert" hidden></div>
  <button id="mSong" data-m="song" class="mSetting"></button>
  <button id="mHome" data-m="home" role="switch" aria-checked="false" class="mSetting"><span>在首页展示</span><i></i></button>
  <div class="mScope"><strong>公开，所有访客可见</strong><small id="mScopeNote"></small></div>
  <div class="mFlex mActions"><button id="mSave" data-m="save">存草稿</button><button id="mNext" data-m="next" class="primary">预览并发表</button></div>
  <small class="mNote" role="status">仅在本页试写，刷新后清空。</small>
 </section>
 <section id="mPreview">
  <div class="mFlex"><h2>访客预览</h2><div id="mTabs"><button data-m="line" aria-pressed="true">碎片</button><button data-m="front" aria-pressed="false">首页</button></div></div>
  <div id="mLive"></div>
 </section>
 <section id="mResult" hidden></section>
</main>
<dialog aria-labelledby="mSubject">
 <div class="head"><h2 id="mSubject"></h2><button aria-label="关闭" data-m="close"></button></div>
 <div id="mBody"></div>
</dialog>`
 const previous=document.activeElement
 const others=[...document.body.children].filter(el=>!el.inert&&el.tagName!=='SCRIPT')
 others.forEach(el=>el.inert=true)
 document.body.append(root)
 document.body.classList.add('composing')
 const $=s=>root.querySelector(s)
 const field=$('#mText'),modal=$('dialog'),body=$('#mBody'),files=$('#mFiles')
 const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
 const paths={
  leave:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14M5 19 19 5',
  theme:'M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
  add:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 8h1',
  music:'M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v8H5a2 2 0 0 1-2-2zm18 0h-4v8h2a2 2 0 0 0 2-2z',
  home:'M2 11 12 3l10 8M5 10v11h5v-7h4v7h5V10',
  arrow:'M9 5l7 7-7 7'
 }
 for(const key of ['leave','theme','close','add','home'])$('[data-m='+key+']').insertAdjacentHTML('afterbegin',icon(key))
 const h=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const gallery=[
  ['37-sun.png','午后的窗户'],['37-dusk.png','黄昏的沙发'],['37-rain.png','雨夜的水豚'],
  ['../phase-02/23-street.png','河边小路'],['../phase-02/22-tape.png','黄色随身听'],['../phase-02/21-sleep.png','睡着的水豚']
 ]
 const pic=([src,alt])=>({src,alt,state:'ready',attempts:0})
 const seed=()=>({words:'给听歌房换了三次窗景。\n还是最喜欢刚下雨的那一张。',images:gallery.slice(0,3).map(pic),song:2,home:false})
 let item=structuredClone(draft||(example?seed():{words:'',images:[],song:null,home:false}))
 let active=0,front=false,busy=false,finished=false,stored=null,photoBack='close'
 const snapshot=()=>structuredClone(item)
 const initial=JSON.stringify(item)
 const leave=$('[data-m=leave]')
 leave.hidden=!done
 field.value=item.words
 function close(kind='back'){
  if(busy)return
  modal.close()
  root.remove()
  document.body.classList.remove('composing')
  others.forEach(el=>el.inert=false)
  done?.(kind,item)
  if(previous?.isConnected)previous.focus({preventScroll:true})
 }
 const button=(key,title,cls='')=>'<button data-m="'+key+'" class="'+cls+'">'+title+'</button>'
 const actual=()=>item.words.trim().length>0||item.images.length>0
 const failed=()=>item.images.filter(a=>a.state==='failed')
 const scope=()=>item.home?'将展示在首页和碎片时间线。':'不在首页展示，仍可从碎片和分享链接访问。'
 const media=(src,alt)=>'<img alt="'+h(alt)+'" src="'+h(src)+'" draggable="false">'
 function songBadge(song){
  return song==null?'':'<div class="mBadge">'+icon('music')+'<strong>'+h(tracks[song][0])+'</strong>'+h(tracks[song][1])+'</div>'
 }
 function timeline(m){
  const imgs=m.images.map((a,i)=>'<button class="mThumb" data-photo="'+i+'" aria-label="看第 '+(i+1)+' 张大图">'+media(a.src,a.alt)+'</button>').join('')
  return '<div class="mPostBy"><span class="face"></span><strong>黄金椰猪</strong><small>12 月 24 日</small></div><div class="mPostContent">'+
   (m.words.trim()?'<div class="mWords">'+h(m.words.trim())+'</div>':'')+
   (imgs?'<div class="mGallery '+(m.images.length===1?'single':'')+'">'+imgs+'</div>':'')+
   songBadge(m.song)+'<div class="mDate">18:42</div></div>'
 }
 function homepage(m){
  if(!m.home)return '<p class="mHint">这条碎片不会替换首页的现有内容。</p>'
  const [title,artist,cover,thought]=tracks[m.song??0]
  return '<strong>最近的碎片</strong>'+(m.images.length?'<img class="mCover" src="'+h(m.images[0].src)+'" alt="'+h(m.images[0].alt)+'">':'')+
   '<div class="mWords">'+h(m.words.trim())+'</div><small>12 月 24 日</small><div class="mHomeSong"><div class="mPair">'+media(cover,'')+'<div><small>'+(m.song==null?'最近在听':'那天在听')+'</small><strong>'+h(title)+' · '+h(artist)+'</strong></div></div><p>'+h(thought)+'</p></div>'
 }
 function live(){
  $('#mLive').innerHTML=actual()?(front?homepage(item):timeline(item)):'<small>写一句话或选一张照片，就能看到预览。</small>'
  $('#mNext').disabled=!actual()||busy||!!failed().length
  $('#mSave').disabled=busy||!actual()
 }
 function refresh(){
  const n=item.images.length
  $('#mPhotos').innerHTML=item.images.map((a,i)=>'<button class="mPic" data-index="'+i+'" data-state="'+a.state+'" data-attempts="'+a.attempts+'" aria-label="调整第 '+(i+1)+' 张照片">'+media(a.src,a.alt)+'<span>'+(a.state==='failed'?'失败':a.state==='loading'?'处理中':i===0&&item.home?'首页图':i+1)+'</span></button>').join('')
  $('#mOrder').hidden=!n
  $('#mOrder small').textContent=n>1?'点照片调整顺序':'点照片查看或移除'
  const failures=failed().length
  const err=$('#mError')
  err.hidden=!failures
  err.innerHTML=failures?failures+' 张照片上传失败。其他照片已保留。'+button('retry','仅重试失败的照片'):''
  $('[data-m=fault]').disabled=busy||!!failures
  $('#mSong').innerHTML=(item.song==null?icon('music')+'<span>添加配歌</span><small>可选</small>':media(tracks[item.song][2],'')+'<span>'+h(tracks[item.song][0])+'<small>'+h(tracks[item.song][1])+'</small></span><small>换一首</small>')+icon('arrow')
  $('#mHome').setAttribute('aria-checked',String(item.home))
  $('#mScopeNote').textContent=scope()
  $('[data-m=line]').setAttribute('aria-pressed',String(!front))
  $('[data-m=front]').setAttribute('aria-pressed',String(front))
  live()
 }
 function panel(title,html){
  $('#mSubject').textContent=title
  body.innerHTML=html
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
 }
 function showPhoto(index,editing){
  active=index
  const a=item.images[active]
  if(!a)return
  const count=item.images.length
  panel((editing?'调整照片':'查看照片')+'　'+(index+1)+' / '+count,
   '<img class="mFull" alt="'+h(a.alt)+'" src="'+h(a.src)+'">'+
   '<div class="mArrows">'+button('prev',editing?'往前移':'上一张')+button('nextPic',editing?'往后移':'下一张')+(editing?button('remove','移除'):'')+'</div>'+
   (editing?'<small class="mHint">首页展示时，第一张照片作为封面。</small>'+button('close','完成','primary'):''))
  if(!editing&&photoBack!=='close')body.insertAdjacentHTML('beforeend',button(photoBack,'返回','mWide'))
  body.dataset.edit=editing?'yes':'no'
  $('[data-m=prev]').disabled=!index
  $('[data-m=nextPic]').disabled=index===count-1
 }
 function move(by){
  const to=active+by
  if(to<0||to>=item.images.length)return
  const editing=body.dataset.edit==='yes'
  if(editing){
   item.images.splice(to,0,item.images.splice(active,1)[0])
   refresh()
  }
  showPhoto(to,editing)
 }
 function songs(){
  panel('选择配歌',tracks.map(([song,artist,art],i)=>'<button class="mSongChoice" data-song="'+i+'" aria-pressed="'+(i===item.song)+'">'+media(art,'')+'<span>'+h(song)+'<small>'+h(artist)+'</small></span>'+(i===item.song?'✓':'')+'</button>').join('')+
   button('silent','不配歌','mWide')+'<small class="mHint">从听歌房的公开记录中选择，浏览碎片时不会自动播放。</small>')
 }
 function notice(s){$('.mNote').textContent=s}
 function confirm(){
  if(!actual()||failed().length||busy)return
  panel('确认发表',timeline(item)+'<div class="mScope"><strong>公开，所有访客可见</strong><small>'+scope()+'</small></div>'+
   (item.home?button('homePreview','查看首页效果','mButtonLink'):'')+
   button('publish','确认发表','primary')+button('close','返回修改','mWide')+'<small class="mNote">离线演示，不会上传照片或真正发布。</small>')
 }
 function save(){
  if(!actual()||busy)return
  if(done){close('save');return}
  stored=snapshot()
  $('#mForm').hidden=$('#mPreview').hidden=true
  $('#mResult').hidden=false
  $('#mResult').innerHTML='<h2>已存为草稿</h2><p>仅作者可见。刷新页面后清空。</p><div class="mCard">'+timeline(item)+'</div>'+button('again','继续写','primary mWide')
  root.scrollTop=0
 }
 function exit(){
  if(!done||busy)return
  if(finished)return close('return')
  if(JSON.stringify(item)===initial)return close()
  panel('离开前存草稿？','<p>文字、照片顺序和配歌会一起暂存在工作台。刷新后清空。</p>'+
   (actual()?button('save','存草稿并返回','primary'):'')+button('close','继续编辑','mWide')+button('discard','放弃本次修改','mWide'))
 }
 function receipt(reopen=false){
  finished=true
  $('#mForm').hidden=$('#mPreview').hidden=true
  const result=$('#mResult')
  result.hidden=false
  result.innerHTML='<h2>'+(reopen?'已发表的碎片':'已模拟发表')+'</h2><p>公开，所有访客可见</p><small>'+scope()+'</small><div class="mCard">'+timeline(item)+'</div>'+
   button('share','预览分享位置','primary mWide')+(item.home?button('homePreview','查看首页效果','mWide'):'')+
   (done?button('leave','返回工作台','mWide'):button('again','再写一条','mWide'))+
   '<small class="mNote">仅在本页演示，没有生成外网链接。</small>'
  root.scrollTop=0
 }
 function publish(){
  if(finished||busy||!actual()||failed().length)return
  modal.close()
  item.id='moment-'+(archive.length+1)
  const record=snapshot()
  archive.unshift(record)
  stored=null
  done?.('published',record)
  receipt()
 }
 function share(){
  const idx=archive.findIndex(a=>a.id===item.id)
  const prior=archive[idx+1]
  panel('分享定位预览','<small>12 月 24 日　星期四</small><div class="mAnchor" id="'+item.id+'">'+timeline(item)+'</div><small>上一条 · '+h((prior?.words||'耳机里还剩半首歌，就绕了点路。').slice(0,32))+'</small><p class="mHint">访客从分享链接进入时，会在碎片时间线里直接看到这条记录。</p>'+button('close','完成','primary'))
 }
 async function transfer(batch,fail=false){
  if(busy||!batch.length)return
  busy=true
  for(const a of batch){a.state='loading';a.attempts++}
  refresh()
  notice('正在模拟上传…')
  await new Promise(r=>setTimeout(r,350))
  for(const [i,a] of batch.entries())a.state=fail&&i===Math.min(1,batch.length-1)?'failed':'ok'
  busy=false
  refresh()
  notice(failed().length?'文字、照片顺序和配歌均已保留。':'仅在本页演示，照片未传到外部。')
 }
 function readPic(file){
  return new Promise(resolve=>{
   if(!/^image\/(jpeg|png|webp)$/.test(file.type))return resolve(null)
   const reader=new FileReader()
   reader.onerror=()=>resolve(null)
   reader.onload=async()=>{
    const image=new Image()
    image.src=reader.result
    try{await image.decode();resolve(pic([reader.result,'本地照片']))}catch{resolve(null)}
   }
   reader.readAsDataURL(file)
  })
 }
 files.onchange=async()=>{
  const batch=[...files.files]
  files.value=''
  if(!batch.length||busy)return
  busy=true;live();notice('正在读取照片…')
  const added=(await Promise.all(batch.map(readPic))).filter(Boolean)
  item.images.push(...added)
  busy=false
  await transfer(added)
  if(added.length<batch.length)panel('部分照片未添加','<p>有 '+(batch.length-added.length)+' 张照片无法读取。请使用 PNG、JPEG 或 WebP，已经选好的照片会保留。</p>'+button('close','知道了','primary'))
  refresh()
 }
 function sample(){
  panel('示例照片','<div class="mGallery">'+gallery.map(([src,alt],i)=>'<button class="mThumb" data-example="'+i+'" aria-label="'+alt+'">'+media(src,alt)+'</button>').join('')+'</div><small class="mHint">点一张添加，也可以试试整组窗景。</small>'+button('set','添加三张窗景','primary'))
 }
 function addSamples(list){
  modal.close()
  const photos=list.map(pic)
  item.images.push(...photos)
  transfer(photos)
 }
 function again(){
  finished=false
  item=stored?structuredClone(stored):{words:'',images:[],song:null,home:false}
  field.value=item.words
  notice('仅在本页试写，刷新后清空。')
  front=false
  $('#mResult').hidden=true
  $('#mResult').replaceChildren()
  $('#mForm').hidden=$('#mPreview').hidden=false
  refresh()
  field.focus()
 }
 const actions={
  close:()=>modal.close(),theme:()=>document.documentElement.classList.toggle('night'),
  leave:exit,discard:()=>close(),add:()=>files.click(),sample,set:()=>addSamples(gallery.slice(0,3)),
  prev:()=>move(-1),nextPic:()=>move(1),remove:()=>{item.images.splice(active,1);modal.close();notice('仅在本页试写，刷新后清空。');refresh()},
  home:()=>{item.home=!item.home;front=item.home;refresh()},
  line:()=>{front=false;refresh()},front:()=>{front=true;refresh()},
  song:songs,silent:()=>{item.song=null;modal.close();refresh()},
  fault:()=>transfer(item.images,true),retry:()=>transfer(failed()),
  next:confirm,save,publish,share,again,
  homePreview:()=>panel('首页效果',homepage(item)+button(finished?'close':'next',finished?'完成':'返回确认','primary'))
 }
 field.oninput=()=>{item.words=field.value;live()}
 root.onclick=e=>{
  const b=e.target.closest('button')
  if(!b||busy||b.disabled)return
  const d=b.dataset
  if('index' in d)return showPhoto(Number(d.index),true)
  if('photo' in d){
   photoBack=modal.open?(body.querySelector('[data-m=publish]')?'next':'share'):'close'
   showPhoto(Number(d.photo),false)
   return
  }
  if('song' in d){item.song=Number(d.song);modal.close();refresh();return}
  if('example' in d)return addSamples([gallery[d.example]])
  actions[d.m]?.()
 }
 root.onkeydown=e=>{
  if(e.key==='Escape'&&!modal.open)exit()
  if(!modal.open||!body.querySelector('.mFull'))return
  if(e.key==='ArrowLeft')move(-1)
  if(e.key==='ArrowRight')move(1)
 }
 refresh()
 if(read)receipt(true)
 else if(!example)field.focus({preventScroll:true})
}
