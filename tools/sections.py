from pathlib import Path
from base64 import b64encode
exec(Path(__file__).with_name('marks.py').read_text(encoding='utf-8').split("for k in ['A','B']:")[0])
out=out.parent
titles=['写作','实验室','碎片','听歌房','我']
frames=[(0,466),(466,881),(881,1290),(1290,1720),(1720,2172)]
def ref(name, source, width, height):
    data=b64encode((out/source).read_bytes()).decode('ascii')
    mime='image/svg+xml' if source.endswith('svg') else 'image/png'
    defs[name]=f'<image id="{name}" width="{width}" height="{height}" xlink:href="data:{mime};base64,{data}"/>'
def character(idx,cx,base,h):
    x,x2=frames[idx]
    defs['paper']='<filter id="paper" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feComponentTransfer><feFuncA type="table" tableValues="0 0 0 0 0.01 0.05 0.16 0.43 0.77 0.98 1"/></feComponentTransfer></filter>'
    scale=h/572
    w=(x2-x)*scale
    shapes.append(f'<svg x="{cx-w/2}" y="{base-665*scale}" width="{w}" height="{724*scale}" viewBox="{x} 0 {x2-x} 724" overflow="hidden"><use xlink:href="#strip" filter="url(#paper)"/></svg>')
def center(t,x,y,sz,font,weight,fg):
    label(t,x-len(t)*sz/2,y,sz,font,weight,fg)
reset(1500,506)
ref('strip','16-lineup.png',2172,724)
box(0,0,W,H,day)
for i,t in enumerate(titles):
    x=172+289*i
    character(i,x,360,280)
    center(t,x,439,34,'R',700,ink)
emit('17-sections','Capy Flow · 五个栏目造型')
reset(780,720)
ref('strip','16-lineup.png',2172,724)
for j,(theme,bg,fg,hc) in enumerate([('day',day,ink,hair),('night',night,ivory,'#46423E')]):
    dx=j*390
    box(dx,0,390,720,bg)
    ref(theme,'marks/front/header-'+theme+'.svg',390,110)
    shapes.append(f'<use xlink:href="#{theme}" transform="translate({dx+21} 24) scale(.356)"/>')
    line(f'M{dx+343} 36 l16 16 M{dx+359} 36 l-16 16',fg,2.1)
    box(dx+24,87,342,1,hc)
    for i,t in enumerate(titles):
        cy=147+122*i
        if i:box(dx+24,cy-61,342,1,hc)
        label(t,dx+25,cy+11,30,'R',700,fg)
        character(i,dx+317,cy+44,87)
emit('18-mobile-roles','Capy Flow · 390 px 日夜栏目造型试排')
