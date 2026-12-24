"""捲動鏡頭：一條不中斷的航線。每列＝(進度, x, y, 高, 看向x, 看向y, 看向高)"""
import sys
import sea;from sea import *
KD=[(0,-31500,11500,6000,-7000,9500,3300),(.17,-25500,15200,5000,-15000,13200,3350),(.36,-20600,17600,4500,-16700,13400,3350),(.52,-22500,9500,5200,-13500,-3500,3200),(.68,-15000,1500,5600,-1500,-3500,1900),(.82,3500,3500,4300,30000,-1000,400),(.91,19500,9500,3500,16000,-9000,1500),(1,15500,5500,4700,-9000,1500,2500)]
S_=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def scam(s,f,dp=0):
    K=np.array(KD);T=K[:,0];o=[]
    i=min(max(np.searchsorted(T,s)-1,0),len(T)-2);h=T[i+1]-T[i];u=(s-T[i])/h
    for c in range(1,7):
        y=K[:,c];m=np.gradient(y,T);m[0]*=.35;m[-1]*=.2;o.append((2*u**3-3*u*u+1)*y[i]+(u**3-2*u*u+u)*h*m[i]+(-2*u**3+3*u*u)*y[i+1]+(u**3-u*u)*h*m[i+1])
    O=np.array(o[:3]);d=np.array(o[3:])-O;yaw=math.atan2(d[0],-d[1])+math.radians(f.get('dy',0)*(1-float(S_(.10,.34,s))));pit=math.atan2(d[2],math.hypot(d[0],d[1]))+math.radians(f.get('dp',0))
    F=np.array([math.sin(yaw)*math.cos(pit),-math.cos(yaw)*math.cos(pit),math.sin(pit)]);R=np.array([math.cos(yaw),math.sin(yaw),0]);U=np.cross(R,F);U=U if U[2]>0 else -U
    return O,F,R,U

FS=dict(d=dict(w=1600,h=900,fov=56,dp=4.5,dy=0),p=dict(w=720,h=1280,fov=38,dp=5.5,dy=9.5))
ALL={n:(H,x,y,np.ones(480),None) for n,H,x,y in PK}
FIRST3=['合歡山東峰','奇萊北峰','太魯閣大山']
# 每座山的點亮時刻（捲動進度）：開場只有三盞，飛過去的山跟著亮，最後從左到右整排亮完
def _ig():
    o={};D={n:(H,x,y) for n,H,x,y in PK}
    for n,(H,x,y) in D.items():
        if n in FIRST3:o[n]=-1;continue
        best=None
        for s in np.arange(.02,.80,.01):
            q=proj((x,y,H),s,1.6,None) if 0 else pj(s,(x,y,H))
            if q and abs(q[0]-.5)<.44 and q[2]<21000:best=s+.012;break
        o[n]=best
    rest=sorted([n for n in D if o[n] is None],key=lambda n:-D[n][2]) # 從海上往西看，北在右
    for i,n in enumerate(rest):o[n]=.905+.075*i/max(1,len(rest)-1)
    # 同時亮的錯開
    last=-1
    for n in sorted([n for n in o if 0<o[n]<.85],key=o.get):o[n]=max(o[n],last+.006);last=o[n]
    return o
def pj(s,p):
    O,F,R,U=scam(s,dict(dp=4.5));d=np.array(p,float)-O;z=d@F
    if z<=0:return None
    fl=.5/math.tan(math.radians(28));return d@R/z*fl+.5,.5-(d@U)/z*fl*16/9,float(np.linalg.norm(d))
IG=_ig()
_in=sea.inten
def lset(s):
    o={}
    for n,H,x,y in PK:
        a=(s-IG[n])/.016
        if a>0:o[n]=(H,x,y,min(1.,a)**.6*(1+1.0*math.exp(-a*.9)*min(1,a*2)) if IG[n]>0 else 1.,None)
    return o
def sframe(s,k,scale=1,sm=6):
    sea.inten=lambda L,t:L;sea.cam=lambda t,f:scam(s,f);r=sea.frame(0,FS[k],lset(s),scale,sm,1.62,'s');sea.inten=_in;return r
def iframe(t,k,scale=1,sm=6):
    """待機：在起點附近緩慢漂移，8 秒一個循環"""
    sea.inten=lambda L,t:L;sea.cam=lambda q,f:scam(.012*(1-math.cos(2*math.pi*(q)/8)),f);r=sea.frame(t,FS[k],lset(0),scale,sm,1.62,'s');sea.inten=_in;return r
