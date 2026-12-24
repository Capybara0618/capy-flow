// Shared by the standalone design sample and the offline Studio.
const rainArticle="# 听歌房的雨，是怎么下起来的？\n\n最开始，我只想在窗户上画几滴雨。后来发现，窗外暗下来以后，沙发旁的灯也该亮了。\n\n![雨夜的听歌房，沙发旁留着一盏灯](37-rain.png)\n\n## 先把窗和灯分开\n\n第一版里，选「下班路上」就会亮灯。试了几次，我发现一个小问题。手动关了灯，再点同一盘磁带，灯又亮了。\n\n```js\nfunction selectTape(next) {\n  if (next === current) return\n  current = next\n  setWindow(next.sky)\n  setLamp(next.light)\n}\n```\n\n现在，只有换一盘磁带，才会换一套窗景和灯光。\n\n## 四盘磁带，四种光\n\n| 磁带 | 窗景 | 落地灯 |\n| --- | --- | --- |\n| 下班路上 | 黄昏 | 开 |\n| 写代码 | 雨夜 | 开 |\n| 深夜 | 晴夜 | 关 |\n| 周末 | 午后 | 关 |\n\n窗和灯分开以后，四种窗景各有两种亮度。算下来，房间里有八种光。\n\n$$\n4 × 2 = 8\n$$\n\n## 留一盏灯\n\n写完最后一行，我又把窗外换回雨夜。听到这首歌的时候，忽然觉得灯还是亮着好。\n\n[听歌随记 · 隔壁亮着灯 · 小椰](38-listening.html?note=lamp)\n\n[去听歌房看看这场雨](38-listening.html?sky=rain)"
function openArticleEditor(draft,done,flow={}){
 const sample=rainArticle
 const isDemo=!draft||draft.title==='听歌房的雨，是怎么下起来的？'&&!draft.full&&draft.body===sample.split('\n\n')[1]
 let md=isDemo?sample:draft.body,raw=false,active=null,blocks=[],timer
 if(draft&&!isDemo&&!draft.full&&draft.title)md='# '+draft.title+'\n\n'+draft.body
 const root=document.createElement('div')
 root.id='editor'
 root.innerHTML=`<div class="eTop">
 <div class="eBrand"><button id="eBack" title="暂存并返回工作台" aria-label="暂存并返回工作台" hidden></button><div class="wordmark"><span class="face"></span>Capy Studio</div></div>
 <div class="eTabs" id="modes"><button aria-pressed="true">可视化</button><button aria-pressed="false">Markdown</button></div>
 <div class="eActions"><small id="saveState" role="status">离线草稿</small><button id="eTheme" title="切换深浅色"></button><button id="eMore" title="文件与设置">···</button><button class="primary" id="see">预览</button></div>
</div>
<div class="eScroll">
 <div class="eBody">
  <div class="ePage">
   <div class="eTools" role="toolbar" aria-label="排版与插入"></div>
   <div id="paper">
    <textarea id="headline" rows="1" placeholder="写下标题" aria-label="文章标题"></textarea>
    <div id="blocks"></div>
    <button id="addLine">＋ 新段落</button>
   </div>
   <textarea id="source" hidden aria-label="Markdown 源码" placeholder="在这里写 Markdown…" spellcheck="false"></textarea>
  </div>
  <aside id="eSide">
   <div class="sideTitle"><h2>文章设置</h2><button id="hideSettings" title="收起设置"></button></div>
   <div id="meta">
    <label>分类<select id="eKind"><option>技术学习</option><option>项目记录</option><option>生活随笔</option><option>乐评豚</option></select></label>
    <label>摘要<textarea id="eBrief" rows="3" placeholder="用一两句话介绍这篇文章"></textarea></label>
    <label>标签<input id="eTags" placeholder="用逗号分隔"></label>
   </div>
   <div id="outline"><h2>文章目录</h2><div></div></div>
   <small class="caution">离线试写，刷新后清空。<br>可从顶部「···」导出 Markdown。</small>
  </aside>
 </div>
</div>
<dialog id="eDialog">
 <div class="head"><h2 id="eSubject"></h2><button id="eClose" title="关闭"></button></div>
 <div id="eOptions"></div>
</dialog>
<input type="file" id="mdFile" accept=".md,.markdown,text/markdown" hidden>
<input type="file" id="imageFile" accept="image/png,image/jpeg,image/webp" hidden>
<div id="proof" hidden>
 <div class="proofTop">
  <button id="returnEdit">返回编辑</button>
  <div class="eTabs" id="screens"><button>电脑</button><button>手机</button></div>
  <span>仅预览，尚未发布</span>
 </div>
 <div id="proofScroll"><div id="device">
   <div class="readerBar"><div aria-label="黄金椰猪" class="publicBrand"></div><span>写作　　实验室　　碎片　　听歌房　　我</span></div>
   <article id="proofArticle"></article>
 </div></div>
</div>`
 const existing=[...document.body.children].filter(el=>!el.inert&&el.tagName!=='SCRIPT')
 existing.forEach(el=>el.inert=true)
 document.body.append(root)
 document.body.classList.add('editing')
 const $=s=>root.querySelector(s),all=s=>root.querySelectorAll(s)
 const source=$('#source'),head=$('#headline'),scroller=$('.eScroll'),dialog=$('#eDialog'),options=$('#eOptions')
 const kind=$('#eKind'),brief=$('#eBrief'),tags=$('#eTags')
 const fonts=new URLSearchParams(location.search).has('fonts')
 if(!done){
  document.documentElement.classList.toggle('night',matchMedia('(prefers-color-scheme:dark)').matches)
  if(fonts)for(const [name,weight] of [['Regular','400'],['Medium','500'],['Bold','700']])document.fonts.add(new FontFace('Yuan','url(../tools/ResourceHanRoundedCN-'+name+'.ttf)',{weight}))
 }
 kind.value=draft?.meta?.kind||(isDemo?'项目记录':'技术学习')
 brief.value=draft?.meta?.brief??(isDemo?'点一盘磁带，窗外就下起雨。做听歌房时，我把窗景和灯光拆成了两个开关。':'')
 tags.value=draft?.meta?.tags??(isDemo?'Capy Flow，交互设计':'')
 const paths={
  eBack:'M20 12H4m7-7-7 7 7 7',eClose:'M5 5l14 14M5 19 19 5',hideSettings:'M3 4h18v16H3zM14 4v16',
  eTheme:'M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
  链接:'M10 14a5 5 0 0 1 0-7l3-3a5 5 0 0 1 7 7l-2 2M14 10a5 5 0 0 1 0 7l-3 3a5 5 0 0 1-7-7l2-2',
  图片:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 8h1',
  代码块:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 3l-4 18',
  表格:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',
  听歌随记:'M9 17V5l12-2v12M9 9l12-2M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
  引用:'M4 17h6v-6H4q0-4 5-5M4 11v6M14 17h6v-6h-6q0-4 5-5M14 11v6'
 }
 const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
 for(const b of all('button[title]')){
  b.setAttribute('aria-label',b.title)
  if(paths[b.id])b.innerHTML=icon(b.id)
 }
 const titleRE=/^# ([^\n]*)(?:\n|$)/
 const title=()=>md.match(titleRE)?.[1]||''
 function article(){return {title:title()||'未命名文章',body:md,meta:{kind:kind.value,brief:brief.value,tags:tags.value}}}
 function changed(){
  clearTimeout(timer)
  $('#saveState').textContent=flow.save?'保存中…':'编辑中'
  timer=setTimeout(()=>$('#saveState').textContent=flow.save?flow.save(article()):'仅本页暂存',480)
 }
 for(const el of [kind,brief,tags])el.oninput=changed
 function finish(destination){
  clearTimeout(timer)
  window.removeEventListener('resize',resize)
  root.remove()
  existing.forEach(el=>el.inert=false)
  document.body.classList.remove('editing')
  done(article(),destination)
 }
 if(done){$('#eBack').hidden=false;$('#eBack').onclick=()=>finish()}
 function theme(){document.documentElement.classList.toggle('night')}
 $('#eTheme').onclick=theme
 const h=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const local=/^(?:38-listening|21-lab|01-writing|42-me|33-moments|06-reading)\.html(?:\?[\w=&-]+)?$/
 function inline(s,proof){
  return s.split(/(\[[^\]\n]+\]\([^)]+\)|\*\*[^*]+\*\*|\x60[^\x60]+\x60)/g).map((t,i)=>{
   if(i%2===0)return h(t)
   if(t.startsWith('**'))return '<strong>'+h(t.slice(2,-2))+'</strong>'
   if(t[0]==='\x60')return '<code>'+h(t.slice(1,-1))+'</code>'
   const [,name,url]=t.match(/^\[([^\]]+)\]\((.+)\)$/s)
   if(!local.test(url)&&!/^https?:\/\/[^\s]+$/i.test(url))return h(t)
   const body=url==='38-listening.html?note=lamp'?'<span class="record"><img alt="" src="12-sleeve.svg"><span><small>听歌随记</small>'+h(name.replace('听歌随记 · ',''))+'</span></span>':h(name)
   return proof?'<a target="_blank" rel="noopener noreferrer" href="'+h(url)+'">'+body+'</a>':'<span class="pseudoLink">'+body+'</span>'
  }).join('')
 }
 // Use original offsets, including whitespace. Never serialize the rendered HTML.
 function split(){
  const items=[],re=/[^\n]+/g
  re.lastIndex=md.match(titleRE)?.[0].length||0
  let m
  while((m=re.exec(md))){
   if(!m[0].trim())continue
   const start=m.index,first=m[0],fence=first.startsWith('\x60\x60\x60')?'\x60\x60\x60':first==='$$'?'$$':''
   if(fence){
    let next
    while((next=re.exec(md))&&next[0].trim()!==fence){}
    if(!next)re.lastIndex=md.length
   }else if(first.startsWith('|')){
    while(md.startsWith('\n|',re.lastIndex))re.exec(md)
   }
   const end=re.lastIndex
   items.push({start,end,text:md.slice(start,end)})
  }
  return items
 }
 function render(s,proof=false){
  const lines=s.split('\n')
  if(s.startsWith('\x60\x60\x60')&&lines.length>1&&lines.at(-1).trim()==='\x60\x60\x60'){
   const code=lines.slice(1,-1).join('\n')
   const rich=code.split(/(\b(?:function|const|if|return|let|else|true|false)\b|".*?"|'.*?')/g).map((t,i)=>i%2?'<b class="'+(/^\w/.test(t)?'kw':'literal')+'">'+h(t)+'</b>':h(t)).join('')
   return '<div class="snippet"><small>'+h(lines[0].slice(3)||'代码')+'</small><pre>'+rich+'</pre></div>'
  }
  if(lines[0]==='$$'&&lines.length>1&&lines.at(-1)==='$$')return '<div class="equation">'+h(lines.slice(1,-1).join('\n')).replace(/\^([0-9])/g,'<sup>$1</sup>').replace(/_([0-9])/g,'<sub>$1</sub>')+'</div>'
  if(lines.length>1&&/^\|[-: |]+\|$/.test(lines[1])){
   return '<div class="tableWrap"><table>'+lines.filter((_,i)=>i!==1).map((row,i)=>{
    const tag=i?'td':'th'
    return '<tr>'+row.replace(/^\||\|$/g,'').split('|').map(c=>'<'+tag+'>'+inline(c.trim(),proof)+'</'+tag+'>').join('')+'</tr>'
   }).join('')+'</table></div>'
  }
  if(lines.length>1)return '<pre>'+h(s)+'</pre>'
  const img=s.match(/^!\[([^\]]*)\]\((.*)\)$/)
  if(img){
   const allowed=/^37-(?:sun|room|rain|moon|dusk)\.png$|^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(img[2])
   return '<figure>'+(allowed?'<img src="'+h(img[2])+'" alt="'+h(img[1])+'">':'<small>图片路径已保留，离线未加载</small>')+'<figcaption>'+h(img[1])+'</figcaption></figure>'
  }
  if(/^#{2,3} /.test(s))return '<div class="'+(s.startsWith('###')?'subhead':'section')+'">'+inline(s.replace(/^#+ /,''),proof)+'</div>'
  if(s.startsWith('> '))return '<blockquote>'+inline(s.slice(2),proof)+'</blockquote>'
  return inline(s,proof)
 }
 function fit(el){
  if(!el||!el.clientWidth)return
  el.style.height='auto'
  el.style.height=el.scrollHeight+'px'
 }
 function resize(){
  fit(head);fit(source);fit(active?.input)
  if(!$('#proof').hidden)scaleProof()
 }
 window.addEventListener('resize',resize)
 function outline(){
  const list=$('#outline>div')
  list.replaceChildren()
  let n=0
  for(const part of split())if(/^## /.test(part.text)){
   const b=document.createElement('button')
   b.innerHTML='<b>'+String(++n).padStart(2,'0')+'</b>'+h(part.text.slice(3))
   b.onclick=()=>{
    if(raw){source.focus();source.setSelectionRange(part.start,part.end);sourceScroll()}
    else blocks.find(a=>a.start===part.start)?.el.scrollIntoView({block:'start'})
   }
   list.append(b)
  }
  if(!n)list.textContent='添加二级标题后显示'
 }
 function draw(){
  active=null
  source.hidden=!raw
  $('#paper').hidden=raw
  all('#modes button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(raw))))
  if(raw){source.value=md;fit(source)}
  else{
   head.value=title()
   fit(head)
   blocks=split()
   const place=$('#blocks')
   place.replaceChildren()
   for(const block of blocks){
    const p=document.createElement('div')
    p.className='piece';p.tabIndex=0;p.setAttribute('role','button')
    p.setAttribute('aria-label','编辑 '+block.text.slice(0,40))
    p.innerHTML=render(block.text)
    p.onclick=()=>activate(block)
    p.onkeydown=e=>{if(e.target===p&&['Enter',' '].includes(e.key)){e.preventDefault();activate(block)}}
    block.el=p
    place.append(p)
   }
  }
  outline()
 }
 function activate(block){
  if(active?.block===block)return
  if(active)deactivate()
  const input=document.createElement('textarea'),t=block.text
  const prefix=t.match(/^(#{2,3} |> )/)?.[0]||''
  const multi=t.includes('\n')||/^!\[/.test(t)
  input.className='part '+(prefix==='## '?'section':prefix==='### '?'subhead':multi?'marked':'')
  input.setAttribute('aria-label','编辑段落')
  input.value=t.slice(prefix.length)
  input.rows=1
  active={block,input,prefix}
  block.el.classList.add('active')
  block.el.replaceChildren(input)
  input.oninput=()=>{
   const value=prefix+input.value,delta=value.length-block.text.length
   md=md.slice(0,block.start)+value+md.slice(block.end)
   for(const later of blocks.slice(blocks.indexOf(block)+1)){later.start+=delta;later.end+=delta}
   block.end+=delta;block.text=value
   fit(input);changed();outline()
  }
  input.onkeydown=e=>{
   if(e.isComposing)return
   if(e.key==='Escape'){deactivate();block.el.focus()}
   if(e.key==='Enter'&&!e.shiftKey&&!multi){
    e.preventDefault()
    const splitAt=block.start+prefix.length+input.selectionStart
    md=md.slice(0,splitAt)+'\n\n'+md.slice(block.start+prefix.length+input.selectionEnd)
    changed();draw()
    const next=blocks.find(b=>b.start===splitAt+2)
    if(next){activate(next);active.input.setSelectionRange(0,0)}
    else blank(splitAt+2)
   }
  }
  fit(input);input.focus({preventScroll:true})
  input.setSelectionRange(input.value.length,input.value.length)
 }
 function deactivate(){
  if(!active)return
  const {block}=active
  active=null
  if(block.text.includes('\n')&&!/^(\x60\x60\x60|\$\$|\|)/.test(block.text))block.el.style.whiteSpace='pre-wrap'
  block.el.classList.remove('active')
  block.el.innerHTML=render(block.text)
  if(!block.text)block.el.remove()
 }
 function blank(at=md.length){
  const el=document.createElement('div')
  el.tabIndex=0
  el.onkeydown=e=>{if(e.target===el&&e.key==='Enter'){e.preventDefault();activate(item)}}
  const item={start:at,end:at,text:'',el}
  el.className='piece'
  const index=blocks.findIndex(b=>b.start>=at)
  if(index===-1){blocks.push(item);$('#blocks').append(el)}
  else{blocks[index].el.before(el);blocks.splice(index,0,item)}
  el.onclick=()=>activate(item)
  activate(item)
  el.scrollIntoView({block:'nearest'})
 }
 function newLine(){
  deactivate()
  if(md&&!md.endsWith('\n\n'))md+='\n\n'
  blank()
 }
 $('#addLine').onclick=newLine
 root.addEventListener('pointerdown',e=>{
  if(active&&!active.block.el.contains(e.target)&&!e.target.closest('.eTools')){deactivate()}
 })
 head.oninput=()=>{
  head.value=head.value.replace(/\n/g,'')
  const prev=md.match(titleRE)?.[0]||''
  const prefix='# '+head.value+(prev.endsWith('\n')?'\n':prev?'':'\n\n')
  md=prefix+md.slice(prev.length)
  for(const b of blocks){b.start+=prefix.length-prev.length;b.end+=prefix.length-prev.length}
  fit(head);changed()
 }
 head.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();blocks[0]?activate(blocks[0]):newLine()}
 }
 source.oninput=()=>{md=source.value;fit(source);outline();changed()}
 function sourceScroll(){
  const lines=source.value.slice(0,source.selectionStart).split('\n').length
  scroller.scrollTop=(lines-1)*parseFloat(getComputedStyle(source).lineHeight)
 }
 all('#modes button').forEach((b,i)=>b.onclick=()=>{
  if(Number(raw)===i)return
  raw=!!i
  draw();scroller.scrollTop=0
 })
 const mdCode='\x60\x60\x60js\nconst sky = "rain"\n\x60\x60\x60'
 const tools=[
  ['二级标题','H₂','## 新标题'],['加粗','B','**重点**'],['引用','','> 引用文字'],['链接','','[链接文字](https://example.com)'],
  ['图片'],['代码块','',mdCode],['表格','','| 名称 | 内容 |\n| --- | --- |\n| 窗景 | 雨夜 |'],['公式','∑','$$\nx^2 + y^2\n$$'],['听歌随记','','[听歌随记 · 隔壁亮着灯 · 小椰](38-listening.html?note=lamp)']
 ]
 function insert(text,label){
  const area=raw?source:active?.input
  const inlineTool=['加粗','链接'].includes(label)
  if(area&&inlineTool){
   const a=area.selectionStart,b=area.selectionEnd,sel=area.value.slice(a,b)
   area.setRangeText(sel?(label==='加粗'?'**'+sel+'**':'['+sel+'](https://example.com)'):text,a,b,'end')
   area.oninput();area.focus();return
  }
  if(raw){
   const a=source.selectionStart
   source.setRangeText('\n\n'+text+'\n\n',a,a,'end')
   source.oninput();source.focus();return
  }
  const pos=active?.block.end??md.length,sep=pos?'\n\n':''
  md=md.slice(0,pos)+sep+text+(pos===0&&md?'\n\n':'')+md.slice(pos)
  changed();draw()
  const inserted=blocks.find(b=>b.start===pos+sep.length)
  if(inserted){
   inserted.el.scrollIntoView({block:'center'})
   if(!['图片','听歌随记'].includes(label)){
    activate(inserted)
    if(label==='代码块')active.input.setSelectionRange(6,active.input.value.length-4)
    else active.input.select()
   }
  }
 }
 tools.forEach(([label,glyph,text],i)=>{
  const bar=$('.eTools'),b=document.createElement('button')
  b.title=label;b.setAttribute('aria-label',label);b.innerHTML=glyph||icon(label)
  if(i===4)bar.append(document.createElement('i'))
  b.onmousedown=e=>e.preventDefault()
  b.onclick=()=>label==='图片'?$('#imageFile').click():insert(text,label)
  bar.append(b)
 })
 function panel(subject,msg=''){
  $('#eSubject').textContent=subject
  options.replaceChildren()
  if(msg){const p=document.createElement('p');p.textContent=msg;options.append(p)}
  if(!dialog.open)dialog.showModal()
 }
 function option(text,fn,primary=false){
  const b=document.createElement('button')
  b.textContent=text
  if(primary)b.className='primary'
  b.onclick=fn
  options.append(b)
 }
 $('#eClose').onclick=()=>dialog.close()
 dialog.onclose=()=>{
  if(options.contains($('#meta')))$('#eSide').insertBefore($('#meta'),$('#outline'))
 }
 $('#hideSettings').onclick=()=>{root.classList.add('solo');resize()}
 function exportFile(){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown;charset=utf-8'}))
  a.download=(title().replace(/[\\/:*?"<>|]/g,'-')||'未命名文章')+'.md'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  dialog.close()
 }
 $('#eMore').onclick=()=>{
  panel('文件与设置','离线试写，刷新后清空。Markdown 导出标题和正文，分类、摘要和标签仅留在本页。')
  if(flow.save)option('版本与发布',()=>{dialog.close();finish('manage')})
  option('文章设置',()=>{panel('文章设置');options.append($('#meta'))})
  option('导入 Markdown',()=>$('#mdFile').click())
  option('导出 Markdown',exportFile)
  if(innerWidth>1000)option(root.classList.contains('solo')?'展开侧栏':'收起侧栏',()=>{root.classList.toggle('solo');dialog.close();resize()})
  option('切换深浅色',()=>{theme();dialog.close()})
 }
 $('#mdFile').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  try{
   const next=(await file.text()).replace(/\r\n?/g,'\n')
   panel('导入 Markdown','用「'+file.name+'」替换当前标题和正文？分类、摘要和标签会保留。')
   option('确认替换',()=>{md=next;draw();changed();scroller.scrollTop=0;dialog.close()},true)
   option('取消',()=>dialog.close())
  }catch{panel('读取失败','原稿已保留，请重新选择文件。')}
 }
 function addImage(file){
  if(!file)return
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)){panel('图片格式','请选择 PNG、JPEG 或 WebP。');return}
  const reader=new FileReader()
  reader.onload=()=>insert('![图片]('+reader.result+')','图片')
  reader.onerror=()=>panel('读取失败','图片未插入，原稿已保留。')
  reader.readAsDataURL(file)
 }
 $('#imageFile').onchange=e=>{addImage(e.target.files[0]);e.target.value=''}
 root.onpaste=e=>{
  if(dialog.open||!$('#proof').hidden)return
  const picture=e.clipboardData.files[0]
  if(picture){e.preventDefault();addImage(picture)}
 }
 const proof=$('#proof')
 function scaleProof(){
  const width=$('#proofScroll').clientWidth
  $('#device').style.zoom=innerWidth<=740&&!$('#device').classList.contains('phone')?Math.floor(width/1024*10000)/10000:1
 }
 function screen(phone){
  $('#device').classList.toggle('phone',phone)
  scaleProof()
  all('#screens button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(phone))))
 }
 $('#see').onclick=()=>{
  const [y,m,d]=(flow.date||'2026-12-24').split('-')
  $('#proofArticle').innerHTML='<h1>'+h(title()||'未命名文章')+'</h1><div class="byline">'+kind.value+'　　 '+y+' 年 '+m+' 月 '+d+' 日</div>'+split().map(b=>'<div class="readingBlock">'+render(b.text,true)+'</div>').join('')
  proof.hidden=false
  screen(innerWidth<=740)
  $('.eTop').inert=scroller.inert=true
  $('#proofScroll').scrollTop=0
  $('#returnEdit').focus()
 }
 all('#screens button').forEach((b,i)=>b.onclick=()=>screen(!!i))
 $('#returnEdit').onclick=()=>{proof.hidden=true;$('.eTop').inert=scroller.inert=false;$('#see').focus()}
 root.onkeydown=e=>{
  if(e.key==='Escape'&&!proof.hidden)$('#returnEdit').click()
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&!dialog.open){e.preventDefault();exportFile()}
 }
 draw()
 document.fonts.ready.then(resize)
 if(done)$('#eBack').focus()
 if(flow.view){
  $('#see').click()
  $('#returnEdit').textContent='返回版本'
  $('.proofTop span').textContent=flow.view
  $('#returnEdit').onclick=()=>finish()
 }else if(flow.save){
  root.classList.add('managed')
  const label=flow.back||'暂存并返回工作台'
  $('#eBack').title=label
  $('#eBack').setAttribute('aria-label',label)
  $('#saveState').textContent=flow.status
  const action=document.createElement('button')
  action.textContent='发布设置'
  action.className='primary'
  action.id='toPublish'
  action.onclick=()=>finish('publish')
  $('.proofTop span').replaceWith(action)
 }
}
