import numpy as np,cv2,subprocess,math,json,os,sys
LA=24.24;CTOP=2150;DUR=48.;FPS=60;SM=6;SHUT=1/60*.8
MPP=lambda z:40075016.7*math.cos(math.radians(LA))/2**z/256
def ao(h,m,sc):
    o=np.zeros_like(h)
    for s,w,k in sc:
        q=max(1,int(s/m/4));d=cv2.resize(h,None,fx=1/q,fy=1/q,interpolation=cv2.INTER_AREA) if q>1 else h
        bl=cv2.resize(cv2.GaussianBlur(d,(0,0),max(s/m/q,.8)),h.shape[::-1]);o+=w*np.clip((h-bl)/k,-1,1)
    return .5+.5*o
def clean(r):
    """去雜點，並把各景之間的偏色拉平"""
    md=cv2.medianBlur(r,7);d=np.abs(r.astype('int16')-md).max(2);k=cv2.dilate(((d>30)|(r.max(2)<22)).astype('uint8'),np.ones((3,3),'uint8')).astype(bool);r[k]=md[k]
    f=(r.astype('float32')/255)**2;q=cv2.resize(f,(342,342),interpolation=cv2.INTER_AREA);lo=np.minimum(q,np.percentile(q.reshape(-1,3),85,0));lo=cv2.GaussianBlur(lo.astype('float32'),(0,0),13)
    ref=np.median(lo.reshape(-1,3),0);g=(ref/lo);g=(g/g[...,1:2])**.85*g[...,1:2]**.45;g=cv2.resize(np.clip(g,.4,1.8).astype('float32'),(r.shape[1],r.shape[0]),interpolation=cv2.INTER_CUBIC)
    return (np.sqrt(np.clip(f*g,0,1))*255+.5).astype('uint8')
def build():
    with open('sea.dem','wb') as f:
        for n,z,up,er,sc in(('near',13,2,(320,14,150,8,70,4),((45,.25,12),(120,.3,34),(400,.25,110),(1200,.2,300))),('mid',11,2,(420,26,210,15,110,7),((120,.4,34),(400,.35,110),(1200,.25,300))),('far',9,1,None,((800,1,300),))):
            a=cv2.imread(f'data2/h_{n}.png',-1).astype('float32')/10;m=MPP(z);N=a.shape[0]*up
            if up>1:a=cv2.GaussianBlur(cv2.resize(a,(N,N),interpolation=cv2.INTER_CUBIC),(0,0),1.5)
            m/=up
            if er:
                land=np.clip(a/120,0,1)
                with open('e2.in','wb') as g:np.array([N],'int32').tofile(g);np.array([m],'float32').tofile(g);a.tofile(g)
                subprocess.run(['./ero','e2.in','e2.out',*map(str,er)],check=True);a=a+(np.fromfile('e2.out','float32').reshape(N,N)-a)*land;a=a.astype('float32')
            np.array([N],'int32').tofile(f);np.array([m],'float32').tofile(f);a.tofile(f);ao(a,m,sc).astype('float32').tofile(f)
            t=f'data2/{n}.jpg'
            if n=='near' and os.path.exists(t):
                r=clean(cv2.imread(t)[...,::-1].copy())
                if r.shape[0]!=N:r=cv2.resize(r,(N,N),interpolation=cv2.INTER_CUBIC)
                np.array([1],'int32').tofile(f);np.ascontiguousarray(r).astype('uint8').tofile(f)
            else:np.array([0],'int32').tofile(f)
