// Optional MSVC/clang developer utility for regenerating core/loop_gains.inc.
// Build this file with the flight .cpp files except city_airspace.cpp. No renderer.
// The 16 periodic knots per input and initial conditions are tuned from the
// stock open-Ring equations for a 14 second, powered high-incidence cycle.
// The nonlinear boundary fit is offline. This generator computes feedback
// with finite differences and a periodic discrete Riccati iteration.
#include "internal.h"
#include "orbit_scene.h"
#include "orbit_ring_air.h"
#include "deck_internal.h"
#include <algorithm>
#include <vector>
#include <cmath>
#include <cstdio>
#include <cstdlib>
using namespace oc;
void seed(double wind=0){oc_reset(32.91569901,-97.02600098,180.3);oc_world(1);oc_scene(14);oc_hands(1);oc_ring_wind(17,wind);}
State testStart(double speed=120,double height=45,double fuel=9000,double pitch=2.45,double power=.026,double offset=0){
  State s=g;const auto frame=deck::frameAt(timeOf(s));const auto o=deck::overOf(s.r,s.v,frame);
  const double th=o.th+offset/5000;
  const V3 out=frame.x*std::sin(th)+frame.z*std::cos(th), spin=cross(frame.y,out),r=out*(5000-height);
  const V3 nose=spin*(-std::cos(pitch*D2R))-out*std::sin(pitch*D2R),down=out*std::cos(pitch*D2R)-spin*std::sin(pitch*D2R);
  s.r=frame.c+r;s.v=frame.vc+cross(frame.y*RING_SPIN,r)-spin*speed;
  s.q=fromAxes(nose,cross(down,nose),down);
  s.w=irot(s.q,frame.y*(RING_SPIN-speed/(5000-height)));
  s.thr=power;s.prop=fuel;return s;
}
struct Flight{
  double u,w,x,h,v,dir,nose,bank,y,omega,angle,dyn,off;
};
Flight sample(const State& s){
  const auto f=deck::frameAt(timeOf(s)); const auto o=deck::overOf(s.r,s.v,f);
  auto L=localOf(s);auto nose=deck::toRing(f,rot(s.q,{1,0,0}));
  return {-o.us,o.hd,deck::arcTo(o,deck::A0),o.h,std::hypot(o.us,o.hd),atan2(o.hd,-o.us),atan2(-dot(o.out,nose),-dot(o.spin,nose)),L.roll,o.c,s.w.y,L.alpha,L.qbar,o.cd};
}

