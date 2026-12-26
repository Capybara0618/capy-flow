import {useEffect,useRef,useState,type RefObject} from 'react'
import {api} from '../studio/client'
import {raster} from '../studio/format'
import {Sheet} from '../studio/Controls'
import {chinaTime,failure,mediaPath,momentPath,social,type Media,type SavedMoment,type Track} from './model'
import Photos from './Photos'

type Draft=Pick<SavedMoment,'id'|'stamp'|'body'|'home'|'songId'|'media'|'descriptions'|'publishedAt'>
const fresh=():Draft=>({id:'',stamp:0,body:'',home:false,songId:null,media:[],publishedAt:null})
const endpoint='/api/owner/moments'
export default function Compose({dirty}:{dirty:RefObject<boolean>}) {
  const [draft,setDraft]=useState<Draft>(fresh)
  const [items,setItems]=useState<SavedMoment[]>([])
  const [tracks,setTracks]=useState<Track[]>([])
  const [library,setLibrary]=useState<Media[]>()
  const [failed,setFailed]=useState<File[]>([])
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [preview,setPreview]=useState(false)
  const [published,publish]=useState('')
  const file=useRef<HTMLInputElement>(null)
  const field=useRef<HTMLTextAreaElement>(null)
  const valid=!!(draft.body.trim()||draft.media.length)
  const track=tracks.find(t=>t.id===draft.songId)
  function load(){
    social<SavedMoment[]>(endpoint).then(setItems).catch(e=>setNotice(failure(e)))
    social<Track[]>('/api/public/tracks').then(setTracks).catch(()=>setNotice('暂时无法加载配歌。'))
  }
  useEffect(load,[])
  function patch(partial:Partial<Draft>){
    dirty.current=true;setNotice('');publish('')
    setDraft(d=>({...d,...partial}))
  }
  function edit(next:Draft){
    if(dirty.current&&!confirm('当前内容还没有保存。确定放弃本页改动吗？'))return
    setFailed([]);dirty.current=false;setDraft(next);setNotice('');publish('')
    field.current?.focus()
  }
  function move(from:number,to:number){
    const media=draft.media.slice()
    media.splice(to,0,...media.splice(from,1))
    patch({media})
  }
  function remove(id:string){
    const descriptions={...draft.descriptions}
    delete descriptions[id]
    patch({media:draft.media.filter(k=>k!==id),descriptions})
  }
  async function upload(files:File[]){
    if(!files.length||busy)return
    if(files.length+draft.media.length>9){setNotice('一条碎片最多选 9 张照片。');return}
    setBusy(true);dirty.current=true
    const trouble:File[]=[]
    const media=draft.media.slice()
    for(const f of files){
      setNotice('正在处理第 '+(files.indexOf(f)+1)+' 张照片…')
      try{
        const {url}=await api.upload(await raster(f))
        media.push(url.split('/').pop()!)
      }catch{trouble.push(f)}
    }
    patch({media})
    setFailed(trouble);setBusy(false)
    if(trouble.length)setNotice('部分照片上传失败，请检查网络、图片格式和大小。')
  }
  async function save(action:'publish'|'draft'|'withdraw',item:Draft=draft){
    if(busy)return
    if(action==='withdraw'&&!confirm('撤回后将转为草稿，访客将看不到这条碎片和下方的评论。确定撤回吗？'))return
    if(action==='draft'&&failed.length&&!confirm('未上传成功的照片不会存入草稿，仍要保存吗？'))return
    setBusy(true);setNotice('')
    try{
      const id=item.id||crypto.randomUUID()
      if(!item.id)setDraft(d=>({...d,id}))
      await social(endpoint+'/'+id,{action,stamp:item.stamp,body:item.body,media:item.media,
        descriptions:item.descriptions,home:item.home,songId:item.songId})
      if(action!=='withdraw'||item.id===draft.id){
        setDraft(fresh());setFailed([]);dirty.current=false
      }
      publish(action==='publish'?id:'')
      setNotice(action==='publish'?'碎片已发表。':action==='draft'?'已保存草稿。':'已撤回，保留为草稿。')
      load()
    }catch(e){setNotice(failure(e))}
    finally{setPreview(false);setBusy(false)}
  }
  return <>
    <div className="cf-row">
      <h2>{draft.publishedAt?'编辑公开碎片':draft.stamp?'继续写草稿':'记下这一刻'}</h2>
      {draft.stamp>0&&<button disabled={busy} onClick={()=>edit(fresh())}>新建碎片</button>}
    </div>
    <textarea aria-label="碎片正文" ref={field} value={draft.body} rows={5} maxLength={3000} disabled={busy}
      onChange={e=>patch({body:e.target.value})} placeholder="写几句话，或选一张照片…"/>
    <div className="cf-row"><small>{draft.body.length} / 3000</small><small>{draft.media.length} / 9 张</small></div>
    {!!draft.media.length&&<small>图片描述供屏幕阅读器朗读，发表后公开。每张可选填 160 字。</small>}
    <div className="cf-queue cf-edit-photos">{draft.media.map((id,i)=>
      <div key={id}>
        <Photos ids={[id]} descriptions={draft.descriptions}/>
        <label className="cf-alt">第 {i+1} 张图片描述
          <input type="text" placeholder="画面里有什么？" disabled={busy} value={draft.descriptions?.[id]||''}
            onChange={event=>patch({descriptions:{...draft.descriptions,
              [id]:Array.from(event.target.value).slice(0,160).join('')}})}/>
        </label>
        <div className="cf-row">
          <button aria-label={'第 '+(i+1)+' 张往前移'} disabled={busy||i===0} onClick={()=>move(i,i-1)}>←</button>
          <button aria-label={'第 '+(i+1)+' 张往后移'} disabled={busy||i===draft.media.length-1} onClick={()=>move(i,i+1)}>→</button>
          <button aria-label={'移除第 '+(i+1)+' 张'} disabled={busy} onClick={()=>remove(id)}>移除</button>
        </div>
      </div>)}</div>
    {!!failed.length&&<div className="cf-row">
      <p className="warning">未上传　{failed.map(f=>f.name).join('、')}</p>
      <button onClick={()=>upload(failed)} disabled={busy}>仅重试失败照片</button>
      <button onClick={()=>setFailed([])} disabled={busy}>移除失败照片</button>
    </div>}
    <input type="file" ref={file} multiple accept="image/png,image/jpeg,image/webp" hidden
      onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';void upload(files)}}/>
    <div className="cf-row cf-tools">
      <button className="pill" disabled={busy||!!failed.length||draft.media.length>=9} onClick={()=>file.current?.click()}>选照片</button>
      <button className="pill" disabled={busy||draft.media.length>=9||!!failed.length} onClick={async()=>{
        try{setLibrary((await social<Media[]>('/api/owner/media')).filter(m=>!m.recycled&&!draft.media.includes(m.id)))}
        catch(e){setNotice(failure(e))}
      }}>从媒体库选</button>
    </div>
    {library&&<Sheet label="选择照片" close={()=>setLibrary(undefined)}>
      {!library.length&&<p>还没有可选照片。</p>}
      <div className="cf-queue">{library.map(m=><button key={m.id} onClick={()=>{
        patch({media:[...draft.media,m.id]});setLibrary(undefined)
      }}><img loading="lazy" alt={'添加照片 '+m.id.slice(0,8)} src={mediaPath(m.id)}/></button>)}</div>
    </Sheet>}
    <label>配歌<select value={draft.songId||''} disabled={busy} onChange={e=>patch({songId:e.target.value||null})}>
      <option value="">不配歌</option>
      {draft.songId&&!track&&<option value={draft.songId}>原配歌暂不可用</option>}
      {tracks.map(t=><option key={t.id} value={t.id}>{t.title} · {t.artist}</option>)}
    </select></label>
    <label><input type="checkbox" checked={draft.home} disabled={busy} onChange={e=>patch({home:e.target.checked})}/>在首页展示</label>
    <small>首页选取最新一条勾选的公开碎片。发表后，所有访客都能在碎片栏目看到。</small>
    <div className="cf-row cf-save">
      {!draft.publishedAt&&<button className="pill" disabled={busy||!valid} onClick={()=>save('draft')}>存草稿</button>}
      <button className="pill primary" disabled={busy||!valid||!!failed.length} onClick={()=>setPreview(true)}>
        {draft.publishedAt?'预览更新':'预览并发表'}
      </button>
    </div>
    <p role="status">{notice} {published&&<a href={momentPath(published)}>查看这条碎片 ↗</a>}</p>
    {preview&&<Sheet label="公开，所有访客可见" close={()=>{if(!busy)setPreview(false)}}>
      <p className="cf-body">{draft.body}</p><Photos ids={draft.media} descriptions={draft.descriptions}/>
      {draft.media.map((id,i)=>draft.descriptions?.[id]?.trim()&&
        <p className="cf-alt-preview" key={id}>第 {i+1} 张　{draft.descriptions[id].trim()}</p>)}
      {track&&<p>♫ {track.title} · {track.artist}</p>}
      <p>{draft.home?'参与首页展示，首张照片作为封面。':'仅展示在碎片栏目和分享链接中。'}</p>
      <div className="cf-row">
        <button onClick={()=>setPreview(false)} disabled={busy}>继续编辑</button>
        <button className="pill primary" onClick={()=>save('publish')} disabled={busy}>
          {draft.publishedAt?'确认更新':'确认发表'}</button>
      </div>
    </Sheet>}
    <section className="cf-records">
      <h2>我的碎片 <small>{items.length}</small></h2>
      {!items.length&&<p>还没有保存的碎片。</p>}
      {items.map(m=><div className="cf-record" key={m.id}>
        <div><small>{m.publishedAt?chinaTime(m.publishedAt):'草稿'} {m.home?' · 首页展示':''}</small>
          <p>{Array.from(m.body).slice(0,80).join('')||m.media.length+' 张照片'}</p></div>
        <div className="cf-row">
          {m.publishedAt&&<a href={momentPath(m.id)}>查看</a>}
          <button disabled={busy} onClick={()=>edit(m)}>{m.publishedAt?'编辑':'继续写'}</button>
          {m.publishedAt&&<button disabled={busy||(m.id===draft.id&&dirty.current)} onClick={()=>save('withdraw',m)}>撤回</button>}
        </div>
      </div>)}
    </section>
  </>
}
