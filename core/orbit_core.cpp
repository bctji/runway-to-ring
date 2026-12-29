// orbit_core.cpp — see orbit_core.h. A sketch: every number marked as chosen is a design choice made to
// get a craft to orbit on a page, not a measurement of anything. docs/provenance.md, 1h, says where the
// rest come from. What the core's parts share is in internal.h; the flight home is return.cpp, docking
// dock.cpp, the flight deck deck.cpp, the walk walk.cpp, the open Ring's air ring_air.cpp, the autoland into it
// autoland.cpp, thrust vectoring tv.cpp, the sound barrier boom.cpp, the start points scene.cpp, the guard against flying
// into the ground guard.cpp.

#include "orbit_hover.h"
#include "internal.h"
#include "touchdown17.h"
#include "rig.h"
#include "shore.h"
#include "sea.h"
#include "skyline.h"
#include "tv_internal.h"   // tv::wingsGive

#include <cmath>
#include <cstdint>
#include <cstring>
#include "deck_internal.h"
inline double cityExp(double a){return std::exp(a);}
#include "city_steer.h"
#include "loop_assist.h"
#include "formation07.h"

namespace oc {

State g;
Site site;
Ring ring;
V3 sunEci;
Controls hands;
Aim aim;
Drift drift;

namespace {
double out[OC_COUNT];
// Independent instrumentation, deliberately outside State and all physics hashes.
// The public last-tick readout is captured only on an explicit live step.
double measured08[30] = {-1};
static inline double driveForce08(const State& s, double prop) {
    return prop > 0 ? s.thr * T_MAX * (1 + s.deck.dThrust) * driveAvailable(s) : 0;
}
}

// ---- vectors and quaternions ------------------------------------------------------------------

// The quaternion of the frame whose axes, in the world, are x, y, z (orthonormal, right-handed).
Q fromAxes(V3 x, V3 y, V3 z) {
    const double tr = x.x + y.y + z.z;
    Q q;
    if (tr > 0) {
        const double s = std::sqrt(tr + 1.0) * 2;
        q = {0.25 * s, (y.z - z.y) / s, (z.x - x.z) / s, (x.y - y.x) / s};
    } else if (x.x > y.y && x.x > z.z) {
        const double s = std::sqrt(1.0 + x.x - y.y - z.z) * 2;
        q = {(y.z - z.y) / s, 0.25 * s, (y.x + x.y) / s, (z.x + x.z) / s};
    } else if (y.y > z.z) {
        const double s = std::sqrt(1.0 + y.y - x.x - z.z) * 2;
        q = {(z.x - x.z) / s, (y.x + x.y) / s, 0.25 * s, (z.y + y.z) / s};
    } else {
        const double s = std::sqrt(1.0 + z.z - x.x - y.y) * 2;
        q = {(x.y - y.x) / s, (z.x + x.z) / s, (z.y + y.z) / s, 0.25 * s};
    }
    return qunit(q);
}

V3 rotateAbout(V3 v, V3 axis, double angle) {   // Rodrigues
    const double c = std::cos(angle), s = std::sin(angle);
    return v * c + cross(axis, v) * s + axis * (dot(axis, v) * (1 - c));
}

// ---- the 1976 standard atmosphere ---------------------------------------------------------------
// Seven layers to 84.852 km of geopotential height, as the standard prints them; above 86 km, three
// exponentials through the standard's densities at 86, 120, 200 and 500 km (an estimate).

Air atmosphere(double alt) {
    static const double hb[] = {0, 11000, 20000, 32000, 47000, 51000, 71000, 84852};
    static const double lapse[] = {-0.0065, 0, 0.001, 0.0028, 0, -0.0028, -0.002};
    const double R = 287.05287, gamma = 1.4, r0 = 6356766.0;
    if (alt < -500) alt = -500;
    if (alt <= 86000) {
        const double h = r0 * alt / (r0 + alt);
        double tb = 288.15, pb = 101325.0;
        for (int i = 0; i < 7; ++i) {
            const double top = hb[i + 1];
            const double dh = (h < top ? h : top) - hb[i];
            const double t = tb + lapse[i] * dh;
            const double p = lapse[i] == 0 ? pb * std::exp(-G0 * dh / (R * tb))
                                           : pb * std::pow(tb / t, G0 / (R * lapse[i]));
            if (h <= top || i == 6) return {p / (R * t), p, t, std::sqrt(gamma * R * t)};
            tb = t;
            pb = p;
        }
    }
    const double t = 186.87, a = std::sqrt(gamma * R * t);
    double rho;
    if (alt < 120000) rho = 6.958e-6 * std::exp(-(alt - 86000) / 5910.0);
    else if (alt < 200000) rho = 2.2e-8 * std::exp(-(alt - 120000) / 17870.0);
    else rho = 2.5e-10 * std::exp(-(alt - 200000) / 48300.0);
    return {rho, rho * R * t, t, a};
}

// ---- the craft ---------------------------------------------------------------------------------

double cd0(double mach) {
    static const double m[] = {0, 0.8, 1.05, 2, 5, 10}, c[] = {0.020, 0.020, 0.050, 0.035, 0.025, 0.020};
    if (mach >= 10) return c[5];
    for (int i = 0; i < 5; ++i)
        if (mach < m[i + 1]) return c[i] + (c[i + 1] - c[i]) * (mach - m[i]) / (m[i + 1] - m[i]);
    return c[5];
}

// ---- the wing, whole and burst ------------------------------------------------------------------

// Lift and drag coefficients of the whole wing: a slender delta's below Mach 1.5, Newtonian impact above Mach 5.
// Polhamus's normal force, KP sin a |cos a| + KV sin a |sin a|, pushes off the windward face at any angle, flying
// forward or backward; lift is its cos a part and the drag it brings its sin a part.
static void wholeWing(double alpha, double mach, double* cl, double* cd) {
    const double sa = std::sin(alpha), ca = std::cos(alpha);
    const double cls = KP_LIFT * sa * ca * std::fabs(ca) + KV_LIFT * std::fabs(sa) * sa * ca;
    const double cds = KP_LIFT * sa * sa * std::fabs(ca) + KV_LIFT * std::fabs(sa * sa * sa);
    const double cn = 2 * sa * std::fabs(sa);
    const double w = clampd((mach - 1.5) / 3.5, 0, 1);
    *cl = (1 - w) * cls + w * cn * ca;
    *cd = cd0(mach) + (1 - w) * cds + w * std::fabs(cn * sa);
}

// That lift past ten degrees or so is mostly the wing's vortices', and it ends where they burst. The burst comes up out
// of the wake, reaches the trailing edge at ALPHA_BURST and the apex at ALPHA_APEX, and behind it the wing is a stalled
// plate. The flow ahead of it is conical, its lift for each metre of chord growing with the distance from the apex, so a
// burst x of the way back leaves the wing x squared of the whole wing's push. Until the first burst nothing here is
// added to the old expressions, not even a nought: a flight that stays below ALPHA_BURST is what it was, to the bit.

static double eased(double x) { x = clampd(x, 0, 1); return x * x * (3 - 2 * x); }

// 1 where the burst counts in full, 0 from MACH_WHOLE up, where there is none, and a plate's push has its place (lostShare).
static double burstMach(double mach) { return 1 - clampd((mach - MACH_BURST) / (MACH_WHOLE - MACH_BURST), 0, 1); }

double burstShare(double alpha, double mach) {
    const double x = clampd((ALPHA_APEX - std::fabs(alpha)) / (ALPHA_APEX - ALPHA_BURST), 0, 1);   // where it stands: 1 the trailing edge, 0 the apex
    return (1 - x * x) * burstMach(mach);
}

// The share of it that no longer flies whole at this attack: the burst's, and past the speed of sound a plate's (internal.h).
static double lostShare(double alpha, double mach) {
    const double burst = burstShare(alpha, mach), slow = burstMach(mach);
    if (slow >= 1) return burst;
    const double from = ALPHA_BURST + (ALPHA_FAST - ALPHA_BURST) * clampd((mach - MACH_STEEP) / (MACH_ENTRY - MACH_STEEP), 0, 1);
    const double x = clampd((from + (ALPHA_APEX - ALPHA_BURST) - std::fabs(alpha)) / (ALPHA_APEX - ALPHA_BURST), 0, 1);
    return burst + (1 - slow) * (1 - x * x);
}

// The push square to a plate in a stream faster than sound, for the sine of the stream's angle to it: on its face the pressure where
// the stream is stopped behind its shock (Rayleigh's pitot formula: NACA Report 1135, equation 100) by the square of that sine, which
// is Newton's; at its back, what a vacuum would take off.
static double fastNormal(double sinI, double mach) {
    const double g = 1.4, m2 = std::fmax(1.0, mach * mach), q = g * m2 / 2;
    const double pitot = std::pow((g + 1) * (g + 1) * m2 / (4 * g * m2 - 2 * (g - 1)), g / (g - 1)) * (1 - g + 2 * g * m2) / (g + 1);
    sinI = clampd(std::fabs(sinI), 0, 1);
    return PLATE_FACE * (pitot - 1) / q * sinI * sinI + PLATE_BACK / q * sinI;
}

// The push on the wing with no vortices, for the sine of the flow's angle to it: attached at a small angle, with the
// slope it has flying forward (a wing turned about in the same stream keeps it: the reverse-flow theorem), and a
// stalled plate's from 40 degrees. The craft flying backward or sideways.
static double plainNormal(double sinI, double mach) {
    sinI = clampd(std::fabs(sinI), 0, 1);
    const double attached = KP_LIFT * sinI * std::sqrt(1 - sinI * sinI), slow = burstMach(mach);
    const double plate = slow >= 1 ? CN_PLATE : slow * CN_PLATE + (1 - slow) * fastNormal(sinI, mach);
    return attached + (plate - attached) * eased((std::asin(sinI) - 20 * D2R) / (20 * D2R));
}

// The push on it once the burst has passed: with the nose ahead, what is left of the swirl on a stalled plate.
static double stalledNormal(double alpha, double mach) {
    const double ca = std::cos(alpha), slow = burstMach(mach);
    if (ca < 0) return plainNormal(std::sin(alpha), mach);
    const double swirled = CN_PLATE * (1 + CN_SWIRL * ca);
    return slow >= 1 ? swirled : slow * swirled + (1 - slow) * fastNormal(std::sin(alpha), mach);
}

// The share of the wing that no longer flies whole, and the push on that share. Past 20 degrees of sideslip it begins
// to answer to the flow across it, not to alpha, and by 45 it has altogether: at any speed, for edge-on alpha means nothing.
// shade: the share of it that stands in broken air, where the surfaces are, which is a matter for slower than sound: slow, 1 there and
// 0 from MACH_WHOLE up.
struct Lost { double share, normal, shade, slow; };
static Lost lostAt(double alpha, double beta, double mach) {
    const double burst = lostShare(alpha, mach), slip = eased((std::fabs(beta) - 20 * D2R) / (25 * D2R));
    if (burst <= 0 && slip <= 0) return {0, 0, 0, 1};
    const double share = burst + slip - burst * slip, slow = burstMach(mach), broken = burstShare(alpha, mach);
    return {share, (burst * (1 - slip) * stalledNormal(alpha, mach) + slip * plainNormal(std::sin(alpha) * std::cos(beta), mach)) / share, slow >= 1 ? share : broken + slip * slow - broken * slip, slow};
}

void liftDrag(double alpha, double mach, double* cl, double* cd, double qbar) {
    wholeWing(alpha, mach, cl, cd);
    if (mach >= MACH_WHOLE && qbar < AIR_TRACE) return;
    const double burst = lostShare(alpha, mach);
    if (burst <= 0) return;
    const double sa = std::sin(alpha), ca = std::cos(alpha), n = stalledNormal(alpha, mach);
    *cl += burst * (n * (sa < 0 ? -ca : ca) - *cl);
    *cd += burst * (cd0(mach) + n * std::fabs(sa) + (ca < 0 ? CD_TAIL * ca * ca : 0) - *cd);
}

static V3 wholeForce(double alpha, double beta, double mach, V3 along) {
    double cl, cd;
    wholeWing(alpha, mach, &cl, &cd);
    const V3 lhat = unit(cross(V3{0, 1, 0}, along));   // lift: across the wind, in the plane of symmetry
    return along * (-cd) + lhat * cl + V3{0, CY_BETA * beta, 0};
}

V3 airForce(double alpha, double beta, double mach, V3 along) {
    const V3 whole = wholeForce(alpha, beta, mach, along);
    const Lost lost = lostAt(alpha, beta, mach);
    if (lost.share <= 0) return whole;
    // The rest pushes square to itself, whichever way the wind comes; along the wind there is only the skin's drag, and
    // the blunt tail's flying backward.
    const double tail = along.x < 0 ? CD_TAIL * along.x * along.x : 0;
    const V3 stalled = along * (-cd0(mach) - tail) + V3{0, CY_BETA * along.y, along.z > 0 ? -lost.normal : lost.normal};
    return whole + (stalled - whole) * lost.share;
}

V3 surfaceGrip(double alpha, double beta, double mach) {
    const double lost = lostAt(alpha, beta, mach).shade;
    if (lost <= 0) return {1, 1, 1};
    // Stalled, and standing in the wing's wake: a fifth of the roll control and a third of the pitch's; the rudders, in
    // the body's shadow too, a tenth, but more the nearer the nose is to the wind. Tail first they meet the air before
    // the rest of the craft does and have a little back.
    const double c = std::cos(alpha) * std::cos(beta), c2 = c * c, back = c < 0 ? c2 : 0;
    return {1 - lost * (0.80 - 0.15 * back), 1 - lost * (0.70 - 0.10 * back), 1 - lost * (c < 0 ? 0.90 - 0.25 * back : 0.90 * (1 - c2 * c2))};
}

// The air's moment on the craft, body axes: its static stability and its damping.
V3 airMoment(double qbar, double tas, double alpha, double beta, double mach, V3 w) {
    const double k = 1.0 / (2 * tas);
    const V3 whole{qbar * S_REF * SPAN * (CL_BETA * beta + CL_P * w.x * SPAN * k),
                   qbar * S_REF * CHORD * (CM_ALPHA * std::sin(alpha) + CM_Q * w.y * CHORD * k),
                   qbar * S_REF * SPAN * (CN_BETA * beta + CN_R * w.z * SPAN * k)};
    if (mach >= MACH_WHOLE && qbar < AIR_TRACE) return whole;
    const Lost lost = lostAt(alpha, beta, mach);
    if (lost.share <= 0) return whole;
    // The stalled push stands behind the centre of mass, further aft the more of the tail meets the air first, so the
    // nose is always turned toward the wind and no attack holds the craft by itself. The fins stand on the back, so a
    // flow from below reaches them the less the more of it is square to the wing. The roll damping, a plate's in the
    // end, all but goes while the burst crosses the wing.
    const double vx = std::cos(alpha) * std::cos(beta), vy = std::sin(beta), vz = std::sin(alpha) * std::cos(beta);
    const double arm = ARM_PLATE - ARM_WALK * vx, lit = vz > 0 ? 1 - vz * vz : 1, crossed = lost.slow > 0 ? lost.shade / lost.slow : 0;
    const V3 stalled{qbar * S_REF * SPAN * (CL_BETA_PLATE * vy * lit + (CL_P_PLATE + CL_P_BURST * 4 * crossed * (1 - crossed) * lost.slow) * w.x * SPAN * k),
                     qbar * S_REF * CHORD * ((vz > 0 ? -lost.normal : lost.normal) * arm + CM_Q_PLATE * w.y * CHORD * k),
                     qbar * S_REF * SPAN * (CN_BETA * vy * lit + CN_R * (0.2 + 0.8 * lit) * w.z * SPAN * k)};
    return whole + (stalled - whole) * lost.share;
}

void airPush(V3 vb, const Air& air, V3 w, double still, V3* force, V3* moment) {
    const double tas = norm(vb);
    if (!(tas > still)) return;
    const double qbar = 0.5 * air.rho * tas * tas;
    if (!(qbar > 1e-6)) return;
    const double alpha = std::atan2(vb.z, vb.x), beta = std::asin(clampd(vb.y / tas, -1, 1)), mach = tas / air.sound;
    const V3 along = vb * (1.0 / tas);
    *force = (mach >= MACH_WHOLE && qbar < AIR_TRACE ? wholeForce(alpha, beta, mach, along) : airForce(alpha, beta, mach, along)) * (qbar * S_REF);
    *moment = *moment + airMoment(qbar, tas, alpha, beta, mach, w);
}

// ---- air data and local angles ------------------------------------------------------------------

// The open Ring's air at r and t, if the craft moving at v is in it: the air, the craft's velocity through it, and the
// air's own turn, ECI. In it the Ring's air stands in place of the Earth's, whose last trace up there is 4 parts in
// 10^13 of it; the air of a Ring that is roofed touches no flight.
static bool inRingAir(const State& s, double t, V3 r, V3 v, Air* air, V3* vAir, V3* turn) {
    if (!ringOpen(s)) return false;
    double a[OC_AIR_FIELDS];
    V3 moves;
    if (!ringAirAt(s, t, r, a, &moves)) return false;
    *air = {a[OC_AIR_RHO], a[OC_AIR_PRESSURE], a[OC_AIR_TEMP], a[OC_AIR_SOUND]};
    *vAir = v - moves;
    *turn = ring.axis * RING_SPIN;
    return true;
}

Local localOf(const State& s) {
    Local L;
    const double rm = norm(s.r);
    L.up = s.r * (1.0 / rm);
    L.east = unit(cross(V3{0, 0, 1}, L.up));
    L.north = cross(L.up, L.east);
    L.alt = rm - RE;
    const V3 xb = rot(s.q, {1, 0, 0}), yb = rot(s.q, {0, 1, 0}), zb = rot(s.q, {0, 0, 1});
    L.heading = std::atan2(dot(xb, L.east), dot(xb, L.north));
    L.pitch = std::asin(clampd(dot(xb, L.up), -1, 1));
    L.roll = std::atan2(-dot(yb, L.up), -dot(zb, L.up));
    V3 vAir = s.v - cross(V3{0, 0, WE}, s.r);
    if (s.wind.strength > 0) vAir = vAir - windAt(s.wind, s.r, timeOf(s));   // the air's own motion (wind.cpp)
    Air there{};
    V3 turn{0, 0, 0};
    L.inRing = inRingAir(s, timeOf(s), s.r, s.v, &there, &vAir, &turn) ? 1 : 0;   // the open Ring's instead, in it (ring_air.cpp)
    L.airTurn = L.inRing ? irot(s.q, turn) : turn;
    L.pull = G0;
    L.wheels = L.inRing && s.deck.onDeck ? 1 : 0;
    L.vAirBody = irot(s.q, vAir);
    L.tas = norm(vAir);
    L.air = L.inRing ? there : atmosphere(L.alt);
    L.mach = L.tas / L.air.sound;
    L.qbar = 0.5 * L.air.rho * L.tas * L.tas;
    L.alpha = L.tas > 1 ? std::atan2(L.vAirBody.z, L.vAirBody.x) : 0;
    L.beta = L.tas > 1 ? std::asin(clampd(L.vAirBody.y / L.tas, -1, 1)) : 0;
    L.vs = dot(s.v, L.up);
    return L;
}

Orbit orbitOf(const State& s) {
    Orbit o;
    const double r = norm(s.r), v2 = dot(s.v, s.v);
    const double energy = v2 / 2 - MU / r;
    const V3 h = cross(s.r, s.v);
    const double h2 = dot(h, h);
    o.inc = std::acos(clampd(h.z / std::sqrt(h2 > 0 ? h2 : 1), -1, 1));
    if (energy >= 0) {   // no top: apo reads 1e12 m and tApo 0; the bottom is the hyperbola's (the parabola's at e = 1)
        o.a = 0;
        o.e = std::sqrt(1 + 2 * energy * h2 / (MU * MU));
        o.apo = 1e12;
        o.peri = h2 / (MU * (1 + o.e)) - RE;
        o.tApo = 0;
        return o;
    }
    o.a = -MU / (2 * energy);
    o.e = std::sqrt(std::fmax(0.0, 1 + 2 * energy * h2 / (MU * MU)));
    o.apo = o.a * (1 + o.e) - RE;
    o.peri = o.a * (1 - o.e) - RE;
    // time to the top, through the eccentric anomaly
    const double nMean = std::sqrt(MU / (o.a * o.a * o.a));
    if (o.e < 1e-6) { o.tApo = 0; return o; }
    const double cosE = clampd((1 - r / o.a) / o.e, -1, 1);
    double E = std::acos(cosE);
    if (dot(s.r, s.v) < 0) E = 2 * PI - E;
    const double M = E - o.e * std::sin(E);
    double dM = PI - M;
    if (dM < 0) dM += 2 * PI;
    o.tApo = dM / nMean;
    return o;
}

V3 ringPos(double t) { return rotateAbout(ring.e1, ring.normal, ring.rate * (t - ring.tArr)) * ring.radius; }
V3 ringVel(double t) {
    const V3 radial = rotateAbout(ring.e1, ring.normal, ring.rate * (t - ring.tArr));
    return cross(ring.normal, radial) * (ring.rate * ring.radius);
}

V3 ringRef(double t) { return rotateAbout(ring.ref0, ring.axis, RING_SPIN * t); }

V3 siteDir(V3 x, double t) {   // the Earth has turned WE t since the start
    const double th = WE * t, c = std::cos(th), sn = std::sin(th);
    const V3 ef{c * x.x + sn * x.y, -sn * x.x + c * x.y, x.z};
    return {dot(ef, site.e), dot(ef, site.n), dot(ef, site.u)};
}

V3 sitePos(V3 x, double t) {
    const double th = WE * t, c = std::cos(th), sn = std::sin(th);
    const V3 d = V3{c * x.x + sn * x.y, -sn * x.x + c * x.y, x.z} - site.p0;
    return {dot(d, site.e), dot(d, site.n), dot(d, site.u)};
}

// ---- forces -------------------------------------------------------------------------------------

struct Deriv { V3 rd, vd; Q qd; V3 wd; double propd; };

// The drive's thrust in the body: along the nose with the swivel aft, toward the craft's top (-z) with it
// down, and through the centre of mass at every angle between.
V3 thrustAxis(double nozzle) { return {std::cos(nozzle), 0, -std::sin(nozzle)}; }

// The ground under a place in the core's own axes at a time, m over the sphere: nought, and asked no further, but where it may be uneven.
double hillAt(V3 r, double t, bool wheels) {
    if (norm(r) > RE + 12000) return 0;
    const V3 place = earthFixed(r, t);
    if (!groundUneven(place, 100)) return 0;
    return wheels && groundWater(place, t) ? shoreHeight(place) : groundHeight(place, t);   // wheels stand on the sea's floor, if anywhere; or on the platform's deck
}

GearLoad gearLoad(const State& s, V3 r, V3 v, Q q, V3 w, double hill, td17::Stage* stage) {
    GearLoad out{{0, 0, 0}, {0, 0, 0}, 0};
    if (!hasLegs(s)) return out;
    const V3 xb = rot(q, {1, 0, 0});
    for (int i = 0; i < 3; ++i) {
        if(!legPresent(s,i))continue;
        const V3 pt=legPoint(s,i);
        const V3 arm = rot(q, pt);
        const V3 p = r + arm;
        const double pm = norm(p);
        const double depth = RE + hill - pm;
        if (depth <= 0) continue;
        // The ground is level where a plumb line says: square to gravity and the Earth's turn together,
        // as the real, oblate Earth's surface is. Square to the sphere instead, a parked craft would
        // slide toward the equator.
        const V3 spin = cross(V3{0, 0, WE}, p);
        const V3 up = unit(p * (MU / (pm * pm * pm)) + cross(V3{0, 0, WE}, spin));
        const V3 vp = v + rot(q, cross(w, pt)) - spin;   // against the ground
        const double sink = -dot(vp, up);
        double nrm = GEAR_K[i] * depth + GEAR_C[i] * sink;
        if (nrm <= 0) continue;
        out.normal[i]=nrm;
        if(!supports(s,i)|| (s.sys.enabled && nrm>ship12::contactLimit(s.sys.skin,i,bool(s.sys.priorLock&(1u<<i)))))continue;
        out.contact = 1;
        V3 fwd = unit(xb - up * dot(xb, up));
        if (i == 0) fwd = rotateAbout(fwd, up, -s.steer);   // the nose wheel turns with the pedals
        const V3 left = cross(up, fwd);
        const double vf = dot(vp, fwd), vl = dot(vp, left);
        double roll = (0.02 + 0.5 * s.brake * (i == 0 ? 0 : 1)) * nrm * std::tanh(vf / 0.5);
        double side = clampd(4.0e5 * vl, -0.8 * nrm, 0.8 * nrm);
        if(s.td17.enabled){
            double reaction;
            roll=td17::tyre(s,stage,i,nrm,vf,vl,side,reaction);
            out.moment=out.moment-irot(q,left)*reaction;
        }
        const V3 f = up * nrm - fwd * roll - left * side;
        out.force = out.force + f;
        out.moment = out.moment + cross(pt, irot(q, f));
    }
    return out;
}

// t: the time of the stage, for what moves with the ring (the deck).
Deriv deriv(const State& s, double t, V3 r, V3 v, Q q, V3 w, double prop, bool endBurn=false, td17::Stage* stage=nullptr) {
    Deriv d;
    const double rm = norm(r), mass = M_DRY + prop - (s.sys.enabled?s.sys.loads.lostKg:0.) - cellMass13(s);
    V3 acc = r * (-MU / (rm * rm * rm));
    V3 mom = s.torque;

    // the air
    V3 vAir = v - cross(V3{0, 0, WE}, r);
    if (s.wind.strength > 0) vAir = vAir - windAt(s.wind, r, t);   // the air's own motion at the stage (wind.cpp)
    Air there{};
    V3 turn{0, 0, 0};
    const bool inRing = inRingAir(s, t, r, v, &there, &vAir, &turn);   // the open Ring's instead, in it (ring_air.cpp)
    V3 fBody{0, 0, 0};
    const auto air=inRing ? there : atmosphere(rm - RE);
    const auto through=irot(q,vAir);
    airPush(through, air, inRing ? w - irot(q, turn) : w, inRing ? 0 : STILL, &fBody, &mom);
    const double thrust = endBurn ? s.thr*T_MAX*(1+s.deck.dThrust)*driveAvailable(s) : driveForce08(s, prop);
    if(s.td17.enabled && (inRing || rm<=RE+12000.)){
        const auto effect=td17::at(s,t,r,q,through,air,inRing,thrust);
        fBody=fBody+effect.force;
        mom=mom+effect.moment;
        if(stage)stage->washN=effect.normal;
    }
    // Split the actual forces at the first live RK4 sample. These are inertial
    // projections on local up, without fictitious rotating-frame acceleration.
    const bool log08 = &s==&g && measured08[0]==s.n+1 && t==timeOf(s);
    V3 up08{}, aero08{}, main08{};
    if(log08){
        up08 = r*(1./rm);
        if(inRing){
            const auto frame=deck::frameAt(t);
            const auto over=deck::overOf(r,v,frame);
            up08=deck::fromRing(frame,over.out)*-1.;
        }
        aero08=fBody;
        measured08[17]=inRing?1.:0.;
        measured08[18]=dot(acc,up08);
        measured08[19]=dot(rot(q,aero08),up08)/mass;
        measured08[20]=dot(rot(q,s.rcs),up08);
    }
    // the drive and the small thrusters
    if (s.tv.flying) {   // thrust vectoring: the drive pushes where its bells point, on their arm (tv.cpp)
        V3 push, twist;
        tvDrive(s, thrust, &push, &twist);
        if(log08){
            main08=push;
            measured08[7]+=twist.x;measured08[8]+=twist.y;measured08[9]+=twist.z;
        }
        fBody = fBody + push + s.rcs * mass;
        mom = mom + twist;
    } else {
        const V3 push=s.nozzle != 0 ? thrustAxis(s.nozzle)*thrust : V3{thrust,0,0};
        if(log08)main08=push;
        fBody = fBody + push + s.rcs * mass;
    }
    if(s.sys.enabled){
        const auto& load=s.sys.loads;
        fBody=fBody+V3{load.force.x,load.force.y,load.force.z};
        mom=mom+V3{load.moment.x,load.moment.y,load.moment.z};
        if(!s.tv.flying && s.sys.bias!=0) {
            const V3 differential={thrust*std::cos(s.nozzle),0,-thrust*tv::BELL_DOWN*std::sin(s.nozzle)};
            mom=mom+cross({0,s.sys.bias*tv::BELL_OUT,0}, differential);
        }
    }
    acc = acc + rot(q, fBody) * (1.0 / mass);
    if (!s.td17.enabled && ringOpen(s)) acc = acc + ringSuck(s, t, r, q, thrust) * ((1 + s.ringAir.suckOff) / mass);   // legacy single nozzle

    const GearLoad gl = gearLoad(s, r, v, q, w, hillAt(r, t, true),stage);
    acc = acc + gl.force * (1.0 / mass);
    mom = mom + gl.moment;
    const GearLoad dl = deckGearLoad(s, t, r, v, q, w,stage);   // the gear on the ring's deck (deck.cpp)
    acc = acc + dl.force * (1.0 / mass);
    mom = mom + dl.moment;

    if(log08){
        measured08[21]=dot(rot(q,main08),up08)/mass;
        measured08[22]=dot(gl.force+dl.force,up08)/mass;
        measured08[23]=dot(acc,up08);
    }
    d.rd = v;
    d.vd = acc;
    d.qd = qmul(q, Q{0, w.x * 0.5, w.y * 0.5, w.z * 0.5});
    d.wd = {(mom.x - (IZZ - IYY) * w.y * w.z) / IXX, (mom.y - (IXX - IZZ) * w.z * w.x) / IYY,
            (mom.z - (IYY - IXX) * w.x * w.y) / IZZ};
    if(s.sys.enabled && s.sys.loads.lostKg>0){
        // Re-reference the net applied wrench about the remaining body COM.
        const auto& l=s.sys.loads;
        const V3 centre=V3{l.lostFirst.x,l.lostFirst.y,l.lostFirst.z}*(-1./mass);
        mom=mom-cross(centre,fBody+irot(q,gl.force+dl.force));
        const double x=IXX-l.lostInertia.x-mass*(centre.y*centre.y+centre.z*centre.z);
        const double y=IYY-l.lostInertia.y-mass*(centre.x*centre.x+centre.z*centre.z);
        const double z=IZZ-l.lostInertia.z-mass*(centre.x*centre.x+centre.y*centre.y);
        d.wd={(mom.x-(z-y)*w.y*w.z)/x,(mom.y-(x-z)*w.z*w.x)/y,(mom.z-(y-x)*w.x*w.y)/z};
    }
    d.propd = -thrust / (ISP * G0);
    return d;
}

// Final applied limit after command selection. A lost feed or an exhausted
// drive removes its gimbal and bleed authority immediately. RCS remains on
// its own electrical path. In vector mode bell moments are applied in tvDrive.
static void deliveredLimits12(State& s){
    const auto L=localOf(s);
    const double a=s.thr*s.sys.authority, roll=a*std::sin(s.nozzle);
    const double gas=s.tv.flying||!s.onGround?1.:0.,gimbal=s.tv.flying?0.:TVC_ANG*a;
    const V3 f=surfaceGrip(L.alpha,L.beta,L.mach);
    const double q=L.qbar*S_REF;
    const auto& b=s.sys;
    const double available=b.control*std::fmin(b.skin.authority[0],b.skin.authority[1]);
    const V3 lim=V3{q*SPAN*CL_CTRL*f.x+IXX*gas*(RCS_ANG[0]+ROLL_POST_ANG*roll),
        q*CHORD*CM_CTRL*f.y+IYY*gas*(RCS_ANG[1]+gimbal+LIFT_JET_ANG*roll),
        q*SPAN*CN_CTRL*f.z+IZZ*gas*(RCS_ANG[2]+gimbal)}*available;
    s.torque={clampd(s.torque.x,-lim.x,lim.x),clampd(s.torque.y,-lim.y,lim.y),clampd(s.torque.z,-lim.z,lim.z)};
    if(!s.tv.flying)s.torqueLimit08=lim;
    else if(a==0)s.torqueLimit08=lim;
}

// One RK4 step of h from time t.
static void rk4(State& s, double h, double t, bool endBurn=false) {
    auto qadd = [](Q a, Q b, double k) { return Q{a.w + b.w * k, a.x + b.x * k, a.y + b.y * k, a.z + b.z * k}; };
    td17::Stage stages[4];
    const auto stage=[&](int i)->td17::Stage*{
        if(!s.td17.enabled)return nullptr;
        td17::sample(s,stages[i],i?&stages[i-1]:nullptr,i==3?h:h/2.);
        return &stages[i];
    };
    const Deriv k1 = deriv(s, t, s.r, s.v, s.q, s.w, s.prop,false,stage(0));
    const Deriv k2 = deriv(s, t + h / 2, s.r + k1.rd * (h / 2), s.v + k1.vd * (h / 2), qadd(s.q, k1.qd, h / 2), s.w + k1.wd * (h / 2), s.prop + k1.propd * h / 2,false,stage(1));
    const Deriv k3 = deriv(s, t + h / 2, s.r + k2.rd * (h / 2), s.v + k2.vd * (h / 2), qadd(s.q, k2.qd, h / 2), s.w + k2.wd * (h / 2), s.prop + k2.propd * h / 2,false,stage(2));
    const Deriv k4 = deriv(s, t + h, s.r + k3.rd * h, s.v + k3.vd * h, qadd(s.q, k3.qd, h), s.w + k3.wd * h, endBurn ? 0 : s.prop + k3.propd * h, endBurn,stage(3));
    if(s.td17.enabled)td17::accept(s,stages,h);
    const double c = h / 6;
    s.r = s.r + (k1.rd + k2.rd * 2 + k3.rd * 2 + k4.rd) * c;
    s.v = s.v + (k1.vd + k2.vd * 2 + k3.vd * 2 + k4.vd) * c;
    s.q = qunit(Q{s.q.w + (k1.qd.w + 2 * k2.qd.w + 2 * k3.qd.w + k4.qd.w) * c, s.q.x + (k1.qd.x + 2 * k2.qd.x + 2 * k3.qd.x + k4.qd.x) * c,
                  s.q.y + (k1.qd.y + 2 * k2.qd.y + 2 * k3.qd.y + k4.qd.y) * c, s.q.z + (k1.qd.z + 2 * k2.qd.z + 2 * k3.qd.z + k4.qd.z) * c});
    s.w = s.w + (k1.wd + k2.wd * 2 + k3.wd * 2 + k4.wd) * c;
    s.prop = std::fmax(0.0, s.prop + (k1.propd + 2 * k2.propd + 2 * k3.propd + k4.propd) * c);
}

// The step, OC_DT, in one RK4 step; where the gear can reach the Ring's deck, in ten. There the legs and the tyres
// stuck to their spots damp the craft at about 26/s, and RK4 over a whole step (lambda h = 0.5) leaves a false
// velocity of 2e-4 m/s in a craft parked at rest; in tenths, lambda h is 0.05 and it goes. The step itself stays
// the step: the controls and the commands are held across it, and the deck's spots are fixed through it.
// (Found by the audit of 599e051. The owner's booster lander sub-steps its contact the same way.)
void integrate(State& s) {
    // Guard, manual and rescue forecasts can call integrate directly.
    if(s.td17.enabled)td17::beginTick(s);
    const int pieces = hasLegs(s) && (s.deck.near || ((s.sys.enabled || s.td17.enabled) && norm(s.r)<RE+100+hillAt(s.r,timeOf(s),true))) ? 10 : 1;
    const double t = timeOf(s);
    for (int i = 0; i < pieces; ++i) {
        const double h=OC_DT/pieces, start=t+i*h;
        const double flow=s.sys.enabled || s.td17.enabled ? driveForce08(s,s.prop)/(ISP*G0):0;
        if(flow>0 && s.prop<=h*flow){
            // The accepted part of the stage ends exactly at depletion. RK4's
            // fourth sample on the powered side uses the left-hand limit.
            const double burn=s.prop/flow;
            rk4(s,burn,start,true);
            s.prop=0;
            s.thr=0;
            if(s.sys.enabled)deliveredLimits12(s);
            if(h>burn)rk4(s,h-burn,start+burn);
        } else rk4(s,h,start);
        if(s.sys.enabled && pieces>1){
            const GearLoad load=s.deck.near?deckGearLoad(s,start+h,s.r,s.v,s.q,s.w):
                gearLoad(s,s.r,s.v,s.q,s.w,hillAt(s.r,start+h,true));
            for(int k=0;k<3;++k)systemsContact(s,bool(s.deck.near),k,load.normal[k]);
        }
    }
}

// ---- the stability plane: rates in, torque out --------------------------------------------------

// The attitude whose nose points along dir and whose belly faces the Earth, rolled by roll.
Q attitudeToward(V3 dir, V3 up, double roll, Q fallback) {
    const V3 x = unit(dir);
    V3 y = cross(up * -1.0, x);
    if (norm(y) < 0.05) y = rot(fallback, {0, 1, 0}) - x * dot(rot(fallback, {0, 1, 0}), x);
    y = unit(y);
    V3 z = cross(x, y);
    y = rotateAbout(y, x, roll);
    z = rotateAbout(z, x, roll);
    return fromAxes(x, y, z);
}

// The body rates that turn the craft toward a target attitude. The target is what the flight director reads
// as the law's aim (internal.h, Aim).
V3 ratesToward(const State& s, Q target, double gain, double limit) {
    aim = {1, 0, target, 0, 0};
    Q e = qmul(qconj(s.q), target);
    if (e.w < 0) e = {-e.w, -e.x, -e.y, -e.z};
    V3 w = V3{e.x, e.y, e.z} * (2 * gain);
    const double m = norm(w);
    return m > limit ? w * (limit / m) : w;
}

// The torque that chases a rate command, inside what the surfaces, thrusters and gimbal can give.
void rateLoop(State& s, const Local& L, V3 wc) {
    const double kq = L.qbar * S_REF;
    const double giving = s.thr*forecastDrive(s);
    const double tvc = s.onGround ? 0 : TVC_ANG * giving;
    const double rcsOn = s.onGround ? 0 : 1;
    const double jet = s.onGround ? 0 : giving * std::sin(s.nozzle);   // jet-borne: the roll posts and the lift jet
    const V3 grip = surfaceGrip(L.alpha, L.beta, L.mach);   // all of it, below the burst
    const double lim[3] = {kq * SPAN * CL_CTRL * grip.x + IXX * (RCS_ANG[0] * rcsOn + ROLL_POST_ANG * jet),
                           kq * CHORD * CM_CTRL * grip.y + IYY * (RCS_ANG[1] * rcsOn + tvc + LIFT_JET_ANG * jet),
                           kq * SPAN * CN_CTRL * grip.z + IZZ * (RCS_ANG[2] * rcsOn + tvc)};
    // Dynamic inversion: the torque that gives the wanted angular acceleration, less what the air and
    // the spin already give. The law knows the craft exactly; a real one would not.
    const double gain = 4.0;
    V3 air = L.tas > 0.5 && L.qbar > 1e-6 ? airMoment(L.qbar, L.tas, L.alpha, L.beta, L.mach, s.w - L.airTurn) : V3{0, 0, 0};
    if(s.td17.enabled && (L.inRing || L.alt<12000.))air=air+td17::now(s,L).moment;
    const V3 gyro = cross(s.w, V3{IXX * s.w.x, IYY * s.w.y, IZZ * s.w.z});
    const V3 need = V3{IXX * gain * (wc.x - s.w.x), IYY * gain * (wc.y - s.w.y), IZZ * gain * (wc.z - s.w.z)} + gyro - air;
    s.torqueRequest08=need;
    s.torqueLimit08={lim[0],lim[1],lim[2]};
    s.torque = {clampd(need.x, -lim[0], lim[0]), clampd(need.y, -lim[1], lim[1]), clampd(need.z, -lim[2], lim[2])};
}

// The law in the air: hold a pitch and a bank, and turn in balance.
V3 airLaw(State& s, const Local& L, double yawRate) {
    aim = {1, 1, s.q, s.thetaT, s.phiT};
    const double thetaDot = 1.5 * (s.thetaT - L.pitch), phiDot = 2.0 * wrap(s.phiT - L.roll);
    const double vh = std::fmax(40.0, L.tas * std::cos(L.pitch));
    const bool wheels = s.onGround || L.wheels;
    double psiDot = wheels ? 0 : clampd(L.pull * std::tan(clampd(L.roll, -1.2, 1.2)) / vh, -0.3, 0.3);
    psiDot += yawRate;
    const double sp = std::sin(L.roll), cp = std::cos(L.roll), st = std::sin(L.pitch), ct = std::cos(L.pitch);
    return {phiDot - psiDot * st, thetaDot * cp + psiDot * ct * sp, -thetaDot * sp + psiDot * ct * cp + (wheels ? 0 : 1.0 * L.beta)};
}

// ---- the scripted crew --------------------------------------------------------------------------

double pitchSchedule(double alt) {   // degrees of nose above the horizon, by height (chosen)
    static const double h[] = {2000, 5000, 10000, 20000, 30000, 40000};
    static const double p[] = {28, 45, 58, 60, 55, 48};
    const int n = sizeof h / sizeof h[0];
    if (alt <= h[0]) return p[0];
    for (int i = 0; i < n - 1; ++i)
        if (alt < h[i + 1]) return p[i] + (p[i + 1] - p[i]) * (alt - h[i]) / (h[i + 1] - h[i]);
    return p[n - 1];
}

// Along the track: the horizontal unit vector of the inertial velocity, the plane the craft is in.
V3 alongTrack(const State& s, const Local& L) { return unit(s.v - L.up * L.vs); }

// Point the nose, belly to the Earth.
V3 point(const State& s, const Local& L, V3 dir, double gain, double limit) {
    return ratesToward(s, attitudeToward(dir, L.up, 0, s.q), gain, limit);
}

// The horizontal speed still to gain: the angular momentum of a round orbit at the ring's height, less
// the craft's, over the mean radius between.
double horizontalToGo(const State& s, const Local& L) {
    const double rT = RE + H_TARGET, rm = norm(s.r);
    const double vh = dot(s.v, alongTrack(s, L));
    return (rT * std::sqrt(MU / rT) - rm * vh) / (0.5 * (rm + rT));
}

// Powered explicit guidance, cut down (after the Shuttle's PEG): over the rest of the burn the sine of
// the thrust's elevation is linear in time, f = f0 + f1 t, chosen so that the climb to the ring's height
// is done and the climb rate gone when the horizontal speed is a round orbit's. Thrust and mass follow
// the rocket equation; the pull of gravity, less what the speed already holds up, falls linearly to
// nothing at the end. The burn's length is iterated until the horizontal speed it gives is the speed
// still to gain.
void pegSolve(State& s, const Local& L) {
    const double rT = RE + H_TARGET, rm = norm(s.r);
    const double vh = dot(s.v, alongTrack(s, L)), vs = L.vs;
    const double ve = ISP * G0, mdot = T_MAX / ve, tau = (M_DRY + s.prop) / mdot;
    const double g0 = MU / (rm * rm) - vh * vh / rm;
    const double need = horizontalToGo(s, L);
    const double tMax = 0.999 * s.prop / mdot;
    double T = std::fmin(tMax, tau * (1 - std::exp(-need / ve)));
    double f0 = 0, f1 = 0, Ts = T;   // Ts: the burn time f0 and f1 were solved for
    for (int k = 0; k < 6 && T > 1; ++k) {
        Ts = T;
        const double L0 = ve * std::log(tau / (tau - T)), L1 = tau * L0 - ve * T;
        const double S0 = T * L0 - L1, J = tau * L1 - ve * T * T / 2, S1 = T * L1 - J;
        const double B1 = g0 * T / 2 - vs, B2 = rT - rm - vs * T + g0 * T * T / 3;
        const double det = L0 * S1 - L1 * S0;
        if (std::fabs(det) < 1e-9) break;
        f0 = (B1 * S1 - L1 * B2) / det;
        f1 = (L0 * B2 - S0 * B1) / det;
        double dvh = 0;   // the horizontal speed this steering gives, by Simpson's rule
        const int n = 8;
        for (int i = 0; i <= n; ++i) {
            const double t = T * i / n, f = clampd(f0 + f1 * t, -0.9, 0.9);
            dvh += (i == 0 || i == n ? 1 : (i % 2 ? 4 : 2)) * ve / (tau - t) * std::sqrt(1 - f * f);
        }
        dvh *= T / (3 * n);
        const double fEnd = clampd(f0 + f1 * T, -0.9, 0.9);
        T = std::fmin(tMax, std::fmax(1.0, T + (need - dvh) / (ve / (tau - T) * std::sqrt(1 - fEnd * fEnd))));
    }
    s.pegF0 = f0;
    s.pegF1 = f1;
    s.pegT = Ts;   // the steering's own burn time; the update after its solve would belong to the next
    s.pegAt = timeOf(s);
    s.pegValid = 1;
}

// The phase the crew picks up from, taking the craft where it is (oc_auto; and the flight director, fd.cpp).
int crewPhaseFor(const State& s, const Local& L) {
    if (orbitOf(s).peri > 150000) return OC_PH_ORBIT;
    if (s.onGround) {
        // The brakes held to T_GO for a craft at rest only, judged over the ground (a wind gives a craft at rest an
        // airspeed): one a pilot has already set rolling is taken up rolling, not stopped to wait. (Found playing the
        // page: the flight director's shadow cued HOLD, the thrust at nought, at 96 m/s.)
        const double ground = norm(s.v - cross(V3{0, 0, WE}, s.r));
        return L.tas >= 95 ? OC_PH_ROTATE : timeOf(s) < T_GO && ground < 1 ? OC_PH_HOLD : OC_PH_ROLL;
    }
    if (L.alt < 2000) return OC_PH_CLIMB;
    if (L.alt < 30000 || L.qbar > 1000) return OC_PH_ASCENT;
    return OC_PH_INSERT;
}

// The crew picks up where the craft is, not where it last left off.
void crewTakesUp(State& s, const Local& L) {
    s.phase = crewPhaseFor(s, L);
    if (!s.onGround && L.alt > 40) s.gear = 0;
    s.thetaT = L.pitch;
    s.phiT = L.roll;
    s.pegValid = 0;
}

void crew(State& s, const Local& L, double* throttle) {
    const double t = timeOf(s);
    s.brake = 0;
    s.steer = 0;
    V3 wc{0, 0, 0};
    switch (s.phase) {
    case OC_PH_HOLD:
        *throttle = 0;
        s.brake = 1;
        s.thetaT = L.pitch;
        s.phiT = 0;
        // the window, or a craft already rolling: the brakes keep the crew's own at rest, so only another's hands
        // (the flight director's shadow of a pilot who let them go) can have it moving, and then it is the roll
        if (t >= T_GO || norm(s.v - cross(V3{0, 0, WE}, s.r)) > 1) s.phase = OC_PH_ROLL;
        wc = airLaw(s, L, 0);
        break;
    case OC_PH_ROLL: {
        *throttle = 0.6;
        const double err = wrap(site.hdg - L.heading);
        s.steer = clampd(2.0 * err - 0.5 * s.w.z, -0.3, 0.3);
        s.thetaT = L.pitch;
        s.phiT = 0;
        wc = airLaw(s, L, clampd(1.0 * err, -0.1, 0.1));
        if (L.tas >= 95) s.phase = OC_PH_ROTATE;
        break;
    }
    case OC_PH_ROTATE:
        *throttle = 0.7;
        s.thetaT = std::fmin(s.thetaT + 3 * D2R * OC_DT, 13 * D2R);
        s.phiT = 0;
        wc = airLaw(s, L, 0);
        if (!s.onGround && L.alt > 40) { s.gear = 0; s.phase = OC_PH_CLIMB; }
        break;
    case OC_PH_CLIMB: {   // an aeroplane's climb; the turn to the launch azimuth starts at 300 m
        *throttle = 0.9;
        s.thetaT += clampd(28 * D2R - s.thetaT, -2 * D2R * OC_DT, 2 * D2R * OC_DT);
        s.phiT = L.alt > 300 ? clampd(1.2 * wrap(AZIMUTH - L.heading), -30 * D2R, 30 * D2R) : 0;
        wc = airLaw(s, L, 0);
        if (L.alt > 2000) s.phase = OC_PH_ASCENT;
        break;
    }
    case OC_PH_ASCENT: {   // full power on a pitch schedule through the air, eased through the highest pressure
        *throttle = clampd(1 - (L.qbar - 30000) / 20000, 0.7, 1.0);
        const double want = pitchSchedule(L.alt) * D2R;
        s.thetaT += clampd(want - s.thetaT, -1.5 * D2R * OC_DT, 1.5 * D2R * OC_DT);
        s.phiT = clampd(1.2 * wrap(AZIMUTH - L.heading), -25 * D2R, 25 * D2R);
        wc = airLaw(s, L, 0);
        if (L.alt > 30000 && L.qbar < 1000) { s.phase = OC_PH_INSERT; s.pegValid = 0; }
        break;
    }
    case OC_PH_INSERT: {   // above the air: guided to a round orbit at the ring's height
        const double need = horizontalToGo(s, L);
        if (need <= 0 || s.prop <= 0) { *throttle = 0; s.phase = OC_PH_ORBIT; s.holdValid = 0; break; }
        if (!s.pegValid || s.pegT - (t - s.pegAt) > 8) pegSolve(s, L);   // the last seconds fly the last solution
        const double f = clampd(s.pegF0 + s.pegF1 * (t - s.pegAt), -0.9, 0.9);
        const double aMax = T_MAX / (M_DRY + s.prop);
        *throttle = clampd(need / (2.0 * aMax), 0.05, 1.0);   // the last metres a second gently
        wc = point(s, L, alongTrack(s, L) * std::sqrt(1 - f * f) + L.up * f, 1.5, 0.3);
        break;
    }
    default: {   // in orbit: face the ring and wait for the pilot
        *throttle = 0;
        const V3 dir = ring.valid ? unit(ringPos(t) - s.r) : unit(s.v);
        wc = point(s, L, dir, 1.0, 0.15);
        break;
    }
    }
    rateLoop(s, L, wc);
}

// ---- the crew's approach ------------------------------------------------------------------------
// The small thrusters only, the nose on the ring: close on the hold point at a speed that the thrusters
// can still take off before it, then hold there. Hill's equations are left to the feedback: the pull
// that differs between the craft and the ring is a few hundredths of a metre a second squared at
// these ranges, and the thrusters give fifty.

V3 holdPoint(double t) { return ringPos(t) - ring.axis * (OC_HUB_PORT_M + OC_STANDOFF_M); }

void approach(State& s, const Local& L, double* throttle) {
    const double t = timeOf(s);
    *throttle = 0;
    s.brake = 0;
    s.steer = 0;
    const V3 dr = s.r - dockSafeAim(s, holdPoint(t)), dv = s.v - ringVel(t);   // round the ring, not through it (dock.cpp)
    const double d = norm(dr);
    const double speed = std::fmin(40.0, std::fmin(std::sqrt(2 * 0.25 * d), 0.1 * d));
    const V3 want = d > 1e-3 ? dr * (-speed / d) : V3{0, 0, 0};
    const V3 acc = (want - dv) * 0.5;
    drift = {1, want, dv, holdPoint(t)};   // for the flight director (fd.cpp)
    const V3 body = irot(s.q, acc);
    s.rcs = {clampd(body.x, -RCS_ACC, RCS_ACC), clampd(body.y, -RCS_ACC, RCS_ACC), clampd(body.z, -RCS_ACC, RCS_ACC)};
    rateLoop(s, L, point(s, L, ringPos(t) - s.r, 1.0, 0.15));
}

void approachCrew(State& s, const Local& L, double* throttle) { approach(s, L, throttle); }   // by a name of its own: the flight home has an approach too

// ---- the pilot ----------------------------------------------------------------------------------

V3 holdRates(State& s, const Local& L, Q hold, double gain, double limit) {
    Q target = hold;
    const double t = timeOf(s);
    V3 way;
    if (stonesAim(s, &way)) target = attitudeToward(way, L.up, 0, s.q);   // among stones it is the next of them that one goes by (stones.cpp)
    else if (s.sas == OC_SAS_PROGRADE) target = attitudeToward(s.v, L.up, 0, s.q);
    else if (s.sas == OC_SAS_RETROGRADE) target = attitudeToward(s.v * -1.0, L.up, 0, s.q);
    else if (s.sas == OC_SAS_TARGET && ring.valid) target = attitudeToward(ringPos(t) - s.r, L.up, 0, s.q);
    const V3 wc = ratesToward(s, target, gain, limit);
    return s.sas == OC_SAS_PORT && ring.valid ? dockHoldRates(s) : wc;   // lined up on the port, turning with it (dock.cpp)
}

// Ring Free hands. The measured bank is always relative to the rotating valley.
// Command an angular rate, never a clamped bank. Only rateLoop may apply torque.
// Keep the original pitch and rudder inputs and the floor's angular transport.
static V3 ringRate(State& s, const Local& a, V3 transport) {
    const double x = clampd(hands.roll,-1.,1.);
    const double spin = eased((std::fabs(x)-.20)/.55);
    const double rate = x*(45.+125.*spin)*D2R;
    const double sp=std::sin(a.roll),cp=std::cos(a.roll);
    const double st=std::sin(a.pitch),ct=std::cos(a.pitch);
    const double yaw=hands.yaw*6.*D2R+(1.-spin)*clampd(a.pull*sp*cp/
        (std::fmax(40.,a.tas*ct)*std::fmax(.16,cp*cp)),-.30,.30);
    // The wing and the fuselage share the upward force differently in a roll.
    // Approximate the extra incidence needed at speed, then request it through
    // pitch and yaw rates. No fixed altitude, impulse or artificial force.
    const double loading = a.pull*(M_DRY+s.prop)/(S_REF*std::fmax(400.,a.qbar));
    const double trim = spin*clampd(loading*(2./(KP_LIFT-CY_BETA)-1./KP_LIFT),0.,5.*D2R);
    const double pitch=1.5*(clampd(s.thetaT+trim,-80.*D2R,80.*D2R)-a.pitch);
    s.phiT=a.roll;
    s.ringRoll=1;
    aim = {0,0,s.q,0,0};
    const double y=pitch*cp+yaw*ct*sp;
    const double z=-pitch*sp+yaw*ct*cp+(1.-spin)*a.beta;
    // The target rotates through the body axes too, during roll. Feed the
    // derivative of that change through the 4/s rate servo, including floor turn.
    const double lead=spin*(s.w.x-transport.x)/4.;
    return {rate-yaw*st, y+lead*(z+transport.z), z-lead*(y+transport.y)};
}

// Free hands over the Ring. A deliberate pull asks for rotation about the
// wing spar, including through both verticals. Authority is still rateLoop's.
// Use components relative to the local floor, never the sign of Euler bank.
// No assumed start, countdown, position target, throttle or swivel command.
static V3 ringStick(const State& s, const Local& a, V3 transport) {
    // Make the last five percent full travel so a physical stick can reach the stop.
    const double x=hands.roll, y=clampd(hands.pitch/.95,-1.,1.);
    const double spin=eased((std::fabs(x)-.20)/.55);
    const double up=std::sin(a.pitch), upright=std::cos(a.pitch)*std::cos(a.roll);
    // Reduce rate inverted and increase it nose down. At large incidence
    // on the descending side, trade some of a hard pull for arresting the
    // sink before building angle of attack again. Blend out as the path rises.
    const double strength=eased((std::fabs(y)-.52)/.40);
    const double fast=.67+.14*upright+.41*std::fmax(0.,-up);
    double pitch=y*(.24+(fast-.24)*strength);
    if (y>0 && upright>.30 && a.alpha>0) {
        const V3 at=s.r-ringPos(timeOf(s));
        const V3 normal=unit(at-ring.axis*dot(at,ring.axis));
        const double sink=dot(s.v-ringVel(timeOf(s)),normal);
        const double relief=clampd((upright-.30)/.30,0.,1.)*clampd((sink+1.)/4.,0.,1.)*
            eased((a.alpha*R2D-3.)/8.)*strength;
        pitch+=relief*(std::fmin(pitch,1.9*(13.*D2R-a.pitch))-pitch);
    }
    // Do not chase the changing sideslip of a crosswind through a deep
    // stall. The pilot still has rudder, and the wind still moves the ship.
    return V3{x*(45.+125.*spin)*D2R, pitch, hands.yaw*6.*D2R}+transport;
}

void pilot(State& s, const Local& L, double* throttle) {
    if(s.circuit && (hands.pitch<.86 || s.tv.on || s.tv.free!=OC_HANDS_FREE || s.hover.on ||
        s.sas==OC_SAS_DECK || s.bankController || !L.inRing)) lap::release(s);
    const bool wasPitch=s.ringPitch!=0;
    s.ringPitch=0;
    *throttle = clampd(hands.throttle, 0, 1);
    // The gear comes up only with no weight on it: on the runway or the deck its squat switches lock it down,
    // as an airliner's do. (Found by the tour: the deck's crew handed the craft over on the pad to a page whose
    // hands still held the gear up from the docked craft, and the gear folded under it.)
    s.gear = hands.gearDown || (s.gear && (s.onGround || s.deck.onDeck)) ? 1 : 0;
    s.brake = clampd(hands.brake, 0, 1);
    s.steer = clampd(hands.yaw, -1, 1) * 30 * D2R / (1 + L.tas / 15);
    if(s.formation && formation::fly(s,L,throttle))return;
    if (s.sas == OC_SAS_DECK && deckPilot(s, L, throttle)) {   // jet-borne, on the deck's terms (deck.cpp)
        if (s.tv.on || s.tv.flying) tvYield(s, OC_TV_NO_DECK);
        return;
    }
    if (s.hover.on && hoverPilot(s, L, throttle)) return;   // held over a spot, or on the way there or away (hover.cpp)
    tvLeaves(s, L);
    if ((s.tv.on || s.tv.flying || s.tv.free) && tvPilot(s, L, throttle)) return;   // thrust vectoring, the way back from it, or free hands (tv.cpp)
    const bool wheels = s.onGround || L.wheels;   // on the runway, or on the open Ring's floor
    const bool air = wheels || L.qbar > (s.atmoLaw ? 200 : 400);
    const bool freeRing=L.inRing && !wheels && !s.tv.on && !s.tv.flying && s.tv.free==OC_HANDS_FREE &&
        s.autoMode==OC_AUTO_OFF && !s.hover.on && s.sas!=OC_SAS_DECK && !s.bankController;
    V3 wc;
    // During an established fast axial roll the previous coordinated pull
    // keeps acting in the floor frame. Leave it before the old pitch stop.
    // A pitch started first retains body authority during a subsequent roll.
    const bool rolling=air && s.atmoLaw && std::fabs(hands.roll)>.20 && std::fabs(s.w.x)>.30 &&
                       std::fabs(s.thetaT)<70.*D2R;
    // Around centre keep the precise trim response used for hand-flying
    // a low circuit. Sustained small requests also transfer before the stop.
    const bool fine=air && std::fabs(hands.pitch)<=.50 && (!s.atmoLaw || std::fabs(s.thetaT)<70.*D2R);
    if (freeRing && ((!rolling && !fine && std::fabs(hands.pitch)>.02) || wasPitch)) {
        V3 turn{};
        const Local A=ringFloor(s,L,&turn);
        const V3 transport=irot(s.q,turn);
        s.holdValid=0;
        s.atmoLaw=0;
        s.thetaT=A.pitch;
        s.phiT=A.roll;
        s.ringRoll=1;
        // On release, arrest rotation first. Reacquire the local horizon
        // only after settling, never snap to a +/-80 degree attitude target.
        s.ringPitch=int(std::fabs(hands.pitch)>.02 || std::fabs(s.w.y-transport.y)>.025 ||
                        std::fabs(A.pitch)>76.*D2R || !air);
        if(!lap::demand(s,L,throttle,&wc))wc=ringStick(s,A,transport);
        aim={0,0,s.q,0,0};
    } else if (air) {
        V3 turn{0, 0, 0};
        const Local A = L.inRing ? ringFloor(s, L, &turn) : L;   // in the open Ring's air the horizon is its floor's (ring_air.cpp)
        if (!s.atmoLaw) {
            s.thetaT = A.pitch;
            s.phiT = A.roll;
            // Off the jets in the open Ring, at a speed at which the wing carries the craft there: the nose to where it does, level. (The
            // hover holds it level, and off that at 92 m/s with no hand on it the craft sank onto the floor in a quarter of a minute.)
            if (L.inRing && !wheels && s.nozzle > 45 * D2R && std::fabs(L.beta) < 0.2 && std::fabs(L.alpha) < 0.3) {
                const double carries = A.pull * 0.1 / std::fmax(tv::wingsGive(s, L, 0.1), 1e-6);   // rad of attack, here;
                if (carries * L.air.rho / OC_AIR_FLOOR_RHO < 7 * D2R) s.thetaT = std::fmin(carries, 8 * D2R);   // and low down, where the air is thickest: from high up in it, it comes down to where it does
            }
        }
        s.atmoLaw = 1;
        s.holdValid = 0;
        s.thetaT = clampd(s.thetaT + hands.pitch * 12 * D2R * OC_DT, -80 * D2R, 80 * D2R);
        // Preserve fine trim and coordinated turns near level. Before a bank can
        // reach the old stops, or at a deliberate roll request, fly by rate.
        s.ringRoll=int(freeRing);
        if (freeRing && (std::fabs(hands.roll)>.20 || std::fabs(A.roll)>78*D2R || std::fabs(s.w.x)>.30)) {
            wc=ringRate(s,A,irot(s.q,turn));
        } else {
            const double nextBank=s.phiT + hands.roll * 45 * D2R * OC_DT;
            s.phiT = wheels ? 0 : freeRing ? wrap(nextBank) : clampd(nextBank, -75 * D2R, 75 * D2R);
            wc = airLaw(s, A, hands.yaw * 6 * D2R);
        }
        if (s.tv.leaves) {   // the tail over the runway: what the stick asks beyond that is not saved up
            const double lets = tvTailLets(s, L, wc.y);
            if (lets < wc.y) { s.thetaT = std::fmin(s.thetaT, L.pitch + 4 * D2R); wc.y = lets; }
        }
        if (L.inRing) wc = wc + irot(s.q, turn);   // which turns under the craft as it goes round the Ring
    } else {
        s.atmoLaw = 0;
        const bool moving = std::fabs(hands.pitch) > 0.02 || std::fabs(hands.roll) > 0.02 || std::fabs(hands.yaw) > 0.02;
        if (moving) {
            wc = {hands.roll * 0.5, hands.pitch * 0.25, hands.yaw * 0.25};
            s.holdValid = 0;
        } else {
            if (!s.holdValid) { s.hold = s.q; s.holdValid = 1; }
            wc = holdRates(s, L, s.hold, 1.0, 0.25);
        }
    }
    s.rcs = V3{clampd(hands.tx, -1, 1), clampd(hands.ty, -1, 1), clampd(hands.tz, -1, 1)} * RCS_ACC;
    rateLoop(s, L, wc);
}

// ---- one step -----------------------------------------------------------------------------------

void driveFollows(State& s, double throttle) {
    if(s.sys.enabled){
        systemsAdvance(s);
        s.rcs=s.rcs*s.sys.control;
        s.torque=s.torque*(s.sys.control*std::fmin(s.sys.skin.authority[0],s.sys.skin.authority[1]));
        if(s.sys.control<1)s.nozzleCmd=s.nozzle+(s.nozzleCmd-s.nozzle)*s.sys.control;
    }
    s.thr += (throttle - s.thr) * (OC_DT / 0.4);
    if ((throttle == 0 && s.thr < 1e-3) || s.prop <= 0) s.thr = 0;   // shut down, not idling forever
    const double swivelTo = s.deck.dLag > 0 ? (s.deck.lagged += (clampd(s.nozzleCmd, 0, NOZZLE_MAX) - s.deck.lagged) * std::fmin(1.0, OC_DT / s.deck.dLag)) : s.nozzleCmd;
    s.nozzle += clampd(clampd(swivelTo, 0, NOZZLE_MAX) - s.nozzle, -NOZZLE_RATE * OC_DT, NOZZLE_RATE * OC_DT);
    if(s.sys.enabled)deliveredLimits12(s);   // the swivel at its rate, after its lag if a test gives it one
}

void whoFlies(State& s, const Local& L, double* throttle) {
    if (s.autoMode == OC_AUTO_CREW) crew(s, L, throttle);
    else if (s.autoMode == OC_AUTO_APPROACH) approach(s, L, throttle);
    else if (s.autoMode == OC_AUTO_RETURN) returnCrew(s, L, throttle);   // return.cpp
    else if (s.autoMode == OC_AUTO_DOCK) dockCrew(s, L, throttle);       // dock.cpp
    else if (s.autoMode == OC_AUTO_DECK || s.autoMode == OC_AUTO_TAKEOFF) deckCrew(s, L, throttle);   // deck.cpp
    else if (s.autoMode == OC_AUTO_AUTOLAND) autolandCrew(s, L, throttle);   // autoland.cpp
    else if (s.autoMode == OC_AUTO_SHOW) showCrew(s, L, throttle);       // show.cpp
    else if (s.autoMode == OC_AUTO_RENDEZVOUS) rdvCrew(s, L, throttle);  // rendezvous.cpp
    else pilot(s, L, throttle);
}

// The crew takes up from where the craft is now, not from where it was called.
void takesUpAfresh(State& s, const Local& L) {
    if (s.autoMode == OC_AUTO_CREW) crewTakesUp(s, L);
    else if (s.autoMode == OC_AUTO_RETURN) returnEngage(s);
    fdHanded(s, s.autoMode);
}

// A wreck lies where it struck: the ground carries it round with it. (Left where it was among the stars, the Earth would turn away
// under it at 390 m/s.)
void lieStill(State& s) {
    const double turn = WE * OC_DT, c = std::cos(turn), n = std::sin(turn);
    s.r = {c * s.r.x - n * s.r.y, n * s.r.x + c * s.r.y, s.r.z};
    s.v = cross(V3{0, 0, WE}, s.r);
    s.q = qunit(qmul(Q{std::cos(turn / 2), 0, 0, std::sin(turn / 2)}, s.q));
    s.w = irot(s.q, V3{0, 0, WE});
    s.thr = 0;
}

static void flightStep(State& s) {
    if(s.td17.enabled && (s.crashed || s.dock.held))td17::beginTick(s);
    s.ringRoll=0;
    if (s.autoMode!=OC_AUTO_OFF || s.guard.flying || s.crashed || s.bankController) s.ringPitch=0;
    if (dockRide(s)) { if(s.sys.enabled)systemsAdvance(s); ++s.n; stonesAfterStep(s); nerveAfterStep(s); jobAfterStep(s); return; }   // docked, or wrecked on the ring: the ring carries the craft (dock.cpp)
    if (s.crashed) { lieStill(s); if(s.sys.enabled)systemsAdvance(s); ++s.n; return; }
    s.torqueRequest08=s.torqueLimit08=V3{NAN,NAN,NAN};
    const Local L = localOf(s);
    if (s.hover.on && s.autoMode != OC_AUTO_OFF) hoverLetGo(s, OC_HOVER_NO_CREW);   // a crew called takes the craft from the hover too
    boomSee(s, L);     // the sound barrier only looks (boom.cpp)
    s.rcs = {0, 0, 0};
    s.nozzleCmd = 0;   // a law that does not swivel the drive flies with it aft
    double throttle = 0;
    fdBefore(s, L);   // the flight director: the crew's guidance on a copy of the state (fd.cpp)
    // A crew called while the craft is past the stall waits for it to be brought back to flying (tv.cpp), and takes up from
    // there, not from where it was called: the attack it met then may have been any, and its guidance starts from it.
    bool waits = false;
    if (s.autoMode != OC_AUTO_OFF && s.autoMode != OC_AUTO_SHOW && s.tv.flying && !(s.guard.on && (s.guard.minds == 1 || s.guard.flying))) {   // or, with the guard on, by the guard: for a crew just called, or one it has taken the craft from
        throttle = 1;
        waits = tvBack(s, L, &throttle);
        if (!waits) { throttle = 0; s.nozzleCmd = 0; takesUpAfresh(s, L); }
    }
    if (waits) {}
    else if (s.guard.on) guardPilot(s, L, &throttle);   // kept out of the ground, whoever flies: a person or a crew (guard.cpp)
    else whoFlies(s, L, &throttle);
    if(s.deckJoinAt && (s.guard.flying || s.autoMode!=OC_AUTO_OFF || s.sas!=OC_SAS_DECK || s.crashed || s.deck.onDeck || s.n-s.deckJoinAt>600))s.deckJoinAt=0;
    if(s.formation && (s.guard.flying || s.autoMode!=OC_AUTO_OFF))formation::clear(s);
    if(s.circuit && (s.guard.flying || s.autoMode!=OC_AUTO_OFF || !s.ringPitch))lap::release(s);
    fdAfter(s, L, throttle);
    driveFollows(s, throttle);
    if (&s == &g) {
        // Sample the force used by the first integrator evaluation. A request
        // can be nonzero on a dry tank. The independent jets are acceleration.
        const double r[] = { double(s.n+1), throttle, driveForce08(s, s.prop), norm(s.rcs),
            s.rcs.x, s.rcs.y, s.rcs.z, s.torque.x, s.torque.y, s.torque.z, s.prop,
            double(s.guard.flying), double(s.guard.doing), double(s.guard.hopeless),
            double(s.autoMode), double(s.formation), s.prop > 0 ? T_MAX*(1+s.deck.dThrust)*driveAvailable(s) : 0. };
        static_assert(sizeof(r)+13*sizeof(double)==sizeof(measured08));
        std::memcpy(measured08, r, sizeof r);
        const auto request=s.torqueRequest08,limit=s.torqueLimit08;
        measured08[24]=request.x; measured08[25]=request.y; measured08[26]=request.z;
        measured08[27]=limit.x; measured08[28]=limit.y; measured08[29]=limit.z;
    }
    const double vsBefore = L.vs;
    integrate(s);
    ++s.n;
    const double hill = hillAt(s.r, timeOf(s));
    const GearLoad gl = gearLoad(s, s.r, s.v, s.q, s.w, hillAt(s.r, timeOf(s), true));
    const double alt = norm(s.r) - RE - hill;
    if (gl.contact && !s.onGround && vsBefore < -8) s.crashed = 1;
    if (alt < 0.4 || (!hasLegs(s) && alt < 2.0)) s.crashed = 1;
    // The tail, for a craft that stands on its thrust too near the ground. It is let 3 m under before it counts: the crew's
    // own rotation dips the bells 0.6 m into the runway, and one pulled hard by hand 1.7 (test_tv.cpp).
    if (alt < 20 && alt + dot(rot(s.q, {TAIL_X, 0, 0}), unit(s.r)) < -3) s.crashed = 1;
    if (hitsTower(s) || hitsHill(s)) s.crashed = 1;   // what stands is solid (skyline.cpp)
    if (seaTakes(s)) s.crashed = 1;    // and so is the sea (sea.cpp)
    s.onGround = gl.contact;
    returnAfterStep(s);
    dockAfterStep(s);
    deckAfterStep(s);
    autolandAfterStep(s);
    rigAfterStep(s);
    stonesAfterStep(s);  // none, but in the job they are for (stones.cpp)
    nerveAfterStep(s);   // the score of it only looks (nerve.cpp)
    jobAfterStep(s);     // and what was asked (job.cpp)
}

void stepOnce(State& s){
    flightStep(s);
    if(s.cell.phase)advanceCell13(s);
    if(s.sys.hull.enabled)serviceTick25(s);
}

// The flight as it begins, on the runway at the start point there is (site), the crew holding the brakes: all of it
// that is not where the ring waits, which is the start point's and not the flight's.
void startFlight() {
    const int world = g.ringAir.open;   // the world is not the flight's: a new flight is flown in the one there is
    std::memset(&g, 0, sizeof g);
    std::memset(&hands, 0, sizeof hands);
    g.ringAir.open = world;
    returnReset(g);
    dockReset(g);
    deckReset(g);
    fdReset(g);
    windReset(g);   // no wind: oc_wind sets one
    ringAirReset(g);
    autolandReset(g);
    tvReset(g);     // off: oc_tv sets it
    hoverReset(g);  // off: oc_hover sets it
    showReset(g);
    boomReset(g);
    guardReset(g);  // off: oc_guard sets it
    stonesReset(g); // none: oc_stones lets them come
    nerveReset(g);  // off: oc_nerve sets it
    jobReset(g);    // none: oc_job begins one
    rdvReset(g);    // not flying: oc_auto asks for it
    hands.gearDown = 1;
    hands.brake = 1;
    const V3 fwd = site.e * std::sin(site.hdg) + site.n * std::cos(site.hdg);
    const V3 down = site.u * -1.0;
    g.q = fromAxes(fwd, cross(down, fwd), down);
    g.r = site.u * (RE + 2.9);   // the wheels just touching
    g.v = cross(V3{0, 0, WE}, g.r);
    g.w = {0, 0, 0};
    g.prop = M_PROP0;
    g.gear = 1;
    g.onGround = 1;
    g.phase = OC_PH_HOLD;
    g.autoMode = OC_AUTO_CREW;
    g.sas = OC_SAS_HOLD;
    skyReset(site);   // sky.cpp: the Sun (and the Moon) at the flight's date and time
}

// Where the ring waits. The core flies a copy of itself to orbit under the scripted crew and puts
// the ring ahead of where the crew arrives, in the same orbit, facing the arrival. A real launch
// window is the inverse problem, the ring given and the moment found; this sketch does not solve it.
void placeRing() {
    State f = g;
    f.autoMode = OC_AUTO_CREW;
    f.fd.on = 0;   // no one to show it to
    ring.valid = 0;
    const long long limit = (long long)(3000.0 / OC_DT);
    while (f.phase != OC_PH_ORBIT && !f.crashed && f.n < limit) stepOnce(f);
    ring.radius = RE + H_TARGET;
    ring.rate = std::sqrt(MU / (ring.radius * ring.radius * ring.radius));
    if (f.phase == OC_PH_ORBIT && !f.crashed) {
        ring.normal = unit(cross(f.r, f.v));
        ring.tArr = timeOf(f);
        ring.e1 = rotateAbout(unit(f.r - ring.normal * dot(f.r, ring.normal)), ring.normal, RING_AHEAD / ring.radius);
    } else {   // the crew did not make it: a ring over the start point, eastbound
        ring.normal = unit(cross(g.r, cross(V3{0, 0, WE}, g.r)));
        ring.tArr = 600;
        ring.e1 = unit(g.r);
    }
    ring.axis = cross(ring.normal, ring.e1);   // along the track where the craft arrives
    ring.ref0 = ring.normal;
    ring.valid = 1;
}

void writeOut() {
    const State& s = g;
    const Local L = localOf(s);
    const Orbit o = orbitOf(s);
    const double t = timeOf(s), th = WE * t, c = std::cos(th), sn = std::sin(th);
    auto toSite = [&](V3 x) {   // an ECI direction, seen in the turning site frame
        const V3 ef{c * x.x + sn * x.y, -sn * x.x + c * x.y, x.z};
        return V3{dot(ef, site.e), dot(ef, site.n), dot(ef, site.u)};
    };
    auto posSite = [&](V3 x) {
        const V3 ef{c * x.x + sn * x.y, -sn * x.x + c * x.y, x.z};
        const V3 d = ef - site.p0;
        return V3{dot(d, site.e), dot(d, site.n), dot(d, site.u)};
    };
    std::memset(out, 0, sizeof out);
    out[OC_T] = t;
    out[OC_PHASE] = s.phase;
    out[OC_AUTO] = s.autoMode;
    out[OC_SAS] = s.sas;
    out[OC_CRASHED] = s.crashed;
    out[OC_WINDOW] = T_GO - t;
    const V3 p = posSite(s.r);
    out[OC_SITE_E] = p.x; out[OC_SITE_N] = p.y; out[OC_SITE_U] = p.z;
    const Q qs = fromAxes(toSite(rot(s.q, {1, 0, 0})), toSite(rot(s.q, {0, 1, 0})), toSite(rot(s.q, {0, 0, 1})));
    out[OC_QW] = qs.w; out[OC_QX] = qs.x; out[OC_QY] = qs.y; out[OC_QZ] = qs.z;
    const V3 ef{c * s.r.x + sn * s.r.y, -sn * s.r.x + c * s.r.y, s.r.z};
    out[OC_LAT_DEG] = std::asin(clampd(ef.z / norm(ef), -1, 1)) * R2D;
    out[OC_LON_DEG] = std::atan2(ef.y, ef.x) * R2D;
    out[OC_ALT] = L.alt;
    out[OC_HDG_DEG] = std::fmod(L.heading * R2D + 360, 360);
    out[OC_PITCH_DEG] = L.pitch * R2D;
    out[OC_ROLL_DEG] = L.roll * R2D;
    out[OC_TAS] = L.tas; out[OC_MACH] = L.mach; out[OC_QBAR] = L.qbar; out[OC_VS] = L.vs;
    out[OC_ALPHA_DEG] = L.alpha * R2D; out[OC_BETA_DEG] = L.beta * R2D;
    const Deriv d = deriv(s, t, s.r, s.v, s.q, s.w, s.prop);
    const double rm = norm(s.r);
    out[OC_G] = norm(d.vd - s.r * (-MU / (rm * rm * rm))) / G0;
    out[OC_VORB] = norm(s.v);
    out[OC_APO] = o.apo; out[OC_PERI] = o.peri; out[OC_INC_DEG] = o.inc * R2D; out[OC_T_APO] = o.tApo;
    out[OC_THROTTLE] = s.thr*driveAvailable(s); out[OC_PROP] = s.prop; out[OC_MASS] = flightMass(s);
    out[OC_GEAR] = s.gear; out[OC_ON_GROUND] = s.onGround;
    const V3 rr = ringPos(t), rv = ringVel(t);
    const V3 rp = posSite(rr);
    out[OC_RING_E] = rp.x; out[OC_RING_N] = rp.y; out[OC_RING_U] = rp.z;
    const V3 ax = toSite(ring.axis), ref = toSite(ringRef(t));
    out[OC_RING_AX_E] = ax.x; out[OC_RING_AX_N] = ax.y; out[OC_RING_AX_U] = ax.z;
    out[OC_RING_REF_E] = ref.x; out[OC_RING_REF_N] = ref.y; out[OC_RING_REF_U] = ref.z;
    const V3 dr = rr - s.r, dv = rv - s.v;
    const double range = norm(dr);
    out[OC_RING_RANGE] = range;
    out[OC_RING_RATE] = range > 1 ? dot(dr, dv) / range : 0;
    skyWriteOut(s);   // sky.cpp: the Sun and the Moon now; moves sunEci
    const V3 sun = toSite(sunEci);
    out[OC_SUN_E] = sun.x; out[OC_SUN_N] = sun.y; out[OC_SUN_U] = sun.z;
    // relative to the ring, in the frame that turns with its orbit: what a pilot closing on it sees
    const V3 vrel = toSite(s.v - rv - cross(ring.normal * ring.rate, s.r - rr));
    out[OC_VREL_E] = vrel.x; out[OC_VREL_N] = vrel.y; out[OC_VREL_U] = vrel.z;
    out[OC_PORT_RANGE] = norm(holdPoint(t) - s.r);
    out[OC_AIR_LAW] = s.atmoLaw;
    fdWriteOut(s, out);
    returnWriteOut(s);
    dockWriteOut(s);
    deckWriteOut(s);
    windWriteOut(s);
    ringAirWriteOut(s);
    autolandWriteOut(s);
    tvWriteOut(s);
    hoverWriteOut(s);
    showWriteOut(s);
    boomWriteOut(s);
    guardWriteOut(s);
    stonesWriteOut(s);
    nerveWriteOut(s);
    jobWriteOut(s);
    craftWriteOut(s);
    seaWriteOut(s);
    rigWriteOut(s);
    shoreWriteOut(s);
    rdvWriteOut(s);
}

// FNV-1a over the doubles that are the state, then the features' own; the flight director's apart (oc_hash)
unsigned flightHash() {
    const double v[] = {(double)g.n, g.r.x, g.r.y, g.r.z, g.v.x, g.v.y, g.v.z, g.q.w, g.q.x, g.q.y, g.q.z,
                        g.w.x, g.w.y, g.w.z, g.prop, g.thr, (double)g.phase, (double)g.crashed,
                        (double)g.gear, (double)g.onGround, (double)g.autoMode, (double)g.sas, (double)g.atmoLaw, g.thetaT, g.phiT,
                        g.pegF0, g.pegF1, g.pegT, g.pegAt, (double)g.pegValid, g.hold.w, g.hold.x, g.hold.y, g.hold.z, (double)g.holdValid,
                        g.torque.x, g.torque.y, g.torque.z, g.rcs.x, g.rcs.y, g.rcs.z, g.steer, g.brake,
                        hands.pitch, hands.roll, hands.yaw, hands.throttle, hands.tx, hands.ty, hands.tz, (double)hands.gearDown, hands.brake};
    unsigned h = 2166136261u;
    hashDoubles(h, v, sizeof v / sizeof v[0]);
    if(g.cell.phase)cellHash13(g,h);
    if(g.td17.enabled)td17::hash(g.td17,h);
    if(g.lunar19[OC_L19_STATUS])hashDoubles(h,g.lunar19,OC_L19_COUNT);
    if(g.sys.enabled){
        const double air13[]={g.cabinKg13,g.cabinK13};
        hashDoubles(h,air13,2);
    }
    if(g.sys.enabled){const auto h12=ship12::fingerprint(g.sys);hashBytes(h,&h12,sizeof(h12));}
    if(g.circuit){const double aid[]={double(g.circuit),double(g.circuitActive),g.loopTrim};hashDoubles(h,aid,3);}
    if(g.formation){
      const double v07[]={double(g.formation),double(g.formAt),g.formBearing,g.yawOffset,g.formStart.w,g.formStart.x,g.formStart.y,g.formStart.z,g.formAcceleration.x,g.formAcceleration.y,g.formAcceleration.z};
      hashDoubles(h,v07,sizeof(v07)/sizeof(v07[0]));
    }
    if(g.deckJoinAt){
        const double bridge[]={double(g.deckJoinAt),g.formAcceleration.x,g.formAcceleration.y,g.formAcceleration.z};
        hashDoubles(h,bridge,4);
    }
    returnHash(g, h);
    dockHash(g, h);
    deckHash(g, h);
    windHash(g, h);   // nothing with the wind off
    ringAirHash(g, h);    // nothing while the Ring is roofed
    autolandHash(g, h);   // nothing until it is asked for
    tvHash(g, h);         // nothing with the mode off
    hoverHash(g, h);      // nor with the hover off
    showHash(g, h);       // nothing but in the display
    guardHash(g, h);      // nothing with the guard off
    stonesHash(g, h);     // nothing while there are no stones
    nerveHash(g, h);      // nothing with the score off
    jobHash(g, h);        // nothing with no job begun
    seaHash(g, h);        // nothing until the great wave is let go
    rigHash(g, h);        // nor until somebody has set out for a craft on the platform
    rdvHash(g, h);        // nor until the rendezvous has been asked for
    return h;
}

}   // namespace oc

