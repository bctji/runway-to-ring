// Web 13 · A fictional sealed emergency seat, independent of the electrical
// network and of the remaining airframe. The view only observes this state.
#include "deck_internal.h"
#include <algorithm>
#include <cmath>

namespace oc {
namespace {
constexpr double Radius=.71;
// E-01 has a one-shot booster separate from the ship. Integral of a
// trapezoid with a short rise and tail. Sampling a whole impulse over
// each slice keeps the burn independent of collision subdivision.
double burnTime(double age) {
    constexpr double edge=.02,end=.22;
    const double t=clampd(age,0.,end);
    if(t<edge)return .5*t*t/edge;
    if(t>end-edge)return end-edge-.5*(end-t)*(end-t)/edge;
    return t-.5*edge;
}
enum { Rail=1, Ballistic, Drogue, Main, Supported, Lost };
enum { Clear=0, Surface, Structure, Obstacle, Reserve, Heat, Cabin, Airframe };
enum { Planet=0, Valley, Space };
struct Conditions {
    V3 up, surface, gas;
    double height, rho;
    int region;
    V3 local;
};

Conditions conditions(const State& s,V3 r,double t) {
    const V3 spin=cross({0.,0.,WE},r);
    const double alt=norm(r)-RE;
    Conditions o{unit(r),spin,spin,alt,0,alt<100000?Planet:Space,{}};
    if(ring.valid && norm(r-ringPos(t))<6300.) {
        const auto f=deck::frameAt(t);
        const auto a=deck::toRing(f,r-f.c);
        o.local=a;
        const double rho=std::hypot(a.x,a.z);
        if(rho>1000. && rho<OC_RING_HULL_M+Radius && std::fabs(a.y)<OC_RING_WIDTH_M/2.+Radius) {
            o.region=Valley;
            o.height=OC_RING_FLOOR_M-rho;
            o.up=deck::fromRing(f,{-a.x/rho,0.,-a.z/rho});
            o.surface=f.vc+cross(f.y*RING_SPIN,r-f.c);
            o.gas=o.surface;
            double air[OC_AIR_FIELDS];V3 gas;
            if(ringAirAt(s,t,r,air,&gas)){o.rho=air[OC_AIR_RHO];o.gas=gas;}
            return o;
        }
    }
    if(alt<20000)o.height-=hillAt(r,t);
    const auto air=atmosphere(alt);
    o.rho=air.rho;
    if(alt<100000 && s.wind.strength>0)o.gas=o.gas+windAt(s.wind,r,t);
    return o;
}
void measure(Rescue13& c,const Conditions& o) {
    c.speed=norm(c.v-o.gas);c.density=o.rho;c.q=.5*o.rho*c.speed*c.speed;
    c.height=o.height;c.region=o.region;c.vertical=dot(c.v-o.surface,o.up);
}
// A substep can end the flight before the host tick ends. Keep that
// final point fixed relative to the obstacle through the remaining
// fraction of the tick. Otherwise the camera can jump along the orbit.
void carryToTick(Rescue13& c,double at,double end) {
    if(at>=end)return;
    if(c.region==Valley){
        const auto a=deck::frameAt(at),b=deck::frameAt(end);
        c.r=b.c+deck::fromRing(b,deck::toRing(a,c.r-a.c));
    }else if(c.region==Planet)c.r=rotateAbout(c.r,{0.,0.,1.},WE*(end-at));
}
void finish(Rescue13& c,int reason) {
    c.phase=Lost;c.cause=reason;
}
// Orbiting cell has attitude dampers. Level slowly, never replace a tracked
// head rotation with an animation or snap an inverted pilot through 180°.
void settle(Rescue13& c,V3 up,double dt) {
    const double angle=std::acos(clampd(dot(up,c.up),-1.,1.));
    if(angle<1.e-8)return;
    const auto axis=cross(c.up,up);
    const V3 n=norm(axis)>1.e-7?unit(axis):c.forward;
    const double step=std::fmin(.72*dt,angle*(1-std::exp(-2.8*dt)));
    c.up=unit(rotateAbout(c.up,n,step));
    const auto v=rotateAbout(c.forward,n,step);
    c.forward=unit(v-c.up*dot(c.up,v));
}
bool begin(State& s) {
    if(s.cell.phase||s.crashed||s.dock.held)return false;
    const double t=timeOf(s), mass=flightMass(s),remain=mass-CELL_MASS13;
    if(!(remain>0.))return false;
    auto& c=s.cell;c.phase=Rail;c.at=s.n;
    c.reserve=900.;
    c.forward=rot(s.q,{1,0,0});c.rail=c.up=rot(s.q,{0,0,-1});
    const V3 arm={10.50,0.,-1.45};
    // A canted rail clears a stationary fuselage as well as a moving one.
    // The mount takes the rail reaction. Once separated the following
    // boost reacts against its own exhaust, never the abandoned ship.
    const V3 impulse={1.6,4.8,-8.5};
    const V3 slip=cross(s.w,arm)+impulse;
    c.r=s.r+rot(s.q,arm);
    c.v=s.v+rot(s.q,slip);
    // Point release, no fuel gift. Account for the velocity of the pilot's
    // station and the equal/opposite impulse on the remaining vehicle.
    const double k=CELL_MASS13/remain;
    s.v=s.v-rot(s.q,slip)*k;
    const V3 torque=cross(arm,impulse)*(-CELL_MASS13);
    s.w=s.w+V3{torque.x/IXX,torque.y/IYY,torque.z/IZZ};
    measure(c,conditions(s,c.r,t));
    s.guard.next=0;
    return true;
}
}
void advanceCell13(State& s){
    auto& c=s.cell;
    if(!c.phase||c.phase>=Supported)return;
    const double t=timeOf(s)-OC_DT;
    // Resolve thin structures and changes in the Ring air against *local*
    // travel. Orbital speed alone never demands hundreds of substeps.
    const int slices=std::clamp(1+int(c.speed*OC_DT/.5),2,24);
    const double dt=OC_DT/slices;
    for(int i=0;i<slices;i++){
        const double now=t+dt*i,age=(s.n-c.at-1)*OC_DT+dt*i;
        const auto a=conditions(s,c.r,now);
        measure(c,a);
        c.reserve=std::fmax(0.,c.reserve-dt);
        if(c.reserve==0){carryToTick(c,now,timeOf(s));finish(c,Reserve);return;}
        if(c.phase==Rail&&age>=.30)c.phase=Ballistic;
        // Preserve the launch arc. The braking chute can arrest a fast
        // forward escape sooner. Main deployment waits for the climb to ease.
        if(c.phase==Ballistic&&age>.65&&c.clear&&a.rho>.015&&c.q<38000.&&
           (c.vertical<=9.||c.speed>75.))c.phase=Drogue;
        if(c.phase==Drogue&&c.vertical<=4.&&c.speed<71.&&c.q<2400.&&age>1.0&&a.rho>.055)c.phase=Main;
        if(c.phase==Main)c.chute=std::fmin(1.,c.chute+dt/1.35);
        const double area=.68+(c.phase>=Drogue?2.4:0.)+68.*c.chute*c.chute;
        // Bounded quadratic drag in the local gas frame. No parachute
        // thrust in a vacuum. A separate heat budget belongs to the cell.
        const double drag=.5*area*a.rho*c.speed*dt/CELL_MASS13;
        const auto boost=c.rail*(20.5*G0*(burnTime(age+dt)-burnTime(age)));
        const V3 dv=boost+(a.gas-c.v)*(drag/(1+drag));
        c.load=norm(dv)/(G0*dt);
        c.heat=std::fmax(0.,c.heat+dt*(std::sqrt(a.rho)*std::pow(c.speed/1000.,3)*.05-.0018));
        if(c.heat>=1){carryToTick(c,now,timeOf(s));finish(c,Heat);return;}
        if(c.load>28.){carryToTick(c,now,timeOf(s));finish(c,Cabin);return;}
        const auto old=c.v;
        const double m=norm(c.r);
        const auto gravity=c.r*(-MU/(m*m*m));
        c.v=old+gravity*dt+dv;
        c.r=c.r+(old+c.v)*(.5*dt);
        const auto b=conditions(s,c.r,now+dt);
        measure(c,b);
        if(age>.35&&b.region!=Space)settle(c,b.up,dt);
        if(!c.clear && norm(c.r-s.r-rot(s.q,{10.50,0.,-1.45}))>3.2 && age>.11)c.clear=1;
        if(ring.valid && norm(c.r-ringPos(now+dt))<6000 &&
           dockTouches(s,b.local,Radius)>0){carryToTick(c,now+dt,timeOf(s));finish(c,Structure);return;}
        if(c.height<=1.20 && (b.region==Planet||b.region==Valley)){
            c.impact=norm(c.v-b.surface);
            if(c.impact>11.5||!c.clear){carryToTick(c,now+dt,timeOf(s));finish(c,Surface);return;}
            c.r=c.r+b.up*(1.20-c.height);c.height=1.20;
            carryToTick(c,now+dt,timeOf(s));
            c.phase=Supported;c.v=conditions(s,c.r,timeOf(s)).surface;c.vertical=0;return;
        }
    }
    // Check the hull in its own frame after separation, independent of
    // the airframe's subsequent crash/parking outcome.
    const auto p=irot(s.q,c.r-s.r);
    if(c.clear && std::abs(p.x)<16. && std::abs(p.z)<1.60 &&
       std::abs(p.y)<(p.x<-1?std::fmin(8.,2.1-.41*p.x):1.55))finish(c,Airframe);
}
void cellHash13(const State& s,unsigned& h){
    const auto& c=s.cell;
    const double v[]={double(c.phase),double(c.cause),double(c.region),double(c.at),double(c.clear),
        c.r.x,c.r.y,c.r.z,c.v.x,c.v.y,c.v.z,c.up.x,c.up.y,c.up.z,c.forward.x,c.forward.y,c.forward.z,
        c.rail.x,c.rail.y,c.rail.z,c.chute,c.reserve,c.heat,c.impact};
    hashDoubles(h,v,sizeof v/sizeof *v);
}
} // namespace oc

