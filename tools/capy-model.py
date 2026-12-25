"""Run with Blender 4.5 in background. Build the editable master and studio views."""
import bpy as B, bmesh, os, sys, math, pathlib, numpy as np
from math import sin, cos, pi, sqrt, exp
from mathutils import Vector, Matrix
root=pathlib.Path(__file__).resolve().parents[1]/"model"
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
fast='quick' in args
B.ops.wm.read_factory_settings(use_empty=True)
scene=B.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=5 if fast else 14
scene.cycles.max_bounces=4
scene.cycles.use_denoising=True
scene.cycles.use_adaptive_sampling=True
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.use_file_extension=True
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.274
scene.render.threads_mode='FIXED'
scene.render.threads=10
scene.world=B.data.worlds.new('Studio • diffuse fill')
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(1,.949,.86,1)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.28
def group(name):
 c=B.data.collections.new(name)
 scene.collection.children.link(c)
 return c
skin=group('01  /  Capybara')
details=group('02  /  Embroidery')
phones=group('03  /  Headphones')
deck=group('04  /  Cassette')
groom=group('05  /  Groom')
studio=group('06  /  Studio')
def put(o,c):
 for old in list(o.users_collection):old.objects.unlink(o)
 c.objects.link(o)
 return o
def mat(name,col,rough=.58,metal=0,sheen=0):
 m=B.data.materials.new(name)
 m.diffuse_color=(*col,1)
 m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=(*col,1)
 bs.inputs['Roughness'].default_value=rough
 bs.inputs['Metallic'].default_value=metal
 bs.inputs['Sheen Weight'].default_value=sheen
 return m
def grain(m,freq,strength,depth):
 n=m.node_tree.nodes
 l=m.node_tree.links
 tex=n.new('ShaderNodeTexNoise')
 tex.inputs['Scale'].default_value=freq
 tex.inputs['Detail'].default_value=2
 tex.location=(-620,-350)
 bump=n.new('ShaderNodeBump')
 bump.inputs['Strength'].default_value=strength
 bump.inputs['Distance'].default_value=depth
 bump.location=(-240,-340)
 l.new(tex.outputs['Fac'],bump.inputs['Height'])
 l.new(bump.outputs[0],n['Principled BSDF'].inputs['Normal'])
caramel=mat('Caramel • undercoat',(.66,.334,.102),.84,0,.096)
clay=mat('Porcelain • form inspection',(.625,.58,.51),.76)
cocoa=mat('Paw embroidery',(.092,.039,.022),.83)
coffee=mat('Nostril • velvet',(.033,.011,.005),.96)
stitch=mat('Black embroidery',(.013,.007,.004),.72)
leather=mat('Headband • leather',(.016,.012,.01),.51,0,.075)
rubber=mat('Ear cushion • charcoal',(.014,.011,.01),.64)
shell=mat('Graphite • satin',(.042,.035,.03),.347,.36)
ebony=mat('Cable • soft black',(.009,.007,.006),.45)
brass=mat('Champagne gold',(.966,.482,.042),.28,.82)
chrome=mat('Champagne silver',(.68,.57,.442),.26,.88)
yellow=mat('Marigold • casing',(1,.56,.009),.301,.1)
ochre=mat('Casing • groove',(.354,.113,.003),.45,.25)
cream=mat('Ivory spool',(.92,.79,.586),.39)
walnut=mat('Tape window',(.078,.056,.042),.26,.25)
paper=mat('Warm infinity',(.78,.741,.67),.87)
for m in (leather,rubber):grain(m,75,.45,.025)
grain(caramel,243,.56,.016)
def surface(name,verts,faces,c,m=None):
 mesh=B.data.meshes.new(name)
 mesh.from_pydata(verts,[],faces)
 mesh.update()
 o=B.data.objects.new(name,mesh)
 c.objects.link(o)
 if m:o.data.materials.append(m)
 for p in mesh.polygons:p.use_smooth=True
 return o
def active(o):
 B.ops.object.select_all(action='DESELECT')
 o.select_set(True)
 B.context.view_layer.objects.active=o
def ell(name,loc,dims,c,m,rot=(0,0,0),steps=40):
 B.ops.mesh.primitive_uv_sphere_add(segments=steps,ring_count=24, location=loc)
 o=put(B.context.object,c)
 o.name=name
 o.scale=dims
 o.rotation_euler=rot
 if m:o.data.materials.append(m)
 for p in o.data.polygons:p.use_smooth=True
 return o
