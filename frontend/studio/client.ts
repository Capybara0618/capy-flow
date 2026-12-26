import type {Category} from '../reader/model'

export type Session = {authenticated:boolean; githubEnabled:boolean; csrf:string}
export type Draft = {title:string;body:string;category:Category;excerpt:string;tags:string}
export type Entry = {
  id:string; slug:string; stamp:number; draftNo:number; liveNo:number|null; scheduledNo:number|null
  publishAt:string|null; scheduledPin:boolean; pinned:boolean; firstPublishedAt:string|null
  modifiedAt:string; trashedAt:string|null; title:string; category:Category; excerpt:string
  publicTitle:string|null; scheduledTitle:string|null
}
export type Version = {number:number;title:string;source:'write'|'restore'|'conflict'|'import';createdAt:string}
export type Detail = {entry:Entry; draft:Draft; history:Version[]}
export type Saved = {current:Detail;alternative:number|null}
export type Operation = 'publish'|'schedule'|'reschedule'|'cancel'|'withdraw'|'trash'|'undelete'|'restore'|'pin'
export type Command = {action:Operation;number?:number;at?:string;pin?:boolean}
export type Tab = 'home'|'drafts'|'live'|'bin'
export type Route = {view:Tab|'edit';id?:string;intent?:'preview'|'publish'|'import';reviewed?:number;stamp?:number}
export type Go = (route:Route,replace?:boolean)=>void

const base='/api/owner/articles'
let csrf=''
export class RequestError extends Error {
  constructor(readonly status:number,message:string,readonly data?:Saved) {super(message)}
}

async function request<T>(path:string,method='GET',payload?:unknown):Promise<T> {
  const raw=payload instanceof URLSearchParams||payload instanceof Blob
  const headers:Record<string,string>={}
  if (method!=='GET') headers['X-CSRF-TOKEN']=csrf
  if (!raw && payload!==undefined) headers['Content-Type']='application/json'
  const res=await fetch(path,{method,headers,body:raw?payload:JSON.stringify(payload),cache:'no-store',
    credentials:'same-origin',signal:AbortSignal.timeout(24000)})
  const json=res.headers.get('content-type')?.includes('json')?await res.json():null
  if (!res.ok) {
    const fallback=res.status===401||res.status===403?'登录已过期，请重新登录后重试':'暂时无法连接，请稍后重试'
    throw new RequestError(res.status,json?.message || fallback,json?.current?json:undefined)
  }
  return json as T
}

export const api={
  async session() {
    const info=await request<Session>('/api/session')
    csrf=info.csrf
    return info
  },
  async login(password:string) {
    await api.session()
    await request('/api/login','POST',new URLSearchParams({username:'author',password:password.trim()}))
    return api.session()
  },
  async logout() { await request('/api/logout','POST'); return api.session() },
  all:()=>request<Entry[]>(base),
  detail:(id:string)=>request<Detail>(base+'/'+id),
  version:(id:string,n:number)=>request<Draft>(base+'/'+id+'/versions/'+n),
  save:(id:string,stamp:number,draft:Draft,requestId:string,imported=false)=>
    request<Saved>(base+'/'+id,'PUT',{stamp,requestId,draft,imported}),
  command:(entry:Entry,command:Command)=>
    request<Detail>(base+'/'+entry.id+'/actions','POST',{stamp:entry.stamp,...command}),
  upload:(image:Blob)=>request<{url:string}>('/api/owner/media','POST',image)
}

export const empty:Draft={title:'',body:'',excerpt:'',category:'tech',tags:''}
export const isDraft=(e:Entry)=>!e.trashedAt && (e.liveNo!==e.draftNo || !!e.scheduledNo)
export const tabOf=(e:Entry):Tab=>e.trashedAt?'bin':isDraft(e)?'drafts':'live'
export const titleOf=(e:Entry)=>e.title.trim()||'未命名文章'
export const message=(e:unknown)=>e instanceof RequestError?e.message:'暂时连不上文章服务，请检查连接后重试'
export const mustLogin=(e:unknown)=>e instanceof RequestError && (e.status===401||e.status===403)
export const dateTime=(date:string)=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',
  month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(date))
export const chinaDate=(date=new Date())=>new Date(date.getTime()+8*3600000).toISOString().slice(0,16)
export function status(e:Entry) {
  if (e.trashedAt) return '回收站'
  if (e.publishAt) return '定时 · '+dateTime(e.publishAt)+(e.draftNo!==e.scheduledNo?' · 有新草稿':'')
  if (!e.liveNo) return '未发布'
  return (e.pinned?'首页置顶':'已发布')+(e.draftNo!==e.liveNo?' · 有新草稿':'')
}
export const sameDraft=(a:Draft,b:Draft)=>(Object.keys(a) as (keyof Draft)[]).every(k=>a[k]===b[k])
export const urlFor=(r:Route)=>{
  const params=new URLSearchParams()
  if (r.view!=='home') params.set('view',r.view)
  if (r.id) params.set('id',r.id)
  if (r.intent) params.set('intent',r.intent)
  if (r.intent==='publish' && r.reviewed && r.stamp) {
    params.set('reviewed',String(r.reviewed))
    params.set('stamp',String(r.stamp))
  }
  return '/studio/'+(params.size?'?'+params:'')
}
export function readRoute():Route {
  const q=new URLSearchParams(location.search)
  const view=q.get('view')
  const route:Route={view:view==='edit'||view==='drafts'||view==='live'||view==='bin'?view:'home'}
  const id=q.get('id')
  if (id && /^[a-f0-9-]{36}$/.test(id)) route.id=id
  const intent=q.get('intent')
  if (intent==='preview'||intent==='publish'||intent==='import') route.intent=intent
  if (intent==='publish') {
    route.reviewed=Number(q.get('reviewed'))
    route.stamp=Number(q.get('stamp'))
  }
  return route
}
