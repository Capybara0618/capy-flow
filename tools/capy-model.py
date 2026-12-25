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
scene.view_settings.exposure=.346
scene.render.threads_mode='FIXED'
scene.render.threads=10
scene.world=B.data.worlds.new('Studio • diffuse fill')
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(1,.949,.86,1)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.365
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
caramel=mat('Caramel • undercoat',(.66,.334,.102),.878,0,.04)
caramel.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.17
clay=mat('Porcelain • form inspection',(.625,.58,.51),.76)
cocoa=mat('Paw embroidery',(.029,.009,.004),.94)
coffee=mat('Nostril • velvet',(.018,.0048,.0016),.98)
coffee.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.085
stitch=mat('Black embroidery',(.013,.007,.004),.72)
grain(stitch,38,.31,.007)
leather=mat('Headband • leather',(.01,.007,.005),.589,0,.043)
rubber=mat('Ear cushion • charcoal',(.014,.011,.01),.64)
shell=mat('Graphite • satin',(.042,.035,.03),.347,.36)
ebony=mat('Cable • soft black',(.009,.007,.006),.45)
brass=mat('Champagne gold',(.988,.438,.039),.385,.93)
chrome=mat('Champagne silver',(.68,.57,.442),.26,.88)
yellow=mat('Marigold • casing',(1,.559,.002),.288,.089)
ochre=mat('Casing • groove',(.354,.113,.003),.45,.25)
cream=mat('Ivory spool',(.92,.79,.586),.39)
walnut=mat('Tape window',(.041,.026,.017),.29,.12)
paper=mat('Warm infinity',(.78,.741,.67),.87)
for m in (leather,rubber):grain(m,75,.45,.025)
grain(caramel,197,.43,.011)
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
def loft(name,stations,axis,exponent=.88,lean=(0,0),face_profile=False):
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
   if face_profile:
    # Crown and underside use different profiles. A low cheek line leaves
    # room for the forehead to taper while keeping the lower jaw broad.
    full=max(0,min(1,(y+1.58)/.80,(1.1-y)/.62))
    full=full*full*(3-2*full)
    if sin(t)>=0:
     height=sin(t)
     u=w*cos(t)*(1-full*.094*height**1.5)
     p=h*(height-.217*full*(1-height))
    else:
     u=w*spow(cos(t),1-.562*full)
     p=h*(-.217*full+(1-.217*full)*spow(sin(t),1-.56*full))
   drape=max(0,min(1,(-y-.19)/.79))
   v.append((x+u+lean[0]*p*drape,y+lean[1]*p*drape,z+p) if axis=='y' else (x+u,y+p,z))
   if j:
    k=(j-1)*n+i
    b=(j-1)*n+(i+1)%n
    f.append((k,b,b+n,k+n))
 f.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
 if axis=='y':f=[tuple(reversed(p)) for p in f]
 return surface(name,v,f,skin)
# The pelvis follows the cassette partway; the resting head turns back to the left.
twist=math.radians(8)
def seated(name,rows,axis,exponent,lean=(0,0)):
 ob=loft(name,rows,axis,exponent,lean)
 ob.data.transform(Matrix.Rotation(twist,4,'Z'))
 return ob

# A low, broad pear. Keep enough of the belly exposed between the hind legs.
body=seated('Torso',[
 (0,.09,1.318,.49,.445),(0,.071,1.36,.869,.727),
 (0,.011,1.485,1.053,.97),(0,.012,1.747,1.196,1.119),
 (0,.023,2.042,1.225,1.158),(0,.05,2.341,1.163,1.038),
 (0,.07,2.661,1.069,.945),(0,.142,2.993,.94,.733),
 (0,.134,3.32,.88,.79),(0,.138,3.56,.624,.572),
 (0,.133,3.688,.243,.324)],'z',.981)
