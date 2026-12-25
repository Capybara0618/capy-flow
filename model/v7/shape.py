"""Procedural control sections in X,D,H. Run with Python + NumPy before build.py."""
from pathlib import Path
import numpy as np
import sys
step=float(sys.argv[1]) if len(sys.argv)>1 else .33
cache=Path(__file__).resolve().parents[2]/'.cache/v7'
cache.mkdir(parents=True,exist_ok=True)
# H, half span, widest D, front, rear, strength of upper muzzle taper
head=[
 (15.9,.3,-6,-5.5,-6.5,0),(16.6,10,-6,7,-16,.12),(18,16,-6,14.4,-21,.25),
 (21,20,-7,24.4,-25,.51),(24,22.4,-7,30.3,-27.5,.68),(27,24,-6,33.8,-29,.666),
 (30,25.2,-4,35.8,-30,.50),(33,26,-2,37,-31,.273),(37,26.8,0,37.8,-31.5,.115),
 (41,27,1,38,-31.5,.042),(45,26.9,2,37.3,-31,.06),(48,26.3,3,36.2,-30,.04),
 (51,24.8,6,33.9,-26,.025),(54,21.5,10,29.7,-17,0),(57,12.7,14,22.5,-3,0),
 (58.1,1,15,15.8,14,0)]
back=[
 (29,2,-15,-13,-17),(38,19,-12,3,-28),(45,23,-11,8,-30),
 (51,24.6,-9,13,-31.2),(54,26,-8,15,-31.7),(60,29.6,-7,17.2,-34.3),
 (66,32.7,-7,19.8,-37),(72,35.7,-7,22.4,-39),(80,37.6,-7,26.7,-40),
 (86,36.7,-7,28.1,-39.3),(90,35.3,-7,28.1,-37.9),(96,30.2,-7,26,-33.7),
 (99,26,-7,21,-30.1),(102,18,-10,10,-24.2),(103.45,.5,-12,-11,-13)]
# H, X, D, horizontal radii and skew of each cross section
arm=[
 (53,20,-4,1,1,0),(56,21,-2,5,7,-.18),(59,21.1,1,6.3,10,-.28),
 (63,20.4,5,8.2,11.5,-.45),(67,19.3,10.4,8.7,11.6,-.49),
 (71,17.1,16.3,7.7,10.5,-.43),(74,14.4,20.7,6.9,8,-.28),(77,12.8,23.5,5.7,5.8,-.1),
 (79,12.1,24.5,3.4,3.4,0),(80,12,24.5,.2,.25,0)]
left=[
 (69,28,0,1,1,0),(72,28.2,3,6,11,-.12),(76,26.9,5,10.4,15.9,-.21),
 (81,25.4,7,12.8,17,-.31),(85,24.3,8.5,13.4,17.7,-.36),(89,22.6,10,12.6,17.8,-.37),
 (93,20.2,13,11.5,16,-.33),(96,18.1,16.1,10.5,13.6,-.28),(99,16.6,19.5,9.5,10.5,-.19),
 (102,15.5,22.1,8.8,8.15,-.12),(105,14.5,22.7,8,7.8,-.07),(108,13.9,23.6,6.5,6.35,0),
 (111,13.2,24.25,3.2,3.2,0),(111.8,13,24,.25,.25,0)]
right=[
 (69,29,0,1,2,0),(72,28.2,4,6,13,-.08),(76,26.6,8,9.1,19,-.18),
 (81,25.4,11,11.5,20.4,-.24),(86,24.4,14,12,19,-.25),(90,23,17.5,11.8,16.6,-.25),
 (94,21.5,22.5,10.6,14.4,-.21),(97,20.3,26,9.6,12,-.16),(100,19.5,28.5,8.4,9.7,-.1),
 (103,19.3,30,6.8,7.2,0),(105,19.1,30.3,4.5,5,0),(106.25,19,30,.25,.25,0)]