def bevel(o,w,n=5):
 if w:
  mod=o.modifiers.new('Soft bevel','BEVEL')
  mod.width=w
  mod.segments=n
  mod.harden_normals=True
  mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
def box(name,loc,dims,r,m,c=deck,rot=(0,0,0)):
 B.ops.mesh.primitive_cube_add(location=loc)
 o=put(B.context.object,c)
 o.name=name
 o.dimensions=dims
 B.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.rotation_euler=rot
 o.data.materials.append(m)
 return bevel(o,r,7)
def disc(name,loc,r,h,m,c=deck,axis='y',b=.008):
 B.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h,location=loc)
 o=put(B.context.object,c)
 o.name=name
 o.rotation_euler={'x':(0,pi/2,0),'y':(pi/2,0,0),'z':(0,0,0)}[axis]
 for p in o.data.polygons:p.use_smooth=abs(p.normal.z)<.5
 o.data.materials.append(m)
 return bevel(o,b,4)
def strand(name,points,r,m,c=details):
 cu=B.data.curves.new(name,'CURVE')
 cu.dimensions='3D'
 cu.resolution_u=16
 cu.bevel_depth=r
 cu.bevel_resolution=4
 cu.use_fill_caps=True
 sp=cu.splines.new('BEZIER')
 sp.bezier_points.add(len(points)-1)
 for p,co in zip(sp.bezier_points,points):
  p.co=co
  p.handle_left_type=p.handle_right_type='AUTO'
 o=B.data.objects.new(name,cu)
 c.objects.link(o)
 cu.materials.append(m)
 return o
def spow(n,a):return math.copysign(abs(n)**a,n)
def loft(name,stations,axis,exponent=.88):
 # Cubic sections in anatomical space, authored from the front and side elevations.
 s=np.array(stations,dtype=np.float64)
 rows=[]
 for i in range(len(s)-1):
  a,b,c,d=s[max(0,i-1)],s[i],s[i+1],s[min(len(s)-1,i+2)]
  for t in np.arange(0,1,.2):
   rows.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
 rows.append(s[-1])
 v=[];f=[];n=64
 for j,(x,y,z,w,h) in enumerate(rows):
  for i in range(n):
   t=i*2*pi/n
   u=spow(cos(t),exponent)*max(.002,w)
   p=spow(sin(t),exponent)*max(.002,h)
   v.append((x+u,y,z+p) if axis=='y' else (x+u,y+p,z))
   if j:
    k=(j-1)*n+i
    b=(j-1)*n+(i+1)%n
    f.append((k,b,b+n,k+n))
 f.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
 if axis=='y':f=[tuple(reversed(p)) for p in f]
 return surface(name,v,f,skin)
body=loft('Torso',[(0,.09,1.298,.42,.4),(0,.09,1.36,.81,.65),(0,.105,1.61,1.088,.968),(0,.036,2.04,1.139,1.127),(0,.052,2.39,1.069,.976),(0,.065,2.74,1.002,.861),(0,.051,3.12,.896,.827),(0,.016,3.44,.732,.605),(0,0,3.6,.26,.21)],'z',.925)
loft('Cranium + broad muzzle',[(0,-1.505,3.799,.025,.035),(0,-1.481,3.789,.252,.311),(0,-1.363,3.78,.531,.551),(0,-1.114,3.782,.691,.685),(0,-.79,3.779,.853,.764),(0,-.4,3.78,.968,.8),(0,.02,3.766,.982,.789),(0,.346,3.736,.962,.756),(0,.662,3.714,.804,.636),(0,.886,3.718,.526,.416),(0,.993,3.73,.04,.056)],'y',.868)
for sign in (-1,1):
 def mir(rows):return [(sign*x,y,z,w,h) for x,y,z,w,h in rows]
 loft('Haunch to toe',mir([(.635,-1.404,1.249,.025,.032),(.632,-1.35,1.252,.201,.199),(.643,-1.206,1.325,.297,.307),(.672,-.991,1.546,.36,.391),(.721,-.639,1.774,.455,.449),(.777,-.333,1.915,.506,.506),(.802,.031,1.946,.491,.553),(.758,.412,1.948,.433,.533),(.678,.713,1.966,.326,.393),(.546,.852,1.946,.048,.084)]),'y',.96)
 loft('Shoulder to paw',mir([(.442,-1.299,2.331,.024,.029),(.457,-1.248,2.352,.143,.15),(.487,-1.128,2.427,.209,.22),(.566,-1.014,2.584,.259,.258),(.616,-.812,2.733,.306,.297),(.703,-.541,2.828,.312,.321),(.685,-.216,2.818,.251,.275),(.694,-.028,2.793,.061,.086)]),'y',.974)
 ell('Auricle',(sign*.637,.008,4.469),(.231,.201,.254),skin,None,(.08,sign*.535,0))
