// range.h — range.cpp's part for the rest of the core: the mountains (orbit_range.h, handoff/MOUNTAINS.md). One function has their height, for the
// wheels, the wreck, the guard and the page alike.
#pragma once

#include "internal.h"

namespace oc {

bool rangeNear(V3 place, double within);    // whether any of their ground may lie within so many m of a place, Earth-fixed: asked at every step, and cheap
double rangeHeight(V3 place);               // m over the core's sphere there; nought outside them
double rangeMost();                         // m: their highest
double rangeHighest(V3 from, V3 to, double over);   // m: the highest their ground is on the straight way between two places a hundred metres or so apart, no crest left out; or, where it is nowhere over `over`, no more than that

double rangeOff(V3 place, double clear);        // m: no nearer than this is any of their ground, to whichever side, to a point so high over it; by the same reckoning
double rangeSteep(V3 place, double within); // how steep they are within so many m of a place, rise over run: about the steepest of it, and no further than 256 m; nought on the plain

// For a craft in one of the valleys of the Way, going along it either way: the push to the left, m/s2, that keeps it over the river through the bends ahead; how
// fast it has to climb for the ground there, m/s; and how surely it is on it, by its heading and how far off the line it is: 1 and over with room to spare, 0 where it
// is lost. False for one that is not in it, or goes across. place and v: Earth-fixed, m and m/s over the ground.
bool rangeAlong(V3 place, V3 v, double* turn, double* rise, double* sure);

// The wind among them, from the wind that would blow there without them, m/s east and north on their map: up the slopes that face it and down behind the ridges, the
// faster over a crest and the slower in a valley, all of it less the higher over them. `rough`: how many times as gusty it is, for behind a ridge the air tumbles.
// False where it blows as if they were not there.
bool rangeWind(V3 place, double* east, double* north, double* up, double* rough);

struct RangeMap { double x, y; };
RangeMap rangeMap(V3 place);                // where a place, Earth-fixed, is on the Range's own map
V3 rangePlace(double x, double y);          // and the way there from the Earth's centre, Earth-fixed, unit
double rangeGround(double x, double y);     // m: the height there

}   // namespace oc