using namespace oc;

extern "C" {

void oc_reset(double lat_deg, double lon_deg, double heading_deg) {
    if(transferred19(g))return;
    if (!std::isfinite(lat_deg) || !std::isfinite(lon_deg) || !std::isfinite(heading_deg)) return;   // refused: no such place
    const double la = lat_deg * D2R, lo = lon_deg * D2R;
    site.lat = la; site.lon = lo; site.hdg = heading_deg * D2R;
    site.u = {std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)};
    site.e = {-std::sin(lo), std::cos(lo), 0};
    site.n = cross(site.u, site.e);
    site.p0 = site.u * RE;
    skylineReset(site);
    startFlight();
    placeRing();
    writeOut();
}

void oc_controls(double pitch, double roll, double yaw, double throttle, double tx, double ty, double tz, int gear_down, double brake) {
    if(absent19(g))return;
    if (std::isnan(pitch) || std::isnan(roll) || std::isnan(yaw) || std::isnan(throttle) || std::isnan(tx) || std::isnan(ty) || std::isnan(tz) ||
        std::isnan(brake))
        return;   // refused, not clamped: a value that is not a number has no nearest legal one
    hands = {clampd(pitch, -1, 1), clampd(roll, -1, 1), clampd(yaw, -1, 1), clampd(throttle, 0, 1), tx, ty, tz, gear_down, brake};
}

