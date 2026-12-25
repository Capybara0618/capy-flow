// Local article samples. The reader supplies navigation, themes and position memory.
;(()=>{
 const story=new URLSearchParams(location.search).get('story')
 const articles={
  project:{
   title:['挑了六只水豚，','最后选了最困的那只'],kind:'项目记录',date:'2026-10-08',
   content:`
<p>把六张图排在一起，我发现只要它睁着眼，就好像在等我赶紧写点什么。</p>
<figure id="process">
<div class="steps" role="group" aria-label="切换设计阶段">
<button aria-pressed="true">六款初稿</button><button aria-pressed="false">最终造型</button><button aria-pressed="false">听歌分镜</button>
</div>
<button class="zoom" aria-label="放大设计稿"><img src="../phase-01/00-capybaras.png" width="1536" height="1024" alt="六种水豚头像的初稿，从写实到像素画"></button>
<figcaption aria-live="polite">01 / 03　第一轮，先看眼睛和鼻子。</figcaption>
</figure>
<h2 id="eyes" tabindex="-1"><span>01</span>把眼睛闭上</h2>
<p>我把六张图都缩到头像大小。左下角那只最容易认，右下角戴帽子的看起来最有主见。可每次翻回这一页，眼睛总会停在右上角那团毛上。</p>
<p>于是我留了它圆乎乎的身子，又借了左上角那只的长鼻子。最后试着把黑豆一样的眼睛换成两条短弧线。</p>
<p>轮到我想偷懒的时候，它也在偷懒。就它了。</p>
<h2 id="yellow" tabindex="-1"><span>02</span>给它找个座位</h2>
<p>只画半身，耳机线就不知道该往哪儿去。我试过把线甩到画外，又试过让它盘在脚边。直到给它垫了一台黄色随身听，那根线才有了去处。</p>
<p>把正面和侧面摆在一起看，还得检查几个小地方。插口有没有换边？小爪子会不会挡住磁带？从正面看，那两个鼻孔还够不够大？</p>
<h2 id="movement" tabindex="-1"><span>03</span>给动作留点余地</h2>
<p>我最喜欢分镜里最后一格。它抬起爪子扶了一下耳机，眼睛还是闭着的。至于它多久才动这么一下，得等我真在旁边读完一篇长文再决定。</p>
<div class="related"><div><small>实验室 · 设计中</small><strong>Capy Flow 的水豚</strong></div><button id="storyboard">看分镜</button></div>`
  },
  essay:{
   title:['一首歌还没放完，','我决定再走一站'],kind:'生活随笔',date:'2026-11-26',
   content:`
<p>车门打开，耳机里刚好响起间奏。我把手从扶手上松开，又坐了回去。</p>
<p>等我在下一站下车，歌早就放完了。站牌背后有一条小路，绕过两棵大树，竟然就到了河边。</p>
<figure class="film">
<button class="zoom" aria-label="放大河边的照片"><img src="../phase-02/23-street.png" width="1536" height="1024" alt="傍晚的河边小路，骑车的人在树影里远去"></button>
<figcaption><span>沿河走回去的那段路</span><span>17:26</span></figcaption>
</figure>
<p>前面有个人骑得很慢。每经过一棵树，他的影子就断一下，再从下一块光里接起来。</p>
<p>手机震了一下，朋友问我到家没有。我回了句“快了”，然后站在栏杆旁边，看一片树叶在水面上打转。</p>
<p>其实那条路我很熟。每天坐车从桥上过去，只要往左边看一眼就能看见。走在下面才知道，桥底有人拿粉笔画了一排跳房子的格子，最后一格写着一个歪歪扭扭的“家”。</p>
<p>我把耳机摘下来，单脚跳了过去。</p>`
  },
  review:{
   title:['有些说唱，为什么','听起来像在耳边聊天？'],kind:'乐评豚',date:'2026-08-17',
   content:`
<div class="record">
<button class="sleeve zoom" aria-label="放大单曲封套"><img src="12-sleeve.svg" alt="隔壁亮着灯，黄昏的街坊与窗户" width="480" height="480"></button>
<div class="track"><small>单曲 · 2026</small><strong>隔壁亮着灯</strong><span>小椰</span>
<button id="room"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15v-3a9 9 0 0 1 18 0v3M3 13h3a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm18 0h-3a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2z"/></svg>听歌房随记</button></div>
</div>
<p>这首歌我听了好几遍，最后记住的却是两句话中间的一口气。</p>
<p>那口气很短。短到第一次听的时候，我以为是自己开窗，楼下有人刚好走过。</p>
<h2 id="pause" tabindex="-1"><span>01</span>一句话没说完</h2>
<p>第一段里，小椰讲起回家的路。讲到楼道的灯，忽然停了一下。鼓还在往前走，像一个人已经迈上了下一级台阶，才想起还有句话没说。</p>
<p>我把那一小段倒回去，试着自己跟着念。只要把停顿填满，原本像随口提起的事，就听着像在背稿子了。</p>
<h2 id="distance" tabindex="-1"><span>02</span>耳机里隔着多远</h2>
<p>换到音箱上听，我最先注意到的是后面的低音。再戴上耳机，能听见句尾一点轻轻的笑，像是讲这件事的人也觉得自己有点傻。</p>
<p>我喜欢那点笑。它把我从楼道口带进屋里，坐到一张旧沙发上。桌上有两杯水，隔壁还有一户人家亮着灯。</p>
<h2 id="after" tabindex="-1"><span>03</span>听完以后</h2>
<p>写到这里，朋友发来一条语音。开头是两秒钟的风声，接着才问我明天几点出门。</p>
<p>我没有点转文字，又从头听了一遍。</p>`
  }
 }
 if(!Object.hasOwn(articles,story))return
 const $=s=>document.querySelector(s)
 const data=articles[story]
 document.body.dataset.story=story
 document.title=data.title.join('')+' · 黄金椰猪'
 $('h1').innerHTML=data.title.map(s=>'<span>'+s+'</span>').join('')
 $('.info').firstChild.textContent=data.kind
 $('time').dateTime=data.date
 $('time').textContent=data.date.split('-').map((s,i)=>Number(s)+' '+'年月日'[i]).join(' ')
 $('article').innerHTML=data.content
 if(story==='essay'){
  $('#rail').hidden=true
  $('#contents').hidden=true
 }
 if(story==='review'){
  $('.pet').setAttribute('aria-label','抱着随身听的水豚')
  $('#room').onclick=()=>show('隔壁亮着灯','听歌房随记 · 入口预览','小椰 · 单曲。最喜欢第一段里的停顿，像朋友讲到一半，回过头来看了我一眼。曲目和歌手均为虚构示例，未接入音乐服务。')
 }
 const lightbox=document.createElement('dialog')
 lightbox.id='lightbox'
 lightbox.setAttribute('aria-label','大图预览')
 lightbox.innerHTML='<button type="button" aria-label="关闭大图"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><img alt="">'
 document.body.append(lightbox)
 const large=lightbox.querySelector('img')
 function enlarge(src,alt){
  large.src=src
  large.alt=alt
  lightbox.showModal()
 }
 lightbox.onclick=()=>lightbox.close()
 for(const b of document.querySelectorAll('.zoom')){
  b.onclick=()=>enlarge(b.querySelector('img').src,b.querySelector('img').alt)
 }
 if(story==='project'){
  const slides=[
   ['../phase-01/00-capybaras.png','01 / 03　第一轮，先看眼睛和鼻子。','六种水豚头像的初稿，从写实到像素画'],
   ['../phase-02/13-mascot.png','02 / 03　坐上随身听，核对侧面与正面。','戴着耳机坐在黄色随身听上的水豚'],
   ['../phase-02/15-listening.png','03 / 03　抬头、跟拍，再扶一下耳机。','水豚听歌的三格分镜']
  ]
  const steps=[...document.querySelectorAll('.steps button')]
  const picture=$('#process img')
  steps.forEach((step,i)=>step.onclick=()=>{
   for(const other of steps)other.setAttribute('aria-pressed',other===step)
   const [src,caption,alt]=slides[i]
   picture.src=src;picture.alt=alt
   $('#process figcaption').textContent=caption
  })
  $('#storyboard').onclick=()=>enlarge(slides[2][0],slides[2][2])
 }
})()
