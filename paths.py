import json,heapq,math,numpy as np
t=json.load(open('/home/claude/yueyue/trails.json'));N=np.array(t['nodes']).reshape(-1,3).astype(float);N[:,:2]/=1e5
A={};d=lambda a,b:math.hypot((N[a,0]-N[b,0])*110800,(N[a,1]-N[b,1])*102100)
def e(a,b):
    w=d(a,b);A.setdefault(a,[]).append((b,w));A.setdefault(b,[]).append((a,w))
for a,b in t['links']:e(a,b)
for l in t['lines']:
    for a,b in zip(l['ids'],l['ids'][1:]):e(a,b)
g=int(np.argmin(((N[:,0]-23.47)*110.8)**2+((N[:,1]-120.9573)*102.1)**2));print('頂',N[g])
D={g:0};P={};Q=[(0,g)]
while Q:
    w,u=heapq.heappop(Q)
    if w>D[u] or w>16000:continue
    for v,k in A.get(u,[]):
        if w+k<D.get(v,1e18):D[v]=w+k;P[v]=u;heapq.heappush(Q,(w+k,v))
c=min(D,key=lambda u:math.hypot((N[u,0]-23.4757)*110.8,(N[u,1]-120.8999)*102.1));r=[c]
while r[-1]!=g:r.append(P[r[-1]])
r=N[r];print(len(r),D[c]/1000,'km',r[0])
for h in t['huts']:
    if '排雲' in h[0]:n=N[h[1]];i=int(np.argmin((r[:,0]-n[0])**2+(r[:,1]-n[1])**2));print(h,n,i,r[i])
k=math.cos(math.radians(23.47))*6378137;my=lambda la:math.asinh(math.tan(math.radians(la)))
json.dump([[math.radians(b-121)*k,-(my(a)-my(23.47))*k,z] for a,b,z in r],open('data/path_yu.json','w'))
