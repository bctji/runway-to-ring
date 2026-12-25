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
// And as the guard has it: a level that no crest passes by what it keeps over that, nought where the water lies still; and on it the great
// wave, as wide on either side as the craft, but not the trough before it. seaRises: whether that may come within so many m of a place while a look lasts.
double seaKept(V3 place, double within);
double seaKeptAt(V3 place, double t);
bool seaRises(V3 place, double within, double t);
void seaHere(bool is);                      // whether it is there at all: not on a host's Earth (skyline.cpp)
void seaAlong(V3 place, double* along, double* aside);   // a place, Earth-fixed, as so many m from the platform along the way to the shore, and to the right of that
void seaWays(V3* along, V3* aside, V3* up);   // those ways at the platform, Earth-fixed
V3 seaPlace(double x, double y);            // the way from the Earth's middle, Earth-fixed and unit, to a place so many m east and north of the platform on the Gulf's level
bool seaCrest(const State& s, double* away, double* over);   // whether the great wave is there, with the craft's place before or behind it, m from its crest along the way it goes, under nought once it has gone by; and m of the craft over the water. Within the wave's own width only
double seaLevelBy(double along, double aside, double t);     // m: the water's height so many m along the way to the shore from the platform, and to the right of that
double seaCarried(double along, double aside, double t);     // m: how far on along that way the great wave has carried the water that is there
bool seaPast(double along, double t);        // whether the great wave's crest has come so far along the way to the shore
double seaSinceBeach(double t);             // s since its crest was at the island's beach; under nought before, and far under with no wave
bool seaTakes(const State& s);              // whether the craft is in it: with its wheels, a wing or its belly

}   // namespace oc