PK=json.load(open('data2/peaks.json'))
FM=dict(d=dict(w=1600,h=900,fov=56,me=7.4,pit=-4.6,inw=27),p=dict(w=720,h=1280,fov=38,pit=-7.5,inw=27))
CXY=(-10500,1500);AX=(10500,15000)
_u=np.linspace(0,2*math.pi,20001);_p=np.stack([AX[0]*np.cos(_u),AX[1]*np.sin(_u)],1);_s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(_p,axis=0).T))]);PER=_s[-1]
def cam(t,f):
    t%=DUR;u=np.interp(t/DUR*PER,_s,_u);w=2*math.pi*t/DUR
    x=CXY[0]+AX[0]*math.cos(u);y=CXY[1]+AX[1]*math.sin(u);dx,dy=-AX[0]*math.sin(u),AX[1]*math.cos(u);k=AX[0]*AX[1]/(dx*dx+dy*dy)**1.5
    z=5900+380*math.sin(w+.6)+140*math.sin(2*w)
    hd=math.atan2(dx,-dy);yaw=hd+math.radians(f.get('A',42))*math.sin(math.radians(100)-hd);pit=math.radians(f['pit']+1.4*math.sin(w+1))
    roll=math.radians(2.0*k*12000+.5*math.sin(2*w+1))
    F=np.array([math.sin(yaw)*math.cos(pit),-math.cos(yaw)*math.cos(pit),math.sin(pit)]);R=np.array([math.cos(yaw),math.sin(yaw),0]);U=np.cross(R,F);U=U if U[2]>0 else -U
    R2=R*math.cos(roll)-U*math.sin(roll);U2=U*math.cos(roll)+R*math.sin(roll)
    return np.array([x,y,z]),F,R2,U2
def proj(p,t,f):
    O,F,R,U=cam(t,f);d=np.array(p,float)-O;D=float(np.linalg.norm(d));d[2]-=(d[0]**2+d[1]**2)/1.49e7;z=d@F
    if z<=0:return None
    fl=.5/math.tan(math.radians(f['fov'])/2);return d@R/z*fl+.5,.5-(d@U)/z*fl*f['w']/f['h'],D
def lights(f):
    """每座山：進畫面後點亮，離開畫面後才熄，首尾相接"""
    dt=.1;T=np.arange(0,DUR,dt);out={}
    for n,h,x,y in PK:
        q=[proj((x,y,h),t,f) for t in T];vis=np.array([bool(a and -.06<a[0]<1.06 and 0<a[1]<1.08 and a[2]<48000) for a in q]);near=np.array([bool(a and a[2]<29000 and .04<a[0]<.96) for a in q])&vis
        if not near.any():continue
        L=np.zeros(len(T))
        for i in np.flatnonzero(near&~np.roll(near,1)) if not near.all() else []:
            j=i
            while j-i<len(T) and vis[j%len(T)]:L[j%len(T)]=1;j+=1
            for k in range(12):L[(j+k)%len(T)]=1
        if near.all():L[:]=1
        out[n]=(h,x,y,L,T)
    return out
def inten(L,t):
    n=len(L);i=int(t/.1)%n
    if L.all():return 1.
    if not L[i]:return 0.
    k=0
    while L[(i-k-1)%n]:k+=1
    a=k*.1+(t%.1);return (1-math.exp(-a*3.2))*(1+1.3*math.exp(-a*1.7)*(1-math.exp(-a*8)))
PAL=dict(sc=(.44,.60,.88),amb=(.030,.060,.150),zen=(.0010,.0030,.0125),hor=(.0085,.0255,.078),glo=(.016,.030,.060),haz=(.0062,.0175,.052))
MOON=(102,9.5)
COV=.565
_E=[]
def eng():
    if not _E:_E.append(subprocess.Popen(['./r4','sea.dem'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True))
    return _E[0]
def tone(x,sat=.90):
    x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);x=np.clip(x,0,1)**(1/2.2);g=x.mean(2,keepdims=True);return np.clip(g+(x-g)*sat,0,1)
def _moon(n=256):
    y,x=np.mgrid[-1:1:n*1j,-1:1:n*1j].astype('float32');r=np.sqrt(x*x+y*y);g=np.random.default_rng(7);m=np.zeros((n,n),'float32')
    for s,a in((40,1.),(20,.6),(9,.35),(4,.2)):
        q=cv2.GaussianBlur(g.normal(0,1,(n,n)).astype('float32'),(0,0),s);m+=a*q/q.std()
    m=1/(1+np.exp(-(m-.15)*3.2));z=np.sqrt(np.clip(1-r*r,0,1));return (1-.62*m)*(.80+.20*z)*np.clip((1-r)*n/2/1.5,0,1)
