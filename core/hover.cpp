// hover.cpp — a hover anywhere on the Earth (orbit_hover.h). One touch takes the craft from flight into a hold over a spot; another,
// and it flies away.
//
// Coming to a stand has three parts, by how hard the air pushes. While there is more of it than the bells can hold the craft
// broadside in, it loses speed as a fighter does, in a hard level turn, by what its own lift costs (TURN). Then it stands up across
// the wind and brakes on its whole underside, the attack chosen so that the air holds its height (REAR). Slow, the drive carries
// it: the swivel goes out at its fifteen degrees a second, the nose comes down by as much, and the thrust points where it should all
// the while (SETTLE). From there it holds (HOLD).
//
// All but the turn is one question, asked at each step: with the swivel where it is now, which attitude and how much thrust give
// the craft the acceleration that is wanted, the air's push on it at that attitude counted in? The answer is looked for from the
// attitude it has, a little at a time, so it never jumps. Nothing here goes by a table or a schedule of speeds: a gust, a full tank and a
// craft flying backward are the same question.
//
// Nothing is done that has not been flown on a copy first. The way to a stand has nobody's hands in it, so all of it is flown, to its
// end, before it is begun and again as the wind changes; and in the hold a tenth of a second of what is asked and then the stop from there, and
// it is done only if that stop is clear of everything solid. So the way to stop is always there.
//
// Its numbers are chosen, by flying, but for what the craft has; test_hover.cpp says what comes of them. MIT.
#include "orbit_hover.h"

#include "internal.h"
#include "touchdown17.h"
#include "orbit_core.h"
#include "orbit_tv.h"
#include "sea.h"
#include "skyline.h"
#include "tv_internal.h"

#include <cmath>
#include <cstring>
#include <initializer_list>

