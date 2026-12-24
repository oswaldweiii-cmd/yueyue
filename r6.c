// 高程資料光線行進：地形、陰影、雲海、大氣
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <pthread.h>
#ifndef NT
#define NT 2
#endif
typedef struct{float x,y,z;}V;
static V v(float a,float b,float c){V r={a,b,c};return r;}
static V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} static V mul(V a,float k){return v(a.x*k,a.y*k,a.z*k);} static V mv(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static V nrm(V a){return mul(a,1/sqrtf(dot(a,a)));} static V cr(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);} static V mix(V a,V b,float t){return add(mul(a,1-t),mul(b,t));}
typedef struct{int n;float m;float*h,*ao,*sh;unsigned char*rgb;}G;static G g[3];
static float P[80];
#define EX P[0]
static float smp(const float*a,int n,float u,float w){u=cl(u,0,n-1.01f);w=cl(w,0,n-1.01f);int i=u,j=w;float f=u-i,k=w-j;const float*p=a+j*(long)n+i;return(p[0]*(1-f)+p[1]*f)*(1-k)+(p[n]*(1-f)+p[n+1]*f)*k;}
static float cubic(const float*a,int n,float u,float w){u=cl(u,1,n-3.f);w=cl(w,1,n-3.f);int i=u,j=w;float f=u-i,k=w-j,r[4];
 #define CU(p0,p1,p2,p3,t) (p1+.5f*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0))))
 for(int q=0;q<4;q++){const float*p=a+(j+q-1)*(long)n+i-1;r[q]=CU(p[0],p[1],p[2],p[3],f);}return CU(r[0],r[1],r[2],r[3],k);}
static int lev(float x,float y){for(int q=0;q<2;q++){float R=g[q].n*.5f*g[q].m*.975f;if(fabsf(x)<R&&fabsf(y)<R)return q;}return 2;}
static V tex(int q,float x,float y){G*a=&g[q];int n=a->n;float u=cl(x/a->m+n*.5f-.5f,0,n-1.01f),w=cl(y/a->m+n*.5f-.5f,0,n-1.01f);int i=u,j=w;float f=u-i,k=w-j;const unsigned char*p=a->rgb+3*((long)j*n+i),*b=p+3*n;float c[3];for(int e=0;e<3;e++){float z=((p[e]*(1-f)+p[e+3]*f)*(1-k)+(b[e]*(1-f)+b[e+3]*f)*k)/255;c[e]=z*z*.45f;}return v(c[0],c[1],c[2]);}
static float H(float x,float y){G*q=&g[lev(x,y)];return smp(q->h,q->n,x/q->m+q->n*.5f,y/q->m+q->n*.5f)*EX;}
static float HC(float x,float y){G*q=&g[lev(x,y)];return cubic(q->h,q->n,x/q->m+q->n*.5f,y/q->m+q->n*.5f)*EX;}
static float SHD(float x,float y){G*q=&g[lev(x,y)];return smp(q->sh,q->n,x/q->m+q->n*.5f,y/q->m+q->n*.5f);}
static float AO(float x,float y){G*q=&g[lev(x,y)];return smp(q->ao,q->n,x/q->m+q->n*.5f,y/q->m+q->n*.5f);}
static float hs(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u;h=(h^(h>>13))*1274126177u;return((h^(h>>16))&0xffffff)/16777215.f;}
static float n3(float x,float y,float z){int i=floorf(x),j=floorf(y),k=floorf(z);float f=x-i,q=y-j,w=z-k;f=f*f*(3-2*f);q=q*q*(3-2*q);w=w*w*(3-2*w);
 #define L(a,b,t) ((a)+((b)-(a))*(t))
 return L(L(L(hs(i,j,k),hs(i+1,j,k),f),L(hs(i,j+1,k),hs(i+1,j+1,k),f),q),L(L(hs(i,j,k+1),hs(i+1,j,k+1),f),L(hs(i,j+1,k+1),hs(i+1,j+1,k+1),f),q),w);}
