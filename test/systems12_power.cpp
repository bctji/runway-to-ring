// Standalone C++17 fixture. Link with core/systems12/power.cpp.
// Define SHIP12_WITH_HOST and link ship.cpp + damage.cpp to exercise the adapter too.
#include "../core/systems12/power.h"
#ifdef SHIP12_WITH_HOST
#include "../core/systems12/ship.h"
#endif
#include <cmath>
#include <cstdio>
#include <cstring>
#include <limits>
#include <initializer_list>

namespace {
using namespace ship12;
using U = std::uint32_t;

struct Checks {
    int failed=0, count=0;
    void check(bool ok, const char* text, int line) noexcept {
        ++count;
        if (!ok && ++failed < 25) std::printf("FAIL power line %d [%s]\n",line,text);
    }
};
#define CHECK(expr) test.check(bool(expr),#expr,__LINE__)

bool near(double a, double b, double tol=1.e-8) {
    return std::abs(a-b) <= tol;
}

double motors(const PowerOutput& o) {
    return o.legJ[0] + o.legJ[1] + o.legJ[2];
}

PowerOutput step(Checks& test, PowerState& p, PowerInput in={}) {
    const auto before = p;
    in.tick = p.tick + 1;
    const auto o = advancePower(p,in);
    CHECK(o.accepted && p.tick == in.tick);
    const double dc = (o.sourceW[0] + o.sourceW[1] + o.groundW + o.batteryW)*0.02;
    const double loads = motors(o) + o.coolantJ + o.baseJ;
    const double energy = (before.sourceJ[0]-p.sourceJ[0]) + (before.sourceJ[1]-p.sourceJ[1]) +
                          (before.batteryJ-p.batteryJ) + o.groundW*0.02;
    CHECK(near(dc,loads,1.e-7));
    CHECK(near(energy,loads+o.lossJ,1.e-6));
    CHECK(o.lossJ >= 0 && std::abs(o.tieW) <= 30000.000001);
    CHECK(!o.shortMask || (!o.tieClosed && o.tieW==0 && !(o.busMask & o.shortMask)));
    CHECK(o.controlFraction >= 0 && o.controlFraction <= 1);
    CHECK(o.coolantFraction >= 0 && o.coolantFraction <= 1);
    for (int k=0; k<2; ++k) {
        CHECK(o.sourceA[k]>=0 && o.sourceA[k]<=150.000001);
        CHECK(o.sourceW[k]>=0 && o.sourceW[k]<=40000.000001);
        CHECK(o.sourceFraction[k]>=0 && o.sourceFraction[k]<=1);
        CHECK(o.busV[k]>=0 && o.busV[k]<=280);
    }
    for (int j=0; j<3; ++j) {
        CHECK(o.legFraction[j]>=0 && o.legFraction[j]<=1);
        CHECK(near(o.legJ[j],o.legFraction[j]*in.legW[j]*0.02));
    }
    return o;
}

// Ideal work measured at the regulated DC terminals, no mechanical losses or
// breakaway torque. The actual flight provider pays its separate upstream losses.
void dcBench(Checks& test, int trial) {
    auto p = initialPower();
    if (trial) {
        commandPower(p,trial==3 ? P_SHORT_L : P_FAULT_L);
        for (int j=1; j<=6; ++j) {
            const auto o = step(test,p);
            CHECK(o.tieClosed == (trial!=3 && j==6));
            CHECK(o.tieW==0);
        }
    }
    double pulse=0, total=0, last=0;
    if (trial==1) {
        commandPower(p,P_PUMP);
        for (int j=1; j<=50; ++j) pulse += step(test,p).coolantJ - 60;
        CHECK(p.pumpUs==0);
    } else commandPower(p,P_PUMP);
    int ticks=0;
    while (total < 33600-1.e-7 && ticks < 180) {
        PowerInput in{};
        const double request = (33600-total)*50;
        for (auto& leg : in.legW) leg = (request < 12000 ? request : 12000) / 3;
        const auto o = step(test,p,in);
        ++ticks;
        pulse += o.coolantJ - 60;
        last = motors(o);
        total += last;
        if (trial==0) {
            CHECK(!o.shed && !o.tieClosed && near(o.sourceW[0],26000));
            CHECK(near(o.sourceW[1],ticks<=50 ? 22000 : 16000));
        } else if (trial==3) {
            CHECK(o.busMask==2 && !o.tieClosed && !o.legJ[0] && o.controlFraction==1);
            CHECK(!(o.displayMask&1) && o.sensorMask==2 && p.shortMask==1);
        } else {
            const bool full = trial==1 || (ticks>50 && ticks<157);
            CHECK(o.shed && o.tieClosed && !o.sourceW[0]);
            CHECK(near(o.tieW,full ? 22000 : 18000));
            CHECK(near(o.sourceW[1],trial==2 && ticks<=50 ? 40000 : (full ? 38000 : 34000)));
            CHECK(near(last,full ? 240 : 160));
        }
        CHECK(!(o.events & PE_PROTECTION));
    }
    CHECK(near(pulse,6000));
    if (trial==3) {
        CHECK(!total && !last);
        const auto o = step(test,p,PowerInput{});
        CHECK(!o.tieClosed && p.tripMask==1);
        CHECK(commandPower(p,P_RESET_L | P_TIE_AUTO) == (P_RESET_L | P_TIE_AUTO));
    } else {
        CHECK(ticks == (trial==2 ? 157 : 140));
        CHECK(near(total,33600) && near(last,trial==2 ? 160 : 240));
        CHECK(!step(test,p).shed);
    }
    std::printf("DC %d ticks=%d work=%.0f J last=%.0f J pulse=%.0f J\n",
                trial,ticks,total,last,pulse);
}

// An ideal load and test valve. The test's microgram inventory and millijoule
// consumption are integers, independent of the number of integration pieces.
struct Ideal {
    enum Event : U { Trip=1, Empty=2, Lock=4, Contact=8, Close=16 };
    struct Trial { bool powered, flowing; };
    U now=0, tripAt=7000, lockAt=6999, fluid=50000, spent=0, millijoules=0;
    U trips=0, dries=0, contacts=0, refused=0;
    bool open=false, locked=false, supported=false, attempted=false;
    Trial evaluate() const noexcept { return {!open,!open && fluid>0}; }
    void locate(Trial v, PowerBoundary& b) const noexcept {
        if (v.powered) b.offer(tripAt-now,Trip);
        if (v.flowing) b.offer(fluid,Empty);
        if (!locked) b.offer(lockAt-now,Lock);
        if (!contacts) b.offer(7000-now,Contact);
        if (!attempted) b.offer(tripAt-now,Close);
    }
    void charge(Trial v, U us) noexcept {
        if (v.powered) millijoules += us;
        if (v.flowing) { spent += us; fluid -= us; }
        now += us;
    }
    void resolve(Trial, U events, U) noexcept {
        const bool priorLock = locked;
        if (events & Trip) { open=true; ++trips; }
        if (events & Empty) ++dries;
        if (events & Contact) { supported=priorLock; ++contacts; }
        if (events & Lock) locked=true;
        if (events & Close) {
            attempted=true;
            if (events & (Trip|Empty)) ++refused;
            else open=false;
        }
    }
};

void intervals(Checks& test) {
    for (U pieces : {1u,10u}) for (U fluid : {5000u,50000u})
    for (U trip : {0u,7000u,20000u}) for (U lock : {6999u,7000u,7001u}) {
        Ideal live{};
        live.fluid=fluid;
        live.tripAt=trip;
        live.lockAt=lock;
        Ideal full=live, direct=live;
        for (int j=0; j<40; ++j) CHECK(live.evaluate().powered);
        CHECK(solveInterval(full,PowerTickUs));
        for (U j=0; j<pieces; ++j) CHECK(solveInterval(direct,PowerTickUs/pieces));
        CHECK(live.now==0 && live.fluid==fluid && !live.trips);
        // Restore before the 7 ms event. No new observations can consume it.
        CHECK(solveInterval(live,3500));
        auto restored=live;
        CHECK(solveInterval(restored,16500));
        for (auto flight : {full,direct,restored}) {
            CHECK(flight.now==20000 && flight.open && flight.millijoules==trip);
            CHECK(flight.trips==1 && flight.refused==1 && flight.contacts==1);
            CHECK(flight.spent==(trip<fluid ? trip : fluid));
            CHECK(flight.dries==(fluid<=trip ? 1u : 0u));
            CHECK(flight.supported==(lock<7000));
            CHECK(solveInterval(flight,20000));
            CHECK(flight.millijoules==trip && flight.trips==1 && flight.contacts==1);
        }
    }
    // Right-handed, forward/right/down. Cross products about the current COM.
    auto torque=[](double x, double y, double fx, double fz) {
        struct Moment { double roll,pitch,yaw; };
        return Moment{y*fz,-x*fz,-y*fx};
    };
    const auto left=torque(-2,-1,10,0), right=torque(-2,1,10,0);
    const auto lift=torque(-2,-1,0,-10), shifted=torque(-1,-1,0,-10);
    CHECK(left.yaw==10 && right.yaw==-10 && left.yaw+right.yaw==0);
    CHECK(lift.roll==10 && lift.pitch==-20 && shifted.pitch==-10);
    std::printf("Trip 0/7000/20000 us, independent valve 5/7 g, lock 6999/7000/7001 us, FRD\n");
}

void switches(Checks& test) {
    auto p = initialPower();
    auto o = step(test,p);
    CHECK(o.sourceW[0]==14000 && o.sourceW[1]==16000);
    CHECK(o.coolantFraction==1 && !o.tieClosed && o.batteryFraction==1);
    for (int k=0;k<2;++k) {
        CHECK(near(o.sourceW[k],o.sourceA[k]*o.busV[k]));
        CHECK(near(o.busV[k],280-0.06*o.sourceA[k]));
    }
    PowerInput i{};
    i.action=P_SHED|P_RESTORE;
    o=step(test,p,i);
    CHECK(o.shed && !o.heaterSwitch && o.sourceW[0]==10000 && o.denied==P_RESTORE);
    i.action=P_RESTORE;
    CHECK(!step(test,p,i).shed);
    i.action=P_ISOLATE_L|P_RESET_L|P_TIE_OPEN;
    o=step(test,p,i);
    CHECK(o.denied==P_RESET_L && !o.tieAuto && !p.tripMask && o.sourceMask==2);
    for(int k=0;k<8;++k) CHECK(step(test,p).busMask==2);
    i.action=P_TIE_AUTO;
    step(test,p,i);
    for(int k=0;k<4;++k) CHECK(!step(test,p).tieClosed);
    o=step(test,p);
    CHECK(o.tieClosed && o.busMask==3 && o.tieW==0);
    CHECK(o.displayMask==2 && o.sensorMask==2);
    for(int k=1;k<=15;++k) {
        o=step(test,p);
        CHECK(o.sensorMask==(k<5 ? 2u : 3u));
        CHECK(o.displayMask==(k<15 ? 2u : 3u));
    }
    i.action=P_RESET_L;
    i.sensorFaultMask=1;
    o=step(test,p,i);
    CHECK(o.sourceMask==3 && !o.tieClosed && o.displayMask==3 && o.sensorMask==2);
    CHECK((o.events & PE_TIE_OPEN) && (o.events & PE_DATA_LOSS));
    for(int k=0;k<5;++k) o=step(test,p);
    CHECK(o.sensorMask==3 && (o.events & PE_DATA_RETURN));
    i={};
    i.action=P_FAULT_R|P_RESET_R;
    o=step(test,p,i);
    CHECK(o.denied==P_RESET_R && p.tripMask==2 && o.busMask==1 && !o.coolantFraction);
    for(int k=0;k<5;++k) step(test,p);
    i.action=0;
    i.coolantW=50000;
    o=step(test,p,i);
    CHECK(o.tieClosed && near(o.tieW,-30000) && o.shed);
    CHECK(o.coolantFraction>0 && o.coolantFraction<1);
    i={};
    i.coolantOff=true;
    i.action=P_PUMP;
    o=step(test,p,i);
    CHECK(!o.coolantJ && !o.coolantFraction && !p.pumpUs && o.denied==P_PUMP);
    i={};
    i.action=P_GROUND_ON;
    o=step(test,p,i);
    CHECK(!o.ground && !p.groundRequested && o.denied==P_GROUND_ON);
    i.groundAvailable=true;
    o=step(test,p,i);
    CHECK(o.ground && o.busMask==3 && !o.tieClosed && o.groundW==30000 && !o.sourceMask);
    i.action=P_SHORT_L|P_RESET_L;
    o=step(test,p,i);
    CHECK(o.busMask==2 && o.groundW==16000 && o.denied==P_RESET_L);
    i.action=P_GROUND_OFF;
    o=step(test,p,i);
    CHECK(!o.ground && !o.busMask && o.batteryW==1200 && o.controlFraction==1);
    CHECK(o.events & PE_GROUND_OFF);
    i.action=P_GROUND_ON;
    o=step(test,p,i);
    CHECK(o.ground && o.batteryW<0);
    o=step(test,p);
    CHECK(!o.ground && !o.groundRequested && o.batteryW>0);
}

void protection(Checks& test) {
    auto p=initialPower();
    PowerInput i{};
    for(auto& w : i.legW) w=9000;
    for(int k=1;k<=21;++k) {
        const auto o=step(test,p,i);
        CHECK(o.gearTripMask==(k==21 ? 7u : 0u));
        CHECK(near(motors(o),540));
        if (k==21) CHECK((o.events & 0x700u)==0x700u);
    }
    CHECK(commandPower(p,P_RESET_GEAR)==P_RESET_GEAR);
    auto o=step(test,p,i);
    CHECK(!motors(o) && o.denied==P_RESET_GEAR && !o.shed);
    for(int k=0;k<215;++k) step(test,p);
    CHECK(!commandPower(p,P_RESET_GEAR));
    CHECK(near(motors(step(test,p,i)),540));
    p=initialPower();
    i.action=P_SHORT_L;
    for(int k=0;k<50;++k) CHECK(!motors(step(test,p,i)));
    CHECK(!p.gearTripMask && !p.gearHeat[0]);
    p=initialPower();
    i={};
    i.legW[1]=9000;
    i.legW[0]=i.legW[2]=4000;
    p.gearHeat[1]=1-0.007/0.42;
    o=step(test,p,i);
    CHECK(o.gearTripMask==2 && near(o.legJ[1],63) && near(o.legFraction[1],.35));
    CHECK(near(o.legJ[0],80) && near(o.legJ[2],80));
    CHECK(!step(test,p,i).legJ[1]);

    p=initialPower();
    p.tempK[0]=378.08;
    i={};
    const auto atStart=previewPower(p,i);
    CHECK(atStart.limitW[0]<20000 && atStart.sourceW[0]==14000);
    const double heatW=300+atStart.sourceA[0]*280/.94-atStart.sourceW[0];
    i.zoneK[0]=p.tempK[0]+((378.15-p.tempK[0])*8600/.007-heatW)/90;
    o=step(test,p,i);
    CHECK(near(o.sourceW[0],4900) && (o.events&PE_PROTECTION));
    CHECK(p.tripMask==1 && o.busMask==2 && p.tieUs==13000);
    CHECK(commandPower(p,P_RESET_L)==P_RESET_L);
    CHECK(!(step(test,p).events&PE_PROTECTION));
    for(int j=0;j<4000;++j) step(test,p);
    CHECK(p.tempK[0]<343.15 && !commandPower(p,P_RESET_L));
    CHECK(step(test,p).sourceMask==3);
    // Current limiting and a failed start have different indications.
    i={};
    i.sourceScale[0]=.1;
    o=step(test,p,i);
    CHECK(near(o.sourceA[0],15) && o.shed && o.busMask==3);
    i.sourceScale[0]=.01;
    o=step(test,p,i);
    CHECK(o.sourceMask==2 && !o.sourceW[0] && o.limitW[0]<1200);
    // A weak donor can serve itself, but cannot even begin a second start.
    i.sourceScale[1]=.04;
    for(int k=0;k<15;++k) {
        o=step(test,p,i);
        CHECK(o.busMask==2 && !p.tieUs && !p.tieClosed && !o.displayMask);
    }
    i.sourceScale[1]=1;
    for(int k=0;k<6;++k) o=step(test,p,i);
    CHECK(o.tieClosed && o.busMask==3);
    // A simultaneous release and reset cannot erase a reached cutoff.
    p=initialPower();
    p.gearHeat[0]=1;
    i={};
    i.action=P_RESET_GEAR|P_SHED;
    o=step(test,p,i);
    CHECK(o.gearTripMask==1 && (o.events&PE_GEAR_0) && o.denied==P_RESET_GEAR);
    p=initialPower();
    i.action=P_PUMP;
    step(test,p,i);
    i.action=0;
    i.coolantOff=true;
    o=step(test,p,i);
    CHECK(!o.denied && (o.events&PE_PUMP_END) && !o.coolantJ);
}

void storage(Checks& test) {
    auto p=initialPower();
    PowerInput in{};
    in.action=P_ISOLATE_L|P_ISOLATE_R;
    for(auto& w : in.legW) w=4000;
    p.batteryJ=1200/.92*.007;
    auto o=step(test,p,in);
    CHECK(!motors(o) && !o.busMask && !o.displayMask && !o.sensorMask);
    CHECK(near(o.controlFraction,.35) && near(o.batteryW,420) && !p.batteryJ);
    CHECK(o.events&PE_BATTERY_EMPTY);
    o=step(test,p);
    CHECK(!o.controlFraction && !(o.events&PE_BATTERY_EMPTY));
    in={};
    in.action=P_GROUND_ON;
    in.groundAvailable=true;
    o=step(test,p,in);
    CHECK(o.controlFraction==1 && o.groundW==31600 && o.batteryW==-1600);
    CHECK(near(p.batteryJ,28.8));
    p.batteryJ=BatteryCapacityJ-10;
    o=step(test,p,in);
    CHECK(p.batteryJ==BatteryCapacityJ && o.batteryW<0 && o.batteryW>-1600);
    CHECK(!step(test,p,in).batteryW);
    p=initialPower();
    const auto nominal=previewPower(p,{});
    const double draw=300+280*nominal.sourceA[0]/.94;
    p.sourceJ[0]=draw*.007;
    o=step(test,p);
    CHECK(near(o.sourceW[0],4900) && !p.sourceJ[0] && p.tripMask==1);
    CHECK(!o.sourceFraction[0] && commandPower(p,P_RESET_L)==P_RESET_L);
    o=step(test,p);
    CHECK(!(o.events&PE_PROTECTION) && o.denied==P_RESET_L);
    p=initialPower();
    p.sourceJ[0]=.0000001;
    o=step(test,p);
    CHECK(!o.sourceW[0] && !p.sourceJ[0] && p.tripMask==1);
    // The donor dies at the exact completion of precharge. No tie-close pulse.
    p=initialPower();
    commandPower(p,P_FAULT_R);
    for(int k=0;k<5;++k) step(test,p);
    p.sourceJ[0]=draw*.02;
    o=step(test,p);
    CHECK(!p.tieClosed && !p.busMask && !(o.events&PE_TIE_CLOSE));
    CHECK(near(o.sourceW[0],14000) && !p.sourceJ[0]);
}

PowerState midTransfer() {
    PowerState p=initialPower();
    PowerInput i{};
    i.tick=(std::uint64_t(1)<<53)+37;
    commandPower(p,P_FAULT_L|P_PUMP);
    for(int j=0;j<3;++j) { ++i.tick; advancePower(p,i); }
    commandPower(p,P_RESET_L|P_FAULT_L);
    return p;
}

void snapshots(Checks& test) {
    auto live=midTransfer();
    const auto pin=powerHash(live);
    CHECK(live.tieUs==60000 && live.pumpUs==940000 && live.pendingDenied==P_RESET_L);
    std::uint8_t wire[PowerSnapshotBytes]{}, second[PowerSnapshotBytes]{};
    CHECK(savePower(live,wire,sizeof wire));
    CHECK(!savePower(live,nullptr,sizeof wire));
    CHECK(!savePower(live,wire,sizeof wire-1));
    auto other=initialPower();
    CHECK(restorePower(other,wire,sizeof wire));
    CHECK(other.tick==(std::uint64_t(1)<<53)+40 && powerHash(other)==pin);
    CHECK(savePower(other,second,sizeof second) && !std::memcmp(wire,second,sizeof wire));
    for (std::size_t j=0;j<sizeof wire;++j) {
        wire[j]^=1;
        CHECK(!restorePower(other,wire,sizeof wire) && powerHash(other)==pin);
        wire[j]^=1;
    }
    CHECK(!restorePower(other,wire,sizeof wire-1));
    CHECK(!restorePower(other,nullptr,sizeof wire));
    PowerInput i{};
    i.tick=live.tick+1;
    i.legW[0]=4000;
    for(int j=0;j<40;++j) {
        const auto predicted=previewPower(live,i);
        CHECK(predicted.denied==P_RESET_L && !predicted.legJ[0] && powerHash(live)==pin);
    }
    // Two forecast copies consume their own transfers, never the playback row.
    auto proposal=other;
    auto direct=live;
    for(int j=0;j<120;++j) {
        const auto expected=previewPower(proposal,i);
        const auto applied=step(test,proposal,i);
        const auto result=advancePower(direct,i);
        CHECK(applied.events==expected.events && expected.events==result.events);
        CHECK(near(motors(applied),motors(result)) && powerHash(proposal)==powerHash(direct));
        CHECK(applied.denied==(j==0 ? U(P_RESET_L) : 0u));
        CHECK(restorePower(other,wire,sizeof wire) && powerHash(other)==pin);
        ++i.tick;
    }
    CHECK(powerHash(live)==pin && proposal.sourceJ[1]<live.sourceJ[1]);
    const auto invalid=std::numeric_limits<double>::quiet_NaN();
    i.legW[0]=invalid;
    i.action=P_SHORT_L;
    CHECK(!advancePower(live,i).accepted && powerHash(live)==pin);
    i={};
    i.sourceScale[1]=1.1;
    CHECK(!advancePower(live,i).accepted && powerHash(live)==pin);
    other.sourceJ[1]=invalid;
    CHECK(!savePower(other,second,sizeof second));
    other=live;
    other.gearTripMask=8;
    CHECK(!savePower(other,second,sizeof second));
    other=live;
    other.displayMask=3;
    CHECK(!savePower(other,second,sizeof second));
    other=live;
    other.tieClosed=true;
    CHECK(!savePower(other,second,sizeof second));
    std::printf("Snapshot bytes=%u initial=%08x after=%08x\n",unsigned(sizeof wire),pin,powerHash(proposal));
}

void sweep(Checks& test) {
    // Sweep independent current, temperature, source, service and load changes.
    // Every accepted interval checks the complete DC and stored-energy balances.
    auto p=initialPower();
    U trace=0;
    for(U n=1;n<=12000;++n) {
        PowerInput i{};
        if(n%223==0) i.action=P_FAULT_L;
        if(n%439==0) i.action|=P_FAULT_R;
        if(n%61==0) i.action|=P_RESET_L|P_RESET_R|P_RESET_GEAR;
        if(n%271==0) i.action|=P_PUMP;
        if(n%421==0) i.action|=P_TIE_OPEN;
        if(n%433==0) i.action|=P_TIE_AUTO;
        i.groundAvailable=n%311<21;
        if (i.groundAvailable) i.action|=P_GROUND_ON;
        i.sensorFaultMask=(n%179<7 ? 1u:0u);
        i.coolantOff=n%167<8;
        i.coolantW=(n*23)%12001;
        for (U k=0;k<2;++k) {
            i.sourceScale[k]=double((n*(13+4*k))%139)/138;
            i.zoneK[k]=260+((n*(5+k))%171);
        }
        for (U j=0;j<3;++j) i.legW[j]=(n*(719+j*7))%12000;
        const auto o=step(test,p,i);
        trace=trace*33+o.events+o.busMask+o.gearTripMask;
    }
    std::printf("Sweep events=%08x final=%08x\n",trace,powerHash(p));
}

#ifdef SHIP12_WITH_HOST
void flight(Checks& test) {
    for(int trial=0;trial<4;++trial) {
        Ship b{};
        commission(b,false,64000);
        CHECK(b.supply.tick==64000);
        Conditions in{};
        in.tick=64000;
        U serial=0;
        if(trial) {
            CHECK(request(b,trial==3 ? P_SHORT_L : P_FAULT_L,++serial));
            CHECK(!request(b,P_RESET_L,serial));
            for(int j=0;j<6;++j) { ++in.tick; advance(b,in); }
            CHECK(b.power.tieClosed==(trial!=3));
        }
        CHECK(request(b,P_PUMP,++serial));
        if(trial==1) for(int j=0;j<50;++j) { ++in.tick; advance(b,in); }
        in.down=true;
        int ticks=0;
        double work=0, last=0;
        const auto before=fingerprint(b);
        auto probe=b;
        auto forecast=in;
        ++forecast.tick;
        advance(probe,forecast);
        CHECK(fingerprint(b)==before && fingerprint(probe)!=before);
        while(!b.skin.leg[0].locked && ticks<180) {
            ++in.tick;
            ++ticks;
            advance(b,in);
            CHECK(!b.fail && b.tick==in.tick && b.supply.tick==in.tick);
            const auto pin=fingerprint(b);
            advance(b,in);
            CHECK(fingerprint(b)==pin);
            if (ticks==1) CHECK(fingerprint(probe)==pin);
            for(int j=0;j<3;++j) {
                CHECK(near(b.skin.leg[j].watts*.02,b.power.legJ[j]));
                CHECK(!gearSupport(b.skin,j) || b.skin.leg[j].locked);
            }
            last=motors(b.power);
            work+=last;
        }
        if(trial==3) {
            CHECK(!work && !b.skin.leg[0].locked && b.power.busMask==2 && b.control==1);
            CHECK(b.skin.handle && !b.skin.leg[1].position && !b.power.tieClosed);
            CHECK(legState(b,0)==7);
            CHECK(!request(b,P_RESET_L,++serial) && b.denied==P_RESET_L);
        } else {
            CHECK(ticks==(trial==2 ? 157 : 140));
            CHECK(near(work,33600,1.e-6) && near(last,trial==2 ? 160 : 240,1.e-6));
            for(int j=0;j<3;++j) CHECK(b.skin.leg[j].locked && gearSupport(b.skin,j)>0);
            CHECK(b.priorLock==0);
            ++in.tick;
            advance(b,in);
            CHECK(b.priorLock==7 && !motors(b.power));
        }
        std::printf("Flight %d ticks=%d work=%.0f J last=%.0f J\n",trial,ticks,work,last);
    }
    Ship b{};
    commission(b,false,0);
    Conditions in{};
    in.air.rho=1.225;
    in.air.velocity.x=200;
    in.down=true;
    ++in.tick;
    advance(b,in);
    CHECK(b.skin.inhibit==GearPressure && !motors(b.power) && legState(b,0)==1);
    in.air.velocity.x=0;
    ++in.tick;
    advance(b,in);
    CHECK(b.skin.inhibit==GearPressure && !motors(b.power));
    in.down=false;
    ++in.tick;
    advance(b,in);
    CHECK(request(b,DataFail,1));
    in.down=true;
    ++in.tick;
    advance(b,in);
    CHECK(b.skin.inhibit==GearNoData && !b.power.sensorMask && b.power.displayMask==3);
    CHECK(!motors(b.power));
    CHECK(request(b,DataRestore,2));
    in.down=false;
    for(int j=0;j<6;++j) { ++in.tick; advance(b,in); }
    CHECK(b.power.sensorMask==3 && !b.skin.inhibit);
    CHECK(request(b,PumpStop,3));
    in.down=true;
    b.skin.leg[1].jammed=true;
    for(int j=0;j<21;++j) { ++in.tick; advance(b,in); }
    CHECK(!b.cooling && !b.power.coolantJ && b.supply.gearTripMask==2);
    CHECK(b.skin.leg[0].position>0 && !b.skin.leg[1].position && legState(b,1)==4);
    CHECK(request(b,PumpStart,4));
    ++in.tick;
    advance(b,in);
    CHECK(b.cooling==1 && b.power.coolantJ==60 && !b.power.legJ[1]);
    CHECK(request(b,P_GROUND_ON,5));
    in.service=true;
    ++in.tick;
    advance(b,in);
    CHECK(b.power.ground && !b.power.sourceMask);
    in.service=false;
    ++in.tick;
    advance(b,in);
    CHECK(!b.power.ground && b.power.sourceMask==3);
    // Protect the one-step owner against duplicate, stale and skipped ticks.
    for(U bad : {in.tick-1,in.tick+2}) {
        auto retry=b;
        auto rejected=in;
        rejected.tick=bad;
        advance(retry,rejected);
        CHECK(retry.fail && retry.tick==b.tick && !retry.authority);
        CHECK(powerHash(retry.supply)==powerHash(b.supply));
    }
    commission(b,false,20);
    in={};
    in.tick=20;
    CHECK(request(b,DataFail,1));
    ++in.tick;
    advance(b,in);
    CHECK(request(b,DataRestore,2));
    for(int j=0;j<4;++j) { ++in.tick; advance(b,in); }
    CHECK(!b.power.sensorMask);
    in.down=true;
    ++in.tick;
    advance(b,in);
    CHECK(b.power.sensorMask==3 && b.skin.inhibit==GearNoData && !motors(b.power));
    commission(b,false,0);
    in={};
    b.skin.feedLost[0]=true;
    for(int j=0;j<6;++j) { ++in.tick; advance(b,in); }
    CHECK(b.power.sourceMask==2 && b.power.tieClosed && b.authority==.5);
    CHECK(b.power.busMask==3 && b.bias==1);
}
#endif

#ifndef SHIP12_NO_MAIN
// A hexadecimal argument is the exact wire snapshot from any other build.
// Advance once without filesystem, numeric ID conversion or a runtime bridge.
int relay(const char* hex) {
    auto p=midTransfer();
    std::uint8_t bytes[PowerSnapshotBytes];
    if(hex) {
        if(std::strlen(hex)!=2*sizeof bytes) return 2;
        for(std::size_t j=0;j<sizeof bytes;++j) {
            unsigned value=0;
            for(std::size_t n=0;n<2;++n) {
                const int ch=hex[2*j+n];
                const int digit=ch>='0' && ch<='9' ? ch-'0' : ch>='a' && ch<='f' ? ch-'a'+10 : -1;
                if(digit<0) return 2;
                value=value*16+unsigned(digit);
            }
            bytes[j]=std::uint8_t(value);
        }
        if(!restorePower(p,bytes,sizeof bytes)) return 3;
        PowerInput i{};
        i.tick=p.tick+1;
        for(auto& watts:i.legW) watts=4000;
        if(!advancePower(p,i).accepted) return 4;
    }
    if(!savePower(p,bytes,sizeof bytes)) return 5;
    std::printf("WIRE=");
    for(auto byte:bytes) std::printf("%02x",unsigned(byte));
    std::printf("\n");
    return 0;
}
#endif

} // namespace

extern "C" int systems12_power_tests() {
    Checks test;
    intervals(test);
    for (int n=0; n<4; ++n) dcBench(test,n);
    switches(test);
    protection(test);
    storage(test);
    snapshots(test);
    sweep(test);
#ifdef SHIP12_WITH_HOST
    flight(test);
#endif
    std::printf("Power-12 revision %08x state=%u checks=%d failed=%d\n",
                ship12::PowerRevision,unsigned(sizeof(ship12::PowerState)),test.count,test.failed);
    return test.failed ? 1 : 0;
}
#ifndef SHIP12_NO_MAIN
int main(int argc,char** argv) {
    if(argc==2) return relay(argv[1]);
    if(argc!=1) return 2;
    const int result=systems12_power_tests();
    return result ? result : relay(nullptr);
}
#endif
