import {useEffect,useState} from 'react'
import {Meta} from '../../reader/ui'
import {post,reason,until,type Card} from '../../post/api'

type Report={id:string;reply:boolean;card:Card;reported:string}
export default function Reports() {
  const [rows,show]=useState<Report[]>([])
  const [status,tell]=useState('正在读取举报…')
  const [busy,wait]=useState(false)
  async function refresh() {
    try {
      const reports=await post<Report[]>('reports')
      show(reports);tell(reports.length?'':'暂时没有待处理的举报。')
    } catch {show([]);tell('请先在工作台登录，再回来刷新。')}
  }
  useEffect(()=>{
    void refresh()
    const clear=()=>show([])
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)void refresh()}
    window.addEventListener('pagehide',clear)
    window.addEventListener('pageshow',restore)
    return ()=>{window.removeEventListener('pagehide',clear);window.removeEventListener('pageshow',restore)}
  },[])
  async function review({id,reply}:Report,remove:boolean) {
    if(remove&&!window.confirm('删除原信与回信并立即停用两个链接？此操作无法撤销。'))return
    wait(true)
    try {await post('reports',{id,reply,remove});await refresh()}
    catch(error){show([]);tell(reason(error))}
    finally {wait(false)}
  }
  return <main className="postal">
    <Meta title="邮局举报" description="仅限作者处理"/>
    <div className="post-lead"><a href="/studio/">← 工作台</a><h1>邮局举报<i/></h1></div>
    <p role="status">{status}</p>
    {rows.map(row=><section key={row.id+row.reply} className="post-report">
      <small>{until(row.reported)} · {row.reply?'回信':'原信'} · {row.card.pose}</small>
      <h2>{row.card.sender} → {row.card.recipient}</h2>
      <p>{row.card.message}</p>
      <div className="post-actions">
        <button className="post-solid" disabled={busy} onClick={()=>review(row,false)}>保留并结案</button>
        <button disabled={busy} onClick={()=>review(row,true)}>删除这组信件</button>
      </div>
    </section>)}
  </main>
}
