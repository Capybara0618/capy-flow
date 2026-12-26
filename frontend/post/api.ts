export const poses = ['看书','敲代码','拍照','听歌','喝椰汁']
export const greetings = ['祝你今天，\n也有空晒晒太阳。','下次见面，\n一起去海边吧。','新的一年，\n愿你常有好梦。','忙完这一阵，\n记得好好睡一觉。']
export type Card = {sender:string;recipient:string;message:string;pose:string}
export type Letter = {card:Card|null;replied:boolean;expires:string}
export type Ticket = {open:string;receipt:string;expires:string}
export const initial:Card = {sender:'一只水豚',recipient:'老朋友',message:greetings[0],pose:'拍照'}
export const until = (value:string)=>new Date(value).toLocaleString('zh-CN',{hour12:false})
export class PostalError extends Error {
  constructor(readonly status:number, message:string){super(message)}
}
export const reason = (error:unknown)=>error instanceof PostalError ? error.message : '暂时连不上邮局，请稍后重试'
export const gone = (error:unknown)=>error instanceof PostalError && error.status===410
export function createRetryKey() {
  const bytes=crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
export async function post<T>(path:string, data?:unknown):Promise<T> {
  const headers:Record<string,string>={}
  if (data!==undefined) {
    const r=await fetch('/api/session',{cache:'no-store',signal:AbortSignal.timeout(18000)})
    if (!r.ok) throw new Error()
    headers['X-CSRF-TOKEN']=(await r.json()).csrf
    headers['Content-Type']='application/json'
  }
  const res=await fetch(path==='reports'?'/api/owner/post/reports':'/api/public/post/'+path,{
    method:data===undefined?'GET':'POST', headers, body:JSON.stringify(data),cache:'no-store',
    signal:AbortSignal.timeout(18000)
  })
  if (!res.ok) {
    const body=await res.json().catch(()=>null)
    throw new PostalError(res.status,body?.message||(res.status===401||res.status===403?'请刷新后重试':'邮局暂时无法处理这封信'))
  }
  return res.json()
}

export function save(blob:Blob,name:string) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
