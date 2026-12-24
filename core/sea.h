// sea.h — sea.cpp's part for the rest of the core: water that is not still (orbit_sea.h), at a time of the flight. One function has its
// height, for the wreck and the page alike; the guard, which cannot know where a crest will be when it comes there, goes by the
// level that no crest reaches past what it keeps.
#pragma once

#include "internal.h"

namespace oc {

bool seaNear(V3 place, double within);      // whether any water that moves may lie, or come, within so many m of a place, Earth-fixed: asked at every step, and cheap
bool seaThere(V3 place);                    // whether a place, however high, lies over it
double seaHeight(V3 place, double t);       // m over the core's sphere there and then; nought where the water lies still, or there is none
double seaMost();                           // m: the highest it may stand anywhere now
double seaKept(V3 place, double within);    // m: the level the guard takes the sea for anywhere within so many m of a place: nought where it lies still
void seaHere(bool is);                      // whether it is there at all: not on a host's Earth (skyline.cpp)
V3 seaPlace(double x, double y);            // the way from the Earth's middle, Earth-fixed and unit, to a place so many m east and north of the platform on the Gulf's level
bool seaTakes(const State& s);              // whether the craft is in it: with its wheels, a wing or its belly

}   // namespace oc
