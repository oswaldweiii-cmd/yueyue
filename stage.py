"""互動舞台：同一個鏡頭，全暗／全亮兩張＋深度，座標另存"""
import sys;sys.argv=['x','n']
import sea,json;from sea import *
CAM=dict(d=dict(w=1920,h=1080,fov=56,me=8.2,O=(-30000,10000,5050),yaw=88,pit=-3.6),p=dict(w=900,h=1600,fov=38,me=8.8,O=(-28400,8700,4850),yaw=108,pit=-5.4))
def mk(f):
    yw,pt=math.radians(f['yaw']),math.radians(f['pit']);F=np.array([math.sin(yw)*math.cos(pt),-math.cos(yw)*math.cos(pt),math.sin(pt)]);R=np.array([math.cos(yw),math.sin(yw),0]);U=np.cross(R,F);U=U if U[2]>0 else -U
    return lambda t,g:(np.array(f['O'],float),F,R,U)
def go(sc=1,sm=6,out='/tmp/st'):
    sea.SHUT=1e-9;sea.inten=lambda L,t:L;J={}
    for k,f in CAM.items():
        sea.cam=mk(f);A={}
        a=frame(0,f,{},sc,sm);D=np.fromfile('/tmp/lo0','float32').reshape(a.shape[0],a.shape[1],4)[...,3]
        for n,h,x,y in PK:
            q=proj((x,y,h),0,f)
            if not q or not(.02<q[0]<.98 and .3<q[1]<.97) or q[2]>34000:continue
            X,Y=int(q[0]*a.shape[1]),int(q[1]*a.shape[0]);r=max(3,int(5*sc));d0=D[max(0,Y-r):Y+r+1,max(0,X-r):X+r+1];d0=d0[d0>0]
            A[n]=dict(x=round(q[0],4),y=round(q[1],4),km=round(q[2]/1000,1),h=round(h),vis=bool(not d0.size or np.percentile(d0,80)/q[2]>.93));A[n]['_']=(h,x,y)
        L={n:(*v.pop('_'),1.,None) for n,v in A.items() if v['vis']};A={n:v for n,v in A.items() if v['vis']}
        b=frame(0,f,L,sc,sm);cv2.imwrite(f'{out}-{k}0.png',a);cv2.imwrite(f'{out}-{k}1.png',b);np.save(f'{out}-{k}.npy',D);J[k]=A;print(k,[(n,v['x'],v['y'],v['km']) for n,v in A.items()])
    json.dump(J,open(out+'.json','w'),ensure_ascii=False)
if __name__=='__main__':go(*( [float(sys.argv[2]),2] if len(sys.argv)>2 else []))
