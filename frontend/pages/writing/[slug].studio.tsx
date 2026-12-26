import type {GetServerSideProps} from 'next'
import Article, {type StoryView} from '../../reader/Article'
import {getPublic} from '../../reader/server'

export const getServerSideProps:GetServerSideProps = async ({params,res})=>{
  const slug=String(params?.slug||'')
  if (!/^p-[0-9a-f-]{36}$/.test(slug)) return {notFound:true}
  try {
    const data=await getPublic<StoryView>('articles/'+slug,res)
    if (!data) return {notFound:true}
    return {props:{data}}
  } catch {
    res.statusCode=503
    return {props:{data:null}}
  }
}

export default function Read({data}:{data:StoryView|null}) {
  if (data) return <Article {...data}/>
  return <main className="missing"><h1>暂时连不上文章服务</h1>
    <p>请稍后再试，或<a href="/writing/">返回写作列表</a>。</p></main>
}
