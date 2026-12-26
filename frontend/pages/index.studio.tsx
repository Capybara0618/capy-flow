import type {GetServerSideProps} from 'next'
import Link from 'next/link'
import Home from '../components/Home'
import {getPublic} from '../reader/server'
import {categories,storyPath,type Summary} from '../reader/model'
import {HomeDeck} from '../listen/Player'
import {mediaPath,momentPath,chinaTime,type Moment} from '../social/model'

type Props = {stories: Summary[]; pinned: string|null; moment: Moment|null}

export const getServerSideProps: GetServerSideProps<Props> = async ({res}) => {
  const [list, picks, moments] = await Promise.all([
    getPublic<Summary[]>('articles',res).catch(()=>null),
    getPublic<Summary[]>('pick',res).catch(()=>null),
    getPublic<Moment[]>('moments',res).catch(()=>null)
  ])
  const pinned=picks?.[0]?.slug ?? null
  const articles=list || []
  const stories=[...articles.filter(a=>a.slug===pinned),...articles.filter(a=>a.slug!==pinned)].slice(0,3)
  return {props: {stories,pinned,moment:moments?.find(item=>item.home)??null}}
}

export default function StudioHome({stories,pinned,moment}: Props) {
  return <Home>
    <HomeDeck/>
    <div className="discover">
      {stories.length>0 && <section className="front-stories">
        <div className="front-heading"><h2>选读<i/></h2><Link href="/writing/">全部写作 →</Link></div>
        {stories.map(story=><Link href={storyPath(story.slug)} className="front-story" key={story.slug}>
          <small>{story.slug===pinned?'置顶文章':categories[story.category]}</small>
          <strong>{story.title}</strong><time dateTime={story.date}>{story.date.replaceAll('-','.')}</time>
        </Link>)}
      </section>}
      <section className="front-mail">
        <div className="front-heading"><h2>实验室<i/></h2><Link href="/lab/">看作品 →</Link></div>
        <Link href="/post/" className="mail-invite">
          <div className="front-stamp" aria-hidden="true"><span className="nav-character role-1"/></div>
          <div><h3>水豚邮局</h3><p>挑一只水豚，给朋友捎句话。</p><strong>写张明信片 →</strong></div>
        </Link>
      </section>
      {moment && <section>
        <div className="front-heading"><h2>碎片<i/></h2><Link href="/moments/">全部碎片 →</Link></div>
        <Link href={momentPath(moment.id)} className="front-moment">
          <div><small>{chinaTime(moment.publishedAt)}</small><p>{moment.body}</p></div>
          {moment.media.length>0 && <img src={mediaPath(moment.media[0])} loading="lazy" alt="这条碎片的配图"/>}
        </Link>
      </section>}
      <div className="front-end"><div className="sleeping" aria-hidden="true"/>
        <button onClick={()=>{window.scrollTo(0,0);document.querySelector<HTMLElement>('header .brand')?.focus()}}>回到顶部 ↑</button>
      </div>
    </div>
  </Home>
}
