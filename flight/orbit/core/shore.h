// shore.h — shore.cpp's part for the rest of the core: the island (orbit_shore.h), as ground under the sea or out of it.
#pragma once

#include "internal.h"

namespace oc {

bool shoreNear(V3 place, double within);         // whether its ground may stand within so many m of a place, Earth-fixed: cheap
double shoreBed(double along, double aside);     // m over the sphere: the ground there, the sea's floor where it is under water; the Gulf's depth where the island is not
double shoreHeight(V3 place);                    // the same under a place, Earth-fixed
double shoreCalm(double along, double aside);    // 0 to 1: how much of the sea's own waves is left there
bool shoreDry(V3 place, double t);               // whether the ground under a place stands out of the water there and then
double shoreKeeps(double along, double aside);   // m over the sphere: the level to which water stands in the hollow there once the great wave has filled it; far under where there is no hollow
int shoreStays();                                // how many of its boxes, the first ones, stand when the great wave has been over it
double shoreMost();
struct RigBox;
int shoreBoxes(const RigBox** boxes);            // what is built on it: along is m shoreward of the island's foot, aside m to the right of its middle                              // m: nothing of it higher
void shoreWriteOut(const State& s);

}   // namespace oc
