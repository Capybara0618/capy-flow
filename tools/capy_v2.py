from pathlib import Path
exec(Path(__file__).with_name("marks.py").read_text(encoding="utf-8").split("for k in ['A','B']:")[0])
out=out/'v2'
out.mkdir(exist_ok=True)

def oval(x,y,a,b,c,rotate=0):
    shapes.append(f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{c}" transform="rotate({rotate} {x} {y})"/>')
def shape(d,c,stroke,w):
    shapes.append(f'<path d="{d}" fill="{c}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>')

def sleepy(x,cy,w,dark=False):
    start(x,cy-.4*w,w/200)
    brown='#472C23'
    face='#E7AA6B'
    black='#29211E'
    detail=w>=64
    mini=w<=24
    rim='#F6CF92' if dark else '#211916'
    band='M72 55 C86 -3 170 -13 178 75'
    if dark:line(band,rim,21 if detail else (31 if mini else 27))
    line(band,black,16 if detail else 19)
    if detail:line('M84 30 C106 1 154 2 169 39','#594A42',4)
    elif dark:line('M80 36 C103 -3 162 2 173 49','#896B50',8)
    oval(80,45,14,14,brown)
    oval(80,46,10,11,face)
    outline='M16 74 C27 53 45 56 65 46 C86 36 102 34 120 37 C127 19 150 26 148 48 C163 59 168 77 168 96 C168 132 139 153 94 154 C61 155 26 148 12 128 Q-3 104 16 74 Z'
    shape(outline,face,brown,5 if detail else (10 if mini else 7))
    if detail:
        path('M11 117 Q22 134 55 137 C97 141 137 131 147 98 L162 115 C151 143 118 154 78 151 Q21 148 11 117Z','#CF8955')
        path('M36 61 C70 53 92 29 122 42 Q127 29 136 30 Q121 39 125 48 Q99 41 77 50 Q83 50 88 53 Q63 52 36 61Z','#FFD49A')
        line('M72 60 Q75 57 79 57 M84 60 L87 58','#FFD49A',3.5)
    if not mini:
        path('M126 48 Q128 33 138 36 Q145 39 140 53 Q134 48 126 48Z','#915333')
    oval(40,102,33,40,'#9D5F3B',9)
    if detail:
        path('M9 105 Q17 135 42 136 Q58 135 69 118 Q59 145 33 141 Q10 136 9 105Z','#83482F')
        line('M15 85 Q23 68 40 67','#B5774B',4)
        line('M34 102 Q33 112 34 118 M24 121 Q30 123 34 118 Q37 122 45 121',brown,3.6)
    elif not mini:
        line('M34 103 V115 M24 119 Q29 121 34 115 Q39 121 44 119',brown,5)
    oval(23,90,4 if detail else 6,6 if detail else 8,brown,-18)
    oval(48,90,5 if detail else 6,7 if detail else 8,brown,27)
    line('M91 79 Q100 83 111 79',black,6.5 if detail else (13 if mini else 9))
    if not mini:oval(104,96,11,5.5,'#E58962',-5)
    if detail:
        line('M100 94 L98 98 M107 94 L105 98','#F8B483',1.8)
    oval(162,98,35 if dark else 34,41 if dark else 40,rim,-7)
    oval(162,98,32,38,black,-7)
    if detail:
        oval(168,97,24,33,'#493D36',-7)
        oval(170,98,23,31,black,-7)
        line('M149 71 Q134 91 145 116','#514138',3.5)
        shape('M165 59 L164 49 Q171 46 180 48 L182 60Z','#877669',black,2.6)
    oval(174 if detail else 168,98,15 if detail else (22 if mini else 18),20 if detail else 23,yellow,-7)
    if detail:line('M164 95 Q166 84 174 83','#FFE9A4',3.3)
    end()

def lockup(x,cy,size,fg,scale=1.72):
    sleepy(x,cy,size*scale,fg==ivory)
    label('黄金椰猪',x+size*(scale+.24),cy+.37*size,size,'R',700,fg,spacing=-.023*size)

for theme,fg,bg in [('day',ink,day),('night',ivory,night)]:
    for s in [16,32,48,200]:
        reset(s,s)
        sleepy(0,s/2,s,fg==ivory)
        emit(f'capy-{s}-{theme}','黄金椰猪 · 闭眼听歌')
    reset(386,96)
    lockup(4,48,64,fg)
    emit('header-'+theme,'黄金椰猪')

reset(1100,640)
box(0,0,W,H,day)
lockup(213,161,104,ink,2.34)
box(0,314,W,326,night)
for i,k in enumerate(['A','B']):
    y=314+i*163
    label('A    水豚和名字' if i==0 else 'B    名字和黄点',54,y+48,16,'m',500,quiet)
    if i:box(54,y,992,1,'#47433F')
    cy=y+103
    if not i:lockup(52,cy,30,ivory)
    else:logo(k,54,cy,30,ivory,night)
    for xx,title in zip([474,557,661,746,850],['写作','实验室','碎片','听歌房','我']):
        label(title,xx,cy+7,19,'m',500,ivory)
    controls(964,cy,ivory)
emit('09-header','左上角的黄金椰猪 · 两种排法')

reset(1000,480)
for i,(fg,bg,sub) in enumerate([(ink,day,muted),(ivory,night,quiet)]):
    y=i*240
    box(0,y,1000,240,bg)
    for j,k in enumerate(['A','B']):
        x=52+500*j
        label(k,x,y+51,16,'A',700,sub)
        if j:logo(k,x,y+108,25,fg,bg)
        else:lockup(x,y+108,25,fg)
        controls(x+332,y+108,fg)
        for dx,w in [(0,16),(117,32),(262,48)]:
            if j:mark(k,x+dx,y+184,w,fg,bg)
            else:sleepy(x+dx,y+184,w,i==1)
            label(str(w)+' px',x+dx+w+12,y+189,14,'a',400,sub)
emit('10-small','手机导航和标签页小图标')
