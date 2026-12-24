import sys;sys.argv=['x','n']
import sea,scrub;from scrub import *
o=sea.cam;B='/home/claude/lab/v3/a/';W=[cv2.IMWRITE_WEBP_QUALITY,86]
for k in 'dp':
    sea.SHUT=1e-9
    cv2.imwrite(f'{B}hero-{k}.webp',sframe(0,k),W);cv2.imwrite(f'{B}end-{k}.webp',sframe(1,k),W);cv2.imwrite(f'{B}mid-{k}.webp',sframe(.5,k),W)
    for j in range(0,300,12):cv2.imwrite(f'{B}s{k}/{j+1:03d}.webp',sframe(j/299,k,.6,2),[cv2.IMWRITE_WEBP_QUALITY,72])
    cv2.imwrite(f'{B}s{k}/300.webp',sframe(1,k,.6,2),W)
    sea.cam=o;sea.SHUT=1/60*.8;f=FM[k];cv2.imwrite(f'{B}loop-{k}.webp',frame(34.5,f,lights(f)),W)
print('ok')
