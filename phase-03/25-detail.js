// Switch samples in place. Only the public work name appears in the URL.
;(()=>{
 const main=$('main'),detail=$('#detail'),lab=$('#lab'),post=$('#postView')
 const isSingle=params.has('single')
 $('#flowEntry').hidden=isSingle
 $('#jump').hidden=$('#works').hidden=lab.querySelectorAll('.entry:not([hidden])').length<2
 const scenes=[
  ['打开首页','黄点在标题末尾，像一句话的句号。'],
  ['开始播放','音乐响起，黄点落到波形上，标出听到的位置。'],
  ['向下阅读','随身听收到底部，黄点跟着进度条一起走。']
 ]
 const tabs=[...document.querySelectorAll('.steps button')]
 const frames=[...document.querySelectorAll('.frame')]
 const viewer=$('#viewer')
 let active=0
 function choose(i){
  if(!scenes[i])return
  active=i
  tabs.forEach((b,n)=>{
   b.setAttribute('aria-pressed',n===i)
   frames[n].classList.toggle('current',n===i)
  })
  $('#sceneText').textContent=scenes[i][1]
  $('#stillTitle').textContent=scenes[i][0]
  $('.still').style.setProperty('--frame-x',getComputedStyle(frames[i]).getPropertyValue('--frame-x'))
  $('.still').setAttribute('aria-label',scenes[i][1])
  $('#position').textContent=(i+1)+' / '+scenes.length
  $('#prev').disabled=i===0
  $('#next').disabled=i===scenes.length-1
 }
 function enlarge(i){choose(i);viewer.showModal()}
 tabs.forEach((b,i)=>{
  b.onclick=()=>choose(i)
  b.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.preventDefault()
   choose((active+(e.key==='ArrowLeft'?2:1))%3)
   tabs[active].focus({preventScroll:true})
  }
  frames[i].onclick=()=>enlarge(i)
 })
 $('#enlarge').onclick=()=>enlarge(active)
 $('#prev').onclick=()=>choose(active-1)
 $('#next').onclick=()=>choose(active+1)
 viewer.onkeydown=e=>{
  if(e.key==='ArrowLeft')choose(active-1)
  if(e.key==='ArrowRight')choose(active+1)
 }
 viewer.onclose=()=>{
  if(!detail.hidden&&!$('#flowView').hidden&&narrow.matches)tabs[active].focus({preventScroll:true})
 }
 function display(focus){
  const flow=location.hash==='#flow'
  const show=flow||location.hash==='#post'
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()
  lab.hidden=show
  detail.hidden=!show
  main.querySelector('footer>span').hidden=show
  $('.returnBottom').hidden=!show
  post.hidden=$('#postNotes').hidden=flow
  $('#flowView').hidden=$('#flowNotes').hidden=!flow
  const target=show&&!flow?post:$('.feature')
  target.append($('#desk'),$('.actions'))
  const name=flow?'Capy Flow':'水豚邮局'
  $('#workName').textContent=name
  $('#summary').textContent=flow?'一颗黄点，从标题的句号变成播放进度点。':'挑一只水豚，替你捎两句想说的话。'
  document.title=(show?name+' · ':'')+'实验室 · 黄金椰猪'
  if(flow)choose(active)
  updateCard()
  if(!focus)return
  const saved=history.state
  const origin=saved?.origin==='featured'?'.openPost':saved?.origin==='post'?'#postEntry':saved?.origin==='flow'?'#flowEntry':null
  const restore=!show&&origin&&(!isSingle||origin==='.openPost')
  scrollTo(0,restore?saved.y:0)
  $(show?'#workName':restore?origin:'.hero h1').focus({preventScroll:true})
 }
 function openWork(id,origin=id){
  history.replaceState({origin,y:scrollY},'',location.href)
  history.pushState({fromLab:true},'','#'+id)
  display(true)
 }
 function back(){
  if(history.state?.fromLab){history.back();return}
  history.replaceState(null,'',location.pathname+location.search)
  display(true)
 }
 $('#postEntry').onclick=()=>openWork('post')
 $('#flowEntry').onclick=()=>openWork('flow')
 $('.openPost').onclick=()=>openWork('post','featured')
 for(const b of document.querySelectorAll('.returnLab'))b.onclick=back
 $('#notesLink').onclick=()=>{$('#notesTitle').focus({preventScroll:true});$('.notes').scrollIntoView()}
 $('#top').onclick=()=>{scrollTo(0,0);$(detail.hidden?'.hero h1':'#workName').focus({preventScroll:true})}
 $('.nav [aria-current]').onclick=()=>detail.hidden?$('#top').click():back()
 window.addEventListener('popstate',()=>display(true))
 display(false)
})()
