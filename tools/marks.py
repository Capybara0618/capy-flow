from pathlib import Path
import xml.etree.ElementTree as ET
exec(Path(__file__).with_name("proof.py").read_text(encoding="utf-8").split("reset(1440,726)")[0])
out=out/'marks'
out.mkdir(exist_ok=True)
def emit(name,title):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img"><title>{title}</title><defs>'+''.join(defs.values())+'</defs>'+''.join(shapes)+'</svg>'
    ET.fromstring(svg)
    (out/(name+'.svg')).write_text(svg,encoding='utf-8')
def path(d,c):
    shapes.append(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>')
def dot(x,y,r,c=yellow):
    shapes.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>')
def line(d,c,w):
    shapes.append(f'<path d="{d}" stroke="{c}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="{w}"/>')
def start(x,y,s=1):
    shapes.append(f'<g transform="translate({x:.4f} {y:.4f}) scale({s:.6f})">')
def end():
    shapes.append('</g>')
def capy(x,y,w,fg,bg,small=False):
    start(x,y,w/108)
    path('M5 37 Q8 30 18 28 L35 24 C44 22 49 10 60 8 C60 -1 73 -3 78 7 Q97 10 102 33 Q108 51 104 64 Q99 78 78 79 L43 79 Q25 78 12 68 Q-2 57 5 37Z',fg)
    if not small:
        line('M54 23 Q60 14 70 14 C81 14 87 21 87 36',bg,4.4)
        dot(83,49,21.1,bg)
        dot(83,49,16.9,fg)
        dot(83,49,11.4)
        line('M37.5 38.5 Q43.5 43 50 37',bg,4.5)
        line('M12.5 41 L14 38',bg,4)
    else:
        dot(82,48,18,yellow)
        line('M34 39 Q42 44 49 37',bg,8)
    end()
def monogram(x,y,w,fg):
    start(x,y,w/100)
    path('M96 25 L72 37 C67 27 61 23 50 23 C34 23 27 34 27 50 C27 67 35 77 50 77 Q65 77 72 63 L96 75 C87 92 70 100 50 100 C20 100 0 80 0 50 C0 20 20 0 50 0 Q82 0 96 25 Z',fg)
    dot(82,50,13.2)
    end()
def logo(k,x,cy,size,fg,bg):
    if k=='A':
        capy(x,cy-size*.604,size*1.54,fg,bg)
        x+=size*1.81
    edge=label('黄金椰猪',x,cy+size*.372,size,'R',700,fg,spacing=-.023*size)
    if k=='B':dot(edge+.17*size,cy+.31*size,.134*size)
def mark(k,x,cy,w,fg,bg):
    if k=='A':capy(x,cy-w*.38,w,fg,bg,small=w<=24)
    else:monogram(x,cy-w*.5,w,fg)
def en(x,y,w,fg):
    start(x,y,w/688)
    path('M95 36 L68 40 C65 27 60 22 50 22 C37 22 31 32 31 50 C31 69 37 78 50 78 C61 78 67 72 69 58 L96 63 C91 89 76 102 49 102 C18 102 0 82 0 50 C0 18 18 -2 50 -2 C76 -2 91 10 95 36Z',fg)
    path('M98 48 Q101 24 135 24 Q171 24 171 51 V87 Q171 95 174 100 H146 L144 93 Q136 102 118 102 Q96 102 96 81 Q96 64 118 60 L143 55 V52 Q143 43 134 43 Q125 43 124 51 Z M143 69 L132 72 Q123 74 123 80 Q123 86 130 86 Q143 86 143 72Z',fg)
    path('M177 26 H203 V35 Q211 24 226 24 C246 24 256 40 256 63 Q256 102 225 102 Q212 102 205 93 V126 H177Z M204 63 Q204 81 216.5 81 Q228 81 228 63 Q228 45 216.5 45 Q204 45 204 63Z',fg)
    path('M252 26 H282 L294 70 L305 26 H333 L305 103 Q298 127 277 127 H261 V107 H271 Q280 107 280 99 Z',fg)
    start(14,0)
    path('M350 0 H422 V24 H380 V42 H416 V64 H380 V100 H350 Z M427 0 H454 V100 H427 Z',fg)
    path('M458 63 C458 39 474 24 498 24 C523 24 538 39 538 63 C538 87 523 102 498 102 C474 102 458 87 458 63 Z M486 63 Q486 83 498 83 Q510 83 510 63 Q510 43 498 43 Q486 43 486 63Z',fg)
    path('M534 26 H561 L570 68 L580 26 H604 L614 68 L623 26 H650 L629 100 H602 L592 61 L582 100 H555Z',fg)
    dot(661,87,13)
    end()
    end()
def controls(x,y,fg):
    shapes.append(f'<circle cx="{x}" cy="{y-2}" r="7" fill="none" stroke="{fg}" stroke-width="2.3"/>')
    line(f'M{x+5} {y+3}l5 5 M{x+36} {y-4}h19 M{x+36} {y+4}h19',fg,2.3)

for k in ['A','B']:
    for mode,fg,bg in [('day',ink,day),('night',ivory,night)]:
        reset(380 if k=='A' else 284,96)
        logo(k,6,48,64,fg,bg)
        emit(k+'-'+mode,'黄金椰猪 · '+k)
        reset(32,32)
        mark(k,0,16,32,fg,bg)
        emit(k+'-icon-'+mode,'Capy Flow · '+k)
        reset(16,16)
        mark(k,0,8,16,fg,bg)
        emit(k+'-mini-'+mode,'Capy Flow · '+k)
for mode,fg in [('day',ink),('night',ivory)]:
    reset(708,147)
    en(10,10,688,fg)
    emit('wordmark-'+mode,'Capy Flow')

reset(1280,800)
box(0,0,W,H,day)
box(0,315,W,218,night)
box(640,52,1,223,hair)
box(640,355,1,138,'#4A4742')
box(640,573,1,178,hair)
for i,(k,t) in enumerate([('A','水豚侧影'),('B','文字与黄点')]):
    x=640*i
    label(k,x+54,72,24,'A',700,ink)
    label(t,x+93,71,18,'m',500,ink)
    label('CAPY FLOW',x+586,71,13,'a',400,muted,spacing=1.5,right=True)
    for cy,fg,bg in [(190,ink,day),(424,ivory,night)]:
        logo(k,x+320-(5.71 if k=='A' else 4.21)*37,cy,74,fg,bg)
    label('手机导航',x+54,587,15,'m',500,muted)
    logo(k,x+54,637,25,ink,day)
    controls(x+526,637,ink)
    box(x+54,677,532,1,hair)
    label('标签页图标',x+54,732,15,'m',500,muted)
    for dx,w in [(193,16),(315,32),(456,48)]:
        mark(k,x+dx,726,w,ink,day)
        label(str(w)+' px',x+dx+w+14,731,14,'a',400,muted)
save1=emit('07-logo-compare','Capy Flow · 站标与小尺寸对照')
reset(1280,680)
for j,(bg,fg,sub,hc) in enumerate([(day,ink,muted,hair),(night,ivory,quiet,'#4A4742')]):
    y=340*j
    box(0,y,W,340,bg)
    for i,k in enumerate(['A','B']):
        cy=y+54+i*91
        logo(k,58,cy,29,fg,bg)
        for xx,title in zip([668,754,861,947,1054],['写作','实验室','碎片','听歌房','我']):
            label(title,xx,cy+7,19,'m',500,fg)
        controls(1142,cy,fg)
        box(60,cy+45,1160,1,hc)
    en(60,y+222,494,fg)
    label('我是黄金椰猪，欢迎来到男豚领域',1220,y+282,29,'R',700,fg,right=True)
emit('08-navigation','两版导航与英文标字试排')
