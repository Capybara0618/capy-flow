// Offline review only. No transport, clipboard writes, address storage or public links.
;(()=>{
 const mail=$('#mail'),scene=$('#postalScene'),sample=$('#mailSample')
 const paths={
  image:'M3 4h18v16H3z M3 17l6-6 5 5 3-3 4 4 M16 8a1.4 1.4 0 1 0 .1 0',
  link:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  mail:'M2 5h20v14H2z M2 6l10 7L22 6',
  check:'M4 12l5 5L20 6'
 }
 const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'
 const btn=(id,label,style='textOnly')=>'<button class="'+style+'" data-action="'+id+'">'+label+'</button>'
 const primary=(id,label)=>btn(id,label,'primary')
 const actions=(...buttons)=>'<div class="postActions">'+buttons.join('')+'</div>'
 const heading=(title,desc='')=>'<h2 tabindex="-1" id="mailTitle">'+title+'</h2>'+(desc?'<p class="introNote">'+desc+'</p>':'')
 const present=small=>'<div class="present mailCard'+(small?' compact':'')+'"></div>'
 const ok='<div class="stampCheck">'+icon('check')+'</div>'
 const notify='<div class="fields"><label>回信通知邮箱（选填）<input id="notifyAddress" type="email" maxlength="254" autocomplete="off" placeholder="不填也可以凭取信凭条查看"></label></div>'
 const invitation='<p class="quiet">在线明信片保留 90 天。持有链接的人都能读卡和回信，请勿公开转发。</p>'
 const art='<button class="postcardArt" data-action="read" aria-label="打开水豚送来的信封"><span class="postCapy"></span><span class="envelope"><span class="flap"></span><span class="seal"></span></span><span class="spark one"></span><span class="spark two"></span><span class="spark three"></span></button>'
 const fields=()=>({to:$('#to').value,from:$('#from').value,body:message.value,pose,greeting})
 function restore(d){
  $('#to').value=d.to;$('#from').value=d.from;message.value=d.body;greeting=d.greeting
  setPose(d.pose);updateCard()
 }
 const snapshot=()=>{
  const card=$('#desk .card').cloneNode(true)
  card.querySelector('.blessing').removeAttribute('aria-live')
  return card
 }
 const makeLetter=()=>({draft:fields(),card:snapshot()})
 let original,reply,draftReply,editing='',saved,screen='',mode='link',address='',notice='',timer,revoked=false,imageBack='choose'
 const cancelWait=()=>{clearTimeout(timer);sample.disabled=false}
 const feedback=(s,bad=false)=>{
  const el=$('#mailFeedback')
  el.classList.toggle('error',bad);el.textContent=s
 }
 function demoCard(draft){
  const previous=fields()
  restore(draft)
  const item=makeLetter()
  restore(previous)
  return item
 }
 function chooseSample(id){
  if(id==='choose'){start();return}
  if(id==='receipt'||id==='failed'||id==='bounce'){
   mode=id==='receipt'?'link':'email'
   if(mode==='email'&&!address)address='ayuan@example.com'
   revoked=false
  }
  if(id==='inbox'&&!reply&&!revoked&&screen!=='receipt'){
   reply=demoCard({to:original.draft.from||'小林',from:original.draft.to||'阿圆',body:'等下次见面，\n一起去晒太阳吧。',pose:4,greeting:0})
  }
  if(id==='address'&&!address)address='ayuan@example.com'
  showScene(id)
 }
 function start(){
  cancelWait()
  original=makeLetter();reply=draftReply=null
  address=notice='';mode='link';revoked=false
  showScene('choose')
 }
 function showScene(id){
  cancelWait()
  if(revoked&&['sealed','read','inbox','empty','replyCheck','receipt','replyDone'].includes(id))id='expired'
  screen=id
  let html='',letter=original
  const back=btn('choose','换种方式')
  switch(id){
   case 'choose':
    html=heading('明信片写好了','留给自己，或是寄给想念的人。')+present()+
     '<div class="routes">'+btn('image',icon('image')+'存图片','route')+btn('link',icon('link')+'分享链接','route')+btn('address',icon('mail')+'寄到邮箱','route')+'</div>'+
     btn('edit','返回修改','textOnly subAction')
    break
   case 'image':
    html=heading('留一张明信片','图片里只有卡片，不带在线回信入口。')+present()+actions(primary('save','保存图片'),btn('share','分享图片'),btn(imageBack,'返回'))
    break
   case 'link':
    html=heading('给朋友一封信','朋友打开链接就能拆信，也可以回你一张明信片。')+present(true)+invitation+notify+actions(primary('create','生成拆信链接'),back)
    break
   case 'address':
    html=heading('寄到朋友的邮箱','邮件只附拆信入口，在线明信片保留 90 天。')+present(true)+
     '<div class="fields"><label>收件邮箱<input id="sendAddress" type="email" maxlength="254" autocomplete="off" placeholder="ayuan@example.com"></label></div>'+notify+
     actions(primary('check','核对地址'),back)
    break
   case 'confirm':
    html=heading('再看一眼，寄给谁')+present(true)+
     '<div class="paperSlip"><small>收件邮箱</small><strong id="recipient"></strong><p id="notified"></p></div>'+invitation+
     actions(primary('send','确认寄出'),btn('address','修改地址'))
    break
   case 'failed':
   case 'bounce':
    html=heading(id==='bounce'?'邮件被退回了':'这次没提交成功',id==='bounce'?'邮件服务退回了这封信。请核对地址，或改用拆信链接。':'连接中断，明信片和地址都还在。')+
     present(true)+'<div class="address"><strong id="recipient"></strong></div>'+
     actions(primary(id==='bounce'?'address':'send',id==='bounce'?'修改地址':'重试'),btn(id==='bounce'?'link':'address',id==='bounce'?'改用链接':'修改地址'))
    break
   case 'receipt':
    html=ok+heading(mode==='email'?'寄信申请已提交':'拆信链接已生成',mode==='email'?'还在等待投递结果，暂时无法确认对方已收到。':'请把拆信链接单独发给朋友。')+
     '<div class="paperSlip"><div class="slipTop"><div><small>给朋友</small><strong id="recipient"></strong></div>'+
     (mode==='email'?'':btn('copy','复制拆信链接'))+'</div>'+
     (mode==='email'?'<p>邮件中只附拆信入口。</p>':'')+
     '<div class="ticket"><div><small>自己保管</small><strong>回信领取凭条</strong></div>'+btn('keep','保存凭条')+'</div>'+
     '<p>原信和回信自生成链接起保留 90 天。凭条请勿转发。</p><p id="notified"></p></div>'+
     actions(primary('sealed','预览朋友拆信'),btn('inbox','凭条取信'))+
     (mode==='email'?btn('bounce','查看退信示例','subAction textOnly'):'')
    break
   case 'sealed':
    html=art+heading('有一封信等你拆','一只水豚，带来了几句想对你说的话。')+actions(primary('read','拆开看看'))
    break
   case 'read':
    html=heading('寄给你的明信片','在线保留 90 天，喜欢的话可以存一张图片。')+present()+actions(primary(reply?'replyDone':'reply',reply?'已回信':'回一封'),btn('image','存图片'))+
     btn('report','举报这封信','subAction textOnly')
    break
   case 'replyCheck':
    letter=draftReply
    html=heading('把这封回信交给水豚','只有原寄件人能凭条取信。回信与原信一起到期。')+present()+
      actions(primary('deliver','确认回信'),btn('reply','返回修改'),btn('read','暂不寄出'))
    break
   case 'replyDone':
    html=ok+heading('回信已放进信箱','原寄件人可以凭自己的取信凭条来读。')+actions(btn('read','再看原信'))+
     '<p class="quiet">离线演示 · 切换到寄件人视角</p>'+actions(primary('inbox','试用凭条取信'))
    break
   case 'inbox':
    letter=reply
    html=heading(reply?'水豚带回了回信':'还没有回信',reply?'原信和回信自生成链接起保留 90 天。':'请在生成链接后的 90 天内凭条取信。')+
     (reply?present():'')+actions(btn('receipt','查看取信凭条'),btn('withdraw','撤回链接','textOnly danger'))
    break
   case 'withdraw':
    html=heading('撤回这封信？','拆信入口和取信凭条将一起失效。已保存的图片无法收回。')+actions(primary('inbox','先保留'),btn('revoke','确认撤回','textOnly danger'))
    break
   case 'report':
    html=heading('举报这封信？','确认后，站主可以查看这封信的内容来处理举报。')+actions(primary('read','返回明信片'),btn('reported','确认举报','textOnly danger'))
    break
   case 'reported':
    html=heading('举报已提交','感谢你的反馈。此处只演示举报结果。')
    break
   case 'expired':
    html=heading('这封信已失效','链接可能过期或已被撤回。请向寄件人索取新链接。')
    break
   default:return
  }
  scene.innerHTML=html+'<div id="mailFeedback" class="feedback" role="status" aria-live="polite"></div>'
  sample.value=({link:'choose',image:'choose',confirm:'address',replyCheck:'read',replyDone:'read',withdraw:'inbox',report:'read',reported:'read'})[id]||id
  if($('#sendAddress'))$('#sendAddress').value=address
  if($('#notifyAddress'))$('#notifyAddress').value=notice
  if($('#recipient'))$('#recipient').textContent=mode==='email'?address:'专属拆信链接'
  if($('#notified'))$('#notified').textContent=notice?'回信通知将发至 '+notice:'未填写邮箱，收到回信时不会发通知。'
  const holder=scene.querySelector('.mailCard')
  if(holder&&letter)holder.append(letter.card.cloneNode(true))
  if(!mail.open)mail.showModal()
  if(holder)fit(holder)
  $('#mailTitle').focus({preventScroll:true})
  mail.scrollTop=0
 }
 function editReply(){
  saved=fields()
  editing='reply'
  restore(draftReply?.draft||{to:original.draft.from||'黄金椰猪',from:original.draft.to,body:'',pose:4,greeting:0})
  $('#composeTitle').textContent='回一封'
  $('#finishCard').textContent='预览回信'
  editor.showModal()
  updateCard()
 }
 function endReply(){
  restore(saved)
  editing=''
  $('#composeTitle').textContent='写明信片'
  $('#finishCard').textContent='写好了'
 }
 $('#finishCard').onclick=()=>{
  if(!message.value.trim()){
   message.setCustomValidity('请写一句话再继续。');message.reportValidity();return
  }
  if(editing==='reply'){
   draftReply=makeLetter()
   editor.close()
   endReply()
   showScene('replyCheck')
  }else{
   editor.close()
   start()
  }
 }
 message.addEventListener('input',()=>message.setCustomValidity(''))
 editor.addEventListener('close',()=>{
  message.setCustomValidity('')
  if(editing==='reply'){
   draftReply=makeLetter()
   endReply()
  }
 })
 function verify(){
  for(const field of scene.querySelectorAll('input')){
   if((field.id==='sendAddress'&&!field.value.trim())||!field.validity.valid){
    feedback('请检查'+(field.id==='sendAddress'?'收件':'通知')+'邮箱地址。',true)
    field.focus();return false
   }
  }
  return true
 }
 function waitForSending(button,id){
  sample.disabled=true
  for(const b of scene.querySelectorAll('button'))b.disabled=true
  button.textContent='提交中…'
  timer=setTimeout(()=>showScene(id),550)
 }
 scene.oninput=e=>{
  if(e.target.id==='sendAddress')address=e.target.value.trim()
  if(e.target.id==='notifyAddress')notice=e.target.value.trim()
  feedback('')
 }
 scene.onclick=e=>{
  const b=e.target.closest('[data-action]')
  if(!b||b.disabled)return
  const action=b.dataset.action
  if(action==='image')imageBack=screen
  if(action==='address')mode='email'
  if(action==='link')mode='link'
  switch(action){
   case 'edit':mail.close();editor.showModal();updateCard();return
   case 'check':if(verify())showScene('confirm');return
   case 'create':if(verify())waitForSending(b,'receipt');return
   case 'send':waitForSending(b,'receipt');return
   case 'reply':editReply();return
   case 'deliver':reply=draftReply;waitForSending(b,'replyDone');return
   case 'revoke':revoked=true;reply=draftReply=null;address=notice='';showScene('expired');return
   case 'copy':feedback('演示链接未复制。点「预览朋友拆信」继续。');return
   case 'keep':feedback('凭条仅在此页演示。点「凭条取信」查看回信。');return
   case 'save':feedback('这是保存预览，未写入相册。');return
   case 'share':feedback('这是分享预览，未向其他应用发送图片。');return
   default:showScene(action)
  }
 }
 $('#leaveMail').onclick=()=>mail.close()
 mail.addEventListener('close',()=>{
  cancelWait()
  address=notice=''
  original=reply=draftReply=null
  scene.replaceChildren()
 })
 sample.onchange=()=>chooseSample(sample.value)
 window.addEventListener('resize',()=>{
  const holder=scene.querySelector('.mailCard')
  if(holder)fit(holder)
 })
 const initial=params.get('mail')
 if(Array.from(sample.options).some(o=>o.value===initial)){
  restore({to:'阿圆',from:'小林',body:'祝你今天，\n也有空晒晒太阳。',pose:2,greeting:0})
  original=makeLetter()
  chooseSample(initial)
  document.fonts.ready.then(()=>{const holder=scene.querySelector('.mailCard');if(holder)fit(holder)})
 }
})()