extern "C" int oc_escape13(){
    if(oc::absent19(oc::g))return 0;
    if(!oc::begin(oc::g))return 0;
    oc::writeOut();return 1;
}
extern "C" void oc_cell_blocked13(double fraction,double x,double y,double z){
    using namespace oc;
    auto& c=g.cell;
    if(!c.phase||!std::isfinite(fraction)||!std::isfinite(x+y+z)||fraction<0||fraction>1)return;
    // The fraction is measured in the obstacle frame. During one tick
    // the entire Ring translates about 150 m. Back up only the cell's
    // travel *relative* to it, keeping both clocks on the current tick.
    const V3 delta={x,y,z};
    if(norm(delta)>512.||c.region==Space)return;
    const double t=timeOf(g);
    const auto travel=c.region==Valley?deck::fromRing(deck::frameAt(t),delta)
        :rotateAbout(site.e*x+site.n*y+site.u*z,{0.,0.,1.},WE*t);
    c.r=c.r+travel*(fraction-1.);
    measure(c,conditions(g,c.r,t));
    finish(c,Obstacle);
}
extern "C" void oc_abandoned_hit13(int inRing){
    using namespace oc;
    if(!g.cell.phase||g.crashed)return;
    if(inRing)dockWreck(g,OC_DOCK_HIT_DECK,OC_DOCK_PART_BODY,0);
    else g.crashed=1;
    writeOut();
}
extern "C" const double* oc_cell13(){
    using namespace oc;
    const auto& c=g.cell;if(!c.phase)return nullptr;
    const double t=timeOf(g);
    const auto p=sitePos(c.r,t),up=siteDir(c.up,t),f=siteDir(c.forward,t);
    const auto a=conditions(g,c.r,t);
    static double data[34];int i=0;
    auto add=[&](double x){data[i++]=x;};
    auto vec=[&](V3 v){add(v.x);add(v.y);add(v.z);};
    add(c.phase);add(c.cause);add(c.region);add(c.clear);add((g.n-c.at)*OC_DT);
    vec(p);vec(up);vec(f);vec(a.local);
    add(c.height);add(c.vertical);add(c.speed);add(c.density);add(c.q);add(c.chute);
    add(c.reserve);add(c.heat);add(c.impact);add(c.load);
    vec(c.r);vec(c.v);add(norm(c.r-g.r));return data;
}

