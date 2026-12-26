import 'katex/dist/katex.min.css'
import {useEffect, useMemo, useRef, useState, type MouseEvent} from 'react'
import {categories, dateLabel, storyPath, type Summary} from './model'
import {origin} from './return'
import {Close, Icon, Meta, Modal, Title} from './ui'
import useReading from './useReading'
import {parseArticle} from './markdown'
import Comments from '../social/Comments'

export type StoryView = {story:Summary;body:string;tags:string;newer:Summary|null;older:Summary|null}

export async function copyCode(event:MouseEvent) {
  const target=(event.target as HTMLElement).closest<HTMLButtonElement>('button[data-copy]')
  if (!target) return
  const code=target.closest('.snippet')?.querySelector('code')
  if (!code) return
  try {
    await navigator.clipboard.writeText(code.textContent||'')
    target.textContent='已复制'
  } catch {
    const selection=window.getSelection()
    const range=document.createRange()
    range.selectNodeContents(code)
    selection?.removeAllRanges()
    selection?.addRange(range)
    target.textContent='已选中，请手动复制'
  }
  window.setTimeout(()=>{target.textContent='复制代码'},1800)
}

export default function Article({story,body,tags,newer,older,preview=false}:StoryView & {preview?:boolean}) {
  const [sheet,setSheet]=useState(false)
  const [photo,setPhoto]=useState<{src:string;alt:string}>()
  const main=useRef<HTMLElement>(null)
  const [route,setRoute]=useState({back:'/writing/',suffix:''})
  useEffect(()=>{if(!preview)setRoute(origin())},[preview])
  const {active,saved,percent,dismiss,resume}=useReading(story.slug,preview)
  const continuing=useRef(false)
  useEffect(()=>{
    if(preview||!saved||continuing.current||location.hash||
      new URLSearchParams(location.search).get('resume')!=='1')return
    continuing.current=true
    const url=new URL(location.href)
    url.searchParams.delete('resume')
    history.replaceState(history.state,'',url)
    resume()
  },[preview,saved,resume])
  const minutes=Math.max(1,Math.ceil(body.replace(/\s/g,'').length/420))
  const {chapters,html}=useMemo(()=>{
    const data=parseArticle(body,true)
    return {chapters:data.chapters,html:data.render()}
  },[body])
  useEffect(()=>{
    const buttons=main.current?.querySelectorAll<HTMLButtonElement>('[data-photo]')||[]
    function check(img:HTMLImageElement) {
      const button=img.closest('button')!
      const failed=img.complete && !img.naturalWidth
      img.hidden=failed
      button.querySelector<HTMLElement>('.image-error')!.hidden=!failed
      button.setAttribute('aria-label',failed?'重新加载图片':'放大'+img.alt)
    }
    const update=(e:Event)=>check(e.target as HTMLImageElement)
    for(const button of buttons) {
      const img=button.querySelector('img')!
      img.addEventListener('error',update)
      img.addEventListener('load',update)
      check(img)
    }
    return ()=>{for(const button of buttons) {
      const img=button.querySelector('img')!
      img.removeEventListener('error',update)
      img.removeEventListener('load',update)
    }}
  },[html])
  const onClick=(e:MouseEvent)=>{
    const img=(e.target as HTMLElement).closest('button[data-photo]')?.querySelector('img')
    if(!img){void copyCode(e);return}
    if(!img.naturalWidth) {
      img.src=img.src.split('?')[0]+'?reload='+Date.now()
      return
    }
    setPhoto({src:img.src,alt:img.alt})
  }
  const close=()=>setSheet(false)
  const contents=<nav className="toc" aria-label="本文目录">
    {chapters.map((h,i)=>
      <a key={h.id} href={'#'+h.id} aria-current={active===i?'location':undefined}
        onClick={e=>{
          e.preventDefault()
          close()
          requestAnimationFrame(()=>{
            const target=document.getElementById(h.id)
            target?.scrollIntoView({block:'start'})
            target?.focus({preventScroll:true})
          })
        }}><span>{String(i+1).padStart(2,'0')}</span>{h.title}</a>
    )}
  </nav>
  return <main className="reading" data-story={story.category}>
    {!preview && <Meta title={story.title} description={story.excerpt}/>}
    {!preview && <div role="progressbar" id="reading-progress" aria-label="阅读进度" aria-valuenow={percent}
      style={{transform:'scaleX('+percent/100+')'}}/>}
    <div className="story-wrap">
      {chapters.length>1 && <aside className="rail">
        <div><div className="pet" role="img" aria-label="低头翻书的水豚"/><p>本文目录</p>{contents}</div>
      </aside>}
      <div className="crumbs">
        {preview?<span>仅作者可见</span>:<a href={route.back}><Icon name="back"/>返回写作</a>}
        {chapters.length>1 && <button className="contents requires-js" aria-haspopup="dialog" onClick={()=>setSheet(true)}>
          <Icon name="contents"/>目录</button>}
      </div>
      <h1><Title text={story.title||'未命名文章'}/></h1>
      <div className="story-info">
        {categories[story.category]}<time dateTime={story.date}>{dateLabel(story.date)}</time><span className="read-time">约 {minutes} 分钟</span>
      </div>
      {saved && <div className="resume">
        <button onClick={resume}>继续上次阅读 <span>{saved.percent}%</span></button>
        <button aria-label="关闭阅读提示" className="close-icon" onClick={dismiss}><Icon name="close"/></button>
      </div>}
      <div className="story-rule"/>
      <article id="body-start" ref={main} className="story-body prose" tabIndex={-1} onClick={onClick}
        dangerouslySetInnerHTML={{__html:html}}/>
      {tags.trim() && <p className="by-tags">{tags.split(/[,，、]/).map(t=>t.trim()).filter(Boolean)
        .map((tag,i)=><span key={i}># {tag}</span>)}</p>}
    </div>
    {photo && <Modal name="lightbox" label="大图预览" close={()=>setPhoto(undefined)}>
      <Close onClick={()=>setPhoto(undefined)}/><img {...photo} onClick={()=>setPhoto(undefined)}/>
    </Modal>}
    {sheet && <Modal name="toc-sheet" label="本文目录" close={close}>
      <div className="sheet-heading"><h2>本文目录</h2><Close onClick={close}/></div>
      {contents}
    </Modal>}
    {(newer||older) && <nav className="nearby" aria-label="篇间导航">
      {newer && <a href={storyPath(newer.slug)+route.suffix}><small>较新一篇</small><Title text={newer.title}/></a>}
      {older && <a href={storyPath(older.slug)+route.suffix} className="older"><small>较早一篇</small><Title text={older.title}/></a>}
    </nav>}
    {!preview && <Comments key={story.slug} subject={story.slug} prompt={{
      tech:'你试过哪些办法？',project:'你会怎样做这个项目？',essay:'有没有让你想起一件小事？',
      review:'这首歌里，你最喜欢哪一段？'
    }[story.category]}/>}
    <div className="reading-end">
      {preview?<span>预览结束</span>:<a href={route.back}>返回写作列表</a>}
      <span>黄金椰猪</span>
    </div>
  </main>
}
