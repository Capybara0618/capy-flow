// The approved view is fixed. The square plate is the orthographic projection of
// the visible surface, in a 1254-unit frame. z is positive towards the reader.
// Only that surface is authored here: no invented side or rear views.
export type Pose={
  breath:number; pitch:number; yaw:number; roll:number; sniff:number; ear:number
  left:number;right:number;toe:number;cup:number;wire:number;light:number
  farEar:number;farToe:number;tail:number;chin:number
  peek:number;smile:number;glance:number;dip:number
}
const size=1254
const smooth=(a:number,b:number,x:number)=>{
  const n=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return n*n*(3-2*n)
}
function idle(){
  return new Promise<void>(done=>{
    if(typeof requestIdleCallback==='function')requestIdleCallback(()=>done(),{timeout:65})
    else setTimeout(done,7)
  })
}
const cap=(distance:number,radius:number)=>Math.sqrt(Math.max(0,1-distance))*radius
const weight=(d:number,inner=.5,outer=1.5)=>1-smooth(inner,outer,d)
async function geometry(){
  // Ellipsoidal caps describe the visible head, muzzle, separate forearms, ears
  // and belly. Blend joint weights over the soft fur. The transport stays fixed.
  // Sparse outside the silhouette and below the feet. Keep the original spacing
  // around the cheek and ears, and never monopolise the main thread on a phone.
  const xs=[0,94,149,...Array.from({length:110},(_,i)=>182+i*8),1090,1160,size]
  const ys=[...Array.from({length:125},(_,i)=>i*8),1050,1160,size]
  const n=xs.length
  const vertices=new Float32Array(n*ys.length*16)
  const faces=new Uint16Array((n-1)*(ys.length-1)*6)
  let vertex=0,triangle=0
  let x=0,y=0,budget=performance.now()+2.2
  const radial=(cx:number,cy:number,rx:number,ry:number,slope=0)=>
    ((x-cx)/rx)**2+((y-cy-slope*(x-cx))/ry)**2
  for(let j=0;j<ys.length;j++)for(let i=0;i<n;i++){
    if(i===0&&performance.now()>budget){await idle();budget=performance.now()+2.2}
    x=xs[i];y=ys[j]
    const skull=radial(630,320,310,210,-.09),snout=radial(435,344,121,142)
    const farArm=radial(428,615,91,137,-.6),nearArm=radial(648,602,146,94,-.64)
    const headband=radial(666,275,234,252)
    const ear=radial(763,164,66,66),farEar=radial(527,148,79,62)
    const cup=radial(849,336,109,135)
    const abdomen=radial(617,676,342,226)
    const legs=radial(557,898,97,92,-.46)
    const farLeg=radial(348,835,94,125,.43)
    const h=weight(skull,.82,1.82)
    const crown=weight(headband,1.05,1.69)*(1-smooth(160,245,y))*smooth(0,19,y)
    const head=Math.max(h,crown,weight(cup,.90,1.75),weight(snout,.95,1.84))
    const belly=weight(abdomen,.49,1.19)*(1-smooth(760,865,y))
    const chair=smooth(776,866,y)
    const hand1=weight(farArm,.27,1.35)*(1-chair)
    const hand2=weight(nearArm,.40,1.32)*(1-chair)
    // Follow the cable's centreline. Transfer the cup's motion to a slack
    // segment under gravity, tapering continuously to the stationary jack.
    const lineX=875-44*Math.cos((y-493)*.0114)
    const wire=weight(((x-lineX)/48)**2,.11,1.35)*smooth(380,472,y)*(1-smooth(647,850,y))
    const zHead=cap(skull,212)+cap(snout,104)+cap(ear,27)+cap(farEar,16)
    const zBody=cap(abdomen,177)+Math.max(cap(farArm,57),cap(nearArm,81))
    const z=Math.max(zHead,zBody,cap(cup,63)+103*weight(cup),cap(legs,130),cap(farLeg,117))
    vertices.set([
      x,y,z,head,
      belly,hand1,hand2,weight(legs,.25,1.4)*(1-smooth(940,977,y))*(1-smooth(619,663,x)),
      weight(snout,.45,1.25),weight(ear,.24,1.16),weight(farEar,.28,1.14),weight(cup,.45,1.20),
      wire,weight(farLeg,.24,1.4)*(1-smooth(880,937,y)),(x-630)/310,(y-320)/210
    ],vertex)
    vertex+=16
    if(i<n-1&&j<ys.length-1){
      const a=j*n+i,b=a+n
      faces.set([a,b,a+1,a+1,b,b+1],triangle)
      triangle+=6
    }
  }
  return {vertices,faces}
}
let shared:ReturnType<typeof geometry>|undefined

