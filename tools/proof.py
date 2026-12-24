from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from xml.sax.saxutils import escape
from functools import lru_cache
import xml.etree.ElementTree as ET

src=Path(__file__).resolve().parent
out=src.parent/'phase-02'
paths={'n':'C:/Windows/Fonts/NotoSansSC-VF.ttf','r':src/'ResourceHanRoundedCN-Regular.ttf','R':src/'ResourceHanRoundedCN-Bold.ttf','m':src/'ResourceHanRoundedCN-Medium.ttf','h':src/'ResourceHanRoundedCN-Heavy.ttf','l':src/'LXGW975YuanSC-400W.ttf','L':src/'LXGW975YuanSC-700W.ttf','a':'C:/Windows/Fonts/arial.ttf','A':'C:/Windows/Fonts/arialbd.ttf'}
@lru_cache(None)
def face(key,w):
    f=TTFont(paths[key],lazy=True)
    return f.getBestCmap(),f.getGlyphSet(location={'wght':w} if key=='n' else None),f['head'].unitsPerEm
def reset(w,h):
    global shapes,defs,W,H
    shapes=[];defs={};W=w;H=h
def save(name):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><title>Capy Flow · 中文字体样张</title><defs>'+''.join(defs.values())+'</defs>'+''.join(shapes)+'</svg>'
    ET.fromstring(svg)
    (out/(name+'.svg')).write_text(svg,encoding='utf-8')
def label(s,x,y,size,font,w=400,color='currentColor',spacing=0,right=False):
    chars=[]
    for c in s:
        k=('A' if w>550 else 'a') if c.isascii() else font
        cmap,gs,u=face(k,w if k=='n' else 400)
        g=gs[cmap[ord(c)]]
        gid=f'{k}{w}_{ord(c)}'
        if gid not in defs:
            pen=SVGPathPen(gs,ntos=lambda v: ('%.2f'%v).rstrip('0').rstrip('.'))
            g.draw(pen)
            defs[gid]=f'<path id="{gid}" d="{pen.getCommands()}"/>'
        chars.append((gid,size/u,g.width*size/u+spacing))
    if right: x-=sum(c[2] for c in chars)
    shapes.append(f'<g aria-label="{escape(s)}" fill="{color}">')
    for gid,sc,advance in chars:
        shapes.append(f'<use xlink:href="#{gid}" transform="translate({x:.3f} {y}) scale({sc:.7f} {-sc:.7f})"/>')
        x+=advance
    shapes.append('</g>')
    return x
def box(x,y,w,h,c):
    shapes.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>')
day,ink,muted,hair,yellow,night,ivory,quiet='#FCFAF6','#181714','#68635D','#D5D0C8','#FFC32C','#1C1B19','#F4F1EA','#B5AEA4'
reset(1440,726)
box(0,0,W,H,day)
box(0,514,W,H-514,night)
end=label('Capy Flow',42,54,30,'n',700,ink,-1)
shapes.append(f'<circle cx="{end+7}" cy="51" r="4.2" fill="{yellow}"/>')
label('中文字体对照',W-44,52,16,'n',500,ink,right=True)
box(42,83,1356,2,ink)
for j,(key,title,b,r) in enumerate([('A','原稿 · Noto Sans SC','n','n'),('B','资源圆体 CN','R','r'),('C','霞鹜 975 圆体 SC','L','l')]):
    x=42+j*468
    if j: box(x-39,114,1,368,hair);box(x-39,550,1,140,'#4A4742')
    label(key,x,139,23,'n',700,ink)
    label(title,x+38,138,17,'n',500,muted)
    label('黄金椰猪',x-2,239,66,b,700,ink,-1)
    label('欢迎来到男豚领域',x,291,24,b,700,ink)
    box(x,323,418,1,hair)
    label('乐评豚',x,373,31,b,700,ink)
    label('11.28',x+418,371,15,'n',400,muted,right=True)
    label('一首歌还没放完，我决定再走一站。',x,426,21,r,400,ink)
    label('路灯刚亮，水果店把橘子摆到了门口。',x,463,21,r,400,ink)
    label('写作',x,590,42,b,700,ivory)
    label('技术学习',x+125,589,17,b,700,ivory)
    label('项目记录',x+227,589,17,b,700,ivory)
    label('生活随笔',x+330,589,17,b,700,ivory)
    label('让 AI 读代码，先给它哪些上下文？',x,645,22,b,700,ivory)
    label('快到地铁口时，耳机里响起了前奏。',x,686,18,r,400,quiet)
