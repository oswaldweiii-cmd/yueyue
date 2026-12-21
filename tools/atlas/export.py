import json,re,atlas,zoo2
REG=json.load(open('regions.json'))
TXT={'bear':'玉山','salmon':'雪山','serow':'南湖','finch':'合歡奇萊','marten':'能高','pheasant':'丹大馬博','deer':'南二段','eagle':'南一段'}
def cmp(d): return re.sub(r'(\d+\.\d)\d+',r'\1',re.sub(r'\s+',' ',d)).strip()
out=[]
for k in zoo2.ORDER:
    a=zoo2.A[k];s,tx,ty=atlas.fit(a);st=atlas.snap(a);W=lambda w:f'{w/s:.2f}'
    g=''
    for d in a.get('fills',[]): g+=f'<path d="{cmp(d)}" fill="rgba(34,52,82,.38)"/>'
    for d in a.get('dim',[]): g+=f'<path d="{cmp(d)}" fill="none" stroke="rgba(180,194,212,.42)" stroke-width="{W(1)}"/>'
    for d in a['segs']: g+=f'<path d="{cmp(d)}" fill="none" stroke="rgba(200,211,226,.5)" stroke-width="{W(1)}"/>'
    for d in a.get('feat',[]): g+=f'<path d="{cmp(d)}" fill="none" stroke="rgba(214,224,236,.72)" stroke-width="{W(1.15)}"/>'
    for d in a.get('featfill',[]): g+=f'<path d="{cmp(d)}" fill="rgba(244,227,180,.3)" stroke="rgba(244,227,180,.65)" stroke-width="{W(1)}"/>'
    stars=[]
    for (si,t,x,y,lv,_) in st:
        stars.append([round(x*s+tx,1),round(y*s+ty,1),lv,si,round(atlas.tfrac(a['segs'][si],t)*100,2)])
    for (cx,cy,ry) in a.get('spots',[]):
        stars.append([round(cx*s+tx,1),round(cy*s+ty,1),0,-1,round(4.5*s,1),round(ry*s,1)])
    ranks=REG[k];assert len(ranks)==len(stars)==a['n']
    out.append(dict(k=k,name=a['name'],latin=a['latin'],reg=TXT[k],t=f'translate({tx:.1f},{ty:.1f}) scale({s:.3f})',gw=W(1.6),g=g,segs=[cmp(d) for d in a['segs']],st=[[r]+v for r,v in zip(ranks,stars)]))
js='const ATLAS='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';'
open('atlas.js','w').write(js);print(len(js))
