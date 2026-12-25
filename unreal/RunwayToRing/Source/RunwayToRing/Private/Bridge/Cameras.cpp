// Cameras.cpp - see Bridge/Cameras.h. MIT.

#include "Bridge/Cameras.h"

#include "../Quiet.h"

namespace rtr {

namespace {

// `ahead` and an up made square to it
Camera camera(Vec3 eye, Vec3 ahead, Vec3 up) {
    Camera c;
    c.eye = eye;
    c.ahead = unit(ahead, {1, 0, 0});
    const Vec3 other = std::fabs(c.ahead.z) < 0.9 ? Vec3{0, 0, 1} : Vec3{1, 0, 0};
    c.up = up - c.ahead * dot(up, c.ahead);
    if (length(c.up) < 1e-9) c.up = other - c.ahead * dot(other, c.ahead);
    c.up = unit(c.up);
    return c;
}

// the spokes' convention: the way out at angle a, and the way round, in the Ring's axes
Vec3 outAt(double a) { return {std::sin(a), 0, std::cos(a)}; }
Vec3 roundAt(double a) { return {std::cos(a), 0, -std::sin(a)}; }

}   // namespace

const char* nameOf(View v) {
    switch (v) {
    case View::Chase: return "chase";
    case View::Cockpit: return "cockpit";
    case View::FromRing: return "from the Ring";
    case View::Count: break;
    }
    return "";
}

Camera cockpit(const Moment& m, double az) {
    const Vec3 roof = -m.body.down;
    const Vec3 eye = m.craft + m.body.fwd * EYE_FORWARD_M + roof * EYE_UP_M;
    const Vec3 ahead = m.body.fwd - roof * 0.12;   // over the nose, a little down
    return camera(eye, ahead * std::cos(az) - m.body.right * std::sin(az), roof);
}

Camera chase(const Moment& m, const Look& look, Vec3* heading) {
    Vec3 h = m.body.fwd - m.up * dot(m.body.fwd, m.up);
    if (length(h) < 0.2 && length(*heading) > 0.5) h = *heading - m.up * dot(*heading, m.up);
    h = unit(h, {0, -1, 0});
    *heading = h;
    const Vec3 side = cross(h, m.up);
    const Vec3 way = h * std::cos(look.az) + side * std::sin(look.az);
    Vec3 eye = m.craft + (m.up * std::sin(look.el) - way * std::cos(look.el)) * look.dist;
    const double low = 1.5 - heightOf(eye);   // never under the ground, however the drag swings it
    if (low > 0) eye = eye + m.up * low;
    return camera(eye, m.craft + m.up * 2.5 - eye, m.up);
}

Camera deckChase(const Moment& m, const Look& look) {
    const Vec3 p = m.ring.in(m.craft);
    const Vec3 up = m.ring.dirOut(upAt(p)), spin = m.ring.dirOut(spinwardAt(p));
    const Vec3 way = spin * std::cos(look.az) + m.ring.y * std::sin(look.az);
    const double dist = std::fmax(30, look.dist * 1.3);
    const Vec3 eye = m.craft + way * (dist * std::cos(look.el)) + up * (dist * std::sin(look.el) + 6);
    return camera(eye, m.craft + up * 2.5 - eye, up);
}

// Ahead of the hub's port and aside of the way in, which the craft comes along (view-math.js, eyeFromRing).
Camera fromRing(const Moment& m) {
    constexpr double AHEAD = 120, ASIDE = 62, ABOVE = 18;   // m
    const Vec3 axis = m.ring.y, up = verticalAt(m.ring.centre), level = cross(axis, up);
    const Vec3 side = length(level) > 0.05 ? unit(level) : unit(cross(axis, std::fabs(axis.x) < 0.9 ? Vec3{1, 0, 0} : Vec3{0, 1, 0}));
    const Vec3 eye = m.ring.centre - axis * (OC_HUB_PORT_M + AHEAD) + side * ASIDE + cross(side, axis) * ABOVE;
    return camera(eye, m.craft - eye, verticalAt(eye));
}

namespace {
Vec3 turned(Vec3 v, Vec3 axis, double by) { return v * std::cos(by) + cross(axis, v) * std::sin(by) + axis * (dot(axis, v) * (1 - std::cos(by))); }
double between(Vec3 a, Vec3 b) { return std::atan2(length(cross(a, b)), dot(a, b)); }
}

void Follow::step(Vec3 to, Vec3 skin, Vec3 up, double dt, Vec3 heading) {
    constexpr double FOLLOWS = 0.22, RIGHTS = 1.7, RIGHTS_MOST = 2.4, STEADY = 0.1;   // s behind the way; 1/s and rad/s: how it rights itself; rad/s: slower than this the way goes straight on
    if (!going_) {
        going_ = true;
        dir_ = unit(heading);
        up_ = unit(up - dir_ * dot(up, dir_));
        was_ = to;
    }
    const double bent = dt > 0 ? between(was_, to) / dt : 0;
    was_ = to;
    bends_ += (bent - bends_) * (1 - std::exp(-dt / 0.3));
    // toward the way, by the shorter side, and what is up carried with it
    const double off = between(dir_, to);
    if (off > 1e-6) {
        const Vec3 axis = off > 3.1 ? up_ : unit(cross(dir_, to));
        const double by = off * (1 - std::exp(-dt / FOLLOWS));
        dir_ = unit(turned(dir_, axis, by));
        up_ = turned(up_, axis, by);
    }
    up_ = unit(up_ - dir_ * dot(up_, dir_));
    // and upright again
    const Vec3 flat = up - dir_ * dot(up, dir_);
    const double much = length(flat);
    if (much > 0.05) {
        const Vec3 w = flat * (1 / much);
        const double lean = std::atan2(dot(cross(up_, w), dir_), dot(up_, w)), far = std::fabs(lean), sign = lean < 0 ? -1 : 1;
        if (far < 2.9) side_ = sign;   // nearly upside down either way will do: the one it has begun
        if (far < PI_D / 2 || dot(skin, up) > 0.2 || bends_ < STEADY) {
            const double by = std::fmin(far, std::fmin(RIGHTS * far, RIGHTS_MOST) * much * dt);
            up_ = unit(turned(up_, dir_, by * (far < 2.9 ? sign : side_)));
        }
    }
}
bool Follow::level(Vec3 heading, Vec3 up) const { return !going_ || (between(dir_, heading) < 0.01 && dot(up_, up) > 0.9999); }
Camera Follow::eye(Vec3 craft, const Look& look) const {
    const Vec3 side = cross(dir_, up_), way = dir_ * std::cos(look.az) + side * std::sin(look.az);
    Vec3 at = craft - way * (std::cos(look.el) * look.dist) + up_ * (std::sin(look.el) * look.dist);
    const Vec3 on = craft + up_ * 2.5, world = verticalAt(at);
    const double high = heightOf(at);
    if (high < 2) at = at + world * (2 - high);   // never under the ground
    return camera(at, on - at, up_);
}
void buffet(double t, double k, double* across, double* up) {
    constexpr double SHAKES = 0.0075;   // rad at the most
    *across = *up = 0;
    if (!(k > 0.01)) return;
    *across = (std::sin(t * 71.3) * 0.6 + std::sin(t * 113.9 + 1.7) * 0.4) * 0.6 * k * SHAKES;
    *up = (std::sin(t * 83.7 + 0.6) * 0.55 + std::sin(t * 131.1 + 2.9) * 0.45) * k * SHAKES;
}

bool worthSeeing(View v, const Snapshot& s) {
    return v != View::FromRing || s.out[OC_RING_RANGE] < 2e5;
}

Camera fromField(const Moment& m, double centreE, double centreN, double line) {
    constexpr double ASIDE = 420, SHORT = 250, HEIGHT = 9;   // m
    const double h = line * RAD;
    const Vec3 along{std::sin(h), std::cos(h), 0}, aside{-std::cos(h), std::sin(h), 0};
    const Vec3 stand = Vec3{centreE, centreN, 0} + aside * ASIDE - along * SHORT, up = verticalAt(stand);
    const Vec3 eye = EARTH_CENTRE + up * (EARTH_M + HEIGHT);
    return camera(eye, m.craft + up - eye, up);
}
double lensFor(double distance) {
    constexpr double CRAFT_M = 34;
    return clamp(2 * std::atan(0.5 * CRAFT_M / 0.25 / std::fmax(1, distance)) / RAD, 3.2, 48);
}

Camera walker(const Moment& m, const Snapshot& now, const Look& look, double dt, Vec3* lean) {
    // the look turns about the walker's own up, which is the inward radius at their angle (in a car, its spoke's); the
    // angle is taken from the eye drawn, between steps, and so goes on evenly
    const bool car = whole(now.walk[OC_WALK_WHERE]) == OC_WALK_IN_LIFT;
    const double a = car ? now.walk[OC_WALK_UP_THETA] : std::atan2(m.eye.x, m.eye.z);
    const Vec3 up0 = -outAt(a), round = roundAt(a), axis{0, 1, 0};
    const Vec3 level = round * std::cos(look.heading) + axis * std::sin(look.heading);
    const Vec3 ahead = level * std::cos(look.pitch) + up0 * std::sin(look.pitch);
    const Vec3 up = up0 * std::cos(look.pitch) - level * std::sin(look.pitch);
    const Vec3 felt = -(round * now.walk[OC_WALK_FELT_S] + axis * now.walk[OC_WALK_FELT_C] + up0 * now.walk[OC_WALK_FELT_H]);
    const Vec3 feltUp = length(felt) > 1e-6 ? unit(felt) : up0;
    const Vec3 want = (feltUp - up0) * 0.25;   // the inner ear's share (chosen, as the page's)
    *lean = *lean + (want - *lean) * std::fmin(1.0, std::fmax(0.0, dt) * 4);
    return camera(m.ring.out(m.eye), m.ring.dirOut(ahead), m.ring.dirOut(up + *lean));
}

bool deckView(const Snapshot& s) {
    if (s.out[OC_CRASHED] > 0) return false;
    const int flier = whole(s.out[OC_AUTO]);
    const double within = std::hypot(OC_RING_FLOOR_M + 500, OC_RING_WIDTH_M / 2 + 1500);
    return (flier == OC_AUTO_DECK && whole(s.deck[OC_DECK_PHASE]) >= OC_DECK_PH_DEPART) || flier == OC_AUTO_TAKEOFF ||
           (flier == OC_AUTO_AUTOLAND && whole(s.autoland[OC_AL_PHASE]) >= OC_AL_PH_DEPART) || s.deck[OC_DECK_ON_DECK] > 0.5 ||
           (flier == OC_AUTO_OFF && whole(s.out[OC_SAS]) == OC_SAS_DECK && s.out[OC_RING_RANGE] < within);
}

Pose toWorld(const Camera& c, Vec3 zero) {
    const Vec3 x = dirToWorld(c.ahead), z = dirToWorld(c.up);
    return {toWorld(c.eye, zero), actorTurn(x, cross(z, x), z)};
}

}   // namespace rtr