_M=None;_ST=None;MOONR=.85
def heaven(c,D,t,f,sun):
    """月亮、星星：固定在天球上，被山擋住"""
    global _M,_ST
    if _M is None:
        _M=_moon();g=np.random.default_rng(3);n=5200;a=g.random(n)*2*math.pi;e=np.arcsin(g.random(n)**1.0);_ST=np.stack([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e),g.random(n)**7*1.0+.035],1)
    h,w=D.shape;O,F,R,U=cam(t+SHUT/2,f);fl=.5/math.tan(math.radians(f['fov'])/2);sky=cv2.GaussianBlur((D<=0).astype('float32'),(0,0),1.0);s=max(w,h)/1600
    z=_ST[:,:3]@F;k=z>.05;S=_ST[k];z=z[k];X=((S[:,:3]@R)/z*fl+.5)*w;Y=h/2-(S[:,:3]@U)/z*fl*w;k=(X>2)&(X<w-3)&(Y>2)&(Y<h-3);m=np.zeros((h,w),'float32')
    for x,y,b,e in zip(X[k],Y[k],S[k,3],S[k,2]):
        r=(.55+.5*b)*max(s,.6);x0,y0=int(x),int(y);yy,xx=np.mgrid[y0-2:y0+3,x0-2:x0+3];b*=min(1,max(0,e-.015)*7)
        if y0-2>=0 and x0-2>=0 and y0+3<=h and x0+3<=w:m[y0-2:y0+3,x0-2:x0+3]+=b*np.exp(-((xx-x)**2+(yy-y)**2)/(2*r*r))
    c+=(m*sky)[...,None]*np.array([.62,.72,.95],'float32')*.55
    a,e=math.radians(sun[0]),math.radians(sun[1]);d=np.array([math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)]);z=d@F
    if z>.1:
        x,y=(d@R/z*fl+.5)*w,h/2-(d@U)/z*fl*w;r=math.radians(MOONR)*fl*w
        yy,xx=np.mgrid[0:h,0:w].astype('float32');q=np.sqrt((xx-x)**2+(yy-y)**2);c+=(np.exp(-q/(r*2.0))*.095+np.exp(-q/(r*9))*.018)[...,None]*np.array([.62,.78,1.],'float32')*(.35+.65*sky[...,None])
        if -r<x<w+r and -r<y<h+r:
            u=(((xx-x)/r+1)*128).astype('float32');v_=(((yy-y)/r+1)*128).astype('float32');c+=(cv2.remap(_M,u,v_,cv2.INTER_LINEAR,borderValue=0)*sky)[...,None]*np.array([.98,.97,.92],'float32')*.95
    return c