// Web 14 · Advice for an immediate release. No oc_step, command writes,
// collision-guard lookahead, display updates or recorder calls. In particular
// a forecast must never offer its trial separation to the live flight.
namespace oc {
namespace {
// The cell tests clearance and later re-contact against a moving hull. Model
// its coast, not future interventions by a crew or either guard. Airborne, use
// the flight integrator with hands off, retaining any automatic power setting.
// On its wheels, carry the current roll in the local surface frame. This
// avoids simulating a landing-gear controller or inventing a parked free fall.
void coastHull14(State& s) {
    if (!s.deck.onDeck && !s.onGround) {
        s.torque=s.rcs={};
        s.steer=s.brake=0;
        driveFollows(s,(s.autoMode!=OC_AUTO_OFF || s.guard.flying || s.sas==OC_SAS_DECK)?s.thr:0.);
        integrate(s);
    } else {
        const double t=timeOf(s);
        if (s.deck.onDeck) {
            const auto a=deck::frameAt(t), b=deck::frameAt(t+OC_DT);
            const V3 relative=s.v-a.vc-cross(a.y*RING_SPIN,s.r-a.c);
            const V3 p=deck::toRing(a,s.r-a.c+relative*OC_DT);
            s.r=b.c+deck::fromRing(b,p);
            s.v=b.vc+cross(b.y*RING_SPIN,s.r-b.c)+deck::fromRing(b,deck::toRing(a,relative));
        } else {
            const V3 axis={0,0,1};
            const V3 relative=s.v-cross(axis*WE,s.r);
            s.r=rotateAbout(s.r+relative*OC_DT,axis,WE*OC_DT);
            s.v=cross(axis*WE,s.r)+rotateAbout(relative,axis,WE*OC_DT);
        }
        const double speed=norm(s.w), half=speed*OC_DT*.5;
        if (speed>0) {
            const auto v=s.w*(std::sin(half)/speed);
            s.q=qunit(qmul(s.q,{std::cos(half),v.x,v.y,v.z}));
        }
    }
    ++s.n;
}
}
}

