import sys,subprocess,time,json
i,n=int(sys.argv[1]),int(sys.argv[2])
import film6;from film6 import *
import loop
loop.build();t0=time.time();N=int(D5*FPS);OF=dict(p=25.5,d=25.5);V={}
for k in 'pd':
    f=FM5[k];w,h=f['w']*2,f['h'];p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-r','60','-i','-','-c:v','libx264','-crf','8','-preset','fast','-bf','0','-pix_fmt','yuv420p',f'out/{k}_{i:02d}.mp4'],stdin=subprocess.PIPE)
    for j in range(N*i//n,N*(i+1)//n):
        t=(j/FPS+OF[k])%D5;c,a,b,D=layers(t,f);q=pack(c,a,b);p.stdin.write(q.tobytes())
        if j%6==0:V[f'{k}{j//6}']=[x for x,z in enumerate(vis(t,f,D)) if z]
        if j==0:cv2.imwrite(f'out/{k}-0.png',q)
        if j%20==0:print(k,j,round(time.time()-t0),flush=True)
    p.stdin.close();assert p.wait()==0
json.dump(V,open(f'out/v_{i:02d}.json','w'))
