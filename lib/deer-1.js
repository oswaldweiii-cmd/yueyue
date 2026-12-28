// 月岳小水鹿：全部用數學曲面（SDF）長出來的模型，沒有用任何現成素材。檔名的數字：內容改了就加一，手機才會抓新的
import * as THREE from './three-0.170.0.js';
const {sin,cos,abs,max,min,sqrt,PI,floor,pow,exp}=Math;
export const lerp=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25};
const ell=(x,y,z,cx,cy,cz,rx,ry,rz)=>{x-=cx;y-=cy;z-=cz;const a=sqrt((x/rx)**2+(y/ry)**2+(z/rz)**2),b=sqrt((x/rx/rx)**2+(y/ry/ry)**2+(z/rz/rz)**2);return b<1e-6?-min(rx,ry,rz):a*(a-1)/b};
const cone=(x,y,z,a,b,ra,rb)=>{const vx=b[0]-a[0],vy=b[1]-a[1],vz=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2];const h=clamp((px*vx+py*vy+pz*vz)/(vx*vx+vy*vy+vz*vz));return sqrt((px-vx*h)**2+(py-vy*h)**2+(pz-vz*h)**2)-lerp(ra,rb,h)};

/* 曲面轉網格（surface nets），法線直接取曲面梯度，所以表面很滑順 */
function mesh(f,lo,hi,step,paint){
  const n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/step)+1),[nx,ny,nz]=n,v=new Float32Array(nx*ny*nz);
  let q=0;for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)v[q++]=f(lo[0]+i*step,lo[1]+j*step,lo[2]+k*step);
  const id=new Int32Array(nx*ny*nz).fill(-1),P=[],N=[],C=[],L=[],I=[],at=(i,j,k)=>i+nx*(j+ny*k);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    let m=0;const c=[];for(let b=0;b<8;b++){const d=v[at(i+(b&1),j+(b>>1&1),k+(b>>2))];c.push(d);if(d<0)m|=1<<b}
    if(!m||m===255)continue;let sx=0,sy=0,sz=0,s=0;
    for(let a=0;a<8;a++)for(const e of[1,2,4]){if(a&e)continue;const b=a|e;if((c[a]<0)===(c[b]<0))continue;const t=c[a]/(c[a]-c[b]);sx+=(a&1)+(e===1?t:0);sy+=(a>>1&1)+(e===2?t:0);sz+=(a>>2)+(e===4?t:0);s++}
    const x=lo[0]+(i+sx/s)*step,y=lo[1]+(j+sy/s)*step,z=lo[2]+(k+sz/s)*step,h=step*.5;
    let gx=f(x+h,y,z)-f(x-h,y,z),gy=f(x,y+h,z)-f(x,y-h,z),gz=f(x,y,z+h)-f(x,y,z-h);const l=sqrt(gx*gx+gy*gy+gz*gz)||1;gx/=l;gy/=l;gz/=l;
    const d=f(x,y,z);id[at(i,j,k)]=P.length/3;P.push(x-gx*d,y-gy*d,z-gz*d);N.push(gx,gy,gz);const p=paint(x,y,z,gx,gy,gz);C.push(p[0],p[1],p[2]);L.push(p[3])}
  const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;fl?I.push(a,c,b,a,d,c):I.push(a,b,c,a,c,d)};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const o=v[at(i,j,k)]<0;
    if(o!==(v[at(i+1,j,k)]<0))quad(id[at(i,j-1,k-1)],id[at(i,j,k-1)],id[at(i,j,k)],id[at(i,j-1,k)],!o);
    if(o!==(v[at(i,j+1,k)]<0))quad(id[at(i-1,j,k-1)],id[at(i-1,j,k)],id[at(i,j,k)],id[at(i,j,k-1)],!o);
    if(o!==(v[at(i,j,k+1)]<0))quad(id[at(i-1,j-1,k)],id[at(i,j-1,k)],id[at(i,j,k)],id[at(i-1,j,k)],!o)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('fl',new THREE.Float32BufferAttribute(L,1));g.setIndex(I);return g}

const col=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]},mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const CREAM=col('#f3dcc0'),PINK=col('#e88f86'),DARK=col('#33231f'),INNER=col('#e9b7a3'),COAT0=col('#b98160'),COATM=col('#a06448'),COAT1=col('#5f463f'),RUFF0=col('#dcb48f'),RUFF1=col('#cdbfb4');

