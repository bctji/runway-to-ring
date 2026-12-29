// Web 12 binding. Only this adapter knows the planet, Ring and legacy joystick.
#include "internal.h"
#include "deck_internal.h"
#include <cmath>

namespace oc {
namespace {
ship12::DamageVec dv(V3 v){return {v.x,v.y,v.z};}
int cause(const ship12::DamageLeg& g){
    return g.reason;
}
}

bool serviceEligible12(const State& s){
    if(absent19(s) || !s.sys.enabled || s.crashed || s.thr>=.001 || s.brake<=.5 || !supportedGear(s))return false;
    if(s.deck.onDeck){
        const double t=timeOf(s);
        return norm(s.v-ringVel(t)-cross(ring.axis*RING_SPIN,s.r-ringPos(t)))<.15;
    }
    return s.onGround && norm(s.v-cross({0,0,WE},s.r))<.15;
}
// Thermal lag behind the pressure shell. An intact closed cabin retains its
// gas. A failed dorsal pressure seal exchanges mass only along a pressure
// gradient. The watch reads the dedicated sensor, never the ambient sample.
namespace {
constexpr double volume13=22., gas13=287.05;
double cabinPa(const State& s){return s.cabinKg13*gas13*s.cabinK13/volume13;}
void cabinStep(State& s,const Local& l){
    const auto& b=s.sys;
    const auto& top=b.skin.zone[ship12::Dorsal];
    const double contact=.003*(top.equipmentK-s.cabinK13);
    const double cooler=.021*b.cooling*(294.-s.cabinK13);
    s.cabinK13+=OC_DT*(contact+cooler);
    const double failure=clampd((top.damage-.96)*25.,0.,1.)*
        clampd((top.equipmentK-395.)/25.,0.,1.);
    if(failure>0 || s.cell.phase) {
        const double rate=s.cell.phase?.6:.022*failure;
        const double dKg=(l.air.p-cabinPa(s))*volume13/(gas13*s.cabinK13);
        s.cabinKg13=std::fmax(0.,s.cabinKg13+rate*OC_DT*dKg);
    }
}
}
void systemsAdvance(State& s) {
    auto& b=s.sys;
    if(!b.enabled || b.tick==unsigned(s.n+1))return;
    const Local L=localOf(s);
    ship12::Conditions in{};
    in.tick=unsigned(s.n+1);
    in.down=s.gear;
    in.service=serviceEligible12(s);
    auto& a=in.air;
    a.velocity=dv(L.vAirBody);
    a.rates=dv(s.w-(L.inRing?L.airTurn:irot(s.q,{0,0,WE})));
    a.rho=L.air.rho;a.sound=L.air.sound;a.temperature=L.air.temp;
    // Ring air thins over a few dozen metres. Resolve each bay against
    // its own density and local relative velocity, including wind shear.
    const double t=timeOf(s);
    if(L.inRing || (ringOpen(s)&&norm(s.r-ringPos(t))<5300)) {
        for(int i=0;i<3;++i) {
            const auto r=legPoint(s,i);
            const V3 point=s.r+rot(s.q,r);
            double sample[OC_AIR_FIELDS];V3 gas{};
            if(ringAirAt(s,t,point,sample,&gas)){
                a.legRho[i]=sample[OC_AIR_RHO];
                const auto k=a.rates;
                const V3 rel=irot(s.q,s.v-gas)+cross(s.w,r);
                a.legWind[i]=dv(L.vAirBody+cross({k.x,k.y,k.z},r)-rel);
            }else a.legRho[i]=0;
        }
    }
    // Reset stale delivered command credit after the physical update.
    const double old=b.authority;
    ship12::advance(b,in);
    cabinStep(s,L);
    if(b.authority<old || (s.gear && !supportedGear(s)))s.guard.next=0;
}
void systemsContact(State& s,bool deck,int i,double load) {
    if(!s.sys.enabled)return;
    // Preserve the triggering compression for the one row reporting the
    // collapse. advanceDamage clears the reading at the next tick.
    if(s.sys.skin.leg[i].collapsed)return;
    if(ship12::loadGear(s.sys.skin,i,load,bool(s.sys.priorLock&(1u<<i)))){
        if(deck)s.deck.stuck[i]=0;
        s.guard.next=0;
    }
}
} // namespace oc

