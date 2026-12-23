from still import *
import os
Y=(-4360,0,3952);O='/home/claude/lab/lp/intro/';J={}
def az(a,d,z):a=math.radians(a);return (Y[0]+math.sin(a)*d,Y[1]-math.cos(a)*d,z)
T=json.load(open('data/path_yu.json'));FR={'玉山':'小安','秀姑巒山':'阿哲','雲峰':'Mei'}
def sv(n,im,stars=False):
    if stars:
        h,w=im.shape[:2];y=im.astype('float32')/255;hz=int(h*stars);r=np.random.default_rng(4);m=np.zeros((h,w),'float32')
        for _ in range(int(w*hz/1700)):m[int(r.random()**1.2*hz),r.integers(0,w-1)]=r.random()**5*1.2+.08
        m=np.maximum(cv2.GaussianBlur(m,(0,0),.7)*2,cv2.GaussianBlur(m,(0,0),2)*1.1)*np.clip(1-np.arange(h)[:,None]/hz,0,1)**.5;im=(np.clip(y+m[...,None],0,1)*255).astype('uint8')
    cv2.imwrite(f'/tmp/S_{n}.png',im);print(n,flush=True)
for k,w,h in(('p',900,1600),('d',1920,1080)):
    P=k=='p'
    c=fixed(az(8,9500,4300),(Y[0],Y[1],3400),dp=3.5 if P else .2,dy=0 if P else -9);fov=29 if P else 46;hz=.47 if P else .27;K=dict(top=3050)
    sv('yu0-'+k,still(c,NIGHT,w,h,fov,(300,34),1.7,**K),hz)
    sv('yu1-'+k,still(c,FIRST,w,h,fov,(92,3.2),1.08,**K))
    sv('yu2-'+k,still(c,DAY,w,h,fov,(86,11),.95,**K))
    c=fixed(az(262,10500,5900),(Y[0]-1200,Y[1]+200,3000),dp=4) if P else fixed(az(222,10000,5900),(Y[0]-1500,Y[1],3000),dp=1,dy=-8);fov=30 if P else 50
    sv('xue-'+k,still(c,FIRST,w,h,fov,(118,9),1.2,top=2500));f=dict(w=w,h=h,fov=fov)
    J['xue_'+k]=[[round(v*s,1) for v,s in zip(proj((x,y,z+12),0,f)[:2],(w,h))] for x,y,z in T]
    c=fixed((-7500,24000,7600),(-1000,-1500,1500),dp=5.5 if P else 3,dy=2 if P else -4);fov=38 if P else 56
    LG={n:(H,x,y,np.ones(480),None) for n,H,x,y in PK if n in FR}
    sv('fr-'+k,still(c,{**PAL,'sc':(1.2,.95,.9)},w,h,fov,(105,12),1.4,LG=LG,top=2300));f=dict(w=w,h=h,fov=fov)
    J['fr_'+k]={n:[round(v*s,1) for v,s in zip(proj((v_[1],v_[2],v_[0]),0,f)[:2],(w,h))] for n,v_ in LG.items()}
json.dump(J,open('proj2.json','w'),ensure_ascii=False);print(J['fr_p'],J['fr_d'])
