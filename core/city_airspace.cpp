// Browser edition 06. A headless 360-degree collision and avoidance layer in Ring space.
// No renderer, allocation, libc, writes to the aircraft state, or dependence on screen visibility.
// Units in metres, radians, seconds. Compiled with clang++ --target=wasm32. MIT.
extern "C" double sin(double), cos(double), atan2(double,double), tan(double), exp(double);
extern "C" int triangles(int); // optional static architecture triangle soup on close approach
inline double cityExp(double a){return exp(a);}
#include "city_steer.h"
#define API extern "C" __attribute__((visibility("default")))
static double maxd(double a,double b){return a>b?a:b;}
static double mind(double a,double b){return a<b?a:b;}
static double clip(double a,double l,double h){return maxd(l,mind(h,a));}
static double absd(double a){return __builtin_fabs(a);}
static double root(double a){return __builtin_sqrt(maxd(0,a));}
static double sq(double a){return a*a;}
static const double R=5000., TAU=6.283185307179586, Around=TAU*R;
static const int NX=512, NY=320;
static bool flat;
API void flatFrame(){flat=true;}
static int col(double s){return (int)__builtin_floor(s*NX/Around);}
static int row(double c){return (int)clip(__builtin_floor(c/64.+160.),0,NY-1);}
struct V{
  double x,y,z;
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(double b)const{return {x*b,y*b,z*b};}
  double dot(V b)const{return x*b.x+y*b.y+z*b.z;}
  V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  double len2()const{return dot(*this);}
};
static V point(double s,double c,double height){if(flat)return {s,c,height};return {(R-height)*sin(s/R),c,(R-height)*cos(s/R)};}
static double arc(V p){return flat?p.x:R*atan2(p.x,p.z);}
static double height(V p){return R-root(p.x*p.x+p.z*p.z);}

