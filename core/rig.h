// rig.h — rig.cpp's part for the rest of the core: the platform (orbit_rig.h).
#pragma once

#include "internal.h"

namespace oc {

struct RigBox { double along, aside, long_, wide, low, top; int kind; };
int rigBoxes(const RigBox** boxes);            // all there are, whole or broken
bool rigGone(double t);                        // whether the great wave has been over it
bool rigNear(V3 place, double within, double t);   // whether the landing deck is there, and may lie within so many m of a place
void rigAfterStep(State& s);                   // the nine: running, climbing in, getting out
void rigHash(const State& s, unsigned& h);     // nothing until one of them has moved
struct ShipAt { double along, aside, up, pitch, roll, speed; };   // m, m, m; rad; m/s
ShipAt shipAt(double t);
int shipBoxes(const RigBox** boxes);           // in its own ways: ahead, to starboard, up from its waterline
RigBox shipBoxNow(const RigBox& b, const ShipAt& s);   // one of them as it stands now, in the platform's ways: the upright box round it, however it leans
bool rigDeck(V3 place, double t);              // whether a place, Earth-fixed, lies over the landing deck, and no more than a leg's travel under its top

}   // namespace oc
