import sys;sys.argv=['x','n']
import os,sea,scrub;from scrub import *
o=sea.cam;sea.SHUT=1e-9;B='/home/claude/lab/v3/a/'
for k in 'dp':
    os.makedirs(B+'s'+k,exist_ok=True)
    for j in range(0,300,12):cv2.imwrite(f'{B}s{k}/{j+1:03d}.webp',sframe(j/299,k,.6,2),[cv2.IMWRITE_WEBP_QUALITY,72])
    cv2.imwrite(f'{B}s{k}/300.webp',sframe(1,k,.6,2),[cv2.IMWRITE_WEBP_QUALITY,72])
    sea.cam=o;f=FM[k];LG=lights(f)
    for t in(0,36,41):cv2.imwrite(f'{B}l{k}{t}.webp',frame(t,f,LG,1 if t==36 else .6,4),[cv2.IMWRITE_WEBP_QUALITY,84])
    im=sframe(0,k,1,6);cv2.imwrite(f'{B}hero-{k}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,86]);im=sframe(1,k,1,6);cv2.imwrite(f'{B}end-{k}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,86])
# 山的位置（起點畫面）給可點的燈
import json;P={}
for k in 'dp':
    f=FS[k];sea.cam=lambda t,f:scam(t,f);q={n:proj((x,y,H+22),0,f) for n,H,x,y in PK};P[k]={n:[round(a[0],4),round(a[1],4)] for n,a in q.items() if a and .03<a[0]<.97 and .3<a[1]<.98 and a[2]<34000}
json.dump(P,open('/home/claude/lab/v3/lights.json','w'),ensure_ascii=False);print({k:len(v) for k,v in P.items()},P['p'])
