#include "hull25.h"
#include <cmath>

namespace ship12::hull25 {
namespace {
void discard(State& h) {
    h.op=Cancel;
    h.actor=None;
    h.progress=0;
}
bool observed(const State& h, unsigned result, unsigned when) {
    return result==Fault && when>=h.visit && h.sample>=when && h.sample-when<=ValidFrames;
}
int access(const State& h, const Input& in) {
    if(in.op<Scan || in.op>Calibrate || in.paidMs<1 || in.paidMs>int(MaxFrames*FrameMs)
       || in.paidMs%int(FrameMs) || !std::isfinite(in.x) || !std::isfinite(in.y)
       || !std::isfinite(in.z) || !(in.aim>=-1. && in.aim<=1.)
       || !(in.light>=0. && in.light<=1.))return BadInput;
    if(in.actor!=Technician && !(in.actor==Camera && in.op==Scan))return Tool;
    const double x=in.x-X, y=in.y-Y, z=in.z-Z;
    const double range=std::sqrt(x*x+y*y+z*z);
    if(!(range>=.35 && range<=(in.op==Scan?3.2:1.65)))return Reach;
    const double facing=(Sweep*x+y)/(std::sqrt(1.+Sweep*Sweep)*range);
    if(facing<.50 || in.aim<.90 || in.light<.55)return View;
    if(in.op==Seal) {
        if(!h.seals)return NoStock;
        if(!observed(h,h.tileReport,h.tileTick))return Inspect;
    }
    if(in.op==Calibrate) {
        if(!h.packs)return NoStock;
        if(!observed(h,h.sensorReport,h.sensorTick))return Inspect;
    }
    return Accepted;
}
} // namespace

int begin(State& h, unsigned tick, int scenario, int transfer, int gate) {
    if(h.enabled)return AlreadyStarted;
    if(gate!=Accepted)return gate;
    if(transfer)return Transfer;
    if(scenario<0 || scenario>3)return BadInput;
    h={};
    h.enabled=h.atStation=true;
    h.started=h.sample=h.visit=h.paidThrough=tick;
    h.seam=(scenario&2)!=0;
    h.loose=(scenario&1)!=0;
    h.seals=h.packs=1;
    return Accepted;
}

void interrupt(State& h) {
    if(!h.enabled)return;
    discard(h);
    h.atStation=false;
    h.paidThrough=h.sample;
}

void sample(State& h, unsigned tick, bool eligible) {
    if(!h.enabled || tick==h.sample)return;
    const bool continuous=tick>h.sample && tick-h.sample==1;
    h.sample=tick;
    if(!eligible || !continuous) {
        interrupt(h);
        return;
    }
    if(!h.atStation) {
        h.atStation=true;
        h.visit=h.paidThrough=tick; // both ends of each credited interval must qualify
    }
    if(h.op && tick-h.paidThrough>MaxFrames)discard(h);
}

int work(State& h, unsigned tick, const Input& in, int gate) {
    if(!h.enabled)return Disabled;
    if(in.op==Cancel) {
        discard(h);
        h.paidThrough=h.sample;
        return Cancelled;
    }
    if(gate!=Accepted)return gate;
    if(in.transfer)return Transfer;
    if(!h.atStation || h.sample!=tick || tick<=h.paidThrough)return Clock;
    const int verdict=access(h,in);
    if(verdict!=Accepted)return verdict;
    const unsigned elapsed=tick-h.paidThrough, frames=unsigned(in.paidMs)/FrameMs;
    if(frames>elapsed)return Clock;
    const unsigned op=unsigned(in.op), actor=unsigned(in.actor);
    if(op!=h.op || actor!=h.actor || elapsed!=frames)discard(h);
    h.op=op;
    h.actor=actor;
    h.paidThrough=tick;
    h.spentFrames+=frames;
    h.progress+=frames;
    if(h.progress*FrameMs<durationMs(op))return Accepted;
    // Commit just this task. Excess paid frames cannot start a second task.
    if(op==Scan) {
        h.tileReport=h.seam?Fault:Intact;
        h.tileActor=actor;
        h.tileTick=tick;
    }else if(op==Probe) {
        h.sensorReport=h.loose?Fault:Intact;
        h.sensorTick=tick;
    }else if(op==Seal) {
        --h.seals;
        h.seam=false;
        h.sealTick=tick;
        h.tileReport=Unknown;
        h.tileTick=h.tileActor=0;
    }else {
        --h.packs;
        h.loose=false;
        h.calTick=tick;
        h.sensorReport=Unknown;
        h.sensorTick=0;
    }
    h.lastOp=op;
    h.lastTick=tick;
    discard(h);
    return Complete;
}
} // namespace ship12::hull25