# The nose and chin are one continuous surface with the cheek and forehead.
loft('Cranium + broad muzzle',[
 (0,-1.799,3.794,.026,.048),(0,-1.761,3.773,.211,.235),
 (0,-1.667,3.751,.387,.381),(0,-1.524,3.734,.513,.476),
 (0,-1.298,3.735,.633,.604),(0,-.96,3.764,.709,.678),
 (0,-.60,3.782,.831,.726),(0,-.203,3.797,.95,.779),
 (0,.171,3.792,.945,.773),(0,.487,3.771,.882,.715),
 (0,.787,3.733,.768,.609),(0,1.014,3.715,.474,.407),
 (0,1.102,3.709,.04,.056)],'y',face_profile=True)
for sign in (-1,1):
 def mir(rows):return [(sign*x,y,z,w,h) for x,y,z,w,h in rows]
 # Tilt the toe sections so a relaxed foot points down over the ledge.
 lift=.127 if sign<0 else 0
 seated('Haunch to toe',mir([
  (.473,-1.477,1.01+lift,.018,.018),(.511,-1.443,1.041+lift,.127,.09),
  (.565,-1.352,1.118+lift,.214,.16),(.603,-1.218,1.25+lift,.265,.21),
  (.665,-1.078,1.452+lift*.67,.306,.276),(.757,-.884,1.694+lift*.23,.373,.359),
  (.856,-.646,1.872,.469,.454),(.886,-.319,1.964,.497,.519),
  (.854,.022,1.986,.5,.545),(.788,.356,2.009,.462,.541),
  (.667,.661,2.039,.34,.387),(.531,.858,2.042,.069,.057)]),'y',.99,(-sign*.14,-.91))
 # Sink the shoulder cap into the chest. The forearm rests along the thigh,
 # then bends inward at the wrist and curls down to a rounded free tip.
 tuck=.051 if sign<0 else 0
 seated('Shoulder to paw',mir([
  (.389,-1.219,2.219+tuck,.018,.015),(.421,-1.225,2.244+tuck,.088,.074),
  (.472,-1.223,2.318+tuck,.136,.114),(.58,-1.157,2.431+tuck,.162,.152),
  (.717,-1.005,2.558+tuck*.56,.191,.181),(.8,-.772,2.669,.221,.216),
  (.807,-.537,2.749,.245,.228),(.768,-.27,2.79,.248,.262),
  (.702,-.073,2.793,.237,.24),(.62,.103,2.785,.042,.06)]),'y',.946,(-sign*.52,-.741))
 ell('Auricle',(sign*.634,.113,4.417),(.197,.183,.219),skin,None,(.08,sign*.535,0))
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
smooth(11)
# Local relaxation over the shoulders fades out before the folds at the wrists.
def shoulder_relief():
 group=body.vertex_groups.new(name="Shoulder transition")
 buckets=[[] for _ in range(21)]
 for vertex in body.data.vertices:
  a,b,z=vertex.co
  if not 2.31<z<3.22:continue
  x=abs(a*cos(twist)+b*sin(twist))
  y=b*cos(twist)-a*sin(twist)
  def fade(v):
   t=min(1,max(0,v))
   return t*t*(3-2*t)
  w=fade((x-.37)/.37)*fade((z-2.31)/.43)*fade((3.22-z)/.26)
  w*=fade((y+1.13)/.57)*fade((.48-y)/.4)
  if w>.025:buckets[round(w*20)].append(vertex.index)
 for i,ids in enumerate(buckets):
  if ids:group.add(ids,i/20,'REPLACE')
 m=body.modifiers.new('Soften shoulder into breast','SMOOTH')
 m.factor=.78
 m.iterations=82
 m.vertex_group=group.name
 B.ops.object.modifier_apply(modifier=m.name)
 body.vertex_groups.clear()
shoulder_relief()
# Find the nostril recesses on the actual surface after relaxing the loft.
def face_depth(x,z):
 ok,p,_,_=body.ray_cast(Vector((x,-3,z)),Vector((0,1,0)))
 assert ok
 return p.y
nose_z=3.97
nose_x=.207
nose_depth=face_depth(nose_x,nose_z)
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
 hollow((s*nose_x,nose_depth-.019,nose_z),(.09,.105,.066),(0,-s*.498,s*.135))
 hollow((s*.649,-.015,4.47),(.128,.122,.143),(0,s*.535,0))