struct Form {
  float st,ct,ca,sa,c,hl,hw,bottom,top;
  int id, shape;
  unsigned query;
  // metres along the lot, across the lot and upwards from its base
  V local(V p)const{
    if(flat){const double a=p.x-st,b=p.y-c;return {ca*a+sa*b,-sa*a+ca*b,p.z-bottom};}
    const double a=p.x*ct-p.z*st, b=p.y-c;
    return {ca*a+sa*b, -sa*a+ca*b, R-p.x*st-p.z*ct-bottom};
  }
  V half()const{return {hl,hw,(top-bottom)*.5};}
  // Match the *entire* crown, including the 1% above the nominal tip, and
  // the lower round cap of the trunk. Keep nominal height for the species law.
  double lower()const{return shape==2?-.032*(top-bottom):0.;}
  double upper()const{return (shape==2?1.01:1.)*(top-bottom);}
  bool withdrawing(V a,V b)const{
    // Squared distance from a segment to an enclosing box is convex. Its
    // derivative here distinguishes a genuine retreat from cutting a corner.
    V p=local(a),v=local(b)-p;
    V g{p.x-clip(p.x,-hl,hl),p.y-clip(p.y,-hw,hw),p.z-clip(p.z,lower(),upper())};
    return g.len2()>25. && g.dot(v)>=-1.e-8;
  }
  double gap2(V p)const{
    const V a=local(p);
    return sq(maxd(0,absd(a.x)-hl))+sq(maxd(0,absd(a.y)-hw))+sq(maxd(0,maxd(lower()-a.z,a.z-upper())));
  }
};
struct Entry {int form, next;};
// Objects are inserted once into each cell touched. Zero-initialized linear memory is reserved,
// pages for the unvisited forest are never filled just because its capacity exists.
static Form forms[196608];
static Entry links[393216];
static int heads[NX*NY],used,linkCount;
static unsigned queryId;
static double out[48];
static float mesh[9*24576];
API double* output(){return out;}
API float* detail(){return mesh;}
API int count(){return used;}
API int addForm(int id,int shape,double s,double c,double l,double w,double bottom,double top,double angle){
  if(used>=196608||!(l>0&&w>0&&top>bottom))return 0;
  const double ca=cos(angle),sa=sin(angle),a=.55*(absd(ca)*l+absd(sa)*w)+.12,b=.5*(absd(sa)*l+absd(ca)*w)+.12;
  const int ix0=col(s-a),ix1=col(s+a),y0=row(c-b),y1=row(c+b);
  if(linkCount+(ix1-ix0+1)*(y1-y0+1)>=393216)return 0;
  forms[used]={(float)(flat?s:sin(s/R)),(float)(flat?1:cos(s/R)),(float)ca,(float)sa,(float)c,
               (float)(l*.5),(float)(w*.5),(float)bottom,(float)top,id,shape,0};
  for(int i=ix0;i<=ix1;i++)for(int j=y0;j<=y1;j++){
    int& head=heads[(i&(NX-1))*NY+j];
    links[++linkCount]={used,head};head=linkCount;
  }
  ++used;return 1;
}
// Query a conservative strip around a whole segment, with wrap through spoke zero.
// Straight camera rays can cut through the hub. There the short-arc shortcut is invalid.
template <typename F> static void scan(V a,V b,double radius,F take){
  double start=arc(a),end=arc(b);
  if(!flat&&end-start>Around*.5)end-=Around;
  if(!flat&&end-start<-Around*.5)end+=Around;
  const bool wide=(a-b).len2()>2500000.;
  const int lo=wide?0:col(mind(start,end)-radius*1.3-1);
  const int hi=wide?NX-1:col(maxd(start,end)+radius*1.3+1);
  const int y0=row(mind(a.y,b.y)-radius),y1=row(maxd(a.y,b.y)+radius);
  if(++queryId==0){for(int k=0;k<used;k++)forms[k].query=0;queryId=1;}
  for(int i=lo;i<=hi;i++)for(int j=y0;j<=y1;j++)
    for(int k=heads[(i&(NX-1))*NY+j];k;k=links[k].next){
      Form &f=forms[links[k].form];
      if(f.query==queryId)continue;
      f.query=queryId;
      take(f);
    }
}
// Oriented, expanded slab intervals for swept broad phase.
static bool slab(double x,double v,double half,double& lo,double& hi){
  if(absd(v)<1e-10)return absd(x)<=half;
  const double p=(-half-x)/v,q=(half-x)/v;
  lo=maxd(lo,mind(p,q));hi=mind(hi,maxd(p,q));return lo<=hi;
}
static double castBox(const Form& f,V a,V b,double r,double vertical=-1.){
  V p=f.local(a),d=f.local(b)-p,h=f.half();
  double t=0.,last=1.;
  const double lo=f.lower(),hi=f.upper();
  if(!slab(p.z-(hi+lo)*.5,d.z,(hi-lo)*.5+(vertical<0?r:vertical),t,last)||!slab(p.y,d.y,h.y+r,t,last)||!slab(p.x,d.x,h.x+r,t,last))return 2.;
  if(f.shape==3||f.shape==5){
    // Raked ends on a chord of the rim, or pitched eaves on a house.
    // Intersect two more planes. Preserve the open air above the lower edges.
    const bool roof=f.shape==5;
    const double u=roof?p.y:p.x,du=roof?d.y:d.x,w=roof?h.y:h.x;
    const double slope=roof?w/(2*h.z):w/(R-f.bottom);
    const double x=w+r*root(1+slope*slope);
    for(int sign=-1;sign<=1;sign+=2){
      const double dist=x-sign*u-slope*p.z,rate=sign*du+slope*d.z;
      if(absd(rate)<1.e-10){if(dist<0)return 2.;}
      else if(rate>0)last=mind(last,dist/rate);
      else t=maxd(t,dist/rate);
      if(t>last)return 2.;
    }
  }
  return t;
}
API int nearSite(double x,double y,double z,double radius) {
  V a{x,y,z};double best=sq(radius+22.);int id=-1;
  scan(a,a,radius+22.,[&](Form& f){double d=f.gap2(a);if(d<best){best=d;id=f.id;}});
  out[0]=root(best)-22.;return id;
}
API int ray(double x,double y,double z,double X,double Y,double Z,double radius){
  V a{x,y,z},b{X,Y,Z};int id=-1;double best=2.;
  scan(a,b,radius,[&](Form& f){const double t=castBox(f,a,b,radius);if(t<best){best=t;id=f.id;}});
  out[0]=best;return id;
}

