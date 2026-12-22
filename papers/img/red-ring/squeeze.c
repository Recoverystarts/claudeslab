#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define N 3000
static double x[N][3],v[N][3],a[N][3],ph[N];const double e2=0.02*0.02,m=1.0/N;
static double g(){double u=drand48(),w=drand48();return sqrt(-2*log(u+1e-300))*cos(6.283185307*w);}
static void acc(){for(int i=0;i<N;i++){a[i][0]=a[i][1]=a[i][2]=ph[i]=0;}
 for(int i=0;i<N;i++)for(int j=i+1;j<N;j++){double d[3];double r=e2;for(int k=0;k<3;k++){d[k]=x[j][k]-x[i][k];r+=d[k]*d[k];}double q=1/sqrt(r),c=m*q*q*q;ph[i]-=m*q;ph[j]-=m*q;for(int k=0;k<3;k++){a[i][k]+=c*d[k];a[j][k]-=c*d[k];}}}
static int cmp(const void*p,const void*q){double z=*(double*)p-*(double*)q;return z<0?-1:z>0;}
int main(int c,char**z){srand48(atoi(z[1]));for(int i=0;i<N;i++){double r;do{r=0;for(int k=0;k<3;k++){x[i][k]=2*drand48()-1;r+=x[i][k]*x[i][k];}}while(r>1);for(int k=0;k<3;k++)v[i][k]=0.2*g();}
 double dt=0.002;acc();for(int s=0;s<=10000;s++){if(s%250==0){double T=0,U=0,cm[3]={0};int out=0;for(int i=0;i<N;i++){double q=0;for(int k=0;k<3;k++)q+=v[i][k]*v[i][k];T+=.5*m*q;U+=.5*m*ph[i];if(.5*q+ph[i]>0)out++;}
  int b=0;for(int i=1;i<N;i++)if(ph[i]<ph[b])b=i;double R[N];for(int i=0;i<N;i++){double q=0;for(int k=0;k<3;k++)q+=pow(x[i][k]-x[b][k],2);R[i]=sqrt(q);}qsort(R,N,8,cmp);
  printf("%.2f %.4f %.4f %.4f %.4f %.4f %.3f %.4f %.4f\n",s*dt,R[N/20],R[N/10],R[N/2],R[N*9/10],R[N*98/100],100.0*out/N,T+U,2*T/fabs(U));}
 for(int i=0;i<N;i++)for(int k=0;k<3;k++){v[i][k]+=.5*dt*a[i][k];x[i][k]+=dt*v[i][k];}acc();for(int i=0;i<N;i++)for(int k=0;k<3;k++)v[i][k]+=.5*dt*a[i][k];}}
