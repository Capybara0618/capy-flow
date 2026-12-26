import {useCallback,useEffect,useMemo,useRef,useState,type MutableRefObject} from 'react'
import {categories,type Category} from '../reader/model'
import {Icon} from '../reader/ui'
import {parseArticle} from '../reader/markdown'
import {api,empty,message,mustLogin,RequestError,sameDraft,tabOf,type Draft,type Go,type Route} from './client'
import {Mark,Sheet,ThemeButton,Top,Empty,type MarkName} from './Controls'
import Composer,{type ComposerHandle} from './Composer'
import useDraft from './useDraft'
import Preview from './Preview'
import DraftComparison from './DraftComparison'
import {formatBlock,downloadBackup,downloadMarkdown,readBackup,readMarkdown,raster} from './format'

type Props={route:Route;go:Go;dirty:MutableRefObject<boolean>;authNeeded:()=>void}
type Panel='more'|'settings'|'link'|'music'|'import'|'backup'|'replace'|'preview'|'discard'|null
type Incoming=Pick<Draft,'title'|'body'>|Draft
const savedLabels={empty:'新草稿',dirty:'待保存',saving:'保存中…',saved:'已保存',failed:'尚未同步'}
const tools:[string,string,MarkName|string][]=[
  ['heading','小标题','H₂'],['bold','加粗','B'],['quote','引用','quote'],['link','插入链接','link'],
  ['image','插入图片','image'],['code','代码块','code'],['table','插入表格','table'],
  ['formula','插入公式','Σ'],['music','听歌随记','music']
]

