import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {storyPath} from './model'
import {Icon, Modal} from './ui'
import {toggle} from '../theme'
import {useRouter} from 'next/router'
import {momentPath} from '../social/model'

const sources = ['articles','moments','tracks'] as const
type Source = typeof sources[number]
const names = {articles:'文章',moments:'碎片',tracks:'歌曲'}
type Hit = {id:string;title:string;detail:string;label:string}
const commands = [
  {name:'水豚邮局',icon:'file',alias:'寄信 明信片 回信',path:'/post/'},
  {name:'实验室',icon:'file',alias:'作品 互动',path:'/lab/'},
  {name:'浏览碎片',icon:'file',alias:'生活 图片',path:'/moments/'},
  {name:'听歌房',icon:'file',alias:'播放器 音乐 歌单',path:'/listen/'},
  {name:'随机读一篇文章',icon:'shuffle',alias:'随便 看看'},
  {name:'切换主题',icon:'sun',alias:'外观 昼夜 浅色 深色 夜间'},
  {name:'全部写作',icon:'file',alias:'文章 列表 分类',path:'/writing/'},
  {name:'前往我的 GitHub',icon:'external',alias:'代码仓库'},
  {name:'返回首页',icon:'home',alias:'',path:'/'}
] as const
const key = 'capy.writing.recent.v1'
let memory: string[] = []
function readRecent() {
  try {
    const saved:unknown = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(saved)) return saved.filter(x=>typeof x==='string' && x.length<=64).slice(0,3) as string[]
  } catch {}
  return memory
}
function saveRecent(next: string[]) {
  memory = next
  try {
    if (next.length) localStorage.setItem(key, JSON.stringify(next))
    else localStorage.removeItem(key)
  } catch {}
}
const fold = (s:string)=>s.toLowerCase()
function Mark({text,term}:{text:string,term:string}) {
  const i = fold(text).indexOf(term)
  if (i<0 || !term) return <>{text}</>
  return <>{text.slice(0,i)}<mark>{text.slice(i,i+term.length)}</mark>{text.slice(i+term.length)}</>
}

async function read(path:string, signal:AbortSignal) {
  const response=await fetch('/api/public/lookup/'+path,{cache:'no-store',signal})
  if (!response.ok) throw Error()
  const data:unknown=await response.json()
  if (!Array.isArray(data) || data.length>12) throw Error()
  return data
}
function useSource(source:Source,term:string) {
  const [data,setData]=useState<{term:string,hits:Hit[]|null}>()
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    setData(undefined)
    if (!term) return
    const controller=new AbortController()
    const timer=window.setTimeout(()=>{
      const done=(hits:Hit[]|null)=>{
        if (!controller.signal.aborted) setData({term,hits})
      }
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(5500)])
      read(source+'?'+new URLSearchParams({q:term}),signal).then(list=>{
        if (!list.every(h=>h && typeof h.id==='string' && typeof h.title==='string'
          && typeof h.detail==='string' && typeof h.label==='string')) throw Error()
        done(list)
      }).catch(()=>done(null))
    },160)
    return ()=>{controller.abort();window.clearTimeout(timer)}
  },[source,term,attempt])
  return {hits:data?.term===term?data.hits:undefined,reload:()=>retry(n=>n+1)}
}