void oc_auto(int mode) {
    if(absent19(g))return;
    if (mode == g.autoMode) return;
    // The approach steers on the plain difference from the Ring's velocity, which is off the relative motion
    // of two orbits d apart by about n d: far out, cancelling it drops the periapsis into the air (from 380
    // km behind, into the ground). So it is taken where docking's is (dock.cpp): in orbit, within
    // OC_DOCK_ENGAGE_M of the Ring, passing it slower than OC_DOCK_ENGAGE_SPEED in the frame turning with its
    // orbit. Refused, the call changes nothing.
    if (mode == OC_AUTO_APPROACH) {
        const double t = timeOf(g);
        const V3 d = g.r - ringPos(t), passing = g.v - ringVel(t) - cross(ring.normal * ring.rate, d);
        if (!ring.valid || orbitOf(g).peri < 150000 || norm(d) > OC_DOCK_ENGAGE_M || norm(passing) > OC_DOCK_ENGAGE_SPEED) return;
    }
    // The flight home is refused on the Ring's deck and riding with it (return.cpp): who was flying flies on. From
    // the deck the crew's take-off goes first (OC_AUTO_TAKEOFF), to the hold point, from which RETURN flies home.
    if (mode == OC_AUTO_RETURN) {
        g.ret.refused = returnRefusal(g);
        if (g.ret.refused) { writeOut(); return; }
    }
    // The crew to orbit flies from a runway or the air: on the Ring's deck, or riding with the Ring as the flight
    // home is refused there, it is refused too, and whoever was flying flies on. (Found playing the page: on a pad
    // it let go of the deck and struck a rim wall in its first step. From the deck the crew's take-off goes first.)
    if (mode == OC_AUTO_CREW && returnRefusal(g)) { writeOut(); return; }
    const bool known = mode == OC_AUTO_CREW || mode == OC_AUTO_APPROACH || mode == OC_AUTO_RETURN || mode == OC_AUTO_DOCK || mode == OC_AUTO_DECK || mode == OC_AUTO_TAKEOFF ||
                       mode == OC_AUTO_AUTOLAND || mode == OC_AUTO_SHOW || mode == OC_AUTO_RENDEZVOUS;
    const int was = g.autoMode, atmoLaw = g.atmoLaw, holdValid = g.holdValid;
    g.autoMode = known ? mode : OC_AUTO_OFF;
    g.atmoLaw = 0;
    g.holdValid = 0;
    if (g.autoMode == OC_AUTO_RETURN) returnEngage(g);
    if (g.autoMode == OC_AUTO_DOCK) dockEngage(g);
    if (g.autoMode == OC_AUTO_DECK) deckEngage(g);
    if (g.autoMode == OC_AUTO_TAKEOFF) deckTakeoff(g);
    if (g.autoMode == OC_AUTO_AUTOLAND) autolandEngage(g, was);
    if (g.autoMode == OC_AUTO_SHOW) showEngage(g, was);
    if (g.autoMode == OC_AUTO_RENDEZVOUS) rdvEngage(g, was);
    // Refused by its crew (docking, the deck's landing or take-off, the autoland), the call changes nothing but the refusal's
    // readout: who was flying flies on, with their laws' memory and the flight director's. (The audit of 60e2582:
    // the director took up the guidance afresh before the refusal, and the pilot's pitch cue jumped 0.9 degrees.)
    if (g.autoMode == was) { g.atmoLaw = atmoLaw; g.holdValid = holdValid; writeOut(); return; }
    if (was != OC_AUTO_OFF && g.autoMode != OC_AUTO_OFF && g.guard.on && ringGuardHas(g)) g.guard.minds = 1;   // called out of another crew's flight, near the Ring: looked at before it has the craft, as one called from the hands is (ring_guard.cpp)
    if(g.formation&&g.autoMode!=OC_AUTO_OFF)formation::clear(g);
    g.guard.next = 0;   // whoever has the craft now, the guard looks at their next step: what it had seen through was another's flight
    fdHanded(g, was);   // the flight director takes up the guidance afresh (fd.cpp)
    if (g.autoMode != OC_AUTO_CREW) { writeOut(); return; }
    crewTakesUp(g, localOf(g));
    writeOut();
}