extern "C" const double* oc_escape_path14() {
    using namespace oc;
    // Only the separate result buffer persists, valid until the next query.
    // The wind sampler also counts calls for tests. Leave even that unchanged.
    struct RestoreWind {
        long long before=windCalls;
        ~RestoreWind(){windCalls=before;}
    } restore;
    State f=g;
    if (!begin(f)) return nullptr;
    constexpr int Steps=150, Header=6, Width=16;
    static double data[Header+(Steps+1)*Width];
    data[0]=14;data[1]=double(f.n);data[2]=0;
    data[3]=Width;data[4]=OC_DT;data[5]=Steps;
    const auto& c=f.cell;
    for (int i=0;i<=Steps;++i) {
        if (i) {
            coastHull14(f);
            advanceCell13(f);
        }
        const double t=timeOf(f);
        // Each endpoint is in the obstacle frame at *its own* instant.
        // Joining ECI positions would add ~150 m of spurious motion per tick.
        const auto a=conditions(f,c.r,t);
        const V3 point=c.region==Valley?a.local:sitePos(c.r,t);
        const int part=c.cause==Structure?dockTouches(f,a.local,Radius):0;
        const double row[]={double(c.phase),double(c.cause),double(c.region),double(c.clear),
            point.x,point.y,point.z,c.height,c.speed,c.vertical,c.density,
            c.chute,c.load,c.heat,c.impact,double(part)};
        static_assert(sizeof row==Width*sizeof(double));
        for (int j=0;j<Width;++j) {
            if (!std::isfinite(row[j])) return nullptr;
            data[Header+i*Width+j]=row[j];
        }
        data[2]=i+1;
        if (c.phase>=Supported) break;
    }
    return data;
}
