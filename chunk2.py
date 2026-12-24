import sys,subprocess,time
i,n=int(sys.argv[1]),int(sys.argv[2]);sys.argv=['x','n']
import sea;from sea import *
import scrub
OFF=34.5
build();t0=time.time();orig=sea.cam
def enc(name,f,fps):return subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f"{f['w']}x{f['h']}",'-r',str(fps),'-i','-','-c:v','libx264','-crf','9','-preset','fast','-bf','0','-pix_fmt','yuv420p',f'out/{name}_{i:02d}.mp4'],stdin=subprocess.PIPE)
for k in 'dp':
    f=scrub.FS[k]
    N=300;p=enc('s'+k,f,30);sea.SHUT=1e-9
    for j in range(N*i//n,N*(i+1)//n):p.stdin.write(scrub.sframe(j/(N-1),k).tobytes())
    p.stdin.close();assert p.wait()==0
    N=240;p=enc('i'+k,f,30);sea.SHUT=1/60
    for j in range(N*i//n,N*(i+1)//n):p.stdin.write(scrub.iframe(j/30,k).tobytes())
    p.stdin.close();assert p.wait()==0;print(k,'scrub',round(time.time()-t0),flush=True)
sea.cam=orig;sea.SHUT=1/60*.8;N=int(DUR*FPS)
for k in 'dp':
    f=FM[k];LG=lights(f);p=enc('l'+k,f,60);a,b=N*i//n,N*(i+1)//n
    for j in range(a,b):
        p.stdin.write(frame(j/FPS+OFF,f,LG).tobytes())
        if (j-a)%20==0:print(k,j,round(time.time()-t0),'s',flush=True)
    p.stdin.close();assert p.wait()==0
