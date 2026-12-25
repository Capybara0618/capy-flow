"""Blender 4.5.3. Units and handedness follow character/orthographic.md."""
import bpy, math, sys, numpy as np
from mathutils import Vector
from pathlib import Path
from math import pi,sin,cos
root=Path(__file__).resolve().parent
cache=root.parents[1]/'.cache/v7'
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def group(name):
 c=bpy.data.collections.new(name)
 sc.collection.children.link(c)
 return c
skin=group('01  水豚 · 连续曲面')
face=group('02  神态 · 附着细节')
phones=group('03  耳机 · 头梁及耳罩')
wire=group('04  单线 · 两端接头')
deck=group('05  随身听 · 机壳与背板')
tape=group('06  双卷轴 · 观察窗')
controls=group('07  双键 · 侧插孔')
studio=group('08  量尺镜头与柔光')
def mat(name,c):
 m=bpy.data.materials.new(name)
 m.diffuse_color=(*c,1)
 m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF')
 b.inputs['Base Color'].default_value=m.diffuse_color
 b.inputs['Roughness'].default_value=.76
 return m
clay=mat('陶土 · 暖白',(.65,.532,.415))
ink=mat('刻线 · 炭',(.054,.041,.036))
soft=mat('浅缝',(.21,.149,.117))
slate=mat('装备 · 石墨',(.21,.222,.24))
light=mat('装备 · 骨白',(.76,.75,.71))
mid=mat('装备 · 岩灰',(.42,.434,.45))
def P(x,d,h):return Vector((x,-d,100-h))
def obj(n,data,c,m=None):
 o=bpy.data.objects.new(n,data)
 c.objects.link(o)
 if m:data.materials.append(m)
 return o
def mesh(n,v,f,c,m):
 data=bpy.data.meshes.new(n)
 data.from_pydata(v,[],f)
 data.polygons.foreach_set('use_smooth',np.ones(len(f),dtype=bool))
 data.update()
 return obj(n,data,c,m)
def bevel(o,r):
 if r:
  mod=o.modifiers.new('圆边','BEVEL')
  mod.width=r
  mod.segments=8
  mod.harden_normals=True
  o.modifiers.new('平面法线','WEIGHTED_NORMAL')
 return o
def prim(n,c,m):
 o=bpy.context.object
 for a in list(o.users_collection):a.objects.unlink(o)
 c.objects.link(o)
 o.name=o.data.name=n
 o.data.materials.append(m)
 return o
def block(n,p,size,r,m,c=deck):
 bpy.ops.mesh.primitive_cube_add(size=1,location=P(*p))
 o=prim(n,c,m)
 for v in o.data.vertices:v.co=Vector(np.multiply(v.co,size))
 o.data.update()
 return bevel(o,r)
def disc(n,p,r,t,m,c=deck,axis='d',b=.12):
 rot={'d':(pi/2,0,0),'x':(0,pi/2,0),'h':(0,0,0)}[axis]
 bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=t,location=P(*p),rotation=rot)
 o=prim(n,c,m)
 for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
 return bevel(o,min(t*.48,b))
def oval(n,p,r,m,c):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=36,location=P(*p))
 o=prim(n,c,m)
 for v in o.data.vertices:v.co=Vector(np.multiply(v.co,r))
 for f in o.data.polygons:f.use_smooth=True
 return o
def line(n,pts,r,m,c,auto=True):
 data=bpy.data.curves.new(n,'CURVE')
 data.dimensions='3D'
 data.bevel_depth=r
 data.bevel_resolution=5
 data.resolution_u=12
 data.use_fill_caps=True
 sp=data.splines.new('BEZIER' if auto else 'POLY')
 nodes=sp.bezier_points if auto else sp.points
 nodes.add(len(pts)-1)
 for a,p in zip(nodes,pts):
  co=P(*p[:3])
  if auto:
   a.co=co
   a.handle_left_type=a.handle_right_type='AUTO'
  else:a.co=(*co,1)
  if len(p)>3:a.radius=p[3]
 return obj(n,data,c,m)
