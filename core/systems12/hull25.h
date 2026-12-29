#pragma once
// Web 25. One starboard inspection patch. FRD metres. MIT.
#include <type_traits>

namespace ship12::hull25 {

// craft-shape.js edgeAt(-5.4, pi/2), converted to FRD. The leading edge
// recedes .4526 m outboard for every metre aft on this part of the wing.
constexpr double X=-5.4, Y=6.01254, Z=.6, Sweep=.4526, Area=.8*.18;
constexpr unsigned FrameMs=20, MaxFrames=5, ValidFrames=5*60*50;
enum Action { Cancel, Scan, Probe, Seal, Calibrate };
enum Actor { None, Camera, Technician };
enum Report { Unknown, Intact, Fault };
enum Result {
    Cancelled=0, Accepted=1, Complete=2,
    Disabled=-1, AlreadyStarted=-2, Unavailable=-3, Position=-4, Gear=-5,
    Moving=-6, Brake=-7, Drive=-8, Transfer=-9, BadInput=-10, Clock=-11,
    Tool=-12, Reach=-13, View=-14, Inspect=-15, NoStock=-16, Hot=-17
};
struct State {
    // Private hardware, only installed by an explicit exercise.
    bool enabled, seam, loose, atStation;
    unsigned started, sample, visit, paidThrough, spentFrames;
    unsigned op, actor, progress;  // work in uninterrupted, paid 20 ms frames
    unsigned seals, packs, sealTick, calTick;
    unsigned tileReport, tileTick, tileActor, sensorReport, sensorTick;
    unsigned lastOp, lastTick;
};
static_assert(std::is_trivial<State>::value && std::is_trivially_copyable<State>::value,
              "Service is owned by the ship and copied with each forecast");
struct Input {
    int op, actor;
    double x, y, z;         // eye or camera origin, metres relative to aircraft CG
    double aim, light;      // cosine to patch, net visible illumination [0,1]
    int paidMs, transfer;  // elapsed powered interval, active external fuel hose
};
constexpr unsigned durationMs(unsigned op) {
    return op==Scan?1200u:op==Probe?1600u:op==Seal?4800u:op==Calibrate?2600u:0u;
}
// Gate = Accepted or a negative Result sampled by the flight adapter.
int begin(State& h, unsigned tick, int scenario, int transfer, int gate);
void sample(State& h, unsigned tick, bool eligible); // once per accepted flight interval
void interrupt(State& h);                            // external servicing or departure
int work(State& h, unsigned tick, const Input& in, int gate);
inline int alert(const State& h, bool sensorOnline) {
    // The continuity loop cannot distinguish a loose lead from a split seal.
    return h.enabled && sensorOnline ? int(h.loose || h.seam) : -1;
}
} // namespace ship12::hull25