void oc_sas(int mode) {
    if(absent19(g))return;
    // A live transfer changes the pilot's reference, never the vehicle state.
    const bool joining = g.formation==2 && mode==OC_SAS_DECK && !g.guard.flying;
    const V3 a=g.formAcceleration;
    g.deckJoinAt=0;
    if(g.formation && mode!=OC_SAS_HOLD)formation::clear(g);
    if(joining){g.formAcceleration=a;g.deckJoinAt=g.n;}
    g.sas = mode >= OC_SAS_HOLD && mode <= OC_SAS_DECK ? mode : OC_SAS_HOLD;
    g.deck.armed = 0;   // the deck hold takes its settings afresh from the craft as it finds it
    g.holdValid = 0;
    writeOut();
}

const double* oc_flight_sample(void) { return measured08; }

void oc_step(int n) {
    if(absent19(g))return;
    for (int i = 0; i < n; ++i) { measured08[0]=-1; stepOnce(g); }
    writeOut();
}

void oc_bank_step(void) {
    if(absent19(g))return;
    measured08[0]=-1;
    g.bankController=1;
    stepOnce(g);
    g.bankController=0;
    writeOut();
}

const double* oc_roll_path(double pitch,double roll,double yaw,double power,double tx,double ty,double tz,int gear,double brake,int recovery){
    if (!ring.valid || !ringOpen(g) || g.tv.free!=OC_HANDS_FREE || g.tv.on || g.tv.flying || g.hover.on ||
        g.autoMode!=OC_AUTO_OFF || g.guard.flying || g.deck.onDeck || g.crashed || g.sas==OC_SAS_DECK) return nullptr;
    // Use normal flight controls and the RK4 aircraft integrator on a value
    // copy. Contact and recovery decisions are made outside this prediction.
    struct Scope {
        Controls input=hands; Aim target=aim; Drift motion=drift; long long wind=windCalls;
        ~Scope(){hands=input;aim=target;drift=motion;windCalls=wind;}
    } restore;
    oc_controls(pitch,roll,yaw,power,tx,ty,tz,gear,brake);
    static double knots[61*3+1+61*3]; // followed by the number of trustworthy segments
    State f=g;
    for (int j=0;j<=300;++j){
        if (j%5==0) {
            const double t=timeOf(f);
            const V3 p=f.r-ringPos(t),u=ringRef(t),v=ring.axis;
            const int o=3*(j/5);
            knots[o]=dot(p,u);knots[o+1]=dot(p,v);knots[o+2]=dot(p,cross(u,v));
            knots[183]=j/5;
            const V3 nose=rot(f.q,{1,0,0});
            knots[184+o]=dot(nose,u);knots[185+o]=dot(nose,v);knots[186+o]=dot(nose,cross(u,v));
        }
        if(j==300)break;
        const Local l=localOf(f);
        // Going through the thinning layer can be part of a pull, including
        // the one projected after the pilot lets go. Continue the real pilot
        // dynamics on the copy as long as it is over the open valley.
        // A floor or edge crossing still leaves an incomplete forecast.
        if(l.wheels)return j>=5 ? knots : nullptr;
        if(!l.inRing || l.qbar<=200){
            const auto o=deck::overOf(f.r,f.v,deck::frameAt(timeOf(f)));
            if((recovery && recovery<3) || o.h<=0. || o.h>900. || std::fabs(o.c)>OC_RING_WIDTH_M*.5)
                return j>=5 ? knots : nullptr;
        }
        double throttle=0;
        f.rcs={0,0,0};f.nozzleCmd=0;f.ringRoll=0;
        if(recovery && j>0){
            const auto frame=deck::frameAt(timeOf(f));
            const auto o=deck::overOf(f.r,f.v,frame);
            const V3 nose=deck::toRing(frame,rot(f.q,{1,0,0}));
            const double heading=std::atan2(nose.y,dot(nose,o.spin))*R2D;
            V3 axis;const Local local=ringFloor(f,l,&axis);
            // For a slow pitch through the top, preview the actual deck
            // capture requested by the city controller rather than banking.
            const bool capture=recovery>=3;
            if(o.h<10. || o.h>290. || std::fabs(o.c)>445. || (!capture && o.us>=-55.))return nullptr;
            if(capture && j==1){ f.sas=OC_SAS_DECK; f.deck.armed=0; f.holdValid=0; }
            double input[]={pitch,roll,yaw,power,tx,ty,tz};
            citySteer(input,o.c,o.h,o.us,o.u.y,o.hd,l.tas,local.pitch*R2D,local.roll*R2D,heading,
                      capture,recovery==1 || recovery==3,std::fabs(o.c)>50.);
            oc_controls(input[0],input[1],input[2],input[3],input[4],input[5],input[6],gear,brake);
            f.bankController=1;
        }
        pilot(f,l,&throttle);
        if(recovery>=3 && j>0 && (f.sas!=OC_SAS_DECK || !f.deck.armed))return nullptr;
        if(!f.ringRoll&&!f.bankController && (recovery || (l.inRing && l.qbar>400)))return nullptr;
        driveFollows(f,throttle);integrate(f);++f.n;
    }
    return knots;
}
int oc_ring_roll(void) { return g.ringRoll && !g.guard.flying && !g.crashed && !g.deck.onDeck &&
    g.autoMode==OC_AUTO_OFF && g.tv.free==OC_HANDS_FREE && !g.tv.on && g.sas!=OC_SAS_DECK; }
