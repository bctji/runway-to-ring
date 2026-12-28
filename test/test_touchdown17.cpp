// Public flights, plus controlled force and interlock experiments. MIT.
// TEST: near_surface
// TEST: service
// TEST: landing_17c
// TEST: pad2
// TEST: branch
// TEST: departure
// TEST: accepted_work

#include "touchdown17.h"
#include "deck_internal.h"
#include <cmath>
#include <cstdio>
#include <cstring>
#include <limits>

extern "C" int oc_systems_enable(int);

namespace {
using namespace oc;
int errors=0;
void expect(bool ok,const char* name,int line){
    if(!ok){std::printf("FAIL %d %s\n",line,name);++errors;}
}
#define CHECK(condition) expect((condition),#condition,__LINE__)

void start(int scene,bool enable=true){
    CHECK(oc_scene(scene)==1);
    CHECK(!oc_touchdown17_out()[OC_TD17_ENABLED]);
    if(enable)CHECK(oc_touchdown17_enable(1)==1);
}

void near_surface(){
    td17::Surface a{{0,0,-1},3.,{},0,false};
    const auto p=td17::Plume{330000.,NOZZLE_MAX,0.,{}};
    const auto e=td17::nearSurface(a,{},1.225,340.,p);
    CHECK(e.suction>0 && e.fountain>0 && e.wash>0);
    CHECK(std::fabs(e.normal-p.thrust)<1.e-6);
    CHECK(std::fabs(e.force.z-(e.suction-e.fountain))<1.e-8);
    CHECK(std::fabs(e.moment.x)<1.e-8);
    CHECK(e.jet[0].strike.x>6.4 && e.jet[0].strike.x<6.5);
    CHECK(std::fabs(e.jet[0].clearance-2.)<1.e-8);
    CHECK(e.jet[1].clearance>.7 && e.jet[1].clearance<.95);
    CHECK(e.jet[1].strike.y<0. && e.jet[2].strike.y>0.);
    CHECK(e.jet[1].strike.x<-16. && e.jet[1].strike.x>-17.);
    const auto noSuck=td17::nearSurface(a,{},1.225,340.,p,0.);
    CHECK(noSuck.suction==0 && noSuck.fountain==e.fountain && noSuck.force.z<0.);
    const auto thin=td17::nearSurface(a,{},.25,340.,p);
    CHECK(thin.suction<e.suction && thin.fountain<e.fountain);
    const auto vacuum=td17::nearSurface(a,{},0.,340.,p);
    CHECK(norm(vacuum.force)==0. && vacuum.wash==0.);
    const auto swept=td17::nearSurface(a,{130,0,0},1.225,340.,p);
    CHECK(swept.fountain<e.fountain && swept.suction<e.suction);
    const V3 speed{105.,0.,13.};
    const auto close=td17::nearSurface(a,speed,1.225,340.,{});
    CHECK(close.lift>0. && close.saved>0. && close.wash==0.);
    CHECK(std::fabs(dot(close.force,unit(speed))-close.saved)<1.e-6);
    CHECK(td17::nearSurface(a,{-105.,0.,13.},1.225,340.,{}).lift==0.);
    CHECK(td17::nearSurface(a,{105.,0.,-13.},1.225,340.,{}).lift<0.);
    a.h=10.;
    const auto higher=td17::nearSurface(a,speed,1.225,340.,{});
    CHECK(higher.lift>0. && higher.lift<close.lift && higher.saved<close.saved);
    a.h=80.;
    CHECK(td17::nearSurface(a,speed,1.225,340.,p).lift==0.);
    CHECK(td17::nearSurface(a,speed,1.225,340.,p).suction==0.);
    a={{0,0,-1},3.,{0,1,0},0,true};
    const auto ringAir=td17::nearSurface(a,speed,1.18,340.,p);
    CHECK(ringAir.lift>0. && ringAir.fountain>0. && ringAir.suction>0.);
    CHECK(ringAir.jet[1].strike.z<3.);
    // At the band edge, a single pair of jet outlets has been isolated.
    a.across=OC_RING_WIDTH_M*.5-.1;
    const auto one=td17::nearSurface(a,{},1.2,340.,{p.thrust,p.nozzle,1.,{}});
    CHECK(one.jet[0].normal>0 && one.jet[1].normal==0 && one.jet[2].normal==0);
    CHECK(one.fountain==0 && one.suction>0);
    std::printf("3 m Earth, hover suction %.2f N, fountain %.2f N, wash %.2f m/s. Wing lift +%.2f N, drag -%.2f N\n",
                e.suction,e.fountain,e.wash,close.lift,close.saved);
}

void service(){
    CHECK(oc_world(OC_WORLD_ROOFED)==OC_WORLD_ROOFED);
    start(OC_SCENE_DECK);
    CHECK(oc_service17(50.)==0.);
    start(OC_SCENE_RUNWAY);
    CHECK(oc_world(OC_WORLD_OPEN)==OC_WORLD_OPEN);
    CHECK(oc_service17(-1.)==0.);
    start(OC_SCENE_HOVER);
    CHECK(oc_service17(50.)==0.);
    start(OC_SCENE_DECK,false);
    CHECK(oc_service17(50.)==0.);
    CHECK(oc_touchdown17_enable(1));
    CHECK(oc_touchdown17_out()[OC_TD17_SERVICE]==OC_SERVICE17_READY);
    const double prop0=g.prop,m0=flightMass(g);
    const auto before=oc_flight_hash();
    CHECK(oc_service17(std::numeric_limits<double>::infinity())==0.);
    CHECK(oc_service17(std::numeric_limits<double>::quiet_NaN())==0.);
    CHECK(oc_flight_hash()==before);
    CHECK(oc_service17(40.5)==40.5);
    CHECK(flightMass(g)==m0+40.5 && oc_out()[OC_MASS]==m0+40.5);
    CHECK(oc_service17(1.e9)==M_PROP0-prop0-40.5);
    CHECK(g.prop==M_PROP0 && oc_service17(1.)==0.);
    CHECK(oc_service17(-1.e9)==-M_PROP0 && g.prop==0.);
    CHECK(oc_service17(-1.)==0. && oc_service17(prop0)==prop0);
    CHECK(oc_touchdown17_out()[OC_TD17_NET_KG]==0.);
    const State parked=g;
    const auto refused=[&](int why){
        const auto hash=oc_flight_hash();
        CHECK(oc_touchdown17_out()[OC_TD17_SERVICE]==why);
        CHECK(oc_service17(10.)==0 && oc_service17(-10.)==0.);
        CHECK(oc_flight_hash()==hash);
        g=parked;
    };
    g.brake=0.;refused(OC_SERVICE17_BRAKE);
    g.thr=.00001;refused(OC_SERVICE17_DRIVE);
    g.v=g.v+ring.axis;refused(OC_SERVICE17_MOVING);
    g.r=g.r+ring.axis*40.;refused(OC_SERVICE17_POSITION);
    g.gear=0;refused(OC_SERVICE17_GEAR);
    g.cell.phase=1;refused(OC_SERVICE17_DAMAGED);
    g.autoMode=OC_AUTO_TAKEOFF;refused(OC_SERVICE17_DRIVE);
    CHECK(oc_systems_enable(1));
    oc_step(5);
    CHECK(oc_touchdown17_out()[OC_TD17_SERVICE]==0.);
    CHECK(oc_service17(50.)==50.);
    g.sys.skin.zone[ship12::Port].equipmentK=450.;
    CHECK(oc_service17(50.)==0.);
    std::printf("Open pad, %.1f kg initial, verified signed transfers, full and empty bounds and service locks\n",prop0);
}

void landing_17c(){
    start(OC_SCENE_FINAL);
    CHECK(oc_systems_enable(1));
    oc_auto(OC_AUTO_RETURN);
    CHECK(g.autoMode==OC_AUTO_RETURN);
    double firstSlip=0.,peakRim=0.,lift=0.,saved=0.,sum=0.,brake=0.;
    for(int i=0;i<14000 && !g.crashed && !g.ret.stopped;++i){
        oc_step(1);
        const auto* a=oc_touchdown17_out();
        if(a[24]>0. && firstSlip==0.)firstSlip=std::fabs(a[27]);
        peakRim=std::fmax(peakRim,a[26]);
        lift=std::fmax(lift,a[OC_TD17_LIFT_N]);
        saved=std::fmax(saved,a[OC_TD17_DRAG_SAVED_N]);
        sum+=a[OC_TD17_SLIP_J];brake+=a[22]+a[30]+a[38];
        CHECK(a[OC_TD17_SLIP_J]>=0. && std::isfinite(a[OC_TD17_TOTAL_BRAKE_J]));
    }
    const auto* a=oc_touchdown17_out();
    std::printf("17C at %.2f m sink %.3f m/s, stop %.2f m, lift +%.1f N, drag -%.1f N, first slip %.1f m/s, peak rim %.1f m/s, slip %.3f MJ brake %.3f MJ\n",
        g.ret.tdAlong,g.ret.tdSink,g.ret.stopAlong,lift,saved,firstSlip,peakRim,sum/1.e6,brake/1.e6);
    CHECK(!g.crashed && g.ret.touched && g.ret.stopped);
    CHECK(g.ret.tdAlong>0. && g.ret.tdAlong<OC_RET_ZONE_M);
    CHECK(g.ret.tdSink<1. && std::fabs(g.ret.tdOff)<OC_RET_RUNWAY_HALF_M);
    CHECK(g.ret.stopAlong<OC_RET_RUNWAY_M && std::fabs(g.ret.stopOff)<OC_RET_RUNWAY_HALF_M);
    CHECK(firstSlip>30 && peakRim>40 && lift>100 && saved>100);
    CHECK(sum>1.e5 && brake>1.e6);
    CHECK(std::fabs(sum-a[OC_TD17_TOTAL_SLIP_J])<1.e-4);
    CHECK(std::fabs(brake-a[OC_TD17_TOTAL_BRAKE_J])<1.e-3);
    CHECK(oc_service17(100)==0.);
}

void pad2(){
    start(OC_SCENE_APPROACH);
    CHECK(oc_systems_enable(1));
    double peakS=0.,peakF=0.,wash=0.;
    bool split=false;
    for(int i=0;i<9500 && !g.crashed && g.deck.phase!=OC_DECK_PH_LANDED;++i){
        oc_step(1);
        const auto* a=oc_touchdown17_out();
        peakS=std::fmax(peakS,a[OC_TD17_SUCTION_N]);
        peakF=std::fmax(peakF,a[OC_TD17_FOUNTAIN_N]);
        wash=std::fmax(wash,a[OC_TD17_WASH_MS]);
        if(a[40] && a[48] && a[56] && a[41]>0 && a[49]<0 && a[50]<a[58])split=true;
    }
    std::printf("Pad %d verdict %d, sink %.4f m/s, drift %.4f m/s, peak suction %.2f N fountain %.2f N wash %.1f m/s, slip %.4f J\n",
        g.deck.tdPad+1,g.deck.verdict,g.deck.tdSink,g.deck.tdDrift,peakS,peakF,wash,oc_touchdown17_out()[10]);
    CHECK(!g.crashed && g.deck.onDeck && g.deck.tdPad==1);
    CHECK(g.deck.verdict==OC_DECK_V_LANDED && g.deck.phase==OC_DECK_PH_LANDED);
    CHECK(split && peakS>100 && peakF>100 && wash>10.);
    CHECK(oc_touchdown17_out()[OC_TD17_WASH_NS]>0.);
    CHECK(oc_touchdown17_out()[OC_TD17_TOTAL_SLIP_J]<100.);
    oc_controls(0,0,0,.5,0,0,0,1,1);
    oc_step(200);
    CHECK(oc_service17(500.)==500.);
    const double fuel=g.prop;
    oc_auto(OC_AUTO_TAKEOFF);
    CHECK(g.autoMode==OC_AUTO_TAKEOFF && oc_service17(1.)==0.);
    for(int i=0;i<1000 && !g.crashed && oc_deck_out()[OC_DECK_HEIGHT]<12.;++i)oc_step(1);
    CHECK(!g.crashed && !g.deck.onDeck && g.prop<fuel && oc_deck_out()[OC_DECK_HEIGHT]>=12.);
}

void branch(){
    start(OC_SCENE_RUNWAY,false);
    CHECK(oc_world(OC_WORLD_OPEN)==OC_WORLD_OPEN);
    start(OC_SCENE_HOVER,false);
    const auto legacy=oc_hash();
    CHECK(oc_touchdown17_out_len()==64);
    CHECK(oc_touchdown17_enable(1));
    CHECK(oc_hash()!=legacy);
    oc_step(8);
    const auto mark=oc_hash();
    const double wash=oc_touchdown17_out()[OC_TD17_WASH_NS];
    CHECK(wash>0);
    CHECK(oc_preview(.1,0,0,.3,0,0,0,1,0)!=nullptr);
    CHECK(oc_hash()==mark && oc_touchdown17_out()[OC_TD17_WASH_NS]==wash);
    CHECK(oc_touchdown17_enable(1) && oc_hash()==mark);
    start(OC_SCENE_HOVER,false);
    CHECK(oc_hash()==legacy && oc_touchdown17_out()[OC_TD17_WASH_NS]==0.);
    CHECK(oc_touchdown17_enable(1));
    for(int i=0;i<8;++i){oc_step(1);oc_touchdown17_out();}
    CHECK(oc_hash()==mark && oc_touchdown17_out()[OC_TD17_WASH_NS]==wash);
    start(OC_SCENE_RUNWAY);
    oc_reset(32.91569901,-97.02600098,180.3);
    CHECK(!oc_touchdown17_out()[0]);
}

void departure(){
    start(OC_SCENE_RUNWAY);
    CHECK(oc_world(OC_WORLD_OPEN)==OC_WORLD_OPEN);
    const double targets[]={9000.,24000.,30000.};
    for(double target:targets){
        start(OC_SCENE_DECK);
        CHECK(oc_systems_enable(1));
        double stock=32000.,gross=stock+g.prop;
        int fills=0;
        // Match the browser's fixed-step pump and debit by the actual
        // receipt. Each departure sees a different slot on the moving Ring.
        while(g.prop<target-1.e-6 && fills<5000){
            oc_step(1);
            const auto offer=std::fmin(target-g.prop,320.*OC_DT);
            const auto accepted=oc_service17(offer);
            if(!(accepted>0. && accepted<=offer+1.e-8))break;
            stock-=accepted;
            ++fills;
        }
        CHECK(std::fabs(g.prop-target)<1.e-6 && std::fabs(stock+g.prop-gross)<1.e-6);
        CHECK(g.deck.onDeck && g.brake>.5 && g.thr==0.);
        const double begin=timeOf(g),fuel=g.prop;
        oc_auto(OC_AUTO_TAKEOFF);
        CHECK(g.autoMode==OC_AUTO_TAKEOFF && oc_service17(1.)==0.);
        double peak=0.,lowest=1.e9,clear=-1.;
        bool held=false;
        for(int i=0;i<15000 && !g.crashed;++i){
            oc_step(1);
            const double h=oc_deck_out()[OC_DECK_HEIGHT];
            lowest=std::fmin(h,lowest);
            if(!g.deck.onDeck && clear<0.)clear=timeOf(g)-begin;
            peak=std::fmax(peak,oc_out()[OC_THROTTLE]);
            if(g.autoMode==OC_AUTO_APPROACH && oc_out()[OC_PORT_RANGE]<2.){
                held=true;
                break;
            }
            if(g.autoMode!=OC_AUTO_TAKEOFF && g.autoMode!=OC_AUTO_APPROACH)break;
        }
        std::printf("Pad 2, %.0f kg after %d pump ticks, off at %.2fs, low %.3fm, max %.4f, after %.2fs mode %d phase %d refusal %d solved %d failed %d status %d, hold range %.2fm, used %.2fkg, crash %d\n",
            target,fills,clear,lowest,peak,timeOf(g)-begin,g.autoMode,g.deck.phase,g.deck.refused,
            g.deck.planSolves,g.deck.planFails,g.deck.planStatus,oc_out()[OC_PORT_RANGE],fuel-g.prop,g.crashed);
        CHECK(held && !g.crashed && !g.deck.onDeck && !g.gear);
        CHECK(clear>0 && peak>0 && peak<=1. && g.prop>0. && g.prop<fuel);
        CHECK(oc_service17(100.)==0.);
    }
}

void accepted_work(){
    start(OC_SCENE_RUNWAY);
    CHECK(oc_world(OC_WORLD_OPEN)==OC_WORLD_OPEN);
    start(OC_SCENE_HOVER);
    // The nominal crew's air law and the live force both contain the new
    // terms. A disturbance can remove suction without removing the fountain.
    const auto l=localOf(g);
    const auto e=td17::now(g,l);
    const auto t=timeOf(g);
    const auto air=ringPush(g,t,g.r,g.v,g.q,g.thr*T_MAX);
    CHECK(norm(irot(g.q,air)*flightMass(g)-e.force)<1.e-6);
    const double nominal=e.suction;
    oc_ring_air_disturb(-1.);
    CHECK(td17::now(g,l).suction==nominal && td17::now(g,l,false).suction==0.);
    CHECK(td17::now(g,l,false).fountain==e.fountain && e.fountain>0.);
    // A 5 g remnant cannot impinge on the deck for a whole 20 ms tick.
    oc_ring_air_disturb(0.);
    g.prop=.005;g.thr=1.;
    const double budget=g.prop*ISP*G0;
    integrate(g);
    CHECK(g.prop==0. && g.thr==0.);
    CHECK(g.td17.washNs>0. && g.td17.washNs<=budget);
    const double used=g.td17.washNs;
    integrate(g);
    CHECK(g.td17.washNs==used);
    // For either sign of travel the removed ground power must go to tyre
    // slip, rotation and braking, excluding rolling deformation resistance.
    const double groundSpeed[]={-50.,0.,40.,92.};
    g.brake=.80;
    for(double vf:groundSpeed){
        const double n=130000.,vl=.4;
        double side=17000.,reaction=0.;
        td17::Stage stage{};
        stage.wheel[1].rim=35.;
        const double resistance=td17::tyre(g,&stage,1,n,vf,vl,side,reaction);
        const auto& w=stage.wheel[1];
        const double slipAndWheel=(resistance-.02*n*std::tanh(vf/.5))*vf+side*vl;
        CHECK(w.slipW>=0. && w.brakeW>=0.);
        CHECK(std::fabs(slipAndWheel-w.slipW-w.brakeW-reaction*w.rim/.55)<1.e-6);
    }
    std::printf("5g partial burn, accepted wall impulse %.6f Ns under %.6f Ns; signed tyre power balance verified\n",used,budget);
}
} // namespace

int main(int argc,char** argv){
    const struct Case{const char* name;void (*run)();} cases[]={
        {"near_surface",near_surface},{"service",service},{"landing_17c",landing_17c},
        {"pad2",pad2},{"branch",branch},{"departure",departure},{"accepted_work",accepted_work}
    };
    oc_reset(32.91569901,-97.02600098,180.3);
    int ran=0;
    for(const auto& job:cases)if(argc==1 || !std::strcmp(argv[1],job.name)){
        ++ran;job.run();
    }
    return errors || !ran;
}