def frame(t,f,LG,scale=1.,sm=SM,ex=1.62,tag='0',sun=None):
    sun=sun or (MOON[0],f.get('me',MOON[1]));w,h=int(f['w']*scale)//2*2,int(f['h']*scale)//2*2;P=[0.]*80;P[0]=1;P[2]=230000;P[3],P[4]=sun;P[8]=.7*0+.7;P[10]=1.55e-5;P[11]=2900;P[12]=.24;P[20]=4;P[21]=5;P[22]=11;P[24]=sun[0];P[25]=.34;P[26]=int(round(t*FPS))%997;P[27]=sm
    P[30:40]=[CTOP,430,.0045,.00006,5.05,620,320,COV,0,190000];P[40]=9000;P[42]=.055;P[43],P[44],P[45]=1.5,.5,.62;P[46]=6.5;P[47]=1.1;P[48]=60;P[49]=.006;P[68]=1.5;P[28]=0;P[69]=.0075;P[7]=.62
    for i,n in enumerate(('sc','amb','zen','hor','glo','haz')):P[50+3*i:53+3*i]=PAL[n]
    P[75]=.5/math.tan(math.radians(f['fov'])/2);P[76]=P[77]=.5
    act=[(n,H,x,y,inten(L,t)) for n,(H,x,y,L,_) in LG.items()];act=[a for a in act if a[4]>.002]
    with open(f'/tmp/lp{tag}','w') as o:
        o.write(' '.join('%g'%q for q in P)+'\n')
        for s in range(sm):o.write(' '.join('%.9g'%q for q in np.concatenate(cam(t+(s+.5)/sm*SHUT,f)))+'\n')
    open(f'/tmp/ll{tag}','w').write('\n'.join(f'{x} {y} {I*.46} 1050' for _,_,x,y,I in act))
    E=eng();E.stdin.write(f'/tmp/lp{tag} /tmp/lo{tag} {w} {h} /tmp/ll{tag}\n');E.stdin.flush();assert E.stdout.readline().strip()=='ok'
    A=np.fromfile(f'/tmp/lo{tag}','float32').reshape(h,w,4);c=A[...,:3].copy();D=A[...,3];sp=np.zeros((h,w),'float32');s=max(w,h)/1600
    for n,H,x,y,I in act:
        q=proj((x,y,H+22),t+SHUT/2,f)
        if not q:continue
        X,Y=q[0]*w,q[1]*h;k=int(3*s)+1
        if not(-40<X<w+40 and -40<Y<h+40):continue
        xi,yi=int(np.clip(X,0,w-1)),int(np.clip(Y,0,h-1));d0=D[max(yi-k,0):yi+k+1,max(xi-k,0):xi+k+1];d0=d0[d0>0]
        v=1. if not d0.size else float(np.clip((np.median(d0)/q[2]-.90)/.05,0,1))
        if v<=0:continue
        r=1.15*s*min(1.5,max(.8,13000/q[2]));e=int(6*s)+3
        if X<=-e+1 or Y<=-e+1 or X>=w+e-1 or Y>=h+e-1:continue
        yy,xx=np.mgrid[max(0,int(Y)-e):min(h,int(Y)+e+1),max(0,int(X)-e):min(w,int(X)+e+1)]
        if yy.size:sp[yy[0,0]:yy[-1,0]+1,xx[0,0]:xx[0,-1]+1]+=np.exp(-((xx-X)**2+(yy-Y)**2)/(2*r*r))*I*v*min(1,16000/q[2]+.2)
    q4=cv2.resize(sp,(w//4,h//4),interpolation=cv2.INTER_AREA)
    gl=sp*4+cv2.GaussianBlur(sp,(0,0),4.5*s)*8+cv2.resize(cv2.GaussianBlur(q4,(0,0),5*s),(w,h))*24;c+=gl[...,None]*np.array([1,.62,.27],'float32')*.30
    c=heaven(c,D,t,f,sun)
    b=np.maximum(c-.5,0);b=cv2.resize(cv2.GaussianBlur(cv2.resize(b,(w//4,h//4),interpolation=cv2.INTER_AREA),(0,0),6*s),(w,h));c+=.16*b
    y=tone(c*ex);L_=y.mean(2,keepdims=True);y=y+np.array([-.004,.004,.020])*(1-L_)**3
    yy,xx=np.mgrid[0:h,0:w].astype('float32');y=y*(1-.28*np.clip((xx/w-.5)**2*1.6+(yy/h-.5)**2*1.7,0,1))[...,None]
    y+=np.random.default_rng(int(round(t*FPS))).normal(0,.0035,(h,w,1));return (np.clip(y[...,::-1],0,1)*255+.5).astype('uint8')
if __name__=='__main__':
    print('周長',PER/1000,'km 時速',PER/DUR,'m/s')
    if sys.argv[1]=='build':build()
    if sys.argv[1]=='sheet':
        for k in sys.argv[2]:
            f=FM[k];LG=lights(f);print(k,len(LG),[n for n,v in LG.items() if v[3].all()]);R=[]
            for t in np.arange(8)*6.:R.append(frame(t,f,LG,.5 if k=='d' else .42,4))
            cv2.imwrite(f'/tmp/sheet_{k}.jpg',np.vstack([np.hstack(R[i:i+2]) for i in(0,2,4,6)]) if k=='d' else np.hstack(R))
