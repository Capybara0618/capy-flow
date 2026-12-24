const $=s=>document.querySelector(s)
const sys=matchMedia('(prefers-color-scheme:dark)'),narrow=matchMedia('(max-width:760px)')
const params=new URLSearchParams(location.search)
if(params.has('fonts')){
 for(const [name,weight] of [['Regular','400'],['Medium','500'],['Bold','700']]){
  document.fonts.add(new FontFace('Yuan','url(../tools/ResourceHanRoundedCN-'+name+'.ttf)',{weight}))
 }
}
const popup=$('dialog[aria-labelledby="subject"]'),options=$('#options')
let mode='auto'
try{mode=localStorage.getItem('capy-flow.preview.theme.v1')||'auto'}catch{}
function paint(){
 const night=mode==='dark'||mode==='auto'&&sys.matches
 document.documentElement.classList.toggle('night',night)
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode)
 $('#brand').href='../phase-02/'+(narrow.matches?'31-mobile-':'28-home-')+(night?'night':'day')+'.png'
 $('#search').href='../phase-02/46-search.html'+(night?'#night':'')
 if($('#home'))$('#home').href=$('#brand').href
 if($('#lookup'))$('#lookup').href=$('#search').href
}
function show(title,info,excerpt,menu=false){
 $('#subject').textContent=title
 popup.querySelector('small').textContent=info
 popup.querySelector('p').textContent=excerpt
 if($('#visitRoom'))$('#visitRoom').hidden=title!=='日落大道 · 梁博'
 if($('#visitRoom'))$('#visitRoom').href='38-listening.html?note=river'+(params.has('fonts')?'&fonts':'')
 $('#menuModes').hidden=!menu
 $('#routes').hidden=!menu
 popup.showModal()
}
$('#close').onclick=()=>popup.close()
popup.onclick=e=>{
 const r=popup.getBoundingClientRect()
 if(e.target===popup&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))popup.close()
}
function expand(open,focus=false){
 options.hidden=!open
 $('#theme').setAttribute('aria-expanded',open)
 if(focus)(open?$('#options [aria-pressed=true]'):$('#theme')).focus({preventScroll:true})
}
$('#theme').onclick=()=>expand(options.hidden,true)
for(const btn of document.querySelectorAll('[data-mode]'))btn.onclick=()=>{
 mode=btn.dataset.mode
 try{localStorage.setItem('capy-flow.preview.theme.v1',mode)}catch{}
 paint()
 if(popup.open)popup.close()
 else expand(false,true)
}
for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
 if(!options.contains(e.target)&&!$('#theme').contains(e.target))expand(false)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!options.hidden)expand(false,true)
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();$('#search').click()}
 if(!e.target.dataset.mode||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
 const group=[...e.target.parentElement.children]
 e.preventDefault();group[(group.indexOf(e.target)+(['ArrowUp','ArrowLeft'].includes(e.key)?2:1))%3].focus()
})
sys.onchange=paint
narrow.onchange=()=>{expand(false);paint()}
paint()
$('#menu').onclick=()=>{
 if(narrow.matches)show('探索','黄金椰猪','',true)
 else location.href='../phase-02/35-menu-'+(document.documentElement.classList.contains('night')?'night':'day')+'.svg'
}
const routes={'写作':'01-writing.html','实验室':'21-lab.html','碎片':'33-moments.html','听歌房':'38-listening.html','我':'42-me.html'}
for(const b of document.querySelectorAll('.nav button')){
 const link=document.createElement('a')
 link.href=routes[b.textContent]+(params.has('fonts')?'?fonts':'')
 link.textContent=b.textContent
 $('#routes').append(link)
 if(!b.hasAttribute('aria-current'))b.onclick=()=>location.href=link.href
}
