// sea.h — sea.cpp's part for the rest of the core: water that is not still (handoff/OCEAN.md), the swell and the great wave, at a time of the flight.
// One function has its height, for the wreck, the guard and the page alike. Until it moves it is nought.
#pragma once

#include "internal.h"

namespace oc {

bool seaNear(V3 place, double within);      // whether any water that moves may lie, or come, within so many m of a place, Earth-fixed: asked at every step, and cheap
double seaHeight(V3 place, double t);       // m over the core's sphere there and then; nought where the water lies still, or there is none
double seaMost();                           // m: the highest it may stand anywhere now

}   // namespace oc
