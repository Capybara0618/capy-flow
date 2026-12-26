export type Moment = {
  id:string;body:string;media:string[];publishedAt:string;home:boolean;songId:string|null;likes:number;comments:number
  descriptions?:Record<string,string>
}
export type SavedMoment = Omit<Moment,'publishedAt'> & {publishedAt:string|null;stamp:number}
export type Track = {id:string;title:string;artist:string}
export type Comment = {
  id:string;subject:string;parentId:string|null;nickname:string;body:string;author:boolean;createdAt:string
  state:'pending'|'public'|'hidden';visible:boolean
}
export type Media = {id:string;mime:string;size:number;createdAt:string;recycled:boolean;refs:string[]}
export const momentPath=(id:string)=>'/moments/'+encodeURIComponent(id)+'/'
export const mediaPath=(id:string)=>'/api/media/'+encodeURIComponent(id)
export const chinaTime=(iso:string)=>new Date(Date.parse(iso)+28800000).toISOString().slice(0,16).replace('T',' ')
export const failure=(e:unknown)=>e instanceof Error && e.name==='Error'?e.message:'连接失败，请稍后重试'

export async function social<T>(url:string, input?:unknown):Promise<T> {
  const headers:Record<string,string>={}
  if(input!==undefined) {
    const {csrf}=await social<{csrf:string}>('/api/session')
    headers['Content-Type']='application/json'
    headers['X-CSRF-TOKEN']=csrf
  }
  const response=await fetch(url,{method:input===undefined?'GET':'POST',headers,body:JSON.stringify(input),
    cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(16000)})
  const data=response.headers.get('content-type')?.includes('json')?await response.json():null
  if(!response.ok) throw Error(data?.message||([401,403].includes(response.status)?'会话已过期，请重新登录。':'暂时无法连接，请重试。'))
  return data
}
