import {useEffect,useRef} from 'react'
import {animate} from './mascotStage'

// Local hub coordinates are circular. The surrounding ellipse takes the tape
// window's camera angle into account without rotating the casing or its highlights.
function Hub({x,y}:{x:number;y:number}){
  return <g transform={'translate('+x+' '+y+') skewY(5) scale(.76 1)'}>
    <circle r="26" fill="#35271e"/>
    <g className="mascot-hub">
      {[0,60,120,180,240,300].map(a=><path key={a} transform={'rotate('+a+')'}
        d="M-4 -28h8v8l-2 1h-4l-2 -1Z" fill="url(#hub-teeth)"/>)}
      <path d="M-17 8q-5-10 2-19" fill="none" stroke="#5e4731" strokeWidth="2.5" strokeLinecap="round"/>
    </g>
  </g>
}
const star='M0 -35Q2 -3 28 0Q3 2 0 35Q-3 2-28 0Q-2-2 0-35'
const note='M-6 3V-28L21-34V-6C21 5 1 9 1-1Q1-10 15-10V-24L0-20V-1C0 12-20 16-20 6Q-20-2-6 0Z'
export default function Mascot(){
  const shell=useRef<HTMLDivElement>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const dispose=animate(shell.current!,canvas.current!)
    const root=document.documentElement
    root.dataset.petReady='true'
    window.dispatchEvent(new Event('capy:pet-ready'))
    return ()=>{delete root.dataset.petReady;dispose()}
  },[])
  return <>
    <canvas ref={canvas} className="mascot-skin" hidden aria-hidden="true"/>
    <div ref={shell} className="mascot-scene" data-awake="false">
      <button id="pat" aria-label="摸摸水豚" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home" aria-describedby="mascot-keys"/>
      <span className="sr" id="mascot-keys">上下键选择位置，回车或空格轻触，左右键轻抚，Home 键恢复随机回应。</span>
      <span className="sr" role="status"/>
      <span className="mascot-touch" aria-hidden="true"/>
      <svg className="mascot-feedback" viewBox="0 0 1254 1254" aria-hidden="true">
        <defs><linearGradient id="hub-teeth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6c5a8"/><stop offset="1" stopColor="#b38c6a"/>
        </linearGradient></defs>
        <g className="mascot-spools"><Hub x={414} y={1031}/><Hub x={579} y={1047}/></g>
        <g className="mascot-notes"><path d={note}/><path d={note}/></g>
        <g className="mascot-wisp" stroke="currentColor" fill="none" strokeWidth="7" strokeLinecap="round">
          <path d="M312 277Q288 258 274 268M310 306Q286 305 271 327"/>
        </g>
        <g className="mascot-glint"><path d={star} transform="translate(933 202)"/>
          <path d={star} transform="translate(979 151) scale(.55)"/></g>
        <g className="mascot-tap" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round">
          <path d="M446 918l-26-23m20 54-40-4"/>
        </g>
        <g className="mascot-joy" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round">
          <path d="M946 196l37-28m-29 64 51-7m-45 44 28 12"/>
        </g>
        <g className="mascot-dream" fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
          <path d="M969 213h39l-40 38h42"/><path d="M1019 130h52l-51 54h54"/>
        </g>
        <g className="mascot-heart">
          <path d="M390 141c-24-21-60-49-43-71 15-20 39-10 43 7 13-30 52-25 51 3-1 20-29 44-51 61"/>
        </g>
      </svg>
    </div>
  </>
}
