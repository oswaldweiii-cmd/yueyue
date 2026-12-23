# Sentinel-2 L2A 無雲合成（Copernicus Sentinel data，免費公開）
import json,math,numpy as np,cv2,pystac_client,odc.stac
from odc.geo.geobox import GeoBox
from affine import Affine
LA,LN=23.47,121.0;C=20037508.342789244
def grid(rad,z,up):
    n=2**z;fx=(LN+180)/360*n;fy=(1-math.asinh(math.tan(math.radians(LA)))/math.pi)/2*n
    mpp=40075016.7*math.cos(math.radians(LA))/n/256;R=int(rad/mpp/256)+1;x0,y0=int(fx)-R,int(fy)-R
    cx,cy=(fx-x0)*256,(fy-y0)*256;c=int(rad/mpp);X,Y=x0*256+int(cx)-c,y0*256+int(cy)-c;r=2*C/n/256
    return GeoBox((2*c*up,2*c*up),Affine(r/up,0,-C+X*r,0,-r/up,C-Y*r),'EPSG:3857')
cat=pystac_client.Client.open('https://earth-search.aws.element84.com/v1')
def items(bbox,cc,months,n):
    it=list(cat.search(collections=['sentinel-2-l2a'],bbox=bbox,datetime='2019-01-01/2026-11-30',query={'eo:cloud_cover':{'lt':cc}},max_items=1500).items())
    it=[i for i in it if i.datetime.month in months];by={}
    for i in it:by.setdefault(i.properties.get('s2:mgrs_tile') or i.properties.get('grid:code') or i.id.split('_')[1],[]).append(i)
    o=[]
    for k,v in by.items():
        v.sort(key=lambda i:i.properties['eo:cloud_cover']);o+=v[:n];print(k,len(v),[ (i.id,round(i.properties['eo:cloud_cover'])) for i in v[:3]],flush=True)
    return o
def comp(gb,its,name,step):
    H,W=gb.shape;out=np.zeros((H,W,3),'float32')
    off={}
    for y in range(0,H,step):
        for x in range(0,W,step):
            g=gb[y:min(y+step,H),x:min(x+step,W)];bb=g.geographic_extent.boundingbox
            use=[i for i in its if i.bbox[0]<bb.right and i.bbox[2]>bb.left and i.bbox[1]<bb.top and i.bbox[3]>bb.bottom]
            if not use:continue
            st=[]
            for i in use:
                try:
                    d=odc.stac.load([i],bands=['red','green','blue','scl'],geobox=g,resampling={'scl':'nearest','*':'cubic' if step>1500 else 'average'}).isel(time=0)
                except Exception as e:print('skip',i.id,str(e)[:80]);continue
                a=np.stack([d[b].values for b in('red','green','blue')],-1).astype('float32')
                nod=(a<=0).any(-1);p=i.properties
                if not p.get('earthsearch:boa_offset_applied',False) and float(p.get('s2:processing_baseline','0') or 0)>=4:a-=1000
                m=~nod&np.isin(d.scl.values,(4,5,6,7,11))&(a[...,2]<1800)
                a[~m]=np.nan;st.append(a)
            if not st:continue
            s=np.stack(st);b=np.nanpercentile(s,42,axis=0);out[y:y+g.shape[0],x:x+g.shape[1]]=np.nan_to_num(b)
            print(name,y,x,len(st),round(float((b[...,0]>0).mean()),3),flush=True)
    ok=(out.sum(-1)>0).astype('float32')
    if ok.min()<1:
        f=out.copy()
        for s in(3,12,50,200):
            w=cv2.GaussianBlur(ok,(0,0),s);q=cv2.GaussianBlur(out,(0,0),s)/np.maximum(w,1e-4)[...,None];hole=(f.sum(-1)<=0)&(w>.02);f[hole]=q[hole]
        out=f
    v=np.sqrt(np.clip(out/10000,0,.45)/.45)*255;cv2.imwrite(f'data/{name}.jpg',np.clip(v[...,::-1]+.5,0,255).astype('uint8'),[1,96,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,0x111111]);print(name,out.shape,'missing',1-ok.mean())
odc.stac.configure_rio(cloud_defaults=True,aws={'aws_unsigned':True})
a=grid(24000,13,2);bb=a.geographic_extent.boundingbox;comp(a,items([bb.left,bb.bottom,bb.right,bb.top],35,(3,4,5,6,7,8,9,10),14),'near',1826)
b=grid(110000,11,1);bb=b.geographic_extent.boundingbox;comp(b,items([bb.left,bb.bottom,bb.right,bb.top],25,(3,4,5,6,7,8,9,10,11),7),'mid',1000)