// Optional manual prediction. Sample at 10 Hz in the floor's rotating frame
// when near the station, otherwise in the Earth-fixed site frame. Keep the
// input held on a copy and stop on exit from the current frame or surface.
// No recovery is commanded from here. Controllers share a few scratch values.
const double* oc_preview(double pitch,double roll,double yaw,double power,double tx,double ty,double tz,int gear,double brake){
    if(g.crashed || g.autoMode!=OC_AUTO_OFF || g.dock.held || g.guard.flying || g.onGround || g.deck.onDeck)return nullptr;
    struct Scope {
        Controls input=hands; Aim target=aim; Drift motion=drift; long long wind=windCalls;
        ~Scope(){hands=input;aim=target;drift=motion;windCalls=wind;}
    } restore;
    static double outPath[2+41*3];
    State f=g;
    oc_controls(pitch,roll,yaw,power,tx,ty,tz,gear,brake);
    const double t0=timeOf(f);
    const bool local=ring.valid && ringOpen(f) && norm(f.r-ringPos(t0))<12500.;
    outPath[0]=0;outPath[1]=local?1:0;
    for(int i=0;i<=200;i++){
        if(i%5==0){
            const double t=timeOf(f);
            V3 p;
            if(local){
                const auto frame=deck::frameAt(t);
                const auto o=deck::overOf(f.r,f.v,frame);
                if(o.h<1.5 || std::fabs(o.c)>OC_RING_WIDTH_M*.5 && o.h<300.)break;
                p=deck::toRing(frame,f.r-frame.c);
            }else{
                if(norm(f.r)<RE+1.)break;
                p=sitePos(f.r,t);
            }
            const int j=2+i/5*3;outPath[j]=p.x;outPath[j+1]=p.y;outPath[j+2]=p.z;
            outPath[0]=i/5+1;
        }
        if(i==200)break;
        const Local a=localOf(f);
        f.rcs={};f.nozzleCmd=0;f.ringRoll=0;
        double throttle=0;
        pilot(f,a,&throttle);
        driveFollows(f,throttle);integrate(f);++f.n;
    }
    return outPath;
}
int oc_form_mode(int mode,double a){return formation::engage(g,mode,a);}
int oc_form_active(){return g.formation;}
const double* oc_relative(){
    static double vals[12];
    const auto f=deck::frameAt(timeOf(g));const auto o=deck::overOf(g.r,g.v,f);
    const auto a=g.r-f.c,b=g.v-f.vc,X=ring.ref0,Y=ring.axis,Z=cross(X,Y);
    vals[0]=dot(a,X);vals[1]=dot(a,Y);vals[2]=dot(a,Z);
    vals[3]=dot(b,X);vals[4]=dot(b,Y);vals[5]=dot(b,Z);
    vals[6]=o.rho;vals[7]=o.psid;vals[8]=o.hd;vals[9]=g.yawOffset;vals[10]=g.formation;vals[11]=g.nozzle;
    return vals;
}
int oc_loop_active(void) { return g.circuit && !g.crashed ? 1+g.circuitActive : 0; }
int oc_path_axes(void) { return 1; }
int oc_ring_pitch(void) { return g.ringPitch && oc_ring_roll(); }
const double* oc_out(void) { return out; }
int oc_out_len(void) { return OC_COUNT; }

unsigned oc_hash(void) {   // the flight's, then the flight director's (fd.cpp)
    unsigned h = flightHash();
    fdHash(g, h);
    return h;
}

unsigned oc_flight_hash(void) { return flightHash(); }

void oc_eci(double* r3, double* v3) {
    r3[0] = g.r.x; r3[1] = g.r.y; r3[2] = g.r.z;
    v3[0] = g.v.x; v3[1] = g.v.y; v3[2] = g.v.z;
}

void oc_atmosphere(double alt_m, double* rho, double* p, double* temp, double* sound) {
    const Air a = atmosphere(alt_m);
    *rho = a.rho; *p = a.p; *temp = a.temp; *sound = a.sound;
}

}   // extern "C"