// Joint rotations use the local shoulder, neck and ear roots, not the frame centre.
// The nose projects further from the camera-facing shoulder, so it travels further
// than the ear during a nod. Surface lighting follows the new head normal.
const vertexShader=`
attribute vec4 surface;
attribute vec4 body;
attribute vec4 face;
attribute vec4 detail;
uniform vec4 neck;
uniform vec4 hands;
uniform vec4 accents;
uniform vec4 follow;
uniform vec4 expression;
varying vec2 uv;
varying float luminance;
mat2 spin(float a){
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
void main(){
  vec3 p=surface.xyz;
  uv=p.xy/1254.;
  float inhale=neck.x;
  float wire=detail.x;
  float torso=body.x*(1.-wire);
  float breath=inhale*torso;
  p.z+=breath*16.;
  p.x+=breath*clamp((p.x-621.)/248.,-1.,1.)*8.;
  p.y-=breath*(8.+2.*max(body.y,body.z));
  vec3 far=p-vec3(481.,525.,82.);
  far.xy=spin(hands.x*.17)*far.xy;
  far.yz=spin(hands.x*.14)*far.yz;
  p=mix(p,far+vec3(481.,525.,82.),body.y);
  vec3 paw=p-vec3(736.,533.,117.);
  paw.xy=spin(hands.y*.17)*paw.xy;
  paw.yz=spin(hands.y*.13)*paw.yz;
  p=mix(p,paw+vec3(736.,533.,117.),body.z);
  p.y-=hands.z*body.w*16.+follow.y*detail.y*12.;
  p.x+=hands.z*body.w*5.-follow.y*detail.y*6.;
  // Scent: lift the muzzle and flare each nostril around its own centre.
  p.xy+=face.x*accents.x*vec2(-6.,-11.);
  vec2 delta=p.xy-vec2(surface.x<425.?390.:461.,298.);
  p.xy+=delta*(.19*accents.x*(1.-smoothstep(12.,36.,length(delta))));
  p.y+=follow.w*(1.-smoothstep(20.,102.,length((surface.xy-vec2(445.,418.))*vec2(.76,1.))))*6.5;
  vec2 hinge=vec2(775.,209.);
  p.xy=mix(p.xy,hinge+spin(.245*accents.y)*(p.xy-hinge),face.y);
  hinge=vec2(509.,183.);
  p.xy=mix(p.xy,hinge+spin(-.21*follow.x)*(p.xy-hinge),face.z);
  // Lift the stitched upper lid from its centre, keeping both corners
  // attached. A contented squint curves the seam without exposing the eye.
  vec2 lid=surface.xy-vec2(682.,245.);
  float arch=1.-smoothstep(7.,52.,abs(lid.x));
  float brow=1.-smoothstep(7.,73.,abs(lid.y));
  p.y-=brow*arch*(expression.x*25.+expression.y*14.);
  p.y-=expression.y*6.*(1.-smoothstep(12.,88.,length(surface.xy-vec2(629.,315.))));
  vec3 origin=vec3(638.,479.,19.);
  vec3 head=p-origin;
  head.yz=spin(-neck.y)*head.yz;
  head.xz=spin(-neck.z)*head.xz;
  head.xy=spin(neck.w)*head.xy;
  head.y+=neck.y*51.-inhale*1.9;
  float distanceDown=smoothstep(455.,745.,surface.y);
  p=mix(p,head+origin,max(surface.w,wire*(1.-distanceDown)));
  p.x+=wire*mix(hands.w,follow.z,distanceDown)*8.;
  p.xy+=face.w*accents.z*vec2(4.2,-1.1);
  luminance=1.+surface.w*(detail.z*neck.z*.38-detail.w*neck.y*.48)
    +.016*breath+face.w*accents.w*.095+face.x*accents.x*.032;
  gl_Position=vec4(p.x/627.-1.,1.-p.y/627.,-p.z/900.,1.);
}`
const fragmentShader=`
precision highp float;
uniform sampler2D plate;
uniform float daylight;
uniform vec4 expression;
varying vec2 uv;
varying float luminance;
void main(){
  vec3 rgb=texture2D(plate,uv).rgb;
  // Shade the visible part of a small glossy, chestnut eye. Its highlight
  // comes from above the snout while the iris tracks the point of interest.
  // All distances are local to the lid, before head rotation and projection.
  vec2 local=uv*1254.-vec2(682.,245.);
  if(expression.x>.01 && abs(local.x)<38. && abs(local.y)<52.){
    float open=expression.x;
    float x=local.x/26.;
    float seam=5.+.04*local.x-2.6*x*x;
    float gap=open*29.*sqrt(max(0.,1.-x*x));
    float y=local.y-seam;
    float rim=min(y,gap-y);
    vec2 point=vec2(local.x,1.23*y-20.*open)-expression.zw*vec2(5.,3.5);
    float r=length(point);
    vec3 normal=vec3(point/30.,sqrt(max(0.,1.-r*r/900.)));
    float glow=max(0.,dot(normal,normalize(vec3(-.5,-.6,.65))));
    float shine=1.-smoothstep(2.4,5.1,length(point+vec2(8.,6.)));
    float spark=1.-smoothstep(1.,2.6,length(point-vec2(6.,5.)));
    vec3 amber=mix(vec3(.13,.077,.051),vec3(.44,.24,.10),smoothstep(10.,23.,r));
    vec3 eye=amber*(.52+.48*smoothstep(-2.,17.,y))+.095*glow*glow
      +vec3(1.,.96,.86)*(shine*.92+spark*.55);
    eye*=mix(.58,1.,smoothstep(0.,5.,rim));
    rgb*=1.-.25*open*smoothstep(-6.,2.,rim);
    rgb=mix(rgb,eye,smoothstep(-1.5,1.6,rim)*smoothstep(0.,4.,gap));
  }
  if(expression.y>.01){
    vec2 cheek=(local-vec2(-20.,66.))/vec2(76.,49.);
    rgb*=mix(vec3(1.),vec3(1.04,.84,.80),expression.y*(1.-smoothstep(0.,1.25,dot(cheek,cheek))));
  }
  // The original #paper SVG matte in sRGB, evaluated while sampling the fur.
  // No intermediate CSS filter pass over a live canvas, even on high-DPI phones.
  float alpha=mix(1.,clamp(5.1-6.*rgb.b,0.,1.),daylight);
  gl_FragColor=vec4(rgb*luminance*alpha,alpha);
}`

