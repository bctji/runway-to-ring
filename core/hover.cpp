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
// Its numbers are chosen, by flying, but for what the craft has; test_hover.cpp says what comes of them. MIT.
#include "orbit_hover.h"

#include "internal.h"
#include "orbit_core.h"
#include "orbit_tv.h"
#include "skyline.h"
#include "tv_internal.h"

#include <cmath>
#include <cstring>
#include <initializer_list>

namespace oc {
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
const double K_GOING = 0.7, A_GOING = 4.5, A_STOPS = 9;   // 1/s and m/s2: the way over the ground brought to what is asked, and how hard; and coming to a stand
const double K_PLACE = 0.4, V_PLACE = 4.0;   // 1/s and m/s: and the place
const double K_CLIMB = 1.4, A_CLIMB = 5.0, K_ALT = 0.6;   // the climb, and the height
const double A_WOUND = 1.6, A_LET = 3.0, WOUND_MOST = 30;   // m/s2 and m/s: the way a stick held at its stop winds up, how fast that runs down let go, and the most of it
const double YAW_RATE = 35 * D2R;            // rad/s at full pedal
const double LEVER_DEAD = 0.12, LEVER_MOVED = 0.02;   // of the lever: about its middle nothing is asked; and how far it has to be moved to be listened to
const double SINK_EASE = 0.35, TOUCH = 0.45; // 1/s and m/s: the sink let down to the ground by the height left, to this at the touch
const double GEAR_OUT = 25;                  // m over the ground: under it the wheels come out
const double KEEPS_WALL = 4.0, KEEPS_GROUND = 2.5;   // m from a wall, and of wheels over a slope ahead
const double FLIES = 1.35, FLIES_AT = 16 * D2R;      // g of lift at this attack: then the wing has it
const double AWAY_A = 7.0, AWAY_CLIMB = 4.0;  // m/s2 ahead and m/s up, flying away
const double DRIVE_LAG = 0.4;                // s: the thrust's (orbit_core.cpp)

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
};

const V3 POINTS[] = {{10, 0, 3}, {-3, -3.5, 3}, {-3, 3.5, 3}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}, {18, 0, 0}, {15.5, 0, 0.5}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};   // the wheels, the bells, the nose, the wingtips, the fins (deck.cpp)

double lowest(V3 up, bool wheels) {   // up in the body's axes
    double least = 1e9;
    for (int i = wheels ? 0 : 3; i < (int)(sizeof POINTS / sizeof POINTS[0]); ++i) least = std::fmin(least, dot(POINTS[i], up));
    return least;
}

double surface(V3 place, double t) { return groundUneven(place, 60) ? groundHeight(place, t) : 0; }

