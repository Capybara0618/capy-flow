// A self-contained 3D movement study. Y up, +Z toward the face. No external assets.
function makeCapy(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
 if(!gl)return null
 const {sin,cos,PI,sqrt,abs,max,min,pow}=Math,TAU=2*PI
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i])
 const mul=(a,s)=>a.map(x=>x*s),norm=a=>mul(a,1/(Math.hypot(...a)||1))
 const cross=([x,y,z],[X,Y,Z])=>[y*Z-z*Y,z*X-x*Z,x*Y-y*X]
 const mix=(a,b,t)=>add(mul(a,1-t),mul(b,t))
 const ident=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 const tr=(x,y,z)=>[...ident.slice(0,12),x,y,z,1]
 const sc=(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]
 const rx=a=>[1,0,0,0,0,cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1]
 const ry=a=>[cos(a),0,-sin(a),0,0,1,0,0,sin(a),0,cos(a),0,0,0,0,1]
 const rz=a=>[cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1,0,0,0,0,1]
 const mat=(...args)=>args.reduce((a,b)=>b.map((_,i)=>{
  const j=i%4,k=i-j
  return a[j]*b[k]+a[j+4]*b[k+1]+a[j+8]*b[k+2]+a[j+12]*b[k+3]
 }))
 const pos=(m,[x,y,z])=>[0,1,2].map(i=>m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12])
 const align=(a,b)=>{
  const y=norm(sub(b,a)),z=norm(cross([1,0,0],y)),x=cross(y,z)
  return [...x,0,...y,0,...z,0,...mix(a,b,.5),1]
 }
 function shader(type,src){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,'#version 300 es\n'+src);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  return sh
 }
 const program=gl.createProgram()
 gl.attachShader(program,shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec3 point;
 layout(location=1) in vec3 normal;
 layout(location=2) in float shade;
 uniform mat4 model,view;
 uniform vec2 scale;
 uniform float reach;
 out vec3 n,p,q,v;
 out float tone;
 void main(){
  p=point;
  q=(model*vec4(point,1.)).xyz;
  // Let the elbows clear the muzzle while keeping both ends of the arm anchored.
  q.yz+=vec2(-.16,.24)*reach*max(0.,1.-p.y*p.y);
  v=mat3(view)*q;
  n=normalize(mat3(view)*transpose(inverse(mat3(model)))*normal);
  tone=shade;
  gl_Position=vec4(v.xy*scale,-v.z*.18,1.);
 }`))
 gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec3 n,p,q,v;
 in float tone;
 uniform vec3 base;
 uniform int material;
 uniform int part;
 uniform bool night,picking;
 uniform mat4 sun,view;
 uniform highp sampler2DShadow shadeMap;
 // Contact hardening near the body, wider soft shadows on the ground.
 float lit(vec3 world,float incidence,float width){
  vec3 s=mat3(sun)*world;
  vec3 uv=vec3(.5+s.xy/6.,.5-s.z/8.);
  if(any(greaterThan(abs(uv.xy-.5),vec2(.48))))return 1.;
  uv.z-=.00135+.0034*(1.-max(incidence,0.));
  float total=0.;
  vec2 offset=vec2(.27,0.);
  for(int i=0;i<12;i++){
   total+=texture(shadeMap,uv+vec3(offset*width,0.));
   offset=mat2(-.7374,.6755,-.6755,-.7374)*offset*(1.+.5/float(i+1));
  }
  return total/12.;
 }
 float hash(vec3 cell){
  vec3 p=fract(cell*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 vec4 ground(){
  vec2 d=abs(q.xz)-vec2(1.12,.69);
  float dist=length(max(d,0.))+min(max(d.x,d.y),0.)-.1;
  float contact=exp(-max(0.,dist)*7.);
  float occlusion=1.-lit(q,1.,.018);
  float falloff=1.-smoothstep(1.35,2.3,length(q.xz));
  float pool=exp(-.39*dot(q.xz,q.xz));
  float edge=1.-smoothstep(2.04,2.35,max(abs(v.x),abs(v.y)));
  vec3 floorTint=night?vec3(.98,.57,.195):vec3(.97,.72,.43);
  vec3 dark=night?vec3(.045,.025,.021):vec3(.25,.135,.065);
  float light=pool*(night?.85:.38);
  float shade=clamp(.58*contact+.48*occlusion,0.,.95);
  float alpha=(shade+light*(1.-shade))*falloff*edge;
  vec3 rgb=mix(floorTint,dark,shade/(shade+light*(1.-shade)+.0001));
  return vec4(rgb*alpha,alpha);
 }
 out vec4 color;
 void main(){
  if(picking){
   int id=part;
   if(part==4&&material==2&&p.z>.82)id=5;
   if(part==4&&p.z<-.18)id=2;
   if(part==16&&q.x>.78&&q.y> -1.04&&abs(q.z)<.44)id=17;
   if(part==1&&q.z<-.14)id=q.y<-.37?3:q.y>.02?(q.x>0.?14:15):2;
   color=vec4(float(id)/255.,0.,0.,1.);return;
  }
  if(material==-1){color=ground();return;}
  vec3 N=normalize(n);
  // The key and warm return light stay in the studio as the animal turns.
  vec3 L=normalize(mat3(view)*transpose(mat3(sun))*vec3(0.,0.,1.));
  vec3 H=normalize(L+vec3(0.,0.,1.));
  float nl=dot(N,L);
  float diffuse=max(0.,nl*.76+.24);
  // Limit filter width on grazing surfaces to avoid self-shadow stripes.
  float exposure=lit(q,nl,mix(.001,.0052,smoothstep(.12,.88,nl)));
  float rim=pow(1.-clamp(N.z,0.,1.),2.);
  float gloss=max(0.,dot(N,H));
  vec3 albedo=base;
  bool fur=material>=2;
  float ao=1.;
  if(material==2){
   float edge=length(vec2(p.x*.88,(p.y+.12)*.8));
   albedo=mix(albedo,vec3(.45,.27,.17),smoothstep(.72,1.19,p.z-.17*edge-.22*p.y));
  }
  if(material==3)albedo=mix(albedo,vec3(.37,.21,.14),smoothstep(.16,.98,-p.y));
  if(material==4){
   ao*=1.-.28*smoothstep(.18,.74,q.y);
   ao*=1.-.17*smoothstep(.45,.85,-q.y);
   albedo+=vec3(.08,.058,.03)*smoothstep(.5,1.,p.z);
  }
  if(material==4){
   ao*=1.-.28*smoothstep(.16,.47,q.y);
   ao*=1.-.38*exp(-length((vec3(abs(q.x),q.yz)-vec3(.49,-.22,.86))*vec3(3.4,2.4,3.)));
  }
  if(material==2)ao*=1.-.28*smoothstep(.65,.86,abs(p.x))*(1.-smoothstep(.0,.48,abs(p.z)));
  if(q.y<-.956&&material<2&&N.y>.4)ao*=.59+.41*smoothstep(.59,1.13,length(q.xz));
  if(material==3)ao*=.89+.11*smoothstep(-.23,.28,p.z);
  if(material==5)ao*=.82+.18*smoothstep(.0,.35,abs(q.x)-.75);
  vec3 key=night?vec3(1.07,.715,.385):vec3(.85,.832,.805);
  vec3 sky=night?vec3(.315,.295,.37):vec3(.52,.49,.48);
  vec3 bounced=vec3(.16,.09,.034)*max(0.,-N.y)*smoothstep(-1.35,-.45,q.y);
  vec3 light=sky*(.91+.13*N.y)+bounced+key*diffuse*mix(.13,1.,exposure);
  vec3 edge=night?vec3(1.,.56,.19):vec3(1.,.826,.59);
  float back=max(0.,dot(N,normalize(vec3(.88,.55,-.16))));
  float fresnel=rim*(.1+max(0.,N.y)*.72+back*.92);
  vec3 outColor=albedo*light*ao*tone;
  if(!fur)outColor+=vec3(.23,.21,.18)*albedo*back*ao;
  if(fur){
   float fiber=hash(floor(p*vec3(195.,102.,190.)));
   float fleck=hash(floor(p*350.));
   outColor*=.91+.104*fiber+.076*fleck;
   outColor+=edge*(fresnel*(night?.82:.45)+.057*pow(gloss,8.)*exposure);
   outColor+=edge*(.36*pow(back,4.)+.09*rim)*ao*(night?1.:.63);
  }else{
   vec3 panel=reflect(vec3(0.,0.,-1.),N);
   float strip=smoothstep(.84,.99,dot(panel,normalize(vec3(-.67,.73,.18))));
   outColor+=edge*(exposure*(pow(gloss,45.)*.23+strip*.17)+fresnel*.27);
   if(material==1){
    float rings=.5+.5*sin(length(p.xz)*190.);
    float sheen=pow(abs(sin(atan(p.z,p.x)-.52)),7.);
    outColor+=vec3(1.,.83,.48)*(.29*pow(gloss,19.)+.265*sheen+.043*rings);
   }
  }
  color=vec4(outColor,1.);
 }`))
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const u={}
 for(const k of ['model','view','scale','reach','night','base','part','picking','material','sun','shadeMap'])u[k]=gl.getUniformLocation(program,k)
 // An orthographic depth pass from the key light. Only the solid surfaces
 // cast shadows. Loose fibres receive light but never obscure a touch target.
 const depth=gl.createProgram()
 gl.attachShader(depth,shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec3 point;
 uniform mat4 model,sun;
 uniform float reach;
 void main(){
  vec3 q=(model*vec4(point,1.)).xyz;
  q.yz+=vec2(-.16,.24)*reach*max(0.,1.-point.y*point.y);
  vec3 s=mat3(sun)*q;
  gl_Position=vec4(s.xy/3.,-s.z/4.,1.);
 }`))
 gl.attachShader(depth,shader(gl.FRAGMENT_SHADER,'precision highp float;void main(){}'))
 gl.linkProgram(depth)
 if(!gl.getProgramParameter(depth,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(depth))
 const du={}
 for(const key of ['model','sun','reach'])du[key]=gl.getUniformLocation(depth,key)
 const shadowSize=768
 const shadow=gl.createTexture(),buffer=gl.createFramebuffer()
 gl.bindTexture(gl.TEXTURE_2D,shadow)
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,shadowSize,shadowSize)
 for(const [key,value] of [[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]){
  gl.texParameteri(gl.TEXTURE_2D,key,value)
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0)
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow buffer unavailable')
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 let casting=false
 function keyLight(yaw,night){
  const z=norm(night?[-.7,1.,.23]:[-.89,1.27,.72])
  const x=norm(cross([0,1,0],z)),y=cross(z,x)
  return mat([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,0,0,0,1],ry(yaw))
 }
 gl.enable(gl.DEPTH_TEST)
 gl.disable(gl.DITHER)
 let seed=673
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const cache=new Map()
 function mesh(name,build,dynamic=false){
  if(!dynamic&&cache.has(name))return cache.get(name)
  const verts=[],ids=[]
  let faces=0
  function vertex(p,n,c=1){verts.push(...p,...n,c);return verts.length/7-1}
  function surface(w,h,sample){
   const base=verts.length/7
   for(let i=0;i<=h;i++)for(let j=0;j<=w;j++){
    const [p,n]=sample(j/w,i/h)
    vertex(p,n)
    if(i*j){const a=base+i*(w+1)+j;ids.push(a-w-2,a-w-1,a,a-w-2,a,a-1)}
   }
   faces=ids.length
  }
  build(surface,vertex,ids)
  let buf=cache.get(name)
  if(!buf){
   buf={vao:gl.createVertexArray(),v:gl.createBuffer(),i:gl.createBuffer()}
   cache.set(name,buf)
  }
  gl.bindVertexArray(buf.vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,buf.v)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf.i)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(ids),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)
  for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?1:3,gl.FLOAT,false,28,i*12)}
  buf.count=ids.length;buf.solid=faces
  return buf
 }
 const power=(x,e)=>Math.sign(x)*pow(abs(x),e)
 function oval(name,hairs=0,face=false){
  return mesh(name,(surface,vertex,ids)=>{
   function at(a,b){
    const lat=PI*(b-.5),z=power(sin(lat),.84),r=power(cos(lat),.84)
    const x=r*power(cos(a*TAU),.93),y=r*power(sin(a*TAU),.93)
    if(face)return [x*(.98-.19*z),y*(.94-.12*z)-.13*z,z*1.18]
    return [x,y,z]
   }
   function sample(a,b){
    const v=min(.9999,max(b,.0001)),p=at(a,v)
    const n=norm(cross(sub(at(a+.0001,v),at(a-.0001,v)),sub(at(a,v+.00005),at(a,v-.00005))))
    return [p,n]
   }
   surface(44,30,sample)
   for(let i=0;i<hairs;i++){
    const [p,n]=sample(random(),Math.acos(1-2*random())/PI)
    const len=(.028+random()*.043)*(face ? .86 : 1)
    const sweep=norm(add(n,[random()-.5,-.86-random()*.7,random()-.68]))
    const side=mul(norm(cross(sweep,[random()-.5,random()-.5,random()-.5])),.002+random()*.0045)
    const tip=add(add(p,mul(sweep,len)),mul(n,.009))
    const weight=.64+random()*.6
    const id=vertex(add(p,side),n,weight)
    vertex(sub(p,side),n,weight);vertex(tip,n,weight+.16)
    ids.push(id,id+1,id+2)
   }
  })
 }
 const sphere=oval('smooth'),head=oval('head',28000,true),body=oval('body',19000),limb=oval('limb',4700)
 function roundBox(half,r){
  return mesh('box'+half+'r'+r,surface=>{
   for(let axis=0;axis<3;axis++)for(const s of [-1,1]){
    surface(14,14,(i,j)=>{
     const p=[0,0,0]
     p[axis]=s*half[axis]
     for(const [d,t] of [[(axis+1)%3,i],[(axis+2)%3,j]]){
      const k=t*14
      p[d]=k<7?-half[d]+r*k/6:k===7?0:half[d]-r*(14-k)/6
     }
     const center=p.map((x,k)=>max(-half[k]+r,min(half[k]-r,x)))
     const n=norm(sub(p,center))
     return [add(center,mul(n,r)),n]
    })
   }
  })
 }
 const floor=mesh('floor',surface=>surface(1,1,(a,b)=>[[(a-.5)*6,-1.973,(b-.5)*6],[0,1,0]]))
 const disk=mesh('cylinder',surface=>{
  const rings=[[0,-1,0,-1],[.89,-1,0,-1],[.98,-.9,.7,-.7],[1,-.7,1,0],[1,.7,1,0],[.98,.9,.7,.7],[.89,1,0,1],[0,1,0,1]]
  surface(48,7,(a,b)=>{
   const [r,y,m,v]=rings[Math.round(b*7)]
   return [[cos(a*TAU)*r,y,sin(a*TAU)*r],[cos(a*TAU)*m,v,sin(a*TAU)*m]]
  })
 })
 function tube(name,fn,r,dynamic=false){
  return mesh(name,surface=>surface(12,46,(a,b)=>{
   const t=norm(sub(fn(b+.001),fn(b-.001)))
   const l=norm(cross(t,[0,0,1]))
   const n=add(mul(l,cos(a*TAU)),mul(cross(l,t),sin(a*TAU)))
   return [add(fn(b),mul(n,r)),n]
  }),dynamic)
 }
 const band=tube('band',t=>[1.055*cos(t*PI),1.08*sin(t*PI),0],.096)
 const stitch=tube('eye',t=>[(t-.5)*.24,-.016*sin(t*PI),-.011*(2*t-1)**2],.026)
 const line=tube('mouth',t=>[.005*sin(t*PI),-.145*t,-.009*t],.012)
 const fur=[.827,.555,.32],ink=[.13,.095,.079],pad=[.20,.167,.145],gold=[1,.696,.085],yellow=[1,.785,.134],cream=[.99,.858,.661]
 const parts=['','belly','back','rump','brow','nose','leftEar','rightEar','leftCup','rightCup','leftPaw','rightPaw','leftFoot','rightFoot','leftShoulder','rightShoulder','deck','play']
 let pick=false,part=''
 function draw(mesh,m,color,kind=0){
  gl.uniformMatrix4fv(casting?du.model:u.model,false,m)
  if(casting||pick){
   if(pick){
    gl.uniform1i(u.part,parts.indexOf(part))
    gl.uniform1i(u.material,kind)
   }
   gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.solid,gl.UNSIGNED_INT,0)
   return
  }
  gl.uniform3fv(u.base,color);gl.uniform1i(u.material,kind)
  gl.uniform1i(u.part,parts.indexOf(part))
  gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0)
 }
 const box=(m,h,r,col)=>draw(roundBox(h,r),m,col)
 function tape(angle){
  part='deck'
  box(tr(0,-1.47,0),[1.23,.5,.795],.126,yellow)
  // Rear battery door, latch and vent slots. The left side has a thumb wheel.
  const seam=[.59,.335,.067],brass=[.84,.515,.075]
  box(tr(-.36,-1.49,-.791),[.736,.348,.018],.016,seam)
  box(tr(-.36,-1.49,-.804),[.717,.329,.017],.015,yellow)
  box(tr(-.36,-1.211,-.822),[.12,.025,.01],.009,brass)
  for(let i=0;i<5;i++)box(tr(.522+i*.102,-1.465,-.793),[.022,.15-(i-2)**2*.015,.009],.008,seam)
  for(const s of [-1,1]){
   draw(disk,mat(tr(.985,-1.47+.32*s,-.792),rx(PI/2),sc(.031,.01,.031)),pad)
   box(tr(.985,-1.47+.32*s,-.805),[.016,.005,.003],.002,cream)
  }
  for(const [x,r,c] of [[-1.231,.239,seam],[-1.254,.21,ink],[-1.276,.159,pad]]){
   draw(disk,mat(tr(x,-1.418,.19),rz(PI/2),sc(r,.018,r)),c)
  }
  box(tr(-1.295,-1.325,.19),[.006,.04,.015],.005,cream)
  for(const s of [-1,1])for(const t of [-1,1]){
   draw(disk,mat(tr(.89*s,-1.97,.53*t),sc(.094,.012,.094)),pad)
  }
  box(tr(0,-1.47,.779),[1.13,.425,.033],.027,gold)
  box(tr(0,-1.47,.795),[1.115,.406,.026],.024,yellow)
  box(tr(0,-1.49,.827),[.73,.232,.03],.027,ink)
  box(tr(0,-1.49,.843),[.708,.212,.026],.023,[.305,.246,.195])
  box(tr(0,-1.49,.871),[.32,.122,.019],.018,ink)
  for(const s of [-1,1]){
   for(const d of [-1,1])draw(disk,mat(tr(s*1.022,-1.47+d*.326,.826),rx(PI/2),sc(.032,.009,.032)),pad)
   for(const [r,c,z] of [[.19,ink,.879],[.163,cream,.89],[.101,pad,.902]]){
    draw(disk,mat(tr(s*.42,-1.49,z),rx(PI/2),sc(r,.012,r)),c)
   }
   for(let j=0;j<6;j++)draw(sphere,mat(tr(s*.42,-1.49,.914),rz(j*PI/3-angle),tr(.089,0,0),sc(.018,.013,.006)),cream)
   part='play'
   draw(disk,mat(tr(.975,-.917,.24*s),sc(.158,.064,.167)),ink)
   part='deck'
  }
  draw(disk,mat(tr(1.325,-1.54,.21),rz(PI/2),sc(.069,.112,.069)),ink)
 }
 function render(f){
  const {yaw,pitch,zoom,night}=f
  const light=keyLight(yaw,night)
  if(!pick){
   casting=true
   gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
   gl.viewport(0,0,shadowSize,shadowSize)
   gl.useProgram(depth)
   gl.clear(gl.DEPTH_BUFFER_BIT)
   gl.uniformMatrix4fv(du.sun,false,light)
   scene(f)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.useProgram(program)
   casting=false
  }
  gl.uniformMatrix4fv(u.sun,false,light)
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  const view=mat(rx(pitch),ry(yaw)),unit=zoom/2.36
  gl.uniformMatrix4fv(u.view,false,view)
  gl.uniform2f(u.scale,unit*canvas.height/canvas.width,unit)
  gl.uniform1i(u.picking,pick);gl.uniform1i(u.night,night)
  if(!pick&&pitch>.005)draw(floor,ident,ink,-1)
  scene(f)
 }
 function scene(f){
  tape(f.reel)
  const shift=f.shift||0,rise=f.breath||0
  const torso=mat(tr(shift,-.087+rise*.4,-.04),rz(-shift*.38),rx(-.111))
  part='belly'
  draw(body,mat(torso,sc(.963+rise*.43,.98+rise*.46,.882+rise)),fur,4)
  const pivot=mat(tr(shift,.493+rise*.26,-.04),ry(f.turn),rz(f.tilt),rx(f.nod-.105-rise*.34),tr(0,.547,.126+f.lean))
  part='brow'
  draw(head,mat(pivot,sc(.964,.812,1.018)),fur,2)
  const snout=mat(pivot,tr(0,-.065+f.sniff*.015,1.19+f.sniff*.014))
  part='nose'
  draw(line,mat(snout,tr(0,-.03,.013)),[.25,.122,.068])
  for(const s of [-1,1]){
   const side=s===1?'left':'right'
   part='nose'
   draw(sphere,mat(snout,tr(.171*s,.046,-.002),ry(.21*s),rz(-.38*s),sc(.065+f.sniff*.013,.046+f.sniff*.013,.024)),[.18,.089,.051])
   part='brow'
   draw(stitch,mat(pivot,tr(.731*s,.19,.67),ry(s*.968),rz(-.05*s)),ink)
   const ear=mat(pivot,tr(.555*s,.554,.297),rx(f[side+'Ear']*.65),rz(-s*(.48+f[side+'Ear'])))
   part=side+'Ear'
   draw(limb,mat(ear,tr(0,.064,0),sc(.126,.151,.099)),fur,5)
   draw(sphere,mat(ear,tr(0,.086,.074),sc(.078,.092,.033)),[.586,.328,.186],2)
  }
  part='brow'
  draw(band,mat(pivot,tr(0,-.026,-.16)),ink)
  for(const s of [-1,1]){
   const side=s===1?'left':'right'
   part=side+'Cup'
   const headphone=mat(pivot,tr(s*(.953+f[side+'Cup']*.041),.02,-.155),rz(s*(.09-f[side+'Cup']*.14)))
   for(const [offset,r,h,c,kind] of [[0,.426,.155,ink,0],[.134,.39,.084,pad,0],[.204,.351,.078,ink,0],[.285,.234,.027,gold,1]]){
    draw(disk,mat(headphone,tr(offset*s,0,0),rz(PI/2),sc(r,h,r*.94)),c,kind)
   }
   draw(disk,mat(headphone,tr(.254*s,0,0),rz(PI/2),sc(.278,.014,.26)),[.45,.296,.133],1)
   if(s===1){
    const jack=mat(headphone,tr(.185,-.407,0))
    draw(disk,mat(jack,sc(.051,.081,.051)),ink)
    const start=pos(jack,[0,-.07,0]),end=[1.435,-1.54,.21]
    const bends=[start,add(start,[.13,-.64,-.18]),[1.99+f.tilt*.2,-1.76,-.38],[1.85,-1.89,-.18],[1.513,-1.888,.21],[1.58,-1.54,.21],end]
    const path=t=>{
     const i=t<.5?0:3,a=t*2-i/3,b=1-a
     return [0,1,2].map(k=>b*b*b*bends[i][k]+3*b*b*a*bends[i+1][k]+3*b*a*a*bends[i+2][k]+a*a*a*bends[i+3][k])
    }
    part=''
    if(!pick&&!casting)draw(tube('wire',path,.024,true),ident,ink)
   }
   part=side+'Foot'
   const kick=f[side+'Foot']
   draw(limb,mat(torso,tr(.637*s,-.505,.257),rx(-.68),sc(.383,.487,.504)),fur,4)
   draw(limb,mat(tr(.628*s+shift,-.846+kick*.14,.81+kick*.09),rx(-.717-kick*.57),sc(.209,.325,.20)),fur,3)
   part=side+'Paw'
   const touch=f[side+'Paw'],adjust=f[side+'Cup'],hug=f.hug
   let wrist=[s*(.346-hug*.115)+shift,-.31+rise*.82+touch*.213+f.relax,.877+rise+touch*.076]
   wrist=mix(wrist,pos(pivot,[s*1.05,-.32,.147]),adjust)
   wrist=mix(wrist,pos(pivot,[s*.152,-.062,1.233]),f.guard)
   const base=[s*.759+shift,.21+f.guard*.24+rise*.58,.492]
   const length=Math.hypot(...sub(base,wrist))
   gl.uniform1f(casting?du.reach:u.reach,f.guard)
   draw(limb,mat(align(wrist,base),sc(.178,length/2+.144,.178)),fur,3)
   gl.uniform1f(casting?du.reach:u.reach,0)
  }
 }
 function sample(f,x,y){
  const rect=canvas.getBoundingClientRect()
  const pixel=new Uint8Array(4)
  pick=true
  render(f)
  gl.readPixels(Math.floor((x-rect.left)*canvas.width/rect.width),canvas.height-1-Math.floor((y-rect.top)*canvas.height/rect.height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  pick=false
  render(f)
  return parts[pixel[0]]||''
 }
 return {render,sample}
}
