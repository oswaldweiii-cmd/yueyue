// soft cast shadows over a heightfield: in heights(float32 WxH, metres), out shadow (0..1)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
int main(int c,char**v){int W=atoi(v[3]),H=atoi(v[4]);float cell=atof(v[5]),az=atof(v[6])*M_PI/180,alt=atof(v[7])*M_PI/180,ex=atof(v[8]),K=atof(v[9]);int N=atoi(v[10]);
 float*h=malloc(sizeof(float)*W*H),*o=malloc(sizeof(float)*W*H);FILE*f=fopen(v[1],"rb");fread(h,4,W*H,f);fclose(f);
 float dx=sinf(az),dy=-cosf(az),ta=tanf(alt);
 #pragma omp parallel for schedule(dynamic,8)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float h0=h[y*W+x]*ex,s=1;float t=1;if(h0<=0.5f){o[y*W+x]=1;continue;}
  for(int i=0;i<N;i++){float px=x+dx*t,py=y+dy*t;if(px<0||py<0||px>=W-1||py>=H-1)break;int ix=(int)px,iy=(int)py;float fx=px-ix,fy=py-iy;
   float hh=(h[iy*W+ix]*(1-fx)+h[iy*W+ix+1]*fx)*(1-fy)+(h[(iy+1)*W+ix]*(1-fx)+h[(iy+1)*W+ix+1]*fx)*fy;
   float d=t*cell,ray=h0+d*ta,dh=(ray-hh*ex)/d;float q=K*dh/ta;if(q<s)s=q;if(s<=0){s=0;break;}
   if(ray>4200*ex)break; t+=(t<20?1:t*0.05f);}
  o[y*W+x]=s<0?0:(s>1?1:s);}
 f=fopen(v[2],"wb");fwrite(o,4,W*H,f);fclose(f);return 0;}