namespace oc {

long long hoverFlown = 0;

namespace {

double out[OC_HOVER_COUNT];

const double REAR_Q = 7000;                  // Pa: up to this the bells hold the craft broadside to the wind, the drive open; over it, it turns first
const double STAND_Q = 1500, REAR_LEAST_Q = 2600;   // Pa: under the first the drive has it; and it does not stand up at all for less than the second
const double REAR_ROOM = 38;                 // m of centre of mass over what is under it, to stand on its tail: seventeen of them are tail
const double TURN_BANK = 108 * D2R, TURN_DRIVE = 0.3;   // the steepest it banks to lose speed, over on its back a little to come down; and the drive then, for the bells
const double REAR_FROM = 62 * D2R, REAR_TO = 122 * D2R, REAR_DRIVE = 0.7;   // the attitudes it brakes in, nose over the horizon, and the least drive, for the bells
const double PITCH_RATE = 70 * D2R, SETTLE_RATE = 26 * D2R, LEAN_RATE = 45 * D2R;   // rad/s: how fast the attitude asked for moves
const double LEAN_MOST = 24 * D2R, TIPS = 30 * D2R;   // how far it leans aside, and noses up or down, in the hold
const double REST = 2 * D2R, LEAVES = 9 * D2R;   // the pitch it hovers at, and flies away at
const double K_GOING = 1.6, A_GOING = 4.5, A_STOPS = 9;   // 1/s and m/s2: the way over the ground brought to what is asked, and how hard; and coming to a stand
const double K_PLACE = 0.8, V_PLACE = 4.0;   // 1/s and m/s: and the place
const double LEANS = 0.35;                    // s: how late the craft leans
const double K_CLIMB = 1.4, K_HEIGHT = 3.0, A_CLIMB = 5.0, K_ALT = 0.8;   // the climb, coming to a stand and in the hold, where a deck may heave under it; and the height
const double A_STICK = 3.2, A_MORE = 1.6, A_LET = 4.0, JERK = 2.5, GOES_MOST = 40;   // m/s2, m/s3 and m/s: how the way of the place it keeps follows the stick; past what the stick asks, held at its stop; let go; how fast any of that changes, which is as fast as a lean comes and goes; and the most of it
const double YAW_RATE = 30 * D2R, YAW_ACC = 0.25;   // rad/s at full pedal, and rad/s2: how fast that comes and goes, which is what turns it there
const double LEVER_DEAD = 0.12;              // of the lever: about its middle nothing is asked
const double SINK_EASE = 0.35, TOUCH = 0.45; // 1/s and m/s: the sink let down to the ground by the height left, to this at the touch
const double GEAR_OUT = 25;                  // m over the ground: under it the wheels come out
const double KEEPS_WALL = 4.0, KEEPS_GROUND = 2.5;   // m from a wall, and from a slope or a cliff
const double FLIES = 1.35, FLIES_AT = 16 * D2R;      // g of lift at this attack: then the wing has it
const double STOPS_OVER = 12.0;                // m over rising ground by which its closing with that must be stopped
const double STAYS_V = 12.0;                   // m/s: slower than this, level and up or down, a craft the guard sends back from its way out is holding still
const double AWAY_A = 7.0, AWAY_CLIMB = 4.0;  // m/s2 ahead and m/s up, flying away
const double RISES_MOST = 4;                 // m/s: what is under it is followed no faster than this, for at the edge of a deck it jumps
const double KEEPS_WATER = 5;                // m over a sea, at the least: it bears no wheels
const int LOOKS = 5, SAYS = 30;              // steps between two looks at what is asked; and for which it goes on saying that something solid held it back

double slew(double from, double to, double by) { return from + clampd(to - from, -by, by); }

// The craft over the ground, as the hover has it.
struct Here {
    V3 place;                   // Earth-fixed
    double ve, vn, vu;          // m/s over the ground
    double ground, rises;       // m over the sphere of what is under it, and how fast that comes up, m/s
    double low;                 // m from the centre of mass down to its lowest point as it stands
    double over;                // m of that over the ground
    V3 through;                 // m/s, ECI: its way through the air
    double weight, mass, most;  // m/s2 down, kg, and the drive's push, m/s2
    bool surfaceModel;
    td17::Plume plume;
};

const V3 POINTS[] = {{10, 0, 3}, {-3, -3.5, 3}, {-3, 3.5, 3}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}, {18, 0, 0}, {15.5, 0, 0.5}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};   // the wheels, the bells, the nose, the wingtips, the fins (deck.cpp)

double lowest(V3 up, bool wheels) {   // up in the body's axes
    double least = 1e9;
    for (int i = wheels ? 0 : 3; i < (int)(sizeof POINTS / sizeof POINTS[0]); ++i) least = std::fmin(least, dot(POINTS[i], up));
    return least;
}

double surface(V3 place, double t) { return groundUneven(place, 60) ? groundHeight(place, t) : 0; }
// Whether wheels can stand on what is under the craft: water does not bear them.
bool bears(const State& s) { return hillAt(s.r, timeOf(s), true) > hillAt(s.r, timeOf(s)) - 1; }

// A closed drive switch does not guarantee a usable motor. The flight
// integrator still owns actual flow and the response of the throttle.
double availableThrust(const State& s) {
    return s.sys.enabled && s.prop <= 0 ? 0 : T_MAX * forecastDrive(s);
}
bool canStand(const State& s) { return !s.sys.enabled || supportedGear(s); }

Here hereOf(const State& s, const Local& L) {
    Here h;
    const double t = timeOf(s);
    const V3 v = s.v - cross(V3{0, 0, WE}, s.r);
    h.place = earthFixed(s.r, t);
    h.ve = dot(v, L.east);
    h.vn = dot(v, L.north);
    h.vu = dot(v, L.up);
    h.ground = surface(h.place, t);
    // How fast what is under it comes up, or down: a deck that heaves, a slope it goes over. From the last step's: a host's ground does not say what it was.
    h.rises = s.hover.on && s.hover.step == s.n - 1 ? clampd((h.ground - s.hover.ground) / OC_DT, -RISES_MOST, RISES_MOST) : 0;
    const V3 up = irot(s.q, L.up);
    h.low = -lowest(up, !s.sys.enabled);
    if (s.sys.enabled) {
        h.low = std::fmax(h.low, -std::fmin(dot({9,0,1.25}, up), dot({-12,0,1.25}, up)));
        for (int i=0; i<3; ++i) if (legPresent(s,i))
            h.low = std::fmax(h.low, -dot(legPoint(s,i),up));
    }
    h.over = L.alt - h.ground - h.low;
    h.through = rot(s.q, L.vAirBody);
    h.mass = flightMass(s);
    h.weight = MU / dot(s.r, s.r) - (dot(s.v, s.v) - L.vs * L.vs) / norm(s.r);
    h.most = availableThrust(s) / h.mass;
    h.surfaceModel=s.td17.enabled && L.alt-h.ground<200. && !L.inRing;
    h.plume=td17::drive(s,s.prop>0 ? s.thr*h.most*h.mass : 0.);
    return h;
}

// ---- which attitude, and how much thrust ---------------------------------------------------------

struct Stance { V3 x, y, z; };   // the craft's axes, ECI

// Its nose over the horizon by `pitch`, up to past straight up, along `ahead`, the whole leant to the right by `lean`.
Stance stanceOf(V3 ahead, V3 up, double pitch, double lean) {
    const double c = std::cos(pitch), n = std::sin(pitch);
    return {rotateAbout(ahead * c + up * n, ahead, lean), rotateAbout(cross(ahead, up), ahead, lean), rotateAbout(ahead * n - up * c, ahead, lean)};
}

struct Given { double cost, thrust; V3 lacks; };   // m/s2 of the drive; and what of the acceleration wanted it leaves undone

// The air's push on it at that attitude, m/s2.
V3 airOn(const Here& h, const Local& L, const Stance& a) {
    const double tas = norm(h.through);
    if (!h.surfaceModel && (tas <= 0.3 || L.qbar <= 0)) return {0, 0, 0};
    const V3 b{dot(h.through, a.x), dot(h.through, a.y), dot(h.through, a.z)};
    V3 f{};
    if(tas>.3 && L.qbar>0)f = airForce(std::atan2(b.z, b.x), std::asin(clampd(b.y / tas, -1, 1)), L.mach, b * (1 / tas)) * (0.5 * L.air.rho * tas * tas * S_REF / h.mass);
    if(h.surfaceModel){
        const V3 up{dot(a.x,L.up),dot(a.y,L.up),dot(a.z,L.up)};
        f=f+td17::nearSurface({up,L.alt-h.ground,{},0,false},b,L.air.rho,L.air.sound,h.plume).force*(1./h.mass);
    }
    return a.x * f.x + a.y * f.y + a.z * f.z;
}

// What the craft can do in that attitude with the swivel there, for this acceleration, ECI, its weight not counted in it. dear: how much more the
// height counts than the way over the ground.
Given given(const Here& h, const Local& L, const Stance& a, double nozzle, V3 want, double least, double dear) {
    const V3 way = a.x * std::cos(nozzle) - a.z * std::sin(nozzle), needs = want + L.up * h.weight - airOn(h, L, a);
    const double lifts = dot(way, L.up), thrust = clampd((dot(needs, way) + dear * dot(needs, L.up) * lifts) / (1 + dear * lifts * lifts), least * h.most, h.most);   // the one that leaves least undone
    const V3 lacks = needs - way * thrust;
    const double high = dot(lacks, L.up);
    return {dot(lacks, lacks) + dear * high * high, thrust, lacks};
}

// The attitude moved a step toward the best there is, the thrust for it, the swivel on its way to where that attitude is `rest`, and the
// small thrusters for what is left. bells: turned by the drive's bells, for a craft held across a wind. Returns how far the nose is above
// where it was asked, rad.
double flown(State& s, const Local& L, const Here& h, V3 want, double rest, double from, double to, double rate, double least, bool bells, double* throttle) {
    HoverState& k = s.hover;
    {   // on its back, or a long way round from where it should be: the bells turn it there first, the drive open for them
        const Stance a = stanceOf(L.north * std::cos(k.heading) + L.east * std::sin(k.heading), L.up, k.pitch, k.lean);
        const double far = 2 * std::acos(clampd(std::fabs(qmul(qconj(s.q), fromAxes(a.x, a.y, a.z)).w), 0, 1));
        if (k.phase == OC_HOVER_SETTLE && far > (s.tv.flying ? 20 : 50) * D2R) { bells = true; least = std::fmax(least, 0.6); }
    }
    const V3 ahead = L.north * std::cos(k.heading) + L.east * std::sin(k.heading), right = cross(ahead, L.up);
    const double nozzle = s.nozzle, dear = k.phase == OC_HOVER_SETTLE ? clampd(3 - 2.5 * (h.over - 40) / 60, 0.5, 3) : 3;   // with height to spare some of it is let go rather than thrust taken that points ahead
    // to the side by leaning, against the wind's push there as it is now
    const Given now = given(h, L, stanceOf(ahead, L.up, k.pitch, k.lean), nozzle, want, least, dear);
    const V3 pushes = now.lacks + (stanceOf(ahead, L.up, k.pitch, k.lean).x * std::cos(nozzle) - stanceOf(ahead, L.up, k.pitch, k.lean).z * std::sin(nozzle)) * now.thrust;   // all that is asked of the drive
    k.lean = slew(k.lean, bells && k.phase == OC_HOVER_REAR ? 0 : clampd(std::atan2(dot(pushes, right), std::fmax(dot(pushes, L.up), 0.4 * h.weight)), -LEAN_MOST, LEAN_MOST), LEAN_RATE * OC_DT);   // held broadside on the bells, a lean is a roll into the wind
    // and along it by the pitch: down the slope of what is left undone, no further in a step than it may turn. Of two that do as
    // well, the one nearer to rest.
    const double by = 1.5 * D2R, most = rate * OC_DT;
    const auto cost = [&](double pitch) { return given(h, L, stanceOf(ahead, L.up, pitch, k.lean), nozzle, want, least, dear).cost + 1.5 * (pitch - rest) * (pitch - rest); };
    const double at = cost(k.pitch), up = cost(k.pitch + by), down = cost(k.pitch - by), slope = (up - down) / (2 * by), bend = (up - 2 * at + down) / (by * by);
    const double goes = bend > 1 ? clampd(-slope / bend, -most, most) : (slope > 0 ? -most : most);
    const double was = k.pitch;
    k.pitch = clampd(clampd(k.pitch + goes, k.pitch - most, k.pitch + most), std::fmin(from, k.pitch + most), std::fmax(to, k.pitch - most));
    const Stance a = stanceOf(ahead, L.up, k.pitch, k.lean);
    const Stance is{rot(s.q, {1, 0, 0}), rot(s.q, {0, 1, 0}), rot(s.q, {0, 0, 1})};
    const Given g = given(h, L, bells ? a : is, nozzle, want, least, dear);   // the thrust for the attitude it has, whatever was asked
    const double high = wrap(std::atan2(dot(is.x, L.up), dot(is.x, ahead)) - k.pitch);
    // About each axis no faster than it can stop turning again with what turns it there: a light craft, its drive half shut and the bells
    // aft, has a third of a radian a second a second, and swung past where it should be, and back.
    const double giving = s.thr * forecastDrive(s), jet = giving * std::sin(nozzle);
    const V3 stops = bells ? V3{RCS_ANG[0] + 0.3 * giving, RCS_ANG[1] + 1.6 * giving, RCS_ANG[2] + 1.2 * giving}
                           : V3{RCS_ANG[0] + ROLL_POST_ANG * jet, RCS_ANG[1] + TVC_ANG * giving + LIFT_JET_ANG * jet, RCS_ANG[2] + TVC_ANG * giving};
    const double keen = bells ? 4.0 : 2.5;
    const V3 full = ratesToward(s, fromAxes(a.x, a.y, a.z), keen, 1e9);
    const auto axis = [&](double w, double can) { return std::copysign(std::fmin(std::fabs(w), std::fmin(std::sqrt(1.2 * can * std::fabs(w) / keen) + 0.01, 80 * D2R)), w); };
    const V3 rates = V3{axis(full.x, stops.x), axis(full.y, stops.y), axis(full.z, stops.z)} + V3{0, k.phase == OC_HOVER_REAR ? 0.8 * (k.pitch - was) / OC_DT : 0, 0};
    const double share = h.most > 0 ? g.thrust / h.most : 0;
    *throttle = h.most > 0 ? clampd(s.thr + (share - s.thr) * 2.2, least, 1) : 0;   // ahead of its lag
    if (bells) {
        tv::steer(s, L, rates, 0.97 * OC_TV_LOAD_G);
        s.nozzleCmd = 0;
    } else {
        if (s.tv.flying) tvYield(s, OC_TV_NO_NONE);
        // The swivel goes to where that attitude is at rest. Coming to a stand it goes out whatever the attitude, but waits for the nose to come
        // down: ahead of it, the drive points past straight down and throws the craft back.
        if (k.phase == OC_HOVER_SETTLE) s.nozzleCmd = clampd(s.nozzle + NOZZLE_RATE * OC_DT * clampd(1 - high / (12 * D2R), -1, 1), 0, NOZZLE_MAX - REST);
        else s.nozzleCmd = clampd(s.nozzle + (k.pitch - rest), k.phase == OC_HOVER_HOLD ? 55 * D2R : 0, NOZZLE_MAX);
        const V3 way = is.x * std::cos(nozzle) - is.z * std::sin(nozzle), left = irot(s.q, g.lacks + way * (g.thrust - (s.prop > 0 ? s.thr * h.most : 0)));
        s.rcs = {clampd(left.x, -RCS_ACC, RCS_ACC), clampd(left.y, -RCS_ACC, RCS_ACC), clampd(left.z, -RCS_ACC, RCS_ACC)};
        rateLoop(s, L, rates);
    }
    return high;
}

// ---- keeping off what stands ---------------------------------------------------------------------

// What there is about the craft that is solid, and the craft as it stands now, Earth-fixed.
struct Round { int town; bool uneven; double t; V3 x, y, z, up; };

// Ground that is not level, but for a sea: over that it goes by the height no crest comes to (overWater), and no wave is looked at by itself.
bool rough(V3 place, double within) { return groundUneven(place, within) && !seaThere(place); }

Round roundOf(const State& s, const Local& L, const Here& h) {
    const double t = timeOf(s);
    return {townAbout(h.place, 350, t), rough(h.place, 350), t, earthFixed(rot(s.q, {1, 0, 0}), t), earthFixed(rot(s.q, {0, 1, 0}), t), earthFixed(rot(s.q, {0, 0, 1}), t), earthFixed(L.up, t)};
}
double offWalls(const Round& a, V3 place, double most) { return a.town < 0 ? most : clearOfTowers(a.town, {inTown(a.town, place), alongTown(a.town, a.x), alongTown(a.town, a.y), alongTown(a.town, a.z)}, most); }
// How far its lowest part is over what is right under it: the ground, a sea, a deck; and how far it has to be lifted for a deck it can stand on to be no wall to it,
// for the walls beside that are looked for with the same measure.
double offUnder(const Round& a, V3 place, double t) { return norm(place) - RE - surface(place, t) + lowest({dot(a.x, a.up), dot(a.y, a.up), dot(a.z, a.up)}, false); }
double offDeck(const Round& a, V3 place, double t, bool stands) { return a.town < 0 || !stands ? 0 : std::fmax(0.0, KEEPS_WALL + 0.1 - offUnder(a, place, t)); }
double offHills(const Round& a, V3 place, double t, double most) { return a.uneven ? clearOfHills(place, norm(place) - RE, a.x, a.y, a.z, t, 0, most) : std::fmin(most, offUnder(a, place, t)); }   // or off level ground

// How far there is nothing solid this way, a unit vector on the level, Earth-fixed, for the craft as it stands; no further than `far`. Climbing on the way by
// `lifts` for each m. Only to know what to brake for and whether to climb first: whether a way is clear is for a copy to fly.
double freeAhead(const Round& a, const Here& h, V3 way, double far, double lifts) {
    if (a.town < 0 && !a.uneven) return far;
    for (double d = 0; d < far; d = std::fmin(far, d + 6)) {
        const V3 at = h.place + (way + a.up * lifts) * d;
        if (offWalls(a, at, 80) < KEEPS_WALL || (a.uneven && offHills(a, at, a.t, 80) < KEEPS_GROUND)) return d;
    }
    return far;
}

// The climb that takes the craft over ground that rises before it, m/s: no steeper than a slope is, for steeper it is a wall.
double overAhead(const Round& a, const Local& L, const Here& h) {
    const double fast = std::hypot(h.ve, h.vn);
    if (!a.uneven || fast < 0.5) return -1e9;
    const V3 way = earthFixed(L.east * (h.ve / fast) + L.north * (h.vn / fast), a.t);
    double climbs = -1e9;
    for (int i = 1; i <= 6; ++i) {
        const double d = i * std::fmax(0.6 * fast, 2.0), lacks = KEEPS_GROUND + 2 - offHills(a, h.place + way * d, a.t + d / fast, 80);
        if (lacks > 0) climbs = std::fmax(climbs, lacks * fast / d);
    }
    return climbs > 1.2 * fast + 1 ? -1e9 : std::fmin(climbs, OC_HOVER_CLIMB);
}

// Too near to something: the way off it, m/s east and north, faster the nearer. Off a wall by its distance; off a cliff, which has a height and no
// distance, by how far it is level to where a part of the craft would be in it, looked for on four sides.
bool pushedOff(const Round& a, const Local& L, const Here& h, bool stands, double* e, double* n) {
    if ((a.town < 0 && !a.uneven) || h.over < 1.5) return false;   // standing, or nearly
    const V3 east = earthFixed(L.east, a.t), north = earthFixed(L.north, a.t);
    bool pushed = false;
    if (a.town >= 0) {
        const V3 lift = a.up * offDeck(a, h.place, a.t, stands);
        const auto off = [&](V3 place) { return offWalls(a, place + lift, 80); };
        const double lacks = KEEPS_WALL - off(h.place);
        if (lacks > 0.1) {
            const double de = off(h.place + east * 0.5) - off(h.place - east * 0.5), dn = off(h.place + north * 0.5) - off(h.place - north * 0.5), steep = std::hypot(de, dn);
            if (steep > 0.05) { const double v = std::fmin(0.6 * lacks, 1.5); *e += de / steep * v; *n += dn / steep * v; pushed = true; }   // else over it, not beside it
        }
    }
    if (a.uneven && offHills(a, h.place, a.t, 80) >= 0)
        for (int i = 0; i < 4; ++i) {
            const V3 way = (i < 2 ? east : north) * (i % 2 ? -1.0 : 1.0);
            if (offHills(a, h.place + way * KEEPS_WALL, a.t, 80) >= 0) continue;
            double free = 0, blocked = KEEPS_WALL;
            for (int k = 0; k < 5; ++k) { const double mid = 0.5 * (free + blocked); (offHills(a, h.place + way * mid, a.t, 80) >= 0 ? free : blocked) = mid; }
            if (KEEPS_WALL - free < 0.2) continue;
            const double v = -std::fmin(0.6 * (KEEPS_WALL - free), 1.5) * (i % 2 ? -1.0 : 1.0);
            (i < 2 ? *e : *n) += v;
            pushed = true;
        }
    return pushed;
}

// The climb that keeps it over water: over the waves here, and over the great one while it is still on its way.
double overWater(const Local& L, const Here& h, double t) {
    if (!seaNear(h.place, 50)) return -1e9;
    const V3 way = earthFixed(L.east * h.ve + L.north * h.vn, t);
    double climbs = -1e9;
    for (double later : {0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.5}) {
        const V3 there = h.place + way * later;
        if (!groundWater(there, t + later)) continue;   // a deck over it is none, until the wave has taken that
        const double lacks = groundKept(there, t + later) + KEEPS_WATER - (L.alt - h.low);
        climbs = std::fmax(climbs, lacks / std::fmax(later, 0.7));
    }
    return climbs;
}

// ---- its parts -----------------------------------------------------------------------------------

void begins(State& s, int phase) {
    s.hover.phase = phase;
    s.hover.since = s.n;
}

void keeps(State& s, const Here& h) {   // the place it is over, from now on, going as it goes
    s.hover.spot = h.place;
    s.hover.goE = s.hover.lateE = h.ve;
    s.hover.goN = s.hover.lateN = h.vn;
    s.hover.byE = s.hover.byN = s.hover.turns = 0;
    s.hover.wantE = s.hover.wantN = s.hover.wantTurn = s.hover.wantUp = 0;
    s.hover.wantMost = A_LET;
    s.hover.pushE = s.hover.pushN = 0;
    s.hover.overs = -1e9;
    s.hover.hull = -1e9;
}

// The place it keeps, moved on by a time: to the way that is wanted, its change bounded, and how fast that changes too, as a lean's is.
// So a tap of the stick is a nudge, and from the moment the stick is let go it is settled where the place will stand, and the craft over it.
void movesOn(HoverState& k, double wantE, double wantN, double most, double time) {
    const double by = std::hypot(k.byE, k.byN), endE = k.goE + k.byE * by / (2 * JERK), endN = k.goN + k.byN * by / (2 * JERK);   // the way it will have once that has stopped changing
    const double lacksE = wantE - endE, lacksN = wantN - endN, lacks = std::hypot(lacksE, lacksN), part = lacks > 1e-9 ? std::fmin(5 * lacks, most) / lacks : 0;
    const double toE = lacksE * part - k.byE, toN = lacksN * part - k.byN, to = std::hypot(toE, toN), some = to > JERK * time ? JERK * time / to : 1;
    k.byE += toE * some;
    k.byN += toN * some;
    k.goE += k.byE * time;
    k.goN += k.byN * time;
    k.kept = std::hypot(wantE, wantN) < 0.05 && std::hypot(k.goE, k.goN) < 0.03 && std::hypot(k.byE, k.byN) < 0.15;
    if (k.kept) k.goE = k.goN = k.byE = k.byN = 0;
}

// The pedals: how fast the way its nose points turns, and that bounded in how it changes.
void turnsOn(HoverState& k, double pedals, double time) {
    const double asked = clampd(pedals, -1, 1) * YAW_RATE;
    k.turns = slew(k.turns, asked, YAW_ACC * time * (asked * k.turns <= 0 ? 1.2 : 1));
    k.heading = wrap(k.heading + k.turns * time);
}

double climbTo(const State& s, const Local& L, double most) { return clampd(K_ALT * (s.hover.alt - L.alt), -most, most); }

// Fast: the lift turned on its side and pulled for all it is worth, the way level, until the air is thin enough to stand up in.
void turns(State& s, const Local& L, const Here& h, double* throttle) {
    HoverState& k = s.hover;
    *throttle = TURN_DRIVE;
    if (std::fabs(L.pitch) > 50 * D2R || (std::fabs(L.roll) > 110 * D2R && s.n - k.since < 100)) {   // thrown about: level first
        *throttle = 0.6;
        if (tv::bringBack(s, L, throttle)) return;
    }
    const double climb = clampd(0.25 * (k.alt - L.alt), -8, 14), pulls = std::fmax(tv::wingsGive(s, L, L.alpha), 2.5 * h.weight);
    const bool slow = L.qbar < 1.15 * REAR_Q;   // slow enough: the wings level again
    const double bank = slow ? 0 : std::fmin(std::acos(clampd((h.weight + 1.2 * (climb - L.vs)) / pulls, -0.35, 1)), TURN_BANK), off = wrap(k.side * bank - L.roll);
    Controls c{};
    c.roll = clampd(off / (22 * D2R), -1, 1);
    c.pitch = slow ? 0 : std::fabs(off) < 40 * D2R ? 1 : 0.25;
    c.throttle = *throttle;
    tv::fly(s, L, c, throttle);
}

// Stood up across the wind.
void rears(State& s, const Local& L, const Here& h, double* throttle) {
    const V3 ahead = L.north * std::cos(s.hover.heading) + L.east * std::sin(s.hover.heading);
    const double room = L.alt - h.ground, climb = std::fmax(clampd(0.4 * (s.hover.alt - L.alt), -4, 6), room < REAR_ROOM ? 5.0 : -99.0);
    const V3 want = ahead * -30 + L.up * clampd(1.5 * (climb - h.vu), -25, 10);
    // the drive open for the bells, and no more than the wind asks: light, it climbs away on what a full craft needs
    flown(s, L, h, want, 90 * D2R, REAR_FROM, REAR_TO, PITCH_RATE, clampd(REAR_DRIVE * L.qbar / REAR_Q, 0.2, REAR_DRIVE), true, throttle);
}

// What a craft that leans this much, and leans further at this rate, still gains on its way until it is level again, over what a g of lean gives it, s:
// its lean takes a second or two to go. (It leant until it had the speed, and went on by twenty metres after a tap.)
double gainsYet(double lean, double rate, double stops) {
    const double most = lean + rate * std::fabs(rate) / (2 * stops);
    return most * (std::fabs(rate) / (2 * stops) + std::sqrt(std::fabs(most) / stops));
}

// A way over the ground brought about, and a climb. way: how it should go, m/s; now and late: how that changes, now and a lean's time ago, m/s2; all ECI.
// The height has the drive first, but for so much of it, m/s2, as the way over the ground needs whatever the height does: first.
struct Goes { V3 way{0, 0, 0}, now{0, 0, 0}, late{0, 0, 0}; double first = 0; };
double goes(State& s, const Local& L, const Here& h, const Goes& to, double climb, double rest, double from, double tips, double hard, double* throttle) {
    const V3 axis = thrustAxis(s.nozzle), pushes = rot(s.q, axis) * (s.thr * h.most) + airOn(h, L, {rot(s.q, {1, 0, 0}), rot(s.q, {0, 1, 0}), rot(s.q, {0, 0, 1})}), turns = rot(s.q, cross(s.w, axis)) * (s.thr * h.most / h.weight);
    const double giving = s.thr * forecastDrive(s), jet = giving * std::sin(s.nozzle);
    const double stops = 0.8 * std::fmin(RCS_ANG[0] + ROLL_POST_ANG * jet, RCS_ANG[1] + TVC_ANG * giving + LIFT_JET_ANG * jet);
    const bool settling = s.hover.phase == OC_HOVER_SETTLE, slow = !settling || std::hypot(h.ve, h.vn) < 15;
    const double keen = settling ? 0.7 : K_GOING;
    const auto asks = [&](V3 e, double v) {
        const double is = gainsYet(clampd(dot(pushes, e) / h.weight, -1, 1), clampd(dot(turns, e), -1, 1), stops), should = gainsYet(dot(to.late, e) / h.weight, dot(to.now - to.late, e) / (LEANS * h.weight), stops);
        return dot(to.now, e) + keen * (dot(to.way, e) - v + (slow ? h.weight * (should - is) : 0));
    };
    double ae = asks(L.east, h.ve), an = asks(L.north, h.vn);
    const double au = clampd((settling ? K_CLIMB : K_HEIGHT) * (climb - h.vu), -A_CLIMB, std::fmin(A_CLIMB, 0.8 * std::fmax(0.3, h.most - h.weight)));
    const double has = 0.95 * h.most, up = std::fmin(std::fmax(h.weight + au, 0.3 * h.weight), std::sqrt(std::fmax(0.0, has * has - to.first * to.first))), left = std::fmin(hard, std::sqrt(std::fmax(0.5, has * has - up * up)) + 0.0016 * L.tas * L.tas), a = std::hypot(ae, an);
    if (a > left) { ae *= left / a; an *= left / a; }
    return flown(s, L, h, L.east * ae + L.north * an + L.up * std::fmin(au, up - h.weight), rest, from, tips, SETTLE_RATE, 0, false, throttle);
}

void settles(State& s, const Local& L, const Here& h, double* throttle) {
    HoverState& k = s.hover;
    // It stays about where it comes to a stand, and does not climb back to where it was asked; but on its tail it needs the room for it.
    // Low and still fast it goes up for that first: level over the ground it has nothing to brake with.
    const double level = std::hypot(h.ve, h.vn);
    k.alt = std::fmax(clampd(k.alt, L.alt - 8, L.alt + 8), h.ground + std::fmax(6 + 17.8 * std::fmax(0.0, std::sin(k.pitch)), REAR_ROOM * clampd((level - 15) / 20, 0, 1)));
    // Under this speed no wing holds it. Until the swivel is out the nose has to be up, for the drive to point down: left to find the
    // best near where it is, it lay flat, the drive shut, and fell.
    const double steep = std::asin(clampd((L.alt - h.ground - 3) / 18.5, 0.1, 1)), stands = std::fmin(78 * D2R - s.nozzle, steep), tips = steep < 89 * D2R ? steep : 125 * D2R;
    // What the braking has for itself: with height in hand some, and with something solid ahead as much as stops it short of that.
    Goes to;
    to.first = 3 * clampd((h.over - 30) / 20, 0, 1);
    if (level > 1) {
        const double needs = level * level / 4 + 1.5 * level + 5, room = freeAhead(roundOf(s, L, h), h, earthFixed(L.east * (h.ve / level) + L.north * (h.vn / level), timeOf(s)), needs, 0);
        if (room < needs) to.first = std::fmin(8.0, std::fmax(to.first, 1.2 * level * level / (2 * std::fmax(room - 0.7 * level, 3.0))));
    }
    const double high = goes(s, L, h, to, clampd(K_ALT * (k.alt - L.alt), -4, 7), REST, stands, tips, clampd(2.5 + 0.4 * level, 3, A_STOPS), throttle);
    if ((!s.sys.enabled || h.most >= h.weight) && level < 0.8 && std::fabs(h.vu) < 1 && std::fabs(high) < 6 * D2R && std::fabs(k.pitch) < TIPS && norm(s.w) < 0.12) {
        begins(s, OC_HOVER_HOLD);
        keeps(s, h);
        k.keptAlt = 1;
    }
}

// What the lever asks: m/s up. Nothing until it has been through its middle since the hover took the craft: it stood where a flight had it.
double leverAsks(HoverState& k) {
    const double at = clampd(hands.throttle, 0, 1), off = (at - 0.5) / 0.5;
    if (!k.leverSeen && (std::fabs(off) < LEVER_DEAD || off * (k.lever - 0.5) < 0)) k.leverSeen = 1;
    if (!k.leverSeen || std::fabs(off) < LEVER_DEAD) return 0;
    return (off - std::copysign(LEVER_DEAD, off)) / (1 - LEVER_DEAD) * OC_HOVER_CLIMB;
}

// What there is about it, looked at ten times a second: too near to something, rising before it, or under a wing.
void sees(State& s, const Local& L, const Here& h) {
    HoverState& k = s.hover;
    const Round a = roundOf(s, L, h);
    k.pushE = k.pushN = 0;
    if (pushedOff(a, L, h, bears(s), &k.pushE, &k.pushN)) k.slowed = SAYS;
    k.overs = std::fmax(overAhead(a, L, h), overWater(L, h, a.t));
    k.hull = a.uneven ? L.alt - offHills(a, h.place, a.t, 1e4) : 0;
    // Sinking, and going at ground that rises: it closes with that ground by its sink and by the rise together, and the drive, which full has little over the
    // craft's weight, stops no more of that than the room left allows. The sink was eased by the room under it alone, as over level ground, and came too late:
    // 7.8 m/s down and 10 ahead at a slope as steep as a roof, it met it (an attack on the guard, which is silent while the hover holds, 2026-12-25).
    if (a.uneven && std::hypot(h.ve, h.vn) > 0.5) {
        const V3 goes = earthFixed(L.east * h.ve + L.north * h.vn, a.t);
        double comes = 0;
        for (const double t : {1.0, 2.0, 3.5}) comes = std::fmax(comes, (groundHeight(h.place + goes * t, a.t + t) - h.ground) / t);
        const double spare = std::fmax(0.3, h.most - h.weight);
        if (comes > 0.5 && comes < 1.2 * std::hypot(h.ve, h.vn) + 1) k.overs = std::fmax(k.overs, comes - std::sqrt(2 * 0.7 * spare * std::fmax(0.0, h.over - STOPS_OVER)));   // steeper, it is a wall, and is kept off as one
    }
}

void holds(State& s, const Local& L, const Here& h, double* throttle) {
    HoverState& k = s.hover;
    turnsOn(k, k.wantTurn, OC_DT);
    movesOn(k, k.wantE, k.wantN, k.wantMost, OC_DT);
    if (k.slowed > 0) --k.slowed;
    if ((s.n - k.since) % LOOKS == 0) sees(s, L, h);
    // the place goes on, and not further ahead of the craft than that can follow; and the craft after it, from where it was a lean's time ago
    const double t = timeOf(s);
    const V3 off = earthFixed(k.spot, -t) - s.r;
    const double offE = dot(off, L.east), offN = dot(off, L.north), ahead = std::hypot(offE, offN), lead = 6 + 0.6 * std::hypot(k.goE, k.goN), pulled = ahead > lead ? (ahead - lead) / ahead : 0;
    k.spot = k.spot + earthFixed(L.east * ((k.goE + k.pushE) * OC_DT - offE * pulled) + L.north * ((k.goN + k.pushN) * OC_DT - offN * pulled), t);
    const V3 now = L.east * k.byE + L.north * k.byN, late = (L.east * (k.goE - k.lateE) + L.north * (k.goN - k.lateN)) * (1 / LEANS);
    k.lateE += (k.goE - k.lateE) * OC_DT / LEANS;
    k.lateN += (k.goN - k.lateN) * OC_DT / LEANS;
    const double backE = offE - k.lateE * LEANS, backN = offN - k.lateN * LEANS, back = std::hypot(backE, backN), v = std::fmin(K_PLACE * back, V_PLACE) / std::fmax(back, 1e-6);
    const Goes to{L.east * (k.lateE + backE * v) + L.north * (k.lateN + backN * v), now, late};
    // the climb: the lever's, or the height kept
    double climb = k.wantUp;
    if (climb != 0) k.keptAlt = 0;
    else if (!k.keptAlt && std::fabs(h.vu) < 0.4) { k.keptAlt = 1; k.alt = L.alt; }
    if (climb == 0 && k.keptAlt) climb = climbTo(s, L, 4);
    const double spare = std::fmax(0.3, h.most - h.weight), sinks = std::fmin(OC_HOVER_CLIMB, std::sqrt(2 * 0.7 * spare * 10));   // full, the drive has little over its weight: no faster down than it stops in ten metres
    climb = std::fmax(climb, -sinks);
    // Down as gently as the height left asks, that of the nearest part, over what may itself be rising; and onto nothing but what bears it: not onto
    // water, nor a slope or a rock where more than its wheels would touch.
    const double room = !bears(s) ? 80 : rough(h.place, 60) ? std::fmin(h.over, L.alt - k.hull - 0.8) : h.over;
    const double ease = std::fmin(SINK_EASE, 0.6 * spare / sinks), lets = room > 0 ? ease * room + TOUCH : std::fmax(-1.0, SINK_EASE * 3 * room);
    if (room < 30) climb = std::fmax(climb, h.rises - lets);
    if (room < h.over - 0.3 && room < 1 && k.wantUp < 0) k.slowed = SAYS;
    // up over what comes, or rises before it, by itself; and there it stays
    if (k.overs > climb) { climb = std::fmin(k.overs, 1.4 * OC_HOVER_CLIMB); if (k.overs > 0.2) k.keptAlt = 0; }
    if (h.over < GEAR_OUT) s.gear = 1;
    // Do not command descent through the last four metres on an unlocked leg.
    if (h.over < GEAR_OUT && !canStand(s)) climb = std::fmax(climb, h.rises - 0.5 * std::fmax(0.0,h.over-4));
    goes(s, L, h, to, climb, REST, -TIPS, TIPS, A_GOING, throttle);
    if (s.onGround && canStand(s) && k.wantUp <= 0 && h.over < 0.1) begins(s, OC_HOVER_DOWN);
}

bool swivelled(const State& s) { return s.nozzle > NOZZLE_MAX - 3 * D2R; }   // down, or as good as

void rests(State& s, const Local& L, const Here& h, double* throttle) {   // on its wheels
    HoverState& k = s.hover;
    if (s.tv.flying) tvYield(s, OC_TV_NO_NONE);
    s.gear = 1;
    s.brake = 1;
    *throttle = 0;
    s.torque = {0, 0, 0};
    s.nozzleCmd = NOZZLE_MAX;
    k.kept = k.keptAlt = 0;
    k.pitch = std::asin(clampd(dot(rot(s.q, {1, 0, 0}), L.up), -1, 1));
    k.lean = 0;
    const double asks = leverAsks(k);   // not before the swivel is down: half way it does not lift the craft but runs it along the ground
    if ((asks > 0 && swivelled(s)) || h.over > 1.5) { begins(s, OC_HOVER_HOLD); keeps(s, h); k.wantUp = std::fmax(0.0, asks); }
}

// Away: ahead and up, the swivel coming aft as the wing takes the weight, until it has it.
bool leaves(State& s, const Local& L, const Here& h, double* throttle) {
    HoverState& k = s.hover;
    const double pitch = std::asin(clampd(dot(rot(s.q, {1, 0, 0}), L.up), -1, 1));
    if (tv::wingsGive(s, L, FLIES_AT) > FLIES * h.weight && s.nozzle < 25 * D2R && std::fabs(pitch) < 35 * D2R && std::fabs(L.roll) < 50 * D2R && std::fabs(L.alpha) < 20 * D2R) return false;
    // reared up, on its side, or fast: it is the bells that bring it round, back to level flight
    if ((s.tv.flying || std::fabs(pitch) > 45 * D2R || std::fabs(L.roll) > 50 * D2R) && (L.tas > 35 || std::fabs(pitch) > 45 * D2R)) {
        *throttle = 1;
        if (tv::bringBack(s, L, throttle)) return true;
    }
    const double e = std::sin(k.heading), n = std::cos(k.heading), along = h.ve * e + h.vn * n;
    const Round a = roundOf(s, L, h);
    const double far = 60 + 4 * std::fmax(0.0, along);
    const bool low = h.over < 8 || freeAhead(a, h, earthFixed(L.east * e + L.north * n, a.t), far, 0.3) < far;   // up first, if something stands there
    const V3 ahead = L.east * e + L.north * n;
    const Goes to = low ? Goes{ahead * std::fmin(along, 3.0)} : Goes{ahead * along, ahead * AWAY_A, ahead * AWAY_A};
    if (h.over < GEAR_OUT) s.gear = 1;
    goes(s, L, h, to, std::fmax(low ? OC_HOVER_CLIMB : AWAY_CLIMB, std::fmin(std::fmax(overAhead(a, L, h), overWater(L, h, a.t)), 1.4 * OC_HOVER_CLIMB)), low ? REST : LEAVES, -TIPS, TIPS, AWAY_A, throttle);
    return true;
}

// ---- flown on a copy first -----------------------------------------------------------------------

// A copy of the flight to be flown ahead of it, the air going on as it goes here; and a step of one, the hover flying it.
State copyOf(const State& s) {
    State c = s;
    if (c.hover.step == c.n) --c.hover.step;   // it is flown from the beginning of this step, which has already been noted as flown: or the copy would take itself for one that comes back from the guard
    if (c.wind.strength > 0) { c.wind.is = windAt(c.wind, c.r, timeOf(c)); c.wind.stays = 1; }
    return c;
}
void flies(State& c) {
    double throttle = 0;
    c.rcs = {0, 0, 0};
    c.nozzleCmd = 0;
    hoverPilot(c, localOf(c), &throttle);
    driveFollows(c, throttle);
    integrate(c);
    ++c.n;
    ++hoverFlown;
}

// How near it is, as it stands, to walls and to the ground; and on into the way it goes, by a wing's margin, for a cliff has a height and no distance.
struct Near { double wall, hill, cliff; };
Near nearOf(const State& c, int town, bool uneven) {
    const double t = timeOf(c);
    const V3 place = earthFixed(c.r, t), v = earthFixed(c.v - cross(V3{0, 0, WE}, c.r), t), up = unit(place), level = v - up * dot(v, up);
    const Round a{town, uneven, t, earthFixed(rot(c.q, {1, 0, 0}), t), earthFixed(rot(c.q, {0, 1, 0}), t), earthFixed(rot(c.q, {0, 0, 1}), t), up};
    const double fast = norm(level), hill = offHills(a, place, t, 80);
    return {offWalls(a, place + up * offDeck(a, place, t, bears(c)), 80), hill, uneven && fast > 0.3 ? offHills(a, place + level * (KEEPS_WALL / fast), t, 80) : 80};
}

// What of what is asked it does until it looks again.
struct Does { double e, n, most, pedals, climb; };   // the way over the ground, m/s, east and north, and how hard, m/s2; the pedals; the climb, m/s
void takes(HoverState& k, const Does& d) { k.wantE = d.e; k.wantN = d.n; k.wantMost = d.most; k.wantTurn = d.pedals; k.wantUp = d.climb; }

// That done until then, and everything let go: whether the craft comes to a stand clear of all that is solid. What it is too near to already it may leave.
bool stopsClear(const State& s, const Does& d, int town, bool uneven, const Near& has, bool pushed) {
    State c = copyOf(s);
    takes(c.hover, d);
    for (int i = 0; i < 50 * 16; ++i) {
        if (i == LOOKS) takes(c.hover, {0, 0, A_LET, 0, 0});
        flies(c);
        if (i % 4 != 3) continue;
        const Near is = nearOf(c, town, uneven);
        const V3 v = c.v - cross(V3{0, 0, WE}, c.r), up = unit(c.r);
        const double sinks = dot(v, up), fast = norm(v - up * sinks);
        // not a hair nearer than it is already, or it creeps in by that hair at every look
        if (is.wall < std::fmin(KEEPS_WALL - 0.3, has.wall) - 1e-4 || is.hill < std::fmin(0.4 + std::fmin(1.6, 0.8 * fast), has.hill) - 1e-4 || (!pushed && is.cliff < 0)) return false;
        if (i > LOOKS && c.hover.kept && fast < 0.25 && std::fabs(sinks) < 0.3 && std::fabs(c.hover.turns) < 0.02) return true;
    }
    return true;
}

// Whether there is nothing solid as far about as the craft could come before it stood, and a wing's length and more: then there is nothing to try.
bool nothingNear(const Round& a, const Local& L, const Here& h) {
    const double fast = std::hypot(h.ve, h.vn), far = fast * fast / 6 + 1.6 * fast + 30, low = L.alt - h.low - 12 + 3 * std::fmin(0.0, h.vu);
    if (low < h.ground + 12) return false;
    if (a.town >= 0 && offWalls(a, h.place, far) < far) return false;
    if (a.uneven) {
        const V3 east = earthFixed(L.east, a.t), north = earthFixed(L.north, a.t);
        for (double out : {far, 0.66 * far, 0.33 * far})
            for (int i = 0; i < 16; ++i)
                if (surface(h.place + (east * std::cos(i * PI / 8) + north * std::sin(i * PI / 8)) * out, a.t) > low) return false;
    }
    return true;
}

// The hands looked at, ten times a second: all that is asked, if the stop after it is clear; else without the pedals; else along what is in the way; else
// slower; else only the turn, or only the climb; else nothing but to stop, which was clear when it was last looked at.
void looks(State& s, const Local& L, const Here& h) {
    HoverState& k = s.hover;
    const double asks = leverAsks(k), t = timeOf(s);
    // The stick asks for a way over the ground in the nose's axes; held at its stop, for more and more of it.
    const double fwd = -clampd(hands.pitch, -1, 1), rgt = clampd(hands.roll, -1, 1), pedals = clampd(hands.yaw, -1, 1), c = std::cos(k.heading), n = std::sin(k.heading);
    const double held = std::hypot(fwd, rgt), full = std::fmax(1.0, held), stickN = (fwd * c - rgt * n) / full, stickE = (fwd * n + rgt * c) / full;
    const V3 off = earthFixed(k.spot, -t) - s.r;
    const bool more = held > 0.9 && k.goE * stickE + k.goN * stickN > 0.96 * OC_HOVER_V, behind = std::hypot(dot(off, L.east) - k.lateE * LEANS, dot(off, L.north) - k.lateN * LEANS) > 4;
    const double asked = !more ? OC_HOVER_V : behind ? std::hypot(k.goE, k.goN) : GOES_MOST, most = held < 0.05 ? A_LET : more ? A_MORE : A_STICK;
    double e = stickE * asked + clampd(hands.tx, -1, 1) * n + clampd(hands.ty, -1, 1) * c, nn = stickN * asked + clampd(hands.tx, -1, 1) * c - clampd(hands.ty, -1, 1) * n;
    const Round a = roundOf(s, L, h);
    if (nothingNear(a, L, h)) { takes(k, {e, nn, most, pedals, asks}); return; }
    // too near to something it goes no nearer to it, whatever is asked
    double pushE = 0, pushN = 0;
    const bool pushed = pushedOff(a, L, h, bears(s), &pushE, &pushN);
    const double push = std::hypot(pushE, pushN), into = pushed ? (e * pushE + nn * pushN) / push : 0;
    if (into < 0) { e -= pushE / push * into; nn -= pushN / push * into; k.slowed = SAYS; }
    const Near has = nearOf(s, a.town, a.uneven);
    const double asksWay = std::hypot(e, nn);
    const auto does = [&](double part, double aside, double turn, double climb) {
        const double x = part * std::cos(aside), y = part * std::sin(aside);
        const Does d{e * x + nn * y, nn * x - e * y, part == 0 ? A_LET : most, turn, climb};
        if (!stopsClear(s, d, a.town, a.uneven, has, pushed)) return false;
        takes(k, d);
        return true;
    };
    if (does(1, 0, pedals, asks)) return;
    k.slowed = SAYS;
    if (asksWay > 0.05) {
        if (pedals != 0 && does(1, 0, 0, asks)) return;
        if (does(0.8, 35 * D2R, 0, asks) || does(0.8, -35 * D2R, 0, asks)) return;
        if (std::hypot(h.ve, h.vn) < 4 && does(0.3, 0, 0, asks)) return;
    }
    if (pedals != 0 && does(0, 0, pedals, 0)) return;
    if (asks != 0 && does(0, 0, 0, asks)) return;
    takes(k, {0, 0, A_LET, 0, 0});
}

// Whether the rest of the way to the hold, in which there are nobody's hands, comes there, and clear of everything on it.
bool arrives(const State& s) {
    State c = copyOf(s);
    const V3 at = earthFixed(c.r, timeOf(c));
    const Near has = nearOf(c, townAbout(at, 60, timeOf(c)), rough(at, 60));
    for (int i = 0; i < 50 * 45; ++i) {
        flies(c);
        if (c.hover.phase == OC_HOVER_HOLD) return true;
        if (i % 5 != 4) continue;
        const V3 place = earthFixed(c.r, timeOf(c));
        const Near is = nearOf(c, townAbout(place, 60, timeOf(c)), rough(place, 60));
        if (is.wall < std::fmin(KEEPS_WALL, has.wall) - 0.02 || is.hill < std::fmin(4.0, has.hill) - 0.02 || !c.hover.on) return false;
    }
    return false;
}

// How it comes to a stand from here, by how hard the air pushes and how much room there is under it; and which way round, if it turns: as it banks already,
// or the other way, or straight up out of it, the first of them that comes there clear of everything. With none of them the guard stays awake, and
// flies the craft out of it when it must.
void begins(State& s, const Local& L, const Here& h) {
    HoverState& k = s.hover;
    k.alt = std::fmax(L.alt, h.ground + 12);
    k.side = L.roll < 0 ? -1 : 1;
    const int turns = k.side, phase = L.qbar > REAR_Q ? OC_HOVER_TURN : L.qbar > REAR_LEAST_Q && L.alt - h.ground > REAR_ROOM - 10 ? OC_HOVER_REAR : OC_HOVER_SETTLE;
    begins(s, phase);
    k.step = -2;   // not the step before any
    if (phase != OC_HOVER_TURN) { k.safe = arrives(s); return; }
    for (int way : {turns, -turns, 0}) {
        k.side = way;
        k.phase = way ? OC_HOVER_TURN : OC_HOVER_REAR;
        k.safe = arrives(s);
        if (k.safe) return;
    }
    k.side = turns;
    k.phase = OC_HOVER_TURN;
}

int refuses(const State& s, const Local& L) {
    if (s.crashed || s.dock.held) return OC_HOVER_NO_WRECK;
    if (L.inRing || s.deck.onDeck) return OC_HOVER_NO_RING;
    if (L.alt > OC_HOVER_TOP_M) return OC_HOVER_NO_HIGH;
    if (s.prop <= 0) return OC_HOVER_NO_PROP;
    if (L.mach > 1.05) return OC_HOVER_NO_FAST;
    if (s.autoMode != OC_AUTO_OFF) return OC_HOVER_NO_CREW;   // last: then that is all there is in the way, and whoever takes the craft from the crew to hover does not do it for nothing
    return OC_HOVER_NO_NONE;
}

}   // namespace

