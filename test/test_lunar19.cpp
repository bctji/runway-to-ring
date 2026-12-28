// Web 19. Accepted JavaScript gates into the native 50 Hz ship. MIT.
// TEST: escrow
// TEST: terminal
// TEST: interface
// TEST: post_departure
// TEST: energy
// TEST: equipment
// TEST: near_corrected
#include "internal.h"
#include "orbit_sky.h"
#include <cstdlib>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <limits>
#include <iostream>

extern "C" int oc_systems_enable(int);
extern "C" int oc_escape13();
extern "C" int oc_systems_action(unsigned,unsigned);

namespace {
using namespace oc;
int failures=0;
void check(bool passed,const char* what,int line){
    if(!passed){std::printf("FAIL %d %s\n",line,what);++failures;}
}
#define CHECK(condition) check((condition),#condition,__LINE__)

struct Gate {
    double t,x,y,vx,vy,prop,dv,alpha,bank,path,heat,peak,load,q;
};
// game/web/src/lunar19.js, planLunar19({route,entryMode,prop:30000,
// departureDv:300}), routes free/orbit/land, brake then brake-interface.
// The handoff is from the root of each trajectory, never SCENE_ENTRY.
const Gate gates[]={
    {496188.2307962231, 1152379.1819405844, 6295833.055007663, -1256.025853362773, 154.09206368285726,
     12644.434131372524, 6696.918093048328, 0.2617993877991494, 0.7564373765022421, 200000,
     431792847.7956167, 436517.26982342394, 1.7796023995621642, 6432.687032857631},
    {503210.0988557739, 1215778.2948732702, 6284513.316844902, -1254.4181542947072, 167.10643917687935,
     8807.75240138056, 8545.995951546254, 0.2617993877991494, 0.7606495146309614, 200000,
     407869743.62092566, 426642.9979876063, 1.7793063486988678, 5861.348707486436},
    {505431.98920196487, 1584499.678783877, 6203218.566578168, -1242.2184503327553, 242.43458621108192,
     1283.5267465939214, 12773.218606486296, 0.2617993877991494, 0.7732318212711035, 200000,
     358595061.5314038, 402700.1435020618, 1.7797285653809534, 4762.873611738773},
    {494587.1364375479, 6451069.3213094035, -718878.0227887771, 699.0458842056415, 7899.163016614411,
     12644.434131372524, 6696.918093048328, 0.6981317007977318, 0, 9017374.062338766,
     1679550.7422602687, 10710.210839351668, 0.0001841414126927826, 0.6116478957121172},
    {501633.25734459143, 6463603.378436206, -595745.2192548026, 548.3059780371894, 7911.0556860852475,
     8807.75240138056, 8545.995951546254, 0.6981317007977318, 0, 8843058.6168762,
     1679919.7525255983, 10710.210839858535, 0.0002023463318170613, 0.6116478957159227},
    {503905.0248490144, 6464340.3426498575, -587694.5927802236, 538.452640241328, 7911.732441376556,
     1283.5267465939214, 12773.218606486296, 0.6981317007977318, 0, 8482478.102413628,
     1673666.5960403057, 10710.210827949506, 0.00025101410088273525, 0.6116478952682955},
};
void reset(){
    oc_reset(32.91569901,-97.02600098,180.3);
    CHECK(oc_world(OC_WORLD_OPEN)==OC_WORLD_OPEN);
}
void fuel(double target=M_PROP0){
    reset();
    CHECK(oc_scene(OC_SCENE_DECK)==1);
    CHECK(oc_touchdown17_enable(1));
    const double room=target-g.prop;
    CHECK(oc_service17(room)==room);
}
int hand(int mode,const Gate& p,double wait=0.){
    return oc_lunar19_return(mode,p.t+wait,p.x,p.y,p.vx,p.vy,p.prop,p.dv,p.alpha,p.bank,p.path,
                             p.heat,p.peak,p.load,p.q);
}
void escrow(){
    reset();
    const auto legacy=oc_hash();
    CHECK(oc_lunar19_out_len()==24 && !oc_lunar19_out()[0]);
    CHECK(oc_lunar19_begin()==0. && hand(1,gates[0])==OC_L19_NO_MISSION && oc_hash()==legacy);
    CHECK(oc_scene(OC_SCENE_HOVER) && oc_touchdown17_enable(1));
    CHECK(oc_lunar19_begin()==0.);
    fuel();
    CHECK(oc_lunar19_begin()==-M_PROP0 && g.prop==0.);
    const auto taken=oc_hash();
    const double t=timeOf(g);
    CHECK(oc_lunar19_begin()==0. && oc_service17(600.)==0. && oc_lunar19_out()[1]==OC_L19_FROM_PAD);
    oc_step(80);oc_bank_step();oc_auto(OC_AUTO_TAKEOFF);
    oc_reset(0,0,0);
    CHECK(!oc_scene(OC_SCENE_DECK) && !oc_begin(0,0,0,1000,0,1));
    auto p=gates[0];
    p.prop+=100.;
    CHECK(hand(1,p)==OC_L19_NO_MASS);
    p=gates[0];p.t=.02;
    CHECK(hand(1,p)==OC_L19_NO_MASS); // even full thrust cannot spend that mass in one tick
    p=gates[0];p.t=std::numeric_limits<double>::quiet_NaN();
    CHECK(hand(1,p)==OC_L19_NO_DATA);
    p=gates[0];p.vx*=1.1;
    CHECK(hand(1,p)==OC_L19_NO_GATE);
    p=gates[0];p.path=0.;
    CHECK(hand(1,p)==OC_L19_NO_CORRIDOR);
    p=gates[0];p.peak=600001.;
    CHECK(hand(1,p)==OC_L19_OVER_LIMIT);
    CHECK(oc_hash()==taken && timeOf(g)==t && g.prop==0.);
    CHECK(oc_lunar19_forfeit()==1 && oc_lunar19_forfeit()==0);
    CHECK(hand(1,gates[0])==OC_L19_NO_MISSION && oc_service17(100.)==0. && g.prop==0.);
    reset();
    CHECK(!oc_lunar19_out()[0]);
}

void land(int mode,const Gate& p,int route,double initial=M_PROP0,int hardware=0,double wait=1593.738){
    const bool live=transferred19(g);
    if(!live)fuel(initial);
    if(hardware && !live){
        CHECK(oc_systems_enable(1));
        if(hardware>1)oc_guard(1);
        oc_step(100); // settle on the heavier struts after the batch transfer
    }
    const double source=g.sys.supply.sourceJ[0], pressure=g.cabinKg13;
    const int interlock=int(oc_touchdown17_out()[OC_TD17_SERVICE]);
    const double launch=live ? -oc_lunar19_out()[OC_L19_INITIAL_KG] : oc_lunar19_begin();
    CHECK(launch==-initial);
    if(launch>=0.){
        std::printf("Dispatch refused, interlock %d equipment %d faults %u authority %.4f\n",
            interlock,hardware,ship12::faults(g.sys),forecastDrive(g));
        return;
    }
    CHECK(oc_escape13()==0 && oc_systems_action(ship12::P_SHORT_L,1)==0);
    const double start=timeOf(g),jd=oc_sky_epoch();
    const int result=hand(mode,p,wait);
    CHECK(result==1);
    if(result!=1){std::printf("refused %d\n",result);oc_lunar19_forfeit();return;}
    const double epoch=timeOf(g);
    const auto a=oc_lunar19_out();
    const auto l=localOf(g);
    CHECK(std::fabs(epoch-start-p.t-wait)<=OC_DT*.5+1.e-8);
    CHECK(g.prop==p.prop && flightMass(g)==M_DRY+p.prop);
    CHECK(std::fabs(l.alt+RE-std::hypot(p.x,p.y))<1.e-6);
    if(mode==3){
        CHECK(std::fabs(norm(g.v)-std::hypot(p.vx,p.vy))<1.e-7);
        CHECK(std::fabs(norm(cross(g.r,g.v))-std::fabs(p.x*p.vy-p.y*p.vx))<.001);
        CHECK(std::fabs(l.vs-(p.x*p.vx+p.y*p.vy)/std::hypot(p.x,p.y))<1.e-7);
    }else CHECK(std::fabs(l.tas-std::hypot(p.vx+WE*p.y,p.vy-WE*p.x))<1.e-6);
    CHECK(oc_sky_epoch()==jd && std::fabs(oc_sky_out()[OC_SKY_JD]-jd-epoch/86400.)<1.e-8);
    if(hardware){
        CHECK(g.sys.enabled && g.sys.tick==g.n && g.sys.supply.tick==g.sys.tick);
        CHECK(g.sys.supply.sourceJ[0]<=source && g.cabinKg13==pressure);
        if(!live)CHECK(g.sys.supply.sourceJ[0]<source);
        for(const auto& leg:g.sys.skin.leg)CHECK(leg.position==0.);
        CHECK(g.guard.on==(hardware>1));
    }
    CHECK(std::fabs(l.alpha-p.alpha)<1.e-9 && std::fabs(l.beta)<1.e-9);
    CHECK(g.ret.heatLoad==p.heat && g.ret.heatPeak>=p.peak && g.ret.qbarPeak>=p.q);
    CHECK(g.ret.load>0. && std::fabs(g.ret.load-oc_out()[OC_G])<1.e-7);
    CHECK(g.autoMode==OC_AUTO_RETURN && !g.onGround && !g.gear && !g.deck.onDeck);
    CHECK(oc_lunar19_begin()==0 && hand(mode,p)==OC_L19_NO_MISSION);
    std::printf("mode %d route %d lat %.5f lon %.5f course %.3f ECI %.2f -> %.2f TAS %.4f alt %.3f bank %.2f prop %.2f phase %d d %.0f\n",
        mode,route,a[12]*R2D,a[13]*R2D,a[14]*R2D,a[16],a[17],l.tas,l.alt,p.bank*R2D,g.prop,g.ret.phase,g.ret.togo);
    double gateTime=0.,gateRange=0.,peakGround=0.;
    for(int i=0;i<22000 && !g.crashed && !g.ret.stopped;++i){
        oc_step(10);
        if(!gateTime && g.ret.phase>=OC_RET_PH_TERMINAL){
            gateTime=timeOf(g)-epoch;gateRange=g.ret.togo;
        }
        peakGround=std::fmax(peakGround,oc_touchdown17_out()[OC_TD17_LIFT_N]);
    }
    const auto& r=g.ret;
    std::printf("elapsed %.2f gate %.2f/%.1f km heat %.0f W/m2 %.2f MJ/m2 load %.3f g q %.1f Pa limit %d touchdown %.2f m side %.3f sink %.3f stop %.1f m %.1f kg left, status %d crash %d\n",
        timeOf(g)-epoch,gateTime,gateRange/1000.,r.heatPeak,r.heatLoad/1.e6,r.loadPeak,r.qbarPeak,
        r.over,r.tdAlong,r.tdOff,r.tdSink,r.stopAlong,g.prop,r.phase,g.crashed);
    std::fflush(stdout);
    CHECK(!g.crashed && r.touched && r.stopped && g.onGround);
    CHECK(r.tdAlong>0 && r.tdAlong<OC_RET_ZONE_M && std::fabs(r.tdOff)<OC_RET_RUNWAY_HALF_M);
    CHECK(r.tdSink<1. && r.stopAlong<OC_RET_RUNWAY_M && std::fabs(r.stopOff)<OC_RET_RUNWAY_HALF_M);
    CHECK(!r.over && r.heatPeak>=p.peak && r.heatLoad>=p.heat && r.loadPeak>=p.load && r.qbarPeak>=p.q);
    CHECK(g.prop>0 && g.prop<p.prop && peakGround>0 && g.td17.wheel[1].totalSlipJ>0);
    if(hardware)CHECK(g.sys.enabled && !g.sys.fail && supportedGear(g));
}
void terminal(){for(int j=0;j<3;++j)land(1,gates[j],j);}
void entry(){for(int j=0;j<3;++j)land(2,gates[3+j],j);}
void energy(){for(int j=0;j<3;++j)land(3,gates[3+j],j);}
void equipment(){
    land(1,gates[2],2,M_PROP0,1);
    land(3,gates[5],2,M_PROP0,1);
}
void nearSite(){
    // Measured via web/test/lunar-bench19.mjs --flight land brake-interface
    // with 300 m/s staging, fuel 30 t / 28.6 t, biases 0 / +1 m/s, corrected,
    // refinement 1, minimumReserve 500 kg, site near.
    const Gate nearGates[]={
    {503902.02793758176, 6462429.5871636225, -608345.9796464577, 563.72887767777, 7909.971630349907,
     1282.568398026484, 12773.819455170102, 0.6981317007977318, 0, 8482429.752585962,
     1669452.8089317684, 10710.210819872169, 0.0002510217906258712, 0.6116478949498476},
    {503902.02794637636, 6462429.587383173, -608345.9773043273, 563.7288748122986, 7909.971630555106,
     544.5574893133125, 12779.009874835972, 0.6981317007977318, 0, 8445328.699805003,
     1669453.489556671, 10710.21082015353, 0.00025708692416986174, 0.611647894981641},
    };
    land(3,nearGates[0],2,30000.,2);
    land(3,nearGates[1],2,28600.,1,0.);
}

void post_departure(){
    fuel();
    oc_auto(OC_AUTO_TAKEOFF);
    CHECK(oc_lunar19_begin()==0.);
    for(int i=0;i<1600 && !g.crashed;++i){
        oc_step(10);
        if(g.autoMode==OC_AUTO_APPROACH && oc_out()[OC_PORT_RANGE]<2.)break;
    }
    CHECK(g.autoMode==OC_AUTO_APPROACH && !g.crashed);
    const double remaining=g.prop;
    CHECK(remaining<M_PROP0 && remaining>0.);
    const double transfer=oc_lunar19_begin();
    std::printf("Port hold %.2fm, signed transfer %.4f kg\n",oc_out()[OC_PORT_RANGE],transfer);
    CHECK(transfer==-remaining && oc_lunar19_out()[OC_L19_FROM]==OC_L19_FROM_HOLD);
    CHECK(g.prop==0. && oc_lunar19_forfeit()==1);
}

// Optional live-link test. The same process owns the tank, the exact
// moving-station departure, its real mission receipt and the native return.
// Signal ready with epoch, paid propellant, station and Moon site vectors.
// The caller runs the web flight, then supplies wait + handoff (Gate fields).
void live(){
    reset();
    CHECK(oc_scene(OC_SCENE_DECK));
    CHECK(oc_touchdown17_enable(1) && oc_systems_enable(1));
    for(int i=0;i<4200 && g.prop<M_PROP0-1.e-6;++i){
        oc_step(1);
        if(!(oc_service17(std::fmin(6.4,M_PROP0-g.prop))>0.))break;
    }
    CHECK(std::fabs(g.prop-M_PROP0)<1.e-6);
    oc_auto(OC_AUTO_TAKEOFF);
    for(int i=0;i<1600 && !g.crashed;++i){
        oc_step(10);
        if(g.autoMode==OC_AUTO_APPROACH && oc_out()[OC_PORT_RANGE]<2.)break;
    }
    CHECK(g.autoMode==OC_AUTO_APPROACH && !g.crashed);
    const double remaining=g.prop;
    CHECK(oc_lunar19_begin()==-remaining && remaining>0.);
    if(failures)return;
    std::printf("READY %.17g %.17g",timeOf(g),remaining);
    for(int i=OC_RING_E;i<=OC_RING_REF_U;++i)std::printf(" %.17g",oc_out()[i]);
    for(int i=OC_SKY_MOON_E;i<=OC_SKY_MOON_U;++i)std::printf(" %.17g",oc_sky_out()[i]);
    std::printf("\n");
    std::fflush(stdout);
    double wait;
    Gate p{};
    const bool received=bool(std::cin>>wait>>p.t>>p.x>>p.y>>p.vx>>p.vy>>p.prop>>p.dv
                                    >>p.alpha>>p.bank>>p.path>>p.heat>>p.peak>>p.load>>p.q);
    CHECK(received);
    if(received)land(3,p,2,remaining,1,wait);
}
} // namespace
int main(int argc,char** argv){
    if(argc==2 && !std::strcmp(argv[1],"live")){live();return failures!=0;}
    // Development probe for current Web handoffs. The gate fields are
    // exactly those of hand() in order, supplied in decimal SI.
    if(argc==20 && !std::strcmp(argv[1],"gate")){
        const auto d=[&](int n){return std::strtod(argv[n],nullptr);};
        const Gate p{d(6),d(7),d(8),d(9),d(10),d(11),d(12),d(13),d(14),
                     d(15),d(16),d(17),d(18),d(19)};
        land(int(d(2)),p,-1,d(3),int(d(4)),d(5));
        return failures!=0;
    }
    const struct Case{const char* name;void (*run)();} cases[]={
        {"escrow",escrow},{"terminal",terminal},{"interface",entry},{"post_departure",post_departure},
        {"energy",energy},{"equipment",equipment},{"near_corrected",nearSite}
    };
    int count=0;
    for(auto& c:cases)if(argc==1 || !std::strcmp(argv[1],c.name)){++count;c.run();}
    return failures || !count;
}