static float fb(float x,float y,float z,int o){float s=0,a=.5f,t=0;for(int i=0;i<o;i++){s+=a*n3(x,y,z);t+=a;a*=.5f;x=x*2.03f+7;y=y*2.01f+3;z=z*2.02f+11;}return s/t;}
static V SUN,SC,AMB,ZEN,HOR,GLO,HAZ;static int W,HH;static V O,F,Rr,U;static float FL,CX,CY;static int S;static V sO[16],sF[16],sR[16],sU[16];static float jx[16],jy[16];static float*out;static int row=0;static pthread_mutex_t mx=PTHREAD_MUTEX_INITIALIZER;
static V GD;static V sky(V d){float e=cl(d.z,0,1);V c=mix(HOR,ZEN,1-powf(1-e,P[20]));float m=cl(dot(d,GD)*.5f+.5f,0,1);
 float hz=expf(-e*P[21]);c=add(c,mul(GLO,powf(m,P[22])*hz));c=add(c,mul(GLO,.35f*powf(m,P[22]*7)));return c;}
#define CN 2400
static float *CE=0;static float *CT,*CC,*LE;static float CM;static float g2(const float*a,float x,float y){return smp(a,CN,x/CM+CN*.5f,y/CM+CN*.5f);}
static float cden(V p){ // 雲海
 float cv=g2(CC,p.x,p.y);if(cv<=.001f)return 0;float t=g2(CT,p.x,p.y)-(1-cv)*1100;float d=t-p.z;if(d<-P[35]*.5f)return 0;
 if(d<P[36]+P[35]*.5f){float e=fb(p.x*.0011f,p.y*.0011f,p.z*.0022f+P[34]*.6f,3)-.5f;d+=e*P[35];}
 float b=ss(0,P[36],d)*ss(0,.25f,cv);return b;}