// Distance to an edge, including the caps, as the aircraft travels along a segment.
static double segmentGap(V p,V q,V a,V b){
  const V x=q-p,y=b-a,w=p-a;
  const double xx=x.len2(),yy=y.len2(),xy=x.dot(y),wx=w.dot(x),wy=w.dot(y);
  double t=0,u=0;
  if(yy<1.e-14)t=xx>1.e-14?clip(-wx/xx,0,1):0;
  else if(xx<1.e-14)u=clip(wy/yy,0,1);
  else {
    const double k=xx*yy-xy*xy;
    if(k>1.e-13)t=clip((xy*wy-yy*wx)/k,0,1);
    u=clip((xy*t+wy)/yy,0,1);
    t=clip((xy*u-wx)/xx,0,1);
  }
  return (w+x*t-y*u).len2();
}
static bool inside(V x,V a,V b,V c,V n){
  return (b-a).cross(x-a).dot(n)>=0. && (c-b).cross(x-b).dot(n)>=0. && (a-c).cross(x-c).dot(n)>=0.;
}
static bool facet(V p,V q,double r2,V a,V b,V c){
  V n=(b-a).cross(c-a);double k=n.len2();
  if(k>1.e-14){
    const double u=(p-a).dot(n),v=(q-a).dot(n);
    if(u*v>0&&mind(u*u,v*v)>r2*k)return false;
    if(u*v<=0&&absd(u-v)>1.e-12&&inside(p+(q-p)*(u/(u-v)),a,b,c,n))return true;
    if(u*u<=r2*k&&inside(p,a,b,c,n))return true;
    if(v*v<=r2*k&&inside(q,a,b,c,n))return true;
  }
  return segmentGap(p,q,a,b)<=r2||segmentGap(p,q,b,c)<=r2||segmentGap(p,q,c,a)<=r2;
}
// A box expanded in three axes has square corners. A sphere cast around a
// wall does not. Compute the closest point on the actual solid, then advance
// to its separating plane. A tangent may need several progressively smaller
// steps. The unresolved end of a sub-micron approach counts as touching.
template <typename Gap> static double sweepSphere(V p,V q,double r,double start,Gap gap){
  const V v=q-p;
  double t=start;
  for(int i=0;i<28;i++){
    const V g=gap(p+v*t);
    const double length=root(g.len2());
    if(length<=r+1.e-7)return t;
    const double closing=-g.dot(v);
    if(closing<=0.)return 2.;
    t+=length*(length-r)/closing;
    if(t>1.+1.e-9)return 2.;
    t=mind(t,1.);
  }
  return t;
}
// A wall is a trapezoid extruded across the deck. A gable is a triangular
// extrusion along the house. Project onto the side segment, ridge or base.
static V prismGap(const Form& f,V p){
  const bool roof=f.shape==5,rim=f.shape==3;
  const double h=f.top-f.bottom;
  V g{p.x-clip(p.x,-f.hl,f.hl),p.y-clip(p.y,-f.hw,f.hw),p.z-clip(p.z,0,h)};
  if(!roof&&!rim)return g;
  const double w=roof?f.hw:f.hl,slope=roof?w/h:w/(R-f.bottom);
  const double u=roof?p.y:p.x;
  if(absd(u)<=w-slope*clip(p.z,0,h))return g;
  const double z=clip((p.z+slope*(w-absd(u)))/(1+slope*slope),0,h);
  (roof?g.y:g.x)=u-(u>=0?1:-1)*(w-slope*z);
  g.z=p.z-z;
  return g;
}
// Distance to the ellipsoid, not an ellipsoid whose radii have had the
// probe radius added. The latter misses real oblique grazes. The closest
// exterior point obeys a monotone scalar Lagrange-multiplier equation.
static V crownGap(V p,double a,double b){
  const double a2=a*a,b2=b*b,r2=p.x*p.x+p.y*p.y,z2=p.z*p.z;
  if(r2/a2+z2/b2<=1.)return {};
  const double u=a2*r2,v=b2*z2;
  double lo=0.,hi=root(u+v);
  for(int j=0;j<30;j++){
    const double t=(lo+hi)*.5;
    if(u/sq(a2+t)+v/sq(b2+t)>1.)lo=t;else hi=t;
  }
  return {p.x*lo/(a2+lo),p.y*lo/(a2+lo),p.z*lo/(b2+lo)};
}
static double solidContact(const Form& f,V p,V q,double r,double start){
  p=f.local(p);q=f.local(q);
  if(f.shape!=2&&f.shape!=4)return sweepSphere(p,q,r,start,[&](V x){return prismGap(f,x);});
  const bool shrub=f.shape==4;
  const double h=f.top-f.bottom;
  double stem=2.;
  if(!shrub)stem=sweepSphere(p,q,r+.032*h,start,[&](V x){x.z-=clip(x.z,0,.74*h);return x;});
  const double b=h*(shrub?.5:.37),mid=h*(shrub?.5:.64);
  p.z-=mid;q.z-=mid;
  return mind(stem,sweepSphere(p,q,r,start,[&](V x){return crownGap(x,f.hl,b);}));
}
struct Contact {V a,b; double r;};
struct Probe { double x,y,z,r; };
// Forward, right, down. Stations follow the profile of the user's 34 m craft.
// Separate tips, fins, gear and bells. No 22 m collision sphere at touchdown.
static constexpr Probe hull[]={
 {15.25,0,0,1.05},{13,0,0,1.55},{10,0,-.25,2.05},{7,0,0,2.12},{4,0,0,2.45},
 {1,0,0,2.48},{-2,0,0,2.5},{-5,0,0,2.6},{-8,0,0,2.65},{-11,0,0,2.6},{-14,0,0,2.45},
 {-16.8,1.3,0,1.65},{-16.8,-1.3,0,1.65},
 {-11,4,-1.9,1.97},{-11,-4,-1.9,1.97},{-13,5,-3.95,1.48},{-13,-5,-3.95,1.48},
 {0,3,0,1.35},{0,-3,0,1.35},{-3,4,0,1.8},{-3,-4,0,1.8},
 {-6,4.1,0,1.94},{-6,-4.1,0,1.94},{-9,4.15,0,1.95},{-9,-4.15,0,1.95},
 {-12,4.2,0,1.95},{-12,-4.2,0,1.95},{-8,6.25,0,1.6},{-8,-6.25,0,1.6},
 {-11,6.44,0,1.7},{-11,-6.44,0,1.7},{-13.5,7.6,0,1.64},{-13.5,-7.6,0,1.64},
 {-11.5,8.07,0,1.17},{-11.5,-8.07,0,1.17},{10,0,2.37,.67},{-3,3.5,2.33,.72},{-3,-3.5,2.33,.72}
};
static constexpr int probes=sizeof(hull)/sizeof(hull[0]);
static V previous[probes];
static V normalToWorld(const Probe& q){
  V f{out[8],out[9],out[10]},r{out[11],out[12],out[13]},d{out[14],out[15],out[16]};
  return f*q.x+r*q.y+d*q.z;
}
static V read3(const float* p){return {p[0],p[1],p[2]};}
#include "traffic.h"

