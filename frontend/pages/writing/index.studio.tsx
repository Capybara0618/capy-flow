import {useEffect, useState} from 'react'
import type {GetServerSideProps} from 'next'
import {getPublic} from '../../reader/server'
import {asFilter, categories, listing, storyPath, type Filter, type Summary} from '../../reader/model'
import {useBookmarks} from '../../reader/Bookmarks'
import {remember, restore, source} from '../../reader/return'
import {Icon, Meta, Title} from '../../reader/ui'

export const getServerSideProps:GetServerSideProps = async ({res})=>{
  const entries = await getPublic<Summary[]>('articles',res).catch(()=>null)
  if (!entries) res.statusCode=503
  return {props:{entries:entries||[],unavailable:!entries}}
}

export default function Writing({entries,unavailable}: {entries:Summary[],unavailable:boolean}) {
  const marks=useBookmarks(entries)
  const progress=new Map(marks.map(m=>[m.slug,m.percent]))
  const [filter, setFilter] = useState<Filter>('all')
  const [back, setBack] = useState('')
  useEffect(()=>{
    const read = ()=>{
      const query = new URLSearchParams(location.search)
      setFilter(asFilter(query.get('category')))
      setBack(query.get('back') || '')
    }
    read()
    window.addEventListener('popstate', read)
    return ()=>window.removeEventListener('popstate',read)
  },[])
  useEffect(()=>{
    if (!back) return
    const id = requestAnimationFrame(()=>{
      restore(filter, back)
      history.replaceState(history.state, '', listing(filter))
      setBack('')
    })
    return ()=>cancelAnimationFrame(id)
  },[back,filter])
  const rows = entries.filter(e=>filter==='all'||e.category===filter)
  const years = Array.from(new Set(rows.map(e=>e.date.slice(0,4))))
  return <main className="archive">
    <Meta title="写作" description="椰猪之家的技术学习、项目记录、生活随笔和乐评豚。"/>
    <section className="archive-lead" aria-label="写作与分类">
      <div className="archive-title">
        <h1>写作<i/></h1>
        <a className="rss" href="/reading/feed.xml" target="_blank" rel="noopener" title="在新窗口查看已发布文章的 RSS 源">
          <Icon name="rss"/>RSS 订阅
        </a>
      </div>
      <div className="reading-pet" role="img" aria-label="眼镜搁在头顶，低头翻书的水豚"/>
      <div className="filters requires-js" role="group" aria-label="文章分类">
        {(Object.keys(categories) as Filter[]).map(k=>
          <button key={k} aria-pressed={filter===k} onClick={()=>{
            if (filter===k) return
            setFilter(k)
            history.replaceState(history.state, '', listing(k))
          }}>{categories[k]}</button>
        )}
      </div>
    </section>
    {years.map(year=><section className="year-list" key={year} aria-label={year+' 年'}>
      <h2>{year}</h2>
      <div>
        {rows.filter(e=>e.date.startsWith(year)).map(e=>
          <a className="story-row" id={'row-'+e.slug} key={e.slug} href={storyPath(e.slug)+source(filter,e.slug)}
            onClick={()=>remember(filter,e.slug)}>
            <span className="headline">
              <Title text={e.title}/>
              {progress.has(e.slug)&&<em className="read-again">已读 {progress.get(e.slug)}%</em>}
              {e.excerpt&&<span className="archive-summary">{e.excerpt}</span>}
            </span>
            <span className="when">
              <time dateTime={e.date}>{e.date.slice(5).replace('-','.')}</time>
              {filter==='all' && <span>{categories[e.category]}</span>}
            </span>
          </a>
        )}
      </div>
    </section>)}
    {!rows.length && <p className="empty-archive">{unavailable?'暂时连不上文章服务，请稍后刷新。':filter==='all'?'第一篇文章还在路上。':'这个分类还没有文章。'}</p>}
    <div className="archive-bottom">
      <span role="status">{categories[filter]} · {rows.length} 篇{!process.env.NEXT_PUBLIC_SITE_URL && <span className="local-note">　仅预览可见</span>}</span>
      <button onClick={()=>{scrollTo(0,0);document.querySelector<HTMLElement>('.filters [aria-pressed="true"]')?.focus({preventScroll:true})}}>回到顶部</button>
    </div>
  </main>
}