active(body)
for o in list(skin.objects):o.select_set(True)
B.ops.object.join()
body=B.context.object
body.name='Capy • continuous skin'
body.data.remesh_voxel_size=.025
body.data.remesh_voxel_adaptivity=0
B.ops.object.voxel_remesh()
def smooth(iterations):
 m=body.modifiers.new('Relax silhouette','SMOOTH')
 m.factor=.703
 m.iterations=iterations
 B.ops.object.modifier_apply(modifier=m.name)
smooth(6)
def hollow(pos,rad,rot):
 cutter=ell('Recess tool',pos,rad,skin,None,rot)
 active(body)
 m=body.modifiers.new('Inset','BOOLEAN')
 m.operation='DIFFERENCE'
 m.object=cutter
 m.solver='EXACT'
 B.ops.object.modifier_apply(modifier=m.name)
 B.data.objects.remove(cutter,do_unlink=True)
for s in (-1,1):
 hollow((s*.186,-1.482,3.941),(.103,.118,.069),(0,-s*.36,s*.14))
 hollow((s*.656,-.152,4.509),(.14,.124,.163),(0,s*.535,0))
body.data.remesh_voxel_size=.021
B.ops.object.voxel_remesh()
smooth(3)
body.data.materials.clear()
body.data.materials.append(caramel)
for p in body.data.polygons:p.use_smooth=True
for s in (-1,1):
 ell('Nostril lining',(s*.186,-1.422,3.94),(.079,.055,.047),details,coffee,(0,-s*.36,s*.125))
 # Seat the embroidered eyes on the curved cheek.
 eye=[]
 for i in range(6):
  y=-.942+.374*i/5
  z=4.14-.012*i/5-.018*sin(pi*i/5)
  found,v,_,_=body.ray_cast(Vector((s*2,y,z)),Vector((-s,0,0)))
  assert found
  eye.append((v.x+s*.026,y,z))
 strand('Closed eye',eye,.032,stitch)
 for tip in (eye[0],eye[-1]):ell('Rounded stitch',tip,(.032,)*3,details,stitch,steps=16)
seam=[]
for z in np.linspace(3.86,3.412,12):
 hit,v,_,_=body.ray_cast(Vector((0,-3,z)),Vector((0,1,0)))
 seam.append((0,v.y-.018,z))
strand('Muzzle stitch',seam,.016,cocoa)

# Leather headband with a flattened oval cross section and metal sliders.
band= strand('Padded arch',[(1.156*cos(t),.367,3.719+1.255*sin(t)) for t in np.linspace(.491,pi-.491,17)],.134,leather,phones)
for s in (-1,1):
 box('Slide • nickel',(s*1.071,.36,4.164),(.087,.191,.396),.032,chrome,phones,(0,-s*.362,0))
 box('Buckle',(s*1.123,.355,4.075),(.114,.227,.063),.022,shell,phones,(0,-s*.22,0))
 for x,r,h,m in [(.948,.514,.268,leather),(1.081,.49,.064,rubber),(1.128,.478,.056,shell),(1.183,.464,.079,rubber),(1.254,.416,.107,shell),(1.312,.292,.046,ebony),(1.343,.238,.044,brass),(1.371,.214,.021,brass)]:
  disc('Headphone • '+('R' if s>0 else 'L'),(x*s,.337,3.667),r,h,m,phones,'x',min(.064,h*.4))
