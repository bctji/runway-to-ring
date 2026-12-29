// Web 25. The flight integrator owns time, gear, heat and propulsion. MIT.
#include "orbit_hull25.h"
#include "touchdown17.h"

namespace h25=ship12::hull25;
namespace oc {
namespace {
int gate25(const State& s) {
    if(!s.sys.enabled || s.sys.profile!=1 || !s.td17.enabled)return h25::Disabled;
    if(absent19(s) || s.sys.fail || s.sys.tick!=s.n)return h25::Unavailable;
    // Reuse the live deck check, including all three compressions, surface
    // velocity, spin, brake, drive, takeoff, thermal and contact limits.
    switch(td17::serviceReason(s,1)) {
        case OC_SERVICE17_READY: break;
        case OC_SERVICE17_DISABLED: return h25::Disabled;
        case OC_SERVICE17_POSITION: return h25::Position;
        case OC_SERVICE17_GEAR: return h25::Gear;
        case OC_SERVICE17_MOVING: return h25::Moving;
        case OC_SERVICE17_BRAKE: return h25::Brake;
        case OC_SERVICE17_DRIVE: return h25::Drive;
        default: return h25::Unavailable;
    }
    if(!s.gear)return h25::Gear;
    const auto& panel=s.sys.skin.zone[ship12::Starboard];
    if(!(panel.skinK<330 && panel.backK<330))return h25::Hot;
    return h25::Accepted;
}
} // namespace

void serviceTick25(State& s) {
    h25::sample(s.sys.hull,unsigned(s.n),gate25(s)==h25::Accepted);
}
} // namespace oc

extern "C" int oc_hull25_begin(int scenario, int transfer) {
    auto& s=oc::g;
    const int result=h25::begin(s.sys.hull,unsigned(s.n),scenario,transfer,oc::gate25(s));
    if(result==h25::Accepted)s.guard.next=0; // refresh any pre-installation forecast
    return result;
}
extern "C" int oc_hull25_work(int op, int actor, double x, double y, double z,
                               double aim, double light, int paidMs, int transfer) {
    auto& s=oc::g;
    const h25::Input in{op,actor,x,y,z,aim,light,paidMs,transfer};
    const int result=h25::work(s.sys.hull,unsigned(s.n),in,oc::gate25(s));
    if(result==h25::Complete && op==h25::Seal)s.guard.next=0;
    return result;
}
extern "C" int oc_hull25_count() { return OC_H25_COUNT; }
extern "C" const double* oc_hull25_read() {
    static double obs[OC_H25_COUNT];
    const auto& s=oc::g;
    const auto& b=s.sys;
    const auto& h=b.hull;
    const bool online=!oc::absent19(s) && !s.crashed && !s.cell.phase
        && b.enabled && !b.fail && b.tick==s.n && b.power.sensorMask
        && !b.skin.sensorLost && !(b.switches&ship12::DataFail);
    obs[OC_H25_VERSION]=1;
    obs[OC_H25_TICK]=double(s.n);
    obs[OC_H25_ENABLED]=h.enabled;
    obs[OC_H25_ELIGIBLE]=oc::gate25(s);
    obs[OC_H25_ALERT]=h25::alert(h,online);
    obs[OC_H25_OP]=h.op;
    obs[OC_H25_ACTOR]=h.actor;
    obs[OC_H25_ELAPSED_MS]=h.progress*h25::FrameMs;
    obs[OC_H25_TARGET_MS]=h25::durationMs(h.op);
    obs[OC_H25_SEALS]=h.seals;
    obs[OC_H25_PACKS]=h.packs;
    obs[OC_H25_TILE_REPORT]=h.tileReport;
    obs[OC_H25_TILE_TICK]=h.tileTick;
    obs[OC_H25_TILE_ACTOR]=h.tileActor;
    obs[OC_H25_SENSOR_REPORT]=h.sensorReport;
    obs[OC_H25_SENSOR_TICK]=h.sensorTick;
    obs[OC_H25_SEAL_TICK]=h.sealTick;
    obs[OC_H25_CAL_TICK]=h.calTick;
    obs[OC_H25_STARTED]=h.started;
    obs[OC_H25_LAST_OP]=h.lastOp;
    obs[OC_H25_LAST_TICK]=h.lastTick;
    obs[OC_H25_SPENT_MS]=double(h.spentFrames)*h25::FrameMs;
    return obs;
}
extern "C" int oc_hull25_art() {
    const auto& h=oc::g.sys.hull;
    return h.enabled ? int(h.loose) | (h.seam?2:0) : 0;
}
