// storm_state.h — which storm there is, kept in oc::State so a run replays. Owned by storm.cpp. The storm is a function
// of these numbers, the place and the time of the flight alone (orbit_storm.h); what storm.cpp works out from the seed is
// a cache of it, not state. MIT.
#pragma once

namespace oc {

struct StormState {
    int on;                 // 1: there is one (oc_reset's is the Gulf's own)
    unsigned seed;          // its gusts, its cores and its bands
    double lat, lon;        // rad: its middle at nought of the flight's clock
    double course, speed;   // rad from north, clockwise; m/s: how the middle moves over the Earth
    int stays;              // 1 only on a copy flown ahead of the flight (hover.cpp): the air goes on as it went where that began
    V3 is;                  // m/s, that air's
};

}   // namespace oc
