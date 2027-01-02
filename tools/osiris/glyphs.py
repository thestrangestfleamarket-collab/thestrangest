# every sign the wall uses: its silhouette (the outer outlines) and its inner lines, as SVG paths
import re,json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.boundsPen import BoundsPen
f=TTFont('glyph.ttf');gs=f.getGlyphSet();cm=f.getBestCmap();upm=f['head'].unitsPerEm
src=open('scenes.js').read();out={}
for ch in sorted(set(re.findall('[\U00013000-\U0001342f]',src))):
    n=cm.get(ord(ch))
    if not n: print('missing',hex(ord(ch)));continue
    r=DecomposingRecordingPen(gs);gs[n].draw(r);cs=[];c=[]
    for op,a in r.value:
        c.append((op,a))
        if op in('closePath','endPath'):cs.append(c);c=[]
    def info(c):
        p=SVGPathPen(gs);b=BoundsPen(gs)
        for op,a in c:getattr(p,op)(*a);getattr(b,op)(*a)
        pts=[q for op,a in c for q in a if q];return p.getCommands(),b.bounds,pts
    I=[info(c) for c in cs]
    def inside(pt,poly):
        x,y=pt;r=False
        for i in range(len(poly)):
            (x1,y1),(x2,y2)=poly[i-1],poly[i]
            if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1:r=not r
        return r
    outer=[a for i,a in enumerate(I) if not any(j!=i and inside(a[2][0],b[2]) for j,b in enumerate(I))]
    x0=min(a[1][0] for a in I);y0=min(a[1][1] for a in I);x1=max(a[1][2] for a in I);y1=max(a[1][3] for a in I)
    out[ch]={'o':''.join(a[0] for a in outer),'a':''.join(a[0] for a in I),'b':[x0,y0,x1,y1]}
open('glyphs.js','w').write('const SIGNS='+json.dumps(out,ensure_ascii=False)+',UPM=%d;'%upm)
print(len(out),upm)
