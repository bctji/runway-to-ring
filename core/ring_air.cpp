// ring_air.cpp — see orbit_ring_air.h. The open Ring's air: one function of the height over the floor, what it is at the
// craft and at its nozzle, what it does to the craft's jets near the floor, and where those strike it. Its push on the
// craft is the Earth's air's, with this air and the speed through it (orbit_core.cpp, airPush). handoff/RING_AIR_SPEC.md,
// sections 2 and 3, has the reasons and the numbers. MIT.

#include "internal.h"
#include "touchdown17.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

double out[OC_RA_COUNT];

const double R = OC_RING_FLOOR_M;
const double GAMMA = 1.4;
const double SOUND = std::sqrt(GAMMA * OC_AIR_GAS * OC_AIR_TEMP_K);    // m/s

// The density over the floor's, h m up, 0 <= h < OC_AIR_TOP_M: an exponential, as an atmosphere of one temperature has,
// but of 75 m and not of the 8,430 the spin's pull would hold; and brought to nothing at the top by a factor that is one
// to a part in a thousand up to 45 m, and meets nothing there with no step in the density nor in how fast it falls.
double sigmaOf(double h) {
    const double x = h / OC_AIR_TOP_M, left = 1 - x * x * x * x;
    return std::exp(-h / OC_AIR_SCALE_M) * left * left;
}

void airOf(double h, double y, double* a) {
    // written so that what is not a number falls outside, and is vacuum
    const bool in = h < OC_AIR_TOP_M && h >= OC_RING_FLOOR_M - OC_RING_HULL_M && std::fabs(y) <= OC_RING_WIDTH_M / 2;
    const double sigma = in ? sigmaOf(std::fmax(h, 0.0)) : 0;
    a[OC_AIR_RHO] = OC_AIR_FLOOR_RHO * sigma;
    a[OC_AIR_PRESSURE] = OC_AIR_FLOOR_PA * sigma;
    a[OC_AIR_TEMP] = OC_AIR_TEMP_K;
    a[OC_AIR_SOUND] = SOUND;
    a[OC_AIR_SIGMA] = sigma;
}

// where r (ECI) is in the Ring at time t: over the floor, and along the axis from its plane
struct Place { double h, y; V3 fromCentre; };
Place placeOf(double t, V3 r) {
    const V3 d = r - ringPos(t);
    const double y = dot(d, ring.axis);
    return {R - norm(d - ring.axis * y), y, d};
}

// The nozzle the plume leaves by, in the body: the drive's bells with the swivel aft, and, swivelled down, the
// opening in the belly under the centre of mass that the thrust passes through (chosen: 1 m under it, 2 m over the
// deck with the legs on it).
V3 nozzleAt(double swivel) { return {-17.8 * std::cos(swivel), 0, 1.0 * std::sin(swivel)}; }

// The jets' suck-down (RING_AIR_SPEC.md, 3.3; the numbers chosen): a jet blowing down at a floor in air sweeps out along
// it and drags the air under the craft along, and the pressure that leaves pulls the craft down; at half the height the
// air under the craft is drawn in twice as fast, so the pull goes as the height's inverse square (Kuhn and Eshleman, NASA
// TM-86825, 1985; the measured power, for a plate, is 2.3: Wyatt 1962, in NASA TM-102261. A plate of this craft's shape
// would lose twenty times what is chosen here, and more: INVARIANTS.md, G24). K of the thrust that goes down, times the density there over the floor's, times the
// square of the jet's effective diameter over the nozzle's height, less what that is at TOP, so that it begins there from
// nothing and not with a step; never over MOST of the thrust.
const double SUCK_K = 0.04, SUCK_JET = 2.0, SUCK_MOST = 0.05, SUCK_TOP = 30.0;

// ---- where the jet strikes the floor ------------------------------------------------------------------------------

// The jet as one of air with the drive's thrust and the suck-down's effective diameter. In air it is a free turbulent
// jet: its middle keeps its speed for CORE diameters (Hrycak and others, NASA TN D-5690, 1970: 6.0 to 6.7) and slows as
// one over the distance after, and since its momentum is kept its half-radius grows as fast: 0.095 m a metre. In vacuum
// nothing holds it in, and it fans out at FAN (chosen); between, by the share of the density there. Where it
// meets the floor it is turned aside, and presses it with its whole thrust: at its middle by its dynamic pressure, and
// from there out as it is spread. Then it sweeps out along the floor, slowing as WASH (D / r)^FALL of an air jet's speed
// at its nozzle (the same report's equation 15), counted from where that is its speed at the strike.
const double CORE = 6.2, FAN = 0.4, WASH = 1.4, FALL = 1.12, DUST = 10.0, STRIKE_FAR = 300.0;
const double HALF0 = std::sqrt(2 * std::log(2.0)) * SUCK_JET / 2;   // m: the half-radius of a jet whose middle has not slowed yet