export default function Editor({route,go,dirty,authNeeded}:Props) {
  const save=useDraft(route.id,dirty,authNeeded)
  const {draft,head,edit,loaded,state,sync,conflict}=save
  const [source,setSource]=useState(false)
  const [panel,setPanel]=useState<Panel>(route.intent==='import'?'import':null)
  const [showSide,setSide]=useState(true)
  const [warning,setWarning]=useState('')
  const [url,setURL]=useState('')
  const [caption,setCaption]=useState('')
  const [uploaded,setUploaded]=useState<File>()
  const [busy,setBusy]=useState(false)
  const [incoming,setIncoming]=useState<Incoming>()
  const [compare,setCompare]=useState(true)
  const composer=useRef<ComposerHandle>(null)
  const image=useRef<HTMLInputElement>(null)
  const markdown=useRef<HTMLInputElement>(null)
  const backup=useRef<HTMLInputElement>(null)
  const title=useRef<HTMLTextAreaElement>(null)
  const chapters=useMemo(()=>parseArticle(draft.body).chapters,[draft.body])
  const close=()=>{setPanel(null);setWarning('')}
  const status=busy?'正在处理…':savedLabels[state]
  const back=useCallback(async(next:'back'|'preview'|'manage'|'publish')=>{
    if(busy)return
    if(conflict){setCompare(true);return}
    setWarning('')
    setPanel(null)
    const fresh=await sync()
    if(dirty.current)return
    if(!fresh) {
      if(next==='back') go({view:'home'})
      else {setWarning('先写下标题或正文，再预览和管理。');title.current?.focus()}
      return
    }
    const a=fresh.entry
    if(next==='preview')setPanel('preview')
    else if (next==='back'&&!route.id) go({view:'home'})
    else if (next==='publish') go({view:tabOf(a),id:a.id,intent:'publish',
      reviewed:head?.entry.draftNo,stamp:head?.entry.stamp})
    else go({view:tabOf(a),id:a.id})
  },[busy,dirty,sync,go,route.id,conflict,head])

  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if(e.isComposing||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='s')return
      e.preventDefault()
      void sync()
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[sync])
  useEffect(()=>{
    if(!route.id && !route.intent) title.current?.focus()
  },[route.id,route.intent])
  useEffect(()=>{
    const el=title.current
    if(!el)return
    const size=()=>{el.style.height='0px';el.style.height=el.scrollHeight+'px'}
    size()
    window.addEventListener('resize',size)
    return ()=>window.removeEventListener('resize',size)
  },[draft.title,loaded,showSide])
  async function importFile(file:File,restore=false) {
    setBusy(true)
    try {
      const content=restore?await readBackup(file):await readMarkdown(file)
      if(head||!sameDraft(save.value.current,empty)) {
        setIncoming(content)
        setPanel('replace')
      } else applyFile(content)
    }catch(e){setWarning((e as Error).message)}finally{setBusy(false)}
  }
  function applyFile(content:Incoming) {
    composer.current?.reset()
    edit(content,true)
    setIncoming(undefined)
    close()
    setSource(false)
  }
  async function upload(file:File) {
    if(busy)return
    setBusy(true)
    setUploaded(undefined)
    setWarning('')
    try {
      const data=await raster(file)
      const result=await api.upload(data)
      composer.current?.insert({text:'![文章配图]('+result.url+')',block:true})
    } catch(e) {
      if(mustLogin(e)) authNeeded()
      setWarning(e instanceof RequestError?message(e):e instanceof TypeError?'图片上传失败，请重试。':(e as Error).message)
      setUploaded(file)
    } finally {setBusy(false)}
  }

  function format(tool:string) {
    if (!composer.current||busy) return
    setWarning('')
    if(tool==='image')image.current?.click()
    else if(tool==='link'||tool==='music') {
      setCaption(composer.current.selection())
      setURL('')
      setPanel(tool)
    } else formatBlock(composer.current,tool)
  }
  function jump(position:number) {
    setPanel(null)
    requestAnimationFrame(()=>composer.current?.focus(position))
  }
  if (!loaded) return <><Top home={()=>go({view:'home'})}/><Empty message={save.openError||'正在打开草稿…'}>
    {save.openError && <button className="pill" onClick={save.open}>重新读取</button>}
  </Empty></>

  const settings=<div className="settings-panel">
    <div className="settings-fields">
      <label>分类<select value={draft.category} onChange={e=>edit({category:e.target.value as Category})}>
        {Object.entries(categories).filter(([key])=>key!=='all').map(([key,text])=><option value={key} key={key}>{text}</option>)}
      </select></label>
      <label>摘要<textarea rows={4} maxLength={300} placeholder="写一段简短的介绍" value={draft.excerpt}
        onChange={e=>edit({excerpt:e.target.value})}/></label>
      <label>标签<input maxLength={160} value={draft.tags} placeholder="用逗号分隔" onChange={e=>edit({tags:e.target.value})}/></label>
    </div>
    <div className="outline">
      <h2>文章目录</h2>
      {!chapters.length && <small>插入小标题后，这里会显示目录。</small>}
      {chapters.map((c,i)=><button key={c.id} onClick={()=>jump(c.start)}><small>{String(i+1).padStart(2,'0')}</small>{c.title}</button>)}
    </div>
    <p className="aside-foot">{Array.from(draft.body.replace(/\s/g,'')).length} 字
      {head?'　·　第 '+head.entry.draftNo+' 版':''}<br/>草稿仅作者可见，发布前可预览。</p>
  </div>

  return <>
    <div className="studio-top editor-top">
      <button type="button" className="round back-editor" aria-label="保存并返回" onClick={()=>back('back')} disabled={busy}>
        <Icon name="back"/></button>
      <button className="wordmark" onClick={()=>back('back')}><span aria-hidden="true"/>Capy Studio</button>
      <div className="segment" role="group" aria-label="编辑模式">
        <button aria-pressed={!source} onClick={()=>setSource(false)}>可视化</button>
        <button aria-pressed={source} onClick={()=>setSource(true)}>Markdown</button>
      </div>
      <div className="top-right">
        <button className={'save-state '+state} aria-label="保存草稿" title="保存草稿 Ctrl+S" onClick={()=>conflict?setCompare(true):sync()}>
          <span role="status">{status}</span></button>
        <ThemeButton/>
        <button className="round" aria-label="更多编辑操作" onClick={()=>conflict?setCompare(true):setPanel('more')}><Mark name="more"/></button>
        <button className="pill primary" onClick={()=>back('preview')} disabled={busy}>预览</button>
      </div>
    </div>
    <main className={'editor-layout'+(showSide?'':' folded')}>
      <div className="edit-column">
        {save.problem && <div className="service-note" role="alert">{save.problem}
          {conflict?<button onClick={()=>setCompare(true)}>查看并选择</button>:<button onClick={()=>sync()}>重试保存</button>}
          <button onClick={()=>downloadBackup(draft)}>备份完整草稿</button>
          <button onClick={()=>downloadMarkdown(draft)}>导出 Markdown</button>
        </div>}
        {warning&&!panel && <div className="service-note" role="alert">{warning}
          {uploaded && <button onClick={()=>upload(uploaded)}>重试图片</button>}
          <button onClick={()=>setWarning('')}>关闭</button>
        </div>}
        <div className="format-bar" role="group" aria-label="正文排版" inert={!!conflict}>
          {tools.map(([tool,label,icon])=><button key={tool} type="button" title={label} aria-label={label}
            onMouseDown={e=>e.preventDefault()} onClick={()=>format(tool)} disabled={busy}>
            {icon.length<=2?<b>{icon}</b>:<Mark name={icon as MarkName}/>}</button>)}
          {!showSide && <button className="unfold" aria-label="展开文章设置" onClick={()=>setSide(true)}><Mark name="side"/></button>}
        </div>
        {head?.entry.scheduledNo && <p className="editing-note">已锁定第 {head.entry.scheduledNo} 版。后续修改将保留在草稿箱。</p>}
        <label className="title-field"><span className="sr">文章标题</span><textarea rows={1} aria-label="文章标题" ref={title} readOnly={!!conflict}
          placeholder="文章标题" value={draft.title} maxLength={120} onChange={e=>edit({title:e.target.value.replace(/\r?\n/g,' ')})}
          onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();composer.current?.focus(0)}}}/></label>
        <div inert={!!conflict}><Composer body={draft.body} source={source} change={body=>edit({body})}
          upload={upload} handle={composer} format={format}/></div>
        <input ref={image} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="选择图片"
          onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void upload(file)}}/>
        <input ref={markdown} type="file" accept=".md,.markdown,.txt" hidden aria-label="选择 Markdown 文件"
          onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void importFile(file)}}/>
        <input ref={backup} type="file" accept=".json" hidden aria-label="选择草稿备份"
          onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void importFile(file,true)}}/>
      </div>
      {showSide && <aside className="edit-side" inert={!!conflict}>
        <div className="settings-title"><h2>文章设置</h2>
          <button className="round" aria-label="收起文章设置" onClick={()=>setSide(false)}><Mark name="side"/></button></div>
        {settings}
      </aside>}
    </main>
    {panel==='more' && <Sheet label="更多编辑操作" close={close}>
      <div className="operation-menu">
        <button onClick={()=>{close();void sync()}}>保存草稿</button>
        <button onClick={()=>{if(innerWidth<940)setPanel('settings');else{setSide(!showSide);close()}}}>
          {typeof window!=='undefined'&&innerWidth>=940?(showSide?'收起文章设置':'展开文章设置'):'文章设置'}</button>
        <button onClick={()=>back('manage')}>版本与发布</button>
        <button onClick={()=>setPanel('import')}><Mark name="upload"/>导入 Markdown</button>
        <button onClick={()=>{downloadMarkdown(draft);close()}}><Mark name="download"/>导出 Markdown</button>
        <button onClick={()=>{downloadBackup(draft);close()}}><Mark name="download"/>备份完整草稿</button>
        <button onClick={()=>setPanel('backup')}><Mark name="upload"/>恢复草稿备份</button>
        <small>Markdown 只保存标题和正文。完整备份另含分类、摘要和标签。图片仅保留引用，请妥善保管备份文件。</small>
        {save.problem && <button className="warning" onClick={()=>setPanel('discard')}>放弃未同步内容</button>}
      </div>
    </Sheet>}
    {panel==='settings' && <Sheet label="文章设置" close={close}>{settings}</Sheet>}
    {panel==='discard' && <Sheet label="放弃未同步内容" close={close}>
      <p>尚未同步的修改将会丢失。请先把完整草稿备份到设备上。</p>
      <button className="pill" onClick={()=>downloadBackup(draft)}>备份完整草稿</button>
      <div className="actions end"><button className="pill" onClick={close}>继续编辑</button>
        <button className="pill danger" onClick={()=>go({view:'home'})}>确认离开</button></div>
    </Sheet>}
    {panel==='import' && <Sheet label="导入 Markdown" close={close}>
      <p>选择 UTF-8 编码的 .md 或 .txt 文件。图片引用会保留，本地图片请另行上传。</p>
      {warning && <p role="alert" className="warning">{warning}</p>}
      <div className="actions end"><button className="pill" onClick={close}>返回</button>
        <button className="pill primary" onClick={()=>markdown.current?.click()}>选择文件</button></div>
    </Sheet>}
    {panel==='backup' && <Sheet label="恢复草稿备份" close={close}>
      <p>选择工作台导出的 .capy.json 文件，恢复标题、正文、分类、摘要和标签。备份中的图片仍引用原站文件。</p>
      {warning && <p role="alert" className="warning">{warning}</p>}
      <div className="actions end"><button className="pill" onClick={close}>返回</button>
        <button className="pill primary" disabled={busy} onClick={()=>backup.current?.click()}>选择备份</button></div>
    </Sheet>}
    {panel==='replace' && incoming && <Sheet label="替换当前草稿内容" close={close}>
      <p>原稿会先保存到历史版本。导入《{incoming.title||'未命名文章'}》将替换当前标题和正文，
        {'category' in incoming?'同时替换分类、摘要和标签。':'分类、摘要和标签保持不变。'}</p>
      <div className="actions end"><button className="pill" onClick={close}>返回</button>
        <button className="pill primary" onClick={async()=>{
          close();await sync();if(!dirty.current)applyFile(incoming)
        }}>确认导入</button></div>
    </Sheet>}
    {(panel==='link'||panel==='music') && <Sheet label={panel==='link'?'插入链接':'听歌随记'} close={close}>
      <form className="link-form" onSubmit={e=>{
        e.preventDefault()
        let parsed:URL
        try {
          parsed=new URL(url)
          if(!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password) throw Error()
        }catch {setWarning('请填写以 https:// 或 http:// 开头的完整链接。');return}
        const text=caption.trim().replace(/[[\]\\]/g,'\\$&').replace(/\n/g,' ')
        const href=parsed.href.replace(/\(/g,'%28').replace(/\)/g,'%29')
        close()
        requestAnimationFrame(()=>composer.current?.insert({text:(panel==='music'?'> 正在听 · ':'')+
          '['+(text||parsed.hostname)+']('+href+')',block:panel==='music'}))
      }}>
        <label>{panel==='music'?'歌曲和歌手':'链接文字'}<input value={caption} onChange={e=>setCaption(e.target.value)}/></label>
        <label>链接地址<input type="url" required placeholder="https://" value={url} onChange={e=>setURL(e.target.value)}/></label>
        {warning && <p role="alert" className="warning">{warning}</p>}
        <div className="actions end"><button className="pill" type="button" onClick={close}>返回</button>
          <button className="pill primary">插入</button></div>
      </form>
    </Sheet>}
    {panel==='preview' && head && <Preview entry={head.entry} number={head.entry.draftNo}
      close={close} publish={head.entry.scheduledNo||head.entry.liveNo===head.entry.draftNo?undefined:()=>back('publish')}/>}
    {conflict && compare && <Sheet wide label="两份修改都在" close={()=>setCompare(false)}>
      <p>{conflict.localArchived?'两份修改都已保存到历史版本，请选择接下来要编辑的内容。':
        '本页的最新修改尚未同步，离开前请先备份或另存为新草稿。'}</p>
      <DraftComparison local={conflict.local} current={conflict.current}/>
      <div className="actions">
        {conflict.number && <>
          <button className="pill primary" onClick={()=>save.resolve('mine')}>继续写本页内容</button>
          {conflict.localArchived && <button className="pill" onClick={()=>save.resolve('theirs')}>使用服务器版本</button>}
        </>}
        <button className="pill" onClick={()=>save.resolve('copy')}>本页另存为新草稿</button>
        <button className="pill" onClick={()=>downloadBackup(conflict.local)}>备份完整草稿</button>
      </div>
    </Sheet>}
  </>
}
