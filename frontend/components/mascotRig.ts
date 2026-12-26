// The approved view is fixed. The square plate is the orthographic projection of
// the visible surface, in a 1254-unit frame. z is positive towards the reader.
// Only that surface is authored here: no invented side or rear views.
export type Pose={
  breath:number; pitch:number; yaw:number; roll:number; sniff:number; ear:number
  left:number;right:number;toe:number;cup:number;wire:number;light:number
}
const size=1254
const smooth=(a:number,b:number,x:number)=>{
  const n=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return n*n*(3-2*n)
}
function geometry(){
  // Ellipsoidal caps describe the visible head, muzzle, separate forearms, ears
  // and belly. Blend joint weights over the soft fur. The transport stays fixed.
  const n=154
  const vertices=new Float32Array((n+1)*(n+1)*16)
  const faces=new Uint16Array(n*n*6)
  let vertex=0,triangle=0
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=i*size/n,y=j*size/n
    const radial=(cx:number,cy:number,rx:number,ry:number,slope=0)=>
      ((x-cx)/rx)**2+((y-cy-slope*(x-cx))/ry)**2
    const cap=(distance:number,radius:number)=>Math.sqrt(Math.max(0,1-distance))*radius
    const weight=(d:number,inner=.5,outer=1.5)=>1-smooth(inner,outer,d)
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
    const wire=weight(((x-lineX)/55)**2,.06,1.35)*smooth(380,472,y)*(1-smooth(604,845,y))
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
    if(i<n&&j<n){
      const a=j*(n+1)+i,b=a+n+1
      faces.set([a,b,a+1,a+1,b,b+1],triangle)
      triangle+=6
    }
  }
  return {vertices,faces}
}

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
  p.y-=breath*(6.+3.*max(body.y,body.z));
  vec3 far=p-vec3(481.,525.,82.);
  far.xy=spin(hands.x*.17)*far.xy;
  far.yz=spin(hands.x*.14)*far.yz;
  p=mix(p,far+vec3(481.,525.,82.),body.y);
  vec3 paw=p-vec3(736.,533.,117.);
  paw.xy=spin(hands.y*.17)*paw.xy;
  paw.yz=spin(hands.y*.13)*paw.yz;
  p=mix(p,paw+vec3(736.,533.,117.),body.z);
  p.y-=hands.z*(body.w*16.+detail.y*10.);
  p.x+=hands.z*(body.w*5.-detail.y*6.);
  // Scent: lift the muzzle and flare each nostril around its own centre.
  p.xy+=face.x*accents.x*vec2(-6.,-11.);
  vec2 delta=p.xy-vec2(surface.x<425.?390.:461.,298.);
  p.xy+=delta*(.19*accents.x*(1.-smoothstep(12.,36.,length(delta))));
  vec2 hinge=vec2(775.,209.);
  p.xy=mix(p.xy,hinge+spin(.245*accents.y)*(p.xy-hinge),face.y);
  hinge=vec2(509.,183.);
  p.xy=mix(p.xy,hinge+spin(-.16*accents.y)*(p.xy-hinge),face.z);
  vec3 origin=vec3(638.,479.,19.);
  vec3 head=p-origin;
  head.yz=spin(-neck.y)*head.yz;
  head.xz=spin(-neck.z)*head.xz;
  head.xy=spin(neck.w)*head.xy;
  head.y+=neck.y*51.-inhale*1.9;
  p=mix(p,head+origin,max(surface.w,wire));
  p.x+=wire*hands.w*6.5;
  p.xy+=face.w*accents.z*vec2(4.2,-1.1);
  luminance=1.+surface.w*(detail.z*neck.z*.38-detail.w*neck.y*.48)
    +.016*breath+face.w*accents.w*.095+face.x*accents.x*.032;
  gl_Position=vec4(p.x/627.-1.,1.-p.y/627.,-p.z/900.,1.);
}`
const fragmentShader=`
precision highp float;
uniform sampler2D plate;
varying vec2 uv;
varying float luminance;
void main(){
  vec3 rgb=texture2D(plate,uv).rgb;
  gl_FragColor=vec4(rgb*luminance,1.);
}`

export function mountRig(canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl',{alpha:false,depth:true,antialias:false,powerPreference:'low-power'})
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
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null}
  gl.useProgram(program)
  const {vertices,faces}=geometry()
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
  const texture=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
  gl.enable(gl.DEPTH_TEST)
  // Keep one drawing buffer for the lifetime of this view. Resizing an active
  // WebGL backing store can leave a blank layer during WebKit viewport changes.
  let pixels=0
  return {
    load(img:HTMLImageElement){
      if(!pixels){
        pixels=Math.min(img.naturalWidth,Math.max(620,Math.round(img.clientHeight*devicePixelRatio*1.25)))
        canvas.width=canvas.height=pixels
      }
      gl.viewport(0,0,pixels,pixels)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img)
    },
    frame(p:Pose){
      gl.uniform4f(neck,p.breath,p.pitch,p.yaw,p.roll)
      gl.uniform4f(hands,p.left,p.right,p.toe,p.wire)
      gl.uniform4f(accents,p.sniff,p.ear,p.cup,p.light)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0)
    },
    dispose(){
      gl.deleteTexture(texture);gl.deleteBuffer(points);gl.deleteBuffer(indices);gl.deleteProgram(program)
    }
  }
}