#include <array>
using Vec=std::array<double,6>;
struct Knot{Vec base;double u[2];double A[6][8];double K[2][6];};
Knot kn[240];int total=700,skip=5,count=140;
double p[36]={0.402258065749,0.680138633403,0.591110201285,0.337919504176,0.239120494932,0.354821733246,0.580468806991,0.758345295063,0.867129170931,0.913196016263,0.866510068987,0.686524329314,0.322060775781,-0.097577245983,-0.150000000000,-0.056161197655,0.949446437432,0.927748671713,0.973869889628,0.974900564800,0.866852081699,0.608322665018,0.302616245057,0.071301565927,0.035000000000,0.056583630383,0.336879200233,0.722877266739,0.975000000000,0.975000000000,0.975000000000,0.975000000000,1.048861343529,0.998394828929,0.229197778001,0.959826811284};
double fuel0=4000,h0=74;
Vec readLoop(const State& s){
 auto f=deck::frameAt(timeOf(s));auto o=deck::overOf(s.r,s.v,f);
 V3 a=deck::toRing(f,rot(s.q,{1,0,0}));
 return {o.h,-o.us,o.hd,atan2(-dot(o.out,a),-dot(o.spin,a)),s.w.y+(RING_SPIN+o.us/o.rho),s.thr};
}
double blend(int k,double a){
  double z=a*16;int i=int(z);return p[k+i%16]+(z-i)*(p[k+(i+1)%16]-p[k+i%16]);
}
void advance(State& s,double rate,double power,double pull=0){
 auto L=localOf(s);V3 axis{};ringFloor(s,L,&axis);
 V3 right=irot(s.q,ring.axis*-1.);
 rateLoop(s,L,V3{right.z*1.25,rate,-right.x*1.25+pull}+irot(s.q,axis));
 driveFollows(s,clampd(power,0,1));integrate(s);++s.n;
}
State initial(){State s=testStart(36*p[32],h0,fuel0,p[33]*R2D,p[35]);s.w.y+=p[34];return s;}
void perturb(State& s,int k,double v){
 const auto f=deck::frameAt(timeOf(s));auto o=deck::overOf(s.r,s.v,f);
 if(k==0)s.r=s.r-deck::fromRing(f,o.out)*v;
 if(k==1)s.v=s.v-deck::fromRing(f,o.spin)*v;
 if(k==2)s.v=s.v-deck::fromRing(f,o.out)*v;
 if(k==3)s.q=qmul(s.q,Q{cos(v/2),0,sin(v/2),0});
 if(k==4)s.w.y+=v;
 if(k==5)s.thr+=v;
}
void train(){
 State s=initial();
 for(int j=0;j<count;j++){
  Knot& a=kn[j];a.base=readLoop(s);a.u[0]=blend(0,1.*j/count);a.u[1]=blend(16,1.*j/count);
  State start=s;
  auto roll=[&](State& r,double dr,double dp){
    for(int i=0;i<skip;i++){double t=(j*skip+i)*1./total;advance(r,blend(0,t)+dr,blend(16,t)+dp);}
    return readLoop(r);
  };
  Vec after=roll(s,0.,0.);
  for(int k=0;k<8;k++){
   double v=k<3?.001:.00005;
   if(k==7&&a.u[1]>.92)v=-v;
   State r=start;perturb(r,k,v);
   Vec z=roll(r,k==6?v:0,k==7?v:0);
   for(int i=0;i<6;i++)a.A[i][k]=(i==3?wrap(z[i]-after[i]):z[i]-after[i])/v;
  }
 }
 double P[6][6]={};
 for(int j=count*8-1;j>=0;--j){
  Knot& a=kn[j%count];double T[8][8]={};
  const double q[]={.012,.065,.07,43.,6.,8.,9.,7.};
  for(int i=0;i<8;i++)for(int k=0;k<8;k++){
    if(i==k)T[i][k]=q[i];
    for(int m=0;m<6;m++)for(int n=0;n<6;n++)T[i][k]+=a.A[m][i]*P[m][n]*a.A[n][k];
  }
  double d=T[6][6]*T[7][7]-T[7][6]*T[6][7];
  for(int k=0;k<6;k++){
    a.K[0][k]=(T[6][k]*T[7][7]-T[6][7]*T[7][k])/d;
    a.K[1][k]=(T[6][6]*T[7][k]-T[7][6]*T[6][k])/d;
  }
  for(int i=0;i<6;i++)for(int k=0;k<6;k++)P[i][k]=T[i][k]-T[i][6]*a.K[0][k]-T[i][7]*a.K[1][k];
 }
}
void save(const char* file){
 FILE* f=fopen(file,"w");if(!f){perror("write");std::exit(1);}
 fprintf(f,"// Numeric gains for the aircraft pitch servo and engine. Generated by tools/loop-tune.cpp.\n");
 fprintf(f,"constexpr int lapTicks=%d,segmentTicks=%d;\nconstexpr double tank=%.2f;\nconstexpr Gain gains[]={\n",total,skip,fuel0);
 for(int i=0;i<count;i++){
  auto& a=kn[i];
  fprintf(f,"  {{");for(double k:a.base)fprintf(f,"%.9g,",k);
  fprintf(f,"},{%.9g,%.9g},{{",a.u[0],a.u[1]);for(auto q:a.K[0])fprintf(f,"%.9g,",q);
  fprintf(f,"},{");for(auto q:a.K[1])fprintf(f,"%.9g,",q);fprintf(f,"}}},\n");
 }
 fprintf(f,"};\n");fclose(f);
}
void fly(int wind,int show=0){
 seed(wind);State s=initial();auto q=readLoop(s);
 double gamma=0,nose=q[3],prev=0,lo=1e6,hi=0,rev=0;
 for(int j=0;j<total*12;j++){
   auto& a=kn[j/skip%count];auto& b=kn[(j/skip+1)%count];double t=(j%skip)*1./skip;
   double v[2]={};
   for(int k=0;k<2;k++){
    v[k]=(1-t)*a.u[k]+t*b.u[k];
    for(int i=0;i<6;i++){
     double d=b.base[i]-a.base[i];
     double err=q[i]-a.base[i]-t*(i==3?wrap(d):d);
     v[k]-=(i==3?wrap(err):err)*((1-t)*a.K[k][i]+t*b.K[k][i]);
    }
   }
   auto before=q;advance(s,clampd(v[0],-1.35,1.35),clampd(v[1],0.,1.));q=readLoop(s);
   double dir=atan2(q[2],q[1]);gamma+=wrap(dir-prev);prev=dir;nose+=wrap(q[3]-before[3]);
   lo=std::min(lo,q[0]);hi=std::max(hi,q[0]);rev=std::max(rev,-q[1]);
   if((j+1)%total==0||q[0]<18||q[0]>292||s.prop<100||show&&j%20==0){
    auto z=sample(s);
    printf("wind %d t%.2f h%.1f u%.1f w%.1f c%.1f v%.1f nose%.1f path%.1f rate%.3f thrust%.3f fuel%.0f lo%.1f hi%.1f rev%.1f\n",wind,(j+1)*.02,q[0],q[1],q[2],z.y,q[3]*R2D,nose*R2D,gamma*R2D,v[0],v[1],s.prop,lo,hi,rev);
    if(q[0]<18||q[0]>292||s.prop<100)break;
   }
 }
}

int main(int argc,char**argv){
 if(argc!=2){fprintf(stderr,"Specify a new output path.\n");return 2;}
 if(FILE* existing=fopen(argv[1],"r")){fclose(existing);fprintf(stderr,"Output already exists.\n");return 2;}
 seed();train();save(argv[1]);
 for(int wind=0;wind<=3;++wind)fly(wind);
}