/* 毛：同一張網格往外疊很多層，每層只留下毛尖 */
function furTex(){const S=256,d=new Uint8Array(S*S*4),cell=8,R=(a,b,c)=>{const x=sin(a*127.1+b*311.7+c*74.7)*43758.5453;return x-floor(x)},M=S/cell;
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){let best=0,tone=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const a=(floor(x/cell)+i+M)%M,b=(floor(y/cell)+j+M)%M,cx=(floor(x/cell)+i+.15+.7*R(a,b,1))*cell,cy=(floor(y/cell)+j+.15+.7*R(a,b,2))*cell,h=(.55+.45*R(a,b,3))*max(0,1-sqrt((x-cx)**2+(y-cy)**2)/(cell*.72));if(h>best){best=h;tone=R(a,b,4)}}const q=(y*S+x)*4;d[q]=best*255;d[q+1]=tone*255;d[q+3]=255}
  const t=new THREE.DataTexture(d,S,S);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
export const U={moon:{value:new THREE.Vector3(-.45,.75,.62).normalize()},time:{value:0},glow:{value:0},fur:{value:null},sunc:{value:new THREE.Vector3(1,1,1)},ambc:{value:new THREE.Vector3(1,1,1)},rimk:{value:1},haze:{value:new THREE.Vector4(0,0,0,0)}};
const VS=`attribute vec3 color;attribute float fl;uniform float shell,flen;uniform float time;varying vec3 vN,vC,vP,vO,vW;varying float vF;
void main(){vN=normalize(mat3(modelMatrix)*normal);vC=color;vO=position;vP=normal;vF=fl;float L=fl*flen;vec3 p=position+normal*L*shell;
vec4 w=modelMatrix*vec4(p,1.);w.y-=L*shell*shell*.42;w.x+=sin(time*1.3+w.y*5.+w.z*3.)*L*shell*shell*.07;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS=`uniform float shell,glow,star,time,dens,sheen,tip,mark;float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}uniform vec3 moon,sunc,ambc;uniform float rimk;uniform vec4 haze;uniform sampler2D fur;varying vec3 vN,vC,vP,vO,vW;varying float vF;
void main(){vec3 a=abs(vP);vec2 uv=a.x>a.y&&a.x>a.z?vO.zy:a.y>a.z?vO.xz:vO.xy;vec4 t=texture2D(fur,uv*dens);
if(shell>0.&&(t.r<shell*.93||vF<.004))discard;
vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float w=clamp((dot(n,moon)+.55)/1.55,0.,1.);w=w*w*(3.-2.*w);
vec3 c=vC*(1.+(t.g-.5)*mix(.16,.46,tip))*mix(mix(sheen>.01?.80:.64,.50,tip),1.10,shell);c=mix(c,vec3(.80,.82,.90),tip*.40*smoothstep(.55,1.,shell)*step(.45,t.g)*smoothstep(-.3,.5,n.y));
vec3 amb=mix(vec3(.16,.17,.27),vec3(.36,.42,.62),n.y*.5+.5)*ambc;
vec3 l=c*(amb+vec3(1.18,1.06,.92)*sunc*w);
l+=c*vec3(.95,.62,.28)*glow*clamp(n.y*.6+.5,0.,1.)*.35;
float rim=pow(1.-clamp(dot(n,v),0.,1.),2.6);l+=rimk*rim*vec3(.50,.62,.92)*(.30+.55*shell)*clamp(n.y*.6+.62,0.,1.);
l+=sheen*vec3(1.,.86,.70)*c*pow(max(0.,1.-abs(dot(n,normalize(moon+v))-.86)*4.),2.)*1.1;
if(mark>0.&&vO.z>0.){vec2 m=vO.xy-vec2(0.,.205);float o=length(m)-.062,k=length(m-vec2(.030,.020))-.052,d=max(o,-k);float a3=smoothstep(.007,-.007,d+(t.g-.5)*.012);l=mix(l,mark>.9?vec3(1.9,1.45,.72)*(.92+.08*sin(time*1.4)):vec3(.95,.80,.66)*(amb+vec3(1.,.9,.8)*w)*(.55+.6*t.g)*mix(.7,1.05,shell),a3*.72);if(mark>.9)l+=vec3(1.,.70,.30)*exp(-max(d,0.)*46.)*.30;}
if(star>0.){vec2 q=vec2(vO.z/.088,atan(vO.y+.04,abs(vO.x))/.30),id=floor(q);float side=vO.x>0.?0.:37.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c2=id+vec2(float(i),float(j));float h=hs(c2+side);if(h>.62)continue;vec2 d=q-c2-vec2(.2+.6*hs(c2+3.1+side),.2+.6*hs(c2+7.7+side));float s=mix(.05,.17,h*h*2.6),r2=dot(d,d)/(s*s);float tw=.72+.28*sin(time*(1.+h*3.)+h*40.);
float a2=(exp(-r2*1.6)*1.5+exp(-r2*.16)*.20+(exp(-abs(d.x)/s*5.)*exp(-d.y*d.y/(s*s)*.5)+exp(-abs(d.y)/s*5.)*exp(-d.x*d.x/(s*s)*.5))*.4)*tw;l+=vec3(1.7,1.22,.55)*a2*star*smoothstep(-.10,.06,vO.y)*smoothstep(.40,.22,vO.z*step(0.,vP.z)*vP.z);}}
if(haze.a>0.){float y=dot(l,vec3(.3,.59,.11));l=mix(vec3(y),l,1.-haze.a*.9);l=mix(l,haze.rgb,haze.a);}
gl_FragColor=vec4(l,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const EYEF=`varying vec3 vL;uniform float side,age,gold,time;void main(){vec3 n=normalize(vL);float r=length(n.xy);
vec3 c=mix(vec3(.055,.028,.022),vec3(.012,.008,.012),smoothstep(-.5,.45,n.y));
vec3 iris=mix(mix(vec3(.30,.14,.07),vec3(.62,.29,.08),age),vec3(.86,.48,.13),gold);c+=iris*smoothstep(mix(.0,.45,age),-.95,n.y)*smoothstep(1.02,.55,r)*mix(.30,.85,age);c=mix(c,vec3(.010,.007,.012),age*smoothstep(.50,.36,length(n.xy*vec2(1.,.86)))*.9);
float h=1.-smoothstep(.22,.29,length((n.xy-vec2(-.28,.36))*vec2(1.,.92)));float s=1.-smoothstep(.10,.145,length(n.xy-vec2(.36,-.34)));float k=1.-smoothstep(.05,.09,length(n.xy-vec2(.10,.52)));
if(gold>0.){vec2 p=n.xy-vec2(-.20,.26);float st=exp(-abs(p.x)*17.)*exp(-p.y*p.y*9.)+exp(-abs(p.y)*17.)*exp(-p.x*p.x*9.);c+=vec3(1.,.92,.70)*st*1.25*(.85+.15*sin(time*2.));h*=0.;}h*=mix(1.,.8,age);c=mix(c,vec3(1.,.985,.95),h);c=mix(c,vec3(.80,.88,1.),s*.35);c=mix(c,vec3(.9,.94,1.),k*0.);
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`;
const EYEV=`varying vec3 vL;void main(){vL=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

/* 爬了幾座 → 長大。每個階段之間慢慢長，到了門檻再一口氣變身 */
export const STAGE=[[0,'剛出生',''],[1,'冒角了','冒出一對毛茸茸的小角'],[12,'長腿少年','腿抽長，斑點退掉，毛變得滑亮'],[30,'分岔','絨毛褪去變硬角，脖子長出鬃毛'],[60,'大公鹿','胸膛變厚，額頭浮出月牙'],[100,'滿天星','月牙亮起，斑點變成星星']];
export const stageAt=n=>STAGE.filter(s=>n>=s[0]).length-1,stageOf=n=>STAGE[stageAt(n)][1];
const KEY=[0,1,12,30,60,100];
/* a 是 [剛出生, 長腿少年, 分岔, 大公鹿, 滿天星]；冒角了和剛出生同體型 */
const at=(a,n)=>{const A=[a[0],a[0],...a.slice(1)],i=stageAt(n);if(i>=5)return A[5];const t=(n-KEY[i])/(KEY[i+1]-KEY[i]);return lerp(A[i],A[i+1],t*.4)};
export const grow=n=>at([0,.35,.6,.82,1],n),sizeOf=n=>at([.60,.80,.92,1.06,1.22],n);
/* 造型比例 */
export const STYLES={
 long:{leg:[.38,.68,.72,.77,.82],bw:[.215,.195,.24,.31,.36],bh:[.21,.20,.245,.315,.375],bl:[.285,.36,.42,.51,.58],neck:[.04,.18,.19,.21,.25],hk:[.88,.73,.74,.76,.78],mz:[.365,.43,.45,.47,.49],r0:[.09,.082,.10,.13,.155],r1:[.057,.049,.055,.066,.075],el:[.21,.28,.265,.25,.245],nk:[.82,.64,.80,1.08,1.32],ruff:[.4,.5,1.2,1.9,2.9],ew:.132,eye:.062,ex:.208}};
export function makeDeer(n,opt={}){
  const Y=STYLES[opt.style||'long'],L2=k=>at(Y[k],n),hk=L2('hk');
  const g=grow(n),fine=opt.step||.026,SH=opt.shells||14,root=new THREE.Group(),D={root,n,g,parts:{}};
  const spot=n<12?1-n/30:0,star=n>=100?1:n>=60?.10+(n-60)/40*.3:0;const coat=g<.5?mix(COAT0,COATM,g*2):mix(COATM,COAT1,g*2-1),ruff=mix(RUFF0,RUFF1,g),belly=mix(CREAM,coat,.12);
  if(!U.fur.value)U.fur.value=furTex();
  const FL=at([1.45,.62,.95,1.05,1.12],n),DN=at([5.4,6.4,5.0,4.3,4.0],n),SN=at([0,.75,.40,.18,.30],n),TP=at([0,.12,.35,.62,1],n),MK=n>=100?1:n>=60?.45:0;
  const mk=(star,mark=0)=>{const m=[];for(let i=0;i<SH;i++)m.push(new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{...U,star:{value:star},mark:{value:mark},flen:{value:FL},dens:{value:DN},sheen:{value:SN},tip:{value:TP},shell:{value:i/(SH-1)}}}));return m};const mats=mk(0);
  const furry=(geo,par,ms=mats)=>{for(const m of ms){const o=new THREE.Mesh(geo,m);o.frustumCulled=false;par.add(o)}return par};
  // 尺寸：頭幾乎不變，身體和腿長大，所以小時候頭特別大
  const leg=L2('leg'),bw=L2('bw'),bh=L2('bh'),bl=L2('bl'),by=leg+bh*.62,hr=lerp(.40,.43,g),neck=L2('neck'),nk=L2('nk'),rf=L2('ruff');
  D.leg=leg;D.by=by;
  /* 身體 */
  const body=D.parts.body=new THREE.Group();body.position.y=by;root.add(body);
  const nb=[0,bh*.45,bl*.62],ne=[0,bh*.55+neck+.12,bl*.80+lerp(.04,.14,g)];
  const fb=(x,y,z)=>{x=abs(x);let d=ell(x,y,z,0,0,0,bw,bh,bl);d=smin(d,ell(x,y,z,0,.02,bl*.48,bw*.92,bh*1.02,bl*.52),.16);if(g>.5)d=smin(d,ell(x,y,z,0,bh*.42,bl*.50,bw*.80,bh*.86,bl*.44),.14);d=smin(d,ell(x,y,z,bw*.36,-.02,-bl*.56,bw*.70,bh*.90,bl*.48),.14);d=smin(d,cone(x,y,z,nb,ne,lerp(.20,.235,g)*nk,lerp(.17,.175,g)*nk),.16);return smin(d,ell(x,y,z,0,bh*.30+neck*.25,bl*.93,lerp(.15,.17,g)*nk,lerp(.17,.27,g)*nk,.13*nk),.12)};
  furry(mesh(fb,[-bw-.12,-bh-.12,-bl-.14],[bw+.12,ne[1]+.24,ne[2]+.26],fine*1.12,(x,y,z,nx,ny,nz)=>{const r=ss(.0,.16,z-bl*.62)*ss(-.35,.35,nz)*ss(.30,.05,abs(x)),b=ss(-.25,-.8,ny)*ss(.1,-.1,y);let c=mix(coat,belly,b);let hot=0;if(spot&&y>-bh*.35){const u=z/.115,v=Math.atan2(y,abs(x))/.42,i=floor(u),j=floor(v),h=(a,b)=>{const q=sin(a*12.9+b*78.2)*43758.5;return q-floor(q)},du=u-i-.35-.3*h(i,j),dv=v-j-.35-.3*h(j,i+9);const q=ss(.30,.14,sqrt(du*du+dv*dv))*(1-r);c=mix(c,CREAM,q*.62*spot);}c=mix(c,ruff,r*.9);c=mix(c,CREAM,r*ss(.17,.02,abs(x))*.55);return[...c,(lerp(.050,.060,g)+max(r*.050*rf*ss(ne[1]+.06,ne[1]-.24,y),ss(bh*.55,bh*1.15,y)*ss(.0,.14,z-bl*.35)*.028*rf*ss(ne[1]+.04,ne[1]-.18,y)))]}),body,star?mk(star):mats);
  /* 腿 */
  D.parts.legs=[];for(const [sx,sz] of[[1,1],[-1,1],[1,-1],[-1,-1]]){const L=new THREE.Group();L.position.set(sx*bw*.56,by-bh*.42,sz>0?bl*.52:-bl*.60);const top=L.position.y,r0=L2('r0'),r1=L2('r1');
    const fl=(x,y,z)=>{let d=cone(x,y,z,[0,.02,0],[0,-top*.52,sz<0?-.02:.0],r0,r1*1.04);d=smin(d,cone(x,y,z,[0,-top*.52,sz<0?-.02:0],[0,-top+.065,0],r1*1.04,r1),.06);return smin(d,ell(x,y,z,0,-top+.052,.012,r1*1.16,.058,r1*1.25),.03)};
    furry(mesh(fl,[-.2,-top-.12,-.22],[.2,.24,.22],fine,(x,y,z)=>{const h=ss(-top+.115,-top+.085,y),k=ss(-top*.45,-top*.85,y);let c=mix(coat,belly,k*.55);return[...mix(c,n>=100?[1.25,.80,.30]:mix(col('#6b4a3c'),col('#1d1416'),min(1,g*1.5)),h),h>.4?0:lerp(.034,.018,k)]}),L);root.add(L);D.parts.legs.push(L)}
  /* 尾巴：水鹿的黑色蓬尾 */
  const tail=D.parts.tail=new THREE.Group();tail.position.set(0,bh*.42,-bl*.96);body.add(tail);const tl=lerp(.13,.26,g);
  furry(mesh((x,y,z)=>smin(cone(x,y,z,[0,0,.04],[0,-tl*.5,-tl*.55],.052,.075),ell(x,y,z,0,-tl*.72,-tl*.66,.078,tl*.5,.07),.05),[-.17,-tl*1.6,-tl*1.3-.1],[.17,.14,.16],fine*.9,(x,y,z,nx,ny,nz)=>[...mix(mix(coat,DARK,ss(.0,-tl*.5,y)),CREAM,ss(.2,.8,nz)*.8),.075]),tail);
  /* 頭 */
  const head=D.parts.head=new THREE.Group();head.position.set(0,ne[1]+hr*hk*.50,ne[2]+.03);head.scale.set(hk*(Y.hx||1),hk,hk);body.add(head);const mz=L2('mz'),mr=lerp(.112,.125,g);
  const fh=(x,y,z)=>{x=abs(x);let d=ell(x,y,z,0,.045,-.01,hr,hr*.93,hr*.93);d=smin(d,ell(x,y,z,.165,-.115,.145,.185,.165,.17),.12);d=smin(d,cone(x,y,z,[0,-.105,.17],[0,-.145,mz],.165,mr),.13);return smin(d,ell(x,y,z,0,-.215,mz-.085,.085,.05,.09),.06)};
  D.fh=fh;const ex=Y.ex,ey=lerp(-.052,-.036,g),er=(opt.eye||Y.eye)*lerp(1.06,.92,g);
  furry(mesh(fh,[-hr-.08,-.38,-hr-.08],[hr+.08,hr+.1,mz+.2],fine*.9,(x,y,z,nx,ny,nz)=>{const ax=abs(x),m=ss(mz-.17,mz-.03,z)*ss(-.02,-.10,y),ch=ss(-.12,-.24,y)*ss(-.05,.2,z),bl2=exp(-(((ax-.275)/.060)**2+((y+.160)/.040)**2))*ss(.05,.2,z),ring=exp(-(((ax-ex)/(er*1.35))**2+((y-ey-er*1.18)/.042)**2))*ss(.1,.25,z),top=ss(.12,.34,y)*ss(.13,.0,ax);let c=mix(coat,CREAM,max(m,ch*.9));c=mix(c,CREAM,ring*at([.10,.18,.50,.62,.78],n));c=mix(c,DARK,exp(-((x/.075)**2+((y+.045)/.050)**2))*ss(.2,.34,z)*at([0,.30,.36,.48,.55],n));c=mix(c,mix(coat,DARK,.45),top*lerp(.25,.42,g));c=mix(c,PINK,bl2*at([.85,.50,.32,.18,.10],n));const eo=ss(1.0,1.55,sqrt(((ax-ex)/er)**2+((y-ey)/(er*1.08))**2)+(z<0?9:0));return[...c,(lerp(.040,.036,g)*(1-.72*m)+top*.022+ss(.20,.34,ax)*ss(.02,-.12,y)*ss(.22,.02,z)*at([0,0,.03,.055,.075],n))*eo]}),head,mk(0,MK));
  /* 眼睛 */
  D.eyes=[];const eg=new THREE.SphereGeometry(1,32,24);for(const s of[1,-1]){const E=new THREE.Group();let z=.5;for(let i=0;i<40;i++)z-=fh(ex,ey,z)*.8;E.position.set(s*ex,ey,z-er*.10);E.rotation.set(-.02,s*.40,0);
    const b=new THREE.Mesh(eg,new THREE.ShaderMaterial({vertexShader:EYEV,fragmentShader:EYEF,uniforms:{side:{value:s},age:{value:at([0,.35,.6,.85,1],n)},gold:{value:n>=100?1:0},time:U.time}}));b.scale.set(er*.98,er*1.08,er*.62);E.add(b);
    const arc=(up)=>{const er=.074;const c=new THREE.CatmullRomCurve3([-1,-.55,0,.55,1].map(t=>new THREE.Vector3(t*er*.92,(up?1:-1)*(1-t*t)*er*.42-(up?er*.2:0),er*.56-t*t*er*.50)));const m=new THREE.Mesh(new THREE.TubeGeometry(c,18,.0095,8),new THREE.MeshBasicMaterial({color:'#2a1a18'}));m.visible=false;E.add(m);return m};
    const lw=at([0,.0045,.0060,.0072,.0080],n);let lash=null;if(lw>.002){const c=new THREE.CatmullRomCurve3([-.18,.12,.40,.68,.98].map(t=>{const a=t*PI,o=t<0?1.22:1;return new THREE.Vector3(s*cos(a)*er*1.0*o,sin(a)*er*1.08+(t<0?er*.55:0),er*.20)}));lash=new THREE.Mesh(new THREE.TubeGeometry(c,24,lw,8),new THREE.MeshBasicMaterial({color:'#1c1012'}));E.add(lash)}
    head.add(E);D.eyes.push({E,b,lash,shut:arc(false),joy:arc(true),sy:er*1.08})}
  /* 鼻子和嘴 */
  {const nz=(()=>{let z=.75;for(let i=0;i<50;i++)z-=fh(0,-.105,z)*.8;return z})();const nose=new THREE.Mesh(mesh((x,y,z)=>smin(ell(abs(x),y,z,.022,.006,0,.032,.026,.028),ell(x,y,z,0,-.014,.002,.022,.022,.024),.03),[-.09,-.07,-.06],[.09,.07,.07],.008,()=>[0,0,0,0]),new THREE.MeshPhysicalMaterial({color:n<12?'#6a4038':n<30?'#3d2626':'#1d1315',roughness:lerp(.5,.24,g),clearcoat:.9,clearcoatRoughness:.25}));nose.position.set(0,-.098,nz-.002);nose.scale.setScalar(1.12);head.add(nose);D.nose=nose;
    for(const s of[1,-1]){const pts=[0,.25,.5,.75,1].map(t=>{const x=s*t*.052,y=-.158-sin(t*PI)*.017;let z=.75;for(let i=0;i<50;i++)z-=fh(x,y,z)*.8;return new THREE.Vector3(x,y,z+.010)});head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),14,.0052,6),new THREE.MeshBasicMaterial({color:'#4a2f2a'})))}}
  /* 耳朵：水鹿的大圓耳 */
  D.ears=[];const el=L2('el'),ew=Y.ew;const eGeo=mesh((x,y,z)=>max(ell(x,y,z,0,el*.92,0,ew,el,.066),-ell(x,y,z,0,el*.98,.086,ew*.77,el*.86,.078)),[-.2,-.1,-.13],[.2,el*2.1,.15],fine*.62,(x,y,z,nx,ny,nz)=>{const i=ss(.25,.7,nz)*ss(ew*.87,ew*.61,abs(x));return[...mix(mix(coat,DARK,ss(el*1.5,el*1.95,y)*.45),INNER,i),lerp(.030,.008,i)]});
  for(const s of[1,-1]){const e=new THREE.Group();e.position.set(s*hr*.66,hr*.60,-.05);e.userData.s=s;furry(eGeo,e);head.add(e);D.ears.push(e)}
  /* 角：每登頂一座，多亮一顆星 */
  const ant=D.parts.ant=new THREE.Group();head.add(ant);D.stars=[];
  if(n>0){const len=n<5?lerp(.05,.09,(n-1)/4):n<30?lerp(.10,.36,(n-5)/25):lerp(.40,.78,(n-30)/70),brow=n<30?0:lerp(.36,.54,ss(30,70,n))*len,fork=n<60?0:lerp(.36,.50,ss(60,100,n))*len,r=lerp(.034,.054,ss(1,70,n));const VEL=n<30,GOLD=n>=100,am=new THREE.MeshStandardMaterial({vertexColors:true,roughness:VEL?1:GOLD?.26:.62,metalness:GOLD?.45:0,emissive:GOLD?'#ffb94a':'#f2c871',emissiveIntensity:VEL?.05:GOLD?.46:.24}),cA=col(VEL?'#7b513b':GOLD?'#c98a35':'#5d4231'),cB=col(VEL?'#b98566':GOLD?'#ffeebc':'#ecdcbd');
    const tube=(P,r0,r1,s)=>{const c=new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(p[0]*s,p[1],p[2]))),seg=26,G=new THREE.TubeGeometry(c,seg,1,12),a=G.attributes.position,C=[],v=new THREE.Vector3(),w=new THREE.Vector3();for(let i=0;i<=seg;i++){c.getPointAt(i/seg,w);const t=i/seg,R=lerp(r0,r1,pow(t,1.15))*(VEL?1.22:1+.07*sin(i*2.1));for(let j=0;j<=12;j++){const k=i*13+j;v.fromBufferAttribute(a,k).sub(w).multiplyScalar(R*(VEL||GOLD?1:1+.10*sin(j*2.6+i*.35)*(1-t))).add(w);a.setXYZ(k,v.x,v.y,v.z);const q=mix(cA,cB,pow(t,VEL?1.2:.8));C.push(...q)}}G.setAttribute('color',new THREE.Float32BufferAttribute(C,3));G.computeVertexNormals();if(VEL){G.setAttribute('fl',new THREE.Float32BufferAttribute(new Array(a.count).fill(.020),1));furry(G,ant)}else ant.add(new THREE.Mesh(G,am));{const sg=new THREE.SphereGeometry(r1*(VEL?1.24:1.02),16,12);const tp=c.getPointAt(1);if(VEL){const k=sg.attributes.position.count;sg.translate(tp.x,tp.y,tp.z);sg.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:k*3},(_,i)=>cB[i%3]),3));sg.setAttribute('fl',new THREE.Float32BufferAttribute(new Array(k).fill(.020),1));furry(sg,ant)}else{const tip=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:GOLD?'#fff3d2':'#efe2c8'}));tip.position.copy(tp);ant.add(tip)}}return c};
    const b=[.135,hr*.80,-.03],curves=[];for(const s of[1,-1]){const at=(o,u,f)=>[b[0]+o*len,b[1]+u*len,b[2]+f*len];
      const main=tube([[b[0]*.92,b[1]-.07,b[2]],at(.10,.22,-.05),at(.40,.55,-.20),at(.52,.84,-.16),at(.40,1.12,-.02)],r,r*.42,s);curves.push([main,len*1.25]);
      if(brow>.03){const p=main.getPointAt(.17);const q=[p.x*s,p.y,p.z];curves.push([tube([q,[q[0]+brow*.16,q[1]+brow*.30,q[2]+brow*.52],[q[0]+brow*.10,q[1]+brow*.86,q[2]+brow*.78]],r*.74,r*.34,s),brow])}
      if(fork>.03){const p=main.getPointAt(.62);const q=[p.x*s,p.y,p.z];curves.push([tube([q,[q[0]+fork*.40,q[1]+fork*.36,q[2]-fork*.16],[q[0]+fork*.52,q[1]+fork*.92,q[2]-fork*.10]],r*.66,r*.32,s),fork])}}
    const tot=curves.reduce((a,c)=>a+c[1],0),rnd=i=>{const x=sin(i*91.7+7.3)*4375.85;return x-floor(x)};let i=0;const order=[];for(const [c,l] of curves){const k=Math.max(1,Math.round(l/tot*n));for(let j=0;j<k;j++)order.push([c,(j+.6)/k])}while(order.length<n)order.push(order[order.length%curves.length]);
    for(const [c,t] of order.slice(0,n)){const p=c.getPointAt(clamp(.12+t*.88)),o=lerp(.035,.15,rnd(i))*lerp(.6,1.15,g),a=rnd(i+50)*PI*2,e=(rnd(i+99)-.3)*2;D.stars.push([p.x+cos(a)*o,p.y+e*o*.8,p.z+sin(a)*o,.5+rnd(i+20)*.7,rnd(i+33)*6.28]);i++}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(D.stars.flatMap(s=>s.slice(0,3)),3));G.setAttribute('sz',new THREE.Float32BufferAttribute(D.stars.flatMap(s=>[s[3],s[4]]),2));
    D.pts=new THREE.Points(G,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{time:U.time,px:{value:opt.px||1},born:{value:1}},vertexShader:`attribute vec2 sz;uniform float time,px;varying float b;void main(){b=.62+.38*sin(time*(1.1+sz.x)+sz.y);vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(px*34.,px*(150.+250.*sz.x)*(.75+.35*b)/-m.z);}`,fragmentShader:`varying float b;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p),c=exp(-r*r*26.),h=exp(-r*r*4.2)*.24,f=(exp(-abs(p.x)*22.)*exp(-p.y*p.y*9.)+exp(-abs(p.y)*22.)*exp(-p.x*p.x*9.))*.42;float a=(c+h+f)*b*smoothstep(1.,.75,r);gl_FragColor=vec4(mix(vec3(1.,.78,.40),vec3(1.,.97,.88),c)*a,a);}`}));D.pts.frustumCulled=false;ant.add(D.pts)}
  D.size=sizeOf(n);D.height=D.size*(by+head.position.y+hr*hk+(n>=100?.75:n>=60?.58:n>=30?.4:.2));D.glow=ss(0,60,n);return D}

/* 動作：呼吸、眨眼、動耳朵、看你、開心跳、睡覺 */
export function animator(){
  const s={look:[0,0],lk:[0,0],joy:0,hop:-1,sleep:0,sl:0,blink:2,ear:3,earS:0,tilt:0,pet:0,perk:0};
  s.update=(D,t,dt)=>{const P=D.parts,e=(a,b,k)=>a+(b-a)*(1-exp(-k*dt)),g=D.g;
    s.sl=e(s.sl,s.sleep,2.2);s.joy=max(0,s.joy-dt);s.perk=max(0,s.perk-dt);s.pet=e(s.pet,s.joy>0&&s.hop<0?1:0,6);
    s.lk[0]=e(s.lk[0],s.look[0]*(1-s.sl),4.5);s.lk[1]=e(s.lk[1],s.look[1]*(1-s.sl),4.5);
    let y=0,sq=0,air=0;if(s.hop>=0){s.hop+=dt*1.75;const h=s.hop%1,k=floor(s.hop);if(k>=2)s.hop=-1;else{const u=clamp((h-.18)/.64);air=u>0&&u<1?1:0;y=4*u*(1-u)*(.26-.08*k);sq=h<.18?-sin(h/.18*PI*.5)*.10:h>.82?-sin((1-h)/.18*PI*.5)*.10:.06}}
    const br=sin(t*(1.9-1.0*s.sl)),dn=s.sl*(D.leg*.80);
    D.root.position.y=y;P.body.position.y=D.by-dn+br*.006;P.body.scale.set(1-sq*.5+br*.006,1+sq+br*.010,1+br*.004-sq*.3);P.body.rotation.z=sin(t*.7)*.012*(1-s.sl);P.body.rotation.x=air*-.10;
    P.legs.forEach((L,i)=>{const f=i<2?1:-1;L.rotation.x=lerp(air*(f>0?-.55:.60),f>0?-1.35:1.30,s.sl);L.scale.y=lerp(1+sq*.5,min(.72,.26/D.leg),s.sl);L.position.y=L.userData.y??(L.userData.y=L.position.y);L.position.y=L.userData.y-dn*.93});
    P.tail.rotation.set(.12+.5*(s.pet+s.perk*.4),0,sin(t*(s.joy>0?17:2.1))*(s.joy>0?.55:.10)*(1-s.sl*.8));
    const H=P.head;H.rotation.set(s.lk[1]*.42+sin(t*1.15)*.018+s.sl*.42-s.pet*.10-air*.10,s.lk[0]*.62+s.sl*.55,sin(t*.62)*.028+s.pet*.24*(s.tilt||1)+s.perk*.12+s.sl*.12,'YXZ');H.userData.y??=H.position.y;H.position.y=H.userData.y+br*.007-s.sl*lerp(.05,.12,g);H.userData.z??=H.position.z;H.position.z=H.userData.z+s.sl*.05;
    s.blink-=dt;let bl=0;if(s.blink<.16){bl=sin(clamp(1-s.blink/.16)*PI);if(s.blink<0)s.blink=Math.random()<.2?.32:1.8+Math.random()*3.4}
    const shut=max(s.sl>.55?1:0,s.pet>.5?1:0);for(const E of D.eyes){const v=1-max(bl,s.sl>.2?ss(.2,.55,s.sl):0,ss(.25,.5,s.pet));E.b.scale.y=E.sy*max(.02,v);E.b.visible=v>.08;if(E.lash)E.lash.visible=v>.6;E.shut.visible=v<=.08&&s.pet<=.5;E.joy.visible=v<=.08&&s.pet>.5}
    s.ear-=dt;if(s.ear<0){s.earS=Math.random()<.5?1:-1;s.earT=.42;s.ear=2.4+Math.random()*4}s.earT=max(0,(s.earT||0)-dt);
    for(const q of D.ears){const S=q.userData.s,f=s.earS===S?sin(s.earT*30)*.22*(s.earT>0?1:0):0;q.rotation.set(.12-s.perk*.1,S*.42,-S*(1.02-s.perk*.30-air*.35+s.pet*.42+s.sl*.42+sin(t*1.1+S)*.03+f),'YXZ')}
    U.glow.value=D.glow*(1-.4*s.sl)*(1+(s.flash||0));s.flash=max(0,(s.flash||0)-dt*1.2)};
  return s}
