// Y up, +Z toward the face. Local reference atlas from tools/mascot-texture.cjs.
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
 uniform mat4 model,view,bindToCamera;
 out vec3 anchor;
 uniform vec2 scale;
 uniform float reach;
 out vec3 n,p,q,v;
 out float tone;
 void main(){
  p=point;
  anchor=(bindToCamera*vec4(point,1.)).xyz;
  q=(model*vec4(point,1.)).xyz;
  // Let the elbows clear the muzzle while keeping both ends of the arm anchored.
  q.yz+=vec2(-.156,.281)*reach*max(0.,1.-p.y*p.y);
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
  vec2 d=abs(mat2(.915,.403,-.403,.915)*q.xz)-vec2(1.052,.39);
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
 uniform highp sampler2D refZ,atlas;
 uniform float likeness,spoolAngle,frontPanel;
 uniform vec4 releasePose;
 uniform bool loaded;
 in vec3 anchor;
 // Sample the reference fibres as a continuous, object-space velvet pile.
 float tuft(vec2 coords){
  vec2 mirrored=1.-abs(mod(coords,2.)-1.);
  vec2 uv=(vec2(2.,1022.)+mirrored*vec2(171.,155.))/vec2(400.,1180.);
  vec3 pile=textureLod(atlas,uv,0.).rgb;
  return dot(pile,vec3(.33,.49,.18));
 }
 float pileDetail(){
  vec3 local=mat3(transpose(view))*normalize(n);
  vec3 w=pow(abs(local),vec3(4.));
  w/=max(.001,w.x+w.y+w.z);
  vec3 r=anchor*vec3(1.21,1.16,1.19)+.47+.043*sin(anchor.yzx*6.+anchor.zxy*3.);
  float f=dot(w,vec3(tuft(r.zy),tuft(r.xz),tuft(r.xy)));
  return clamp((f-.625)*1.91,-.218,.34);
 }
 // Visibility in the bind camera prevents a raised paw from printing on
 // the chest, or a face on the reverse of the head.
 vec3 calibrated(vec3 shaded, bool fur){
  if(!loaded||part==0||(likeness<=0.&&(part!=16||frontPanel<=0.)))return shaded;
  vec2 uv=anchor.xy/6.+.5;
  float depth=(.5-texture(refZ,uv).r)*8.;
  float occluded=smoothstep(.04,.156,depth-anchor.z);
  vec2 xy=vec2(160.,255.)+anchor.xy*vec2(110.,-110.);
  if(xy.x<=1.||xy.x>398.||xy.y<=1.||xy.y>508.)return shaded;
  // Spin just the hubs inside the original cassette window.
  if(part==16){
   vec2 hub=xy.x<150.?vec2(105.5,421.5):vec2(191.5,424.);
   vec2 delta=xy-hub;
   if(length(delta)<11.){
    float a=-spoolAngle;
    xy=hub+mat2(cos(a),sin(a),-sin(a),cos(a))*delta;
   }
  }
  vec2 dims=vec2(400.,1180.);
  vec3 day=textureLod(atlas,xy/dims,0.).rgb;
  vec3 evening=textureLod(atlas,(xy+vec2(0.,510.))/dims,0.).rgb;
  float clear=smoothstep(.708,.942,day.b)*smoothstep(.86,.95,day.r);
  // Only colour material that was visible in the bind camera. Areas that
  // appear under a moving paw use the independently lit pile instead.
  float moved=length(v-anchor);
  float grazing=1.-smoothstep(.0,.4,normalize(n).z);
  float weight=likeness;
  if(part==1||material==6){
   float underPaw=1.-smoothstep(257.,313.,xy.y);
   weight*=1.-max(releasePose.x*underPaw,releasePose.w);
  }
  if(part==10 || part==11)weight*=1.-releasePose.y;
  if(part>=4 && part<=9)weight*=1.-releasePose.z;
  if(part==16){
   // Keep the tape window registered to the front plate through rotation.
   float windowArea=smoothstep(391.,400.,xy.y)*(1.-smoothstep(455.,462.,xy.y))
    *smoothstep(53.,64.,xy.x)*(1.-smoothstep(222.,233.,xy.x));
   weight=mix(weight,frontPanel,windowArea);
  }
  if(part==16||part==17)weight*=1.-releasePose.w;
  if(part==10||part==11)weight*=1.-smoothstep(.08,.3,moved);
  if(fur&&xy.y>319.&&day.r-day.b>.54)weight*=1.-smoothstep(.016,.074,moved);
  if(part==4&&material==2)weight*=1.-smoothstep(.17,.47,moved);
  if((part==16||part==17)&&xy.y<404.&&xy.x<201.&&day.r-day.b<.56)weight*=1.-smoothstep(.02,.1,moved);
  float visibility=weight*(1.-occluded)*(1.-grazing*smoothstep(.045,.13,moved));
  // Suppress spill from the cream page beyond the reference silhouette.
  if(night&&xy.y<75.)clear*=1.-smoothstep(.21,.73,evening.r);
  if(clear>.58&&weight>.76&&moved<.215)discard;
  vec3 source=night?evening:day;

  return mix(shaded,source,visibility*(1.-clear));
 }
 out vec4 color;
 void main(){
  if(picking){
   int id=part;
   if(part==4&&material==2&&p.z>1.17)id=5;
   if(part==4&&p.z<-.18)id=2;
   if(part==16&&q.x>.58&&q.y> -.93&&abs(q.z)<.35)id=17;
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
   albedo=mix(albedo,vec3(.409,.261,.188),smoothstep(1.184,1.39,p.z-.144*edge-.048*p.y));
  }
  if(material==3||material==6)albedo=mix(albedo,vec3(.457,.318,.239),smoothstep(material==6?.565:.33,.825,-p.y));
  if(material==6)ao*=.965;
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
  if(material==3||material==6)ao*=.941+.059*smoothstep(-.23,.28,p.z);
  if(material==5)ao*=.96;
  vec3 key=night?vec3(.405,.388,.364):vec3(.373,.371,.365);
  vec3 sky=night?vec3(.736,.676,.604):vec3(.811,.78,.753);
  vec3 bounced=vec3(.16,.09,.034)*max(0.,-N.y)*smoothstep(-1.35,-.45,q.y);
  vec3 light=sky*(.91+.13*N.y)+bounced+key*diffuse*mix(.377,1.,exposure);
  vec3 edge=night?vec3(1.,.56,.19):vec3(1.,.826,.59);
  float back=max(0.,dot(N,normalize(vec3(.88,.55,-.16))));
  float fresnel=rim*(.21+max(0.,N.y)*.66+back*.87);
  if(!fur&&material==0&&base.r>.7)light=mix(light,vec3(1.01,.992,.996),.46);
  vec3 outColor=albedo*light*ao*tone;
  if(!fur)outColor+=vec3(.18,.16,.13)*albedo*back*ao;
  if(part==0){
   float edgeLight=pow(max(0.,dot(N,normalize(vec3(.86,.42,.38)))),6.);
   outColor+=(night?vec3(.99,.64,.253):vec3(.33,.31,.29))*(.73*edgeLight+.27*rim);
  }
  if(fur){
   if(loaded)outColor+=vec3(1.,.894,.78)*pileDetail()*.672;
   float fiber=hash(floor(p*vec3(195.,102.,190.)));
   float fleck=hash(floor(p*350.));
   outColor*=.96+.046*fiber+.034*fleck;
   outColor+=edge*(fresnel*(night?.94:.297)+.057*pow(gloss,8.)*exposure);
   outColor+=edge*(.171*pow(back,4.)+.078*rim)*ao*(night?1.:.63);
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
  color=vec4(calibrated(outColor,fur),1.);
 }`))
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const u={}
 for(const k of ['model','view','scale','reach','night','base','part','picking','material','sun','shadeMap','bindToCamera','refZ','atlas','loaded','likeness','releasePose','spoolAngle','frontPanel'])u[k]=gl.getUniformLocation(program,k)
 // An orthographic depth pass from the key light. Only the solid surfaces
 // cast shadows. Loose fibres receive light but never obscure a touch target.
 const depth=gl.createProgram()
 gl.attachShader(depth,shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec3 point;
 uniform mat4 model,sun;
 uniform float reach;
 void main(){
  vec3 q=(model*vec4(point,1.)).xyz;
  q.yz+=vec2(-.156,.281)*reach*max(0.,1.-point.y*point.y);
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
    if(face){
     const d=sin(lat),radius=power(cos(lat),d>0?.515:.78)
     return [.908*radius*power(cos(a*TAU),.827)*(1-.173*d),
      .71*radius*power(sin(a*TAU),.851)*(1-.147*d)-.098*d,1.284*d+.148]
    }
    if(name==='leg'){
     const thickness=.721+.33*Math.min(1,(y+1)*.694)
     return [x*thickness,y,z*thickness-.587*Math.min(y,0)**2]
    }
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
    // A curved, tapered ribbon follows the surface. The tips curl away
    // from the pile, giving the silhouette individual wisps in rim light.
    const seed=norm([random()-.5,random()-.67,random()-.5])
    const lateral=norm(cross(n,seed)),along=cross(lateral,n)
    const len=(.065+random()*.089)*(face?.87:1)
    const width=.0018+random()*.003
    const bend=random()-.5,phase=random()*TAU
    const weight=.82+random()*.261
    let prev
    for(let j=0;j<=3;j++){
     const t=j/3,slant=sin(phase+4.8*t)*bend
     const h=len*(.13+.166*sin(2.83*t))-.019*t*t
     const center=add(add(add(p,mul(along,len*(t-.42))),mul(lateral,len*slant*.46)),mul(n,h))
     const side=mul(lateral,width*(1-t*.73))
     const tone=weight+.13*sin(t*PI)+.054*t
     const i=vertex(add(center,side),n,tone)
     vertex(sub(center,side),n,tone)
     if(j)ids.push(prev,prev+1,i,i,prev+1,i+1)
     prev=i
    }
   }
  })
 }
 const sphere=oval('smooth'),head=oval('head',14900,true),body=oval('body',12400),limb=oval('limb',2700),leg=oval('leg',5400)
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
 const floor=mesh('floor',surface=>surface(1,1,(a,b)=>[[(a-.5)*6,-2.066,(b-.5)*6],[0,1,0]]))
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
 const band=tube('band',t=>[1.153*cos((.134+.732*t)*PI),1.058*sin((.134+.732*t)*PI),-.026],.138)
 const stitch=tube('eye',t=>{
  const z=.819-.355*t,y=.306+.033*t-.008*sin(t*PI)
  const d=(z-.148)/1.284,r=pow(1-d*d,.515/2)
  const h=(y+.098*d)/(.71*r*(1-.147*d))
  const x=.908*r*(1-.173*d)*pow(1-pow(h,2/.851),.827/2)
  return [x+.024,y,z]
 },.024)
 // Lay the muzzle seam along the curved surface instead of across its chord.
 const line=tube('mouth',t=>{
  const y=.021-.493*t
  let lo=0,hi=1
  for(let k=0;k<15;k++){
   const d=(lo+hi)/2
   const bottom=-.71*pow(1-d*d,.515/2)*(1-.147*d)-.098*d
   if(bottom<y)lo=d
   else hi=d
  }
  return [.006*sin(PI*t),y,1.284*lo+.156]
 },.012)
 const fur=[.881,.615,.367],ink=[.13,.095,.079],pad=[.20,.167,.145],gold=[1,.696,.085],yellow=[1,.785,.134],cream=[.99,.858,.661]
 const parts=['','belly','back','rump','brow','nose','leftEar','rightEar','leftCup','rightCup','leftPaw','rightPaw','leftFoot','rightFoot','leftShoulder','rightShoulder','deck','play']
 let pick=false,part=''
 function draw(mesh,m,color,kind=0){
  if(bindPass)bindMatrices.push(mat(reference,m))
  if(!casting&&!pick&&kind!==-1&&part!==''){
   gl.uniformMatrix4fv(u.bindToCamera,false,bindMatrices[index++])
  }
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
 // Capture geometry at rest in the approved orthographic camera. Each draw
 // retains its own bind matrix, so colours follow moving limbs in 3D.
 const reference=mat(rx(.08),ry(-.72)),bindMatrices=[]
 let bindPass=false,index=0,ready=false
 const refDepth=gl.createTexture(),refBuffer=gl.createFramebuffer()
 gl.activeTexture(gl.TEXTURE1)
 gl.bindTexture(gl.TEXTURE_2D,refDepth)
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1024,1024)
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)
 gl.bindFramebuffer(gl.FRAMEBUFFER,refBuffer)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,refDepth,0)
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Reference depth unavailable')
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.uniform1i(u.refZ,1)
 gl.uniform1i(u.atlas,2)
 const atlas=gl.createTexture()
 gl.activeTexture(gl.TEXTURE2)
 gl.bindTexture(gl.TEXTURE_2D,atlas)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([220,150,80,255]))
 gl.activeTexture(gl.TEXTURE0)
 function upload(){
  if(ready||!plushImage.naturalWidth)return
  gl.activeTexture(gl.TEXTURE2)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,plushImage)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.activeTexture(gl.TEXTURE0)
  ready=true
 }
 function remember(){
  const rest={turn:0,tilt:0,nod:0,lean:0,breath:0,guard:0,relax:0,hug:0,sniff:0,reel:0}
  for(const side of ['left','right'])for(const name of ['Ear','Cup','Paw','Foot'])rest[side+name]=0
  bindPass=casting=true
  gl.bindFramebuffer(gl.FRAMEBUFFER,refBuffer)
  gl.viewport(0,0,1024,1024)
  gl.useProgram(depth)
  gl.uniformMatrix4fv(du.sun,false,reference)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  scene(rest)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.useProgram(program)
  bindPass=casting=false
 }
 const box=(m,h,r,col)=>draw(roundBox(h,r),m,col)
 // The player, seated hips and muzzle point in slightly different directions.
 // These are rigid local rotations, independent of the visitor's camera.
 const deckPose=ry(.415),hips=ry(.16)
 const darkGold=[.67,.39,.074],nickel=[.81,.725,.63]
 function tape(angle){
  part='deck'
  const shell=(m,h,r,c)=>box(mat(deckPose,m),h,r,c)
  const circle=(x,y,z,r,d,c,kind=0)=>draw(disk,mat(deckPose,tr(x,y,z),rx(PI/2),sc(r,d,r)),c,kind)
  shell(tr(0,-1.478,0),[1.162,.576,.491],.138,yellow)
  // Battery cover and four recessed screws on the back of the reference.
  shell(tr(0,-1.788,-.487),[.65,.141,.014],.013,darkGold)
  shell(tr(0,-1.788,-.497),[.641,.13,.014],.012,yellow)
  shell(tr(0,-1.685,-.51),[.113,.025,.008],.007,darkGold)
  for(const i of [-1,1])for(const j of [-1,1]){
   const x=i*.916,y=-1.505+j*.4
   for(const s of [-1,1]){
    const z=s*.513
    circle(x,y,z,.053,.012,ink)
    circle(x,y,z+.012*s,.041,.008,nickel)
    circle(x,y,z+.021*s,.022,.004,pad)
    shell(mat(tr(x,y,z+.026*s),rz(.43)),[.014,.004,.002],.001,ink)
   }
   draw(disk,mat(deckPose,tr(.849*i,-2.052,.293*j),sc(.087,.012,.087)),pad)
  }
  shell(tr(0,-1.49,.477),[1.043,.481,.025],.024,[.87,.57,.072])
  shell(tr(0,-1.49,.482),[1.032,.469,.024],.023,yellow)
  shell(tr(0,-1.535,.49),[.726,.229,.046],.044,ink)
  shell(tr(0,-1.535,.51),[.704,.209,.035],.034,[.29,.232,.194])
  shell(tr(0,-1.535,.542),[.66,.16,.009],.008,[.219,.167,.14])
  for(const s of [-1,1]){
   part='deck'
   const x=s*.405
   for(const [r,c,z] of [[.2,pad,.552],[.178,cream,.56],[.155,nickel,.57],[.112,cream,.581],[.096,ink,.589]]){
    circle(x,-1.535,z,r,.007,c)
   }
   for(let j=0;j<6;j++)draw(sphere,mat(deckPose,tr(x,-1.535,.599),rz(j*PI/3-angle),tr(.091,0,0),sc(.018,.017,.006)),cream)
   part='play'
   const keyX=s===1?.924:.648
   for(const [y,h,c] of [[-.894,.035,ink],[-.85,.037,pad],[-.815,.009,darkGold]])
    draw(disk,mat(deckPose,tr(keyX,y,.34),sc(.142,h,.134)),c)
  }
  part='deck'
  for(const [x,r,d,c] of [[1.158,.104,.027,ink],[1.25,.085,.094,ink],[1.37,.064,.074,pad],[1.444,.051,.041,ink]]){
   draw(disk,mat(deckPose,tr(x,-1.54,.11),rz(PI/2),sc(r,d,r)),c)
  }
  for(let i=0;i<5;i++)draw(disk,mat(deckPose,tr(1.335+i*.024,-1.54,.11),rz(PI/2),sc(.07,.006,.07)),ink)
 }
 function render(f){
  const {yaw,pitch,zoom,night}=f
  upload()
  index=0
  const separation=1-(cos(yaw+.72)*cos(pitch)*cos(.08)+sin(pitch)*sin(.08))
  const fade=x=>{x=max(0,min(1,x));return x*x*(3-2*x)}
  const lift=max(f.leftPaw,f.rightPaw,f.leftCup,f.rightCup,f.hug,f.guard)
  const kick=max(f.leftFoot,f.rightFoot)
  const swivel=max(abs(f.turn)*.68,abs(f.nod),abs(f.tilt))
  const face=fade((swivel-.089)/.15)
  const proximity=1-fade((separation-.0004)/.025)
  gl.uniform4f(u.releasePose,fade(max(lift*1.64,kick*1.9,face*.8)),fade(lift*1.7),face,fade(kick*2))
  gl.uniform1f(u.likeness,proximity)
  gl.uniform1i(u.loaded,ready)
  gl.uniform1f(u.spoolAngle,f.reel)
  gl.uniform1f(u.frontPanel,1-fade((separation-.084)/.36))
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
  const view=mat(rx(pitch),ry(yaw)),unit=zoom*110/255
  gl.uniformMatrix4fv(u.view,false,view)
  gl.uniform2f(u.scale,unit*canvas.height/canvas.width,unit)
  gl.uniform1i(u.picking,pick);gl.uniform1i(u.night,night)
  if(!pick&&pitch>.005)draw(floor,ident,ink,-1)
  scene(f)
 }
 function scene(f){
  tape(f.reel)
  const shift=f.shift||0,rise=f.breath||0
  const center=mat(hips,tr(shift,-.095+rise*.34,-.075),rz(-shift*.38),rx(.092))
  part='belly'
  draw(body,mat(center,sc(1.051+rise*.39,.97+rise*.51,1.019+rise)),fur,4)
  const pivot=mat(tr(shift,.54+rise*.22,.064),ry(f.turn),rz(f.tilt),rx(f.nod-.118-rise*.28),tr(0,.552,.148+f.lean))
  part='brow'
  draw(head,pivot,fur,2)
  const snout=mat(pivot,tr(0,.068+f.sniff*.013,1.427+f.sniff*.01))
  part='nose'
  draw(line,pivot,[.247,.134,.077])
  for(const s of [-1,1]){
   const side=s===1?'left':'right'
   part='nose'
   draw(sphere,mat(snout,tr(.185*s,.004,-.002),ry(s*.215),rz(s*.43),sc(.077+f.sniff*.012,.045+f.sniff*.016,.034)),[.193,.101,.061])
   part='brow'
   draw(stitch,mat(pivot,sc(s,1,1)),ink)
   const ear=mat(pivot,tr(.576*s,.612,-.296),rx(f[side+'Ear']*.71),rz(-s*(.53+f[side+'Ear'])))
   part=side+'Ear'
   draw(limb,mat(ear,tr(0,.045,0),sc(.167,.192,.132)),fur,5)
   draw(sphere,mat(ear,tr(.035*s,.067,.102),ry(s*.35),sc(.113,.147,.052)),[.485,.26,.14],5)
  }
  part='brow'
  draw(band,mat(pivot,tr(0,-.004,-.482)),ink)
  for(const s of [-1,1]){
   const side=s===1?'left':'right'
   part=side+'Cup'
   const headphone=mat(pivot,tr(s*(.967+f[side+'Cup']*.052),.056,-.293),rz(s*(.05-f[side+'Cup']*.14)))
   for(const [offset,r,h,c,kind] of [[-.023,.49,.146,ink,0],[.092,.458,.038,pad,0],[.142,.447,.023,ink,0],[.215,.418,.072,[.22,.189,.17],0],[.272,.353,.049,pad,0],[.311,.245,.024,ink,0],[.34,.205,.012,darkGold,1],[.354,.184,.012,gold,1]]){
    draw(disk,mat(headphone,tr(offset*s,0,0),rz(PI/2),sc(r,h,r*.976)),c,kind)
   }
   box(mat(headphone,tr(.101*s,.438,-.126),rz(s*.32)),[.035,.169,.112],.022,nickel)
   box(mat(headphone,tr(.146*s,.329,-.082),rz(s*.21)),[.048,.038,.133],.024,pad)
   if(s===1){
    const jack=mat(headphone,tr(.228,-.403,-.088))
    draw(disk,mat(jack,sc(.046,.084,.046)),ink)
    // Guide points are measured in the reference camera in pixels. A third
    // coordinate specifies depth in the player's frame for the side view.
    const route=(px,py,z)=>{
     const x=((px-708)/110+sin(.305)*z)/cos(.305)
     const depth=sin(.305)*x+cos(.305)*z
     return pos(deckPose,[x,((269-py)/110+sin(.08)*depth)/cos(.08),z])
    }
    const start=pos(jack,[0,-.07,0]),end=pos(deckPose,[1.476,-1.557,.11])
    const bends=[start,add(start,[.016,-.49,-.026]),route(871,284,-.216),route(885,357,-.348),
     route(895,408,-.49),route(947,437,-.503),route(928,474,-.378),
     route(918,494,-.27),route(894,487,-.102),route(886,467,-.052),
     route(878,448,.003),route(874,446,.08),end]
    const path=t=>{
     const i=3*max(0,min(3,Math.floor(4*t))),a=t*4-i/3,b=1-a
     return [0,1,2].map(k=>b*b*b*bends[i][k]+3*b*b*a*bends[i+1][k]+3*b*a*a*bends[i+2][k]+a*a*a*bends[i+3][k])
    }
    part=''
    if(!pick&&!casting)draw(tube('wire',path,.026,true),ident,[.143,.122,.111])
   }
   part=side+'Foot'
   const kick=f[side+'Foot'],legShift=s===1?-.076:.064
   const haunch=pos(hips,[.7*s+shift,-.439,.195])
   const ankle=pos(ry(.038),[.521*s+shift-.018,-.756+legShift+kick*.19,1.105+kick*.09])
   draw(leg,mat(align(ankle,haunch),sc(.453,Math.hypot(...sub(haunch,ankle))*.5+.293,.426)),fur,6)
   part=side+'Paw'
   const touch=f[side+'Paw'],adjust=f[side+'Cup'],hug=f.hug
   let wrist=pos(hips,[s*(.407-hug*.104)+shift,-.059+rise*.84+touch*.23+f.relax,1.042+rise+touch*.127])
   wrist=mix(wrist,pos(pivot,[s*1.161,-.316,.068]),adjust)
   wrist=mix(wrist,pos(pivot,[s*.182,.035,1.5]),f.guard)
   const base=pos(hips,[s*.806+shift,.366+f.guard*.165+rise*.58,.418+adjust*.195])
   const length=Math.hypot(...sub(base,wrist))
   gl.uniform1f(casting?du.reach:u.reach,f.guard)
   draw(limb,mat(align(wrist,base),sc(.202,length/2+.164,.216)),fur,3)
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
 remember()
 return {render,sample}
}
