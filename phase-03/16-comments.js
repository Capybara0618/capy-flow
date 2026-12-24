// Isolated review data. No network requests or stored visitor input.
;(()=>{
 const $=s=>document.querySelector(s)
 const story=document.body.dataset.story||'context'
 const params=new URLSearchParams(location.search)
 const pages=[
  ['context','让 AI 读代码，先给它哪些上下文？'],
  ['essay','一首歌还没放完，我决定再走一站'],
  ['project','挑了六只水豚，最后选了最困的那只'],
  ['review','有些说唱，为什么听起来像在耳边聊天？']
 ]
 const i=pages.findIndex(a=>a[0]===story)
 function neighbor(page,caption,cls){
  if(!page)return
  const a=document.createElement('a')
  const to=new URL(location.href)
  to.hash=''
  to.searchParams.set('story',page[0])
  if(params.has('filter')&&!params.has('source'))to.searchParams.set('source',story)
  to.searchParams.delete('preview')
  a.href=to.href
  a.className=cls
  a.innerHTML='<small>'+caption+'</small><span>'+page[1]+'</span>'
  $('#nearby').append(a)
 }
 neighbor(pages[i-1],'较新一篇','newer')
 neighbor(pages[i+1],'较早一篇','older')
 const measure=()=>{
  const bottom=$('article').getBoundingClientRect().bottom
  const top=$('main').getBoundingClientRect().top
  $('main').style.setProperty('--reading-height',Math.max(0,bottom-top-30)+'px')
 }
 const layout=new ResizeObserver(measure)
 layout.observe($('article'));layout.observe($('main'))
 measure()
 const samples={
  context:['你遇到过哪种难复现的问题？','用五个字母举例太直观了。我每次都先贴一大段报错，下次也试试先写两行测试。','可以先把预期结果写下来。我发现光是写这一步，常常就能看出哪里不对。','最后那个把所有页拼回去的测试，我想用在自己的相册上。'],
  project:['六只水豚里，你最喜欢哪一只？','我投 C 一票。耳机和圆鼻子都毛茸茸的，想把它贴在电脑上。','我也没舍得删掉那张。缩小以后，两个鼻孔还是特别显眼。','没想到随身听是为了给耳机线找个去处。现在看它坐得还挺舒服。'],
  essay:['最近有哪一段路，让你想慢慢走完？','我也会为了听完一首歌绕远一点。有次绕进小巷，发现了一家旧书店。','那次你进店了吗？我肯定会在门口先翻两本。','喜欢最后那一句。明天下班想去河边走走。'],
  review:['这首歌里，你最喜欢哪一段？','看到最后，我也想翻出朋友以前发来的语音。','有的语音开头还夹着车站的报站声，听一遍就知道那天去了哪。','我喜欢那种录进去的呼吸声，尤其是戴耳机的时候。']
 }
 const [prompt,first,answer,second]=samples[story]
 const thread=$('#thread'),name=$('#nickname'),text=$('#messageBody'),send=$('#sendComment')
 const notice=$('#notice'),scenario=$('#scenario'),invite=$('#invitation')
 invite.textContent=prompt
 const displayDate=$('time[datetime]').dateTime.slice(5).replace('-','.')
 const count=$('#count')
 let replyTo=null,items=[],busy=false,offline=false,retry=false,clearNotice
 const labels={success:'M7 12l3 3 7-7',error:'M12 7v6m0 4h.01',pending:'M12 6v6l4 2'}
 function feedback(state,msg){
  clearTimeout(clearNotice)
  notice.dataset.state=state
  notice.replaceChildren()
  if(labels[state])notice.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.8"/><path d="'+labels[state]+'"/></svg>'
  notice.append(document.createTextNode(msg))
  if(state==='success')clearNotice=setTimeout(()=>notice.replaceChildren(),3000)
 }
 function idle(){feedback('ready','使用昵称即可留言')}
 function label(){
  send.textContent=busy?'提交中':retry?'重试':replyTo?'发布回复':'发布评论'
 }
 function target(item){
  replyTo=item
  $('#target').hidden=!item
  $('#target span').textContent=item?'回复 '+item.nick:''
  label()
 }
 $('#cancelReply').onclick=()=>{target(null);text.focus()}
 function comment(item,root){
  const row=document.createElement('div')
  row.className='post'
  row.innerHTML='<span aria-hidden="true" class="avatar"></span><div><div class="byline"><strong></strong><time></time></div><p></p><button class="replyLink">回复</button><div class="children"></div></div>'
  row.querySelector('.avatar').classList.add(item.owner?'owner':'a'+item.avatar)
  const title=row.querySelector('strong')
  title.textContent=item.nick
  if(item.owner){
   const tag=document.createElement('span')
   tag.className='ownerMark';tag.textContent='作者';title.after(tag)
  }
  row.querySelector('time').textContent=item.when
  row.querySelector('p').textContent=item.body
  const btn=row.querySelector('.replyLink')
  btn.setAttribute('aria-label','回复 '+item.nick)
  btn.onclick=()=>{
   if(busy)return
   target({nick:item.nick,root:root||item,nested:!!root})
   $('#compose').scrollIntoView({block:'center'})
   text.focus({preventScroll:true})
  }
  for(const child of item.replies||[])row.querySelector('.children').append(comment(child,item))
  return row
 }
 function render(){
  thread.replaceChildren()
  $('#loadError').hidden=!offline
  $('#compose').hidden=offline
  invite.hidden=offline||items.length>0
  count.textContent=offline?'':items.reduce((n,p)=>n+1+p.replies.length,0)
  if(!offline)for(const item of items)thread.append(comment(item))
 }
 function reset(){
  retry=false;target(null);idle()
  offline=scenario.value==='offline'
  items=scenario.value==='empty'?[]:[
   {nick:'柚子',body:first,avatar:4,when:displayDate+'  19:24',replies:[
    {nick:'黄金椰猪',owner:true,body:answer,when:displayDate+'  20:03'}
   ]},
   {nick:'阿川',body:second,avatar:2,when:displayDate+'  18:12',replies:[]}
  ]
  render()
 }
 $('#reloadComments').onclick=()=>{
  const reload=$('#reloadComments')
  reload.disabled=scenario.disabled=true
  reload.textContent='重新加载中'
  setTimeout(()=>{
   scenario.value='normal'
   reload.disabled=scenario.disabled=false;reload.textContent='重新加载'
   reset()
   name.focus({preventScroll:true})
  },550)
 }
 function counter(){$('#leftCount').textContent=text.value.length+' / 500'}
 function clearValidation(){
  if(!retry&&notice.dataset.state==='error')idle()
 }
 name.oninput=clearValidation
 text.oninput=()=>{counter();clearValidation()}
 function freeze(v){
  busy=v;name.readOnly=text.readOnly=v
  send.disabled=scenario.disabled=$('#cancelReply').disabled=v
  for(const b of thread.querySelectorAll('button'))b.disabled=v
  label()
 }
 function post(){
  if(busy||offline)return
  const nick=name.value.trim(),body=text.value.trim()
  if(!nick||!body){
   feedback('error',!nick?'请填写昵称':'请写下评论内容')
   ;(!nick?name:text).focus()
   return
  }
  freeze(true)
  feedback('loading','正在提交…')
  setTimeout(()=>{
   freeze(false)
   if(scenario.value==='failed'&&!retry){
    retry=true;label()
    feedback('error','网络中断，未发出。内容已保留。')
    return
   }
   if(scenario.value==='pending'){
    feedback('pending','已收到，等待审核。')
   }else{
    const avatar=Array.from(nick).reduce((n,c)=>n+c.codePointAt(0),0)%5
    const post={nick,avatar,body:replyTo?.nested?'回复 '+replyTo.nick+'：'+body:body,when:'刚刚',replies:[]}
    if(replyTo)replyTo.root.replies.push(post)
    else items.unshift(post)
    render()
    feedback('success',replyTo?'回复已发布':'评论已发布')
   }
   retry=false;target(null)
   text.value='';counter()
   send.focus({preventScroll:true})
  },780)
 }
 send.onclick=post
 scenario.onchange=()=>{
  reset()
  $('#discussion').scrollIntoView()
 }
 const initial=params.get('preview')
 if([...scenario.options].some(o=>o.value===initial))scenario.value=initial
 reset()
 if(location.hash==='#tail'||location.hash==='#discussion'){
  addEventListener('load',async()=>{
   await document.fonts.ready
   document.getElementById(location.hash.slice(1))?.scrollIntoView()
  },{once:true})
 }
})()