struct Strike { double s, c, range, slant, radius, pressure, wash, dust; };

bool strikeOf(const State& s, double t, double thrust, Strike* k) {
    if (!(thrust > 0)) return false;
    const V3 x = ringRef(t), y = ring.axis, z = cross(x, y);
    const V3 d = s.r + rot(s.q, nozzleAt(s.nozzle)) - ringPos(t), j = rot(s.q, thrustAxis(s.nozzle)) * -1.0;
    const V3 p{dot(d, x), dot(d, y), dot(d, z)}, way{dot(j, x), dot(j, y), dot(j, z)};   // the Ring's frame
    const double a = way.x * way.x + way.z * way.z, b = p.x * way.x + p.z * way.z, rho2 = p.x * p.x + p.z * p.z;
    if (a < 1e-6 || rho2 >= R * R || std::fabs(p.y) >= OC_RING_WIDTH_M / 2) return false;
    auto reach = [&](double r) { return (-b + std::sqrt(b * b + a * (r * r - rho2))) / a; };   // from the nozzle to the cylinder r from the axis, round it
    k->range = reach(R);
    const V3 at = p + way * k->range;
    const double square = (way.x * at.x + way.z * at.z) / R;   // the cosine of the lean
    if (k->range > STRIKE_FAR || std::fabs(at.y) >= OC_RING_WIDTH_M / 2 || square < 0.17) return false;   // too far, past a wall, or all but along the floor
    k->s = R * wrap(std::atan2(at.x, at.z) - OC_DECK_ANGLE_DEG * D2R);
    k->c = at.y;
    k->slant = std::acos(clampd(square, -1, 1));
    // how wide it has grown: through the vacuum over the air, and through the air piece by piece
    const double close = HALF0 / (CORE * SUCK_JET), top = R - OC_AIR_TOP_M, from = rho2 < top * top ? reach(top) : 0;
    double wide = FAN * from;
    const int pieces = 32;
    for (int i = 0; i < pieces; ++i) {
        const double step = (k->range - from) / pieces;
        const V3 q = p + way * (from + (i + 0.5) * step);
        double air[OC_AIR_FIELDS];
        airOf(R - std::hypot(q.x, q.z), q.y, air);
        wide += (close + (FAN - close) * (1 - air[OC_AIR_SIGMA])) * step;
    }
    k->radius = std::fmax(HALF0, wide);
    const double fast = std::sqrt(4 * thrust / (PI * OC_AIR_FLOOR_RHO)) / SUCK_JET;   // m/s, the air jet's at its nozzle
    k->wash = fast * HALF0 / k->radius;
    k->pressure = 0.5 * OC_AIR_FLOOR_RHO * k->wash * k->wash * square * square;
    auto out = [&](double v) { return SUCK_JET * std::pow(WASH * fast / v, 1 / FALL); };   // m, where the sweep has slowed to v
    k->dust = k->wash > DUST ? out(DUST) - out(k->wash) : 0;
    return true;
}

}   // namespace

bool ringAirAt(const State& s, double t, V3 r, double* air, V3* vAir) {
    if (!ringOpen(s) || !ring.valid) {
        airOf(OC_AIR_TOP_M, 0, air);
        *vAir = {0, 0, 0};
        return false;
    }
    const Place p = placeOf(t, r);
    airOf(p.h, p.y, air);
    *vAir = ringVel(t) + cross(ring.axis * RING_SPIN, p.fromCentre);   // the air turns with the Ring
    if (s.ringAir.wind > 0) *vAir = *vAir + ringWind(s, t, r);         // and blows over its floor (ring_wind.cpp)
    return air[OC_AIR_SIGMA] > 0;
}

