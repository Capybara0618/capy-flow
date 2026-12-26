import MarkdownIt from 'markdown-it'
import katex from 'katex'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import bash from 'highlight.js/lib/languages/bash'
import python from 'highlight.js/lib/languages/python'
import java from 'highlight.js/lib/languages/java'
import json from 'highlight.js/lib/languages/json'
import sql from 'highlight.js/lib/languages/sql'
import css from 'highlight.js/lib/languages/css'
import xml from 'highlight.js/lib/languages/xml'

for (const [name,def] of Object.entries({javascript,typescript,bash,python,java,json,sql,css,xml}))
  hljs.registerLanguage(name,def)

export const localImage = /^\/api\/media\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
const md = new MarkdownIt({html:false,linkify:true,typographer:false})
const esc = md.utils.escapeHtml

md.renderer.rules.image = (tokens,i,_options,env)=>{
  const src = String(tokens[i].attrGet('src')||'')
  const alt = esc(tokens[i].content || '文章配图')
  if (localImage.test(src)) {
    const img='<img src="'+src+'" alt="'+alt+'" loading="lazy" decoding="async">'
    if (!env?.reading || tokens[i].level!==0) return img
    return '<button type="button" data-photo aria-label="放大'+alt+'">'+img+
      '<span class="image-error" hidden>'+alt+'<span>图片未加载，点此重试</span></span></button>'
  }
  if (/^https?:\/\//i.test(src) && md.validateLink(src))
    return '<a rel="noopener noreferrer" target="_blank" href="'+esc(src)+'">查看外部图片 · '+alt+' ↗</a>'
  return '<span class="missing-image">图片待上传 · '+alt+'</span>'
}
md.renderer.rules.link_open = (tokens,i,opts,_env,renderer)=>{
  const t=tokens[i]
  const url=String(t.attrGet('href')||'')
  if (!/^(https?:\/\/|mailto:|#|\/(?!\/))/i.test(url)) t.attrSet('href','#')
  t.attrSet('rel','noopener noreferrer')
  if (/^https?:\/\//i.test(url)) t.attrSet('target','_blank')
  return renderer.renderToken(tokens,i,opts)
}
md.renderer.rules.fence=(tokens,i)=>{
  const token=tokens[i]
  const language=token.info.trim().split(/\s+/)[0].slice(0,32)
  const code=token.content
  let formatted=esc(code)
  if (language && hljs.getLanguage(language) && code.length<=30000) {
    try { formatted=hljs.highlight(code,{language,ignoreIllegals:true}).value } catch {}
  }
  return '<div class="snippet"><div class="codebar"><span>'+esc(language||'代码')+
    '</span><button class="copy requires-js" type="button" aria-live="polite" data-copy>复制代码</button></div><pre tabindex="0"><code>'+
    formatted+'</code></pre></div>\n'
}
md.renderer.rules.table_open=()=>'<div class="table-scroll" tabindex="0" role="region" aria-label="文章表格"><table>'
md.renderer.rules.table_close=()=>'</table></div>\n'

function math(expression:string,displayMode:boolean) {
  try {
    return katex.renderToString(expression,{displayMode,throwOnError:true,strict:'ignore',
      trust:false,maxExpand:500,maxSize:15,output:'htmlAndMathml'})
  } catch {
    return '<code class="math-source">'+esc(expression)+'</code>'
  }
}
md.inline.ruler.before('escape','inline_formula',(state,silent)=>{
  const start=state.pos
  if (state.src[start]!=='$' || /[\s$]/.test(state.src[start+1]||' ')) return false
  let end=start+1
  while (end<state.posMax && state.src[end]!=='\n') {
    if (state.src[end]==='$' && state.src[end-1]!=='\\') break
    end++
  }
  if (end>=state.posMax || state.src[end]!=='$' || /\s/.test(state.src[end-1])) return false
  if (!silent) state.push('inline_formula','math',0).content=state.src.slice(start+1,end)
  state.pos=end+1
  return true
})
md.renderer.rules.inline_formula=(tokens,i)=>math(tokens[i].content,false)

md.block.ruler.before('fence','display_formula',(state,start,end,silent)=>{
  const line=(i:number)=>state.src.slice(state.bMarks[i]+state.tShift[i],state.eMarks[i])
  if (!line(start).startsWith('$$')) return false
  let close=start
  while (close<end && !(line(close).trimEnd().endsWith('$$') &&
         (close>start || line(close).trim().length>4))) close++
  if (close>=end) return false
  if (silent) return true
  const token=state.push('display_formula','math',0)
  token.block=true
  token.map=[start,close+1]
  token.content=state.getLines(start,close+1,state.blkIndent,false).trim().slice(2,-2).trim()
  state.line=close+1
  return true
})
md.renderer.rules.display_formula=(tokens,i)=>'<div class="math">'+math(tokens[i].content,true)+'</div>'

export type Chapter = {id:string;title:string;start:number}
export type Range = {start:number;end:number}
export function parseArticle(body:string,reading=false) {
  const env={reading}
  const tokens=md.parse(body,env)
  const chapters:Chapter[]=[]
  const ranges:Range[]=[]
  const lineStart=[0]
  for (const m of body.matchAll(/\n/g)) lineStart.push(m.index!+1)
  for (const [i,t] of tokens.entries()) {
    if (!t.map) continue
    const start=lineStart[t.map[0]]??0
    const end=(lineStart[t.map[1]]??(body.length+1))-1
    if (!t.level && t.nesting>=0 && end>start && (!ranges.length || start>=ranges[ranges.length-1].end))
      ranges.push({start,end})
    if (t.type==='heading_open' && t.tag==='h2') {
      const id='section-'+(chapters.length+1)
      const inline=tokens[i+1]
      const title=inline?.children?.map(c=>c.content).join('') || inline?.content || '小节'
      chapters.push({id,title,start})
      t.attrSet('id',id)
      t.attrSet('tabindex','-1')
    }
  }
  return {chapters,ranges,render:()=>md.renderer.render(tokens,md.options,env)}
}

export function firstImage(body:string) {
  for (const token of md.parse(body,{})) {
    for (const child of token.children||[]) {
      const src=String(child.attrGet('src')||'')
      if (child.type==='image' && src && localImage.test(src)) return src
    }
  }
  return null
}
