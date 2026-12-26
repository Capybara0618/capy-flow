import type {GetServerSideProps} from 'next'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import {useRouter} from 'next/router'
import {Welcome} from '../components/Welcome'
import {useState} from 'react'
import Home from '../components/Home'
import {getPublic} from '../reader/server'
import {categories,storyPath,type Summary} from '../reader/model'
import {HomeDeck,playable,usePlayer} from '../listen/Player'
import type {Track} from '../listen/Catalog'
import {mediaPath,momentPath,chinaTime,type Moment} from '../social/model'
import {Postcard} from '../post/Postcard'
import {Poses} from '../post/Compose'
import {initial} from '../post/api'

const Mascot=dynamic(()=>import('../components/Mascot'),{ssr:false})

type Props = {stories:Summary[]; pinned:string|null; moment:Moment|null; record:Track|null; incomplete:boolean}

export const getServerSideProps: GetServerSideProps<Props> = async ({res}) => {
  // A slow optional feed must not hold the welcome screen for the full
  // article timeout. Keep completed sections and expose an in-place retry.
  const [list, picks, moments, tracks] = await Promise.all([
    getPublic<Summary[]>('articles',res,1800).catch(()=>null),
    getPublic<Summary[]>('pick',res,1800).catch(()=>null),
    getPublic<Moment[]>('moments',res,1800).catch(()=>null),
    getPublic<Track[]>('tracks',res,1800).catch(()=>null)
  ])
  const pinned=picks?.[0]?.slug ?? null
  const articles=list || []
  const stories=[...articles.filter(a=>a.slug===pinned),...articles.filter(a=>a.slug!==pinned)].slice(0,3)
  const moment=moments?.find(item=>item.home)??null
  const record=tracks?.find(t=>t.id===moment?.songId)??tracks?.find(t=>playable(t.id))??null
  return {props: {stories,pinned,moment,record,incomplete:!list||!picks||!moments||!tracks}}
}

function Invitation() {
  const [card,change]=useState({...initial,sender:'黄金椰猪'})
  return <section className="front-mail" data-scene="">
    <div className="front-heading"><h2>正在做</h2><Link prefetch={false} href="/lab/">去实验室</Link></div>
    <div className="mail-invite">
      <div className="mail-caption">
        <small>互动作品　/　01</small>
        <h3>水豚邮局</h3>
        <p>挑一只水豚，写句想说的话。<br/>把明信片寄给朋友，等一封回信。</p>
      </div>
      <div className="mail-stage" data-scene="envelope">
        <Postcard card={card} change={change}/>
        <div className="mail-pocket" aria-hidden="true"><span>CAPY POST</span></div>
      </div>
      <div className="mail-choices">
        <Poses card={card} change={change}/>
        <Link prefetch={false} className="post-solid" href={'/post/?pose='+encodeURIComponent(card.pose)}>写明信片<span aria-hidden="true"> →</span></Link>
      </div>
    </div>
  </section>
}

function Record({track,paired}:{track:Track;paired:boolean}) {
  const p=usePlayer()
  const id=track.id
  const playing=id===p.current && p.playing
  const action=playing||id===p.current&&p.pending?'暂停':'播放'
  const sleeve=<>
    <span className="vinyl" aria-hidden="true"><i/></span>
    <span className={'front-cover cover-'+(playable(id)?id:'guest')} aria-hidden="true">
      {!playable(id)&&<b>{track.title}</b>}
      <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20"/><path d={!playable(id)?'M12 27L26 13M12 13H26V27':action==='播放'?'M16 12L28 20L16 28Z':'M15 13H18V27H15Z M22 13H25V27H22Z'}/></svg>
    </span>
  </>
  return <section className="front-record" data-scene="sleeve" data-spin={playing}>
    <h2>{paired?'那天在听':'听一首歌'}</h2>
    {playable(id)?
      <button className="front-album" aria-label={action+'《'+track.title+'》'} onClick={()=>id===p.current?p.toggle():p.start(id)}>{sleeve}</button>:
      <Link prefetch={false} className="front-album" aria-label={'查看《'+track.title+'》听歌随记'} href={'/listen/?track='+encodeURIComponent(id)}>{sleeve}</Link>}
    <div className="front-song"><h3>{track.title}</h3><small>{track.artist}</small></div>
    {track.note&&<p>{track.note}</p>}
    <Link prefetch={false} className="front-link" href="/listen/">去听歌房</Link>
  </section>
}