// Seconds from the last observation. A and B share the same interval as the
// moving subject. A negative start denotes a past sweep through the last tick.
API int trackCast(double x,double y,double z,double X,double Y,double Z,double r,double t0,double t1){
  V a{x,y,z},b{X,Y,Z}; double best=2.;int id=-1;
  for(int i=0;i<tracked;i++){
    const auto &tr=traffic[i];
    const V from=t0<0?tr.last:t0==0?tr.now:tr.at(t0);
    const V to=t1==0?tr.now:tr.at(t1);
    const double hit=entryTime(a-from,b-to,r+tr.r,false);
    if(hit<best&&hit<=1.) {best=hit;id=tr.id;}
  }
  out[0]=best;return id;
}

// Rescue cell. The camera ray deliberately uses conservative lot bounds.
// Here the cell must fit through the open space between paired towers and
// hit the connecting bridge at its actual height. Leave the hull's contact
// history and the steering probes alone.
API int cellCast(double x,double y,double z,double X,double Y,double Z,double r){
  const V a{x,y,z},b{X,Y,Z};
  double best=2.;int id=-1;
  scan(a,b,r,[&](Form& f){
    double k=castBox(f,a,b,r);
    if(k>=best||k>1.)return;
    const int n=f.shape==1?triangles(f.id):0;
    if(n>0){
      double first=best;
      for(int i=0;i<n;i++){
        const float* p=mesh+9*i;
        const V u=read3(p),v=read3(p+3),w=read3(p+6);
        // A prefix test is monotone even when both endpoints miss.
        double lo=0.,hi=mind(1.,first);
        if(!facet(a,a+(b-a)*hi,r*r,u,v,w))continue;
        for(int j=0;j<16;j++){
          const double m=.5*(lo+hi);
          if(facet(a,a+(b-a)*m,r*r,u,v,w))hi=m;
          else lo=m;
        }
        first=hi;
      }
      k=first;
    }else k=solidContact(f,a,b,r,k);
    if(k<best&&k<=1.){id=f.id;best=k;}
  });
  out[0]=best;return id;
}
API int contact(double x,double y,double z,double X,double Y,double Z,int same,int gear){
  V a{x,y,z},b{X,Y,Z};Contact samples[probes];
  const int n=gear?probes:probes-3;
  for(int j=0;j<probes;j++){
    const V d=normalToWorld(hull[j]);
    samples[j]={a+(same?previous[j]:d),b+d,hull[j].r};
    previous[j]=d;
  }
  double best=2.;int id=-1,part=-1;
  scan(a,b,22,[&](Form& f){
    if(castBox(f,a,b,22)>1.)return;
    int trianglesCount=-1;
    for(int j=0;j<n;j++){
      const auto& t=samples[j];double k=castBox(f,t.a,t.b,t.r);
      if(k>=best||k>1)continue;
      if(f.shape==1){
        // Architecture uses the source triangle surfaces. The fast enclosing box
        // is not itself a crash (for example a gap between two tower tops).
        if(trianglesCount<0)trianglesCount=triangles(f.id);
        if(trianglesCount>0){
          bool hit=false;
          for(int i=0;i<trianglesCount;i++){
            const float* f0=mesh+i*9;
            if(facet(t.a,t.b,t.r*t.r,read3(f0),read3(f0+3),read3(f0+6))){hit=true;break;}
          }
          if(!hit)continue;
        }
      }else{
        k=solidContact(f,t.a,t.b,t.r,k);
        if(k>=best||k>1.)continue;
      }
      part=j;id=f.id;best=k;
    }
  });
  if(tracked)movingContact(samples,n,a,b,same!=0,best,id,part);
  out[0]=best;out[1]=part;return id;
}

