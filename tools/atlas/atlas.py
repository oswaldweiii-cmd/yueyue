import re,math
from svgpathtools import parse_path
MOON='#F4E3B4'
def mirror(d,ax=160):
    out=[];toks=re.findall(r'[A-Za-z]|-?\d+\.?\d*',d);i=0
    while i<len(toks):
        t=toks[i]
        if t.isalpha(): out.append(t);i+=1
        else: out.append(f'{2*ax-float(t):g},{toks[i+1]}');i+=2
    return ' '.join(out)
def samp(d,n=160):
    p=parse_path(d);return [p.point(i/n) for i in range(n+1)]
def fit(a):
    pts=[]
    for k in ('segs','fills','dim','feat','featfill'):
        for d in a.get(k,[]): pts+=samp(d,60)
    xs=[p.real for p in pts];ys=[p.imag for p in pts]
    cx=(min(xs)+max(xs))/2;cy=(min(ys)+max(ys))/2
    r=max(abs(p-complex(cx,cy)) for p in pts)
    s=a.get('R',132)/r
    return s,167-cx*s,160-cy*s
def snap(a):
    res=[]
    for (x,y,lv) in a['stars']:
        best=None
        for si,d in enumerate(a['segs']):
            p=parse_path(d);L=p.length();N=400
            for i in range(N+1):
                q=p.point(i/N);dist=abs(q-complex(x,y))
                if best is None or dist<best[0]: best=(dist,si,i/N,q)
        res.append((best[1],best[2],best[3].real,best[3].imag,lv,best[0]))
    res.sort(key=lambda r:(r[0],r[1]))
    return res
def tfrac(d,t):
    p=parse_path(d);L=p.length();return p.length(0,t)/L if t>0 else 0
