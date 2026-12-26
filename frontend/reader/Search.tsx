import {useEffect, useRef, useState} from 'react'
import {categories, storyPath, type SearchItem} from './model'
import {Icon, Modal} from './ui'
import {toggle} from '../theme'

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

function match(item:SearchItem, term:string) {
  const i = fold(item.text).indexOf(term)
  const score = fold(item.title).includes(term) ? 3 : i>=0 ? 2 : categories[item.category].includes(term) ? 1 : 0
  const start = Math.max(0,i-14)
  const end = Math.min(item.text.length,start+Math.max(62,term.length+26))
  return {item,score, snippet:(start>0?'…':'')+item.text.slice(start,end)+(end<item.text.length?'…':'')}
}
function Mark({text,term}:{text:string,term:string}) {
  const i = fold(text).indexOf(term)
  if (i<0 || !term) return <>{text}</>
  return <>{text.slice(0,i)}<mark>{text.slice(i,i+term.length)}</mark>{text.slice(i+term.length)}</>
}

export default function Search({close}:{close:()=>void}) {
  const [recent,setRecent] = useState<string[]>([])
  const [items,setItems] = useState<SearchItem[]|null>(null)
  const [failed,setFailed] = useState(false)
  const [attempt,setAttempt] = useState(0)
  const [query,setQuery] = useState('')
  const [active,setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  useEffect(()=>setRecent(readRecent()), [])
  useEffect(()=>{
    const controller = new AbortController()
    setFailed(false)
    fetch('/reading/search.json',{signal:controller.signal, cache:'no-store'})
      .then(res=>{if(!res.ok) throw Error(); return res.json()})
      .then(data=>{
        if (!Array.isArray(data) || !data.every(x=>x && typeof x.text==='string' && typeof x.title==='string'
          && typeof x.slug==='string' && Object.hasOwn(categories,x.category))) throw Error()
        if (!controller.signal.aborted) setItems(data)
      }).catch(()=>{if (!controller.signal.aborted) setFailed(true)})
    return ()=>controller.abort()
  },[attempt])

  const trimmed = query.trim()
  const term = fold(trimmed)
  const articles = items || []
  const hits = term ? articles.map(x=>match(x,term)).filter(x=>x.score>0).sort((a,b)=>b.score-a.score) : []
  const commands = [
    {name:'随机读一篇文章',icon:'shuffle',alias:'随便 看看',enabled:articles.length>0},
    {name:'切换主题',icon:'sun',alias:'外观 昼夜 浅色 深色 夜间',enabled:true},
    {name:'全部写作',icon:'file',alias:'文章 列表 分类',enabled:true},
    {name:'前往我的 GitHub',icon:'external',alias:'代码仓库',enabled:true},
    {name:'返回首页',icon:'home',alias:'椰猪之家',enabled:true}
  ] as const
  const actions = commands.filter(a=>a.enabled && fold(a.name+' '+a.alias).includes(term))
  const count = hits.length+actions.length
  const selected = count ? Math.min(active,count-1) : -1
  const choose = (number:number)=>{
    if (number<0 || number>=count) return
    const hit = hits[number]
    if (hit) {
      if (trimmed) saveRecent([trimmed,...recent.filter(q=>fold(q)!==term)].slice(0,3))
      close()
      location.assign(storyPath(hit.item.slug))
      return
    }
    const action = actions[number-hits.length]
    close()
    switch (action.icon) {
      case 'shuffle': location.assign(storyPath(articles[Math.floor(Math.random()*articles.length)].slug)); break
      case 'sun': toggle();break
      case 'file': location.assign('/writing/');break
      case 'external': window.open('https://github.com/Capybara0618','_blank','noopener,noreferrer');break
      case 'home': location.assign('/');break
    }
  }
  const change = (value:string)=>{
    setQuery(value)
    setActive(0)
    input.current?.focus({preventScroll:true})
    document.getElementById('results')?.scrollTo(0,0)
  }
  const options = (index:number)=>({
    id:'choice-'+index, role:'option', 'aria-selected':selected===index, tabIndex:-1,
    onClick:()=>choose(index), onPointerMove:(e:React.PointerEvent)=>{
      if (e.pointerType==='mouse' && (e.movementX||e.movementY)) setActive(index)
    }
  })
  return <Modal name="search-panel" label="搜索写作" close={close}>
    <div className="search-form">
      <Icon name="search"/>
      <input ref={input} data-first role="combobox" aria-label="搜索文章或操作" aria-autocomplete="list"
        aria-expanded="true" aria-controls="results" aria-activedescendant={selected>=0?'choice-'+selected:undefined}
        placeholder="搜索文章或操作" maxLength={64} value={query} autoComplete="off" enterKeyHint="search"
        onChange={e=>change(e.target.value)} onCompositionStart={()=>composing.current=true}
        onCompositionEnd={()=>composing.current=false}
        onKeyDown={e=>{
          if (composing.current || e.nativeEvent.isComposing || e.keyCode===229) return
          if (e.key==='Enter') {e.preventDefault();choose(selected)}
          if (!count || (e.key!=='ArrowDown' && e.key!=='ArrowUp')) return
          e.preventDefault()
          const next = (selected + (e.key==='ArrowDown'?1:-1) + count)%count
          setActive(next)
          document.getElementById('choice-'+next)?.scrollIntoView({block:'nearest'})
        }}/>
      {query && <button className="clear-word" onClick={()=>change('')} aria-label="清空搜索"><Icon name="close"/></button>}
      <button className="cancel" onClick={close} aria-label="取消搜索"><span>取消</span><kbd>Esc</kbd></button>
    </div>
    <div className="search-scroll" id="results" role="listbox" aria-label="内容和操作">
      {!term && recent.length>0 && <div className="recent-search">
        <div className="search-label"><Icon name="history"/>最近搜索
          <button onClick={()=>{saveRecent([]);setRecent([]);input.current?.focus()}}>清空</button>
        </div>
        <div className="recent-terms">{recent.map(r=><button key={r} onClick={()=>change(r)}>{r}</button>)}</div>
      </div>}
      {failed && <div className="lookup-failed" role="alert">暂时无法加载文章。<button onClick={()=>{setAttempt(n=>n+1);input.current?.focus()}}>重新加载</button></div>}
      {!failed && !items && <div className="search-label" role="status">正在读取文章…</div>}
      {hits.length>0 && <section role="group" aria-label="内容">
        <div className="search-label">内容　{hits.length}</div>
        {hits.map(({item,snippet},i)=>
          <button key={item.slug} {...options(i)}>
            <Icon name="file"/>
            <span className="hit-content"><strong><Mark text={item.title} term={term}/></strong>
              <small><Mark text={snippet} term={term}/></small>
            </span>
            <span className="hit-kind"><Mark text={categories[item.category]} term={term}/></span>
          </button>)}
      </section>}
      {items && !count && <div className="no-results" role="status">
        <div className="sleeping" aria-hidden="true"/>
        <strong>没找到「{trimmed}」</strong>
        <p>换个词试试，或从分类里找找。</p>
        <button onClick={()=>change('')}>清空搜索</button>
      </div>}
      {actions.length>0 && <section role="group" aria-label="操作">
        <div className="search-label">{term?'操作　'+actions.length:'常用操作'}</div>
        {actions.map((a,i)=>
          <button key={a.name} {...options(i+hits.length)}>
            <Icon name={a.icon}/><strong><Mark text={a.name} term={term}/></strong>
            {a.icon==='external' && <span className="sr">（在新标签页打开）</span>}
          </button>
        )}
      </section>}
    </div>
    <div className="search-tips"><kbd>↑</kbd><kbd>↓</kbd> 选择　<kbd>Enter</kbd> 打开　<kbd>Esc</kbd> 关闭</div>
  </Modal>
}