def spline(rows,h):
 a=np.array(rows)
 t=a[:,0]
 if h<t[0] or h>t[-1]:return None
 j=max(0,min(len(t)-2,np.searchsorted(t,h)-1))
 q=np.diff(a[:,1:],axis=0)/np.diff(t)[:,None]
 m=(q[1:]+q[:-1])*.5
 m[q[1:]*q[:-1]<=0]=0
 m=np.vstack((q[0],m,q[-1]))
 l=t[j+1]-t[j]
 u=(h-t[j])/l
 return (a[j,1:]*(1+2*u)+m[j]*l*u)*(1-u)**2+(a[j+1,1:]*(3-2*u)-m[j+1]*l*(1-u))*u*u
def union(a,b,k):
 return np.minimum(a,b)-(.25/k)*np.maximum(k-np.abs(a-b),0)**2
def core(rows,h):
 r=spline(rows,h)
 if r is None:return 100.
 w,c,f,b=r[:4]
 front=f-c
 if len(r)==5:
  front=front*(1-r[4]*(1-np.exp(-(x/(.405*w))**2)))
 depth=np.where(d>c,front,c-b)
 base=np.sqrt((x/w)**2+((d-c)/depth)**2)
 if rows is head:
  # Broad occiput behind the cheeks. Keeps contact under the headphone pads.
  q=2+1.3*np.exp(-((h-37)/11.2)**4)
  base=np.where(d<c,(abs(x/w)**q+abs((d-c)/depth)**q)**(1/q),base)
 if rows is back:
  q=2+.62*np.exp(-((h-49)/13)**2)
  base=np.where(d<c,(abs(x/w)**q+abs((d-c)/depth)**q)**(1/q),base)
 return (base-1)*min(w,(f-b)*.5)
def limb(rows,h,s,offset=0):
 r=spline(rows,h-offset)
 if r is None:return 100.
 a,b,w,l,k=r
 if rows is arm:
  b+=np.interp(h,[53,60,66,72,78,80],[0,0,.2,.2,0,0] if s==1 else [0,2.6,4.7,3,1.2,0])
  a+=np.interp(h,[53,60,67,74,80],[0,.4,1.3,.8,0])
 u=(s*x-a-k*(d-b))/w
 return (np.sqrt(u*u+((d-b)/l)**2)-1)*min(w,l)
def field(h):
 a=core(head,h)
 if 28<h<56:
  # Paired soft lobes with an inward roll at the lower end of the philtrum.
  a=a+np.exp(-((d-37)/7)**2)*(.76*np.exp(-(x/1.32)**2-((h-42)/7)**4)
      -.68*np.exp(-((abs(x)-5)/5)**2-((h-43)/5.3)**2)
      +.8*np.exp(-((abs(x)-11)/2.7)**2-((h-42)/8)**2)
      +1.05*np.exp(-((abs(x)-6.7)/2.2)**2-((h-32.7)/1.52)**2)
      +.52*np.exp(-((h-48.8+.9*((abs(x)-4)/3.6)**2)/.83)**2-(x/6.7)**6))
 body=core(back,h)
 # Waist and abdominal bulge between the resting limbs.
 if 57<h<84:
  # A little negative space around the relaxed wrists.
  body=body+2.5*np.exp(-((abs(x)-15)/6.5)**2-((h-72)/7.1)**2-((d-17)/9)**2)
 if 68<h<101:
  body=body-1.65*np.exp(-(x/12)**2-((h-87)/10)**2-((d-26)/11)**2)
 v=union(a,body,2.6+3.15/(1+np.exp((d+6)/3)))
 if 10<h<26:
  u=abs(x)-18+.24*(h-17)
  ear=(np.sqrt((u/5.55)**2+((h-18.3)/6.95)**2+((d+12)/5.6)**2)-1)*5.6
  cup=(np.sqrt(((u+.1)/3.05)**2+((h-18.25)/4.3)**2+((d+6.65)/3.35)**2)-1)*3.3
  v=union(v,-union(-ear,cup,.95),1.6)
 if h>50:
  for s,leg in ((1,left),(-1,right)):
   legfield=limb(leg,h,s)
   if h>94 and s==1:
    # hind paw clears the front edge of the deck
    legfield=-union(-legfield,d-14.05-.32*(h-102),2)
   v=union(v,legfield,np.interp(h,[70,83,96],[4.2,2.4,1.25]))
   v=union(v,limb(arm,h,s,0 if s==1 else -.75),np.interp(h,[55,66,76],[5.8,1.35,.72]))
 if h>92:
  # A rolled seat edge and two-key clearance. Allow overhang fore and aft.
  stop=100.-h+np.maximum(-d-14.55,0)**2*.195+np.maximum(d-13.8,0)**2*.98
  v=-union(-v,stop,1.55)
  cut=np.sqrt((x-32)**2+(np.maximum(abs(d)-4,0))**2)-4.4
  cut=-union(-cut,h-96.4,1.6)
  v=-union(-v,cut,3.6)
 return v