void hoverLetGo(State& s, int why) {
    s.hover = HoverState{};
    s.hover.why = why;
    s.atmoLaw = 0;     // whoever has it next takes the craft as it is
    s.holdValid = 0;
}

// Back into the hold from the way out of it, as a second touch would take it: for the guard (guard.cpp), where flying away from here leaves no way out.
void hoverStays(State& s, const Local& L) {
    HoverState& k = s.hover;
    if (!k.on || k.phase != OC_HOVER_AWAY) return;
    const Here h = hereOf(s, L);
    if (std::hypot(h.ve, h.vn) < STAYS_V && std::fabs(h.vu) < STAYS_V) { begins(s, OC_HOVER_HOLD); return; }   // it has hardly left: it holds on as it did, with all it knew
    k.lever = hands.throttle;
    k.leverSeen = 0;
    k.kept = k.keptAlt = 0;
    keeps(s, h);
    begins(s, L, h);
}

// A person's step while it is on; false once the craft is theirs again.
bool hoverPilot(State& s, const Local& L, double* throttle) {
    HoverState& k = s.hover;
    if (!k.on) return false;
    if (s.prop <= 0 && k.phase != OC_HOVER_DOWN) { hoverLetGo(s, OC_HOVER_NO_PROP); return false; }
    const Here h = hereOf(s, L);
    const double level = std::hypot(h.ve, h.vn);
    s.steer = 0;
    s.atmoLaw = s.holdValid = 0;
    s.gear = hands.gearDown || (s.gear && (s.onGround || h.over < 4)) ? 1 : 0;
    s.brake = 0;
    const bool real = &s == &g;   // and no copy of the flight, which does what was decided on last: this one's, or one of the guard's
    if (k.step != s.n - 1) {   // new to it, or somebody else has flown since: the guard
        if (real && k.step >= 0 && k.phase != OC_HOVER_DOWN && k.phase != OC_HOVER_AWAY && (level > 6 || k.phase != OC_HOVER_HOLD)) begins(s, L, h);   // from wherever that has left it
        k.pitch = std::asin(clampd(dot(rot(s.q, {1, 0, 0}), L.up), -1, 1));
        if (dot(rot(s.q, {0, 0, -1}), L.up) < 0) k.pitch = PI - k.pitch;
        k.lean = 0;
        if (level > 8) k.heading = std::atan2(h.ve, h.vn);
        else { const V3 nose = rot(s.q, {std::cos(s.nozzle), 0, -std::sin(s.nozzle)}), x = rot(s.q, {1, 0, 0}), use = std::fabs(dot(x, L.up)) < 0.8 ? x : nose; k.heading = std::atan2(dot(use, L.east), dot(use, L.north)); }
        keeps(s, h);
    } else if (real && s.wind.strength > 0 && k.phase >= OC_HOVER_TURN && k.phase <= OC_HOVER_SETTLE && (s.n - k.since) % 100 == 99) k.safe = arrives(s);   // the wind is not what it was then
    k.step = s.n;
    k.ground = h.ground;
    if (k.phase == OC_HOVER_TURN && L.qbar < 1.15 * REAR_Q && std::fabs(L.roll) < (L.qbar < 0.4 * REAR_Q ? 180 : 25) * D2R) {
        begins(s, OC_HOVER_REAR);
        k.heading = std::atan2(h.ve, h.vn);
        k.pitch = L.pitch;
        k.lean = 0;
        k.alt = std::fmax(L.alt, h.ground + REAR_ROOM);
    }
    if (k.phase == OC_HOVER_REAR && (0.5 * L.air.rho * level * level < STAND_Q || s.n - k.since > 50 * 12)) { begins(s, OC_HOVER_SETTLE); k.alt = L.alt; }   // it is the way over the ground that it brakes
    if (k.phase == OC_HOVER_AWAY) {
        if (leaves(s, L, h, throttle)) return true;
        hoverLetGo(s, OC_HOVER_NO_NONE);
        return false;
    }
    if (k.phase == OC_HOVER_TURN) { turns(s, L, h, throttle); return true; }
    if (k.phase == OC_HOVER_REAR) { rears(s, L, h, throttle); return true; }
    if (k.phase == OC_HOVER_SETTLE) settles(s, L, h, throttle);
    else if (k.phase == OC_HOVER_DOWN) rests(s, L, h, throttle);
    else {
        if (real && (s.n - k.since) % LOOKS == 0) looks(s, L, h);
        holds(s, L, h, throttle);
    }
    return true;
}

