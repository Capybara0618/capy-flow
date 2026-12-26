import {useState} from 'react'
import {Sheet} from './Controls'
import {chinaDate,dateTime,titleOf,type Command,type Entry,type Operation} from './client'

export type Pending={op:Operation;number?:number;title?:string}
const labels:Record<Operation,string>={
  publish:'发布设置',schedule:'定时发布',reschedule:'更改发布时间',cancel:'取消定时发布',
  withdraw:'撤回发布',trash:'移入回收站',undelete:'恢复为草稿',restore:'恢复为新草稿',pin:'首页置顶'
}

type Props={entry:Entry;pending:Pending;close:()=>void;confirm:(command:Command)=>void;
  busy:boolean;error:string;previous?:Entry}
export default function PublishDialog({entry:a,pending,close,confirm,busy,error,previous}:Props) {
  const [later,setLater]=useState(pending.op==='schedule')
  const [pin,setPin]=useState(pending.op==='pin'?!a.pinned:a.pinned)
  const [time,setTime]=useState(chinaDate(a.publishAt?new Date(a.publishAt):new Date(Date.now()+3600000)))
  const [warning,setWarning]=useState('')
  const op=pending.op==='publish'&&later?'schedule':pending.op
  const publishing=op==='publish'||op==='schedule'
  const timed=op==='schedule'||op==='reschedule'
  const version=pending.number??((op==='reschedule'||op==='cancel')?a.scheduledNo:
    (op==='withdraw'||op==='pin')?a.liveNo:a.draftNo)
  const name=pending.title||((op==='withdraw'||op==='pin')?a.publicTitle:
    (op==='reschedule'||op==='cancel')?a.scheduledTitle:titleOf(a))
  const verb=op==='publish'?(a.liveNo?'确认更新':'确认发布'):op==='schedule'?'确认定时发布':
    op==='pin'?(pin?'确认置顶':'取消置顶'):labels[op]
  const explain:Partial<Record<Operation,string>>={
    cancel:'取消后，这一版仍保留在历史里，当前公开内容不变。',
    withdraw:'文章会从写作列表、搜索、首页和 RSS 中撤下，定时安排同时取消。草稿和历史版本都会保留。',
    trash:'文章会移入回收站，之后可以恢复为草稿。',
    undelete:'恢复后只有作者可见，需要再次确认才能发布。',
    restore:'将这个版本复制成一份新草稿。现有草稿会留在历史里，公开稿和定时安排保持不变。',
    pin:pin?'首页会展示当前公开版本。未发布的改动仍保留在草稿箱。':'取消首页置顶后，文章仍会出现在写作列表中。',
    reschedule:'只更改时间，仍发布已锁定的第 '+a.scheduledNo+' 版。'
  }
  return <Sheet label={pending.op==='pin'&&!pin?'取消首页置顶':labels[pending.op]} close={()=>{if(!busy)close()}}>
    <form className="publish-form" onSubmit={e=>{
      e.preventDefault()
      if(busy) return
      const at=new Date(time+':00+08:00')
      if(timed && (!time||!Number.isFinite(at.getTime())||at.getTime()<=Date.now())) {
        setWarning('请选择一个未来的时间。')
        return
      }
      setWarning('')
      confirm({action:op,number:version||undefined,pin,at:timed?at.toISOString():undefined})
    }}>
      <div className="version-card"><small>第 {version} 版</small><strong>{name||'未命名文章'}</strong>
        {publishing && a.liveNo && a.liveNo!==a.draftNo && <small>将替换访客正在阅读的第 {a.liveNo} 版</small>}
      </div>
      {publishing && <fieldset><legend>发布时间</legend>
        <label><input type="radio" name="when" checked={!later} onChange={()=>setLater(false)}/>立即发布</label>
        <label><input type="radio" name="when" checked={later} onChange={()=>setLater(true)}/>定时发布</label>
      </fieldset>}
      {explain[op] && <p>{explain[op]}</p>}
      {timed && <label>发布时间（北京时间）<input type="datetime-local" value={time} required
        onChange={e=>{setTime(e.target.value);setWarning('')}}/></label>}
      {op==='schedule' && <p>锁定第 {a.draftNo} 版。之后的改动会留在草稿箱。到点时若服务已关闭，将在下次启动后补发。</p>}
      {op==='cancel' && a.publishAt && <p>原定于 {dateTime(a.publishAt)} 发布。</p>}
      {publishing && <label className="check"><input type="checkbox" checked={pin}
        onChange={e=>setPin(e.target.checked)}/>在首页置顶</label>}
      {pin && previous && previous.id!==a.id && (publishing||op==='pin') &&
        <p>将替换当前置顶的《{previous.publicTitle}》。</p>}
      {publishing && <p className="local-tip">{process.env.NEXT_PUBLIC_SITE_URL ? "确认后将发布到椰猪之家，所有访客可读。" : "只在预览环境发布，不会上传公网。"}</p>}
      {(warning||error) && <p className="warning" role="alert">{warning||error}</p>}
      <div className="actions end"><button type="button" className="pill" onClick={close} disabled={busy}>返回</button>
        <button disabled={busy} className={'pill '+(op==='withdraw'||op==='trash'?'danger':'primary')}>
          {busy?'处理中…':verb}</button></div>
    </form>
  </Sheet>
}
