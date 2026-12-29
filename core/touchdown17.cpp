// Air and surface coupling for Web 17. The geometry is craft-shape.js in
// forward/right/down. Closure coefficients are choices for this fictional
// vehicle. This is neither a CFD solution nor a measured aircraft data set. MIT.
#include "touchdown17.h"
#include "deck_internal.h"
#include "tv_internal.h"
#include <cmath>

namespace oc::td17 {
namespace {
constexpr double radius[] = {.45,.55,.55}; // wheel radii, m
constexpr double inertiaMass[] = {65.,115.,115.}; // summed I/r² per strut, kg
constexpr double maxRange = 180.;

double sq(double x) { return x*x; }
double fade(double x) {
    const double u=clampd(x,0.,1.);
    return u*u*(3.-2.*u);
}

// Surface is local over Earth, cylindrical in the rotating Ring. The input
// velocity has had the *moving air*, including co-rotation and wind, removed.
V3 radial(const Surface& a, V3 arm) {
    return a.up*(a.h-OC_RING_FLOOR_M) + arm - a.axis*dot(a.axis,arm);
}
double clearance(const Surface& a, V3 arm) {
    return a.ring ? OC_RING_FLOOR_M-norm(radial(a,arm)) : a.h+dot(a.up,arm);
}
bool aboveFloor(const Surface& a, V3 at) {
    return !a.ring || std::fabs(a.across+dot(at,a.axis))<=OC_RING_WIDTH_M*.5;
}

// The images of a finite wing reduce its induced downwash. Use the usual
// 16 h/span interpolation on the two half-wings, retaining profile, wave
// and vortex drag. Only the attached potential part of the delta's lift
// slope gains incidence, with finite aspect ratio and span efficiency.
void wing(Effects& e, const Surface& a, V3 vb, double density, double sound) {
    if(a.h>2.*SPAN || vb.x<=1. || a.up.z>=0.)return;
    const double speed=norm(vb), mach=speed/sound;
    if(mach>=1. || std::fabs(vb.z)>vb.x*std::tan(ALPHA_BURST))return;
    const V3 along=vb*(1./speed);
    const double alpha=std::atan2(vb.z,vb.x);
    const double incidence=fade((ALPHA_BURST-std::fabs(alpha))/(12.*D2R))
        *fade((1.-mach)/.28)*fade((.55-std::fabs(along.y))/.3)*sq(a.up.z);
    if(incidence<=0.)return;
    const double sa=std::sin(alpha), ca=std::cos(alpha);
    const double potential=KP_LIFT*sa*ca*ca;
    const double aspect=SPAN*SPAN/S_REF, efficiency=.78;
    const double k=1./(PI*aspect*efficiency);
    const V3 lift=unit(cross({0,1,0},along));
    for(int side=-1;side<=1;side+=2) {
        const V3 panel{-5.,side*SPAN*.25,.60};
        if(!aboveFloor(a,panel))continue;
        const double h=std::fmax(0.,clearance(a,panel));
        const double image=incidence*fade((1.5*SPAN-h)/(.5*SPAN))/(1.+sq(16.*h/SPAN));
        // Only part of the low-aspect delta is an attached lifting line.
        const double gain=1./(1.-.32*KP_LIFT*k*image);
        const double qHalf=.25*density*speed*speed*S_REF;
        const double extra=qHalf*potential*(gain-1.);
        const double saved=qHalf*k*sq(potential)*std::fmax(0.,1.-(1.-image)*sq(gain));
        const V3 force=lift*extra + along*saved;
        e.force=e.force+force;
        // Centre of the pressure increment, separate from the clearance
        // sample. A low wing sees a different image and puts a roll on it.
        e.moment=e.moment+cross({-.15*CHORD,panel.y,panel.z},force);
        e.lift+=extra;
        e.saved+=saved;
    }
}

// The first four joints are .32 m apart. The fifth carries the 1.37 m
// petalled bell. At full swivel the exit is about 0.8 m off the ground.
V3 bellAt(int side, double nozzle, V3 gimbal) {
    V3 arm{-15.65,side*tv::BELL_OUT,-.05};
    for(int k=1;k<5;++k){
        const double theta=k*nozzle/5.;
        arm=arm+V3{-std::cos(theta),0,std::sin(theta)}*.32;
    }
    const double theta=nozzle-gimbal.y-side*gimbal.x;
    const double c=std::cos(gimbal.z);
    return arm+V3{-std::cos(theta)*c,std::sin(gimbal.z),std::sin(theta)*c}*1.37;
}

// These are momentum fluxes, not three copies of engine thrust. Their vector
// sum is the opposite of the delivered drive, including lost feeds and
// commanded differential gimbal. The forward jet exits the belly door. Its
// mechanical lift arm in tvDrive remains unchanged.
V3 exhaust(const Plume& p,int i) {
    const double down=p.thrust*std::sin(p.nozzle);
    if(!i)return {0,0,down*(1.-tv::BELL_DOWN)};
    const int side=i==1?-1:1;
    const double axial=p.thrust*std::cos(p.nozzle), vertical=tv::BELL_DOWN*down;
    const double theta=p.gimbal.y+side*p.gimbal.x, c=std::cos(theta), sn=std::sin(theta);
    const double cy=std::cos(p.gimbal.z);
    return V3{-(axial*c+vertical*sn)*cy, std::hypot(axial,vertical)*std::sin(p.gimbal.z),
              (vertical*c-axial*sn)*cy}*(.5*(1.+side*p.bias));
}

void jets(Effects& e, const Surface& a, V3 vb, double rho, Plume p, double scale) {
    if(a.h>maxRange+20. || p.thrust<=0.)return;
    const double sigma=clampd(rho/OC_AIR_FLOOR_RHO,0.,1.);
    const double airspeed2=dot(vb,vb)-sq(dot(a.up,vb));
    const double retained=1./(1.+std::fmax(0.,airspeed2)/sq(42.));
    double reach[3]{};
    for(int i=0;i<3;++i){
        const V3 arm=i ? bellAt(i==1?-1:1,p.nozzle,p.gimbal) : V3{6.475,0,1.};
        Jet& j=e.jet[i];
        const double h=j.clearance=clearance(a,arm);
        if(h<=0 || !aboveFloor(a,arm))continue;
        const V3 flow=exhaust(p,i);
        const double momentum=norm(flow);
        if(momentum<=0)continue;
        const V3 way=flow*(1./momentum);
        double facing=-dot(a.up,way);
        if(facing<=.12)continue;
        double distance=h/facing;
        if(a.ring){
            const V3 r=radial(a,arm), d=way-a.axis*dot(way,a.axis);
            const double A=dot(d,d), B=dot(r,d);
            if(A<=1.e-8)continue;
            distance=(std::sqrt(B*B+A*(sq(OC_RING_FLOOR_M)-dot(r,r)))-B)/A;
            facing=(B+A*distance)/OC_RING_FLOOR_M;
        }
        const V3 strike=arm+way*distance;
        if(!(distance>0 && distance<maxRange) || !aboveFloor(a,strike))continue;
        j.strike=strike;
        const double aperture=i?1.:.78;
        j.radius=std::fmax(aperture,distance*(.095+.22*(1.-sigma)));
        // A finite footprint disperses the momentum. A grazing beam or an
        // almost-vacuum layer cannot sustain a wall jet or return a fountain.
        const double coupling=fade((facing-.12)/.30)*fade((maxRange-distance)/35.)*sigma;
        j.normal=momentum*facing*coupling;
        j.pressure=j.normal*facing/(PI*sq(j.radius));
        j.wash=std::sqrt(j.pressure/std::fmax(rho,.1));
        e.wash=std::fmax(e.wash,j.wash);
        e.normal+=j.normal;
        // Pressure deficit under the body. Saturation prevents an inverse
        // square singularity as a tilted nozzle nearly meets the surface.
        const double near=fade((32.-distance)/12.);
        const double pull=scale*j.normal*retained*near*.068/(1.+sq(distance/(2.*aperture)));
        e.suction+=pull;
        e.moment=e.moment+cross(arm*.40,a.up*(-pull));
        reach[i]=j.normal*near/(1.+sq(distance/(4.*aperture)));
    }
    // Two spreading wall jets meet between their impact points. Weak or
    // remote jets have little momentum left at that intersection. The rising
    // stream must still reach the underside, not just a point aft of it.
    for(int i=0;i<3;++i)for(int k=0;k<i;++k){
        if(reach[i]<=0 || reach[k]<=0)continue;
        const V3 left=e.jet[i].strike,right=e.jet[k].strike;
        const double separation=norm(left-right);
        const double radiusSum=e.jet[i].radius+e.jet[k].radius;
        const double blend=std::sqrt(reach[i])/(std::sqrt(reach[i])+std::sqrt(reach[k]));
        const V3 meet=left+(right-left)*blend;
        const double intercept=fade((18.-std::fabs(meet.x))/5.)*fade((8.-std::fabs(meet.y))/4.)
            *fade(separation/radiusSum)*sq(std::fmax(0.,-a.up.z));
        const double paired=2.*reach[i]*reach[k]/(reach[i]+reach[k]);
        const double push=.095*paired*retained*intercept/(1.+sq(separation/(7.*radiusSum)));
        e.fountain+=push;
        e.moment=e.moment+cross(meet*.40,a.up*push);
    }
    e.force=e.force+a.up*(e.fountain-e.suction);
}
} // namespace

Plume drive(const State& s,double thrust){
    return {thrust,s.nozzle,s.sys.enabled?s.sys.bias:0.,
            s.tv.flying?V3{s.tv.twist,s.tv.up,s.tv.side}:V3{}};
}
Effects nearSurface(Surface a,V3 through,double rho,double sound,Plume p,double scale){
    Effects e{};
    if(!(rho>0 && sound>0 && a.h>0. && a.h<maxRange+20.))return e;
    wing(e,a,through,rho,sound);
    jets(e,a,through,rho,p,scale);
    return e;
}
Effects at(const State& s,double t,V3 r,Q q,V3 through,const Air& air,
           bool inRing,double thrust,bool nominal,Surface* surface){
    if(!s.td17.enabled)return {};
    Surface a{};
    if(inRing){
        const V3 d=r-ringPos(t);
        a.across=dot(d,ring.axis);
        const V3 outward=d-ring.axis*a.across;
        a.h=OC_RING_FLOOR_M-norm(outward);
        a.up=irot(q,unit(outward)*-1.);
        a.axis=irot(q,ring.axis);
        a.ring=true;
    }else{
        const double altitude=norm(r)-RE;
        if(altitude>12000.)return {};
        a.h=altitude-hillAt(r,t);
        a.up=irot(q,unit(r));
    }
    if(surface)*surface=a;
    return nearSurface(a,through,air.rho,air.sound,drive(s,thrust),
                       inRing&&!nominal?1.+s.ringAir.suckOff:1.);
}
Effects now(const State& s,const Local& l,bool nominal){
    const double thrust=s.prop>0 ? s.thr*T_MAX*(nominal?forecastDrive(s):driveAvailable(s)*(1.+s.deck.dThrust)) : 0.;
    return at(s,timeOf(s),s.r,s.q,l.vAirBody,l.air,l.inRing,thrust,nominal);
}

void beginTick(State& s){
    for(auto& w:s.td17.wheel)w.load=w.speed=w.slipJ=w.brakeJ=0.;
}
void sample(const State& s,Stage& k,const Stage* from,double dt){
    k.washN=0.;
    for(int i=0;i<3;++i){
        const double u=s.td17.wheel[i].rim+(from ? dt*from->wheel[i].accel : 0.);
        // Bearing losses when unloaded. A retracted wheel is spun down by
        // the snubber. This work cannot put a rubber mark on the ground.
        const double damp=legPresent(s,i)?.08:3.;
        k.wheel[i]={u,-damp*u,0,0,0,0};
    }
}
double tyre(const State& s,Stage* stage,int i,double n,double vf,double vl,
            double& side,double& reaction){
    const double m=inertiaMass[i];
    const double u=stage ? stage->wheel[i].rim : s.td17.wheel[i].rim;
    // The contact and brake torques act on the SAME inertia. The slope
    // limits below bound each relaxation rate to 400/s, giving |lambda h|
    // <=1.6 at the 2 ms contact substep. This avoids a numerical lock or a
    // step that jumps directly from no spin to rolling on the first touch.
    const double slip=vf-u;
    const double k=std::fmin(400.*m,22.*n/std::fmax(8.,std::fabs(vf)));
    const double roll=.02*n*std::tanh(vf/.5);
    const double maxForce=.80*n;
    side=clampd(side,-maxForce,maxForce);
    const double room=std::sqrt(std::fmax(0.,maxForce*maxForce-side*side));
    const double traction=clampd(k*slip,-room,room);
    const double brakeLimit=i ? .50*n*clampd(s.brake,0.,1.) : 0.;
    const double brake=clampd(400.*m*u,-brakeLimit,brakeLimit);
    reaction=(traction-brake)*radius[i];
    if(stage)stage->wheel[i]={u,(traction-brake)/m,n,vf,traction*slip+side*vl,brake*u};
    return traction+roll;
}
void accept(State& s,const Stage (&k)[4],double dt){
    for(int j=0;j<4;++j){
        const double h=dt*((j==0 || j==3)?1.:2.)/6.;
        s.td17.washNs+=k[j].washN*h;
        for(int i=0;i<3;++i){
            const auto& a=k[j].wheel[i];
            auto& w=s.td17.wheel[i];
            w.rim+=a.accel*h;
            w.angle+=a.rim*h/radius[i];
            if(a.load>0.)w.speed=a.speed;
            w.load+=a.load*(h/OC_DT);
            w.slipJ+=a.slipW*h;
            w.brakeJ+=a.brakeW*h;
            w.totalSlipJ+=a.slipW*h;
            w.totalBrakeJ+=a.brakeW*h;
        }
    }
    for(auto& w:s.td17.wheel)w.angle=std::remainder(w.angle,2.*PI);
}
void hash(const Ledger& d,unsigned& value){
    const double head[]={17.,d.serviced,d.washNs};
    hashDoubles(value,head,3);
    for(const auto& w:d.wheel){
        const double values[]={w.rim,w.angle,w.load,w.speed,w.slipJ,w.brakeJ,w.totalSlipJ,w.totalBrakeJ};
        hashDoubles(value,values,8);
    }
}

int serviceReason(const State& s, int requiredPad){
    if(!s.td17.enabled || absent19(s))return OC_SERVICE17_DISABLED;
    if(s.crashed || s.cell.phase || s.dock.held || !(s.prop>=0. && s.prop<=M_PROP0))
        return OC_SERVICE17_DAMAGED;
    if(!ring.valid || !ringOpen(s) || !s.deck.near || !s.deck.onDeck)return OC_SERVICE17_POSITION;
    if(!supportedGear(s))return OC_SERVICE17_GEAR;
    const double t=timeOf(s);
    const auto f=deck::frameAt(t);
    const auto over=deck::overOf(s.r,s.v,f);
    const int pad=deck::nearestPad(over);
    if(requiredPad>=0 && pad!=requiredPad)return OC_SERVICE17_POSITION;
    if(pad<0 || pad>=OC_DECK_PADS || !(over.h>0. && over.h<4.))return OC_SERVICE17_POSITION;
    const double angle=deck::padAngle(pad);
    if(!(std::hypot(deck::arcTo(over,angle),over.c)<OC_DECK_PAD_RADIUS_M))return OC_SERVICE17_POSITION;
    if(!(norm(over.u)<.05 && norm(s.w-irot(s.q,ring.axis*RING_SPIN))<.01))return OC_SERVICE17_MOVING;
    if(!(s.brake>.5))return OC_SERVICE17_BRAKE;
    if(!(s.thr==0. && norm(s.rcs)<=.001) || s.autoMode==OC_AUTO_TAKEOFF)return OC_SERVICE17_DRIVE;
    if(s.sys.enabled) {
        const auto& skin=s.sys.skin;
        if(skin.feedLost[0] || skin.feedLost[1])return OC_SERVICE17_DAMAGED;
        if(!(skin.zone[ship12::Port].equipmentK<390. && skin.zone[ship12::Starboard].equipmentK<390.))
            return OC_SERVICE17_DRIVE;
    }
    // A latched deck flag or a single loaded strut cannot open the valve.
    // All three contacts must be physically loaded on the SAME service pad.
    const auto support=deckGearLoad(s,t,s.r,s.v,s.q,s.w);
    for(int i=0;i<3;++i){
        if(!(support.normal[i]>0.))return OC_SERVICE17_GEAR;
        const V3 p=deck::toRing(f,s.r+rot(s.q,legPoint(s,i))-f.c);
        const double along=OC_RING_FLOOR_M*wrap(std::atan2(p.x,p.z)-angle);
        if(!(std::hypot(along,p.y)<OC_DECK_PAD_RADIUS_M))return OC_SERVICE17_POSITION;
    }
    return OC_SERVICE17_READY;
}

} // namespace oc::td17