Here hereOf(const State& s, const Local& L) {
    Here h;
    const double t = timeOf(s);
    const V3 v = s.v - cross(V3{0, 0, WE}, s.r);
    h.place = earthFixed(s.r, t);
    h.ve = dot(v, L.east);
    h.vn = dot(v, L.north);
    h.vu = dot(v, L.up);
    h.ground = surface(h.place, t);
    h.rises = groundUneven(h.place, 60) ? (groundHeight(h.place, t + 0.1) - groundHeight(h.place, t - 0.1)) / 0.2 : 0;
    h.low = -lowest(irot(s.q, L.up), true);
    h.over = L.alt - h.ground - h.low;
    h.through = rot(s.q, L.vAirBody);
    h.mass = M_DRY + s.prop;
    h.weight = MU / dot(s.r, s.r) - (dot(s.v, s.v) - L.vs * L.vs) / norm(s.r);
    h.most = T_MAX / h.mass;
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

// What the craft can do in that attitude with the swivel there, for this acceleration, ECI, its weight not counted in it.
Given given(const Here& h, const Local& L, const Stance& a, double nozzle, V3 want, double least) {
    const double tas = norm(h.through);
    V3 air{0, 0, 0};
    if (tas > 0.3 && L.qbar > 0) {
        const V3 b{dot(h.through, a.x), dot(h.through, a.y), dot(h.through, a.z)};
        const V3 f = airForce(std::atan2(b.z, b.x), std::asin(clampd(b.y / tas, -1, 1)), L.mach, b * (1 / tas)) * (L.qbar * S_REF / h.mass);
        air = a.x * f.x + a.y * f.y + a.z * f.z;
    }
    const V3 way = a.x * std::cos(nozzle) - a.z * std::sin(nozzle), needs = want + L.up * h.weight - air;
    const double lifts = dot(way, L.up), thrust = clampd((dot(needs, way) + 3 * dot(needs, L.up) * lifts) / (1 + 3 * lifts * lifts), least * h.most, h.most);   // the one that leaves least undone, height counted four times
    const V3 lacks = needs - way * thrust;
    const double high = dot(lacks, L.up);
    return {dot(lacks, lacks) + 3 * high * high, thrust, lacks};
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
    const double nozzle = s.nozzle;
    // to the side by leaning, against the wind's push there as it is now
    const Given now = given(h, L, stanceOf(ahead, L.up, k.pitch, k.lean), nozzle, want, least);
    const V3 pushes = now.lacks + (stanceOf(ahead, L.up, k.pitch, k.lean).x * std::cos(nozzle) - stanceOf(ahead, L.up, k.pitch, k.lean).z * std::sin(nozzle)) * now.thrust;   // all that is asked of the drive
    k.lean = slew(k.lean, bells && k.phase == OC_HOVER_REAR ? 0 : clampd(std::atan2(dot(pushes, right), std::fmax(dot(pushes, L.up), 0.4 * h.weight)), -LEAN_MOST, LEAN_MOST), LEAN_RATE * OC_DT);   // held broadside on the bells, a lean is a roll into the wind
    // and along it by the pitch: down the slope of what is left undone, no further in a step than it may turn. Of two that do as
    // well, the one nearer to rest.
    const double by = 1.5 * D2R, most = rate * OC_DT;
    const auto cost = [&](double pitch) { return given(h, L, stanceOf(ahead, L.up, pitch, k.lean), nozzle, want, least).cost + 1.5 * (pitch - rest) * (pitch - rest); };
    const double at = cost(k.pitch), up = cost(k.pitch + by), down = cost(k.pitch - by), slope = (up - down) / (2 * by), bend = (up - 2 * at + down) / (by * by);
    const double goes = bend > 1 ? clampd(-slope / bend, -most, most) : (slope > 0 ? -most : most);
    const double was = k.pitch;
    k.pitch = clampd(clampd(k.pitch + goes, k.pitch - most, k.pitch + most), std::fmin(from, k.pitch + most), std::fmax(to, k.pitch - most));
    const Stance a = stanceOf(ahead, L.up, k.pitch, k.lean);
    const Stance is{rot(s.q, {1, 0, 0}), rot(s.q, {0, 1, 0}), rot(s.q, {0, 0, 1})};
    const Given g = given(h, L, bells ? a : is, nozzle, want, least);   // the thrust for the attitude it has, whatever was asked
    const double high = wrap(std::atan2(dot(is.x, L.up), dot(is.x, ahead)) - k.pitch);
    // About each axis no faster than it can stop turning again with what turns it there: a light craft, its drive half shut and the bells
    // aft, has a third of a radian a second a second, and swung past where it should be, and back.
    const double jet = s.thr * std::sin(nozzle);
    const V3 stops = bells ? V3{RCS_ANG[0] + 0.3 * s.thr, RCS_ANG[1] + 1.6 * s.thr, RCS_ANG[2] + 1.2 * s.thr}
                           : V3{RCS_ANG[0] + ROLL_POST_ANG * jet, RCS_ANG[1] + TVC_ANG * s.thr + LIFT_JET_ANG * jet, RCS_ANG[2] + TVC_ANG * s.thr};
    const double keen = bells ? 4.0 : 2.5;
    const V3 full = ratesToward(s, fromAxes(a.x, a.y, a.z), keen, 1e9);
    const auto axis = [&](double w, double can) { return std::copysign(std::fmin(std::fabs(w), std::fmin(std::sqrt(1.2 * can * std::fabs(w) / keen) + 0.01, 80 * D2R)), w); };
    const V3 rates = V3{axis(full.x, stops.x), axis(full.y, stops.y), axis(full.z, stops.z)} + V3{0, k.phase == OC_HOVER_REAR ? 0.8 * (k.pitch - was) / OC_DT : 0, 0};
    const double share = g.thrust / h.most;
    *throttle = clampd(s.thr + (share - s.thr) * 2.2, least, 1);   // ahead of its lag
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

// How much of this way over the ground it may take, 0 to 1: as far on as it takes to stop from it, and a second more, nothing solid comes
// nearer than it may, unless the craft is that near already and going away from it. And into `floor` the height it has to have there.
double mayGo(const State& s, const Local& L, const Here& h, double e, double n, double* floor) {
    const double fast = std::hypot(e, n), t = timeOf(s);
    *floor = h.ground;
    if (fast < 0.05) return 1;
    const V3 at = fromStart(h.place), x = alongStart(earthFixed(rot(s.q, {1, 0, 0}), t)), y = alongStart(earthFixed(rot(s.q, {0, 1, 0}), t)), z = alongStart(earthFixed(rot(s.q, {0, 0, 1}), t));
    const V3 way = earthFixed(L.east * (e / fast) + L.north * (n / fast), t);
    const int town = townAbout(at, 200);
    const bool uneven = groundUneven(h.place, 200);
    if (town < 0 && !uneven) return 1;
    const double near = town < 0 ? 1e9 : clearOfTowers(town, Posed{at, x, y, z}, 80);
    for (double share : {1.0, 0.7, 0.45, 0.25, 0.1}) {
        const double v = fast * share, far = v * v / (2 * 3.0) + v;
        bool clear = true;
        double top = h.ground;
        for (int i = 1; i <= 5 && clear; ++i) {
            const double d = far * i / 5;
            if (town >= 0) {
                const double then = clearOfTowers(town, Posed{at + alongStart(way) * d, x, y, z}, 80);
                clear = then > std::fmin(KEEPS_WALL, near + 0.02);
            }
            if (uneven) {
                const double g = surface(h.place + way * d, t + d / std::fmax(v, 0.5));
                top = std::fmax(top, g);
                clear = clear && g + KEEPS_GROUND < L.alt - h.low + OC_HOVER_CLIMB * 0.7 * d / std::fmax(v, 0.5);
            }
        }
        if (clear) { *floor = top; return share; }
    }
    return 0;
}

// ---- its parts -----------------------------------------------------------------------------------

void begins(State& s, int phase) {
    s.hover.phase = phase;
    s.hover.since = s.n;
}

void keeps(State& s, const Here& h) {   // the place it is over, from now on
    s.hover.kept = 1;
    s.hover.spot = h.place;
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

// The way over the ground that is wanted, brought about, and the climb.
double goes(State& s, const Local& L, const Here& h, double e, double n, double climb, double rest, double from, double to, double hard, double* throttle) {
    const double keen = s.hover.phase == OC_HOVER_SETTLE ? 0.6 * K_GOING : K_GOING;   // standing up out of a brake it has the most to turn
    double ae = keen * (e - h.ve), an = keen * (n - h.vn);
    const double au = clampd(K_CLIMB * (climb - h.vu), -A_CLIMB, std::fmin(A_CLIMB, 0.8 * std::fmax(0.3, h.most - h.weight)));
    // the height has the drive first, and the way over the ground what is left
    const double has = 0.95 * h.most, up = std::fmax(h.weight + au, 0.3 * h.weight), left = std::fmin(hard, std::sqrt(std::fmax(0.5, has * has - up * up)) + 0.0016 * L.tas * L.tas), a = std::hypot(ae, an);
    if (a > left) { ae *= left / a; an *= left / a; }
    return flown(s, L, h, L.east * ae + L.north * an + L.up * au, rest, from, to, SETTLE_RATE, 0, false, throttle);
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
    const double high = goes(s, L, h, 0, 0, clampd(K_ALT * (k.alt - L.alt), -4, 7), REST, stands, tips, clampd(2.5 + 0.4 * level, 3, A_STOPS), throttle);
    if (level < 0.8 && std::fabs(h.vu) < 1 && std::fabs(high) < 6 * D2R && std::fabs(k.pitch) < TIPS && norm(s.w) < 0.12) {
        begins(s, OC_HOVER_HOLD);
        keeps(s, h);
        k.keptAlt = 1;
    }
}

// What the lever asks: m/s up. Nothing until it has been moved since the hover took the craft, or has stood in its middle.
double leverAsks(HoverState& k) {
    const double at = clampd(hands.throttle, 0, 1), off = (at - 0.5) / 0.5;
    if (!k.leverSeen && (std::fabs(at - k.lever) > LEVER_MOVED || std::fabs(off) < LEVER_DEAD)) k.leverSeen = 1;
    if (!k.leverSeen || std::fabs(off) < LEVER_DEAD) return 0;
    return (off - std::copysign(LEVER_DEAD, off)) / (1 - LEVER_DEAD) * OC_HOVER_CLIMB;
}

void holds(State& s, const Local& L, const Here& h, double* throttle) {
    HoverState& k = s.hover;
    const double asks = leverAsks(k);
    k.heading = wrap(k.heading + clampd(hands.yaw, -1, 1) * YAW_RATE * OC_DT);
    // the stick, in the nose's axes; held at its stop it winds up more, kept on top of that until it is let go
    const double fwd = -clampd(hands.pitch, -1, 1), rgt = clampd(hands.roll, -1, 1), c = std::cos(k.heading), n = std::sin(k.heading);
    const double stickN = fwd * c - rgt * n, stickE = fwd * n + rgt * c;
    if (std::hypot(fwd, rgt) > 0.9) {
        k.windE += stickE * A_WOUND * OC_DT;
        k.windN += stickN * A_WOUND * OC_DT;
        const double wound = std::hypot(k.windE, k.windN), lag = std::hypot(k.windE + stickE * OC_HOVER_V - h.ve, k.windN + stickN * OC_HOVER_V - h.vn);
        const double keep = wound > WOUND_MOST ? WOUND_MOST / wound : lag > 9 && wound > 0 ? std::fmax(0.0, 1 - 2 * A_WOUND * OC_DT / wound) : 1;
        k.windE *= keep;
        k.windN *= keep;
    } else {
        const double wound = std::hypot(k.windE, k.windN), left = std::fmax(0.0, wound - A_LET * OC_DT);
        if (wound > 0) { k.windE *= left / wound; k.windN *= left / wound; }
    }
    double e = k.windE + stickE * OC_HOVER_V + (clampd(hands.tx, -1, 1) * n + clampd(hands.ty, -1, 1) * c), nn = k.windN + stickN * OC_HOVER_V + (clampd(hands.tx, -1, 1) * c - clampd(hands.ty, -1, 1) * n);
    const bool still = std::hypot(e, nn) < 0.05;
    if (!still) k.kept = 0;
    else if (!k.kept && std::hypot(h.ve, h.vn) < 0.6) keeps(s, h);
    double floor = h.ground;
    if (!still) {
        const double may = mayGo(s, L, h, e, nn, &floor);
        k.slowed = may < 0.99;
        e *= may;
        nn *= may;
        if (k.slowed) { k.windE *= 0.9; k.windN *= 0.9; }
    } else k.slowed = 0;
    if (k.kept) {
        const V3 off = earthFixed(k.spot, -timeOf(s)) - s.r;
        const double de = dot(off, L.east), dn = dot(off, L.north), far = std::hypot(de, dn), v = std::fmin(K_PLACE * far, V_PLACE);
        e = far > 1e-6 ? de / far * v : 0;
        nn = far > 1e-6 ? dn / far * v : 0;
    }
    // the climb: the lever's, or the height kept; let down softly on what is under it, which may itself be rising
    double climb = asks;
    if (asks != 0) k.keptAlt = 0;
    else if (!k.keptAlt && std::fabs(h.vu) < 0.4) { k.keptAlt = 1; k.alt = L.alt; }
    if (asks == 0) climb = k.keptAlt ? climbTo(s, L, 4) : 0;
    const double lets = SINK_EASE * std::fmax(0.0, h.over) + TOUCH;
    climb = std::fmax(climb, (h.over < 15 ? h.rises : 0) - lets);
    if (!(asks < 0 && still)) {   // not coming down on purpose: over whatever comes under it
        const double clear = L.alt - h.low - floor;
        if (clear < KEEPS_GROUND) { climb = std::fmax(climb, 1.5 * (KEEPS_GROUND - clear) + h.rises); if (k.keptAlt) k.alt = std::fmax(k.alt, L.alt); }
    }
    if (h.over < GEAR_OUT) s.gear = 1;
    goes(s, L, h, e, nn, climb, REST, -TIPS, TIPS, A_GOING, throttle);
    if (s.onGround && asks <= 0 && h.over < 0.05) { begins(s, OC_HOVER_DOWN); k.windE = k.windN = 0; }
}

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
    if (leverAsks(k) > 0 || h.over > 1.5) begins(s, OC_HOVER_HOLD);
}

// Away: ahead and up, the swivel coming aft as the wing takes the weight, until it has it.
bool leaves(State& s, const Local& L, const Here& h, double* throttle) {
    HoverState& k = s.hover;
    if (tv::wingsGive(s, L, FLIES_AT) > FLIES * h.weight && s.nozzle < 25 * D2R && std::fabs(k.pitch) < 30 * D2R) return false;
    double floor;
    const double e = std::sin(k.heading), n = std::cos(k.heading), along = h.ve * e + h.vn * n;
    const bool low = h.over < 8 || mayGo(s, L, h, e * std::fmax(along, 12.0), n * std::fmax(along, 12.0), &floor) < 0.99;   // up first, if something stands there
    const double v = low ? std::fmin(along, 3.0) : along + AWAY_A / K_GOING;
    if (h.over < GEAR_OUT) s.gear = 1;
    goes(s, L, h, e * v, n * v, low ? OC_HOVER_CLIMB : AWAY_CLIMB, low ? REST : LEAVES, -TIPS, TIPS, AWAY_A, throttle);
    return true;
}

int refuses(const State& s, const Local& L) {
    if (s.crashed || s.dock.held) return OC_HOVER_NO_WRECK;
    if (s.autoMode != OC_AUTO_OFF) return OC_HOVER_NO_CREW;
    if (L.inRing || s.deck.onDeck) return OC_HOVER_NO_RING;
    if (L.alt > OC_HOVER_TOP_M) return OC_HOVER_NO_HIGH;
    if (s.prop <= 0) return OC_HOVER_NO_PROP;
    if (L.mach > 1.05) return OC_HOVER_NO_FAST;
    return OC_HOVER_NO_NONE;
}

}   // namespace

void hoverLetGo(State& s, int why) {
    s.hover = HoverState{};
    s.hover.why = why;
    s.atmoLaw = 0;     // whoever has it next takes the craft as it is
    s.holdValid = 0;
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
    if (k.step != s.n - 1) {   // new to it, or somebody else has flown since: the guard
        k.pitch = std::asin(clampd(dot(rot(s.q, {1, 0, 0}), L.up), -1, 1));
        if (dot(rot(s.q, {0, 0, -1}), L.up) < 0) k.pitch = PI - k.pitch;
        k.lean = 0;
        if (level > 8) k.heading = std::atan2(h.ve, h.vn);
        else { const V3 nose = rot(s.q, {std::cos(s.nozzle), 0, -std::sin(s.nozzle)}), x = rot(s.q, {1, 0, 0}), use = std::fabs(dot(x, L.up)) < 0.8 ? x : nose; k.heading = std::atan2(dot(use, L.east), dot(use, L.north)); }
        if (k.phase == OC_HOVER_HOLD && level > 12) begins(s, OC_HOVER_SETTLE);
        k.kept = 0;
        if (k.phase != OC_HOVER_DOWN) k.alt = std::fmax(L.alt, h.ground + 8);
    }
    k.step = s.n;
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
    else holds(s, L, h, throttle);
    return true;
}

// Whether it is the hover that keeps the craft off the ground now, and off the walls: the guard, whose way out is to fly on, would take a craft
// that stands still, or is being set down, for one that falls. Coming to a stand it is so as soon as the drive can stop whatever fall
// there is within the height there is.
bool hoverKeepsClear(const State& s) {
    const HoverState& k = s.hover;
    if (!k.on) return false;
    if (k.phase == OC_HOVER_HOLD || k.phase == OC_HOVER_DOWN) return true;
    if (k.phase != OC_HOVER_SETTLE) return false;
    const Local L = localOf(s);
    const Here h = hereOf(s, L);
    const double spare = 0.8 * (h.most - h.weight), points = std::acos(clampd(dot(rot(s.q, {std::cos(s.nozzle), 0, -std::sin(s.nozzle)}), L.up), -1, 1));
    const double t = std::fmax(0.0, points - 25 * D2R) / (50 * D2R), then = std::fmax(0.0, -h.vu) + 0.7 * h.weight * t;   // s to turn the thrust under it, and the fall it has by then
    return spare > 0 && 0.5 * (std::fmax(0.0, -h.vu) + then) * t + then * then / (2 * spare) + 6 < h.over;
}

void hoverReset(State& s) { s.hover = HoverState{}; }

void hoverWriteOut(const State& s) {
    const HoverState& k = s.hover;
    std::memset(out, 0, sizeof out);
    out[OC_HOVER_ON] = k.on;
    out[OC_HOVER_PHASE] = k.phase;
    out[OC_HOVER_WHY] = k.why;
    const double mass = M_DRY + s.prop, g = MU / dot(s.r, s.r);
    out[OC_HOVER_SPARE] = T_MAX / (mass * g) - 1;
    out[OC_HOVER_LASTS] = s.prop * ISP * G0 / (mass * g);
    if (!k.on) return;
    const Local L = localOf(s);
    const Here h = hereOf(s, L);
    const double c = std::cos(k.heading), n = std::sin(k.heading), v = std::hypot(h.ve, h.vn), t = timeOf(s);
    out[OC_HOVER_HEIGHT] = h.over;
    out[OC_HOVER_VERTICAL] = h.vu - (h.over < 15 ? h.rises : 0);
    out[OC_HOVER_FORWARD] = h.vn * c + h.ve * n;
    out[OC_HOVER_RIGHT] = h.ve * c - h.vn * n;
    // where it will come to a stand, about: it brakes at a third of g and more the faster it goes
    V3 spot = h.place;
    if (k.kept) spot = k.spot;
    else if (v > 0.5) spot = h.place + earthFixed(L.east * (h.ve / v) + L.north * (h.vn / v), t) * (v * v / (2 * (3.5 + 0.09 * v)));
    if (k.kept) { const V3 off = k.spot - h.place, up = unit(h.place); out[OC_HOVER_OFF_M] = norm(off - up * dot(off, up)); }
    const V3 at = sitePos(earthFixed(spot, -t), t);
    out[OC_HOVER_SPOT_E] = at.x;
    out[OC_HOVER_SPOT_N] = at.y;
    out[OC_HOVER_SPOT_U] = at.z - (norm(spot) - RE - surface(spot, t));
    out[OC_HOVER_NEAR] = k.slowed;
    HoverState asks = k;
    out[OC_HOVER_LEVER] = k.phase == OC_HOVER_HOLD || k.phase == OC_HOVER_DOWN ? leverAsks(asks) : 0;
}

void hoverHash(const State& s, unsigned& h) {
    const HoverState& k = s.hover;
    if (!k.on) return;
    const double v[] = {(double)k.on, (double)k.phase, (double)k.why, (double)k.side, (double)k.kept, (double)k.keptAlt, (double)k.leverSeen, (double)k.slowed, (double)k.step, (double)k.since,
                        k.spot.x, k.spot.y, k.spot.z, k.alt, k.heading, k.pitch, k.lean, k.windE, k.windN, k.lever};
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
    const bool was = k.on;
    if (!was) k = HoverState{};
    k.on = 1;
    k.side = L.roll < 0 ? -1 : 1;
    k.lever = hands.throttle;
    k.leverSeen = 0;
    k.step = was ? k.step : -1;
    k.kept = k.keptAlt = 0;
    k.windE = k.windN = 0;
    k.alt = std::fmax(L.alt, h.ground + (s.onGround ? 0 : 12));
    begins(s, s.onGround ? OC_HOVER_DOWN : L.qbar > REAR_Q ? OC_HOVER_TURN : L.qbar > REAR_LEAST_Q && L.alt - h.ground > REAR_ROOM - 10 ? OC_HOVER_REAR : OC_HOVER_SETTLE);
    writeOut();
    return 1;
}

const double* oc_hover_out(void) { return oc::out; }
int oc_hover_out_len(void) { return OC_HOVER_COUNT; }

}   // extern "C"
