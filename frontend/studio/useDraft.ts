import {useCallback,useEffect,useRef,useState,type MutableRefObject} from 'react'
import {api,empty,message,mustLogin,RequestError,sameDraft,urlFor,
  type Detail,type Draft,type Saved} from './client'

export type SaveState='empty'|'dirty'|'saving'|'saved'|'failed'
type Packet={id:string;stamp:number;draft:Draft;request:string;imported:boolean}
type Conflict={current:Detail;local:Draft;number:number|null;localArchived:boolean}

export default function useDraft(id:string|undefined,dirty:MutableRefObject<boolean>,authNeeded:()=>void) {
  const [loaded,setLoaded]=useState(!id)
  const [openError,setOpenError]=useState('')
  const [draft,setDraft]=useState<Draft>(empty)
  const [head,setHead]=useState<Detail>()
  const [state,setState]=useState<SaveState>('empty')
  const [problem,setProblem]=useState('')
  const [conflict,setConflict]=useState<Conflict>()
  const record=useRef<Detail|undefined>(undefined)
  const value=useRef(empty)
  const key=useRef(id||crypto.randomUUID())
  const packet=useRef<Packet|undefined>(undefined)
  const imported=useRef(false)
  const active=useRef<Promise<Detail|undefined>|null>(null)
  const timer=useRef<number|undefined>(undefined)
  const mounted=useRef(false)
  const blocked=useRef(false)

  const accept=useCallback((detail:Detail)=>{
    record.current=detail
    setHead(detail)
    key.current=detail.entry.id
    history.replaceState(history.state,'',urlFor({view:'edit',id:key.current}))
  },[])

  const open=useCallback(async()=>{
    if (!id) return
    try {
      setOpenError('')
      const result=await api.detail(id)
      if (!mounted.current) return
      if (result.entry.trashedAt) {
        setOpenError('文章已移入回收站，请先恢复为草稿。')
        return
      }
      accept(result)
      value.current=result.draft
      setDraft(result.draft)
      setState('saved')
      setLoaded(true)
    } catch(e) {
      if(mustLogin(e)) authNeeded()
      setOpenError(message(e))
    }
  },[id,accept,authNeeded])

  const sync=useCallback(async():Promise<Detail|undefined>=>{
    if (!loaded||blocked.current) return
    clearTimeout(timer.current)
    if (active.current) return active.current
    async function drain() {
      while (mounted.current && dirty.current) {
        if (!packet.current && sameDraft(value.current,record.current?.draft||empty)) {
          dirty.current=false
          setState(record.current?'saved':'empty')
          setProblem('')
          break
        }
        if (!navigator.onLine) {
          setState('failed')
          setProblem('网络已断开。修改留在本页，恢复连接后会重试。')
          return
        }
        // Keep this exact id and payload until acknowledged, even when more input arrives in flight.
        const request=packet.current||{id:key.current,stamp:record.current?.entry.stamp||0,
          draft:value.current,request:crypto.randomUUID(),imported:imported.current}
        imported.current=false
        packet.current=request
        setState('saving')
        setProblem('')
        try {
          const saved:Saved=await api.save(request.id,request.stamp,request.draft,request.request,request.imported)
          if(!mounted.current) return
          accept(saved.current)
          packet.current=undefined
          dirty.current=!sameDraft(value.current,saved.current.draft)
          if (!dirty.current) setState('saved')
        } catch(e) {
          if(!mounted.current)return
          setState('failed')
          if(e instanceof RequestError && e.status===409) {
            blocked.current=true
            packet.current=undefined
            if(e.data) {
              setConflict({current:e.data.current,local:value.current,number:e.data.alternative,
                localArchived:sameDraft(value.current,request.draft)})
            } else if(record.current) {
              setConflict({current:record.current,local:value.current,number:null,localArchived:false})
            }
            setProblem('这篇文章在其他窗口有变化，请选择要保留的版本。')
          } else {
            if(e instanceof RequestError && e.status>=400 && e.status<500) packet.current=undefined
            setProblem(message(e))
            if(mustLogin(e)) authNeeded()
          }
          return
        }
      }
      return record.current
    }
    active.current=drain().finally(()=>{active.current=null})
    return active.current
  },[loaded,dirty,accept,authNeeded])

  const edit=useCallback((next:Partial<Draft>,fromImport=false)=>{
    if (blocked.current) return
    value.current={...value.current,...next}
    setDraft(value.current)
    if (fromImport) imported.current=true
    dirty.current=true
    setState('dirty')
    setProblem('')
    clearTimeout(timer.current)
    timer.current=window.setTimeout(()=>void sync(),1250)
  },[dirty,sync])

  const resolve=useCallback((option:'mine'|'theirs'|'copy')=>{
    if (!conflict) return
    blocked.current=false
    setConflict(undefined)
    setProblem('')
    if(option==='copy') {
      key.current=crypto.randomUUID()
      record.current=undefined
      setHead(undefined)
    } else {
      accept(conflict.current)
      if (option==='theirs') {
        value.current=conflict.current.draft
        setDraft(value.current)
        dirty.current=false
        setState('saved')
        return
      }
    }
    dirty.current=true
    void sync()
  },[accept,conflict,dirty,sync])

  useEffect(()=>{
    mounted.current=true
    dirty.current=false
    void open()
    return ()=>{mounted.current=false;clearTimeout(timer.current)}
  },[open,dirty])
  useEffect(()=>{
    const send=()=>{if(dirty.current) void sync()}
    const onAuth=()=>{if(!loaded) void open();else send()}
    const hidden=()=>{if(document.hidden) send()}
    const warn=(event:BeforeUnloadEvent)=>{
      if (dirty.current) {event.preventDefault();event.returnValue=true}
    }
    window.addEventListener('online',send)
    window.addEventListener('capy:reauth',onAuth)
    document.addEventListener('visibilitychange',hidden)
    window.addEventListener('beforeunload',warn)
    return ()=>{
      window.removeEventListener('online',send)
      window.removeEventListener('capy:reauth',onAuth)
      document.removeEventListener('visibilitychange',hidden)
      window.removeEventListener('beforeunload',warn)
    }
  },[dirty,sync,loaded,open])
  return {draft,head,edit,loaded,openError,open,sync,state,problem,conflict,resolve,value}
}
