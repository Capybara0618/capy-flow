import type {Draft} from './client'
import type {ComposerHandle} from './Composer'
import {asFilter} from '../reader/model'

export function formatBlock(handle:ComposerHandle,tool:string) {
  const selected=handle.selection()
  const insert=(before:string,example:string,after='',block=true)=>{
    const content=selected||example
    handle.insert({text:before+content+after,block,select:[before.length,before.length+content.length]})
  }
  const fence=String.fromCharCode(96).repeat(3)
  switch (tool) {
    case 'heading':insert('## ','小标题');break
    case 'bold':insert('**','加粗文字','**',false);break
    case 'quote':insert('> ','引用内容');break
    case 'code':insert(fence+'js\n','// 在这里写代码','\n'+fence);break
    case 'table':insert('| ','项目',' | 记录 |\n| --- | --- |\n| 第一项 | 内容 |');break
    case 'formula':insert('$$\n','x^2 + y^2 = r^2','\n$$');break
  }
}
export async function readMarkdown(file:File) {
  if (file.size>650000) throw new Error('文件偏大，请导入不超过 15 万字的 Markdown。')
  let text:string
  try {text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}
  catch {throw new Error('请使用 UTF-8 编码的 Markdown 文件。')}
  text=text.replace(/\r\n?/g,'\n')
  if (text.includes('\0')||text.length>150000) throw new Error('请检查文件格式和长度。')
  // Only recognise the optional single heading we export. Leave front matter and unknown syntax intact.
  const match=text.match(/^# ([^\n]{1,120})\n\n/)
  return {title:match?.[1]||file.name.replace(/\.(markdown|md|txt)$/i,'').slice(0,120),body:match?text.slice(match[0].length):text}
}

export function downloadMarkdown(draft:Draft) {
  const contents=(draft.title?'# '+draft.title+'\n\n':'')+draft.body
  download(draft.title,contents,'text/markdown','.md')
}

export function downloadBackup(draft:Draft) {
  download(draft.title,JSON.stringify({format:'capy-draft-v1',draft}),'application/json','.capy.json')
}

export async function readBackup(file:File):Promise<Draft> {
  if (file.size>1000000) throw new Error('备份超过 1 MB，请检查文件。')
  try {
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    const parsed=JSON.parse(text)
    if(parsed?.format!=='capy-draft-v1')throw Error()
    const {title,body,category,excerpt,tags}=parsed.draft
    const kind=typeof category==='string'?asFilter(category):'all'
    const valid=(value:unknown,max:number)=>typeof value==='string' && Array.from(value).length<=max &&
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff\ud800-\udfff]/u.test(value)
    if(kind==='all'||!valid(title,120)||!valid(body,150000)||!valid(excerpt,300)||!valid(tags,160))throw Error()
    // Restore only editable fields. Never trust a file to choose an article or a public version.
    return {title,body,category:kind,excerpt,tags}
  } catch {throw new Error('草稿备份无效，请选择工作台导出的完整 .capy.json 文件。')}
}

function download(title:string,contents:string,type:string,extension:string) {
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([contents],{type:type+';charset=utf-8'}))
  link.download=(title.trim()||'未命名文章').replace(/[\\/:*?"<>|]/g,'-').slice(0,80)+extension
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}

export async function raster(file:File):Promise<Blob> {
  if (file.size>16*1024*1024) throw Error('图片超过 16 MB，请缩小后重试。')
  if (!['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error('请选择 PNG、JPEG 或 WebP 图片。')
  let image:ImageBitmap
  try {image=await createImageBitmap(file)}catch {throw Error('图片无法读取，请更换一张。')}
  try {
    const ratio=Math.min(1,2400/Math.max(image.width,image.height))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(image.width*ratio))
    canvas.height=Math.max(1,Math.round(image.height*ratio))
    const ctx=canvas.getContext('2d')
    if(!ctx) throw Error('当前浏览器无法处理图片。')
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,file.type==='image/jpeg'?'image/jpeg':'image/png',.91))
    if(!blob||blob.size>4*1024*1024) throw Error('图片处理后超过 4 MB，请压缩后再试。')
    return blob
  } finally {image.close()}
}