# Surface nets: average the edge crossings in each straddling cell, one quad per sign change.
x=np.arange(-45,45,step,dtype='f')[:,None]
d=np.arange(-45,44,step,dtype='f')[None,:]
heights=np.arange(9,116,step,dtype='f')
a=np.stack([np.broadcast_to(field(float(h)),(len(x),d.size)) for h in heights]).astype('f')
# Relax transitions smaller than a grid cell. Resolve ambiguous checkerboard faces.
a=np.clip(a,-2,2)
for axis in range(3):
 a=.5*a+.25*(np.roll(a,1,axis)+np.roll(a,-1,axis))
for _ in range(6):
 for axis in range(3):
  t=np.moveaxis(a,axis,0)
  b=t<0
  m=(b[:,1:,1:]==b[:,:-1,:-1])&(b[:,1:,:-1]==b[:,:-1,1:])&(b[:,1:,1:]!=b[:,1:,:-1])
  for i,j,k in zip(*np.where(m)):
   q=t[i,j:j+2,k:k+2]
   q.flat[np.argmin(abs(q))]*=-1
inside=a<0
n=np.zeros(np.array(a.shape)-1,'B')
from itertools import product
for i,j,k in product(range(2),repeat=3):
 n+=inside[i:i+n.shape[0],j:j+n.shape[1],k:k+n.shape[2]]
idx=np.array(np.where((n>0)&(n<8))).T
ids=np.full(n.shape,-1,'i')
ids[tuple(idx.T)]=np.arange(len(idx))
del n
pts=np.zeros_like(idx,dtype=float)
count=np.zeros(len(idx))
faces=[]
for axis in range(3):
 u,v,w=np.roll(np.eye(3,dtype='i'),-axis,axis=0)
 for off in [0,v,w,v+w]:
  b=a[tuple((idx+off).T)]
  c=a[tuple((idx+off+u).T)]
  mask=(b<0)!=(c<0)
  t=b[mask]/(b[mask]-c[mask])
  pts[mask]+=off+u*t[:,None]
  count+=mask
  if np.isscalar(off):
   start=idx[mask]
   f=np.stack([ids[tuple((start-z).T)] for z in [0,v,v+w,w]],axis=1)
   f[b[mask]>=0]=f[b[mask]>=0,::-1]
   faces.append(f)
pts=(idx+pts/count[:,None])*step+[heights[0],x[0,0],d[0,0]]
faces=np.concatenate(faces)
assert np.min(faces)>=0
# Remove isolated enclosed cells and smooth the uniform quad cage.
label=np.arange(len(pts))
while True:
 old=label.copy()
 least=label[faces].min(axis=1)
 np.minimum.at(label,faces,least[:,None])
 label=label[label]
 if np.array_equal(old,label):break
ids,cnt=np.unique(label,return_counts=True)
print('Connected patches',cnt,pts[ids])
keep=label==ids[np.argmax(cnt)]
faces=np.cumsum(keep)[faces[keep[faces[:,0]]]]-1
pts=pts[keep]
src=faces.ravel()
dst=np.roll(faces,1,axis=1).ravel()
degree=np.bincount(src)
for i in range(19):
 for j in range(3):
  pts[:,j]=.42*pts[:,j]+.58*np.bincount(src,pts[dst,j])/degree


# Flatten the load-bearing patch only.
contact=(abs(pts[:,2])<13.98)&(abs(pts[:,0]-100)<.036)
pts[contact,0]=100
np.savez(cache/'skin.npz',v=pts[:,[1,2,0]],f=faces)
print('Skin',len(pts),len(faces),'Euler',len(pts)-len(faces))