body.data.remesh_voxel_size=.021
B.ops.object.voxel_remesh()
smooth(3)
# Two shallow arcs meet under the nose. Share their height between the
# sculpt and the coat so the colour stays on the underside of each pad.
def lip_edge(width):
 u=np.clip(width/.318,0,1)
 return 3.424-.071*(4*u*(1-u))+.036*u*u

def sculpt_folds(vertices):
 coords=np.empty((len(vertices),3),'f')
 vertices.foreach_get('co',coords.ravel())
 a,b,z=coords.T
 dx=a*cos(twist)+b*sin(twist)
 y=b*cos(twist)-a*sin(twist)
 x=np.abs(dx)
 near=(dx>0)
 def gauss(v):return np.exp(-v*v)
 # Square off the front plane below the nostrils. Carry its width down
 # towards the chin and let each lip roll back underneath on its own arc.
 front=np.clip((-b-1.295)/.364,0,1)
 front=front*front*(3-2*front)
 width=np.abs(a)
 plane=gauss(((z-3.651)/.249)**2)
 corners=gauss((width-.298)/.168)*gauss((z-3.526)/.171)
 a+=front*.043*a*corners
 width=np.abs(a)
 height=z-lip_edge(width)
 roll=gauss((width-.141)/.144)
 pad=roll*gauss((height-.153)/.196)
 bend=gauss((z-3.646)/.187)*gauss(a/.269)
 valley=gauss(a/.033)*gauss(((z-3.681)/.273)**2)
 crease=gauss(height/.057)*gauss((width/.278)**2)
 b-=front*(.013*corners+.068*pad+.041*bend+.015*plane*gauss(a/.36))
 tuck=gauss(a/.094)*gauss((z-3.405)/.085)
 b+=front*(.028*valley+.015*crease+.032*tuck)
 z-=front*(.034*pad+.007*corners-.011*tuck)
 # Leave the nostril cavity open and lift the bottom rim just enough to catch light.
 rim=gauss((width-nose_x)/.112)*gauss((z-nose_z+.091)/.043)
 b-=.018*front*rim
 wrist=z-2.31-.051*(~near)
 toe=z-1.133-.128*(~near)
 hand=gauss(wrist/.193)*gauss((y+1.276)/.158)*gauss((abs(x-.492-.514*wrist)-.061)/.028)
 foot=gauss(toe/.211)*gauss((y+1.434)/.221)*gauss((abs(x-.588-.24*toe)-.089)/.031)
 pinch=.034*hand+.028*foot
 a-=pinch*sin(twist)
 b+=pinch*cos(twist)
 z+=pinch*.57
 vertices.foreach_set('co',coords.ravel())
sculpt_folds(body.data.vertices)
body.data.update()
body.data.materials.clear()
body.data.materials.append(caramel)
for p in body.data.polygons:p.use_smooth=True
for s in (-1,1):
 ell('Nostril lining',(s*nose_x,nose_depth+.11,nose_z-.006),(.044,.015,.028),details,coffee,(0,-s*.363,s*.139))
 # Follow the cheek so that both eyes read as soft, heavy lids even from the front.
 eye=[]
 for i in range(37):
  u=i/36
  y=-.883+.36*u
  z=4.196-.069*u-.006*sin(pi*u)
  found,v,_,_=body.ray_cast(Vector((s*2,y,z)),Vector((-s,0,0)))
  assert found
  eye.append((v.x+s*.029,y,z))
 lid=strand('Closed eye',eye,.035,stitch)
 for i,pt in enumerate(lid.data.splines[0].bezier_points):
  pt.radius=(.758+.306*sin(pi*i/36))*(1-.092*sin(i*pi/4)**8)
 for tip in (eye[0],eye[-1]):ell('Rounded stitch',tip,(.0265,)*3,details,stitch,steps=16)
# Follow the furrow to its lower end. Taper the embroidery into the hollow.
seam=[]
for z in np.linspace(3.912,3.419,29):
 seam.append((0,face_depth(0,z)-.005,z))
mouth=strand('Muzzle stitch',seam,.0075,cocoa)
for i,pt in enumerate(mouth.data.splines[0].bezier_points):
 pt.radius=.42+.65*sin(pi*(i/28)**1.7)**.48