// Predict in the moving deck frame. Follow measured velocity and curvature even
// during a slip, a turn across the pilot's line of sight, or axial translation.
// A second, straight prediction protects against a turn or thrust being released.
// When the wing rolls continuously a bank held for six seconds is the
// wrong forecast. Check all 60 segments of the pilot's dynamics rollout,
// including terrain-independent scenery and current moving observations.
static double rollKnots[61*3],forward[61*3];
API double* rollPath(){return rollKnots;}
API double* pathAxes(){return forward;}
static V knot(const double* data,int j){return {data[3*j],data[3*j+1],data[3*j+2]};}

// The 14 m low-obstacle forecast does not enclose a near-vertical tail.
// Every probe outside it fits one of these three balls on the fuselage
// axis, independent of roll. Fit both ends of every chord. Only apply the
// extra checks in the low zone and keep the upright overflight margin.
static double lowThreat(const Form& f,V a,V b,V from,V to,double best){
  // A 23 m envelope encloses all three stations in every attitude.
  if(best==0||castBox(f,a,b,23.)>1.)return best;
  static constexpr double along[][2]={{14.4,3.3},{-16.6,3.3},{-12.8,9.7}};
  for(const auto &station:along){
    const V p=a+from*station[0],q=b+to*station[0];
    const double hit=castBox(f,p,q,station[1]);
    if(hit<best && !(hit<.0001 && f.withdrawing(p,q)))best=hit;
  }
  return best;
}
API int scanRoll(int count,int axes){
  double earliest=7.,moving=7.,top=0.;int slot=-1,trafficSlot=-1;
  V p{rollKnots[0],rollKnots[1],rollKnots[2]};
  for(int j=1;j<=count && j<=60;++j){
    const double t=(j-1)*.10;
    if(t>=earliest && (!tracked||t>=4.||t>=moving))break;
    const V q=knot(rollKnots,j);
    if(t<earliest)scan(p,q,26,[&](Form& f){
      const bool low=f.top<35.;
      double hit=castBox(f,p,q,low?14.:25.);
      if(hit<.0001 && f.withdrawing(p,q))hit=2.;
      if(low && axes)hit=lowThreat(f,p,q,knot(forward,j-1),knot(forward,j),hit);
      if(hit>1)return;
      const double time=(j-1+hit)*.10;
      if(time<earliest){earliest=time;slot=f.id;out[2]=f.top;}
    });
    // Do not let an earlier static warning mask a crossing on the same
    // flight path if the host can still defer the static intervention.
    movingThreat(p,q,t,j*.10,moving,trafficSlot,top);
    p=q;
  }
  out[3]=trafficSlot;out[4]=moving;out[5]=top;
  if(moving<=earliest && trafficSlot>=0){out[0]=moving;out[1]=4;out[2]=top;return trafficSlot;}
  out[0]=earliest;out[1]=5;return slot;
}
API int predict(double s,double c,double h,double vs,double vc,double vh,
                double ax,double ay,double az,double bank,double g,double pitch,double roll,double yaw,double tx,double ty,double heading,int hold,
                int deck,double lever,double setS,double setC){
  const double speed=root(vs*vs+vc*vc+(hold?vh*vh:0));
  const double horizon=hold?clip(2.2+speed/3.5,3,26):6.0;
  const double spin=vs<0?-1:1;
  const double jets=.5*(tx*sin(heading)+ty*cos(heading));
  const double help=hold?0.:clip(spin*(9.81*g*tan(clip(bank+20*roll,-65,65)*TAU/360.)+yaw*mind(9.,speed*.06))+jets,-9.,9.);
  const int knots=(int)clip(6+speed*horizon/95,8,48);
  const double dt=horizon/knots;
  double first=horizon+1;int slot=-1,curve=-1;
  const double stickF=-clip(pitch,-1.,1.),stickR=clip(roll,-1.,1.);
  const bool windUp=absd(stickF)>.9||absd(stickR)>.9;
  const double climbLever=clip(2*lever-1,-1,1);
  const double climb=climbLever>.12?(climbLever-.12)*8/.88:climbLever<-.12?(climbLever+.12)*8/.88:0.;
  const bool aiming=absd(stickF)+absd(stickR)+absd(tx)+absd(ty)+absd(climb)>1.e-6;
  for(int branch=0;branch<(deck&&aiming?4:3);branch++){
    V p=point(s,c,h);
    double aS=0.,aC=0.,aH=0.,dS=vs,dC=vc,dH=vh;
    // Start with the last commanded velocity if it is available, bounded
    // by what the craft can really follow. No access to private pilot state.
    double kS=clip(setS,vs-13.,vs+13.),kC=clip(setC,vc-13.,vc+13.);
    for(int i=0;i<knots&&i*dt<=first;i++){
      double t=(i+1)*dt;
      // Persist measured acceleration for up to 2 s, then continue on that tangent.
      const double bend=t<2?.5*t*t:2.*(t-1.);
      double u=vs*t,v=vc*t,z=vh*t;
      if(branch==1){u+=ax*bend;v+=ay*bend;z+=az*bend;}
      if(branch==2){
        v+=.5*help*t*mind(4.,t);
        if(hold){
          double d=clip(.5*t*t,0,16);
          const double forward=-pitch+.1*tx,right=roll+.1*ty;
          u+=d*(forward*cos(heading)-right*sin(heading));
          v+=d*(forward*sin(heading)+right*cos(heading));
        }
      }
      if(branch==3){
        // Near-field deck-hold command in the moving floor frame (deck.cpp).
        // Include yaw in the stick axes and the lever's real dead band. The
        // original velocity and curved paths still cover an early release.
        // Bound command persistence so a distant obstacle is not a takeover.
        if(i*dt>=3.)break;
        const int sub=1+(int)(dt/.125);
        const double step=dt/sub;
        for(int j=0;j<sub;++j){
          const double yawAt=heading+clip(yaw,-1.,1.)*(TAU/30.)*(i*dt+(j+.5)*step);
          const double co=cos(yawAt),si=sin(yawAt);
          const double f=stickF*10+clip(tx,-1.,1.),right=stickR*10+clip(ty,-1.,1.);
          if(windUp){
            kS+=step*1.5*(stickF*co-stickR*si);
            kC+=step*1.5*(stickF*si+stickR*co);
          }else{
            double length=root(kS*kS+kC*kC);
            if(length>.0001){double scale=maxd(0.,1-2*step/length);kS*=scale;kC*=scale;}
          }
          const double ns=dS+step*clip(.6*(kS+f*co-right*si-dS),-3.,3.);
          const double nc=dC+step*clip(.6*(kC+f*si+right*co-dC),-3.,3.);
          const double nh=dH+step*clip(climb-dH,-5.,5.);
          aS+=.5*step*(dS+ns);aC+=.5*step*(dC+nc);aH+=.5*step*(dH+nh);
          dS=ns;dC=nc;dH=nh;
        }
        u=aS;v=aC;z=aH;
      }
      const V q=point(s+u*R/maxd(4200,R-h-z*.5),c+v,h+z);
      scan(p,q,26,[&](Form& f){
        const bool low=f.top<35;
        // Dynamic width for a wing over a short tree. Preserve space on the
        // deck beside signed taxiways and crew structures.
        const double r=low?(hold?13.5:14.0):25.0;
        const double hit=castBox(f,p,q,r);
        if(hit>1)return;
        if(hit<.0001 && f.withdrawing(p,q))return;
        const double when=t-dt+hit*dt;
        if(when<first){first=when;slot=f.id;curve=branch;out[2]=f.top;}
      });
      const double before=first;
      movingThreat(p,q,i*dt,t,first,slot,out[2]);
      if(first<before)curve=4;
      p=q;
    }
    // An urgent velocity warning must survive refinement even when a
    // speculative steering branch happens to find a closer obstacle.
    if(branch==0)out[6]=slot>=0 && first<=1.25;
  }
  out[0]=first;out[1]=curve;return slot;
}
API void steer(double c,double altitude,double vs,double vc,double vh,double airspeed,
               double pitch,double bank,double yaw,int hold,int low,int centre){
  citySteer(out,c,altitude,vs,vc,vh,airspeed,pitch,bank,yaw,hold!=0,low!=0,centre!=0);
}
