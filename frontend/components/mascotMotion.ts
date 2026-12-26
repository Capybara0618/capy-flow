import type {Pose} from './mascotRig'

export type Action='lean'|'sniff'|'ear'|'cup'|'paw'|'toe'|'wake'|'shy'|'purr'

const clamp=(x:number)=>Math.max(-1,Math.min(1,x))
function pulse(t:number,start:number,length:number){
  const x=(t-start)/length
  return x<0||x>1?0:Math.sin(x*Math.PI)**2
}
function ease(x:number){
  const u=Math.max(0,Math.min(1,x))
  return u*u*(3-2*u)
}
function gesture(t:number,delay:number,inTime:number,hold:number,outTime:number){
  return ease((t-delay)/inTime)*(1-ease((t-delay-inTime-hold)/outTime))
}
// Closed-form damped springs keep momentum when another touch interrupts a pose.
// A lost frame never makes the ear or lead unstable, even at variable frame rates.
function spring(speed:number,damping=.79){
  const a=speed*damping,w=speed*Math.sqrt(1-damping*damping)
  let value=0,velocity=0
  return (target:number,dt:number)=>{
    const d=value-target,b=(velocity+a*d)/w
    const decay=Math.exp(-a*dt),c=Math.cos(w*dt),s=Math.sin(w*dt)
    const next=decay*(d*c+b*s)
    velocity=decay*w*(b*c-d*s)-a*next
    value=target+next
    return value
  }
}
// Each mounted character owns a local clock. Pausing the canvas also pauses
// touch and idle clips. The two original tapes instead follow media time.
export function createMotion(random=Math.random){
  let clock=0,settledAt=-10,pausedAt=-10,startedAt=-10,switchedAt=-10
  let action:Action|undefined,ambient:'ear'|'sniff'|'toe'|'peek'|undefined
  let onset=0,ambientStart=0,quiet=0,snooze=0,level=0,breathing=0
  let looking=0,height=0,lookedAt=-10,approach=-10,side=1,held=false
  let idleAt=5+random()*2,idleIndex=Math.floor(random()*4)
  let wasPlaying=false,track='',beat=0
  const eyes=spring(10,.83),vertical=spring(9),tilt=spring(13),neck=spring(20,.8)
  const turn=spring(17),roll=spring(16,.75),nearEar=spring(37,.54),farEar=spring(31,.58)
  const cable=spring(14,.43),tip=spring(11,.54),cup=spring(36,.57)
  const leftPaw=spring(17),rightPaw=spring(14),rightFoot=spring(24,.64),leftFoot=spring(19,.71)
  const muzzle=spring(36),chin=spring(22,.72),chest=spring(13)
  let lastRoll=0
  const lid=spring(42,.91),cheek=spring(21,.81),gaze=spring(32,.87),dip=spring(29,.9)
  function pose(dt:number,night:boolean,playing:boolean,source:string,seconds:number):Pose{
    clock+=dt
    if(wasPlaying&&!playing)pausedAt=clock
    if(playing&&(!wasPlaying||track!==source))startedAt=clock
    if(playing){
      track=source
      // Eight-beat phrases at the approximate pulse of each recording. No
      // audio graph, second download or decoding work on the visitor's phone.
      beat=seconds*(track.endsWith('rain.mp3')?74:92)/60
    }
    wasPlaying=playing
    level+=(Number(playing)-level)*(1-Math.exp(-dt*(playing?5:8)))
    quiet=playing||held||clock-lookedAt<.6?0:quiet+dt
    const sleepy=quiet>(night?33:55)
    snooze+=(Number(sleepy)-snooze)*(1-Math.exp(-dt*(sleepy?1.15:4)))
    if(clock>=idleAt&&!action&&!held&&!playing&&snooze<.4&&clock-lookedAt>1.2){
      idleIndex=(idleIndex+1+Math.floor(random()*3))%4
      ambient=(['ear','sniff','toe','peek'] as const)[idleIndex]
      ambientStart=clock;idleAt=clock+6+random()*7
    }
    const elapsed=clock-onset
    if(!held&&elapsed>1.85)action=undefined
    if(clock-ambientStart>2.05)ambient=undefined
    const which=action||ambient
    const t=action?elapsed:clock-ambientStart
    const poseTime=held?Math.min(t,.38):t
    const respond=which?gesture(poseTime,0,.18,.20,.72):0
    const gather=which?pulse(t,0,.14):0
    const settle=which&&!held?pulse(t,.82,.64):0
    const snort=which==='sniff'?pulse(t,.02,.26)+.75*pulse(t,.37,.35):0
    const wake=which==='wake'?gesture(t,.13,.44,.14,.72):0
    const flick=which==='ear'||which==='wake'
    const purr=which==='purr'?respond:0
    const paw=which==='paw'?respond:purr*.69
    const shy=which==='shy'?respond:0
    const adjust=which==='cup'?respond:0
    const lean=which==='lean'?respond:purr
    const settled=clock-settledAt
    const landingNod=pulse(settled,0,.32)-.44*pulse(settled,.30,.5)
    const welcome=pulse(clock-approach,.03,.8)
    const attention=(held?1:1-.86*ease((clock-lookedAt-1.28)/1.86))*(1-snooze)
    const horizontal=eyes(looking*attention,dt)
    const upDown=vertical(height*attention,dt)
    const reach=tilt(side,dt)

    const listen=level*(1-.93*respond)
    const pickup=pulse(clock-startedAt,0,.49)
    const bar=Math.floor((beat+.46)/4)
    const step=(beat+.46)%4
    const rain=track.endsWith('rain.mp3')
    const emphasis=rain ? .60 : 1
    const nod=listen*emphasis*(pulse(step,0,.70)+(bar%3===1 ? .33 : .78)*pulse(step,2,.73)
      +(!rain&&bar%2 ? .48*pulse(step,3,.58):0)-.31*pulse(step,.75,1.12))
    const sway=listen*Math.sin(beat*Math.PI/4)*(.76+.19*Math.sin(beat*.23))
    const ring=listen*emphasis*pulse(step%2,.13,.68)
    const tap=which==='toe'?pulse(t,.06,.41)+.45*pulse(t,.48,.49):0
    const change=clock-switchedAt
    const blink=1-pulse(t,.67,.18)
    // Eyes lead the heavier neck. Peek at the finger, hold, blink, breathe out.
    // During a scratch the head tips into the hand and the same seam smiles.
    const look=action ? which==='wake'?gesture(t,.23,.15,.73,.55)*blink
      : which==='sniff'||which==='ear'?gesture(t,0,.115,.74,.46)*blink
      : which==='toe'?gesture(t,.11,.2,.26,.53)*.75:0
      : Math.max(.83*gesture(clock-approach,0,.15,.66,.49),.78*gesture(settled,.18,.17,.61,.46),
        .87*gesture(clock-pausedAt,.07,.16,.53,.49),.92*gesture(change,.06,.2,.54,.52),
        which==='peek'?gesture(t,.03,.32,.73,.67)*blink:0)
    const smile=Math.max(lean,.84*shy,.77*paw,.68*adjust,.50*pickup,.32*ring)
    const curious=which==='peek'?look:0
    const greeting=night?-pulse(change,0,.85):pulse(change,0,.73)

    // The quiet pause after exhalation varies slowly from breath to breath.
    breathing=(breathing+dt*(1-.21*snooze+.055*level)/(4.48+.27*Math.sin(.46*clock)+.16*Math.sin(.91*clock)))%1
    const inhale=gesture(breathing,0,.385,.024,.526)
    const sigh=inhale*(1+.22*snooze)+.09*Math.sin(breathing*2*Math.PI)
    const angle=roll(-.035*nod+.057*sway+.087*lean*reach+.061*adjust+.039*curious-.024*greeting
      +.024*(flick?respond*side:0)+.022*horizontal+.013*landingNod+.006*sigh,dt)
    const angularVelocity=dt>0?clamp((angle-lastRoll)/(dt*.34)):0
    lastRoll=angle
    // The short lead at the cup responds before the suspended loop. The fixed
    // jack has no weight on either spring, so the plug never skates along the case.
    const tension=cable(.72*nod+.67*adjust-.8*angularVelocity+.31*lean*reach+.46*landingNod,dt)
    const flip=(start:number)=>pulse(t,start,.21)-.41*pulse(t,start+.16,.17)+.44*pulse(t,start+.36,.24)
    const nearDelay=side>0?0:.105
    const farDelay=side>0 ? .115 : 0
    const rightTwitch=(flick?flip(nearDelay):0)+.6*pulse(settled,.18,.25)
      +.38*pulse(clock-pausedAt,.18,.26)+.39*ring+.48*pickup+.35*purr+.21*welcome+.31*adjust-.18*angularVelocity
    const leftTwitch=(flick?flip(farDelay):0)+.47*pulse(settled,.31,.3)
      +.2*nod+.19*pulse(clock-approach,.25,.38)+.13*angularVelocity
    const nuzzle=lean*(1+.12*Math.sin(clock*5))
    const stretch=gesture(clock-startedAt,0,.13,.14,.50)
    return {
      peek:Math.max(0,Math.min(1,lid(look*(1-snooze)*(1-smile),dt))),
      smile:Math.max(0,Math.min(1,cheek(smile,dt))),
      glance:gaze(clamp(looking*attention+(which==='sniff'?-.76:which==='ear' ? .67*side:0)-.54*curious),dt),
      dip:dip(which==='toe' ? .9:which==='ear'?-.55:height*attention,dt),
      breath:chest(.34*stretch+sigh+.69*paw+.83*wake+.13*welcome+.17*snort-.19*gather-.08*settle,dt),
      pitch:neck(.089*nod+.108*snooze-.057*shy-.074*nuzzle-.084*wake+.047*upDown
        -.029*stretch-.019*greeting+.043*(which==='toe'?respond:0)
        -.021*welcome+.022*landingNod+.011*gather-.008*settle+.009*Math.sin(6.28*breathing),dt),
      roll:angle,
      yaw:turn(.075*horizontal+.060*nuzzle*reach-.049*snort+.074*shy+.034*sway-.043*curious
        -.009*welcome+.009*Math.sin(4.3*breathing)*sigh,dt),
      left:leftPaw(.15*sigh+1.02*paw+.54*wake-.18*snooze-.13*gather+.13*nod,dt),
      right:rightPaw(.15*sigh+.86*paw+.63*wake-.2*snooze-.09*gather+.08*sway
        +(which==='cup' ? .99*gesture(t,.12,.24,.11,.65):0),dt),
      toe:rightFoot(tap+.57*nod+.39*purr+.14*landingNod,dt),
      farToe:leftFoot((which==='toe' ? .65*pulse(t,.23,.49):0)+.45*listen*pulse(step,1,.66),dt),
      sniff:muzzle(snort+.18*welcome-.14*shy,dt),
      chin:chin(.42*snort+.8*wake+.5*nuzzle+.28*sigh+.37*nod,dt),
      ear:nearEar(rightTwitch,dt),farEar:farEar(leftTwitch,dt),
      cup:cup((ring+adjust)*Math.sin(clock*31)+.25*angularVelocity,dt),light:ring+.54*adjust,
      wire:tension,tail:tip(tension*.89-.20*angularVelocity,dt)
    }
  }
  return {
    pose,
    get active(){return !!(action||ambient||wasPlaying||held||clock-lookedAt<1.6||
      clock-settledAt<1.55||clock-pausedAt<1.4||clock-switchedAt<1.5)},
    get asleep(){return snooze>.6&&action!=='wake'&&!wasPlaying},
    land(){settledAt=clock},
    light(){switchedAt=clock;quiet=0},
    look(x:number,y:number){
      const strength=1-ease((Math.hypot(x-611,(y-376)*.78)-378)/362)
      if(!strength&&!held){looking=0;height=0;return}
      if(clock-lookedAt>3.5)approach=clock
      lookedAt=clock
      looking=clamp((x-597)/345)*(held?1:strength)
      height=clamp((y-344)/451)*(held?1:strength)
      if(held)side=clamp((x-600)/200)
    },
    engage(what:Action,x:number,hold=false){
      quiet=0;ambient=undefined;idleAt=clock+7+random()*6
      held=hold;side=x>620?1:-1
      action=what;onset=clock
    },
    leave(){
      if(held)onset=Math.max(onset,clock-.38)
      held=false;looking=0;height=0
    },
    rest(){
      held=false;action=undefined;ambient=undefined;quiet=0;looking=height=0
      lookedAt=approach=-10
    }
  }
}
