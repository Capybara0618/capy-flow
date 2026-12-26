import {useEffect, useMemo, useRef, useState} from 'react'
import {useRouter} from 'next/router'
import type {GetServerSideProps} from 'next'
import Link from 'next/link'
import {chinaTime,momentPath,social} from '../../social/model'
import {Meta,Modal,Close} from '../../reader/ui'
import {getPublic} from '../../reader/server'
import {storyPath,type Summary} from '../../reader/model'
import {Manager,skies,type Sky,type Tape,type Track,type Catalog} from '../../listen/Catalog'
import {playable,usePlayer,Transport} from '../../listen/Player'

type Props={collection:Catalog,reviews:Summary[],unavailable:boolean}
export const getServerSideProps:GetServerSideProps<Props> = async ({res})=>{
  const [tracks,tapes,posts]=await Promise.all([
    getPublic<Track[]>('tracks',res).catch(()=>null), getPublic<Tape[]>('tapes',res).catch(()=>null),
    getPublic<Summary[]>('articles',res).catch(()=>null)
  ])
  if(!tracks||!tapes)res.statusCode=503
  return {props:{collection:{tracks:tracks||[],tapes:tapes||[]},reviews:(posts||[]).filter(p=>p.category==='review'),
    unavailable:!tracks||!tapes}}
}
const tabs={recent:'最近在听',album:'专辑',tapes:'歌单',artist:'歌手',review:'乐评豚',stars:'我的收藏',queue:'播放队列'}
type Tab=keyof typeof tabs
const spots={sky:'窗户',light:'落地灯',pet:'水豚',tapes:'磁带架',deck:'随身听',album:'黑胶唱片',artist:'歌手海报'}
type Spot=keyof typeof spots
const roomKey='capy.listening.room.v1'
const savedKey='capy.listening.favourites.v1'
const asList=<T,>(items:(T|undefined)[])=>items.filter((x):x is T=>x!==undefined)
const firstScene={sky:'room' as Sky,light:true,tape:'',tab:'recent' as Tab}
type Memory = {id:string;text:string;publishedAt:string}
function SongMoments({id}:{id:string}) {
  const [rows,setRows]=useState<Memory[]>([])
  useEffect(()=>{
    let live=true
    social<Memory[]>('/api/public/tracks/'+encodeURIComponent(id)+'/moments')
      .then(data=>{if(live)setRows(data)}).catch(()=>{})
    return ()=>{live=false}
  },[id])
  return rows.length?<nav className="song-memories" aria-label="用了这首歌的碎片">
    <strong>那天在听</strong>
    {rows.map(m=><Link key={m.id} href={momentPath(m.id)} prefetch={false}>
      <time dateTime={m.publishedAt}>{chinaTime(m.publishedAt).slice(0,10)}</time>
      <span>{m.text||'打开这组照片'}</span>
    </Link>)}
  </nav>:null
}
function groupTracks(items:Track[],by:'album'|'artist'){
  const groups=new Map<string,Track[]>()
  for(const item of items)if(item[by]){
    const key=item[by]
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(item)
  }
  return Array.from(groups)
}

