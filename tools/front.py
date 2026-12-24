from pathlib import Path
exec(Path(__file__).with_name("capy_v2.py").read_text(encoding="utf-8").split("for theme,fg,bg in")[0])
out=out.parent/'front'
out.mkdir(exist_ok=True)

def front(x,cy,w,dark=False,near=True):
    start(x,cy-.45*w,w/200)
    large=w>64
    tiny=w<28
    brown='#45291F'
    fur='#E9AD6E'
    glint='#FFD496'
    black='#261E1C'
    rim='#F7CF95' if dark else black
    sw=4.6 if large else 7
    band='M24 100 C24 -18 176 -18 176 100'
    if dark:line(band,rim,21 if large else 29)
    line(band,black,15 if large else 20)
    if large or dark:line('M40 48 C61 0 139 0 160 48','#65554C' if large else '#AC815D',3.6 if large else 7)
    for mirror in [False,True]:
        shapes.append('<g transform="translate(200 0) scale(-1 1)">' if mirror else '<g>')
        oval(50,50,20,21,brown,-26)
        oval(50,50,15,16,fur,-26)
        if not tiny:oval(50,51,9,11,'#995B37',-26)
        end()
    shape('M100 36 C137 36 157 56 165 80 C170 96 181 114 174 135 Q167 163 126 170 Q100 175 74 170 Q33 163 26 135 C19 114 30 96 35 80 C43 56 63 36 100 36Z',fur,brown,sw)
    if large:
        path('M33 133 Q54 154 100 154 Q146 154 167 133 Q155 170 100 170 Q45 170 33 133Z','#CE8952')
        path('M58 55 Q97 22 142 55 Q118 45 98 47 L103 50 Q82 47 58 55Z',glint)
        line('M89 55 L94 53 M99 56 L102 55',glint,3.4)
    for mirror in [False,True]:
        shapes.append('<g transform="translate(200 0) scale(-1 1)">' if mirror else '<g>')
        oval(21,104,20,34,rim)
        oval(21,104,18,31,black)
        if large:
            oval(17,104,14,27,'#574940')
            oval(16,104,12,25,black)
            line('M28 83 Q35 104 28 125','#574940',3)
        oval(12 if large else 14,104,8 if large else 11,18 if large else 20,yellow)
        if large:line('M9 99 Q10 92 13 92','#FFE9AF',2.4)
        if not tiny:oval(51,96,8.2,5,'#E8885D')
        if large:line('M49 94 L47 98 M55 94 L53 98','#FFBB87',1.8)
        line('M51 78 Q59 82 68 78',black,6 if large else (11 if tiny else 8))
        end()
    # A broad, softly tapered muzzle with a short lower lip.
    shapes.append('<g>' if near else '<g transform="translate(18 27) scale(.82)">')
    path('M100 75 C135 75 151 105 151 132 C151 161 127 171 100 171 C73 171 49 161 49 132 C49 105 65 75 100 75Z','#A36441')
    if large:
        path('M51 133 C54 155 80 161 100 161 C120 161 146 155 149 133 Q147 169 100 170 Q53 169 51 133Z','#895034')
        path('M63 100 C74 69 126 69 137 100 Q122 83 100 84 Q78 83 63 100Z','#C18251')
        line('M100 125 V145 M85 150 Q94 152 100 145 Q106 152 115 150',brown,4.8)
    elif not tiny:
        line('M100 130 V143 M87 149 Q94 151 100 143 Q106 151 113 149',brown,6)
    for i in [-1,1]:
        nx=100+i*(22 if near else 21)
        rx,ry=(12.6,17.8) if near else (10,15)
        if large:oval(nx,111,rx+1,ry+2,'#B87B50',i*26)
        oval(nx,109,rx if large else 15,ry if large else 19,'#341F1A',i*26)
        if large:oval(nx,106,rx-1,ry-3,'#241916',i*26)
    end()
    end()

def brand(x,cy,sz,fg,near=True):
    front(x,cy,1.76*sz,fg==ivory,near)
    label('黄金椰猪',x+sz*2,cy+sz*.37,sz,'R',700,fg,spacing=-.023*sz)

for theme,fg in [('day',ink),('night',ivory)]:
    for s in [16,32,48,200]:
        reset(s,s)
        front(0,s/2,s,fg==ivory)
        emit(f'face-{s}-{theme}','黄金椰猪 · 正面大鼻孔')
    reset(390,110)
    brand(4,55,64,fg)
    emit('header-'+theme,'黄金椰猪')

reset(1080,646)
box(0,0,W,H,day)
front(121,191,348)
label('黄金椰猪',523,228,109,'R',700,ink,spacing=-2.5)
box(44,380,992,1,hair)
for j,fg in enumerate([ink,ivory]):
    y=447+133*j
    if j:box(0,514,W,132,night)
    brand(46,y,30,fg)
    for xx,title in zip([450,533,637,722,826],['写作','实验室','碎片','听歌房','我']):
        label(title,xx,y+7,19,'m',500,fg)
    controls(954,y,fg)
emit('11-front','黄金椰猪 · 正面大鼻孔与日夜导航')
reset(960,360)
for i,(fg,bg,sub) in enumerate([(ink,day,muted),(ivory,night,quiet)]):
    y=i*180
    box(0,y,960,180,bg)
    brand(44,y+90,24,fg)
    controls(363,y+90,fg)
    for dx,w in [(510,16),(636,32),(788,48)]:
        front(dx,y+90,w,i==1)
        label(str(w)+' px',dx+w+12,y+95,14,'a',400,sub)
emit('12-small','手机导航与浏览器小图标')