data=np.load(cache/'skin.npz')
v=data['v']*[1,-1,-1]+[0,0,100]
body=mesh('听歌坐姿 · V7',v.tolist(),data['f'].tolist(),skin,clay)
body['基准']='X 自身左，-Y 鼻尖，Z 坐面向上。H = 100 - Z'
for n,axes in [('头面',v[:,2]>43),('腹背',(v[:,2]<=43)&(v[:,2]>4)),('坐面与垂足',v[:,2]<=4)]:
 body.vertex_groups.new(name=n).add(np.where(axes)[0].tolist(),1,'REPLACE')
bpy.context.view_layer.update()
def surface(x,h):
 ok,p,n,i=body.ray_cast(P(x,70,h),(0,1,0))
 assert ok
 return -p.y,n
def stroke(name,pts,r,m):
 coords=[]
 for x,h,w in pts:
  d,n=surface(x,h)
  coords.append((x,d+.04,h,w))
 return line(name,coords,r,m,face,False)
for s,tag in [(1,'左'),(-1,'右')]:
 stroke(tag+' · 闭眼',[(s*(13.15+7.15*t),26.58+.51*t+.11*sin(t*pi),.18+.82*(sin(t*pi)**.23)) for t in np.linspace(0,1,45)],.79,ink)
 d,n=surface(s*6.72,32.7)
 o=oval(tag+' · 鼻孔',(s*6.72,d+.23,32.7),(2.34,1.02,1.14),ink,face)
 o.rotation_euler=n.to_track_quat('-Y','Z').to_euler()
 o.rotation_euler.rotate_axis('Y',-s*.32)
 stroke(tag+' · 嘴瓣',[(s*6.45*t,47.55+1.5*sin(2.18*t)-.25*t,.96-.82*t**3) for t in np.linspace(0,1,42)],.215,soft)
stroke('豚中 · 下缘收回',[(0,35.1+12.52*t,.25+.7*sin(1.98*t)) for t in np.linspace(0,1,72)],.2,soft)
# Padded arched band, superelliptical section swept around the crown.
def arch(n,start,end,rx,rz,hh,depth,thick,m,steps=100):
 vs=[];fs=[];N=48
 def power(u):return math.copysign(abs(u)**.69,u)
 for i,a in enumerate(np.linspace(start,end,steps+1)):
  for j in range(N):
   u=j*2*pi/N
   b=thick*power(cos(u))
   pad=depth>6
   # At each ear the padding sweeps back around the root.
   z=hh-(rz+b)*cos(a)
   front=-11.85-6.05*math.exp(-((abs(a)-.8)/.5)**2) if pad else -17
   rear=-28.48+2.4*math.sin(a)**4 if pad else -26
   bow=(front+rear)*.5
   hw=(front-rear)*.5
   vs.append(P((rx+b)*sin(a),bow+hw*power(sin(u)),hh-(rz+b)*cos(a)))
   if i:
    k=(i-1)*N+j;l=(i-1)*N+(j+1)%N
    fs.append((k,l,l+N,k+N))
 fs.extend([tuple(reversed(range(N))),tuple(range(steps*N,(steps+1)*N))])
 o=mesh(n,vs,fs,phones,m)
 import bmesh
 bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free()
 return o