export async function mountRig(canvas:HTMLCanvasElement,signal:AbortSignal){
  await idle()
  if(signal.aborted)return null
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,depth:true,antialias:false,powerPreference:'low-power'})
  if(!gl)return null
  const program=gl.createProgram()
  if(!program)return null
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertexShader],[gl.FRAGMENT_SHADER,fragmentShader]] as const) {
    const shader=gl.createShader(kind)
    if(!shader)return null
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  const parallel=gl.getExtension('KHR_parallel_shader_compile')
  gl.linkProgram(program)
  const {vertices,faces}=await (shared??=geometry())
  while(!signal.aborted&&parallel&&!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR))await idle()
  if(signal.aborted||gl.isContextLost()){gl.deleteProgram(program);return null}
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null}
  gl.useProgram(program)
  const points=gl.createBuffer(),indices=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,points)
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW)
  const attributes=['surface','body','face','detail']
  attributes.forEach((name,i)=>{
    const location=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location,4,gl.FLOAT,false,64,i*16)
  })
  const neck=gl.getUniformLocation(program,'neck'),hands=gl.getUniformLocation(program,'hands')
  const accents=gl.getUniformLocation(program,'accents')
  const follow=gl.getUniformLocation(program,'follow'),daylight=gl.getUniformLocation(program,'daylight')
  const expression=gl.getUniformLocation(program,'expression')
  const texture=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
  gl.enable(gl.DEPTH_TEST)
  // Reallocate only after a material source change, within the same draw
  // as the new texture. Avoid clearing WebKit's backing store on tiny resizes.
  let pixels=0
  return {
    load(img:HTMLImageElement){
      const desired=Math.min(img.naturalWidth,1000,Math.max(576,Math.round(img.clientHeight*devicePixelRatio*1.18)))
      if(!pixels||Math.abs(pixels-desired)>pixels*.25){
        pixels=desired
        canvas.width=canvas.height=pixels
      }
      gl.viewport(0,0,pixels,pixels)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
      gl.uniform1f(daylight,img.closest('.night')?0:1)
    },
    frame(p:Pose){
      gl.uniform4f(neck,p.breath,p.pitch,p.yaw,p.roll)
      gl.uniform4f(hands,p.left,p.right,p.toe,p.wire)
      gl.uniform4f(accents,p.sniff,p.ear,p.cup,p.light)
      gl.uniform4f(follow,p.farEar,p.farToe,p.tail,p.chin)
      gl.uniform4f(expression,p.peek,p.smile,p.glance,p.dip)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0)
    },
    dispose(){
      gl.deleteTexture(texture);gl.deleteBuffer(points);gl.deleteBuffer(indices);gl.deleteProgram(program)
    }
  }
}
