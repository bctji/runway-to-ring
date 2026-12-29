// Web 25. One portable equipment branch and one flight-adapter check. MIT.
// TEST: baseline
// TEST: service
// TEST: thermal
// TEST: station
#include "systems12/ship.h"
#include <cmath>
#include <cstdio>
#include <cstring>
#include <limits>
#if !defined(HULL25_PORTABLE) && !defined(HULL25_BASELINE)
#include "internal.h"
#include "orbit_hull25.h"
extern "C" int oc_systems_enable(int);
extern "C" int oc_systems_action(unsigned,unsigned);
#endif

namespace {
int errors=0;
#define CHECK(e) do { if(!(e)) { ++errors; std::printf("FAIL at %d: %s\n",__LINE__,#e); } } while(false)
using namespace ship12;
Ship aircraft() {
    Ship s{};
    commission(s,true,8000);
    return s;
}
// Compile this same function with HULL25_BASELINE against unmodified Web 24.
void baseline() {
    auto b=aircraft();
    const auto start=fingerprint(b);
    for(unsigned k=0;k<500;++k) {
        Conditions c{};
        c.tick=b.tick+1;
        c.down=k<50 || k>=350;
        c.air.rho=.2;
        c.air.velocity={155,4,-6};
        advance(b,c);
    }
    CHECK(!b.fail && b.tick==8500);
    std::printf("No exercise: %08x -> %08x (500 ticks), damage %08x, power %08x\n",
                start,fingerprint(b),damageHash(b.skin),powerHash(b.supply));
}
#ifndef HULL25_BASELINE
namespace h=hull25;
h::Input request25(int op,int actor=h::Technician,int ms=100) {
    return {op,actor,-4.9,7.05,1.35,.98,.8,ms,0};
}
void stand(Ship& s,unsigned ticks=5,bool parked=true) {
    for(unsigned i=0;i<ticks;++i) {
        Conditions c{};
        c.tick=s.tick+1;
        c.service=parked;
        c.down=true;
        advance(s,c);
        h::sample(s.hull,s.tick,parked);
    }
}
int submit(Ship& s,const h::Input& in,int gate=h::Accepted) {
    return h::work(s.hull,s.tick,in,gate);
}
void task(Ship& s,int op,int actor=h::Technician,unsigned batch=5) {
    const unsigned frames=h::durationMs(unsigned(op))/h::FrameMs;
    const auto spent=s.hull.spentFrames;
    for(unsigned i=0;i<frames;i+=batch) {
        const unsigned n=frames-i>batch?batch:frames-i;
        stand(s,n);
        const unsigned pin=damageHash(s.skin);
        CHECK(submit(s,request25(op,actor,int(n*h::FrameMs)))==
              (i+n==frames?h::Complete:h::Accepted));
        CHECK(pin==damageHash(s.skin)); // a tool never cools a panel or straightens a bent leg
    }
    CHECK(s.hull.spentFrames==spent+frames);
    CHECK(s.hull.lastOp==unsigned(op) && s.hull.lastTick==s.tick);
    CHECK(s.hull.op==h::Cancel && !s.hull.progress);
}
Ship exercise(int scenario) {
    auto b=aircraft();
    const auto pin=fingerprint(b);
    CHECK(h::begin(b.hull,b.tick,scenario,0,h::Accepted)==h::Accepted);
    CHECK(fingerprint(b)!=pin && b.hull.seals && b.hull.packs);
    return b;
}
void service() {
    auto cold=aircraft();
    const auto pin=fingerprint(cold);
    CHECK(h::alert(cold.hull,true)==-1);
    CHECK(submit(cold,request25(h::Scan))==h::Disabled);
    CHECK(h::begin(cold.hull,cold.tick,4,0,h::Accepted)==h::BadInput);
    CHECK(h::begin(cold.hull,cold.tick,2,1,h::Accepted)==h::Transfer);
    for(int gate=h::Disabled;gate>=h::Transfer;--gate)
        CHECK(h::begin(cold.hull,cold.tick,2,0,gate)==gate);
    CHECK(pin==fingerprint(cold));
    for(int scenario=0;scenario<=3;++scenario) {
        auto s=exercise(scenario);
        const auto& t=s.hull;
        CHECK(h::alert(t,true)==int(scenario!=0) && h::alert(t,false)==-1);
        CHECK(!t.sensorReport && !t.tileReport);
        CHECK(submit(s,request25(h::Scan))==h::Clock);
        stand(s);
        const auto before=fingerprint(s);
        CHECK(h::begin(s.hull,s.tick,0,0,h::Accepted)==h::AlreadyStarted);
        CHECK(submit(s,request25(h::Seal))==h::Inspect);
        CHECK(submit(s,request25(h::Calibrate))==h::Inspect);
        CHECK(submit(s,request25(h::Probe,h::Camera))==h::Tool);
        CHECK(submit(s,request25(h::Seal,h::Camera))==h::Tool);
        CHECK(submit(s,request25(h::Scan,h::Camera,120))==h::BadInput);
        CHECK(submit(s,request25(h::Scan,h::Camera,41))==h::BadInput);
        auto a=request25(h::Scan);
        a.transfer=1;
        CHECK(submit(s,a)==h::Transfer);
        a.transfer=0;
        a.light=.54;
        CHECK(submit(s,a)==h::View);
        a.light=.55;a.aim=.89;
        CHECK(submit(s,a)==h::View);
        a.aim=.90;a.y=5.;
        CHECK(submit(s,a)==h::View);
        a.y=20.;
        CHECK(submit(s,a)==h::Reach);
        a.x=std::numeric_limits<double>::quiet_NaN();
        CHECK(submit(s,a)==h::BadInput);
        CHECK(before==fingerprint(s));
        task(s,h::Scan,h::Camera);
        CHECK(t.tileActor==h::Camera && t.tileTick==s.tick && !t.sensorReport);
        CHECK(t.tileReport==unsigned((scenario&2)?h::Fault:h::Intact));
        task(s,h::Probe);
        CHECK(t.sensorReport==unsigned((scenario&1)?h::Fault:h::Intact));
        if(scenario&2) {
            task(s,h::Seal);
            CHECK(!t.seals && !t.tileReport && t.sealTick==s.tick);
            CHECK(h::alert(t,true)==(scenario&1));
            task(s,h::Scan,h::Technician,1);
            CHECK(t.tileReport==h::Intact && t.tileTick>t.sealTick);
        }
        if(scenario&1) {
            task(s,h::Calibrate);
            CHECK(!t.packs && !t.sensorReport && t.calTick==s.tick);
            task(s,h::Probe);
            CHECK(t.sensorReport==h::Intact && t.sensorTick>t.calTick);
        }
        CHECK(h::alert(t,true)==0 && t.tileReport==h::Intact && t.sensorReport==h::Intact);
        stand(s);
        CHECK(submit(s,request25(h::Seal))==(t.seals?h::Inspect:h::NoStock));
        CHECK(submit(s,request25(h::Calibrate))==(t.packs?h::Inspect:h::NoStock));
    }
    auto s=exercise(3);
    task(s,h::Scan);
    stand(s,1);
    CHECK(submit(s,request25(h::Seal))==h::Clock); // cannot buy five frames with one
    const auto pulse=request25(h::Seal,h::Technician,20);
    CHECK(submit(s,pulse)==h::Accepted);
    CHECK(submit(s,pulse)==h::Clock);
    const auto saved=s, frozen=s;
    CHECK(submit(s,request25(h::Cancel))==h::Cancelled);
    CHECK(s.hull.progress==0 && s.hull.seals==1 && s.hull.seam);
    CHECK(s.hull.spentFrames==61);
    s=saved;
    stand(s,6);
    CHECK(s.hull.progress==0 && s.hull.seam);
    CHECK(submit(s,pulse)==h::Accepted && s.hull.progress==1);
    stand(s,1,false);
    CHECK(s.hull.seam && !s.hull.progress && !s.hull.atStation);
    stand(s);
    CHECK(submit(s,pulse)==h::Inspect); // stale visit, despite a historical scan
    s=saved;
    for(unsigned i=1;i<240;++i) {
        stand(s,1);
        CHECK(submit(s,pulse)==(i<239?h::Accepted:h::Complete));
    }
    CHECK(!s.hull.seam && s.hull.loose && !s.hull.seals);
    CHECK(frozen.hull.seam && frozen.hull.progress==1 && frozen.hull.seals);
    CHECK(fingerprint(frozen)==fingerprint(saved));
    auto stale=saved;
    for(unsigned i=0;i<h::ValidFrames;++i)h::sample(stale.hull,++stale.tick,true);
    CHECK(submit(stale,pulse)==h::Inspect);
    task(s,h::Probe);
    task(s,h::Calibrate);
    CHECK(!s.hull.loose && !s.hull.seam && !s.hull.packs);
    auto reverse=exercise(3);
    task(reverse,h::Probe);
    task(reverse,h::Calibrate);
    CHECK(h::alert(reverse.hull,true)==1 && reverse.hull.seam && reverse.hull.seals);
    std::puts("Service: blind, denied, timed, cancelled, stale, copied and independently rechecked");
}
// Same protected stream as the Web 12 exposure control, without assigning
// temperatures, equipment status or loss events during the experiment.
DamageAir entry() {
    DamageAir a{};
    constexpr double speed=7600., alpha=40.*3.141592653589793/180.;
    const double root=600000./(1.7415e-4*speed*speed*speed);
    a.velocity={speed*std::cos(alpha),0.,speed*std::sin(alpha)};
    a.rho=root*root;
    a.temperature=212.;
    a.sound=292.;
    return a;
}
struct Stream {
    Ship b;
    double incident=0., maxBox=0., minDrive=1., sourceJ=0.;
    int lost=-1;
    void step(const DamageAir& air,int n) {
        Conditions c{};
        c.tick=b.tick+1;
        c.air=air;
        advance(b,c);
        h::sample(b.hull,b.tick,false);
        const auto& patch=b.skin.zone[Starboard];
        incident+=.02*patch.flux;
        maxBox=std::fmax(maxBox,patch.equipmentK);
        minDrive=std::fmin(minDrive,b.authority);
        sourceJ+=.02*(b.power.sourceW[0]+b.power.sourceW[1]);
        if(lost<0 && b.skin.feedLost[1])lost=n;
    }
    void print(const char* name) const {
        std::printf("%s: %.6f MJ/m2, %.3f K peak box, %.4f minimum drive, "
                    "right feed loss tick %d, %.6f MJ source, damage %08x\n",
                    name,incident*1.e-6,maxBox,minDrive,lost,sourceJ*1.e-6,damageHash(b.skin));
    }
};
void thermal() {
    auto repaired=exercise(2), open=repaired;
    auto nominal=exercise(0), sensor=exercise(1);
    task(repaired,h::Scan,h::Camera);
    task(repaired,h::Seal);
    task(repaired,h::Scan);
    CHECK(!repaired.hull.seam && repaired.hull.tileReport==h::Intact);
    stand(open,repaired.tick-open.tick);
    stand(nominal,repaired.tick-nominal.tick);
    stand(sensor,repaired.tick-sensor.tick);
    Stream runs[]={{open},{repaired},{nominal},{sensor}};
    for(auto& run:runs) {
        // Same time, electrical work and thermal history on the stand, then
        // the same unloaded leg retraction before the imposed entry stream.
        CHECK(damageHash(run.b.skin)==damageHash(nominal.skin));
        CHECK(powerHash(run.b.supply)==powerHash(nominal.supply));
        for(int i=0;i<150;++i)run.step({},-1);
        CHECK(!run.b.fail && run.b.skin.leg[2].position==0.);
        run.sourceJ=0.;
    }
    const auto air=entry();
    const auto& torn=runs[0];
    const auto& fixed=runs[1];
    const auto& control=runs[2];
    const auto& loose=runs[3];
    const auto& p=torn.b.skin.zone[Starboard];
    const auto& q=fixed.b.skin.zone[Starboard];
    for(int n=1;n<=45000;++n) {
        for(auto& run:runs)run.step(air,n);
        if(n==1) {
            // At identical initial temperatures, the difference in stored
            // one-square-metre skin + backing energy equals the additional
            // incident input. It cannot be counted again at the surface.
            const double stored=(p.skinK-q.skinK)*15400.+(p.backK-q.backK)*11900.;
            const double incoming=.02*(p.flux-q.flux);
            CHECK(incoming>0. && std::fabs(incoming-stored)<1.e-8);
            CHECK(p.backK>q.backK && p.equipmentK==q.equipmentK);
            CHECK(torn.b.authority==control.b.authority);
            std::printf("First hot frame: +%.8f J/m2, residual %.3g J/m2\n",
                        incoming,std::fabs(incoming-stored));
        }
    }
    torn.print("Open");
    fixed.print("Sealed");
    control.print("Intact");
    loose.print("Lead only");
    CHECK(torn.incident>fixed.incident && torn.maxBox>fixed.maxBox);
    CHECK(torn.minDrive<fixed.minDrive && torn.lost<0);
    CHECK(!torn.b.skin.feedLost[1] && !torn.b.skin.feedLost[0]);
    CHECK(!control.b.skin.feedLost[1] && control.minDrive==1.);
    for(const auto& run:runs)CHECK(!run.b.fail && run.b.tick==torn.b.tick);
    CHECK(control.incident==fixed.incident && control.incident==loose.incident);
    CHECK(damageHash(control.b.skin)==damageHash(fixed.b.skin));
    CHECK(damageHash(control.b.skin)==damageHash(loose.b.skin));
    CHECK(powerHash(control.b.supply)==powerHash(fixed.b.supply));
    CHECK(powerHash(control.b.supply)==powerHash(loose.b.supply));
    // Powered cooling keeps even this exposure below the 405 K hardware
    // threshold. Repeat with an actual pump-off command on each branch.
    Stream offline[]={{open},{repaired}};
    for(auto& run:offline) {
        for(int i=0;i<150;++i)run.step({},-1);
        CHECK(request(run.b,PumpStop,1));
        run.sourceJ=0.;
        for(int n=1;n<=45000;++n)run.step(air,n);
        CHECK(!run.b.fail && run.b.cooling==0.);
    }
    offline[0].print("Open, pump off");
    offline[1].print("Sealed, pump off");
    CHECK(offline[0].lost>1 && offline[0].b.power.sourceW[1]==0.);
    CHECK(offline[1].lost<0 && !offline[1].b.skin.feedLost[1]);
    auto back=offline[0].b;
    Conditions vacuum{};
    vacuum.tick=back.tick+1;
    vacuum.air.velocity=air.velocity;
    advance(back,vacuum);
    CHECK(back.skin.zone[Starboard].flux==0. && back.skin.feedLost[1]);
    // Exercise a real retained injury away from the seam. Neither applying
    // the training case nor completing a repair may replace this structure.
    auto worn=aircraft();
    CHECK(loadGear(worn.skin,1,4.e6));
    const auto damaged=damageHash(worn.skin);
    CHECK(h::begin(worn.hull,worn.tick,2,0,h::Gear)==h::Gear);
    CHECK(damaged==damageHash(worn.skin) && worn.skin.leg[1].collapsed);
}
#ifndef HULL25_PORTABLE
// Only the test fixture restores copies. The live API has no teleport,
// equipment replacement or control command.
void station() {
    auto& ship=oc::g;
    oc_reset(32.91569901,-97.02600098,180.3);
    CHECK(oc_world(OC_WORLD_OPEN)==OC_WORLD_OPEN);
    CHECK(oc_scene(OC_SCENE_DECK)==1);
    CHECK(oc_hull25_count()==OC_H25_COUNT && OC_H25_COUNT==22);
    CHECK(!oc_hull25_read()[OC_H25_ENABLED]);
    CHECK(oc_hull25_begin(2,0)==h::Disabled);
    CHECK(oc_systems_enable(1)==1);
    CHECK(oc_hull25_begin(2,0)==h::Disabled);
    CHECK(oc_touchdown17_enable(1)==1);
    const auto parked=ship;
    const auto refused=[&](int why,int hose=0) {
        const auto pin=oc_flight_hash();
        CHECK(oc_hull25_begin(2,hose)==why);
        CHECK(!oc_hull25_read()[OC_H25_ENABLED] && pin==oc_flight_hash());
        ship=parked;
    };
    ship.sys.profile=3;refused(h::Disabled);
    ship.thr=.00001;refused(h::Drive);
    ship.autoMode=OC_AUTO_TAKEOFF;refused(h::Drive); // brake held on this copy
    ship.cell.phase=1;refused(h::Unavailable);
    ship.brake=0;refused(h::Brake);
    ship.sys.skin.leg[2].collapsed=true;refused(h::Gear);
    ship.v=ship.v+oc::ring.axis;refused(h::Moving);
    ship.sys.skin.zone[Starboard].skinK=331.;refused(h::Hot);
    refused(h::Transfer,1);
    // The adjacent service pad permits fuel, yet its geometry disallows
    // this exercise even with the stale cockpit pad selection unchanged.
    const auto turn=[](oc::V3 v) {
        return oc::rotateAbout(v,oc::ring.axis,OC_DECK_PAD_SPACING_M/OC_RING_FLOOR_M);
    };
    const auto t=oc::timeOf(ship);
    const auto r=oc::ringPos(t), v=oc::ringVel(t);
    ship.r=r+turn(ship.r-r);
    ship.v=v+turn(ship.v-v);
    ship.q=oc::fromAxes(turn(oc::rot(ship.q,{1,0,0})),turn(oc::rot(ship.q,{0,1,0})),
                        turn(oc::rot(ship.q,{0,0,1})));
    CHECK(oc_touchdown17_out()[OC_TD17_SERVICE]==OC_SERVICE17_READY);
    refused(h::Position);
    double first[OC_H25_COUNT]{};
    for(int reason=1;reason<=3;++reason) {
        ship=parked;
        CHECK(oc_hull25_begin(reason,0)==h::Accepted);
        const auto pin=oc_flight_hash();
        const auto* a=oc_hull25_read();
        CHECK(a[OC_H25_ALERT]==1. && oc_hull25_art()==reason);
        if(reason==1)std::memcpy(first,a,sizeof first);
        else CHECK(!std::memcmp(first,a,sizeof first));
        CHECK(oc_hull25_begin(0,0)==h::AlreadyStarted && oc_flight_hash()==pin);
    }
    const auto work=[](int op,int who=h::Technician) {
        return oc_hull25_work(op,who,-4.9,7.05,1.35,.98,.8,100,0);
    };
    const auto complete=[&](int op,int who=h::Technician) {
        const unsigned batches=h::durationMs(unsigned(op))/100;
        for(unsigned i=1;i<=batches;++i) {
            oc_step(5);
            CHECK(work(op,who)==(i==batches?h::Complete:h::Accepted));
        }
    };
    CHECK(work(h::Scan)==h::Clock);
    oc_step(5);
    CHECK(work(h::Seal)==h::Inspect);
    CHECK(work(h::Scan,h::Camera)==h::Accepted);
    CHECK(oc_service17(-1.)==-1.);
    CHECK(!oc_hull25_read()[OC_H25_ELAPSED_MS] && work(h::Scan)==h::Clock);
    oc_step(1); // first qualifying boundary following fuel transfer
    complete(h::Scan,h::Camera);
    complete(h::Seal);
    CHECK(oc_hull25_art()==1 && oc_hull25_read()[OC_H25_ALERT]==1.);
    complete(h::Probe);
    complete(h::Calibrate);
    CHECK(oc_hull25_art()==0 && oc_hull25_read()[OC_H25_ALERT]==0.);
    complete(h::Scan,h::Camera);
    complete(h::Probe);
    CHECK(oc_hull25_read()[OC_H25_TILE_REPORT]==h::Intact);
    CHECK(oc_hull25_read()[OC_H25_SENSOR_REPORT]==h::Intact);
    CHECK(ship.prop==parked.prop-1. && ship.autoMode==parked.autoMode && ship.deck.onDeck);
    CHECK(oc_systems_action(DataFail,1)==1);
    oc_step(1);
    CHECK(oc_hull25_read()[OC_H25_ALERT]==-1.);
    CHECK(oc_systems_action(DataRestore,2)==1);
    oc_step(50);
    CHECK(oc_hull25_read()[OC_H25_ALERT]==0.);
    oc_auto(OC_AUTO_TAKEOFF); // only this explicit pilot action asks for departure
    // An actual takeoff request has already released the parking brake.
    // The first interlock wins. A rejected tool must not affect departure.
    const auto departing=oc_flight_hash();
    CHECK(ship.autoMode==OC_AUTO_TAKEOFF && ship.brake==0.);
    CHECK(oc_hull25_read()[OC_H25_ELIGIBLE]==h::Brake && work(h::Scan)==h::Brake);
    CHECK(oc_flight_hash()==departing);
    for(unsigned i=0;i<1000 && ship.deck.onDeck && !ship.crashed;++i)oc_step(1);
    CHECK(!ship.crashed && !ship.deck.onDeck && ship.prop<parked.prop-1.);
    CHECK(oc_hull25_read()[OC_H25_ELIGIBLE]<0 && !oc_hull25_art());
    CHECK(oc_scene(OC_SCENE_RUNWAY)==1);
    CHECK(!oc_hull25_read()[OC_H25_ENABLED]);
    std::puts("Station: physical pad, equal indications, fuel interlock, data loss, return to pilot");
}
#endif
#endif
} // namespace

int main(int argc,char** argv) {
    const struct Case {const char* name; void (*run)();} cases[]={
        {"baseline",baseline},
#ifndef HULL25_BASELINE
        {"service",service},
        {"thermal",thermal},
#ifndef HULL25_PORTABLE
        {"station",station},
#endif
#endif
    };
    unsigned ran=0;
    for(const auto& c:cases)if(argc==1 || !std::strcmp(argv[1],c.name)) { c.run();++ran; }
    return !ran || errors!=0;
}
