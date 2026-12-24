from pathlib import Path
import json,sys
exec(Path(__file__).with_name('proof.py').read_text(encoding='utf-8').split('reset(1440,726)')[0])
paths['K']='C:/Windows/Fonts/simkai.ttf'
reset(1440,2780)
runs=[]
for s,x,y,z,w,c,a,l in json.load(sys.stdin):
    k={400:'r',500:'m',700:'R',600:'K'}[w]
    shapes.clear()
    width=label(s,0,0,z,k,w,c,l)-l
    offset=x-{'center':width/2,'left':0,'right':width}[a]
    assert offset>=0 and offset+width<=1440,s
    runs.append(f'<g transform="translate({offset} {y})">'+''.join(shapes)+'</g>')
print(json.dumps(dict(defs=''.join(defs.values()),runs=runs)))