def plate(a,check=None):
    s,tx,ty=fit(a);st=snap(a);k=a['lit']
    if check is not None:
        for r in st:
            if r[5]>2.5: check.append(f"{a['name']} star off-path by {r[5]:.1f} at {r[2]:.0f},{r[3]:.0f}")
    o=f'<svg role="img" aria-label="{a["name"]}星圖，{a["n"]} 顆星亮了 {k} 顆" viewBox="0 0 334 346" style="width: 100%; height: auto; display: block">\n'
    o+='<circle cx="167" cy="160" r="156" fill="none" stroke="rgba(180,194,212,0.28)" stroke-width="1"></circle>\n<circle cx="167" cy="160" r="150" fill="none" stroke="rgba(180,194,212,0.45)" stroke-width="6" stroke-dasharray="1 12.09"></circle>\n<circle cx="167" cy="160" r="104" fill="none" stroke="rgba(180,194,212,0.12)" stroke-width="1"></circle>\n<path d="M11,160 H323 M167,4 V316" stroke="rgba(180,194,212,0.10)" stroke-width="1"></path>\n<path d="M20,214 Q167,70 314,214" fill="none" stroke="rgba(180,194,212,0.16)" stroke-width="1" stroke-dasharray="1 5"></path>\n'
    o+=f'<g transform="translate({tx:.1f},{ty:.1f}) scale({s:.3f})" stroke-linecap="round" stroke-linejoin="round">\n'
    V='';W=lambda w:f'{w/s:.2f}'
    for d in a.get('fills',[]): o+=f'<path d="{d}" fill="rgba(34,52,82,0.38)" stroke="none"></path>\n'
    for d in a.get('dim',[]): o+=f'<path d="{d}" fill="none" stroke="rgba(180,194,212,0.42)" stroke-width="{W(1)}" {V}></path>\n'
    for d in a['segs']: o+=f'<path d="{d}" fill="none" stroke="rgba(200,211,226,0.5)" stroke-width="{W(1)}" {V}></path>\n'
    for d in a.get('feat',[]): o+=f'<path d="{d}" fill="none" stroke="rgba(214,224,236,0.72)" stroke-width="{W(1.15)}" {V}></path>\n'
    for d in a.get('featfill',[]): o+=f'<path d="{d}" fill="rgba(244,227,180,0.30)" stroke="rgba(244,227,180,0.65)" stroke-width="{W(1)}" {V}></path>\n'
    on=a.get('on');on=set(range(k)) if on is None else set(on)
    for si,d in enumerate(a['segs']):
        idx=[i for i,r in enumerate(st) if r[0]==si]
        fr=[tfrac(d,st[i][1])*100 for i in idx]
        for j,i in enumerate(idx):
            if i not in on: continue
            lo=0 if j==0 else (fr[j-1]+fr[j])/2
            hi=100 if j==len(idx)-1 else (fr[j]+fr[j+1])/2
            if j==0 and len(idx)>1 and (idx[1] not in on): lo=max(0,fr[0]-(hi-fr[0]))
            o+=f'<path d="{d}" pathLength="100" fill="none" stroke="{MOON}" stroke-width="{W(1.6)}" stroke-dasharray="{hi-lo:.2f} 200" stroke-dashoffset="{-lo:.2f}" style="filter: drop-shadow(0 0 3px rgba(244,227,180,0.7))"></path>\n'
    o+='</g>\n'
    for i,(si,t,x,y,lv,_) in enumerate(st):
        X=x*s+tx;Y=y*s+ty;rr=math.hypot(X-167,Y-160)
        if check is not None and rr>140: check.append(f"{a['name']} star r={rr:.0f}")
        if i in on:
            r=8 if lv==2 else 5.5
            p=f"M{X:.1f},{Y-r:.1f} Q{X:.1f},{Y:.1f} {X+r:.1f},{Y:.1f} Q{X:.1f},{Y:.1f} {X:.1f},{Y+r:.1f} Q{X:.1f},{Y:.1f} {X-r:.1f},{Y:.1f} Q{X:.1f},{Y:.1f} {X:.1f},{Y-r:.1f} Z"
            o+=f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="{r*1.25:.1f}" fill="rgba(244,227,180,0.10)"></circle><path d="{p}" fill="{MOON}"></path>\n'
        else:
            o+=f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="2" fill="#0B1626" stroke="rgba(200,211,226,0.8)" stroke-width="0.9"></circle>\n'
    for j,(cx,cy,ry) in enumerate(a.get('spots',[])):
        on_=(len(st)+j) in on;X=cx*s+tx;Y=cy*s+ty
        if on_: o+=f'<ellipse cx="{X:.1f}" cy="{Y:.1f}" rx="{4.5*s:.1f}" ry="{ry*s:.1f}" fill="{MOON}" style="filter: drop-shadow(0 0 3px rgba(244,227,180,0.7))"></ellipse>\n'
        else: o+=f'<ellipse cx="{X:.1f}" cy="{Y:.1f}" rx="{4.5*s:.1f}" ry="{ry*s:.1f}" fill="none" stroke="rgba(200,211,226,0.7)" stroke-width="0.9"></ellipse>\n'
    lab=a.get('label')
    if lab:
        i,text,dx,dy=lab;X=st[i][2]*s+tx;Y=st[i][3]*s+ty
        o+=f'<path d="M{X+dx*0.18:.1f},{Y+dy*0.18:.1f} L{X+dx*0.8:.1f},{Y+dy*0.8:.1f}" stroke="rgba(244,227,180,0.6)" stroke-width="0.8"></path><text x="{X+dx:.1f}" y="{Y+dy+4:.1f}" text-anchor="{'end' if dx<0 else 'start'}" font-family="Noto Serif TC, serif" font-size="13" font-weight="700" fill="#EEF1EC">{text}</text>\n'
    o+=f'<text x="167" y="340" text-anchor="middle" font-family="Noto Serif TC, serif" font-size="11" font-style="italic" fill="#8FA3BD" letter-spacing="1">{a["latin"]}</text>\n</svg>'
    return o