save('03-rounded-compare')
def full(name,b,r):
    reset(1320,854)
    root=ET.parse(out/'02-type.svg').getroot()
    def rec(el,defaultW=400,defaultSize=18):
        for e in el:
            a=e.attrib
            w=int(a.get('font-weight',defaultW)); size=float(a.get('font-size',defaultSize))
            tag=e.tag.split('}')[-1]
            if tag=='g':rec(e,w,size)
            if tag in ['rect','path','circle']:shapes.append(ET.tostring(e,encoding='unicode').replace('ns0:','').replace('xmlns:ns0','xmlns'))
            if tag!='text':continue
            cls=a.get('class','')
            if cls=='brand':
                shapes.append(ET.tostring(e,encoding='unicode').replace('ns0:','').replace('xmlns:ns0','xmlns'))
                continue
            if cls=='num':size=12 if 'style' in a else 14
            if cls=='small':size=14
            if cls=='item':size,w=20,700
            if cls=='body':size=18
            font=b if w>=600 else r
            label(e.text,float(a['x']),float(a['y']),size,font,min(w,700),a.get('color','currentColor'),float(a.get('letter-spacing',0)),a.get('text-anchor')=='end')
    shapes.append('<style>.brand{font-family:Arial,sans-serif;font-weight:900;font-size:25px;letter-spacing:-1px;fill:currentColor}</style>')
    for e in root:
        if e.tag.endswith('}g'):
            shapes.append(f'<g transform="{e.attrib["transform"]}" color="{e.attrib["color"]}">')
            rec(e)
            shapes.append('</g>')
    save(name)
full('04-resource-han','R','r')
full('05-lxgw975','L','l')
reset(780,696)
for j,(bg,fg,sub,line) in enumerate([(day,ink,muted,hair),(night,ivory,quiet,'#4A4742')]):
    x=20+j*390
    box(j*390,0,390,H,bg)
    end=label('黄金椰猪',x,47,23,'R',700,fg)
    shapes.append(f'<circle cx="{end+7}" cy="44" r="3.1" fill="{yellow}"/>')
    label('搜索',x+266,44,15,'m',500,fg)
    label('菜单',x+320,44,15,'m',500,fg)
    box(x,72,350,1,line)
    label('文章选读',x,127,32,'R',700,fg)
    label('全部写作',x+350,125,15,'m',500,fg,right=True)
    box(x+290,131,60,1,fg)
    for k,s in enumerate(['让 AI 读代码，先给它哪些上下文？','挑了六只水豚，最后选了最困的那只','一首歌还没放完，我决定再走一站']):
        label('0'+str(k+1),x,180+k*54,14,'a',400,sub)
        label(s,x+37,181+k*54,17,'m',500,fg)
        box(x,202+k*54,350,1,line)
    label('生活随笔',x,366,14,'r',400,sub)
    box(x+70,360,23,1,sub)
    label('2026.11.28',x+105,365,14,'a',400,sub)
    label('一首歌还没放完，',x-1,412,26,'R',700,fg)
    label('我决定再走一站',x-1,448,26,'R',700,fg)
    for k,s in enumerate(['快到地铁口时，耳机里响起了前奏。我把手机','塞回兜里，跟着前面的人过了马路。','路灯刚亮，水果店把橘子摆到了门口。等我走','到下一站，那首歌已经从头放了第二遍。']):
        label(s,x,499+30*k+20*(k//2),17,'r',400,fg)
    box(x,651,350,1,line)
save('06-reading')
