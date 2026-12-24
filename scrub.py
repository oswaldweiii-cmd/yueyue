"""捲動鏡頭：一條不中斷的航線。每列＝(進度, x, y, 高, 看向x, 看向y, 看向高)"""
import sys
import sea;from sea import *
KD=[(0,-31500,11500,6000,-7000,9500,3300),(.17,-25500,15200,5000,-15000,13200,3350),(.36,-20600,17600,4500,-16700,13400,3350),(.52,-22500,9500,5200,-13500,-3500,3200),(.68,-15000,1500,5600,-1500,-3500,1900),(.82,3500,3500,4300,30000,-1000,400),(.91,19500,9500,3500,16000,-9000,1500),(1,33500,6500,3700,-9000,1500,2500)]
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
def sframe(s,k,scale=1,sm=6):
    sea.cam=lambda t,f:scam(s+(t-0)*0,f);return sea.frame(0,FS[k],ALL,scale,sm,1.62,'s')
def iframe(t,k,scale=1,sm=6):
    """待機：在起點附近緩慢漂移，8 秒一個循環"""
    sea.cam=lambda q,f:scam(.012*(1-math.cos(2*math.pi*(q)/8)),f);return sea.frame(t,FS[k],ALL,scale,sm,1.62,'s')