// One versioned, packed block of doubles, never a C++ object layout.
// The observer can neither advance time nor issue commands.
namespace {
constexpr int fields=44+3*15+8*4;
double obs[fields];
}
extern "C" int oc_service_available(){return oc::serviceEligible12(oc::g);}
extern "C" const double* oc_cabin13(){
    using namespace oc;
    if(!g.sys.enabled||g.cell.phase)return nullptr;
    static double values[3];
    const bool valid=g.sys.power.sensorMask&&!g.sys.skin.sensorLost;
    values[0]=valid?cabinPa(g)*.001:0.;
    values[1]=valid?g.cabinK13:0.;
    values[2]=valid;
    return values;
}
extern "C" int oc_systems_count(){return fields;}
extern "C" unsigned oc_systems_hash(){
    return oc::g.sys.enabled?ship12::fingerprint(oc::g.sys):0u;
}
extern "C" int oc_systems_enable(int profile){
    using namespace oc;
    if(absent19(g)||g.sys.enabled||g.crashed||profile<1||profile>5)return 0;
    if(profile==2){
        // Matched initial motion, changed attitude. No heat or damage injection.
        if(g.autoMode!=OC_AUTO_RETURN||localOf(g).alt<100000)return 0;
        g.q=qunit(qmul(g.q,Q{0,1,0,0}));
        g.w={g.w.x,-g.w.y,-g.w.z};
        oc_auto(OC_AUTO_OFF);oc_sas(OC_SAS_HOLD);
        g.hold=g.q;g.holdValid=1;
    }
    if(profile>=3 && (g.autoMode!=OC_AUTO_AUTOLAND||g.deck.onDeck))return 0;
    // The two training starts change only initial equipment and leg state.
    // Deployment remains under the normal crew command and actual bus supply.
    g.cabinK13=294.;
    g.cabinKg13=101325.*volume13/(gas13*g.cabinK13);
    ship12::commission(g.sys,profile>=3?false:g.gear,unsigned(g.n));
    g.sys.profile=unsigned(profile);
    if(profile==3||profile==4) {
        ship12::request(g.sys,profile==3?ship12::P_FAULT_L:ship12::P_SHORT_L,1);
        if(profile==3)ship12::request(g.sys,ship12::P_PUMP,2);
    }
    g.guard.next=0;
    writeOut();
    return 1;
}
extern "C" int oc_systems_action(unsigned command,unsigned serial){
    using namespace oc;
    if(absent19(g) || g.crashed || !g.sys.enabled)return 0;
    const auto previous=g.sys.serial;
    const bool ok=ship12::request(g.sys,command,serial);
    if(g.sys.serial!=previous)g.guard.next=0;
    return ok;
}
extern "C" const double* oc_systems_read(){
    using namespace oc;
    const auto& b=g.sys;if(!b.enabled)return nullptr;
    auto& d=b.skin;auto& p=b.power;
    int n=0;
    const auto put=[&](double v){obs[n++]=v;};
    put(ship12::Version);put(b.tick);put(p.busV[0]);put(p.busV[1]);
    put(p.batteryFraction);put(p.sourceA[0]);put(p.sourceA[1]);put(p.tieClosed);
    put(p.shed);put(ship12::faults(b));put((p.sourceW[0]+p.sourceW[1]+p.batteryW+p.groundW)*.001);
    put(b.authority);put(g.gear);put((b.switches&ship12::OverrideOn)!=0);
    put(p.sensorMask);put(p.sourceFraction[0]);put(p.sourceFraction[1]);put(p.ground);
    put(b.control);put(d.inhibit);put(b.cooling);put(p.displayMask);put(p.sourceMask);
    put(p.tieW);put(p.groundW);put(p.batteryW);put(b.supply.tieOpen);put(b.supply.heaterSwitch);
    put(b.supply.groundRequested);put(b.supply.pumpUs);put(b.switches);put(b.command);
    put(b.serial);put(b.denied);put(p.events);put(b.loads.lostKg);put(d.maxSkinK);put(d.maxDamage);
    put(p.sourceW[0]);put(p.sourceW[1]);put(b.supply.tempK[0]);put(b.supply.tempK[1]);
    put(b.started);put(b.bias);
    for(int i=0;i<3;++i){
        const auto& l=d.leg[i];
        put(l.position);put(l.locked);put(ship12::legState(b,i));put(l.q);put(l.contactN);
        put(l.strain);put(!d.sensorLost&&bool(p.sensorMask));put(l.door);put(l.inner);put(l.doorLost);
        put(l.hinge);put(cause(l));put(l.motorK);put(p.legJ[i]/OC_DT);put(l.heatSet);
    }
    for(const auto& z:d.zone){put(z.skinK);put(z.damage);put(z.equipmentK);put(z.flux);}
    return n==fields?obs:nullptr;
}