function Goodnight() {
  const [taps,tap]=useState(0)
  const responses=['今天就到这儿，豚先睡了。','嗯？再睡五分钟。','嘘，梦里在放歌呢。','呼……呼……']
  return <div className="front-end" data-scene="">
    <button className="nap" aria-label="轻轻叫醒水豚" onClick={()=>tap(n=>n+1)}>
      <span className="sleeping" key={taps} aria-hidden="true"/>
      <span className="snore" aria-hidden="true">z</span>
    </button>
    <p aria-live="polite" key={'nap-'+taps}>{responses[taps%responses.length]}</p>
    <Link prefetch={false} className="front-link" href="/me/">认识黄金椰猪</Link>
    <button className="front-link" onClick={()=>{
      document.querySelector<HTMLElement>('header .brand')?.focus({preventScroll:true})
      window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
    }}>回到顶部 ↑</button>
  </div>
}

function RetryFeeds(){
  const router=useRouter()
  const [busy,setBusy]=useState(false)
  async function retry(){
    setBusy(true)
    try {await router.replace(router.asPath,undefined,{scroll:false})}
    catch { /* Keep the last usable sections and the retry button. */ }
    finally {setBusy(false)}
  }
  return <div className="front-retry">
    <span role="status">{busy?'正在重新加载…':'部分内容没加载出来，你可以先听歌或写明信片。'}</span>
    <button type="button" onClick={retry} disabled={busy}>重试</button>
  </div>
}

export default function StudioHome({stories,pinned,moment,record,incomplete}: Props) {
  return <Home mascot={<><Welcome/><Mascot/></>}>
    <HomeDeck/>
    <div className="discover">
      <button className="down-cue" aria-label="往下逛" onClick={()=>{
        const target=document.querySelector<HTMLElement>('.discover section')
        target?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
        target?.querySelector('a')?.focus({preventScroll:true})
      }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></button>
      {incomplete&&<RetryFeeds/>}
      {stories.length>0 && <section className="front-stories" data-scene="">
        <div className="front-heading"><h2>文章选读</h2><Link prefetch={false} href="/writing/">全部写作</Link></div>
        {stories.map((story,i)=><Link prefetch={false} href={storyPath(story.slug)} className="front-story" key={story.slug}>
          <span className="front-number" aria-hidden="true">0{i+1}</span>
          <strong>{story.slug===pinned&&<span className="sr">置顶文章 </span>}<span>{story.title}</span></strong>
          <small>{categories[story.category]}</small><span className="front-arrow" aria-hidden="true">↗</span>
        </Link>)}
      </section>}
      <Invitation/>
      {(moment||record)&&<div className="front-pair">
        {moment&&<section className="front-moment" data-scene="">
          <div className="front-heading"><h2>最近的碎片</h2><Link prefetch={false} href="/moments/">全部碎片</Link></div>
          <Link prefetch={false} href={momentPath(moment.id)} className="front-photo">
            {moment.media.length>0&&<span><img src={mediaPath(moment.media[0])} loading="lazy" decoding="async" alt="这条碎片的配图"/></span>}
            <div><p>{moment.body}</p><time dateTime={moment.publishedAt}>{chinaTime(moment.publishedAt).slice(0,10).replaceAll('-','.')}</time></div>
          </Link>
        </section>}
        {record&&<Record track={record} paired={moment?.songId===record.id}/>}
      </div>}
      <Goodnight/>
    </div>
  </Home>
}