// Whether it is the hover that keeps the craft off the ground now, and off the walls: the guard, whose way out is to fly on, would take a craft
// that stands still, or is being set down, for one that falls. On its way to a stand it is so when that way has been flown to its end, on a copy.
bool hoverKeepsClear(const State& s) {
    const HoverState& k = s.hover;
    if (s.sys.enabled && k.on) {
        if (k.phase == OC_HOVER_DOWN) return s.onGround && supportedGear(s);
        if (availableThrust(s) <= flightMass(s) * (MU / dot(s.r,s.r))) return false;
    }
    return k.on && (k.phase == OC_HOVER_HOLD || k.phase == OC_HOVER_DOWN || (k.phase != OC_HOVER_AWAY && k.safe));
}

void hoverReset(State& s) { s.hover = HoverState{}; }

void hoverWriteOut(const State& s) {
    const HoverState& k = s.hover;
    std::memset(out, 0, sizeof out);
    out[OC_HOVER_ON] = k.on;
    out[OC_HOVER_PHASE] = k.phase;
    out[OC_HOVER_WHY] = k.why;
    const double mass = flightMass(s), g = MU / dot(s.r, s.r);
    const double thrust = availableThrust(s);
    out[OC_HOVER_SPARE] = thrust / (mass * g) - 1;
    out[OC_HOVER_LASTS] = s.sys.enabled && thrust < mass*g ? 0 : s.prop * ISP * G0 / (mass * g);
    if (!k.on) return;
    const Local L = localOf(s);
    const Here h = hereOf(s, L);
    const double c = std::cos(k.heading), n = std::sin(k.heading), v = std::hypot(h.ve, h.vn), t = timeOf(s);
    out[OC_HOVER_HEIGHT] = h.over;
    out[OC_HOVER_VERTICAL] = h.vu - (h.over < 15 ? h.rises : 0);
    out[OC_HOVER_FORWARD] = h.vn * c + h.ve * n;
    out[OC_HOVER_RIGHT] = h.ve * c - h.vn * n;
    // where it will stand, were the stick let go now
    V3 spot = h.place;
    if (k.phase == OC_HOVER_HOLD) {
        HoverState then = k;
        double e = 0, nn = 0;
        // what is asked now goes on being done until the hands are next looked at, which is up to a tenth of a second off; and from then on in the flight's own steps: by
        // tenths of a second, and without that wait, the mark stood a metre or two from where the craft then stood, more or less by where in the look the stick was let go
        const int waits = (LOOKS - (int)((s.n - k.since) % LOOKS)) % LOOKS;
        for (int i = 0; i < waits; ++i) { movesOn(then, k.wantE, k.wantN, k.wantMost, OC_DT); e += then.goE * OC_DT; nn += then.goN * OC_DT; }
        for (int i = 0; i < 1500 && !then.kept; ++i) { movesOn(then, 0, 0, A_LET, OC_DT); e += then.goE * OC_DT; nn += then.goN * OC_DT; }
        spot = k.spot + earthFixed(L.east * e + L.north * nn, t);
        const V3 off = k.spot - h.place, up = unit(h.place);
        out[OC_HOVER_OFF_M] = norm(off - up * dot(off, up));
    } else if (v > 0.5) spot = h.place + earthFixed(L.east * (h.ve / v) + L.north * (h.vn / v), t) * (v * v / (2 * (3.5 + 0.09 * v)));   // coming to a stand it brakes the harder the faster it goes
    const V3 at = sitePos(earthFixed(unit(spot) * (RE + surface(spot, t)), -t), t);   // straight down from there, which far from the start point is not the site's down
    out[OC_HOVER_SPOT_E] = at.x;
    out[OC_HOVER_SPOT_N] = at.y;
    out[OC_HOVER_SPOT_U] = at.z;
    out[OC_HOVER_NEAR] = k.slowed > 0;
    HoverState asks = k;
    out[OC_HOVER_LEVER] = k.phase == OC_HOVER_HOLD || k.phase == OC_HOVER_DOWN ? leverAsks(asks) : 0;
    out[OC_HOVER_WAITS] = k.phase == OC_HOVER_DOWN && !swivelled(s) ? 2 : !asks.leverSeen;
    out[OC_HOVER_HEADING] = k.heading * R2D;
    out[OC_HOVER_BEARS] = bears(s);
}

