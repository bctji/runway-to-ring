// stones_state.h — stones.cpp's state, kept in oc::State so a run replays: the stones there are, where each is and how fast it goes (orbit_stones.h). MIT.
#pragma once

namespace oc {

const int STONES_MOST = 4;   // OC_STONES
struct Stone {
    V3 r, v;           // among the stars, as the craft's
    double radius, mass;
    double miss;       // m: how far it will pass from the hub, as it goes now
    double push;       // the share of the plume it has stopped in the last step
    int struck;        // 1: it has hit the hub, and is there no more
};
struct StonesState {
    int n;             // how many there are
    int struck;        // how many of them have hit the hub
    int touched;       // how often the craft has touched one
    int at;            // the one to see to, counted from 1; 0 with none left
    Stone s[STONES_MOST];
};

}   // namespace oc
