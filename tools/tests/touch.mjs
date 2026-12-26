import {engine} from './browser.mjs'

// Chromium receives touch contact, scrolling and cancellation through its input
// pipeline. Desktop WebKit supports native taps, with pointer drags via mouse.
export async function finger(p){
  const dev=engine==='edge'?await p.context().newCDPSession(p):null
  const send=(type,x,y)=>dev.send('Input.dispatchTouchEvent',{type,
    touchPoints:x===undefined?[]:[{x,y,id:1,radiusX:4,radiusY:4,force:.64}]})
  const start=async(x,y)=>{
    if(dev)return send('touchStart',x,y)
    await p.mouse.move(x,y)
    await p.mouse.down()
  }
  const move=(x,y)=>dev?send('touchMove',x,y):p.mouse.move(x,y)
  const end=()=>dev?send('touchEnd'):p.mouse.up()
  const cancel=()=>dev?send('touchCancel'):p.mouse.up()
  return {start,move,end,cancel,async drag(x,y,dx,dy,steps=6){
    await start(x,y)
    for(let i=1;i<=steps;i++)await move(x+i*dx/steps,y+i*dy/steps)
    await end()
  }}
}
