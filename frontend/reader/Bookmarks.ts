import {useEffect,useState} from 'react'
import type {Summary} from './model'

type Mark = {slug:string;percent:number;updatedAt:number}
const prefix='capy.writing.progress.v1.'

// A title must still be present in the public response. Avoid keeping titles
// or excerpts from withdrawn articles in a second client-side index.
export function useBookmarks(stories:Summary[]){
  const [marks,setMarks]=useState<Mark[]>([])
  useEffect(()=>{
    function read(){
      const result:Mark[]=[]
      for(const story of stories){
        try{
          const raw=localStorage.getItem(prefix+story.slug)
          if(!raw)continue
          const v=JSON.parse(raw)
          if(typeof v?.id==='string'&&Number.isInteger(v.percent)&&v.percent>0&&v.percent<100
            &&Number.isFinite(v.ratio)&&v.ratio>=0&&v.ratio<=1){
            result.push({slug:story.slug,percent:v.percent,updatedAt:Number(v.updatedAt)||0})
          }
        }catch{/* Storage is optional and one corrupt record must not hide the rest. */}
      }
      setMarks(result.sort((a,b)=>b.updatedAt-a.updatedAt))
    }
    const sync=(e:StorageEvent)=>{if(!e.key||e.key.startsWith(prefix))read()}
    read()
    window.addEventListener('storage',sync)
    window.addEventListener('pageshow',read)
    return ()=>{
      window.removeEventListener('storage',sync)
      window.removeEventListener('pageshow',read)
    }
  },[stories])
  return marks
}
