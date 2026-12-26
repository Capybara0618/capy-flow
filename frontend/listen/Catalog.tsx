import {useState, type FormEvent} from 'react'
import {Close, Modal} from '../reader/ui'

export const skies={room:'晴夜',dusk:'黄昏',rain:'雨夜',sun:'午后'}
export type Sky=keyof typeof skies
export type Track={id:string,title:string,artist:string,album:string,note:string,url:string,local:boolean}
export type Tape={id:string,title:string,sky:Sky,light:boolean,items:string[]}
export type Catalog={tracks:Track[],tapes:Tape[]}

const blankTrack:Track={id:'',title:'',artist:'',album:'',note:'',url:'',local:false}
const blankTape:Tape={id:'',title:'',sky:'room',light:true,items:[]}
const fields=[
  ['title','名称',90],['artist','歌手或创建者',90],['album','专辑',90],['note','听歌随记',320],
  ['url','网易云音乐单曲或歌单链接',1024]
] as const

export function Manager({catalog,csrf,update,close}: {
  catalog:Catalog,csrf:string,update:(data:Catalog)=>void,close:()=>void
}) {
  const [form,setForm]=useState<'tracks'|'tapes'>('tracks')
  const [track,setTrack]=useState(blankTrack)
  const [tape,setTape]=useState(blankTape)
  const [message,say]=useState('')
  const [busy,setBusy]=useState(false)
  const [confirm,ask]=useState(false)
  const editing= form==='tracks'?track:tape
  function clear() {setTrack(blankTrack);setTape(blankTape);ask(false);say('')}
  async function submit(event:FormEvent,remove=false) {
    event.preventDefault()
    if(busy)return
    setBusy(true);say('')
    try{
      const response=await fetch('/api/owner/'+form+(remove?'/'+editing.id:''),{
        method:remove?'DELETE':'POST',headers:{'X-CSRF-TOKEN':csrf,'Content-Type':'application/json'},
        body:remove?undefined:JSON.stringify(editing),signal:AbortSignal.timeout(12000)
      })
      if(!response.ok){
        say(response.status===422?(await response.json()).message:
          response.status===401||response.status===403?'登录已过期，请回工作台重新登录。':'无法保存，请刷新后重试。')
        return
      }
      const data=await response.json()
      let tapes=catalog.tapes
      if(form==='tracks' && remove)tapes=tapes.map(t=>({...t,items:t.items.filter(i=>i!==editing.id)}))
      update({...catalog,tapes,[form]:data})
      clear();say(remove?'已撤下。':'已保存，访客现在可以看到了。')
    }catch{say('连接中断，请刷新确认是否已保存。')}
    finally{setBusy(false)}
  }
  return <Modal name="listen-manager" label="管理音乐" close={close}>
    <div className="listen-heading"><h2>管理音乐</h2><Close onClick={close}/></div>
    <form onSubmit={e=>submit(e)}>
      <fieldset disabled={busy}>
        <div className="listen-tabs">
          <button type="button" aria-pressed={form==='tracks'} onClick={()=>{clear();setForm('tracks')}}>外链与随记</button>
          <button type="button" aria-pressed={form==='tapes'} onClick={()=>{clear();setForm('tapes')}}>场景歌单</button>
        </div>
        {form==='tracks'?<>
          <label>选择条目<select value={track.id} onChange={e=>{
            clear();setTrack(catalog.tracks.find(t=>t.id===e.target.value)||blankTrack)
          }}>
            <option value="">新增外链或随记</option>
            {catalog.tracks.filter(t=>!t.local).map(t=><option key={t.id} value={t.id}>{t.title} · {t.artist}</option>)}
          </select></label>
          {fields.map(([field,label,max])=><label key={field}>{label}
            <input value={track[field]} maxLength={max} required={field==='title'||field==='artist'}
              type={field==='url'?'url':'text'} placeholder={field==='url'?'可留空，显示暂时无法收听':''}
              onChange={e=>setTrack({...track,[field]:e.target.value})}/>
          </label>)}
          <small>仅展示分享链接，不下载站外音频。保存后会去除多余的分享参数。</small>
        </>:<>
          <label>选择歌单<select value={tape.id} onChange={e=>{
            clear();setTape(catalog.tapes.find(t=>t.id===e.target.value)||blankTape)
          }}>
            <option value="">新增歌单</option>
            {catalog.tapes.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}
          </select></label>
          <label>歌单名称<input value={tape.title} required maxLength={60}
            onChange={e=>setTape({...tape,title:e.target.value})}/></label>
          <label>默认窗景<select value={tape.sky} onChange={e=>setTape({...tape,sky:e.target.value as Sky})}>
            {Object.entries(skies).map(([k,v])=><option value={k} key={k}>{v}</option>)}
          </select></label>
          <label className="listen-checkbox"><input type="checkbox" checked={tape.light}
            onChange={e=>setTape({...tape,light:e.target.checked})}/>默认开灯</label>
          <strong>按播放顺序勾选曲目</strong>
          {catalog.tracks.map(t=><label key={t.id} className="listen-checkbox">
            <input type="checkbox" checked={tape.items.includes(t.id)} onChange={e=>setTape({...tape,
              items:e.target.checked?[...tape.items,t.id]:tape.items.filter(id=>id!==t.id)})}/>
            {tape.items.includes(t.id)?(tape.items.indexOf(t.id)+1)+' · ':''}{t.title}
          </label>)}
        </>}
        <p role="status">{message}</p>
        <div className="listen-buttons">
          <button type="submit" className="listen-main-button">保存并公开</button>
          {editing.id && <button type="button" onClick={e=>confirm?void submit(e,true):ask(true)}>
            {confirm?'确认撤下':'撤下'}
          </button>}
        </div>
      </fieldset>
    </form>
  </Modal>
}
