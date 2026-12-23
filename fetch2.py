# Sentinel-2 L2A 無雲合成（Copernicus Sentinel data，免費公開）
import warnings;warnings.filterwarnings('ignore')
import json,math,numpy as np,cv2,pystac_client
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
    for i in it:by.setdefault(i.id.split('_')[1],[]).append(i)
    o=[]
    for k,v in by.items():
        v.sort(key=lambda i:i.properties['eo:cloud_cover']);o+=v[:n];print(k,len(v),[ (i.id,round(i.properties['eo:cloud_cover'])) for i in v[:3]],flush=True)
    return o
import rasterio,time
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from concurrent.futures import ThreadPoolExecutor
ENV=dict(AWS_NO_SIGN_REQUEST='YES',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIPLEX='YES',GDAL_HTTP_TIMEOUT=40,GDAL_HTTP_MAX_RETRY=3,VSI_CACHE=True,GDAL_CACHEMAX=1500)
def band(i,b,gb):
    for _ in range(3):
        try:
            with rasterio.Env(**ENV):
                with rasterio.open(i.assets[b].href) as d,WarpedVRT(d,crs='EPSG:3857',transform=gb.affine,width=gb.shape[1],height=gb.shape[0],resampling=Resampling.nearest if b=='scl' else Resampling.cubic if gb.shape[0]>4000 else Resampling.average,nodata=0) as v:return v.read(1)
        except Exception as e:err=e;time.sleep(1)
    print('skip',i.id,b,str(err)[:90],flush=True);return None
def comp(gb,its,name,step):
    H,W=gb.shape;t0=time.time();S=[]
    def one(i):
        d=[band(i,b,gb) for b in('red','green','blue','scl')]
        if any(x is None for x in d):return None
        a=np.stack(d[:3],-1).astype('int32');p=i.properties;nod=(a<=0).any(-1)
        if not p.get('earthsearch:boa_offset_applied',False) and float(p.get('s2:processing_baseline','0') or 0)>=4:a-=1000
        m=~nod&np.isin(d[3],(4,5,6,7,11))&(a[...,2]<1800);a=np.clip(a,1,65000).astype('uint16');a[~m]=0;print(name,i.id,round(float(m.mean()),2),round(time.time()-t0),'s',flush=True);return a if m.mean()>.01 else None
    with ThreadPoolExecutor(12 if H<4000 else 6) as ex:S=[a for a in ex.map(one,its) if a is not None]
    out=np.zeros((H,W,3),'float32')
    for y in range(0,H,64):
        q=np.sort(np.stack([a[y:y+64] for a in S]),axis=0);n=len(S);z=(q==0).sum(0);ix=np.clip(z+((n-z)*.42).astype(int),0,n-1);out[y:y+64]=np.take_along_axis(q,ix[None],0)[0]
    print('median',round(time.time()-t0),flush=True)
    ok=(out.sum(-1)>0).astype('float32')
    if ok.min()<1:
        f=out.copy()
        for s in(3,12,50,200):
            w=cv2.GaussianBlur(ok,(0,0),s);q=cv2.GaussianBlur(out,(0,0),s)/np.maximum(w,1e-4)[...,None];hole=(f.sum(-1)<=0)&(w>.02);f[hole]=q[hole]
        out=f
    v=np.sqrt(np.clip(out/10000,0,.45)/.45)*255;cv2.imwrite(f'data/{name}.jpg',np.clip(v[...,::-1]+.5,0,255).astype('uint8'),[1,96,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,0x111111]);print(name,out.shape,'missing',1-ok.mean())
a=grid(24000,13,2);bb=a.geographic_extent.boundingbox;comp(a,items([bb.left,bb.bottom,bb.right,bb.top],35,(3,4,5,6,7,8,9,10),6),'near',1826)
b=grid(110000,11,1);bb=b.geographic_extent.boundingbox;comp(b,items([bb.left,bb.bottom,bb.right,bb.top],25,(3,4,5,6,7,8,9,10,11),5),'mid',1000)
