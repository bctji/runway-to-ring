// Earth.h - the craft on a host's Earth. The desk works on the core's own sphere, about the start point (Frames.h); a host has the
// Earth its own way: a ball, a map, an ellipsoid, wherever in its world it likes. All that is wanted of it is one thing: where in
// its world the level frame of a latitude, a longitude and a height is, X east, Y south, Z up. The desk's own level frame at the
// craft (Desk.h, Picture::level) is laid on that, and everything near the craft goes with it as one stiff body: the eye, the
// plumes, the marks. Here are that laying, and the two Earths a host most often has. MIT.
#pragma once

#include "Api.h"
#include "Frames.h"

namespace rtr {

// Something of the desk's world where the host has it: `level`, the desk's frame at the craft, laid on `host`, the host's there.
RTR_API Pose laid(const Pose& what, const Pose& level, const Pose& host);

// A ball about the origin, `radius` m: X goes out at latitude 0, longitude 0, Z at the north pole, and 90 degrees east is on -Y, for
// the engine's world is left-handed. cm.
RTR_API Pose onBall(double lat, double lon, double height, double radius = EARTH_M);
RTR_API Where ballPlace(Vec3 at, double radius = EARTH_M);   // the other way: latitude, longitude, height (its axes are not filled in)

// A map: a plane that touches the sphere at lat0, lon0, which is its origin; X east, Y south. True near there, and no worse than a
// map is, further off. cm.
RTR_API Pose onMap(double lat, double lon, double height, double lat0, double lon0);
RTR_API Where mapPlace(Vec3 at, double lat0, double lon0);

}   // namespace rtr