V3 ringWind(const State& s, double t, V3 r) {
    if (!ringOpen(s) || !ring.valid || !(s.ringAir.wind > 0)) return {0, 0, 0};
    const Place p = placeOf(t, r);
    if (!(p.h < OC_AIR_TOP_M)) return {0, 0, 0};
    const V3 x = ringRef(t), out = (p.fromCentre - ring.axis * p.y) * (1 / (R - p.h));
    const V3 w = ringWindAt(s.ringAir, std::atan2(dot(out, x), dot(out, cross(x, ring.axis))), p.y, p.h, t);
    return cross(ring.axis, out) * w.x + ring.axis * w.y - out * w.z;
}

// (the law's own, which the crew knows; as it is, in the force model and the readout, 1 + suckOff of it)
V3 ringSuck(const State& s, double t, V3 r, Q q, double thrust) {
    if (!ringOpen(s) || !ring.valid || !(thrust > 0)) return {0, 0, 0};
    const V3 nozzle = r + rot(q, nozzleAt(s.nozzle));
    double a[OC_AIR_FIELDS];
    V3 moves;
    if (!ringAirAt(s, t, nozzle, a, &moves)) return {0, 0, 0};
    const Place p = placeOf(t, nozzle);
    if (p.h > SUCK_TOP) return {0, 0, 0};
    const V3 up = unit(ring.axis * p.y - p.fromCentre);   // the way to the axis
    const double down = thrust * std::fmax(0.0, dot(rot(q, thrustAxis(s.nozzle)), up)), near = SUCK_JET / std::fmax(p.h, 0.1), first = SUCK_JET / SUCK_TOP;
    return up * (-down * std::fmin(SUCK_MOST, SUCK_K * a[OC_AIR_SIGMA] * (near * near - first * first)));
}

V3 ringPush(const State& s, double t, V3 r, V3 v, Q q, double thrust, V3 wind) {
    double a[OC_AIR_FIELDS];
    V3 moves, f{0, 0, 0}, m{0, 0, 0};
    const bool in = ringAirAt(s, t, r, a, &moves);
    if (s.ringAir.wind > 0) moves = moves - ringWind(s, t, r) + wind;   // the wind it is told, not the field's there and then
    if (in) airPush(irot(q, v - moves), Air{a[OC_AIR_RHO], a[OC_AIR_PRESSURE], a[OC_AIR_TEMP], a[OC_AIR_SOUND]}, V3{0, 0, 0}, 0, &f, &m);
    if(s.td17.enabled){
        if(!in)return {};
        const Air air{a[OC_AIR_RHO],a[OC_AIR_PRESSURE],a[OC_AIR_TEMP],a[OC_AIR_SOUND]};
        const auto e=td17::at(s,t,r,q,irot(q,v-moves),air,true,thrust,true);
        return rot(q,f+e.force)*(1./flightMass(s));
    }
    return (rot(q, f) + ringSuck(s, t, r, q, thrust)) * (1.0 / (flightMass(s)));
}

Local ringFloor(const State& s, Local L, V3* turn) {
    const Place p = placeOf(timeOf(s), s.r);
    const V3 lat = p.fromCentre - ring.axis * p.y;
    const double rho = norm(lat);
    const V3 up = lat * (-1 / rho), spin = cross(ring.axis, lat * (1 / rho));
    const V3 xb = rot(s.q, {1, 0, 0}), yb = rot(s.q, {0, 1, 0}), zb = rot(s.q, {0, 0, 1});
    L.pitch = std::asin(clampd(dot(xb, up), -1, 1));
    L.roll = std::atan2(-dot(yb, up), -dot(zb, up));
    // Round the axis among the stars at the Ring's spin and what the craft makes along the floor: that turns the level
    // under it, and holds it down.
    const double rate = dot(s.v - ringVel(timeOf(s)), spin) / rho;
    L.pull = rate * rate * rho;
    *turn = ring.axis * rate;
    return L;
}

void ringAirReset(State& s) { s.ringAir = RingAirState{s.ringAir.open, 0, 0, 0, OC_RING_NO_NONE}; }   // the world is kept (oc_reset), and nothing else

void ringAirWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    out[OC_RA_REFUSED] = s.ringAir.refused;
    if (!ring.valid) return;
    const double t = timeOf(s);
    out[OC_RA_HEIGHT] = placeOf(t, s.r).h;
    if (!ringOpen(s)) return;
    out[OC_RA_OPEN] = 1;
    double a[OC_AIR_FIELDS];
    V3 vAir;
    out[OC_RA_INSIDE] = ringAirAt(s, t, s.r, a, &vAir) ? 1 : 0;
    out[OC_RA_SIGMA] = a[OC_AIR_SIGMA];
    V3 turn;
    const Local floor = ringFloor(s, Local{}, &turn);
    out[OC_RA_PITCH_DEG] = floor.pitch * R2D;
    out[OC_RA_BANK_DEG] = floor.roll * R2D;
    out[OC_RA_PRESSURE] = a[OC_AIR_PRESSURE];
    out[OC_RA_AIRSPEED] = norm(s.v - vAir);
    out[OC_RA_WIND] = s.ringAir.wind;
    if (out[OC_RA_INSIDE] > 0 && s.ringAir.wind > 0) {
        const Place p = placeOf(t, s.r);
        const V3 x = ringRef(t), lat = p.fromCentre - ring.axis * p.y;
        const V3 w = ringWindAt(s.ringAir, std::atan2(dot(lat, x), dot(lat, cross(x, ring.axis))), p.y, p.h, t);
        out[OC_RA_WIND_ALONG] = w.x;
        out[OC_RA_WIND_ACROSS] = w.y;
        out[OC_RA_WIND_UP] = w.z;
    }
    out[OC_RA_QBAR] = 0.5 * a[OC_AIR_RHO] * out[OC_RA_AIRSPEED] * out[OC_RA_AIRSPEED];
    const V3 nozzle = s.r + rot(s.q, nozzleAt(s.nozzle));
    ringAirAt(s, t, nozzle, a, &vAir);
    out[OC_RA_NOZZLE_SIGMA] = a[OC_AIR_SIGMA];
    out[OC_RA_NOZZLE_PRESSURE] = a[OC_AIR_PRESSURE];
    out[OC_RA_NOZZLE_HEIGHT] = placeOf(t, nozzle).h;
    const double thrust = s.prop > 0 ? s.thr * T_MAX * driveAvailable(s) * (1 + s.deck.dThrust) : 0;
    out[OC_RA_SUCK] = s.td17.enabled ? (out[OC_RA_INSIDE]?td17::now(s,localOf(s),false).suction:0.)
        : norm(ringSuck(s, t, s.r, s.q, thrust)) * (1 + s.ringAir.suckOff);
    Strike k;
    if (!strikeOf(s, t, thrust, &k)) return;
    out[OC_RA_JET_ON] = 1;
    out[OC_RA_JET_S] = k.s;
    out[OC_RA_JET_C] = k.c;
    out[OC_RA_JET_RANGE] = k.range;
    out[OC_RA_JET_SLANT_DEG] = k.slant * R2D;
    out[OC_RA_JET_RADIUS] = k.radius;
    out[OC_RA_JET_PRESSURE] = k.pressure;
    out[OC_RA_JET_WASH] = k.wash;
    out[OC_RA_JET_DUST] = k.dust;
}

void ringAirHash(const State& s, unsigned& h) {
    if (!ringOpen(s)) return;
    const double v[] = {(double)s.ringAir.open, s.ringAir.suckOff, s.ringAir.wind, (double)s.ringAir.windSeed};
    hashDoubles(h, v, 4);
}

}   // namespace oc

using namespace oc;

extern "C" {

int oc_world(int world) {
    // The walls do not move under a craft: not docked, not on the deck, not near.
    const bool near = ring.valid && norm(g.r - ringPos(timeOf(g))) < OC_WORLD_CLEAR_M;
    g.ringAir.refused = world != OC_WORLD_ROOFED && world != OC_WORLD_OPEN ? OC_RING_NO_SUCH
                      : g.dock.held ? OC_RING_NO_DOCKED : g.deck.onDeck ? OC_RING_NO_ON_DECK : near ? OC_RING_NO_NEAR : OC_RING_NO_NONE;
    if (g.ringAir.refused == OC_RING_NO_NONE) g.ringAir.open = world;
    writeOut();
    return g.ringAir.open;
}

void oc_ring_air(double h, double y, double* a) { airOf(h, y, a); }

void oc_ring_air_disturb(double suck) {
    if (std::isfinite(suck) && suck >= -1) g.ringAir.suckOff = suck;
}

const double* oc_ring_air_out(void) { return oc::out; }
int oc_ring_air_out_len(void) { return OC_RA_COUNT; }

}   // extern "C"