disc('Cable relief',(1.219,.306,3.208),.053,.184,ebony,phones,'z')
# The player has its own local frame. Body and deck intentionally sit at
# different headings, as they do in the approved three-quarter illustration.
box('Shell',(0,0,.693),(2.728,1.138,1.346),.156,yellow)
box('Door • seam',(0,-.547,.684),(2.31,.064,1.051),.03,ochre)
box('Door',(0,-.563,.685),(2.287,.046,1.029),.022,yellow)
box('Aperture',(0,-.57,.627),(1.606,.094,.514),.045,rubber)
box('Tape',(0,-.602,.627),(1.554,.065,.471),.032,walnut)
for s in (-1,1):
 for x,z in [(1.029,.235),(1.029,1.117)]:
  disc('Bolt recess',(s*x,-.587,z),.059,.022,rubber)
  disc('Bolt',(s*x,-.605,z),.044,.02,chrome)
  box('Slot',(s*x,-.617,z),(.046,.008,.009),.002,ebony,rot=(0,s*.52,0))
 for r,y,m in [(.21,-.642,shell),(.188,-.653,cream),(.164,-.661,chrome),(.124,-.671,cream),(.101,-.68,ebony)]:
  disc('Reel',(s*.441,y,.629),r,.018,m)
 for t in np.arange(6)*pi/3:
  box('Tooth',(s*.441+.1*cos(t),-.695,.629+.1*sin(t)),(.033,.02,.03),.006,cream,rot=(0,-t,0))
 for z in (.228,1.12):disc('Rear bolt',(s*1.127,.569,z),.041,.025,shell)
 for y in (-.305,.305):disc('Foot',(s*.961,y,.03),.093,.051,rubber,axis='z')
box('Battery compartment',(0,.558,.313),(1.57,.04,.376),.019,ochre)
box('Battery cover',(0,.566,.313),(1.55,.032,.354),.015,yellow)
box('Catch',(0,.589,.457),(.236,.021,.045),.01,ochre)
for x in (.84,1.164):
 for z,r,d,m in [(1.381,.149,.098,rubber),(1.436,.144,.017,shell)]:
  disc('Top key',(x,-.382,z),r,d,m,axis='z')
for x,r,d,m in [(1.365,.112,.04,ebony),(1.493,.081,.245,rubber),(1.642,.058,.066,ebony)]:
 disc('Jack',(x,-.059,.498),r,d,m,axis='x')
for x in [1.543,1.577,1.611]:disc('Rib',(x,-.059,.498),.09,.016,shell,axis='x')
angle=math.radians(33)
D=Matrix.Rotation(angle,4,'Z')
for ob in deck.objects:
 ob.location=D@ob.location
 ob.rotation_euler=(D.to_3x3()@ob.rotation_euler.to_matrix()).to_euler()
cord=[(1.219,.306,3.182),(1.277,.353,2.836),(1.602,.485,1.967),(1.851,.64,1.314),(2.29,.801,.43),(2.24,.797,.235),(2.04,.767,.191),(1.819,.792,.457),tuple(D@Vector((1.67,-.059,.498)))]
strand('Single lead',cord,.031,ebony,phones)
# One camera per approval angle. All studio views use the same top softbox.
B.ops.mesh.primitive_plane_add(size=4000,location=(0,0,.012))
plane=put(B.context.object,studio)
plane.name='Surface'
plane.data.materials.append(paper)
base=paper.node_tree.nodes['Principled BSDF']
base.inputs['Emission Color'].default_value=(1,.94,.869,1)
# A large seamless sweep. Limit the bright background to camera rays.
pn=paper.node_tree.nodes
pl=paper.node_tree.links
camray=pn.new('ShaderNodeLightPath')
geom=pn.new('ShaderNodeNewGeometry')
length=pn.new('ShaderNodeVectorMath')
length.operation='LENGTH'
ramp=pn.new('ShaderNodeMapRange')
for name,num in [('From Min',1.32),('From Max',3.47),('To Min',.042),('To Max',3.42)]:
 ramp.inputs[name].default_value=num
mult=pn.new('ShaderNodeMath')
mult.operation='MULTIPLY'
pl.new(geom.outputs['Position'],length.inputs[0])
pl.new(length.outputs['Value'],ramp.inputs[0])
pl.new(ramp.outputs[0],mult.inputs[0])
pl.new(camray.outputs['Is Camera Ray'],mult.inputs[1])
pl.new(mult.outputs[0],base.inputs['Emission Strength'])
for i,a in enumerate([geom,length,ramp,camray,mult]):a.location=(-1210+175*i,-195 if i!=3 else -600)
def aim(o,target):
 o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def studio_light(name,loc,target,power,width,tint):
 light=B.data.lights.new(name,'AREA')
 light.shape='DISK'
 light.energy=power
 light.size=width
 light.color=tint
 o=B.data.objects.new(name,light)
 studio.objects.link(o)
 o.location=loc
 aim(o,target)