void hoverHash(const State& s, unsigned& h) {
    const HoverState& k = s.hover;
    if (!k.on) return;
    const double v[] = {(double)k.on, (double)k.phase, (double)k.why, (double)k.side, (double)k.kept, (double)k.keptAlt, (double)k.leverSeen, (double)k.slowed, (double)k.step, (double)k.since,
                        k.spot.x, k.spot.y, k.spot.z, k.alt, k.heading, k.turns, k.pitch, k.lean, k.goE, k.goN, k.byE, k.byN, k.lateE, k.lateN, k.lever, k.ground, (double)k.safe, k.wantE, k.wantN, k.wantMost, k.wantTurn, k.wantUp, k.pushE, k.pushN, k.overs, k.hull};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
}

}   // namespace oc

extern "C" {

int oc_hover(int on) {
    using namespace oc;
    State& s = g;
    HoverState& k = s.hover;
    if (!on) {
        if (k.on && k.phase == OC_HOVER_DOWN) hoverLetGo(s, OC_HOVER_NO_NONE);   // on its wheels there is nothing to fly away from
        else if (k.on && k.phase != OC_HOVER_AWAY) begins(s, OC_HOVER_AWAY);
        writeOut();
        return 1;
    }
    const Local L = localOf(s);
    const int why = refuses(s, L);
    if (why) { if (!k.on) k.why = why; writeOut(); return 0; }
    if (k.on && k.phase != OC_HOVER_AWAY) return 1;
    const Here h = hereOf(s, L);
    if (!k.on) k = HoverState{};
    k.on = 1;
    k.lever = hands.throttle;
    k.leverSeen = 0;
    k.kept = k.keptAlt = 0;
    keeps(s, h);
    if (s.onGround && canStand(s)) { begins(s, OC_HOVER_DOWN); k.step = -2; }
    else begins(s, L, h);
    writeOut();
    return 1;
}

const double* oc_hover_out(void) { return oc::out; }
int oc_hover_out_len(void) { return OC_HOVER_COUNT; }

}   // extern "C"
