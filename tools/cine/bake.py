import numpy as np, os, math, subprocess, shutil, sys
from PIL import Image
from scipy.ndimage import zoom, gaussian_filter
SRC='/home/claude/lab/cine/work/zoom.f32'   # z12 mosaic x3420-3429, y1770-1781
Z=np.fromfile(SRC,np.float32).reshape(12*256,10*256)
X0,Y0=3422,1773; NX,NY=6,6
dem=Z[(Y0-1770)*256:(Y0-1770+NY)*256,(X0-3420)*256:(X0-3420+NX)*256].astype(np.float32)
h=zoom(dem,2,order=3).astype(np.float32)   # z13
H,W=h.shape; lat=23.28; cell=40075016*math.cos(math.radians(lat))/(256*8192)
P=dict(az=float(os.environ.get('AZ',72)),alt=float(os.environ.get('ALT',16)),ex=1.6)
h.tofile('h.f32')
if not os.path.exists('sh.f32') or os.environ.get('RESH'):
    subprocess.run(['./shadow','h.f32','sh.f32',str(W),str(H),str(cell),str(P['az']),str(P['alt']),str(P['ex']),'5','420'],check=True)
sh=np.fromfile('sh.f32',np.float32).reshape(H,W)
def lin(hx,k=1.0): hx=hx.lstrip('#'); c=np.array([int(hx[i:i+2],16)/255 for i in (0,2,4)]); return (c**2.2)*k
# normals
gy,gx=np.gradient(h*P['ex'],cell)
n=np.dstack([-gx,-gy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
a,al=math.radians(P['az']),math.radians(P['alt'])
s=np.array([math.sin(a)*math.cos(al),-math.cos(a)*math.cos(al),math.sin(al)])
ndl=np.clip((n@s+0.04)/1.04,0,1)
sky=np.clip(0.55+0.45*n[...,2],0,1)
# relief: AO & ridge / valley from height minus blurred height
r1=h-gaussian_filter(h,6); r2=h-gaussian_filter(h,30)
ao=np.clip(0.62+r1/90+r2/700,0.3,1.0)
ridge=np.clip((r2-40)/260,0,1)*np.clip((h-2600)/900,0,1)
valley=np.clip((-r2-30)/300,0,1)
# elevation colour ramp (from the approved First Light frame)
st=[(0,'#333D44'),(250,'#3C4648'),(700,'#484E4A'),(1500,'#464E48'),(2500,'#5A5A50'),(3200,'#84775F'),(3900,'#A39478')]
E=np.array([e for e,_ in st]);C=np.array([lin(c) for _,c in st])
alb=np.dstack([np.interp(h,E,C[:,i]) for i in range(3)])
fo=np.clip((h-600)/400,0,1)*np.clip((3150-h)/450,0,1)*0.85
alb=alb*(1-fo[...,None])+lin('#28382F')[None,None]*fo[...,None]
rng=np.random.default_rng(3);tex=gaussian_filter(rng.standard_normal(h.shape),1.2);tex/=tex.std()
alb*= (1+0.04*tex)[...,None]
sun=lin('#FFCB98',4.2);skyc=lin('#5578A8',1.9);bou=lin('#8A6A4C',0.28)
L=(sun[None,None]*(ndl*(0.10+0.90*sh))[...,None]+skyc[None,None]*(sky*ao)[...,None]+bou[None,None]*((1-ndl)*0.5*ao)[...,None])
col=alb*L
col+=lin('#F2B866',0.10)[None,None]*(ridge*ndl*sh)[...,None]*3
col=col*(1-0.32*valley[...,None])+lin('#14243A')[None,None]*0.32*valley[...,None]
# cloud sea: below ~2050 m, patchy, lit warm on the sun side
nz=sum(gaussian_filter(rng.standard_normal(h.shape),sg)*w for sg,w in ((90,1.0),(35,0.45),(14,0.15)));nz=(nz-nz.mean())/nz.std()
top=1980+220*nz
dens=np.clip((top-h)/420,0,1)**1.3; dens=gaussian_filter(dens,7)
dens=np.clip(dens*(0.8+0.2*np.tanh(nz)),0,0.88)
gcl=np.gradient(gaussian_filter(top-h,10)); edge=np.clip(-(gcl[1]*s[0]+gcl[0]*s[1])*0.02+0.5,0,1)
cc=lin('#8C97A4')[None,None]*(0.85+0.25*np.tanh(nz*0.7))[...,None]+lin('#B8977A',0.35)[None,None]*edge[...,None]*0.6
col=col*(1-dens[...,None])+cc*dens[...,None]
# grade: exposure, filmic toe/shoulder, lift into navy, saturation ceiling
x=col*1.15
x=x/(1+x)
x=np.clip((x-0.018)/(1-0.018),0,1)
lift=lin('#0C1A2E');x=x+(1-x)*lift[None,None]*0.34
x=x**(1/2.2)
g=x.mean(axis=2,keepdims=True);sat=np.abs(x-g).max(axis=2,keepdims=True)/np.maximum(x.max(axis=2,keepdims=True),1e-4)
k=np.minimum(1,0.46/np.maximum(sat,1e-4));x=g+(x-g)*k*0.86
x=np.clip(x,0,1)
img=(x*255+0.5).astype(np.uint8)
# crop to the z14 tile range, upsample 2x
TX0,TX1,TY0,TY1=13695,13702,7099,7105
ox=(TX0-X0*4)*256//2; oy=(TY0-Y0*4)*256//2; cw=(TX1-TX0+1)*128; ch=(TY1-TY0+1)*128
crop=Image.fromarray(img[oy:oy+ch,ox:ox+cw]).resize((cw*2,ch*2),Image.BICUBIC)
crop.save('full_z14.jpg',quality=90)
out='tiles/xy'; shutil.rmtree(out,ignore_errors=True)
big=crop; n=0
for z in range(14,9,-1):
    sc=2**(14-z); x0,y0=TX0//sc,TY0//sc; x1,y1=TX1//sc,TY1//sc
    # place the crop into the parent tile grid at this zoom
    canvas=Image.new('RGB',((x1-x0+1)*256*sc,(y1-y0+1)*256*sc),(11,22,38))
    canvas.paste(big,((TX0-x0*sc)*256,(TY0-y0*sc)*256))
    cz=canvas.resize(((x1-x0+1)*256,(y1-y0+1)*256),Image.LANCZOS) if sc>1 else canvas
    for tx in range(x0,x1+1):
        for ty in range(y0,y1+1):
            t=cz.crop(((tx-x0)*256,(ty-y0)*256,(tx-x0+1)*256,(ty-y0+1)*256))
            os.makedirs(f'{out}/{z}/{tx}',exist_ok=True); t.save(f'{out}/{z}/{tx}/{ty}.webp',quality=82,method=6); n+=1
print('tiles',n,'bytes',sum(os.path.getsize(os.path.join(d,f)) for d,_,fs in os.walk(out) for f in fs))
