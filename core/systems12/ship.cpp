#include "ship.h"
#include <algorithm>
#include <cmath>

namespace ship12 {
void commission(Ship& b, bool gearDown, unsigned tick) {
    b={};
    b.enabled=true;
    b.profile=1;
    b.tick=b.started=tick;
    resetDamage(b.skin,gearDown);
    b.supply=initialPower();b.supply.tick=tick;
    b.priorLock=gearDown?7u:0u;
    b.authority=b.control=b.cooling=1;
    auto& p=b.power;
    p.batteryFraction=1;
    p.sourceFraction[0]=p.sourceFraction[1]=1;
    p.busV[0]=p.busV[1]=280;
    p.busMask=p.sourceMask=p.sensorMask=p.displayMask=3;
    p.heaterSwitch=p.tieAuto=true;
    p.coolantFraction=p.controlFraction=1;
}
bool request(Ship& b, unsigned id, unsigned serial) {
    if(!b.enabled || !id || (id & (id-1)) || id>RightRun || serial<=b.serial)return false;
    b.serial=serial;
    b.command=id;
    b.denied=0;
    if(((id==P_RESET_L || id==LeftRun) && b.skin.feedLost[0])||
       ((id==P_RESET_R || id==RightRun) && b.skin.feedLost[1])||
       (id==PumpStart && b.skin.pumpLost)||(id==DataRestore && b.skin.sensorLost)){
        b.supply.pendingDenied|=id;
        b.denied=id;
    }else if(id<OverrideOn)b.denied=commandPower(b.supply,id);
    else if(id==OverrideOff||id==DataRestore||id==PumpStart||id==LeftRun||id==RightRun)b.switches&=~(id>>1);
    else b.switches|=id;
    return !b.denied;
}
void advance(Ship& b, Conditions in) {
    if(!b.enabled||b.tick==in.tick)return;
    if(in.tick!=b.tick+1u || b.fail){b.fail=1;b.authority=b.control=b.cooling=0;return;}
    auto& d=b.skin;
    b.priorLock=0;
    for(int j=0;j<3;++j)if(d.leg[j].locked)b.priorLock|=1u<<j;
    auto& a=in.air;
    const auto sw=b.switches;
    PowerInput e{};
    e.tick=in.tick;
    e.groundAvailable=in.service;
    e.sensorFaultMask=((sw&DataFail)||d.sensorLost)?3u:0u;
    for(int i=0;i<2;++i) {
        e.zoneK[i]=d.zone[PortBay+i].equipmentK;
        e.sourceScale[i]=d.feedLost[i]?0:1;
    }
    // Sensor loss is distinct from a motor that cannot move. Compute admission
    // against current electrical availability without spending the reserve twice.
    const bool pumpOff=d.pumpLost||(sw&PumpStop);
    e.coolantOff=pumpOff;
    a.cooling=pumpOff?0:b.cooling;
    a.valid=!e.sensorFaultMask && b.power.sensorMask;
    const bool bypass=bool(sw&OverrideOn);
    auto demand=damageDemand(d,a,in.down,bypass);
    for(int i=0;i<3;++i)e.legW[i]=demand.watts[i];
    for(int i=0;i<3;++i)if(d.leg[i].stalled && e.legW[i]>0)e.stallMask|=1u<<i;
    PowerState next=b.supply;
    PowerOutput out=advancePower(next,e);
    // A same-interval loss of data may prevent a new deployment. Recompute
    // from the same immutable electrical balance before accepting the interval.
    if(!bypass && a.valid && !out.sensorMask && in.down && !d.handle) {
        a.valid=bool(out.sensorMask);
        demand=damageDemand(d,a,in.down,false);
        for(int i=0;i<3;++i)e.legW[i]=demand.watts[i];
        next=b.supply;
        out=advancePower(next,e);
    }
    if(!out.accepted) {
        b.fail=1;
        b.authority=b.control=b.cooling=0;
        return;
    }
    b.power=out;
    b.supply=next;
    b.tick=in.tick;
    if(out.denied)b.denied=out.denied;
    a.cooling=b.cooling=pumpOff?0:out.coolantFraction;
    a.openSeam25=b.hull.enabled && b.hull.seam;
    advanceDamage(d,a,demand,out.legFraction);
    if(d.sensorLost)b.power.sensorMask=0;
    b.loads=damageLoads(d,a);
    b.control=out.controlFraction;
    // The two power packs supply electrical services. A pack trip alone
    // does not arrest an otherwise healthy propellant-fed drive.
    const double left=(sw&LeftCut) || d.feedLost[0]?0:d.authority[0]*b.control;
    const double right=(sw&RightCut) || d.feedLost[1]?0:d.authority[1]*b.control;
    b.authority=0.5*(left+right);
    b.bias=(left+right)>0?(right-left)/(right+left):0;
}
int legState(const Ship& b,int i) {
    const auto& g=b.skin.leg[i];
    if(g.lost)return 5;
    if(g.collapsed)return 6;
    if(g.jammed)return 4;
    if(g.bent)return 3;
    if(b.skin.inhibit&&!g.locked)return 1;
    if((b.skin.target?!g.locked:g.position>0) && (g.motorOpen||!(b.power.busMask&1u)||(b.power.gearTripMask&(1u<<i))))return 7;
    return g.stalled?2:0;
}
unsigned faults(const Ship& b) {
    const auto& p=b.supply;
    const auto& d=b.skin;
    return p.tripMask | (p.shortMask<<2) | (d.feedLost[0]?16:0) | (d.feedLost[1]?32:0) |
        (d.sensorLost||(b.switches&DataFail)?64:0) | (d.pumpLost||(b.switches&PumpStop)?128:0) |
        (p.isolateMask<<8) | (p.gearTripMask<<10) | (b.fail?8192:0) |
        ((b.switches&LeftCut)?16384:0) | ((b.switches&RightCut)?32768:0);
}
unsigned fingerprint(const Ship& b) {
    unsigned h=powerHash(b.supply);
    auto fold=[&](unsigned q){h=(h^q)*16777619u;};
    fold(damageHash(b.skin));fold(b.switches);fold(b.command);fold(b.denied);
    fold(b.tick);fold(b.started);fold(b.serial);fold(b.priorLock);fold(b.fail);fold(b.power.sensorMask);
    fold(unsigned(b.cooling*1000000));fold(unsigned(b.authority*1000000));
    // Until a service exercise is installed the Web 12 fingerprint is exact.
    const auto& t=b.hull;
    if(t.enabled) {
        fold(0x00190001u);fold(b.profile);
        fold(t.seam);fold(t.loose);fold(t.atStation);
        fold(t.started);fold(t.sample);fold(t.visit);fold(t.paidThrough);fold(t.spentFrames);
        fold(t.op);fold(t.actor);fold(t.progress);
        fold(t.seals);fold(t.packs);fold(t.sealTick);fold(t.calTick);
        fold(t.tileReport);fold(t.tileTick);fold(t.tileActor);fold(t.sensorReport);fold(t.sensorTick);
        fold(t.lastOp);fold(t.lastTick);
    }
    return h;
}
} // namespace ship12