function Outside({song}:{song:Track}) {
  return song.url?<a className="listen-outside" href={song.url} target="_blank" rel="noopener noreferrer">
    {song.url.includes('/playlist?')?'去网易云听歌单':'去网易云听'} ↗</a>:<small>暂时无法收听</small>
}
export default function Room({collection,reviews,unavailable}:Props) {
  const router=useRouter()
  const p=usePlayer()
  const engaged=p.playing||p.pending
  const state=p.error?'播放失败':p.pending?'正在缓冲':p.playing?'正在播放':p.active?'已暂停':'今日推荐'
  const [catalog,update]=useState(collection)
  const {tracks,tapes}=catalog
  const [session,setSession]=useState('')
  const [scene,setScene]=useState(firstScene)
  const {sky,light,tab}=scene
  const [stars,save]=useState<string[]>([])
  const [hint,mark]=useState(false)
  const [whisper,say]=useState('')
  const [overlay,show]=useState<'sky'|'tapes'|'manage'|null>(null)
  // The address is the source of truth for a note, including back/forward.
  const selected=typeof router.query.track==='string'?router.query.track:''
  const panel=selected?'note':overlay
  const fromShelf=useRef('')
  const [ready,start]=useState(false)
  const [warning,warn]=useState('')
  const [copied,report]=useState('')
  const timeout=useRef<number|undefined>(undefined)
  const tape=tapes.find(t=>t.id===scene.tape)
  const indexed=useMemo(()=>new Map(tracks.map(t=>[t.id,t])),[tracks])
  const groups=useMemo(()=>tab==='album'||tab==='artist'?groupTracks(tracks,tab):[],[tracks,tab])
  const pick=(id:string)=>indexed.get(id)
  const playing=pick(p.current)
  const featured=pick('sun')
  const list=tape?asList(tape.items.map(pick)):tracks
  const note=pick(selected)
  useEffect(()=>{
    const watch=new IntersectionObserver(entries=>{
      for(const entry of entries)entry.target.toggleAttribute('data-away',!entry.isIntersecting)
    })
    document.querySelectorAll('.listen-scene,.listen-disc').forEach(el=>watch.observe(el))
    return ()=>watch.disconnect()
  },[featured,tab])
  function toggleStar(id:string){
    const next=stars.includes(id)?stars.filter(i=>i!==id):[id,...stars]
    save(next)
    try{localStorage.setItem(savedKey,JSON.stringify(next))}catch{warn('此浏览器无法保存收藏，离开页面后会丢失。')}
  }
  useEffect(()=>{
    try{
      const saved=JSON.parse(sessionStorage.getItem(roomKey)||'null')
      if(saved && Object.hasOwn(skies,saved.sky) && Object.hasOwn(tabs,saved.tab) &&
        typeof saved.light==='boolean' && typeof saved.tape==='string')setScene(saved)
      const likes=JSON.parse(localStorage.getItem(savedKey)||'[]')
      if(Array.isArray(likes))save(likes.filter(x=>typeof x==='string'))
    }catch{}
    start(true)
    return ()=>window.clearTimeout(timeout.current)
  },[])
  useEffect(()=>{
    if(ready)try{sessionStorage.setItem(roomKey,JSON.stringify(scene))}catch{}
  },[ready,scene])
  useEffect(()=>{
    let alive=true
    fetch('/api/session',{cache:'no-store'}).then(r=>r.json()).then(data=>{
      if(!alive)return
      if(data.authenticated){setSession(data.csrf);if(router.query.manage==='1')show('manage')}
      else if(router.query.manage==='1')warn('只有登录后的作者可以管理歌单。')
    }).catch(()=>{if(alive && router.query.manage==='1')warn('作者信息暂时无法获取。')})
    return ()=>{alive=false}
  },[router.query.manage])
  useEffect(()=>{
    report('')
    if(selected)show(null)
  },[selected])
  const close=()=>{
    show(null)
    if(!selected)return
    if(fromShelf.current===selected){
      fromShelf.current=''
      router.back()
      return
    }
    const query={...router.query}
    delete query.track
    void router.replace({pathname:router.pathname,query},undefined,{shallow:true,scroll:false})
  }
  function go(next:Tab,selectedTape?:Tape){
    close()
    setScene(s=>({...s,tab:next,...(selectedTape && selectedTape.id!==s.tape?
      {tape:selectedTape.id,sky:selectedTape.sky,light:selectedTape.light}:{})}))
    requestAnimationFrame(()=>document.getElementById('music-shelf')?.focus())
  }
  function details(id:string){
    fromShelf.current=id
    void router.push({pathname:router.pathname,query:{...router.query,track:id}},undefined,{shallow:true,scroll:false})
  }
  async function copyTrack(id:string){
    const link=new URL('/listen/?track='+encodeURIComponent(id),location.origin).href
    try {await navigator.clipboard.writeText(link);report('已复制单曲链接。')}
    catch {report(link)}
  }
  function act(name:Spot){
    switch(name){
      case 'sky':show('sky');break
      case 'light':setScene({...scene,light:!light});break
      case 'pet':
        say(p.playing?'嘘，听到这一段了吗？':'往里坐，沙发还有空。')
        window.clearTimeout(timeout.current)
        timeout.current=window.setTimeout(()=>say(''),3200)
        break
      case 'deck':details(p.current);break
      case 'tapes':show('tapes');break
      default:go(name)
    }
  }
  function rows(items:Track[]){
    const local=items.map(t=>t.id).filter(playable)
    return items.map(t=><div className="listen-row" key={t.id}
      data-current={p.active&&p.current===t.id} data-playing={p.playing&&p.current===t.id}>
      <button className="listen-track" onClick={()=>details(t.id)}>
        <span className="listen-cover" aria-hidden="true" data-cover={t.id}/>
        <span><strong>{t.title}</strong><small>{t.artist} · {p.active&&p.current===t.id?state:t.local?'站内原声':'站外推荐'}</small></span>
      </button>
      <button className="listen-star" aria-label={'收藏 '+t.title} aria-pressed={stars.includes(t.id)}
        onClick={()=>toggleStar(t.id)}>{stars.includes(t.id)?'♥':'♡'}</button>
      {playable(t.id)?<button className="listen-text" aria-label={(engaged && p.current===t.id?'暂停 ':'播放 ')+t.title}
        onClick={()=>{
          if(!playable(t.id))return
          if(engaged && p.current===t.id)p.toggle()
          else p.start(t.id,local)
        }}>{engaged && p.current===t.id?'暂停':'播放'}</button>:<Outside song={t}/>}
    </div>)
  }
  function tapeButtons(){
    return <div className="listen-tapes">
      {tapes.map(t=><button key={t.id} data-sky={t.sky} aria-pressed={t.id===tape?.id}
        onClick={()=>go('tapes',t)}>
        <span>{t.title}</span><small>{skies[t.sky]} · {t.items.length} 首</small>
      </button>)}
      {!tapes.length && <p>磁带架上暂时没有歌单。</p>}
    </div>
  }
  function shelf(){
    switch(tab) {
      case 'recent':return rows(tracks)
      case 'album': case 'artist':return groups.map(([value,items])=>
        <section key={value}><h3>{value}</h3>{rows(items)}</section>)
      case 'review':return reviews.length?reviews.map(r=>
        <Link className="listen-row" href={storyPath(r.slug)} key={r.slug}>{r.title} ↗</Link>):<p>还没有发表乐评。</p>
      case 'stars':{
        const liked=asList(stars.map(pick))
        return <><p>{liked.length?'收藏保存在此浏览器中。':'点歌名旁的空心爱心，收藏喜欢的音乐。'}</p>{rows(liked)}</>
      }
      case 'queue':return <><p>只播放站内曲目，播到最后一首自动停止。</p>{rows(asList(p.queue.map(pick)))}</>
      case 'tapes':return <>{tapeButtons()}
        {tape && <><h3>{tape.title}</h3>{list.length?rows(list):<p>歌单中的曲目已撤下。</p>}</>}</>
    }
  }
  return <main className="listen-room">
    <Meta title="听歌房" description="来椰猪之家的沙发上坐坐，挑一盘磁带，听听 Capy Flow 的原声。"/>
    <div className="listen-heading">
      <h1 tabIndex={-1} id="music-start">听歌房<i/></h1>
      <button className="listen-text" onClick={()=>go(tab)}>音乐收藏馆 ↓</button>
      <div className="listen-actions">
        <button onClick={()=>act('sky')} aria-label={'切换窗景，当前'+skies[sky]}>{skies[sky]} ﹀</button>
        <button onClick={()=>act('light')} aria-pressed={light}>{light?'关灯':'开灯'}</button>
        <button onClick={()=>mark(!hint)} aria-pressed={hint}>{hint?'隐藏标记':'标出物件'}</button>
      </div>
    </div>
    <div className="listen-stage">
    <section className="listen-scene" aria-label="沙发上的水豚听歌房" data-sky={sky} data-light={light}
      data-playing={p.playing} data-marked={hint}>
      <div key={sky+String(light)} className="listen-air" aria-hidden="true"/>
      {(Object.keys(spots) as Spot[]).map(k=>
        <button className={'listen-hotspot ls-'+k} key={k} onClick={()=>act(k)} aria-label={spots[k]}>
          <span>{spots[k]}</span>
        </button>)}
      {whisper && <span role="status" className="listen-bubble">{whisper}</span>}
    </section>
    <div className="listen-shortcuts">
      {(['tapes','album','artist'] as const).map(k=>
        <button key={k} onClick={()=>act(k)}>{spots[k]}</button>)}
    </div>
    <section className="listen-inline listen-current" aria-label="房间随身听" data-playing={p.playing}>
      <button className="listen-track" onClick={()=>details(p.current)}>
        <span className="listen-cover" aria-hidden="true" data-cover={p.current}/>
        <span><small>{state} · Capy Flow</small>
          <strong>{playing?.title||'原声随身听'}</strong></span>
      </button>
      <p>{playing?.note}</p>
      <Transport/>
      <button className="listen-up-next" onClick={()=>go('queue')}>
        <span>播放队列 · {p.queue.indexOf(p.current)+1}/{p.queue.length}</span>
        <span aria-hidden="true">↓</span>
      </button>
    </section>
    </div>
    {unavailable && <p role="alert">音乐收藏馆暂时无法连接，请稍后刷新。</p>}
    {warning && <p role="status">{warning}</p>}
    <section className="listen-library" aria-label="音乐收藏馆">
      <div className="listen-heading">
        <h2>音乐收藏馆</h2>
        <button className="listen-text" onClick={()=>document.getElementById('music-start')?.focus()}>回到房间 ↑</button>
        {session && <button className="listen-text" onClick={()=>show('manage')}>管理音乐</button>}
      </div>
      <div id="music-shelf" className="listen-tabs" role="group" aria-label="收藏分类" tabIndex={-1}>
        {(Object.keys(tabs) as Tab[]).map(key=>
          <button key={key} aria-pressed={key===tab} onClick={()=>go(key)}>{tabs[key]}</button>)}
      </div>
      <div key={tab} className="listen-shelf">{shelf()}</div>
      {featured && (tab==='recent'||tab==='album') && <div className="listen-feature">
        <button className="listen-disc" aria-label="查看精选专辑" onClick={()=>go('album')}
          data-spinning={p.playing && p.current===featured.id}>
          <span className="listen-cover" data-cover="sun"/><i/>
        </button>
        <div><small>精选专辑 · CAPY FLOW</small><h3>{featured.album}</h3>
          <p>楼道里的风带着橘子汽水的味道。这首短短的曲子，留给太阳还没落山的那一会儿。</p>
          <button className="listen-text" onClick={()=>details(featured.id)}>看听歌随记 ↗</button>
        </div>
      </div>}
    </section>
    {panel==='manage' && session && <Manager catalog={catalog} csrf={session} update={update} close={close}/>}
    {panel && panel!=='manage' && <Modal name="listen-popup" label={panel==='sky'?'选择窗景':panel==='tapes'?'挑一盘磁带':'听歌随记'} close={close}>
      <div className="listen-heading">
        <h2>{panel==='sky'?'选择窗景':panel==='tapes'?'挑一盘磁带':'听歌随记'}</h2><Close onClick={close}/>
      </div>
      {panel==='sky' && <div className="listen-skies">{(Object.keys(skies) as Sky[]).map(k=>
        <button key={k} data-sky={k} aria-pressed={sky===k} onClick={()=>{setScene({...scene,sky:k});close()}}>
          {skies[k]}</button>)}</div>}
      {panel==='tapes' && tapeButtons()}
      {panel==='note' && (note?<div className="listen-note">
        <h3>{note.title}</h3><small>{note.artist}{note.album?' · '+note.album:''}</small>
        <p>{note.note}</p>
        <div className="listen-buttons">
          {playable(note.id)?<button className="listen-main-button" onClick={()=>{
            if(playable(note.id)){if(p.current===note.id)p.toggle();else p.start(note.id);close()}
          }}>{p.current===note.id && engaged?'暂停':'站内播放'}</button>:<Outside song={note}/>}
          <button aria-pressed={stars.includes(note.id)} onClick={()=>toggleStar(note.id)}>
            {stars.includes(note.id)?'取消收藏':'收藏这首'}</button>
          {playable(note.id) && note.id!==p.current && <button onClick={()=>{
            if(playable(note.id))p.enqueue(note.id)
          }}>{p.queue.includes(note.id)?'移出队列':'加入队列'}</button>}
          <button onClick={()=>void copyTrack(note.id)}>复制单曲链接</button>
        </div>
        {copied && <p role="status">{copied}</p>}
        <SongMoments key={note.id} id={note.id}/>
      </div>:<p>这条推荐不存在或已撤下。</p>)}
    </Modal>}
  </main>
}
