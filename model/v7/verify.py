"""Check actual evaluated geometry after reopening the saved .blend."""
import bpy,bmesh,numpy as np,json
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
sc=bpy.context.scene
dg=bpy.context.evaluated_depsgraph_get()
def geo(o):
 e=o.evaluated_get(dg)
 m=e.to_mesh()
 pts=[e.matrix_world@v.co for v in m.vertices]
 tree=BVHTree.FromPolygons(pts,[p.vertices[:] for p in m.polygons])
 e.to_mesh_clear()
 return pts,tree
def one(n):return next(o for o in sc.objects if o.name.startswith(n))
body=one('听歌坐姿')
bm=bmesh.new()
bm.from_mesh(body.data)
report={'blender':bpy.app.version_string,'vertices':len(bm.verts),'faces':len(bm.faces),'euler':len(bm.verts)+len(bm.faces)-len(bm.edges),'nonmanifold':sum(not v.is_manifold for v in bm.verts),'bad_edges':sum(not e.is_contiguous for e in bm.edges),'non_quad':sum(len(f.verts)!=4 for f in bm.faces),'signed_volume':round(bm.calc_volume(signed=True),2)}
bm.free()
v,tree=geo(body)
def bbox(pts):
 a=np.array(pts)*[1,-1,-1]+[0,0,100]
 return np.round([a.min(axis=0),a.max(axis=0)],4).tolist()
report['body_XDH']=bbox(v)
report['case_XDH']=bbox(geo(one('机壳'))[0])
report['band_XDH']=bbox(geo(one('弧形头梁'))[0])
report['contacts']={}
for o in sc.objects:
 if not o.name.startswith(('耳罩线','出线','左声道','弧形','机壳','按键','键帽','左 · 耳垫','右 · 耳垫','左 · 伸缩','右 · 伸缩','左 · 壳')):continue
 pts,t=geo(o)
 hit=t.overlap(tree)
 nearest=[]
 for p in pts:
  q,n,idx,dist=tree.find_nearest(p)
  nearest.append((dist if n.dot(p-q)>=0 else -dist,tuple(p)))
 dist,p=min(nearest)
 report['contacts'][o.name]=[len(hit),round(dist,4),np.round([p[0],-p[1],100-p[2]],2).tolist()]
report['seat']={}
for d in [-10,-5,0,5,10]:
 xx=[]
 for x in range(-35,36):
  p=tree.ray_cast(Vector((x,-d,-.5)),Vector((0,0,1)),1)[0]
  if p is not None and abs(p.z)<.035:xx.append(x)
 report['seat'][d]=[min(xx),max(xx),len(xx)] if xx else []
report['cameras']={o.name:[round(o.data.ortho_scale,2),o.data.type] for o in sc.objects if o.type=='CAMERA'}
# Distinguish coplanar support from actual penetration of the rounded housing.
points=np.asarray(v)
case=geo(one('机壳'))[1]
region=points[(np.abs(points[:,1])<=14)&(points[:,2]<=.06)]
distances=[]
for xyz in region:
 p,n,idx,dist=case.find_nearest(Vector(xyz))
 distances.append(dist if n.dot(Vector(xyz)-p)>=0 else -dist)
report['min_body_to_case_sample']=round(min(distances),5)
report['contacts'].pop(one('机壳').name)
report['sockets']={}
for a,b in [('左声道','出线套'),('左声道','线套'),('耳罩线座','左 · 壳'),('左 · 罩座','左 · 伸缩片'),('弧形头梁','左 · 伸缩片'),('左 · 罩座','左 · 隔环'),('插头','左侧插孔')]:
 o,t=geo(one(a));q,k=geo(one(b))
 report['sockets'][a+'/'+b]=len(t.overlap(k))
report['checks']={
 'closed_quads':report['euler']==2 and not any(report[k] for k in ('nonmanifold','bad_edges','non_quad')) and report['signed_volume']>0,
 'scale':report['case_XDH']==[[-39,-14,100],[39,14,138]] and report['band_XDH'][0][2]==0,
 'space':all(num==0 and d>0 for name,(num,d,xyz) in report['contacts'].items() if '耳垫' not in name),
 'support':min(distances)>-.001 and all(row and row[2]>25 for row in report['seat'].values()),
 'joints':all(n>0 for n in report['sockets'].values()),
 'one_cable':len(one('左声道').data.splines)==1,
 'cameras':len(report['cameras'])==8}


print(json.dumps(report,ensure_ascii=False))
Path(bpy.data.filepath).with_name('verification.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')

assert all(report['checks'].values())
