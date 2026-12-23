// 在高程網格上補出順坡向的溪溝與稜線細節
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <pthread.h>
static int N;static float M,*h,*o,*gx,*gy;static float LAM,AMP;static int row;static pthread_mutex_t mx=PTHREAD_MUTEX_INITIALIZER;
static float hs(int x,int y,int z){unsigned a=x*374761393u+y*668265263u+z*1274126177u;a=(a^(a>>13))*1274126177u;return((a^(a>>16))&0xffffff)/16777215.f;}
static void*w(void*_){for(;;){pthread_mutex_lock(&mx);int j=row++;pthread_mutex_unlock(&mx);if(j>=N)return 0;for(int i=0;i<N;i++){long q=(long)j*N+i;float X=i*M/LAM,Y=j*M/LAM,sx=gx[q],sy=gy[q],sl=sqrtf(sx*sx+sy*sy)+1e-6f;
 float px=-sy/sl,py=sx/sl;int ci=floorf(X),cj=floorf(Y);float S=0,W=0;for(int b=-1;b<=1;b++)for(int a=-1;a<=1;a++){float cx=ci+a+hs(ci+a,cj+b,1),cy=cj+b+hs(ci+a,cj+b,2);float dx=X-cx,dy=Y-cy,r=dx*dx+dy*dy,e=expf(-r*2.2f);S+=e*cosf((dx*px+dy*py)*6.2832f*(.8f+.5f*hs(ci+a,cj+b,3))+6.28f*hs(ci+a,cj+b,4));W+=e;}
 float v=S/(W+1e-4f);v=1-fabsf(v)*1.5f; // 尖稜、圓谷
 float k=sl<.18f?0:sl>.75f?1:(sl-.18f)/.57f;o[q]=h[q]+AMP*k*v;}}}
int main(int n,char**a){FILE*f=fopen(a[1],"rb");fread(&N,4,1,f);fread(&M,4,1,f);long s=(long)N*N;h=malloc(4*s);o=malloc(4*s);gx=calloc(s,4);gy=calloc(s,4);fread(h,4,s,f);fclose(f);
 for(int k=0;k<3;k++){LAM=atof(a[3+2*k]);AMP=atof(a[4+2*k]);for(int j=1;j<N-1;j++)for(int i=1;i<N-1;i++){long q=(long)j*N+i;gx[q]=(h[q+1]-h[q-1])/(2*M);gy[q]=(h[q+N]-h[q-N])/(2*M);}row=0;pthread_t t[4];for(int i=0;i<4;i++)pthread_create(t+i,0,w,0);for(int i=0;i<4;i++)pthread_join(t[i],0);float*z=h;h=o;o=z;}
 f=fopen(a[2],"wb");fwrite(h,4,s,f);fclose(f);return 0;}
