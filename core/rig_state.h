// rig_state.h — rig.cpp's state, kept in oc::State so a run replays: where the platform's nine are, and since when they have been running (orbit_rig.h). MIT.
#pragma once

namespace oc {

struct RigState {
    int aboard;        // how many of them are in the craft
    int boat;          // how many went down in the lifeboat
    int home;          // how many the craft has set down on firm ground
    double since;      // s, the flight's time: when they set out for the craft that stands there; 0 while none does
    double next;       // s: when the next of them is in it, or out of it
    double went;       // s: when the lifeboat went
};

}   // namespace oc
