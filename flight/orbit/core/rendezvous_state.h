// rendezvous_state.h — rendezvous.cpp's state, kept in oc::State so a run replays. Owned by rendezvous.cpp: all
// the rendezvous remembers from one step to the next is here, and all of it is in the hash once it has been
// asked for. MIT.
#pragma once

namespace oc {

// An appointment: leave the orbit at t1, be abeam the Ring at t2, after k whole turns, by the one of the two
// ways there are with whole turns (way). Its cost is not kept as a truth: it is worked out again from the craft.
struct RdvPlan {
    int valid;
    double t1, t2;       // s of the flight
    int k, way;
    V3 off;              // unit: where abeam the Ring it stops, from the Ring's centre
    double dv1, dv2;     // m/s, as last worked out
    double cost;         // dv1 + dv2 + the price of the time, with what is out of reach set far above the rest
};

struct RdvState {
    int flown;           // 1 once it has been asked for: until then the hash folds nothing in
    int phase;           // OC_RDV_PH_*
    int reach;           // OC_RDV_REACH_*
    int refused;         // OC_RDV_NO_*
    int priced;          // 1 once oc_rdv_price has set the price of time; it is kept when the rendezvous is asked for again
    double price;        // m/s an hour, then
    RdvPlan plan;        // the appointment it keeps
    // the search for a better one, a few plans a step
    int looked;          // times it has been through them all since it was asked
    int changes;         // times it took a better one
    int stage;           // 0 the grid, 1 the best of each number of turns made exact, 2 the choice
    int i1, i2, slot;    // where it is in each
    double from;         // s: the time the grid is counted from
    double step1, step2; // s: the grid's steps in the two times
    RdvPlan best[22];    // the best found for each number of whole turns and way
    // latches, each let go by the state itself
    int burning;         // the drive is lit for the burn out of the orbit
    int braking;         // and for the stop by the Ring
    // the step's command and the plan's numbers as last worked out, for the readouts
    double vgo, throttle, tBurn, burnS, propCost;
    V3 nose;
};

}   // namespace oc
