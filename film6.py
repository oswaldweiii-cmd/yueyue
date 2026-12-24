"""首頁互動飛行：一次算出三層——夜色（彩色）、山頂燈光（灰階）、側面月光（灰階）"""
import sys,subprocess;_a=sys.argv[:];sys.argv=['x','n']
import sea;from sea import *
EX=1.62
FM5=dict(d=dict(w=1600,h=900,fov=56,me=7.4,pit=-4.6),p=dict(w=720,h=1280,fov=38,pit=-7.5))
_e=[]
def eng5():
    if not _e:_e.append(subprocess.Popen(['./r6','loop.dem'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,env=dict(os.environ,CITY='city.txt')))
    return _e[0]
PK=json.load(open('data/peaks.json'));sea.PK=PK
MOON=(149.6,9.5);CTOP=2420;COV=.47
ALLP=[(x,y,h) for n,h,x,y in PK]
def layers(t,f,scale=1.,sm=SM,tag='5'):
    sun=(MOON[0],f.get('me',MOON[1]));w,h=int(f['w']*scale)//2*2,int(f['h']*scale)//2*2;P=[0.]*80;P[0]=1;P[2]=230000;P[3],P[4]=sun;P[8]=.7;P[10]=1.55e-5;P[11]=2900;P[12]=.24;P[20]=4;P[21]=5;P[22]=11;P[24]=sun[0];P[25]=.34;P[26]=int(round(t*FPS))%997;P[27]=sm
    P[30:40]=[CTOP,430,.0045,.00006,5.05,620,320,COV,0,190000];P[40]=9000;P[42]=.055;P[43],P[44],P[45]=1.5,.5,.62;P[46]=6.5;P[47]=1.1;P[48]=60;P[49]=.006;P[68]=1.5;P[69]=.0075;P[7]=.62
    for i,n in enumerate(('sc','amb','zen','hor','glo','haz')):P[50+3*i:53+3*i]=PAL[n]
    P[68]=1.5;P[75]=.5/math.tan(math.radians(f['fov'])/2);P[76]=P[77]=.5
    O,F,R,U=cam(t+SHUT/2,f);m=-R*.80+U*.52-F*.30;P[70:73]=list(m/np.linalg.norm(m))
    with open(f'/tmp/lp{tag}','w') as o:
        o.write(' '.join('%g'%q for q in P)+'\n')
        for s in range(sm):o.write(' '.join('%.9g'%q for q in np.concatenate(cam(t+(s+.5)/sm*SHUT,f)))+'\n')
    open(f'/tmp/ll{tag}','w').write('\n'.join(f'{x} {y} .46 1050' for x,y,_ in ALLP))
    E=eng5();E.stdin.write(f'/tmp/lp{tag} /tmp/lo{tag} {w} {h} /tmp/ll{tag}\n');E.stdin.flush();assert E.stdout.readline().strip()=='ok'
    A=np.fromfile(f'/tmp/lo{tag}','float32').reshape(h,w,6);c=A[...,:3].copy();D=A[...,3]
    c=heaven(c,D,t,f,sun);s=max(w,h)/1600
    b=np.maximum(c-.5,0);b=cv2.resize(cv2.GaussianBlur(cv2.resize(b,(w//4,h//4),interpolation=cv2.INTER_AREA),(0,0),6*s),(w,h));c+=.16*b
    y=tone(c*EX);L_=y.mean(2,keepdims=True);y=y+np.array([-.004,.004,.020])*(1-L_)**3
    yy,xx=np.mgrid[0:h,0:w].astype('float32');y=y*(1-.28*np.clip((xx/w-.5)**2*1.6+(yy/h-.5)**2*1.7,0,1))[...,None]
    y+=np.random.default_rng(int(round(t*FPS))).normal(0,.003,(h,w,1))
    q=lambda a,k:(np.clip(a*EX/k,0,1)**(1/2.2)*255+.5).astype('uint8')
    return (np.clip(y[...,::-1],0,1)*255+.5).astype('uint8'),q(A[...,4],LK),q(A[...,5],RK),D
LK,RK=.8,.12
def vis(t,f,D):
    """這一刻每座山：看得到＝1"""
    h,w=D.shape;o=[]
    for n,H,x,y in PK:
        q=proj((x,y,H+22),t+SHUT/2,f);v=0
        if q and -.02<q[0]<1.02 and -.02<q[1]<1.02 and q[2]<34000:
            X,Y=int(np.clip(q[0]*w,0,w-1)),int(np.clip(q[1]*h,0,h-1));k=max(2,int(4*w/1600));d=D[max(Y-k,0):Y+k+1,max(X-k,0):X+k+1];d=d[d>0];v=int(not d.size or np.percentile(d,80)/q[2]>.93)
        o.append(v)
    return o
def pack(c,a,b):
    """並排：左＝彩色，右上＝燈光、右下＝月光（各壓一半高）"""
    h,w=a.shape;r=np.vstack([cv2.resize(x,(w,h//2),interpolation=cv2.INTER_AREA) for x in(a,b)]);return np.hstack([c,cv2.merge([r]*3)])
# ---- 航線三：從阿里山那側飛向玉山主峰，縱谷燈火和太平洋在後面 ----
D5=28.
FM5=dict(d=dict(w=1600,h=900,fov=54,me=8.6,pit=-1.6,yo=-5.),p=dict(w=864,h=1536,fov=40,me=8.2,pit=-4.2,yo=-1.5))
def cam5(t,f):
    w=2*math.pi*(t%D5)/D5;c,s=math.cos(w),math.sin(w)
    g=5000*s;l=2100*c;x=-9700+.40*g-.917*l;y=-11200+.917*g+.40*l;z=4420-560*math.cos(w-.12)
    yaw=math.radians(47+f['yo'])+.68*math.atan2(-4360-x,y+400);pit=math.radians(f['pit']-2.3*(1-math.cos(w-.12)));roll=math.radians(-1.3*math.sin(w+.6))
    F=np.array([math.sin(yaw)*math.cos(pit),-math.cos(yaw)*math.cos(pit),math.sin(pit)]);R=np.array([math.cos(yaw),math.sin(yaw),0]);U=np.cross(R,F);U=U if U[2]>0 else -U
    return np.array([x,y,z]),F,R*math.cos(roll)-U*math.sin(roll),U*math.cos(roll)+R*math.sin(roll)
sea.cam=cam5;cam=cam5
