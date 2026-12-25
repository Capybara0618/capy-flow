"""Generate calibrated proofs from Cycles outputs and source ink. Python, Pillow, NumPy, OpenCV."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,cv2,sys,json
out=Path(__file__).resolve().parent
root=out.parents[1]
cache=root/'.cache/v7'
quick='quick' in sys.argv
if quick:out=cache
def show(n):
 a=Image.open(cache/(n+'.png')).convert('RGBA')
 canvas=Image.new('RGB',a.size,'#f9f8f5')
 canvas.paste(a,mask=a.getchannel('A'))
 return canvas
metrics={}
for i,name in enumerate(['side','front','back','top']):
 src=cv2.imread(str(next((root/'character').glob(str(26+i)+'-*.png'))),0)
 h,w=src.shape
 a=Image.open(cache/(name+'.png')).convert('RGBA')
 canvas=show(name)
 S=a.width/(140 if i==3 else 158)
 W,H=round(w*S/24),round(h*S/24)
 x,y=(a.width-W)//2,(a.height-H)//2
 box=(x,y,x+W,y+H)
 canvas=canvas.crop(box)
 ink=255-cv2.resize(src,(W,H),interpolation=cv2.INTER_AREA)
 mask=np.array(a.crop(box))[:,:,3]>127
 # Outer silhouette distances in both directions, ignoring internal ink.
 def outline(mask):
  contours,_=cv2.findContours(mask.astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
  return cv2.drawContours(np.zeros(mask.shape,'uint8'),contours,-1,1,1)
 ref=outline(cv2.morphologyEx((ink>55).astype('uint8'),cv2.MORPH_CLOSE,np.ones((3,3),'uint8')))
 edge=outline(mask)
 dist=np.concatenate([cv2.distanceTransform(1-u,cv2.DIST_L2,5)[v>0] for u,v in ((ref,edge),(edge,ref))])/S
 if not quick:
  for u,v in ((ref,edge),(edge,ref)):
   a1=cv2.distanceTransform(1-u,cv2.DIST_L2,5)*v
   j,k=np.unravel_index(a1.argmax(),v.shape)
   print(name,round(a1[j,k]/S,2),round((k-W/2)/S,2),round((j-H/2)/S+(0 if i==3 else 69),2))
 metrics[name]=dict(zip(['median','p95','maximum'],np.percentile(dist,[50,95,100]).round(3).tolist()))
 canvas.save(out/(name+'.png'))
 blue=(cv2.dilate(edge,np.ones((2,2),'uint8'))*238)
 canvas.paste('#008499',mask=Image.fromarray(blue),box=(0,0,W,H))
 rose=np.minimum(ink*1.85,246).astype('uint8')
 canvas.paste('#d72956',mask=Image.fromarray(rose),box=(0,0,W,H))
 canvas.save(out/('overlay-'+name+'.png'))
print(metrics)
(out/'outline.json').write_text(json.dumps(metrics,indent=2))
if not quick:
 for n in ('hero','rear','keys','kit'):
  show(n).save(out/(n+'.png'))
if quick:sys.exit()
# Review plates. No per-view registration or stretching.
background='#f9f8f5'
dark='#282929'
teal='#007784'
muted='#70706c'
def text(x,y,s,size,color=dark,bold=False,anchor='lm'):
 font='msyhbd.ttc' if bold else 'msyh.ttc'
 draw.text((x,y),s,font=ImageFont.truetype(font,size),fill=color,anchor=anchor)
def board(w,h,num,title,sub):
 global sheet,draw
 sheet=Image.new('RGB',(w,h),background)
 draw=ImageDraw.Draw(sheet)
 text(50,49,'CAPY  FLOW     /     V7      '+num,19,teal,True)
 text(50,105,title,36,dark,True)
 text(w-48,109,sub,21,muted,False,'rm')
 draw.line((50,154,w-50,154),fill='#d5d4ce',width=2)
def put(a,cx,cy,w,h):
 if isinstance(a,str):a=Image.open(out/(a+'.png'))
 scale=min(w/a.width,h/a.height)
 a=a.resize((round(a.width*scale),round(a.height*scale)),Image.Resampling.LANCZOS)
 sheet.paste(a,(int(cx-a.width/2),int(cy-a.height/2)))
def export(n):
 sheet.save(out/(n+'.webp'),quality=92,method=6)
for overlay in [False,True]:
 board(2000,887,'03' if overlay else '02','同尺度叠图' if overlay else '听歌坐姿  /  四向正交','玫红为原稿线，青色为素模外轮廓' if overlay else '头梁至坐面 100     /     机壳 78 × 28 × 38')
 cols=[(290,'27   正面','front',140),(740,'26   侧面','side',108),(1170,'28   背面','back',140),(1700,'29   俯视','top',140)]
 for x,label,n,w in cols:
  put(('overlay-' if overlay else '')+n,x,477,w*3.65,578)
 for x,label,n,w in cols:
  text(x,800,label,23,dark,True,'mm')
  if overlay:text(x,841,'P95   %.2f'%metrics[n]['p95'],19,teal,False,'mm')
 export('overlays' if overlay else 'orthos')
board(1510,1545,'01','听歌坐姿  /  斜角对照','左列为已确认参考，右列为第七版素模')
for i,(no,n,angle) in enumerate([('21','hero','斜前 36°'),('22','rear','斜后 142°')]):
 y=491+i*683
 ref=Image.open(next((root/'character/previews').glob(no+'-*.webp')))
 put(ref,385,y,650,620)
 put(n,1125,y,655,655)
 text(67,y+327,no+'     '+('主展示角度' if not i else '斜后结构'),22,muted,True)
 text(818,y+327,'V7     '+angle,22,teal,True)
export('angles')
board(1610,1000,'04','装备与承托  /  去除角色','耳罩、单线和机身保留装配位置')
put('kit',408,551,798,798)
keys=Image.open(out/'keys.png')
put(keys.crop((0,327,1000,673)),1180,367,783,271)
text(800,205,'机顶正投影',23,dark,True)
text(800,537,'两键中心位于 X +32，D ±4，键座边缘间隔 1.28',21,muted)
text(800,616,'坐面接触区与按键',23,dark,True)
v=np.load(cache/'skin.npz')['v']
contact=v[(abs(v[:,2]-100)<.035)&(abs(v[:,1])<10.15)]
x0,y0=1170,780
def pt(x,d):return (round(x0+9*x),round(y0+9*d))
draw.rounded_rectangle((pt(-39,-14),pt(39,14)),radius=34,fill='#eeede8',outline='#adafae',width=2)
for d in np.arange(-10,10.1,.22):
 row=contact[abs(contact[:,1]-d)<.34,0]
 if len(row):draw.line((pt(row.min(),d),pt(row.max(),d)),fill='#aad8d2',width=3)
for d in [-4,4]:
 draw.ellipse((pt(28.64,d-3.36),pt(35.36,d+3.36)),fill='#4a5157')
text(1170,780,'臀部承托范围',22,'#156362',True,'mm')
text(800,948,'仅标出平坦顶面上的接触范围，图下方朝向双卷轴。',20,muted)
export('equipment')