extern "C" int oc_touchdown17_enable(int on){
    using namespace oc;
    if(absent19(g))return 0;
    if(on!=0 && on!=1)return 0;
    if(g.td17.enabled==on)return 1;
    if(on && !(norm(g.r)>0.))return 0;
    g.td17={};
    g.td17.enabled=on;
    if(g.sys.hull.enabled)ship12::hull25::interrupt(g.sys.hull);
    g.guard.next=0;
    writeOut();
    return 1;
}
extern "C" double oc_service17(double kg){
    using namespace oc;
    if(!std::isfinite(kg) || kg==0. || td17::serviceReason(g)!=OC_SERVICE17_READY)return 0.;
    double next=clampd(g.prop+kg,0.,M_PROP0);
    // Round a sub-ulp overshoot back toward the source. The host must
    // never have to debit more than the last amount it could supply.
    if(std::fabs(next-g.prop)>std::fabs(kg))next=std::nextafter(next,g.prop);
    const double accepted=next-g.prop;
    if(accepted==0.)return 0.;
    g.prop=next;
    g.td17.serviced+=accepted;
    if(g.sys.hull.enabled)ship12::hull25::interrupt(g.sys.hull);
    g.guard.next=0;
    g.deck.estValid=0;
    writeOut();
    return accepted;
}
extern "C" int oc_touchdown17_out_len(){return OC_TD17_COUNT;}
extern "C" const double* oc_touchdown17_out(){
    using namespace oc;
    static double out[OC_TD17_COUNT];
    for(double& v:out)v=0.;
    out[OC_TD17_SERVICE]=td17::serviceReason(g);
    if(!g.td17.enabled)return out;
    const auto l=localOf(g);
    td17::Surface surface{};
    const double thrust=g.prop>0. && !g.crashed ? g.thr*T_MAX*driveAvailable(g)*(1.+g.deck.dThrust) : 0.;
    const auto e=td17::at(g,timeOf(g),g.r,g.q,l.vAirBody,l.air,l.inRing,thrust,false,&surface);
    out[OC_TD17_ENABLED]=1.;
    out[OC_TD17_REGION]=l.inRing?OC_TD17_RING:(l.alt<=12000.?OC_TD17_EARTH:OC_TD17_NONE);
    out[OC_TD17_HEIGHT]=surface.h;
    out[OC_TD17_RHO]=l.air.rho;
    out[OC_TD17_LIFT_N]=e.lift;
    out[OC_TD17_DRAG_SAVED_N]=e.saved;
    out[OC_TD17_SUCTION_N]=e.suction;
    out[OC_TD17_FOUNTAIN_N]=e.fountain;
    out[OC_TD17_WASH_MS]=e.wash;
    out[OC_TD17_ROOM_KG]=std::fmax(0.,M_PROP0-g.prop);
    out[OC_TD17_NET_KG]=g.td17.serviced;
    out[OC_TD17_WASH_NS]=g.td17.washNs;
    for(int i=0;i<3;++i){
        const auto& w=g.td17.wheel[i];
        out[OC_TD17_SLIP_J]+=w.slipJ;
        out[OC_TD17_TOTAL_SLIP_J]+=w.totalSlipJ;
        out[OC_TD17_TOTAL_BRAKE_J]+=w.totalBrakeJ;
        double* a=out+OC_TD17_WHEELS+i*8;
        a[0]=w.load;a[1]=w.speed;a[2]=w.rim;a[3]=w.load>0?w.speed-w.rim:0.;
        a[4]=w.slipJ;a[5]=w.totalSlipJ;a[6]=w.brakeJ;a[7]=w.angle;
        const auto& j=e.jet[i];
        double* b=out+OC_TD17_JETS+i*8;
        b[0]=j.normal>0.;b[1]=j.strike.x;b[2]=j.strike.y;b[3]=j.strike.z;
        b[4]=j.pressure;b[5]=j.wash;b[6]=j.radius;b[7]=j.clearance;
    }
    return out;
}