def power_abs(u):return math.copysign(abs(u)**.54,u)
arch('弧形头梁',-1.205,1.205,28.3,24,28.2,8.45,4.2,slate)
for s,tag in [(1,'左'),(-1,'右')]:
 arch(tag+' · 伸缩片',s*1.15,s*1.5,31.65,29,28,4.65,1.05,mid,22)
 block(tag+' · 罩座',(31.6*s,-21.4,24.85),(4.5,7.3,4.0),.67,light,phones)
 # Recessed acoustic baffle and a continuous soft annulus shaped to the cheeks.
 disc(tag+' · 内网',(s*29,-20,38.2),12.43,1.76,ink,phones,'x',.5)
 ring=[];quads=[]
 for j in range(144):
  a=2*pi*j/144
  for k in range(40):
   u=2*pi*k/40
   r=11.42+3.03*power_abs(sin(u))
   d=-20+r*cos(a);h=38.2+r*sin(a)
   x0=22.6+1.9*((r*cos(a)+15)/30)**2
   ok,p,n,idx=body.ray_cast(P(54*s,d,h),(-s,0,0))
   if ok:x0=max(x0,abs(p.x)-.095)
   ring.append(P(s*(x0+(30.35-x0)*(.5+.5*power_abs(cos(u)))),d,h))
   f=(j*40+k,j*40+(k+1)%40,((j+1)%144)*40+(k+1)%40,((j+1)%144)*40+k)
   quads.append(f if s>0 else f[::-1])
 mesh(tag+' · 耳垫',ring,quads,phones,slate)
 for name,x,r,t,m,b in [('隔环',30.72,12.45,1.05,light,.3),('壳',32,12.1,1.75,slate,.55),('外壳',33.78,11.82,2.12,slate,.9),('外圈',34.87,7.06,.85,ink,.26),('圆盖',35.65,6.44,1.55,mid,.68)]:
  disc(tag+' · '+name,(s*x,-20,38.2),r,t,m,phones,'x',b)
 oval(tag+' · 鼓面',(s*36,-20,38.2),(1.5,6.12,6.12),light,phones)
# Player, in scale. A rounded inset outline without changing the enclosure dimensions.
case=block('机壳 78 × 28 × 38',(0,0,119),(78,28,38),3.85,light)
def panel(n,p,w,h,r,th,m,c):
 x,d,z=p
 loop=[]
 for i in range(4):
  a=(1,-1,-1,1)[i]*(w/2-r)
  b=(1,1,-1,-1)[i]*(h/2-r)
  for t in np.linspace(i*pi/2,(i+1)*pi/2,13):
   loop.append((a+r*cos(t),b+r*sin(t)))
 L=len(loop)
 vs=[P(x+u,d+j*th*.5,z+v) for j in (1,-1) for u,v in loop]
 fs=[(i,(i+1)%L,(i+1)%L+L,i+L) for i in range(L)]
 fs.extend([tuple(reversed(range(L))),tuple(range(L,L*2))])
 o=mesh(n,vs,fs,c,m)
 for f in o.data.polygons[-2:]:f.use_smooth=False
 return bevel(o,min(.1,.4*th))
panel('窗框',(0,14.04,120.55),48.2,15.5,2,.24,slate,tape)
panel('窗内衬',(0,14.2,120.55),47,14.35,1.7,.2,mid,tape)
panel('磁带',(0,14.33,120.55),45.5,13,1.24,.18,ink,tape)
for s in [-1,1]:
 for name,r,d,m in [('卷盘',5.77,14.49,slate),('盘缘',5.28,14.63,light),('轮毂',3.63,14.76,mid),('轴孔',2.96,14.92,slate)]:
  disc(name,(s*14,d,120.55),r,.19,m,tape)
 for j in range(6):
  t=j*pi/3
  o=block('轮齿',(s*14+2.82*cos(t),15,120.55+2.82*sin(t)),(1.22,.26,1),.115,light,tape)
  o.rotation_euler.y=t
 for x in [2.5,3.55]:
  line('磁带弧线',[(s*(x+.96*sin(t*pi)),14.49,114.15+12.8*t) for t in np.linspace(0,1,16)],.105,mid,tape,False)
 for z in (106,132):
  for a in (-1,1):
   disc('沉孔',(31*s,a*14,z),1.93,.24,slate)
   disc('螺钉',(31*s,a*14.16,z),1.44,.32,mid)
   for t in [pi/4,-pi/4]:
    block('十字槽',(31*s,a*14.334,z),(1.78,.064,.32),.03,ink).rotation_euler.y=t
panel('电池盖缝',(0,-14.04,129.5),42.4,11.45,1.52,.21,slate,deck)
panel('后盖',(0,-14.15,129.5),41.75,10.78,1.22,.22,light,deck)
panel('卡扣',(0,-14.31,125.36),8.5,2.52,1.14,.22,mid,deck)
for d in [-4,4]:
 disc('按键座',(32,d,99.04),3.36,2.15,slate,controls,'h',.32)
 disc('键帽',(32,d,97.81),3.1,.58,mid,controls,'h',.25)
