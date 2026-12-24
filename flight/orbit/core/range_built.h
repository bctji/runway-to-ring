// range_built.h — range_built.cpp's part for the rest of the core: what is built in the Range (orbit_range.h), as boxes for a craft to be flown into.
#pragma once

namespace oc {

struct RangeBuilt { double x, y, hx, hy, long_, wide, low, top; int kind; };   // on the Range's map: its middle, which way its long side goes, its sides; its underside and its top, m over the sphere
struct RangeSite { int from, to; double x, y; };                             // a place where such boxes stand together: which, and its middle
int rangeBuilt(const RangeBuilt** boxes, const RangeSite** places, int* placeCount);

}   // namespace oc