static void*wk(void*_){for(;;){pthread_mutex_lock(&mx);int y=row++;pthread_mutex_unlock(&mx);if(y>=HH)return 0;
 for(int x=0;x<W;x++){V acc=v(0,0,0);float dep=0,aL=0,aR=0;for(int s_=0;s_<S;s_++){V O=sO[s_];V d=nrm(add(add(mul(sR[s_],(x+jx[s_]-W*CX)/W/FL),mul(sU[s_],(HH*CY-y-jy[s_])/W/FL)),sF[s_]));
  float t=60,hit=-1,pt=60;if(O.z>4100*EX){if(d.z<-1e-3f){t=(4100*EX-O.z)/d.z;pt=t;}}float mxT=P[2];float cu=1/(2*6371000.f*1.17f);
  while(t<mxT){V p=add(O,mul(d,t));float z=p.z+t*t*cu;if(z>4300*EX&&d.z>0)break;float dh=z-H(p.x,p.y);if(dh<0){float a=pt,b=t;for(int i=0;i<9;i++){float m=(a+b)/2;V q=add(O,mul(d,m));if(q.z+m*m*cu<H(q.x,q.y))b=m;else a=m;}hit=b;break;}pt=t;t+=fmaxf(fmaxf(6,t*.0012f),dh*.32f);}
  float lg=0,rk=0;V sk=sky(d),c;float T=hit>0?hit:mxT;
  if(hit>0&&smp(g[lev(O.x+d.x*hit,O.y+d.y*hit)].h,g[lev(O.x+d.x*hit,O.y+d.y*hit)].n,(O.x+d.x*hit)/g[lev(O.x+d.x*hit,O.y+d.y*hit)].m+g[lev(O.x+d.x*hit,O.y+d.y*hit)].n*.5f,(O.y+d.y*hit)/g[lev(O.x+d.x*hit,O.y+d.y*hit)].m+g[lev(O.x+d.x*hit,O.y+d.y*hit)].n*.5f)<.7f){V p=add(O,mul(d,hit));
   float fp=hit/W/FL,A=ss(60,10,fp),w1=fb(p.x*.011f,p.y*.019f,P[34],3)-.5f,w2=fb(p.x*.05f+9,p.y*.08f,1,2)-.5f,sw=fb(p.x*.00035f,p.y*.0007f,2,4);
   V n=nrm(v(w1*.10f*A+w2*.10f*A,w1*.07f*A-w2*.09f*A,1));float nv=fmaxf(.03f,-dot(d,n));V rf=add(d,mul(n,2*nv));rf.z=fmaxf(rf.z,.03f);rf=nrm(rf);
   float F=.02f+.98f*powf(1-nv,5)*.75f;V deep=v(.0020f,.0062f,.0125f);c=add(mul(sky(rf),F*(.75f+.5f*sw)),mul(mv(deep,AMB),6));
   V hv=nrm(add(SUN,mul(d,-1)));float s2=(hv.x*hv.x+hv.y*hv.y)/(hv.z*hv.z+1e-5f),sg=P[69];float D=expf(-s2/sg)/(3.1416f*sg*hv.z*hv.z*hv.z*hv.z),vh=fmaxf(0,-dot(d,hv)),FF=.02f+.98f*powf(1-vh,5);
   float sp=D*FF/(4*fmaxf(nv,.06f))*ss(-14,60,-SHD(p.x,p.y)+20);sp*=(.8f+.4f*sw)*(1+A*(w1*3.2f+w2*2.2f));{float sc=1+fp*.010f,st=fb(p.x*.0075f/sc,p.y*.0016f/sc,11,4),s3=fb(p.x*.030f/sc,p.y*.0060f/sc,17,3);
    float az=atan2f(d.x,-d.y)-atan2f(SUN.x,-SUN.y);float wd=.030f+.050f*ss(110000,9000,hit),fall=expf(-(az*az)/(2*wd*wd));
    float gl=ss(.62f-.34f*fall,.90f-.30f*fall,st*.6f+s3*.4f)*fall; // 中央連成一片，往外碎成波光
    c=add(c,mul(SC,P[7]*(gl*1.0f+fall*.10f)*ss(210000,60000,hit)*(.8f+.4f*sw)));}
  }else if(hit>0){V p=add(O,mul(d,hit));float e=fmaxf(g[lev(p.x,p.y)].m*.55f,hit*.00045f);
   float hx=HC(p.x+e,p.y)-HC(p.x-e,p.y),hy=HC(p.x,p.y+e)-HC(p.x,p.y-e);V n=nrm(v(-hx/(2*e),-hy/(2*e),1));V gn=n;
   // 岩理：細節雜訊擾動法線，遠處減弱
   float df=ss(30000,9000,hit),det=P[8]*df*.20f;float s=.011f,a0=.5f,a1=.5f,a2=.5f,a3=.5f;if(df>.01f){a0=fb(p.x*s,p.y*s,p.z*s*1.6f,3);a1=fb((p.x+15)*s,p.y*s,p.z*s*1.6f,3);a2=fb(p.x*s,(p.y+15)*s,p.z*s*1.6f,3);a3=fb(p.x*s,p.y*s,(p.z+15)*s*1.6f,3);a0=.5f+(a0-.5f)*df;}
   n=nrm(add(n,mul(v(a0-a1,a0-a2,a0-a3),det*3.2f)));
   float alt=p.z/EX,sl=gn.z,nz=fb(p.x*.0021f,p.y*.0021f,0,4)-.5f,n2=fb(p.x*.0075f,p.y*.0075f,4,4)-.5f;
   float fp=hit/W/FL; // 像素在地面的大小
   float forest=ss(3520,3230,alt+nz*420+n2*160)*ss(.36f,.54f,sl+n2*.20f);
   float tc=.5f,tx=0,ty=0;{float A=ss(34,7,fp);if(A>.01f){float k=1/13.f;tc=fb(p.x*k,p.y*k,1,2);tx=fb((p.x+5)*k,p.y*k,1,2)-tc;ty=fb(p.x*k,(p.y+5)*k,1,2)-tc;tc=.5f+(tc-.5f)*A;tx*=A;ty*=A;}}
   V conif=v(.021f,.031f,.019f),broad=v(.040f,.054f,.026f),gr=v(.120f,.112f,.060f),ro=v(.120f,.112f,.102f);
   V fo=mix(broad,conif,ss(1700,2500,alt+nz*700));fo=mul(fo,.62f+1.5f*(.5f+n2*.9f)*(.45f+1.1f*tc));
   V op=mix(mul(gr,.75f+.9f*(.5f+n2)),ro,ss(.62f,.40f,sl+n2*.22f+nz*.1f));
   V al=mix(op,fo,forest);
   {int lq=lev(p.x,p.y);if(lq<2&&g[lq].rgb){V t=tex(lq,p.x,p.y);{float gg=t.x*.42f+t.y*.40f+t.z*.18f;t=mix(t,v(gg*1.10f,gg*.98f,gg*.88f),.58f);}float R=g[lq].n*.5f*g[lq].m,ed=ss(R*.97f,R*.88f,fmaxf(fabsf(p.x),fabsf(p.y)));if(lq==0){if(g[1].rgb){V t1=tex(1,p.x,p.y);t=mix(t1,t,ed);ed=1;}}
     float lu=dot(t,v(.3f,.5f,.2f));forest=ss(.115f,.055f,lu)*ss(.30f,.50f,sl+n2*.2f);
     float mo=mix(v(.80f+.40f*a0,0,0),v(.40f+1.2f*tc,0,0),forest).x;t=mul(t,mo*P[50+18]);al=mix(al,t,ed);}}n=nrm(add(n,mul(v(-tx,-ty,0),2.6f*forest)));
   float Hs=SHD(p.x,p.y),lit=ss(-14,46,p.z-Hs+6),nl=mix(v(cl(dot(n,SUN),0,1),0,0),v(cl(dot(n,SUN)*.82f+.18f,0,1),0,0),forest).x;
   float ao=AO(p.x,p.y);ao=.28f+.95f*ao*ao;float am=(.55f+.45f*n.z)*ao;
   V l=add(mul(SC,nl*lit),mul(AMB,am));
   {float E=g2(LE,p.x,p.y);if(E>.0005f){float gx=g2(LE,p.x+CM,p.y)-g2(LE,p.x-CM,p.y),gy=g2(LE,p.x,p.y+CM)-g2(LE,p.x,p.y-CM);float q=E*.35f+1e-4f;V ld=nrm(v(gx/q,gy/q,.55f));float k=E*(.12f+.88f*cl(dot(n,ld),0,1))*P[46]*(.5f+.7f*ao);lg=k*(al.x*1.08f*.5f+al.y*.52f*.4f+al.z*.017f);}}{V m2=nrm(v(P[70],P[71],P[72]));float q=cl(dot(n,m2),0,1);rk=q*q*.35f+q*.65f;rk*=(.35f+.65f*ao)*(al.x*.3f+al.y*.5f+al.z*.2f);}l=add(l,mul(GLO,P[42]*cl(.5f+.5f*dot(n,nrm(v(GD.x,GD.y,.12f))),0,1)*ao));c=mv(al,l);if(CE&&alt<1500){float E=g2(CE,p.x,p.y);if(E>.002f){float w=fmaxf(1,fp/40),u=p.x/(95*w),q=p.y/(95*w);float a=hs((int)floorf(u),(int)floorf(q),5),k=ss(.80f,1.f,a+E*.16f),road=ss(.60f,.72f,fb(p.x*.0011f,p.y*.0011f,3,3));float e=E*(k*2.6f+road*.35f+.10f)*ss(1400,500,alt)*ss(.80f,.95f,sl);c=add(c,mul(mix(v(1.f,.56f,.22f),v(1.f,.80f,.52f),hs((int)floorf(u),(int)floorf(q),9)),e*.55f));}}
  }else c=sk;
  // 大氣
  float m=cl(dot(d,SUN)*.5f+.5f,0,1);V hd=nrm(v(d.x,d.y,.02f));V hz=mix(HAZ,sky(hd),P[12]);
  if(hit>0){float hm=(O.z+d.z*hit*.5f);float k=P[10]*expf(-fmaxf(0,hm-2000)/P[11]);lg*=expf(-hit*k*.85f);rk*=expf(-hit*k);c=add(mv(c,v(expf(-hit*k*.80f),expf(-hit*k),expf(-hit*k*1.22f))),v(hz.x*(1-expf(-hit*k*.80f)),hz.y*(1-expf(-hit*k)),hz.z*(1-expf(-hit*k*1.22f))));}
  if(hit>0){float zz=H(O.x+d.x*hit,O.y+d.y*hit);if(zz<.7f)c=mix(c,sky(nrm(v(d.x,d.y,.004f))),ss(45000,175000,hit)*.92f);}
  // 雲海
  if(P[32]>0){float zt=P[30]+P[31]+P[35]*.6f+80,t0=30,t1=fminf(T,P[39]);float dz=d.z;if(O.z>zt){if(dz<0){t0=fmaxf(t0,(zt-O.z)/dz);}else t1=0;}
   if(t1>t0){float tr=1,acl=0,acr=0;V ac=v(0,0,0);float jt=hs(x,y,(int)P[26]*17+s_);t=t0+jt*fmaxf(P[48],t0*P[49]);
    while(t<t1&&tr>.01f){float st=fmaxf(P[48],t*P[49]);V p=add(O,mul(d,t));p.z+=t*t*cu;float de=cden(p);if(de>.002f){
      float up=cden(add(p,mul(SUN,170)))+cden(add(p,mul(SUN,420)))*1.4f+cden(add(p,v(0,0,140)))*.6f;float sh=ss(-120,160,p.z-SHD(p.x,p.y));
      V li=add(mul(SC,sh*expf(-up*P[43])*(.32f+P[44]*powf(m,5))),mul(AMB,(.55f+.45f*expf(-up*.9f))*P[45]));{float E=g2(LE,p.x,p.y)*P[47]*expf(-up*.35f);float a=1-expf(-de*st*P[32]);acl+=E*.62f*.8f*expf(-t*P[10]*.55f)*a*tr;acr+=expf(-up*.9f)*.10f*expf(-t*P[10]*.55f)*a*tr;}li=add(li,mul(GLO,P[25]*expf(-up*.5f)*(.25f+.75f*cl(cden(add(p,mul(GD,-500)))-cden(add(p,mul(GD,500)))+.35f,0,1))));li=mul(li,.8f);
      float k=P[10]*.55f;float ae=1-expf(-t*k);li=mix(li,hz,ae);
      float a=1-expf(-de*st*P[32]);ac=add(ac,mul(li,a*tr));tr*=1-a;}t+=st;}
    c=add(mul(c,tr),ac);lg=lg*tr+acl;rk=rk*tr+acr;}}
  {float m_=1/(1+.25f*fmaxf(c.x,fmaxf(c.y,c.z)));acc=add(acc,mul(c,m_));aL+=lg;aR+=rk;}if(!s_)dep=hit>0?hit:0;}acc=mul(acc,1.f/S);{float m_=1/fmaxf(.05f,1-.25f*fmaxf(acc.x,fmaxf(acc.y,acc.z)));acc=mul(acc,m_);}float*o=out+6*((long)y*W+x);o[4]=aL/S;o[5]=aR/S;o[0]=acc.x;o[1]=acc.y;o[2]=acc.z;o[3]=dep;}}}