# Brushed headphone caps and reel rims share a radial tangent field. The glTF
# fallback keeps the base metal and roughness, without the Cycles-only scratches.
def lathed(m,amount):
 tree=m.node_tree
 bs=tree.nodes['Principled BSDF']
 bs.inputs['Anisotropic'].default_value=amount
 tangent=tree.nodes.new('ShaderNodeTangent')
 tangent.direction_type='RADIAL'
 tangent.axis='Z'
 tangent.location=(-435,163)
 tree.links.new(tangent.outputs['Tangent'],bs.inputs['Tangent'])
 wave=tree.nodes.new('ShaderNodeTexWave')
 wave.wave_type='RINGS'
 wave.rings_direction='Z'
 wave.location=(-673,-146)
 wave.inputs['Scale'].default_value=49.
 wave.inputs['Distortion'].default_value=.73
 scratch=tree.nodes.new('ShaderNodeBump')
 scratch.location=(-319,-177)
 scratch.inputs['Strength'].default_value=.17
 scratch.inputs['Distance'].default_value=.0012
 tree.links.new(wave.outputs['Fac'],scratch.inputs['Height'])
 tree.links.new(scratch.outputs[0],bs.inputs['Normal'])
lathed(brass,.88)
nickel=mat('Spun aluminium',(.72,.601,.476),.32,.86)
lathed(nickel,.72)
tape=mat('Wound tape',(.098,.063,.046),.46,.13)
graphite=mat('Spindle hub',(.039,.028,.019),.386,.29)
grain(tape,207,.155,.005)
yellow.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=.18
yellow.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value=.275
# Leather headband with a flattened oval cross section and metal sliders.
band= strand('Padded arch',[(1.156*cos(t),.367,3.719+1.188*sin(t)) for t in np.linspace(.491,pi-.491,17)],.134,leather,phones)
for s in (-1,1):
 box('Slide • nickel',(s*1.071,.36,4.146),(.087,.191,.396),.032,chrome,phones,(0,-s*.362,0))
 box('Buckle',(s*1.123,.355,4.075),(.114,.227,.063),.022,shell,phones,(0,-s*.22,0))
 for x,r,h,m in [(.881,.506,.402,leather),(1.081,.49,.064,rubber),(1.128,.478,.056,shell),(1.183,.464,.079,rubber),(1.254,.416,.107,shell),(1.312,.292,.046,ebony),(1.343,.238,.044,brass),(1.371,.214,.021,brass)]:
  disc('Headphone • '+('R' if s>0 else 'L'),(x*s,.337,3.667),r,h,m,phones,'x',min(.064,h*.4))
disc('Cable relief',(1.219,.306,3.208),.053,.184,ebony,phones,'z')
for ob in phones.objects:
 ob.location+=Vector((0,.078,.045))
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
 for r,y,m in [(.21,-.642,shell),(.188,-.653,cream),(.164,-.661,nickel),(.124,-.671,cream),(.101,-.68,graphite)]:
  disc('Reel',(s*.441,y,.629),r,.018,m)
 # Recess the windings just behind the two reel faces.
 disc('Tape pack',(s*.441,-.637,.629),.221,.006,tape,b=.002)
 for i in range(9):
  box('Tape marker',(s*(.208-i*.018),-.637,.631),(.005,.006,.265-.005*i),.002,tape,
      rot=(0,.033*s,0))
 for t in np.arange(6)*pi/3:
  box('Tooth',(s*.441+.1*cos(t),-.695,.629+.1*sin(t)),(.033,.02,.03),.006,cream,rot=(0,-t,0))
 for z in (.228,1.12):disc('Rear bolt',(s*1.127,.569,z),.041,.025,shell)
 for y in (-.305,.305):disc('Foot',(s*.961,y,.03),.093,.051,rubber,axis='z')
box('Battery compartment',(0,.558,.313),(1.57,.04,.376),.019,ochre)
box('Battery cover',(0,.566,.313),(1.55,.032,.354),.015,yellow)
box('Catch',(0,.589,.457),(.236,.021,.045),.01,ochre)
for x in (.874,1.176):
 for z,r,d,m in [(1.381,.149,.098,rubber),(1.436,.144,.017,shell)]:
  disc('Top key',(x,-.419,z),r,d,m,axis='z')
