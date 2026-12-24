// range.h — range.cpp's part for the rest of the core: the mountains (handoff/MOUNTAINS.md). One function has their height, for the wheels, the
// wreck, the guard and the page alike. Until there are any it is nought.
#pragma once

#include "internal.h"

namespace oc {

bool rangeNear(V3 place, double within);    // whether any of their ground may lie within so many m of a place, Earth-fixed: asked at every step, and cheap
double rangeHeight(V3 place);               // m over the core's sphere there; nought outside them
double rangeMost();                         // m: their highest

}   // namespace oc
