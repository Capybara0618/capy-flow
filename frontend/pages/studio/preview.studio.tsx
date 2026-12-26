import Head from 'next/head'
import {useEffect,useState} from 'react'
import Article,{type StoryView} from '../../reader/Article'
import {api,chinaDate,message} from '../../studio/client'

export default function AuthorPreview() {
  const [article,setArticle]=useState<StoryView>()
  const [error,setError]=useState('')
  useEffect(()=>{
    let alive=true
    const params=new URLSearchParams(location.search)
    const id=params.get('id')||''
    const version=Number(params.get('n'))
    async function load() {
      try {
        if (!/^[a-f0-9-]{36}$/.test(id)||!Number.isInteger(version)||version<1) {
          setError('请选择一个有效版本。')
          return
        }
        const [{entry},revision]=await Promise.all([api.detail(id),api.version(id,version)])
        const date=entry.firstPublishedAt || (entry.scheduledNo===version?entry.publishAt:null)
        if(alive) setArticle({
          story:{slug:'preview',title:revision.title,category:revision.category,excerpt:revision.excerpt,
            date:chinaDate(date?new Date(date):new Date()).slice(0,10)},
          body:revision.body,tags:revision.tags,newer:null,older:null
        })
      } catch (e) { if(alive) setError(message(e)) }
    }
    void load()
    const reset=()=>{alive=false;setArticle(undefined);setError('预览已关闭，请重新登录后打开。')}
    const logout=(e:StorageEvent)=>{if(e.key==='capy.studio.logout')reset()}
    window.addEventListener('pagehide',reset)
    window.addEventListener('storage',logout)
    return ()=>{alive=false;window.removeEventListener('pagehide',reset);window.removeEventListener('storage',logout)}
  },[])
  return <>
    <Head><title>作者预览 · Capy Studio</title><meta name="robots" content="noindex,nofollow"/></Head>
    {article?<Article {...article} preview/>:<p role="status" className="preview-info">{error||'正在读取这个版本…'}</p>}
  </>
}
