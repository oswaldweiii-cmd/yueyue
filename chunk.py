import sys,subprocess
i,n=int(sys.argv[1]),int(sys.argv[2]);sys.argv=['x','n']
from loop import *
import time
build();N=int(DUR*FPS);t0=time.time()
for k in 'dp':
    f=FM[k];LG=lights(f);a,b=N*i//n,N*(i+1)//n
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f"{f['w']}x{f['h']}",'-r',str(FPS),'-i','-','-c:v','libx264','-crf','9','-preset','fast','-bf','0','-pix_fmt','yuv420p',f'out/{k}_{i:02d}.mp4'],stdin=subprocess.PIPE)
    for j in range(a,b):
        p.stdin.write(frame(j/FPS,f,LG).tobytes())
        if (j-a)%20==0:print(k,j,round(time.time()-t0),'s',flush=True)
    p.stdin.close();assert p.wait()==0