studio_light('01 • Fixed overhead',(0,0,9.8),(0,0,1.45),1330,4.85,(1,.911,.792))
studio_light('02 • Front bounce',(0,-6,4.3),(0,0,2.9),371,5.4,(1,.98,.952))
studio_light('03 • Ceiling rim',(0,2,7.4),(0,0,2.8),446,3.6,(1,.831,.612))
cameras={}
for label,a,h,center in [('Hero',47,.063,.289),('Front',0,.015,.15),('Profile',90,.016,0),('Rear',180,.016,-.24)]:
 c=B.data.cameras.new(label)
 c.clip_end=1400;c.type='ORTHO';c.ortho_scale=5.91
 o=B.data.objects.new(label,c)
 studio.objects.link(o)
 a=math.radians(a)
 T=Vector((center*cos(a),center*sin(a),2.506))
 distance=12 if label=="Hero" else 60
 o.location=T+Vector((distance*sin(a),-distance*cos(a),distance*h))
 aim(o,T)
 cameras[label]=o
scene.camera=cameras['Hero']
def render(label,prefix,width=840,samples=None):
 scene.camera=cameras[label]
 scene.render.resolution_x=scene.render.resolution_y=width
 if samples:scene.cycles.samples=samples
 scene.render.filepath=str(root/(prefix+label.lower()+'.png'))
 B.ops.render.render(write_still=True)

# Vertex pigmentation and short, crimped wool. Seeded so each iteration is comparable.
def norm(v):
 return v/np.maximum(1.e-8,np.linalg.norm(v,axis=-1,keepdims=True))
def smoothstep(u):
 u=np.clip(u,0,1)
 return u*u*(3-2*u)
def markings(p):
 x,y,z=p.T; x=np.abs(x)
 snout=smoothstep((1.235-np.hypot(x/.535,(z-3.766)/.605))/.59)*smoothstep((-y-1.07)/.29)
 fore=smoothstep((1.31-np.sqrt(((x-.427)/.27)**2+((z-2.28)/.315)**2+((y+1.272)/.282)**2))/.61)
 feet=smoothstep((1.36-np.sqrt(((x-.629)/.35)**2+((z-1.216)/.325)**2+((y+1.338)/.361)**2))/.583)
 ear=smoothstep((1.31-np.hypot((x-.657)/.128,(z-4.502)/.147))/.747)*smoothstep((-y+.015)/.067)*smoothstep((y+.241)/.094)
 return np.maximum.reduce([snout,fore,feet,ear])
me=body.data
P=np.empty((len(me.vertices),3),'f')
me.vertices.foreach_get('co',P.ravel())
honey=np.array([.699,.365,.126])
brown=np.array([.159,.088,.061])
def pigments(p):
 return honey+(brown-honey)*markings(p)[:,None]
