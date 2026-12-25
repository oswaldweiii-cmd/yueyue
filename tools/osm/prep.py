# 開放街圖（ODbL）→ 只留主要道路與夠大的水域，接起來、簡化。用法：prep.py 下載資料夾 輸出資料夾
import gzip,json,sys,collections
from shapely.geometry import shape,mapping,MultiLineString
from shapely.ops import linemerge
from shapely import make_valid
src,out=sys.argv[1:3];K={'motorway':1,'trunk':1,'primary':1,'secondary':2,'tertiary':3}
G=collections.defaultdict(list)
for l in gzip.open(src+'/roads.jsonl.gz','rt'):
    f=json.loads(l);p=f['properties']
    if p.get('tunnel') in('yes','building_passage'):t=1
    else:t=0
    c=K.get(p.get('highway'))
    if c:G[(c,t)].append(shape(f['geometry']))
F=[]
for (c,t),L in G.items():
    m=linemerge(MultiLineString(L));m=list(m.geoms) if hasattr(m,'geoms') else [m]
    for g in m:
        g=g.simplify(.00005)
        if g.length>.0006:F.append({'type':'Feature','properties':{'c':c,**({'t':1} if t else {})},'geometry':mapping(g)})
json.dump({'type':'FeatureCollection','features':F},open(out+'/roads.json','w'))
W=[];KM=111.3*111.3*.915
for l in gzip.open(src+'/water.jsonl.gz','rt'):
    f=json.loads(l);g=shape(f['geometry'])
    if g.area*KM<.03:continue
    g=make_valid(g).simplify(.00006)
    if g.area*KM<.03:continue
    W.append({'type':'Feature','properties':{'a':1 if g.area*KM>.5 else 0},'geometry':mapping(g)})
json.dump({'type':'FeatureCollection','features':W},open(out+'/water.json','w'));print(len(F),len(W))