for x,r,d,m in [(1.365,.112,.04,ebony),(1.493,.081,.245,rubber),(1.642,.058,.066,ebony)]:
 disc('Jack',(x,-.059,.498),r,d,m,axis='x')
for x in [1.543,1.577,1.611]:disc('Rib',(x,-.059,.498),.09,.016,shell,axis='x')
angle=math.radians(26)
D=Matrix.Rotation(angle,4,'Z')
for ob in deck.objects:
 ob.location=D@ob.location
 ob.rotation_euler=(D.to_3x3()@ob.rotation_euler.to_matrix()).to_euler()
cord=[(1.219,.384,3.227),(1.34,.447,2.836),(1.798,.602,1.967),(1.956,.681,1.314),(2.337,.66,.43),(2.29,.634,.235),(2.085,.617,.191),(1.865,.664,.457),tuple(D@Vector((1.67,-.059,.498)))]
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
studio_light('01 • Fixed overhead',(0,0,9.8),(0,0,1.45),1455,4.94,(1,.939,.859))
studio_light('02 • Front bounce',(0,-6,4.3),(0,0,2.9),368,5.4,(1,.98,.952))
studio_light('03 • Ceiling rim',(-2.46,2.67,6.25),(0,0,2.9),716,3.85,(1,.877,.688))
studio_light('04 • High strip reflection',(5.9,2.8,5.72),(0,0,3.4),150,3.56,(1,.897,.716))
strip=studio.objects['04 • High strip reflection'].data
strip.shape='RECTANGLE'
strip.size_y=.78
cameras={}
for label,a,h,center in [('Hero',41,.056,.287),('Front',0,.015,.15),('Profile',93,.016,0),('Rear',184,.016,-.24)]:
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
 a,b,z=p.T
 x=np.abs(a)
 # Keep the sides almost vertical, fading into warm chin fur beneath the arcs.
 radius=((x/.463)**3.3+(np.abs(z-3.786)/.595)**3.3)**(1/3.3)
 snout=smoothstep((1.314-radius)/.629)*smoothstep((-b-1.22)/.312)
 snout*=.54+.46*smoothstep((z-lip_edge(x)+.155)/.188)
 ear=smoothstep((1.31-np.hypot((x-.649)/.132,(z-4.47)/.144))/.747)*smoothstep((.149-b)/.073)*smoothstep((b+.121)/.076)
 x=a*cos(twist)+b*sin(twist)
 y=b*cos(twist)-a*sin(twist)
 far=(x<0)
 x=np.abs(x)
 # Let the darker fur climb up the underside, following the bent paw.
 wrist=z-2.31-.051*far
 foot=z-1.17-.127*far
 fore=smoothstep((.414-wrist-.079*(x-.48)-.237*(y+1.21))/.369)
 fore*=smoothstep((-y-.908)/.153)*smoothstep((.342-np.abs(x-.479-.659*wrist))/.114)
 fore*=smoothstep((wrist+.19)/.127)
 feet=smoothstep((.437-foot+.085*(x-.575)-.367*(y+1.263))/.361)
 feet*=smoothstep((-y-.905)/.191)*smoothstep((.391-np.abs(x-.578-.3*foot))/.163)
 return np.maximum.reduce([snout,fore,feet,ear])