export default function Search({close}:{close:()=>void}) {
  const router=useRouter()
  const [recent,setRecent]=useState<string[]>([])
  const [query,setQuery]=useState('')
  const [composing,setComposing]=useState(false)
  const [active,setActive]=useState<string|null>(null)
  const [notice,notify]=useState('')
  const input=useRef<HTMLInputElement>(null)
  const random=useRef<AbortController|null>(null)
  const ime=useRef(false)
  const trimmed=composing?'':query.trim()
  const term=fold(trimmed)
  const rows={articles:useSource('articles',trimmed),moments:useSource('moments',trimmed),tracks:useSource('tracks',trimmed)}
  const pending=!!term && sources.some(s=>rows[s].hits===undefined)
  const failed=sources.filter(s=>rows[s].hits===null)
  const actions=commands.filter(a=>fold(a.name+' '+a.alias).includes(term))
  const entries=sources.flatMap(s=>(rows[s].hits??[]).map(hit=>({
    ...hit,key:s+'-'+hit.id,path:s==='articles'?storyPath(hit.id):
      s==='moments'?momentPath(hit.id):'/listen/?track='+encodeURIComponent(hit.id)
  })))
  const keys=[...entries.map(h=>h.key), ...actions.map(a=>a.name)]
  // An arriving result can push an existing option down but must never
  // capture its Enter key. Pin the first visible choice and retain its ID.
  const selected=active===null ? keys[0] : keys.find(k=>k===active)
  const id=(k:string)=>'choice-'+encodeURIComponent(k)
  const position=selected?keys.indexOf(selected):-1
  useEffect(()=>{
    setRecent(readRecent())
    return ()=>random.current?.abort()
  },[])
  useLayoutEffect(()=>{
    if (!selected) return
    if (active===null) setActive(selected)
    if (document.activeElement===input.current)
      document.getElementById(id(selected))?.scrollIntoView({block:'nearest'})
  },[active,selected,position])

  function change(value:string) {
    random.current?.abort()
    notify('')
    setQuery(value)
    setActive(null)
    input.current?.focus({preventScroll:true})
    document.getElementById('results')?.scrollTo(0,0)
  }
  async function shuffle() {
    random.current?.abort()
    const job=random.current=new AbortController()
    notify('正在选一篇文章…')
    try {
      const result=await read('random',AbortSignal.any([job.signal,AbortSignal.timeout(5000)]))
      if (job.signal.aborted) return
      if (!result.length) return notify('暂时还没有公开文章。')
      if (typeof result[0]!=='string') throw Error()
      close()
      void router.push(storyPath(result[0]))
    } catch {
      if (!job.signal.aborted) notify('暂时无法选取文章，请重试。')
    }
  }
  function choose(k?:string) {
    if (!k || ime.current) return
    const hit=entries.find(h=>h.key===k)
    if (hit) {
      saveRecent([trimmed,...recent.filter(q=>fold(q)!==term)].slice(0,3))
      close()
      void router.push(hit.path)
      return
    }
    const action=actions.find(a=>a.name===k)
    if (!action) return
    if (action.icon==='shuffle') {void shuffle();return}
    close()
    if ('path' in action) void router.push(action.path)
    else if (action.icon==='sun') toggle()
    else window.open('https://github.com/Capybara0618','_blank','noopener,noreferrer')
  }
  const options=(k:string)=>({
    id:id(k),role:'option','aria-selected':selected===k,tabIndex:-1,
    onClick:()=>choose(k),onPointerMove:(e:React.PointerEvent)=>{
      if (e.pointerType==='mouse' && (e.movementX||e.movementY)) setActive(k)
    }
  })
  return <Modal name="search-panel" label="全站搜索" close={close}>
    <div className="search-form">
      <Icon name="search"/>
      <input ref={input} data-first role="combobox" aria-label="搜索文章、碎片、歌曲或操作" aria-autocomplete="list"
        aria-expanded="true" aria-controls="choices" aria-activedescendant={selected?id(selected):undefined}
        placeholder="搜索文章、碎片、歌曲或操作" maxLength={64} value={query} autoComplete="off" enterKeyHint="search"
        onChange={e=>change(e.target.value)}
        onCompositionStart={()=>{ime.current=true;setComposing(true)}}
        onCompositionEnd={e=>{ime.current=false;setComposing(false);change(e.currentTarget.value)}}
        onKeyDown={e=>{
          if (ime.current || composing || e.nativeEvent.isComposing || e.keyCode===229) return
          if (e.key==='Enter') {e.preventDefault();choose(selected);return}
          if (!keys.length || (e.key!=='ArrowDown' && e.key!=='ArrowUp')) return
          e.preventDefault()
          const step=e.key==='ArrowDown'?1:-1
          setActive(keys[position<0 ? (step>0?0:keys.length-1) : (position+step+keys.length)%keys.length])
        }}/>
      {query && <button className="clear-word" onClick={()=>change('')} aria-label="清空搜索"><Icon name="close"/></button>}
      <button className="cancel" onClick={close} aria-label="取消搜索"><span>取消</span><kbd>Esc</kbd></button>
    </div>
    <div className="search-scroll" id="results">
      {!term && !composing && recent.length>0 && <div className="recent-search">
        <div className="search-label"><Icon name="history"/>最近搜索
          <button onClick={()=>{saveRecent([]);setRecent([]);input.current?.focus()}}>清空</button>
        </div>
        <div className="recent-terms">{recent.map(r=><button key={r} onClick={()=>change(r)}>{r}</button>)}</div>
      </div>}
      {failed.length>0 && <div className="lookup-failed" role="alert">{failed.map(s=>names[s]).join('、')}暂时无法加载。
        <button onClick={()=>{failed.forEach(s=>rows[s].reload());input.current?.focus()}}>重试</button>
      </div>}
      {notice && <div className="search-label" role="status">{notice}</div>}
      {pending && <div className="search-label" role="status">正在搜索…</div>}
      {!pending && term && !keys.length && !failed.length && <div className="no-results" role="status">
        <div className="sleeping" aria-hidden="true"/>
        <strong>没找到「{trimmed}」</strong><p>换个词试试，或从分类里找找。</p>
        <button onClick={()=>change('')}>清空搜索</button>
      </div>}
      <div id="choices" role="listbox" aria-label="内容和操作" aria-busy={pending}>
        {entries.length>0 && <section role="group" aria-label="内容">
          <div className="search-label">内容　{entries.length}{sources.some(s=>rows[s].hits?.length===12)?'　每类最多显示 12 条':''}</div>
          {entries.map(h=><button key={h.key} {...options(h.key)}>
            <Icon name="file"/>
            <span className="hit-content"><strong><Mark text={h.title} term={term}/></strong>
              <small><Mark text={h.detail} term={term}/></small>
            </span>
            <span className="hit-kind"><Mark text={h.label} term={term}/></span>
          </button>)}
        </section>}
        {actions.length>0 && <section role="group" aria-label="操作">
          <div className="search-label">{term?'操作　'+actions.length:'常用操作'}</div>
          {actions.map(a=><button key={a.name} {...options(a.name)}>
            <Icon name={a.icon}/><strong><Mark text={a.name} term={term}/></strong>
            {a.icon==='external' && <span className="sr">（在新标签页打开）</span>}
          </button>)}
        </section>}
      </div>
    </div>
    <div className="search-tips"><kbd>↑</kbd><kbd>↓</kbd> 选择　<kbd>Enter</kbd> 打开　<kbd>Esc</kbd> 关闭</div>
  </Modal>
}
