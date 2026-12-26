import {useEffect,useImperativeHandle,useLayoutEffect,useMemo,useRef,useState,
  type Ref,type KeyboardEvent,type ClipboardEvent,type MouseEvent} from 'react'
import {parseArticle,type Range} from '../reader/markdown'
import {copyCode} from '../reader/Article'

type Insert={text:string;select?:[number,number];block?:boolean}
export type ComposerHandle={
  selection:()=>string
  insert:(options:Insert)=>void
  focus:(position:number)=>void
  reset:()=>void
}
type Props={body:string;source:boolean;change:(body:string)=>void;upload:(image:File)=>void;
  handle:Ref<ComposerHandle>;format:(tool:string)=>void}

function fit(el:HTMLTextAreaElement) {
  el.style.height='0'
  el.style.height=(el.scrollHeight+4)+'px'
}
function visibleRanges(text:string,ranges:Range[]) {
  const all:Range[]=[]
  let at=0
  for (const r of ranges) {
    if(text.slice(at,r.start).trim()) all.push({start:at,end:r.start})
    all.push(r)
    at=r.end
  }
  if(text.slice(at).trim()||!all.length) all.push({start:at,end:text.length})
  return all
}

export default function Composer({body,source,change,upload,handle,format}:Props) {
  const [active,setActive]=useState<Range|null>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  const root=useRef<HTMLDivElement>(null)
  const selection=useRef({start:body.length,end:body.length})
  const move=useRef(false)
  const ranges=useMemo(()=>source?[]:visibleRanges(body,parseArticle(body).ranges),[source,body])
  const offset=source?0:active?.start||0

  const focus=(position:number,end=position,next=body)=>{
    selection.current={start:position,end}
    move.current=true
    if (!source) {
      const list=next===body?ranges:visibleRanges(next,parseArticle(next).ranges)
      const block=list.find(r=>r.start<=position && r.end>=end)
      setActive(block?{...block}:{start:position,end})
    } else requestAnimationFrame(()=>applySelection(0))
  }
  function applySelection(base:number) {
    const el=input.current
    if(!el || !move.current)return
    move.current=false
    const {start,end}=selection.current
    el.focus({preventScroll:true})
    el.setSelectionRange(Math.max(0,start-base),Math.max(0,end-base))
    const box=el.getBoundingClientRect()
    if (box.top>innerHeight-90||box.bottom<120) el.scrollIntoView({block:'center'})
  }

  useLayoutEffect(()=>{
    if(input.current) fit(input.current)
    applySelection(offset)
  },[active,source,body,offset])
  useEffect(()=>{
    const resize=()=>{if(input.current) fit(input.current)}
    window.addEventListener('resize',resize)
    return ()=>window.removeEventListener('resize',resize)
  },[])
  useEffect(()=>{
    setActive(null)
    selection.current={start:body.length,end:body.length}
  },[source])
  function updateSelection() {
    const el=input.current
    if(el) selection.current={start:offset+el.selectionStart,end:offset+el.selectionEnd}
  }
  function insert({text,select,block}:Insert) {
    const start=Math.min(selection.current.start,body.length)
    const end=Math.min(selection.current.end,body.length)
    const before=body.slice(0,start), after=body.slice(end)
    const left=block && before.trim()?before.endsWith('\n\n')?'':before.endsWith('\n')?'\n':'\n\n':''
    const right=block && after.trim()?after.startsWith('\n\n')?'':after.startsWith('\n')?'\n':'\n\n':''
    const next=before+left+text+right+after
    change(next)
    const base=start+left.length
    focus(base+(select?.[0]??text.length),base+(select?.[1]??text.length),next)
  }
  useImperativeHandle(handle,()=>({
    selection:()=>body.slice(selection.current.start,selection.current.end),
    insert,focus,reset:()=>{setActive(null);selection.current={start:0,end:0}}
  }))

  const keys=(e:KeyboardEvent<HTMLTextAreaElement>)=>{
    if(e.nativeEvent.isComposing) return
    if(e.ctrlKey||e.metaKey) {
      const tool=e.key.toLowerCase()
      if (tool==='b'||tool==='k') {e.preventDefault();updateSelection();format(tool==='b'?'bold':'link')}
      return
    }
    if (source) return
    if(e.key==='Escape') {e.currentTarget.blur();setActive(null);return}
    if(e.key==='Enter' && !e.shiftKey && !/^(\s*([>|]|[-+*] |\d+\. |~~~|\$\$)|\x60{3})/.test(e.currentTarget.value)) {
      e.preventDefault()
      updateSelection()
      insert({text:'\n\n'})
    }
  }
  const paste=(e:ClipboardEvent)=>{
    const file=Array.from(e.clipboardData.files).find(file=>file.type.startsWith('image/'))
    if(file) {e.preventDefault();updateSelection();upload(file)}
  }
  const area=(text:string,range?:Range)=><textarea
    ref={input} value={text} rows={1} spellCheck={false}
    aria-label={source?'Markdown 正文':'正文段落'}
    className={source?'source-input':'block-input'}
    placeholder={source?'从这里开始写 Markdown…':'从这里开始写，或粘贴一张截图…'}
    onFocus={updateSelection} onSelect={updateSelection} onKeyDown={keys} onPaste={paste}
    onBlur={()=>{if(!source) setActive(null)}}
    onChange={e=>{
      const value=e.target.value
      const next=range?body.slice(0,range.start)+value+body.slice(range.end):value
      selection.current={start:offset+e.target.selectionStart,end:offset+e.target.selectionEnd}
      if (range) setActive({start:range.start,end:range.start+value.length})
      change(next)
    }}/>

  function activate(e:MouseEvent,range:Range) {
    const hit=e.target as HTMLElement
    if (hit.closest('button[data-copy]')) {void copyCode(e);return}
    e.preventDefault()
    focus(range.end)
  }
  const blocks=active?[...ranges.filter(r=>r.end<=active.start && r.start<active.start),active,
    ...ranges.filter(r=>r.start>=active.end && r.start>active.start)]:ranges
  return <div ref={root} className="composer">
    {source?area(body):<div className="visual-input">
      {blocks.map(range=>{
        const text=body.slice(range.start,range.end)
        const editing=range===active || (!active && !body.trim())
        return <div key={range.start} className="visual-block">
          {editing?area(text,range):
            <div className="prose" tabIndex={0} role="group" aria-label="编辑这一段"
              onClick={e=>activate(e,range)}
              onKeyDown={e=>{if (e.key==='Enter'&&e.target===e.currentTarget){e.preventDefault();focus(range.end)}}}
              dangerouslySetInnerHTML={{__html:parseArticle(text).render()||'<p>引用定义 · 点此编辑</p>'}}/>}
        </div>
      })}
      {body.trim() && <button type="button" className="append-block" onClick={()=>{
        selection.current={start:body.length,end:body.length}
        insert({text:body.endsWith('\n\n')?'':'\n\n'})
      }}>继续写下一段…</button>}
    </div>}
  </div>
}
