// Frames.cpp - see Bridge/Frames.h. MIT.

#include "Bridge/Frames.h"

#include "../Quiet.h"

namespace rtr {

RingFrame ringFrame(Vec3 centre, Vec3 axis, Vec3 ref) {
    // the readouts' axis and ref are unit and square to a few roundings (INVARIANTS.md, O5); made so again here, so
    // that a blend of two of them is a frame as well
    RingFrame f;
    f.centre = centre;
    f.y = unit(axis, {0, 1, 0});
    f.x = unit(ref - f.y * dot(ref, f.y), {1, 0, 0});
    f.z = cross(f.x, f.y);
    return f;
}

Pose ringPose(const RingFrame& f, Vec3 zero) {
    return {toWorld(f.centre, zero), actorTurn(dirToWorld(f.x), dirToWorld(f.z), dirToWorld(f.y))};
}

FloorPlace floorPlace(Vec3 p) {
    return {std::atan2(p.x, p.z) * OC_RING_FLOOR_M, p.y, OC_RING_FLOOR_M - std::sqrt(p.x * p.x + p.z * p.z)};
}

Vec3 fromFloor(FloorPlace p) {
    const double a = p.s / OC_RING_FLOOR_M, r = OC_RING_FLOOR_M - p.h;
    return {r * std::sin(a), p.c, r * std::cos(a)};
}

Vec3 upAt(Vec3 p) { return unit(Vec3{-p.x, 0, -p.z}, {0, 0, -1}); }

Vec3 spinwardAt(Vec3 p) { return cross(Vec3{0, 1, 0}, -upAt(p)); }   // the axis cross the way out: how a point of a wheel goes

Where whereIs(Vec3 site, double lat0, double lon0) {
    Where w;
    w.up = verticalAt(site);
    w.height = heightOf(site);
    const double la = lat0 * RAD, lo = lon0 * RAD, c = std::cos(la), s = std::sin(la);
    // the start point's axes among the Earth's own, whose z is the pole's
    const Vec3 u{c * std::cos(lo), c * std::sin(lo), s}, e{-std::sin(lo), std::cos(lo), 0}, n = cross(u, e);
    const Vec3 up = e * w.up.x + n * w.up.y + u * w.up.z, pole{0, c, s};
    w.lat = std::asin(clamp(up.z, -1, 1)) / RAD;
    w.lon = std::atan2(up.y, up.x) / RAD;
    w.east = unit(cross(pole, w.up), unit(Vec3{1, 0, 0} - w.up * w.up.x));   // at a pole every way is as good as another
    w.north = cross(w.up, w.east);
    return w;
}
Pose levelAt(const Where& w, Vec3 site, Vec3 zero) { return {toWorld(site, zero), actorTurn(dirToWorld(w.east), dirToWorld(-w.north), dirToWorld(w.up))}; }

bool inSight(Vec3 a, Vec3 b, double margin) {
    const Vec3 o = a - EARTH_CENTRE, d = b - a;
    const double r = EARTH_M - margin;
    const double A = dot(d, d), B = 2 * dot(o, d), C = dot(o, o) - r * r, disc = B * B - 4 * A * C;
    if (A == 0 || disc <= 0) return true;
    const double q = std::sqrt(disc), s1 = (-B - q) / (2 * A), s2 = (-B + q) / (2 * A);
    return !((s1 > 0 && s1 < 1) || (s2 > 0 && s2 < 1));
}

}   // namespace rtr
