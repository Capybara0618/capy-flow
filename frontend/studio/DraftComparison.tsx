import {categories} from '../reader/model'
import type {Detail,Draft} from './client'

export default function DraftComparison({local,current}:{local:Draft;current:Detail}) {
  const server=current.draft
  const bodies=[Array.from(local.body),Array.from(server.body)]
  let first=0,line=1
  while (first<bodies[0].length && bodies[0][first]===bodies[1][first]) {
    if (bodies[0][first]==='\n') line++
    first++
  }
  const equal=local.body===server.body
  const start=Math.max(0,first-36)
  return <>
    <p>{equal?'两份正文相同。':'正文从第 '+line+' 行开始有差异。'}</p>
    <div className="conflict-versions">
      {[local,server].map((copy,index)=>{
        const body=bodies[index]
        return <div key={index}>
          <small>{index?'服务器当前稿 · 第 '+current.entry.draftNo+' 版':'本页内容'}　·　{body.length} 字</small>
          <strong>{copy.title||'未命名文章'}</strong>
          {!equal && <p>{start>0?'…':''}{body.slice(start,first).join('')}
            <mark>{body[first]==='\n'?'↵':body[first]===' '?'空格':body[first]??'文末'}</mark>
            {body.slice(first+1,first+81).join('')}{body.length>first+81?'…':''}</p>}
          {local.category!==server.category && <small>分类　{categories[copy.category]}</small>}
          {local.excerpt!==server.excerpt && <small>摘要　{copy.excerpt||'未填写'}</small>}
          {local.tags!==server.tags && <small>标签　{copy.tags||'未填写'}</small>}
          <details><summary>查看{index?'服务器':'本页'}全文</summary>
            <p tabIndex={0}>{copy.body||'正文为空'}</p>
          </details>
        </div>
      })}
    </div>
  </>
}