int main(int n,char**a){ // dem params out W H
 FILE*f=fopen(a[1],"rb");for(int i=0;i<3;i++){int k;fread(&k,4,1,f);g[i].n=k;fread(&g[i].m,4,1,f);long s=(long)k*k;g[i].h=malloc(4*s);g[i].ao=malloc(4*s);g[i].sh=malloc(4*s);fread(g[i].h,4,s,f);fread(g[i].ao,4,s,f);g[i].rgb=0;int hc;fread(&hc,4,1,f);if(hc){g[i].rgb=malloc(3*s);fread(g[i].rgb,3,s,f);}}fclose(f);
 char pf[200],of[200],li[200];int w,h,first=1;while(scanf("%199s %199s %d %d %199s",pf,of,&w,&h,li)==5){
 f=fopen(pf,"r");for(int i=0;i<80;i++)if(fscanf(f,"%f",P+i)!=1)break;fclose(f);W=w;HH=h;
 float sa=P[3]*M_PI/180,se=P[4]*M_PI/180;SUN=v(sinf(sa)*cosf(se),-cosf(sa)*cosf(se),sinf(se));
 #define C3(i) v(P[i],P[i+1],P[i+2])
 GD=nrm(v(sinf(P[24]*M_PI/180),-cosf(P[24]*M_PI/180),.02f)); SC=C3(50);AMB=C3(53);ZEN=C3(56);HOR=C3(59);GLO=C3(62);HAZ=C3(65);
 S=P[27];FL=P[75];CX=P[76];CY=P[77];f=fopen(pf,"r");{float z;for(int i=0;i<80;i++)fscanf(f,"%f",&z);for(int i=0;i<S;i++){float q[12];for(int k=0;k<12;k++)fscanf(f,"%f",q+k);sO[i]=v(q[0],q[1],q[2]);sF[i]=v(q[3],q[4],q[5]);sR[i]=v(q[6],q[7],q[8]);sU[i]=v(q[9],q[10],q[11]);float a=0,b=0,e=.5f;int k=i+1;while(k){a+=e*(k%2);k/=2;e/=2;}e=1/3.f;k=i+1;while(k){b+=e*(k%3);k/=3;e/=3;}jx[i]=a;jy[i]=b;}}fclose(f);
 if(first){ // 陰影高度圖：沿太陽方向掃
 for(int q=0;q<3;q++){int N=g[q].n;float m=g[q].m,dx=SUN.x/hypotf(SUN.x,SUN.y),dy=SUN.y/hypotf(SUN.x,SUN.y),ta=tanf(se)*m;float ax=fmaxf(fabsf(dx),fabsf(dy));dx/=ax;dy/=ax;float dr=tanf(se)*m/ax;
  int ma=fabsf(dx)>=.999f;int s=ma?(dx>0?1:-1):(dy>0?1:-1);for(int i0=0;i0<N;i0++){int i=s>0?N-1-i0:i0;for(int j=0;j<N;j++){float px=ma?i+dx:j+dx,py=ma?j+dy:i+dy;long id=ma?(long)j*N+i:(long)i*N+j;float r=-1e9;
    if(px>=0&&py>=0&&px<N-1&&py<N-1){float hh=smp(g[q].h,N,px,py)*EX,ss_=smp(g[q].sh,N,px,py);r=fmaxf(hh,ss_)-dr;}
    else if(q==0){float wx=(px-N*.5f)*m,wy=(py-N*.5f)*m;r=-1e9;(void)wx;(void)wy;}
    g[q].sh[id]=r;}}(void)ta;}
 CM=600000.f/CN;CT=malloc(4L*CN*CN);CC=malloc(4L*CN*CN);LE=calloc(CN*CN,4);
 for(int j=0;j<CN;j++)for(int i=0;i<CN;i++){float x=(i-CN*.5f)*CM,y=(j-CN*.5f)*CM;long q=(long)j*CN+i;CT[q]=P[30]+P[31]*(fb(x*P[33]+P[34],y*P[33],.3f,5)-.5f)*2;{float ra=hypotf(x,y);float a=x*.79f-y*.61f,b=x*.61f+y*.79f;float w1=fb(a*.00005f+3,b*.00005f,2,4)-.5f,w2=fb(a*.00005f+40,b*.00005f+9,6,4)-.5f;a+=w1*26000;b+=w2*26000;
  float nn=fb(a*.000048f+31,b*.000048f+P[34],9,3)*.62f+fb((a*.87f+b*.5f)*.00019f,(b*.87f-a*.5f)*.00019f,3,4)*.38f;CC[q]=ss(P[37]-.03f,P[37]+.13f,nn+P[38]+ss(26000,60000,ra)*P[28]);{float ld=0;for(int k=0;k<9;k++){float qx=x+(k%3-1)*4500,qy=y+(k/3-1)*4500;ld+=smp(g[lev(qx,qy)].h,g[lev(qx,qy)].n,qx/g[lev(qx,qy)].m+g[lev(qx,qy)].n*.5f,qy/g[lev(qx,qy)].m+g[lev(qx,qy)].n*.5f)>1?1:0;}ld/=9;float iso=ss(.60f,.74f,fb(a*.00012f+7,b*.00003f,5,4));CC[q]*=ss(.55f,1.0f,ld)+.0f*iso;}}}
if(getenv("CITY")){CE=calloc(CN*CN,4);FILE*cf=fopen(getenv("CITY"),"r");float x,y,I,R;while(fscanf(cf,"%f %f %f %f",&x,&y,&I,&R)==4){int cx=x/CM+CN*.5f,cy=y/CM+CN*.5f,w=R*3.5f/CM+2;for(int j=cy-w;j<=cy+w;j++)for(int i=cx-w;i<=cx+w;i++)if(i>=0&&j>=0&&i<CN&&j<CN){float dx=(i-CN*.5f)*CM-x,dy=(j-CN*.5f)*CM-y,q=(dx*dx+dy*dy)/(R*R);CE[(long)j*CN+i]+=I*(expf(-q*1.4f)*.75f+.25f/(1+q*q*4));}}fclose(cf);}
first=0;}
 memset(LE,0,4L*CN*CN);{f=fopen(li,"r");float x,y,I,R;while(fscanf(f,"%f %f %f %f",&x,&y,&I,&R)==4){int cx=x/CM+CN*.5f,cy=y/CM+CN*.5f,w=R*4/CM+2;for(int j=cy-w;j<=cy+w;j++)for(int i=cx-w;i<=cx+w;i++)if(i>=0&&j>=0&&i<CN&&j<CN){float dx=(i-CN*.5f)*CM-x,dy=(j-CN*.5f)*CM-y,q=(dx*dx+dy*dy)/(R*R);LE[(long)j*CN+i]+=I*(expf(-q*1.6f)*.55f+.45f/(1+q*q*3+q*2)*ss(16,8,q));}}fclose(f);}
 out=malloc(24L*W*HH);row=0;pthread_t t[8];for(int i=0;i<NT;i++)pthread_create(t+i,0,wk,0);for(int i=0;i<NT;i++)pthread_join(t[i],0);f=fopen(of,"wb");fwrite(out,24,(long)W*HH,f);fclose(f);free(out);puts("ok");fflush(stdout);}return 0;}
