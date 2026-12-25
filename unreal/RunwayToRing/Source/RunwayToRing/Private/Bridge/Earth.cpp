// Earth.cpp - see Bridge/Earth.h. MIT.

#include "Bridge/Earth.h"

#include "../Quiet.h"

namespace rtr {

Pose laid(const Pose& what, const Pose& level, const Pose& host) {
    const Quat over = host.turn * conj(level.turn);
    return {host.at + rotate(over, what.at - level.at), over * what.turn};
}

Pose onBall(double lat, double lon, double height, double radius) {
    const double c = std::cos(lat * RAD), s = std::sin(lat * RAD), a = std::cos(lon * RAD), b = std::sin(lon * RAD);
    const Vec3 up{c * a, -c * b, s}, east{-b, -a, 0}, south{s * a, -s * b, -c};
    return {up * ((radius + height) * CM), actorTurn(east, south, up)};
}
Where ballPlace(Vec3 at, double radius) {
    Where w;
    const double far = length(at);
    w.lat = far > 0 ? std::asin(clamp(at.z / far, -1, 1)) / RAD : 0;
    w.lon = std::atan2(-at.y, at.x) / RAD;
    w.height = far / CM - radius;
    return w;
}

Pose onMap(double lat, double lon, double height, double lat0, double lon0) {
    const double degree = EARTH_M * RAD;   // m
    return {{std::remainder(lon - lon0, 360) * std::cos(lat0 * RAD) * degree * CM, -(lat - lat0) * degree * CM, height * CM}, Quat{}};
}
Where mapPlace(Vec3 at, double lat0, double lon0) {
    const double degree = EARTH_M * RAD;
    Where w;
    w.lat = clamp(lat0 - at.y / CM / degree, -90, 90);
    w.lon = std::remainder(lon0 + at.x / CM / degree / std::fmax(0.01, std::cos(lat0 * RAD)), 360);
    w.height = at.z / CM;
    return w;
}

}   // namespace rtr
