# Erzeugt die Logo-Konzepte (concept-a = App-Icon). PNGs: siehe render in tools/render_icon.js
import random, sys
P = {
 'grass':['#24563f','#2f6e4c','#3f8a57','#58a562','#82c36c','#bfe08a'],
 'earth':['#3e2a20','#5a3d2b','#7a5537','#9a7049','#ba9064','#d6b386'],
 'stone':['#363c4a','#4b5363','#636c7e','#7c8698','#99a3b3','#bcc4d0'],
 'snow':['#9fb5d4','#c3d3ea','#dde7f5','#eef3fb','#ffffff'],
 'leaf':['#173f30','#225440','#2e6b4b','#418656','#5ea263','#8fc479'],
 'amethyst':['#3d1a63','#5c2a92','#8146c4','#a874e6','#d3b2ff','#f4ebff'],
 'basalt':['#1c1e28','#272a37','#343848','#454a5d','#5b6177'],
 'sand':['#a9834f','#c39f68','#d8b980','#e8cf9d','#f4e4bf'],
 'water':['#163f5c','#1f5978','#2a7596','#4b97b4','#86c4d6','#c8eef4'],
 'bark':['#2f2118','#46301f','#5e422b','#775537','#8f6a46'],
}
G=32; S=32  # 32x32 grid, 32px cells -> 1024
def px(cells):
    return ''.join(f'<rect x="{x*S}" y="{y*S}" width="{S}" height="{S}" fill="{c}"/>' for (x,y),c in cells.items())
def tex(mat, x, y, base, rnd, spread=1):
    r=P[mat]; i=base+rnd.choice([-spread,0,0,0,spread]) if spread else base
    return r[max(0,min(len(r)-1,i))]
def sky(top='#7fc3e6', bot='#d9f1fb', id='sky'):
    return f'<defs><linearGradient id="{id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bot}"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#{id})"/>'
def gem(cx, cy, r, c, mat='amethyst'):
    R=P[mat]
    for y in range(-r, r+1):
        w=r-abs(y)
        for x in range(-w, w+1):
            edge = abs(x)==w or abs(y)==r
            if edge: col=R[0]
            elif y<0 and x<0: col=R[4]
            elif y<0: col=R[3]
            elif x<0: col=R[2]
            else: col=R[1]
            c[(cx+x,cy+y)]=col
    c[(cx-1,cy-r+2)]=R[5]; c[(cx-2,cy-r+3)]=R[5]; c[(cx-1,cy-r+3)]=R[5]

def svg(body): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" shape-rendering="crispEdges">{body}</svg>'

# ---- A: Schwebeinsel (floating island)
def concept_a():
    rnd=random.Random(7); c={}
    # clouds
    for (cx,cy,w) in [(3,6,6),(22,4,7),(25,13,4)]:
        for x in range(w):
            c[(cx+x,cy)]='#ffffff'
            if 0<x<w-1: c[(cx+x,cy-1)]='#ffffff'
            c[(cx+x,cy+1)]='#e6f4fb'
    gem(16,9,5,c)
    # island rows: (y, x0, x1, mat)
    rows=[]
    y0=17
    widths=[(4,27),(4,27),(5,26),(5,26),(6,25),(7,24),(8,23),(10,21),(11,20),(13,18),(14,17)]
    for k,(a,b) in enumerate(widths):
        y=y0+k
        for x in range(a,b+1):
            if k==0: m,base='grass',4
            elif k==1: m,base='grass',2
            elif k<5: m,base='earth',3
            else: m,base='stone',3
            col=tex(m,x,y,base,rnd)
            if x==a or x==b: col=P[m][max(0,base-2)]
            c[(x,y)]=col
    # grass overhang drips
    for x in range(4,28):
        if rnd.random()<0.45: c[(x,19)]=P['grass'][2]
    for x in range(4,28):
        if rnd.random()<0.35: c[(x,16)]=P['grass'][5 if rnd.random()<.5 else 4]
    # little tree
    for y in range(12,17): c[(23,y)]=P['bark'][3 if y%2 else 2]
    for (dx,dy) in [(x,y) for x in range(-2,3) for y in range(-2,2) if abs(x)+abs(y)<4]:
        c[(23+dx,11+dy)]=tex('leaf',0,0,4 if dy<0 else 3,rnd)
    # shadow edge right side earth
    return svg(sky()+px(c))

# ---- B: Vier Welten quadrants + gem
def concept_b():
    rnd=random.Random(3); c={}
    quads=[('snow',2,0,0),('basalt',2,16,0),('leaf',3,0,16),('grass',3,16,16)]
    for m,base,ox,oy in quads:
        for y in range(16):
            for x in range(16):
                c[(ox+x,oy+y)]=tex(m,x,y,base,rnd)
    # accents: amethyst specks in cave, water stripe in meadow? sand path in forest
    for (x,y) in [(20,4),(21,4),(27,9),(28,9),(23,12)]: c[(x,y)]=P['amethyst'][3]
    for (x,y) in [(3,4),(9,11),(12,3)]: c[(x,y)]=P['snow'][0]
    # 1px dark seams
    for i in range(32):
        c[(15,i)]=c[(15,i)]; 
    gem(16,16,9,c)
    body=px(c)+'<rect x="496" y="0" width="32" height="1024" fill="#0f1220" opacity=".0"/>'
    return svg(body)

# ---- C: B-Block letter
B=["####.",
   "#...#",
   "####.",
   "#...#",
   "#...#",
   "####."]
def concept_c():
    rnd=random.Random(11); c={}
    bs=4  # block = 4x4 px
    ox,oy=4,6
    for by,row in enumerate(B):
        for bx,ch in enumerate(row):
            if ch!='#': continue
            m = 'grass' if by==0 else ('earth' if by<3 else 'stone')
            for y in range(bs):
                for x in range(bs):
                    X,Y=ox+bx*bs+x, oy+by*bs+y
                    base=3
                    if m=='grass' and y==0: base=4
                    col=tex(m,X,Y,base,rnd)
                    if x==bs-1 or y==bs-1: col=P[m][1]
                    if x==0 or y==0: col=P[m][min(len(P[m])-1,4 if m!='grass' else 5)]
                    c[(X,Y)]=col
    # shadow under B (drop 1 px down-right)
    sh={}
    for (x,y) in c:
        if (x+1,y+1) not in c: sh[(x+1,y+1)]='#1b3346'
    gem(27,5,3,c)
    return svg(sky('#2a4a6e','#6aa5c8','sk2')+px(sh)+px(c))

for name,f in [('a',concept_a),('b',concept_b),('c',concept_c)]:
    open(f'concept-{name}.svg','w').write(f())
