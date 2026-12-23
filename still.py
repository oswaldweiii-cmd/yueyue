import sys;sys.argv=['x','n']
import loop;from loop import *
NIGHT=dict(sc=(.34,.46,.74),amb=(.040,.068,.145),zen=(.0045,.0105,.030),hor=(.026,.045,.095),glo=(.02,.02,.03),haz=(.020,.036,.078))
FIRST=dict(sc=(6.2,2.75,1.25),amb=(.215,.285,.52),zen=(.036,.075,.20),hor=(.33,.25,.30),glo=(1.3,.55,.24),haz=(.150,.165,.28))
DAY=dict(sc=(7.0,4.6,2.7),amb=(.33,.46,.82),zen=(.050,.14,.40),hor=(.52,.47,.50),glo=(1.1,.62,.32),haz=(.25,.30,.44))
def fixed(O,tgt,roll=0,dp=0,dy=0):
    d=np.array(tgt,float)-np.array(O,float);yaw=math.atan2(d[0],-d[1])+math.radians(dy);pit=math.atan2(d[2],math.hypot(d[0],d[1]))+math.radians(dp)
    F=np.array([math.sin(yaw)*math.cos(pit),-math.cos(yaw)*math.cos(pit),math.sin(pit)]);R=np.array([math.cos(yaw),math.sin(yaw),0]);U=np.cross(R,F);U=U if U[2]>0 else -U
    return np.array(O,float),F,R,U
def still(c,pal,w,h,fov,sun,ex,sm=6,LG={},scale=1,top=2150):
    loop.CTOP=top;loop.cam=lambda t,f:c;loop.PAL=pal;return frame(0,dict(w=w,h=h,fov=fov,pit=0,inw=0),LG,scale,sm,ex,'s',sun)