disc('左侧插孔',(39,0,122),3,.95,slate,controls,'x')
for n,x,r,t,m in [('插头',41.8,2.16,5.1,ink),('线套',45,1.51,2.6,slate)]:
 disc(n,(x,0,122),r,t,m,wire,'x')
for x in (44.4,45.35,46.3):disc('防折纹',(x,0,122),1.69,.45,ink,wire,'x')
disc('耳罩线座',(31.65,-20,50.9),1.66,3.63,slate,wire,'h')
disc('出线套',(31.65,-20,52.94),1.31,1.98,ink,wire,'h')
cable=line('左声道侧 · 单根耳机线',[(31.65,-20,53.3),(32.5,-20,58),(36.9,-21.5,67.5),(44.3,-25.5,81),(49,-24.9,99),(51.6,-20.2,108),(57.45,-18.2,124),(55.7,-11.4,130),(52.3,-5.8,128),(49,-1.4,123),(46.2,0,122)],.88,ink,wire)

# One world, six model cameras and two equipment inspections.
def aim(o,t):
 o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler()
def camera(n,ang,elev,scale,x=0,h=69):
 a,b=map(math.radians,(ang,elev))
 t=P(x,0,h)
 data=bpy.data.cameras.new(n)
 data.type='ORTHO'
 data.ortho_scale=scale
 o=obj(n,data,studio)
 o.location=t+300*Vector((sin(a)*cos(b),-cos(a)*cos(b),sin(b)))
 aim(o,t)
 if elev==90:o.rotation_euler=(0,0,0)
 return o
cams={n:camera(n,a,b,l,x,h) for n,a,b,l,x,h in [
 ('front',0,0,158,0,69),('side',90,0,158,0,69),('back',180,0,158,0,69),('top',0,90,140,0,69),
 ('hero',36,6,158,3,69),('rear',142,5,158,3,69),('kit',44,21,172,5,67),('keys',0,90,100,3,100)]}
sc.world=bpy.data.worlds.new('柔光棚')
sc.world.use_nodes=True
sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.34,.35,.37,1)
for n,loc,pwr,size,col in [('主光',(-74,102,-70),488000,99,(1,.938,.872)),('补光',(120,62,32),108000,96,(.87,.93,1)),('轮廓',(40,-105,-24),388000,90,(1,.96,.89))]:
 l=bpy.data.lights.new(n,'AREA');l.energy=pwr;l.shape='DISK';l.size=size;l.color=col
 o=obj(n,l,studio);o.location=P(*loc);aim(o,P(0,0,61))
sc.render.engine='CYCLES'
sc.cycles.samples=16
sc.cycles.max_bounces=3
sc.cycles.use_denoising=True
sc.render.film_transparent=True
sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.camera=cams['hero']
sc.render.resolution_x=sc.render.resolution_y=1106
sc.render.resolution_percentage=100
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
bpy.context.view_layer.objects.active=body
for screen in bpy.data.screens:
 for a in screen.areas:
  if a.type=='VIEW_3D':
   space=a.spaces.active
   space.region_3d.view_distance=215
   space.region_3d.view_location=P(0,0,69)
   space.region_3d.view_rotation=sc.camera.rotation_euler.to_quaternion()
   space.region_3d.view_perspective='ORTHO'
   space.overlay.show_overlays=False
   space.shading.color_type='MATERIAL'
   space.shading.show_cavity=True
   space.shading.cavity_type='WORLD'
bpy.context.view_layer.update()
if 'save' in args:
 bpy.ops.wm.save_as_mainfile(filepath=str(cache/'Capy-V7.blend'),compress=True)
for n in args:
 if n not in cams:continue
 for c in (skin,face):c.hide_render=n in ['kit','keys']
 for c in (phones,wire):c.hide_render=n=='keys'
 sc.camera=cams[n]
 quick='quick' in args
 sc.cycles.samples=3 if quick else 16
 sc.render.resolution_x=sc.render.resolution_y=int(sc.camera.data.ortho_scale)*(3 if quick else 7 if n!='keys' else 10)
 sc.render.filepath=str(cache/(n+'.png'))
 bpy.ops.render.render(write_still=True)
