import sys,subprocess
i=int(sys.argv[1]);sys.argv=['x','n']
from loop import *
import time
build();N=int(DUR*FPS);t0=time.time()
for k in 'dp':
    f=FM[k];LG=lights(f);a=(1296 if i<9 else 1584)+16*(i%9);b=a+16;name=f'{k}_{9 if i<9 else 11:02d}_{i%9}'
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f"{f['w']}x{f['h']}",'-r',str(FPS),'-i','-','-c:v','libx264','-crf','9','-preset','fast','-bf','0','-pix_fmt','yuv420p',f'out/{name}.mp4'],stdin=subprocess.PIPE)
    for j in range(a,b):
        p.stdin.write(frame(j/FPS,f,LG).tobytes())
        if (j-a)%20==0:print(k,j,round(time.time()-t0),'s',flush=True)
    p.stdin.close();assert p.wait()==0
