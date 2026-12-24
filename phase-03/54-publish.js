// Local review only. The clock advances solely on an explicit simulation.
function createPublishing(push,leave,onPublish){
 const data=[],tabs=['草稿箱','已发布','回收站']
 let at='2026-12-24T18:30',book,tab=0,root,dialog,options
 const $=s=>root.querySelector(s)
 const text=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const when=t=>(t.slice(0,4)==='2026'?'':t.slice(0,4)+' 年 ')+t.slice(5).replace('-',' 月 ').replace('T',' 日 ')
 const value=(body,kind,brief='',tags='')=>({body,title:body.split('\n')[0].replace(/^# /,''),meta:{kind,brief,tags}})
 const payload=v=>({title:v.title,body:v.body,meta:{...v.meta}})
 function newBook(art=''){
  return {versions:[],art,live:null,plan:null,bin:false,offline:false,pinned:false,synced:null}
 }
 function log(b,next,reason,time=at){
  const v={...payload(next),reason,time,id:b.versions.length+1}
  b.versions.unshift(v)
  if(!b.offline)b.synced=v
  return v
 }
 const current=b=>b.versions[0]
 const needs=b=>!b.bin&&current(b)!==b.live
 function update(b){
  const i=data.indexOf(b)
  if(i>=0)data.splice(i,1)
  data.unshift(b)
  push?.(b,needs(b))
 }
 const rain=newBook('37-rain.png')
 const wet=value(rainArticle,'项目记录','点一盘磁带，窗外就下起雨。做听歌房时，我把窗景和灯光拆成了两个开关。','Capy Flow，交互设计')
 log(rain,{...wet,body:rainArticle.split('![')[0]},'电脑 · 初稿','2026-12-23T22:08')
 log(rain,{...wet,body:rainArticle.split('## 四盘')[0]},'手机 · 补充示例','2026-12-24T12:36')
 log(rain,wet,'电脑 · 自动保存','2026-12-24T18:24')
 const ai=newBook()
 const old=value('# 让 AI 读代码，先给它哪些上下文？\n\n我把同一个问题问了两遍。第二遍只多给了一条报错和两行测试，答案就变了。','技术学习')
 ai.live=log(ai,old,'电脑 · 首次发布','2026-12-21T15:40')
 ai.publishedAt=ai.live.time
 log(ai,{...old,body:old.body+'\n\n## 先给一条能复现的输入\n\n这一次，我把失败的测试也贴上了。'},'电脑 · 补充测试','2026-12-24T16:20')
 const music=newBook('37-dusk.png')
 const song=log(music,value('# 黄昏时，耳机里那一点停顿\n\n车刚好停在桥下，耳机里有一瞬间安静得能听见窗外的雨。\n\n[听歌随记 · 隔壁亮着灯 · 小椰](38-listening.html?note=lamp)','乐评豚'),'手机 · 自动保存','2026-12-23T19:16')
 music.plan={v:song,time:'2026-12-25T20:00',pin:false}
 data.push(rain,ai,music)
 function status(b){
  if(b.bin)return '已移入回收站'
  if(b.offline)return '尚未同步'
  if(b.plan)return '定时 · '+when(b.plan.time)
  if(b.live)return needs(b)?'已发布 · 有新草稿':'已发布'
  return '未发布'
 }
 function edit(b,fromDesk=false,device='电脑'){
  if(!b)b=newBook()
  const start=current(b)
  if(dialog?.open)dialog.close()
  function save(next){
   if((next.body.trim()||current(b))&&(!current(b)||JSON.stringify(payload(current(b)))!==JSON.stringify(next))){
    log(b,next,device+' · 自动保存')
    update(b)
   }
   return b.offline?'尚未同步':'已保存 · 本页'
  }
  const input=start?{...payload(start),full:true}:{title:'',body:'',full:true}
  openArticleEditor(input,(next,to)=>{
   save(next)
   if(!current(b)){if(to==='publish'){open();panel('文章为空','先写下标题和正文，再设置发布。')}return}
   if(fromDesk||to){
    open(b)
    if(to==='publish')publish()
   }
  },{save,date:at.slice(0,10),status:b.offline?'尚未同步':'离线草稿',back:fromDesk?'暂存并返回文章管理':'暂存并返回工作台'})
 }
 function view(v){
  dialog.close()
  openArticleEditor({...payload(v),full:true},()=>{}, {date:v.time.slice(0,10),view:'第 '+v.id+' 版 · '+(v===book.live?'公开样例':'仅作者可见')})
 }
 function open(chosen){
  if(!root){
   root=document.createElement('div')
   root.id='pub'
   root.innerHTML='<div class="bar">'+(leave?'<button data-do="leave" aria-label="返回工作台">←</button>':'')+'<div class="wordmark"><span class="face"></span>Capy Studio</div><small>离线演示</small><button aria-label="切换深浅色" data-do="theme"><svg viewBox="0 0 24 24"><path d="M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z"/></svg></button></div><main><div class="pair mast"><h1>文章管理</h1><button class="primary" data-do="new">＋ 写文章</button></div><div class="toast" role="status" hidden></div><div class="split"><div class="group"></div><div class="detail"></div></div></main><dialog aria-labelledby="pTitle"><div class="head"><h2 id="pTitle"></h2><button data-do="close" aria-label="关闭">✕</button></div><div id="pOptions"></div></dialog>'
   root.onclick=click
   document.body.append(root)
   document.body.classList.add('publishing')
   if(leave)for(const el of document.querySelectorAll('body>header,#studio'))el.inert=true
   dialog=$('dialog');options=$('#pOptions')
  }
  if(chosen){book=chosen;tab=needs(book)?0:1;root.classList.add('deep')}
  else{tab=0;book=null;root.classList.remove('deep')}
  render()
 }
 function list(i){return data.filter(b=>i===0?needs(b):i===1?b.live: b.bin)}
 function render(msg=''){
  dialog.close()
  const set=list(tab)
  if(!set.includes(book))book=set[0]
  if(!book)root.classList.remove('deep')
  $('.toast').hidden=!msg
  $('.toast').textContent=msg
  $('.group').innerHTML='<div class="pTabs" role="tablist">'+tabs.map((label,i)=>'<button role="tab" data-tab="'+i+'" aria-selected="'+(i===tab)+'">'+label+'<small>'+list(i).length+'</small></button>').join('')+'</div>'+
   (set.map(b=>{
    const v=tab===1?b.live:current(b)
    return '<button class="paperRow" data-book="'+data.indexOf(b)+'" aria-current="'+(b===book)+'"><span class="pair"><small>'+v.meta.kind+'</small><time>'+when(v.time)+'</time></span><strong>'+text(v.title)+'</strong><span class="stamp '+(b.offline?'warn':b.plan?'queued':b.live?'live':'')+'">'+status(b)+'</span></button>'
   }).join('')||'<p class="empty">这里还没有文章。</p>')+
   '<div class="deskNote">仅在本页演示，刷新后清空。<br>模拟时间　'+when(at)+'（北京）</div>'
  const detail=$('.detail')
  detail.replaceChildren()
  root.scrollTop=0
  if(!book)return
  const b=book,v=current(b),plan=b.plan
  const action=(k,label,css='')=>'<button data-do="'+k+'" class="'+css+'">'+label+'</button>'
  const visible=b.live?'访客看到第 '+b.live.id+' 版'+(b.pinned?'，首页置顶':'')+(needs(b)?'。第 '+v.id+' 版仍是草稿。':'。'):'仅作者可见。'
  detail.innerHTML=action('list','← 文章列表','goList')+
   (b.art?'<img class="banner" src="'+b.art+'" alt="">':'')+
   '<div class="pair"><small>'+v.meta.kind+'　 /　 第 '+v.id+' 版</small><span class="stamp '+(b.offline?'warn':'live')+'">'+(b.bin?'已移除':b.offline?'尚未同步':'已保存 · 本页')+'</span></div>'+
   '<h2>'+text(v.title)+'</h2><p>'+visible+'</p>'+
   '<div class="buttons">'+(b.bin?action('revive','恢复为草稿','primary'):action('write','继续写','outline'))+
   action('peek','预览','outline')+
   (!b.bin&&!plan&&needs(b)?action('post',b.live?'更新设置':'发布设置','primary'):'')+
   (!b.bin?'<button data-do="more" class="square" aria-label="更多操作">···</button>':'')+'</div>'+
   (plan?'<div class="plan"><b>'+when(plan.time)+'　定时'+(b.live?'更新':'发布')+'</b><small>已锁定第 '+plan.v.id+' 版。'+(v!==plan.v?'当前第 '+v.id+' 版不会随此次发布。':'之后的修改留在草稿箱。')+'</small><div class="buttons">'+action('due','模拟到点','outline')+action('reschedule','改期')+action('cancel','取消定时')+'</div></div>':'')+
   '<section class="timeline"><div class="pair"><h3>历史版本</h3>'+(!b.bin?action('sync','多端同步','aux'):'')+'</div><div>'+
   b.versions.map((x,i)=>'<div class="revision"><div><div class="point"><strong>第 '+x.id+' 版</strong>'+(i?'':'<em>当前</em>')+(b.live===x?'<em>公开</em>':'')+(x===plan?.v?'<em>待发布</em>':'')+'</div><small>'+when(x.time)+'　'+text(x.reason)+'</small></div><button data-view="'+i+'">查看</button>'+(i&&!b.bin?'<button data-restore="'+i+'">恢复</button>':'')+'</div>').join('')+'</div></section>'
 }
 function panel(title,copy){
  $('#pTitle').textContent=title
  options.replaceChildren()
  if(copy){const p=document.createElement('p');p.textContent=copy;options.append(p)}
  if(!dialog.open)dialog.showModal()
  else dialog.querySelector('button').focus()
  dialog.scrollTop=0
 }
 function opt(label,fn,style='option'){
  const b=document.createElement('button')
  b.className=style;b.textContent=label;b.onclick=fn
  options.append(b)
 }
 function confirmAction(title,copy,yes,fn,danger=false){
  panel(title,copy)
  opt(yes,fn,'primary'+(danger?' danger':''))
  opt('取消',()=>dialog.close(),'')
 }
 function changed(what){
  update(book)
  tab=book.bin?2:needs(book)?0:1
  render(what)
 }
 function release(b,v,pin){
  if(pin)for(const item of data)item.pinned=false
  if(!b.live)b.publishedAt=b.plan?.time||at
  b.live=v;b.pinned=pin;b.plan=null
  onPublish?.(b,pin)
 }
 function publish(replan=false){
  const b=book,plan=b.plan,v=replan?plan.v:current(b)
  if(!replan&&plan){
   panel('已有定时安排','第 '+plan.v.id+' 版将在 '+when(plan.time)+' 发布。新改动已保留为草稿。若要改发新版，请先取消原定时安排。')
   opt('查看定时安排',()=>dialog.close(),'primary')
   return
  }
  if(!replan&&v===b.live){panel('当前版本已公开','还没有新的修改。');return}
  if(b.offline&&!replan)return syncPanel()
  if(!v.body.trim()||!v.body.startsWith('# ')||!v.title.trim()||v.title==='未命名文章'||!v.body.split('\n').slice(1).join('').trim()){
   panel('还差一点','请先填写文章标题和正文，再回来预览。')
   opt('继续写',()=>edit(b,true),'primary');return
  }
  const verb=b.live?'更新':'发布'
  panel(replan?'修改定时':verb+'设置')
  const tomorrow=new Date(Date.parse(at+'Z')+86400000).toISOString().slice(0,10)
  options.innerHTML='<div class="choice"><strong>'+text(v.title)+'</strong><small>'+v.meta.kind+' · 第 '+v.id+' 版</small></div>'+
   '<p>公开，所有访客可见。'+(b.live?'确认更新后，第 '+v.id+' 版将替换公开的第 '+b.live.id+' 版。':'文章将出现在写作列表、站内搜索和 RSS。')+'</p>'+
   (replan?'':'<label><input type="radio" name="when" checked>立即'+verb+'</label>')+
   '<label><input type="radio" id="later" name="when" '+(replan?'checked':'')+'>定时'+verb+'</label>'+
   '<div id="timeBox" '+(replan?'':'hidden')+'><small>北京时间</small><input aria-label="定时日期与时间" id="pDate" type="datetime-local" value="'+(plan?.time||tomorrow+'T20:00')+'"><small>只'+verb+'第 '+v.id+' 版。此后修改的内容会留在草稿箱。</small></div>'+
   '<label><input id="pin" type="checkbox" '+((plan?.pin??b.pinned)?'checked':'')+'>置顶到首页选读，替换原置顶</label><div role="alert"></div><small>离线演示，不会真正上线或发送订阅。</small>'
  const later=$('#later')
  $('#pDate').oninput=()=>$('#pOptions [role=alert]').textContent=''
  opt('确认'+(replan?'改期':verb),()=>{
   const time=$('#pDate').value,pin=$('#pin').checked
   if(later.checked){
    if(!time||time<=at||!$('#pDate').validity.valid){
     $('#pOptions [role=alert]').textContent='请选择晚于 '+when(at)+' 的时间。'
     return
    }
    b.plan={v,time,pin}
    changed('已定时，锁定第 '+v.id+' 版。')
   }else{
    release(b,v,pin)
    changed('第 '+v.id+' 版已模拟'+verb+'。')
   }
  },'primary')
  for(const radio of options.querySelectorAll('[name=when]'))radio.onchange=()=>{
   $('#pOptions [role=alert]').textContent=''
   $('#timeBox').hidden=!later.checked
   $('#pOptions .primary').textContent='确认'+(later.checked?'定时':'')+verb
  }
 }
 function due(){
  const end=book.plan.time
  const pending=data.filter(b=>b.plan&&b.plan.time<=end).sort((a,b)=>a.plan.time.localeCompare(b.plan.time))
  confirmAction('模拟时间前进','时间将前进到 '+when(end)+'，届时有 '+pending.length+' 篇文章到期。只会发布各自锁定的版本。','确认模拟',()=>{
   at=end
   for(const b of pending){
    release(b,b.plan.v,b.plan.pin)
    if(b!==book)update(b)
   }
   changed('已模拟发布第 '+book.live.id+' 版。'+(needs(book)?'后续修改仍在草稿箱。':''))
  })
 }
 function syncPanel(){
  const b=book,v=current(b)
  panel('多端同步','以下操作仅在本页模拟。最近同步成功的是第 '+b.synced.id+' 版。'+(b.offline?'新改动只留在当前设备。':'另一台设备可以从这里继续写。'))
  if(b.offline)opt('重试同步',()=>{b.offline=false;b.synced=v;changed('第 '+v.id+' 版已模拟同步。')},'primary')
  else{
   opt('模拟用手机续写',()=>edit(b,true,'手机'))
   opt('模拟断网',()=>{b.offline=true;changed('已模拟断网。修改后可在「多端同步」重试。')})
  }
  opt('模拟两端修改冲突',()=>{
   const other={...payload(b.synced),body:b.synced.body+'\n\n手机补记：回家路上，想起还有一处细节没写。'}
   panel('两份修改都保留','选一份继续写，另一份保留在历史版本里。公开版和定时安排不受影响。')
   for(const [label,a] of [['电脑 · 第 '+v.id+' 版',v],['手机 · 基于第 '+b.synced.id+' 版',other]]){
    const end=a.body.trim().split(/\n+/).at(-1)||''
    const excerpt=end.length>62?'…'+end.slice(-60):end
    options.insertAdjacentHTML('beforeend','<div class="choice"><strong>'+label+'</strong><small>'+text(a.title)+'</small><p>'+text(excerpt)+'</p></div>')
   }
   opt('继续用电脑版',()=>resolve(false),'primary')
   opt('继续用手机版',()=>resolve(true),'')
   function resolve(phone){
    b.offline=false
    log(b,other,'手机 · 保留另一份修改')
    if(!phone)log(b,v,'电脑 · 选为当前稿')
    changed('两份均已保留，当前使用'+(phone?'手机':'电脑')+'版。')
   }
  })
 }
 function more(){
  const b=book
  panel('更多操作')
  opt('多端同步',syncPanel)
  if(b.live){
   opt('查看公开版',()=>view(b.live))
   opt('撤回发布',()=>confirmAction('撤回发布','从首页、写作列表、搜索和当前 RSS 撤下。已有草稿和历史保留，定时任务将取消。读者已下载的副本无法收回。','确认撤回',()=>{
    b.live=null;b.plan=null;b.pinned=false
    onPublish?.(b,false)
    changed('已模拟撤回，文章只在草稿箱可见。')
   },true),'option danger')
  }else{
   opt('移入回收站',()=>confirmAction('移入回收站','文章与历史版本将一起移入回收站，定时安排会取消。','确认移入',()=>{
    b.bin=true;b.plan=null
    changed('已移入回收站，可以恢复为草稿。')
   },true),'option danger')
  }
 }
 function click(e){
  const btn=e.target.closest('button')
  if(!btn)return
  const d=btn.dataset
  if('tab' in d){tab=Number(d.tab);book=null;render();return}
  if('book' in d){book=data[d.book];root.classList.add('deep');render();return}
  if('view' in d){view(book.versions[d.view]);return}
  if('restore' in d){
   const v=book.versions[d.restore]
   confirmAction('恢复第 '+v.id+' 版','恢复后生成第 '+(book.versions.length+1)+' 版草稿。当前稿仍在历史版本里，公开内容和定时安排不变。','恢复为新草稿',()=>{
    log(book,v,'恢复自第 '+v.id+' 版')
    changed('已恢复为新草稿，尚未发布。')
   });return
  }
  const commands={
   leave:()=>{
    root.remove();root=null
    document.body.classList.remove('publishing')
    for(const el of document.querySelectorAll('body>header,#studio'))el.inert=false
    leave()
   },
   theme:()=>document.documentElement.classList.toggle('night'),
   new:()=>edit(null,true),
   list:()=>{root.classList.remove('deep');render()},
   write:()=>edit(book,true),peek:()=>view(current(book)),post:()=>publish(),
   close:()=>dialog.close(),more,sync:syncPanel,due,reschedule:()=>publish(true),
   cancel:()=>confirmAction('取消定时','保留草稿和已发布的内容，原定时间不再自动发布。','确认取消定时',()=>{book.plan=null;changed('已取消定时。')}),
   revive:()=>{book.bin=false;changed('已恢复为草稿，未重新发布。')}
  }
  commands[d.do]?.()
 }
 return {open,edit,data}
}
