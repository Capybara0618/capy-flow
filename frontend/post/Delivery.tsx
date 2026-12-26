import {useEffect,useRef,useState} from 'react'
import {createRetryKey,post,PostalError,reason,save,until,type Card,type Ticket} from './api'
import {Postcard} from './Postcard'

function Copy({label,url}:{label:string;url:string}) {
  const [status,show]=useState('')
  return <div>
    <label>{label}<input readOnly value={url} onFocus={event=>event.target.select()}/></label>
    <div className="post-actions">
      <button className="post-link" onClick={async()=>{
        try { await navigator.clipboard.writeText(url); show('已复制') }
        catch { show('请选中上方链接，手动复制') }
      }}>复制{label}</button>
      <small role="status">{status}</small>
    </div>
  </div>
}

export function Delivery({card,edit,again}:{card:Card;edit:()=>void;again:()=>void}) {
  const [email,setEmail]=useState('')
  const [notify,setNotify]=useState('')
  const [enabled,enable]=useState(false)
  const [mail,setMail]=useState(false)
  const [confirm,check]=useState(false)
  const [ticket,setTicket]=useState<Ticket|null>(null)
  const [status,show]=useState('')
  const [busy,setBusy]=useState(false)
  const [retry,setRetry]=useState(false)
  const [unconfirmed,setUnconfirmed]=useState(false)
  const attempt=useRef<string|null>(null)
  const submitting=useRef(false)
  useEffect(()=>{
    post<{mail:boolean}>('options').then(data=>enable(data.mail)).catch(()=>enable(false))
  },[])
  async function submit() {
    if(submitting.current) return
    submitting.current=true
    setBusy(true)
    show('')
    let keys=ticket
    try {
      if(!keys) {
        attempt.current??=createRetryKey()
        keys=await post<Ticket>('create',{card,notification:notify.trim(),retryKey:attempt.current})
        setTicket(keys)
        attempt.current=null
        setUnconfirmed(false)
      }
      if (mail) {
        setRetry(true)
        const result=await post<{status:string}>('mail',{open:keys.open,receipt:keys.receipt,address:email.trim()})
        setRetry(result.status!=='accepted')
        show(result.status==='accepted'?'已提交邮件服务，尚未确认送达。':
          result.status==='limited'?'请间隔 30 秒再试，每封信最多提交 3 次。也可直接分享链接。':
          '邮件未能提交。请分享拆信链接，或稍后重试。')
      }
    } catch(error) {
      if(!keys) {
        // Once the first response is missing, a transient denial of the retry
        // says nothing about that original request. Keep its key until 410.
        const uncertain=!(error instanceof PostalError)||error.status>=500||error.status===408||
          (unconfirmed&&error.status!==410)
        setUnconfirmed(uncertain)
        if(!uncertain) attempt.current=null
        if(error instanceof PostalError&&error.status===410) {
          show('原会话或信件已失效，无法取回原凭条。重新生成会创建一封新信。')
          return
        }
        if(unconfirmed&&error instanceof PostalError) {
          show(error.status===429?'重试过于频繁，请稍后在本页取回凭条。':'暂未取回凭条，请稍后在本页重试。')
          return
        }
      }
      show(reason(error))
    } finally {submitting.current=false;setBusy(false)}
  }
  const open=ticket?location.origin+'/post/open/#'+ticket.open:''
  const inbox=ticket?location.origin+'/post/inbox/#'+ticket.receipt:''
  return <section className="post-send">
    <div>
      <Postcard card={card} actions stamped={!!ticket}/>
      <small>存图在这台设备上完成，图片不带回信入口。</small>
    </div>
    <div className={'post-panel'+(ticket?' post-receipt':'')} aria-busy={busy}>
      {ticket?<><h2>收好取信凭条</h2>
        <p>只把拆信链接发给朋友。凭条可以查看回信和撤回原信，请自己保管。</p>
        <Copy label="拆信链接" url={open}/>
        <Copy label="取信凭条" url={inbox}/>
        <small>有效至 {until(ticket.expires)}。离开前请先保存凭条。</small>
        <div className="post-actions">
          <button className="post-solid" onClick={()=>save(new Blob(['水豚邮局 · 私人凭条\n'+inbox+'\n有效至 '+until(ticket.expires)],
            {type:'text/plain;charset=utf-8'}),'水豚邮局-取信凭条.txt')}>保存凭条</button>
          <a href={inbox} target="_blank" rel="noreferrer">去取信 ↗</a>
        </div>
        {retry&&<button className="post-link" disabled={busy} onClick={submit}>重试邮件</button>}
        <button className="post-link" disabled={busy} onClick={again}>再写一张</button>
      </>:<>
        <h2>寄给朋友</h2>
        {unconfirmed?<><p>还没收到凭条。请保持本页打开，重试只会为这封信生成一份凭条。</p>
          <button className="post-solid" disabled={busy} onClick={submit}>重试取回凭条</button>
        </>:confirm?<><p>寄到 {email}</p>
          {notify&&<p>回信通知发到 {notify}</p>}
          <p>邮件只含拆信入口。请核对地址，确认对方愿意收信。</p>
          <div className="post-actions">
            <button className="post-solid" disabled={busy} onClick={submit}>确认寄出</button>
            <button disabled={busy} onClick={()=>check(false)}>修改地址</button>
          </div>
        </>:<form onSubmit={e=>{e.preventDefault(); if(mail) check(true); else void submit()}}>
          <div className="post-actions">
            <button type="button" className="post-tab" aria-pressed={!mail} disabled={busy} onClick={()=>setMail(false)}>分享链接</button>
            <button type="button" className="post-tab" aria-pressed={mail} disabled={!enabled||busy} onClick={()=>setMail(true)}>寄到邮箱</button>
          </div>
          {!enabled&&<small>邮件服务未开启，仍可保存图片或分享链接。</small>}
          {enabled&&mail&&<label>收件邮箱<input type="email" disabled={busy} required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>}
          {enabled&&<label>回信通知邮箱（选填）<input type="email" disabled={busy} maxLength={254} value={notify} placeholder="收到回复后提醒你" onChange={e=>setNotify(e.target.value)}/></label>}
          <p>持有链接的人都能读信，第一封回信会送到凭条里。原信、回信和凭条一起保留 90 天，可提前撤回。</p>
          <div className="post-actions">
            <button className="post-solid" disabled={busy}>{mail?'核对地址':'生成拆信链接'}</button>
            <button type="button" className="post-link" disabled={busy} onClick={edit}>返回修改</button>
          </div>
        </form>}
      </>}
      <p role="status">{busy?'正在处理…':status}</p>
    </div>
  </section>
}
