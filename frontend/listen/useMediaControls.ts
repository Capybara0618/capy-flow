import {useEffect,useRef,type RefObject} from 'react'

type Controls={
  audio:RefObject<HTMLAudioElement|null>
  playing:boolean
  pending:boolean
  duration:number
  toggle:()=>void
  pause:()=>void
  skip:(direction:number)=>void
  seek:(time:number)=>void
}

// Support is per action, even where a browser exposes navigator.mediaSession.
// Keep handlers for the lifetime of this deck, across ordinary route changes.
export function useMediaControls(player:Controls,title:string,enabled:boolean){
  const latest=useRef(player)
  useEffect(()=>{latest.current=player})
  useEffect(()=>{
    const session=navigator.mediaSession
    if(!enabled||!session)return
    const move=(delta:number)=>{
      const p=latest.current
      p.seek((p.audio.current?.currentTime||0)+delta)
    }
    const actions:Partial<Record<MediaSessionAction,MediaSessionActionHandler>>={
      play:()=>{const p=latest.current;if(!p.playing&&!p.pending)p.toggle()},
      pause:()=>latest.current.pause(),
      stop:()=>{const p=latest.current;p.pause();p.seek(0)},
      previoustrack:()=>latest.current.skip(-1),
      nexttrack:()=>latest.current.skip(1),
      seekbackward:e=>move(-(e.seekOffset||5)),
      seekforward:e=>move(e.seekOffset||5),
      seekto:e=>{if(e.seekTime!==undefined)latest.current.seek(e.seekTime)}
    }
    const supported:MediaSessionAction[]=[]
    for(const action of Object.keys(actions) as MediaSessionAction[]){
      try{session.setActionHandler(action,actions[action]!);supported.push(action)}catch{}
    }
    return ()=>{
      for(const action of supported)try{session.setActionHandler(action,null)}catch{}
      try{session.metadata=null}catch{}
      try{session.playbackState='none'}catch{}
      try{session.setPositionState()}catch{}
    }
  },[enabled])
  useEffect(()=>{
    if(!enabled||!navigator.mediaSession||typeof MediaMetadata==='undefined')return
    try{
      navigator.mediaSession.metadata=new MediaMetadata({
        title,artist:'Capy Flow',album:'椰猪之家 · 听歌房',
        artwork:[{src:'/apple-touch-icon.png',type:'image/png'}]
      })
    }catch{}
  },[enabled,title])
  useEffect(()=>{
    const session=navigator.mediaSession
    const el=player.audio.current
    if(!enabled||!session||!el)return
    try{session.playbackState=player.playing?'playing':'paused'}catch{}
    // The OS advances the clock between state changes.
    const update=()=>{
      try{
        if(el.error||!Number.isFinite(el.duration)||!el.duration)session.setPositionState()
        else session.setPositionState({duration:el.duration,position:Math.min(el.currentTime,el.duration),playbackRate:el.playbackRate})
      }catch{}
    }
    update()
    el.addEventListener('seeked',update)
    return ()=>el.removeEventListener('seeked',update)
  },[enabled,player.audio,player.duration,player.playing,player.pending,title])
}