me=body.data
P=np.empty((len(me.vertices),3),'f')
me.vertices.foreach_get('co',P.ravel())
honey=np.array([.832,.359,.077])
brown=np.array([.129,.059,.034])
def pigments(p):
 # An inset, warm shadow runs down the split lip and fades out at each corner.
 x,y,z=p.T
 dye=markings(p)
 base=honey+(brown-honey)*dye[:,None]
 lip=smoothstep((-y-1.326)/.261)*smoothstep((z-3.109)/.226)*smoothstep((4.5-z)/.24)
 gap=np.exp(-(x/.039)**2)*smoothstep((4.037-z)/.145)*smoothstep((z-3.339)/.116)
 dimple=np.exp(-((z-lip_edge(np.abs(x))+.011)/.059)**2-(x/.142)**2)
 holes=np.exp(-((np.abs(x)-nose_x)/.118)**2-((z-nose_z-.242*(np.abs(x)-nose_x))/.077)**2)
 shadow=np.clip(.237*dye+.371*gap+.354*dimple+.514*holes,0,.788)
 return base*(1-lip*shadow)[:,None]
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
 # Guide the outer coat away from the snout, down the cheek and along the back.
 x,y,z=p.T
 outer=rng.random(count)<.12
 cheek=smoothstep((z-2.93)/.31)*smoothstep((y+1.626)/.47)
 direction=np.stack([np.sign(x)*.27*cheek,cheek,-1+.257*cheek],axis=1)
 guide=direction-np.sum(direction*n,axis=1)[:,None]*n
 t=norm(np.cross(n,rng.standard_normal(n.shape))+(.724+outer*.32+1.54*cheek)[:,None]*guide)
 # The pile follows the arm down to the wrist.
 dx=x*cos(twist)+y*sin(twist)
 dy=y*cos(twist)-x*sin(twist)
 side_sign=np.sign(dx)
 arm_region=smoothstep((-dy-.67)/.33)*smoothstep((z-2.095)/.18)*smoothstep((2.91-z)/.357)
 arm_region*=smoothstep((.37-np.abs(np.abs(dx)-.52-.66*(z-2.34)))/.21)
 flow=np.stack([-.64*side_sign,-.4*np.ones_like(x),-.81*np.ones_like(x)],1)
 tangent=flow-(flow*n).sum(axis=1)[:,None]*n
 t=norm(t+1.25*arm_region[:,None]*tangent)
 side=np.cross(n,t)
 face=smoothstep((-y-1.369)/.322)*smoothstep((z-3.24)/.265)
 # Part only the hairs that meet the actual embroidery, with no shaved patch.
 lid_u=np.clip((y+.883)/.36,0,1)
 lid_z=4.196-.069*lid_u-.006*np.sin(np.pi*lid_u)
 distance=np.hypot(z-lid_z,y-(-.883+.36*lid_u))
 near_lid=smoothstep((.11-distance)/.083)
 lid_flow=np.stack([np.sign(x)*.49,np.ones_like(x),-.18*np.ones_like(x)],1)
 lid_flow=lid_flow-np.sum(lid_flow*n,axis=1)[:,None]*n
 t=norm(t+near_lid[:,None]*1.04*lid_flow)
 side=np.cross(n,t)
 nostril=np.hypot((np.abs(x)-nose_x)/.111,(z-nose_z)/.083)
 clear=smoothstep((1.133-nostril)/.626)*face
 channel=smoothstep((.077-np.abs(x))/.05)*face*smoothstep((3.977-z)/.09)
 trim=(1-.429*face)*(1-.86*clear)*(1-.49*channel)
 trim*=1-.29*arm_region
 trim*=1-.52*smoothstep((z-4.31)/.25)
 trim*=1-.161*markings(p)
 # Reserve a short pile above the nostrils. Long fibres combed downward
 # should not cross the rim and cast stray white lines inside the cavity.
 brow=smoothstep((z-nose_z+.018)/.068)*smoothstep((nose_z+.222-z)/.129)
 brow*=smoothstep((.189-np.abs(np.abs(x)-nose_x))/.088)*smoothstep((-y-1.401)/.192)
 trim*=1-.475*brow
 trim=trim[:,None]
 # A dense, short fleece with a sparser layer of longer, curled catch hairs.
 size=trim*rng.uniform(.77,1.24,(count,1))
 guard=outer[:,None]
 length=(1+.181*cheek[:,None])*size*np.where(guard,rng.uniform(.128,.212,(count,1)),rng.uniform(.05,.096,(count,1)))
 high=size*np.where(guard,rng.uniform(.019,.039,(count,1)),rng.uniform(.007,.023,(count,1)))
 curl=size*rng.uniform(-1,1,(count,1))*np.where(guard,.024,.012)
 bend=size*rng.uniform(-.032,.032,(count,1))
 points=[]
 for u in np.linspace(0,1,6):
  tangent=length*u
  loft=high*(sin(u*pi*.88)+.16*u)-.004
  wave=curl*sin(2*pi*u)+bend*u*u
  points.append(p+t*tangent+n*loft+side*wave)
 data=B.data.hair_curves.new('Carded wool')
 data.add_curves([6]*count)
 data.attributes['position'].data.foreach_set('vector',np.stack(points,axis=1).astype('f').ravel())
 radius=(1-clear[:,None]*.715)*rng.uniform(.00076,.0014,(count,1))*(1+.115*guard)*[.97,1,.95,.72,.52,.114]
 data.attributes.new('radius','FLOAT','POINT').data.foreach_set('value',radius.astype('f').ravel())
 coat_color=pigments(p)
 color=coat_color*rng.lognormal(.005,.217,(count,1))*np.where(guard,1.371,1.)
 color+=guard*np.array([.085,.061,.032])
 glint=np.where(outer,.076,.004)*(1-clear)*(.932-.715*markings(p))
 data.attributes.new('Glint','FLOAT','CURVE').data.foreach_set('value',glint.astype('f'))
 data.attributes.new('Fibre','FLOAT_COLOR','CURVE').data.foreach_set('color',np.c_[color,np.ones(count)].astype('f').ravel())
 ob=B.data.objects.new('Natural wool • '+str(count),data)
 groom.objects.link(ob)
 m=mat('Wool • mixed fibres',(.66,.288,.083),.73,0,.087)
 a=m.node_tree.nodes.new('ShaderNodeAttribute')
 a.attribute_name='Fibre'
 a.location=(-450,100)
 m.node_tree.links.new(a.outputs['Color'],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
 # Faint directional reflections pick up the overhead softbox on outer fibres.
 tree=m.node_tree
 bs=tree.nodes['Principled BSDF']
 bs.inputs['Sheen Roughness'].default_value=.39
 bs.inputs['Sheen Tint'].default_value=(1,.75,.323,1)
 hair=tree.nodes.new('ShaderNodeBsdfHair')
 hair.component='Reflection'
 hair.inputs['Color'].default_value=(1,.784,.487,1)
 hair.inputs['RoughnessU'].default_value=.29
 hair.inputs['RoughnessV'].default_value=.43
 hair.location=(0,-428)
 factor=tree.nodes.new('ShaderNodeAttribute')
 factor.attribute_name='Glint'
 factor.location=(-322,-407)
 result=tree.nodes.new('ShaderNodeMixShader')
 result.location=(343,237)
 tree.links.new(factor.outputs['Fac'],result.inputs[0])
 tree.links.new(bs.outputs[0],result.inputs[1])
 tree.links.new(hair.outputs[0],result.inputs[2])
 tree.nodes['Material Output'].location=(578,229)
 tree.links.new(result.outputs[0],tree.nodes['Material Output'].inputs['Surface'])
 data.materials.append(m)
 return ob
fleece=wool(200000 if fast else 284000)
# Short-range occlusion brings out the contact under chin and wrists in wool.
def contact(m):
 tree=m.node_tree
 base=tree.nodes['Principled BSDF'].inputs['Base Color']
 color=base.links[0].from_socket
 color.node.location=(-703,300)
 ao=tree.nodes.new('ShaderNodeAmbientOcclusion')
 ao.inputs['Distance'].default_value=.34
 ao.samples=2
 ao.location=(-725,-33)
 blend=tree.nodes.new('ShaderNodeMixRGB')
 blend.blend_type='MULTIPLY'
 blend.inputs[0].default_value=.428
 blend.location=(-306,178)
 tree.links.new(color,blend.inputs[1])
 tree.links.new(ao.outputs['AO'],blend.inputs[2])
 tree.links.new(blend.outputs['Color'],base)
contact(caramel)
contact(fleece.data.materials[0])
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
  if 'secondary' not in args:render('Hero','03-',1300,22)
  render('Front','03-',1080,16)
  for label in ['Profile','Rear']:render(label,'03-',810,12)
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
