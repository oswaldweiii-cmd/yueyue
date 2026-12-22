# 首頁地圖用的曙光雲海（等距投影，和 GEO 同一套座標）：veil＝雲海籠罩（還沒爬）、lit＝雲散開的晨光（爬過）
# 用法：在 /home/claude/lab/bake 執行 python3 bake_home.py base|detail
import sys, os, math, json, numpy as np, cv2
from PIL import Image
from bake_all import mosaic, shade, shadow, noise, coast, log, SEA
from scipy.ndimage import gaussian_filter
S,K,GW,GH=420,0.9156625933395611,808,1457; OUTD='home'; os.makedirs(OUTD+'/tiles',exist_ok=True)
def dem(rs,z):            # 內政部 20 m DTM → rs 倍的等距格
    n=2**z*256; X0,Y0,X1,Y1=[int(v//256) for v in (299.9/360*n,.42*n,302.2/360*n,.46*n)]
    A=mosaic(z,X0,X1,int(2**z*.4255),int(2**z*.4385)); oy=int(2**z*.4255)*256
    lon=119.95+(np.arange(GW*rs)+.5)/rs/(K*S); lat=np.radians(25.35-(np.arange(GH*rs)+.5)/rs/S)
    x=(lon+180)/360*n-X0*256-.5; y=(1-np.log(np.tan(lat)+1/np.cos(lat))/math.pi)/2*n-oy-.5
    return cv2.remap(A,np.broadcast_to(x.astype(np.float32),(GH*rs,GW*rs)).copy(),np.broadcast_to(y.astype(np.float32)[:,None],(GH*rs,GW*rs)).copy(),cv2.INTER_LINEAR,borderValue=0)
def clouds(h):            # 3 倍格上的雲：貼著山腳與谷地的長條雲，主稜露出來
    rg=np.random.default_rng(41); q=1.6
    st=sum(w*(lambda g:g/g.std())(gaussian_filter(rg.standard_normal(h.shape).astype(np.float32),(a*q,b*q))) for (a,b),w in (((16,34),1),((7,17),.6),((2.6,7),.28))); st/=st.std()
    base=gaussian_filter(h,42); dev=np.sqrt(np.maximum(gaussian_filter((h-base)**2,42),1)); land=gaussian_filter((h>.3).astype(np.float32),8)
    low=np.clip((760+230*st-h)/480,0,1)                                    # 平地到山腳
    val=np.clip((base-.15*dev+.75*dev*st-h)/(.8*dev+80),0,1)*np.clip(.45+.5*st,0,1)   # 山谷裡的雲海
    d=np.clip((base-.62*dev+.30*dev*st-h)/(.55*dev+60),0,1)*np.clip(.30+.55*st,0,1)*np.clip((land-.6)/.35,0,1)
    return gaussian_filter(np.where(h>0,d*np.clip((dev-150)/220,0,1),0),2)*.46,st
def grade(im,veil):
    x=im.astype(np.float32)/255; g=x.mean(-1,keepdims=True)
    if veil: x=(g+(x-g)*.80)*np.array([.84,.90,1.0],np.float32)*.96+np.array([.010,.018,.034],np.float32)
    else:
        x=np.clip(g+(x-g)*.70,0,1)**.84*np.array([1.12,1.08,1.04],np.float32); x=x+(1-np.clip(x,0,1))*np.array([.018,.030,.052],np.float32)
    return (np.clip(x,0,1)*255+.5).astype(np.uint8)
if __name__=='__main__':
    h3=gaussian_filter(dem(3,11),.8); d3,st3=clouds(h3); log('base dem',h3.shape)
    if sys.argv[1]=='base':
        sh=shadow(h3,88.,72,22,3.2,'b')
        for nm,cl in (('veil',d3),('lit',np.zeros_like(d3))):
            im=grade(coast(shade(h3,sh,88.,3.2,72,22,cl,st3*.3,st3*.12,2,5),h3,88.),nm=='veil'); Image.fromarray(im).save(f'{OUTD}/{nm}.jpg',quality=84,optimize=True,progressive=True)
        log('base ok')
    else:
        h=gaussian_filter(dem(8,12),.9); H,W=h.shape; sh=shadow(h,33.,72,19,2.3,'t'); log('detail dem',h.shape)
        fine=noise((H//2,W//2),((20,1),(9,.6),(4,.34),(2,.15)),31); M=128; keys=json.load(open('/home/claude/yueyue/tiles/index.json'))['tiles']; mp=None
        for ty in range((H+1023)//1024):
            ks=[k for k in keys if k[1]==ty]
            if not ks: continue
            a,b=max(0,ty*1024-M),min(H,(ty+1)*1024+M); hh=h[a:b]
            f=lambda A,s:cv2.remap(A.astype(np.float32),np.broadcast_to(((np.arange(W,dtype=np.float32)+.5)*s-.5),(b-a,W)).copy(),np.broadcast_to(((np.arange(a,b,dtype=np.float32)+.5)*s-.5)[:,None],(b-a,W)).copy(),cv2.INTER_CUBIC)
            fn=f(fine,.5); st=f(st3,3/8); cl=np.clip(f(d3,3/8)*(.96+.10*fn),0,.9)
            for nm,c in (('v',cl),('l',np.zeros_like(cl))):
                im=grade(coast(shade(hh,sh[a:b],33.,2.3,72,19,c,st*.3,st*.12+fn*.08,1.6,ty),hh,33.),nm=='v')[ty*1024-a:]
                for tx,_ in ks: Image.fromarray(im[:1024,tx*1024:(tx+1)*1024]).save(f'{OUTD}/tiles/{nm}{tx}_{ty}.jpg',quality=80,optimize=True,progressive=True)
            log('row',ty)
