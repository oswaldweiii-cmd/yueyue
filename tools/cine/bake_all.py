# 曙光雲海：全島圖磚。z11–13 用 z13 高程（約 17 m）算；z6–10 另用誇張高差的全島版。
import numpy as np, os, math, subprocess, shutil, sys, json, time
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom as nzoom, map_coordinates, distance_transform_edt
T='/home/claude/osmhacktw/tiles-ghp/tiles'; OUT='out'; t0=time.time()
def log(*a): print(f'{time.time()-t0:6.0f}s',*a,flush=True)
def lin(hx,k=1.0): hx=hx.lstrip('#'); return (np.array([int(hx[i:i+2],16)/255 for i in (0,2,4)])**2.2*k).astype(np.float32)
SEA=np.array([8,18,32],np.uint8)
def mosaic(z,x0,x1,y0,y1):
    A=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):
            p=f'{T}/{z}/{x}/{y}.png'
            if os.path.exists(p):
                im=np.asarray(Image.open(p).convert('RGB')).astype(np.int32)
                A[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=-10000+(im[...,0]*65536+im[...,1]*256+im[...,2])*0.1
    A[A<0]=0; return A
ST=[(0,'#333D44'),(250,'#3C4648'),(700,'#484E4A'),(1500,'#464E48'),(2500,'#5A5A50'),(3200,'#84775F'),(3900,'#A39478')]
E=np.array([e for e,_ in ST],np.float32);C=np.array([lin(c) for _,c in ST])
def noise(shape,sigs,seed,scale=1):
    rng=np.random.default_rng(seed);s=(shape[0]//scale,shape[1]//scale);n=0
    for sg,w in sigs:
        g=gaussian_filter(rng.standard_normal(s).astype(np.float32),sg);n=n+g/g.std()*w
    return (n-n.mean())/n.std()
def up(a,shape,y0=0,y1=None,f=8):   # bilinear sample of a 1/f grid for rows y0..y1
    y1=shape[0] if y1 is None else y1
    yy=(np.arange(y0,y1,dtype=np.float32)+.5)/f-.5; xx=(np.arange(shape[1],dtype=np.float32)+.5)/f-.5
    return map_coordinates(a,np.meshgrid(yy,xx,indexing='ij'),order=1,mode='nearest').astype(np.float32)
def shade(h,sh,cell,ex,az,alt,cloud,nz,cs,isl,seed):
    """h: heights, sh: cast shadow, cloud: density 0..1 → uint8 RGB"""
    az,al=math.radians(az),math.radians(alt); s=(math.sin(az)*math.cos(al),-math.cos(az)*math.cos(al),math.sin(al))
    gy,gx=np.gradient(h*ex,cell); inv=1/np.sqrt(gx*gx+gy*gy+1)
    ndl=np.clip(((-gx*s[0]-gy*s[1]+s[2])*inv+.04)/1.04,0,1); sky=np.clip(.55+.45*inv,0,1)
    k=1/isl; r1=h-gaussian_filter(h,6*k); r2=h-gaussian_filter(h,30*k)
    ao=np.clip(.62+r1/90+r2/700,.3,1); ridge=np.clip((r2-40)/260,0,1)*np.clip((h-2600)/900,0,1);
    if isl>1: ridge=np.clip((r2-20)/220,0,1)*np.clip((h-1900)/1000,0,1)*2.6
    valley=np.clip((-r2-30)/300,0,1)
    alb=np.stack([np.interp(h,E,C[:,i]).astype(np.float32) for i in range(3)],-1)
    if isl>1: lo=np.clip(1-h/500,0,1)[...,None]*.7; alb=alb*(1-lo)+lin('#2C3B50')*lo
    fo=(np.clip((h-250)/500,0,1)*np.clip((3150-h)/450,0,1)*.85)[...,None]; alb=alb*(1-fo)+lin('#28382F')*fo
    tex=gaussian_filter(np.random.default_rng(seed).standard_normal(h.shape).astype(np.float32),1.2); alb*=(1+.04*tex/tex.std())[...,None]
    lit=ndl*(.10+.90*sh)
    col=alb*(lin('#FFCB98',4.4)*lit[...,None]+lin('#5578A8',2.0)*(sky*ao)[...,None]+lin('#8A6A4C',.28)*((1-ndl)*.5*ao)[...,None])
    col+=lin('#F2B866',.30)*(ridge*lit)[...,None]
    col=col*(1-.32*valley[...,None])+lin('#14243A')*.32*valley[...,None]
    low=np.clip(1-h/420,0,1)[...,None]; col=col*(1-.52*low)+lin('#10203A')*.30*low      # 平地壓暗偏藍，讓山跳出來
    # cloud: soft shape lit from the sun side
    b=cs+cloud*1.6; cg=np.gradient(gaussian_filter(b,3.2*k)); e=np.clip(.5-(cg[1]*s[0]+cg[0]*s[1])*(6.5/k if isl==1 else 2.2),0,1)
    cc=lin('#5F6F86')*(1-e)[...,None]+lin('#C9B8A6',.86)*e[...,None]; cc=cc*(.9+.12*np.tanh(nz))[...,None]
    col=col*(1-cloud[...,None])+cc*cloud[...,None]
    x=col*(1.62 if isl>1 else 1.36); x=x/(1+x); x=np.clip((x-.018)/.982,0,1); x=x+(1-x)*lin('#0C1A2E')*.34; x=x**(1/2.2)
    g=x.mean(-1,keepdims=True); mx=np.maximum(x.max(-1,keepdims=True),1e-4); sat=np.abs(x-g).max(-1,keepdims=True)/mx
    x=g+(x-g)*np.minimum(1,.46/np.maximum(sat,1e-4))*.86
    im=(np.clip(x,0,1)*255+.5).astype(np.uint8); return im
def coast(im,h,cell):   # sea = map background, thin blue falloff at the shore
    land=h>.3; d=distance_transform_edt(~land)*cell; g=np.exp(-d/900)[...,None]*(~land)[...,None]
    sea=SEA+(np.array([22,46,74])-SEA)*g; a=gaussian_filter(land.astype(np.float32),.7)[...,None]
    return (im*a+sea*(1-a)+.5).astype(np.uint8)
def shadow(h,cell,az,alt,ex,tag,K=5):
    h.tofile('t_h.f32'); subprocess.run(['./shadow','t_h.f32','t_s.f32',str(h.shape[1]),str(h.shape[0]),str(cell),str(az),str(alt),str(ex),str(K),'420'],check=True)
    s=np.fromfile('t_s.f32',np.float32).reshape(h.shape); os.remove('t_h.f32'); os.remove('t_s.f32'); return s
def save(im,z,x,y,q): os.makedirs(f'{OUT}/{z}/{x}',exist_ok=True); Image.fromarray(im).save(f'{OUT}/{z}/{x}/{y}.webp',quality=q,method=5)
def ll(z,lat,lon): n=2**z*256; return (lon+180)/360*n,(1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*n
def protect(z,x0,y0,shape,f,r_m,cell):   # 0 near popular routes / peaks → 1 far away
    m=np.ones((shape[0]//f+2,shape[1]//f+2),bool); t=json.load(open('/home/claude/yueyue/trails.json')); N=t['nodes']; flat=not isinstance(N[0],list)
    pts=[]
    for L in t['lines']:
        if L.get('o'): continue
        for i in L['ids']: pts.append((N[i*3]/1e5,N[i*3+1]/1e5) if flat else (N[i][0]/1e5,N[i][1]/1e5))
    pts+=[(p['lat'],p['lon']) for p in json.load(open('/home/claude/lab/peaks.json'))]
    for a,b in pts:
        X,Y=ll(z,a,b); X=int((X-x0*256)/f);Y=int((Y-y0*256)/f)
        if 0<=Y<m.shape[0] and 0<=X<m.shape[1]: m[Y,X]=False
    d=distance_transform_edt(m)*cell*f; return np.clip((d-r_m*.35)/(r_m*.65),0,1).astype(np.float32)
CIR=40075016*math.cos(math.radians(23.7))
def island():
    X0,X1,Y0,Y1=853,859,436,449; h=mosaic(10,X0,X1,Y0,Y1); cell=CIR/(1024*256); ex=3.6
    sh=shadow(h,cell,72,24,ex,'i'); nz=noise(h.shape,((26,1),(10,.5),(4,.2)),11)
    rg=np.random.default_rng(23); st=sum(w*(lambda g:g/g.std())(gaussian_filter(rg.standard_normal(h.shape).astype(np.float32),sg)) for sg,w in (((14,34),1),((6,17),.55),((2.5,7),.22))); st/=st.std()
    land=gaussian_filter((h>.3).astype(np.float32),5); hb=gaussian_filter(h,9)
    bs=gaussian_filter(h,22); dev=np.sqrt(np.maximum(gaussian_filter((h-bs)**2,22),1))
    d=np.clip((bs-.62*dev+.30*dev*st-h)/(.55*dev+60),0,1)*np.clip((dev-150)/220,0,1)*np.clip(.30+.55*st,0,1)*np.clip((land-.6)/.35,0,1)
    d=gaussian_filter(d,1.6)*.46                                             # 只留山谷裡薄薄一層
    im=coast(shade(h,sh,cell,ex,72,24,d,st*.3,st*.12,3,5),h,cell); Image.fromarray(im).save('chk_island.png'); return im,X0,Y0
def lowzooms(im,X0,Y0):
    big=Image.fromarray(im); n=0
    for z in range(10,5,-1):
        sc=2**(10-z); x0,y0=X0//sc,Y0//sc; x1,y1=(X0+im.shape[1]//256-1)//sc,(Y0+im.shape[0]//256-1)//sc
        cv=Image.new('RGB',((x1-x0+1)*256*sc,(y1-y0+1)*256*sc),tuple(int(v) for v in SEA)); cv.paste(big,((X0-x0*sc)*256,(Y0-y0*sc)*256))
        if sc>1: cv=cv.resize((cv.width//sc,cv.height//sc),Image.LANCZOS)
        a=np.asarray(cv)
        for x in range(x0,x1+1):
            for y in range(y0,y1+1): save(a[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256],z,x,y,86); n+=1
    log('low tiles',n)
def detail(crop=None):
    X0,X1,Y0,Y1=crop or (6826,6872,3499,3585); h=mosaic(13,X0,X1,Y0,Y1); H,W=h.shape; cell=CIR/(8192*256); ex=1.6; log('dem',h.shape)
    h=gaussian_filter(h,1.15); sh=shadow(h,cell,72,16,ex,'d'); log('shadow')
    f=8; hs=h[:H//f*f,:W//f*f].reshape(H//f,f,W//f,f).mean((1,3)); base=gaussian_filter(hs,28); dev=np.sqrt(np.maximum(gaussian_filter((hs-base)**2,28),1))
    ns=noise(hs.shape,((16,1),(6,.45),(2.5,.18)),7); top=base-.80*dev+.36*dev*ns               # valley fog: follows the local valley floor
    mount=np.clip((dev-140)/220,0,1); land=np.clip((gaussian_filter((hs>.3).astype(np.float32),4)-.6)/.35,0,1); keep=protect(13,X0,Y0,h.shape,f,900,cell)[:hs.shape[0],:hs.shape[1]]; keep=gaussian_filter(keep,2)
    gate=np.clip(.55+.55*ns,0,1)*(.12+.88*mount)*land*(.12+.88*keep); fine=noise((H//2,W//2),((22,1),(10,.6),(4.5,.32),(2,.14)),31); log('cloud field')
    M=160; B=1024; n=0
    for r in range(0,H,B):
        a,b=max(0,r-M),min(H,r+B+M); hh=h[a:b]
        if hh.max()<=.3: im=np.broadcast_to(SEA,(min(B,H-r),W,3)).copy()
        else:
            nz=up(ns,h.shape,a,b); den=np.clip((up(top,h.shape,a,b)-hh)/(.55*up(dev,h.shape,a,b)+60),0,1)**1.2; den=gaussian_filter(den,5)*up(gate,h.shape,a,b)*.50; fn=up(fine,h.shape,a,b,2); den=np.clip(den*(.93+.13*fn),0,.94)
            im=coast(shade(hh,sh[a:b],cell,ex,72,16,den,nz,fn*.5,1,r),hh,cell)[r-a:r-a+min(B,H-r)]
        ii=Image.fromarray(im)
        if crop: ii.save(f'chk_det_{r}.png'); continue
        for z,sc,q in ((13,1,74),(12,2,78),(11,4,80)):
            aa=np.asarray(ii if sc==1 else ii.resize((W//sc//256*256 if (X0%sc==0 and W//sc%256==0) else W//sc,im.shape[0]//sc),Image.LANCZOS))
            np.save(f't_{z}_{r}.npy',aa)
        log('band',r,'/',H)
    if crop: return
    for z,sc,q in ((13,1,72),(12,2,76),(11,4,80)):
        A=np.concatenate([np.load(f't_{z}_{r}.npy') for r in range(0,H,B)]); 
        for r in range(0,H,B): os.remove(f't_{z}_{r}.npy')
        x0,y0,x1,y1=X0//sc,Y0//sc,X1//sc,Y1//sc; ox,oy=(X0-x0*sc)*256//sc,(Y0-y0*sc)*256//sc
        for x in range(x0,x1+1):
            for y in range(y0,y1+1):
                t=np.broadcast_to(SEA,(256,256,3)).copy(); sx,sy=(x-x0)*256-ox,(y-y0)*256-oy
                src=A[max(0,sy):sy+256,max(0,sx):sx+256]; t[max(0,-sy):max(0,-sy)+src.shape[0],max(0,-sx):max(0,-sx)+src.shape[1]]=src; save(t,z,x,y,q); n+=1
        log('tiles z',z,n)
if __name__=='__main__':
    m=sys.argv[1]
    if m=='low': im,x,y=island(); lowzooms(im,x,y)
    if m=='test': island(); detail((6844,6851,3546,3553)); log('ok')
    if m=='all': shutil.rmtree(OUT,ignore_errors=True); im,x,y=island(); lowzooms(im,x,y); detail(); log('done')