coat=me.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
coat.data.foreach_set('color',np.c_[pigments(P),np.ones(len(P))].astype('f').ravel())
me.color_attributes.active_color=coat
node=caramel.node_tree.nodes.new('ShaderNodeVertexColor')
node.layer_name='Coat'
node.location=(-440,220)
caramel.node_tree.links.new(node.outputs['Color'],caramel.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
def wool(count):
 rng=np.random.default_rng(210618)
 me.calc_loop_triangles()
 triangles=np.empty((len(me.loop_triangles),3),'i')
 me.loop_triangles.foreach_get("vertices",triangles.ravel())
 v=P[triangles]
 area=np.linalg.norm(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]),axis=-1).astype(float)
 which=triangles[rng.choice(len(v),size=count,p=area/area.sum())]
 weights=rng.dirichlet([1,1,1],count)[:,:,None]
 p=(P[which]*weights).sum(1)
 N=np.empty_like(P)
 me.vertices.foreach_get('normal',N.ravel())
 n=norm((N[which]*weights).sum(1))
 t=norm(np.cross(n,rng.standard_normal(n.shape))+.92*np.cross(n,np.cross(n,[0,0,1.])))
 side=np.cross(n,t)
 x,y,z=p.T
 trim=np.where(((z>3.32)&(y<-1.36))|((z>3.99)&(z<4.2)&(y<-.512)&(y>-1.01)),.46,1.)[:,None]
 size=trim*rng.uniform(.65,1.34,(count,1))
 curl=rng.uniform(-.018,.018,(count,1))
 length=size*rng.uniform(.072,.155,(count,1))
 high=size*rng.uniform(.013,.045,(count,1))
 points=[]
 for u in np.linspace(0,1,6):
  points.append(p+t*length*u+n*(high*(sin(u*pi*.77)+.19*u)-.005)+side*(curl*sin(2*pi*u)+.002*rng.standard_normal((count,1)))*size)
 data=B.data.hair_curves.new('Carded wool')
 data.add_curves([6]*count)
 data.attributes['position'].data.foreach_set('vector',np.stack(points,axis=1).astype('f').ravel())
 radius=rng.uniform(.00115,.00244,(count,1))*[.97,1,.95,.72,.52,.114]
 data.attributes.new('radius','FLOAT','POINT').data.foreach_set('value',radius.astype('f').ravel())
 color=pigments(p)*rng.lognormal(.075,.37,(count,1))
 data.attributes.new('Fibre','FLOAT_COLOR','CURVE').data.foreach_set('color',np.c_[color,np.ones(count)].astype('f').ravel())
 ob=B.data.objects.new('Natural wool • '+str(count),data)
 groom.objects.link(ob)
 m=mat('Wool • mixed fibres',(.66,.288,.083),.8,0,.106)
 a=m.node_tree.nodes.new('ShaderNodeAttribute')
 a.attribute_name='Fibre'
 a.location=(-450,100)
 m.node_tree.links.new(a.outputs['Color'],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
 data.materials.append(m)
 return ob
fleece=wool(162000 if fast else 284000)
def assert_body(mesh):
 bm=bmesh.new()
 bm.from_mesh(mesh)
 bm.verts.ensure_lookup_table()
 boundary=sum(not e.is_manifold for e in bm.edges)
 start=bm.verts[0]
 seen={start}
 stack=[start]
 while stack:
  v=stack.pop()
  for e in v.link_edges:
   w=e.other_vert(v)
   if w not in seen:
    stack.append(w)
    seen.add(w)
 print('Body:',len(seen),'connected of',len(bm.verts),'vertices.',boundary,'non-manifold edges.',flush=True)
 assert len(seen)==len(bm.verts) and boundary==0
 bm.free()
assert_body(me)
def save():
 active(body)
 scene.camera=cameras['Hero']
 scene.cycles.samples=32
 scene.render.resolution_x=scene.render.resolution_y=1200
 scene.render.filepath='//render/'
 for o in studio.objects:
  if o!=scene.camera:o.hide_set(True)
 for area in B.context.screen.areas:
  if area.type=='VIEW_3D':
   sp=area.spaces.active
   sp.region_3d.view_perspective='CAMERA'
   sp.region_3d.view_camera_zoom=9
   sp.overlay.show_overlays=False
   sp.shading.color_type='MATERIAL'
   sp.shading.show_cavity=True
   sp.shading.show_shadows=True
   sp.shading.light='STUDIO'
 B.context.preferences.filepaths.save_version=0
 B.ops.wm.save_as_mainfile(filepath=str(root/'Capy-Flow.blend'),compress=True)
 for o in studio.objects:o.hide_set(False)
def export():
 # Disposable in-memory copy only. Do not save the simplified scene over the master.
 active(body)
 dec=body.modifiers.new('Silhouette LOD','DECIMATE')
 dec.ratio=.35
 B.ops.object.modifier_apply(modifier=dec.name)
 assert_body(body.data)
 body.data.materials[0]=mat('Undercoat • vertex colour',(1,1,1),.84)
 for ob in [*phones.objects,*deck.objects,*details.objects]:
  if ob.type=='CURVE':
   active(ob)
   B.ops.object.convert(target='MESH')
 active(body)
 for ob in [*phones.objects,*deck.objects,*details.objects]:ob.select_set(True)
 B.ops.export_scene.gltf(filepath=str(root/'Capy-Flow.glb'),export_format='GLB',use_selection=True,
  export_apply=True,export_animations=False,export_yup=True,export_vertex_color='ACTIVE',export_extras=False)
if fast:
 render('Hero','test-',720,6)
else:
 save()
 if 'assets-only' not in args:
  if 'secondary' not in args:render('Hero','03-',1200,20)
  for label in ['Front','Profile','Rear']:render(label,'03-',760,12)
  groom.hide_render=True
  assignments=[]
  for collection in [skin,phones,deck]:
   for ob in collection.objects:
    assignments.append((ob,ob.data.materials[0]))
    ob.data.materials[0]=clay
  if 'secondary' not in args:render('Hero','02-',672,9)
  for label in ['Front','Profile','Rear']:render(label,'02-',672,9)
  for ob,original in assignments:ob.data.materials[0]=original
 export()
