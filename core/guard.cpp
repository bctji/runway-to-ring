// guard.cpp — see orbit_guard.h: the craft is not let into the ground while a person flies it. One recovery, a fast model of
// the craft to look ahead with, and the decision, once a step, whether the pilot's step may stand. Every number is chosen,
// unless it says it was measured; the recovery's were found by flying it from thousands of upsets and keeping what lost the
// least height (test/test_guard.cpp holds what they came to). MIT.

#include "internal.h"

#include <cmath>
#include <cstring>

namespace oc {

// The ground: how high it stands over the sphere at a place, Earth-fixed. Today the core's Earth is smooth. The guard asks
// here and nowhere else, at each place its look ahead comes to, so that hills need no change below this line.
double groundHeight(V3) { return 0; }

namespace {

double out[OC_GUARD_COUNT];

double grab(double x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

// ---- chosen: the recovery -----------------------------------------------------------------------

const double LOAD = OC_GUARD_LOAD_G;             // g: the most it asks of the wing
const double ATTACK = 33 * D2R;                  // the most attack: a slender delta's lift ends a degree further on
const double GAIN = 10.0;                        // 1/s: how fast the rates follow what is asked
const double K_ROLL = 5.0, ROLL_MOST = 260 * D2R;    // the lift turned upright: 1/s, and no faster
const double K_PULL = 7.0, PITCH_MOST = 90 * D2R;    // the attack taken up
const double K_SLIP = 0.3;                       // the nose brought back into the wind
const double STOPS = 0.9;                        // of the turning the craft has, what a turn may count on to stop itself
const double OPENS = -0.35, OPEN = 0.2;          // the cosine of the lift's lean off upright: the pull begins at the first and is whole at the second
const double CARRY = 60 * D2R;                   // the swivel's part in the pull: all of it while the wing gives CARRY_ALL g or less,
const double CARRY_ALL = 3.0, CARRY_NONE = LOAD; // none once it gives all the craft may bear
const double SHUT = 1.2, SHUT_PATH = -0.25;      // the drive shut diving steeper than this sine at over this many times the speed the wing needs for LOAD
const double WING = 1.0;                         // g: what the wing must be able to give for its law to fly; else the drive's
const double WING_FLIES = 1.7;                   // g: and to be given back to a pilot
const double STAND = 24 * D2R, K_STAND = 3.0, STAND_RATE = 80 * D2R;   // on the drive: the nose this far up, the swivel for the rest
const double EASE = 5.0;                         // 1/s: how the sink is taken off at the bottom, so that the pull goes as softly as it came hard
const double CLIMB = 0.06, CLIMB_LEAST = 2.5, CLIMB_MOST = 14;   // the climb it leaves the craft in: this much of its speed, m/s
const double NUDGE = RCS_ACC;                    // m/s2: the small thrusters, straight up

// ---- chosen: the steps of the look ahead ---------------------------------------------------------

const double BEND = 0.10;                        // rad: how far the craft or its path may turn in one
const double STEP_LEAST = 0.05, STEP_MOST = 0.3; // s
const double REACH = 18.1;                       // m: no part of the craft is further from its centre of mass

// ---- chosen: what it keeps, and when it looks ---------------------------------------------------

const double KEEP = 3.0, KEEP_OF_LOST = 0.03;    // m between the ground and the craft, and this much more of the height a recovery takes
const int ALONE_MOST = 30;                       // steps: the longest it goes without a look within reach of the ground, and the longest usedUp was measured over
const double TOP = 45000;                        // m: above it there is no air to pull on, and nothing near to hit

// ---- the craft, where it may not touch ----------------------------------------------------------
// The outermost points of its drawing (deck.cpp's hard points, the ones that can be lowest): the probe, the nose, the belly,
// the bells, the wingtips, the fins, the canopy and the back.
const V3 BODY[] = {{18, 0, 0}, {15.5, 0, 0.5}, {9, 0, 1.25}, {-12, 0, 1.25}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}, {-14, -9, 0.6}, {-14, 9, 0.6},
                   {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}, {10.6, 0, -1.7}, {-2, 0, -2.1}};
const double TAIL = 17.8, TAIL_DOWN = 1.05;      // m: the bells' mouths, behind the centre of mass and under it

double lowest(V3 up) {   // m, the lowest of them against the centre of mass, for up in the body's axes
    double least = 0;
    for (const V3& p : BODY) least = std::fmin(least, dot(p, up));
    return least;
}

// ---- the air, by a table ------------------------------------------------------------------------
// The standard atmosphere costs more than all the rest of a look ahead. Its density and speed of sound every 100 m, and the
// straight line between, are within 2 parts in 100,000 of it.

struct AirTable {
    enum { N = 460 };
    double rho[N], sound[N];
    AirTable() { for (int i = 0; i < N; ++i) { const Air a = atmosphere(100.0 * i); rho[i] = a.rho; sound[i] = a.sound; } }
};
const AirTable TABLE;

// ---- the model ----------------------------------------------------------------------------------
// The craft as six degrees of freedom over level ground, in axes that stand still under it: x east, y north, z up. The
// ground is a plane for as long as a recovery lasts; the Earth's curve, left out, only drops it away. The mass stays what it is.

struct Ride {
    V3 at;               // m from where the look began, but z over the sphere
    V3 v;                // m/s over the ground
    Q q;                 // body to level
    V3 w;                // rad/s, body
    double thr, nozzle;
    double left;         // s of full throttle in the tank
};

struct Sky {             // what stays the same while it looks
    V3 wind;             // the air's way over the ground
    double weight;       // m/s2 down: gravity, less what the way round the Earth takes off it
    double mass;         // kg
    V3 place, east, north;   // where the look began, Earth-fixed, for the ground
};

double drive(const Ride& b) { return b.left > 0 ? b.thr * T_MAX : 0; }   // N

struct Feel {            // what the craft feels at one place
    V3 through, up;      // its way through the air, and up, body axes
    double tas, qS, mach;
    double s, c, slip;   // the attack's sine and cosine, and the slip
    V3 force;            // N: the air's, body axes
    V3 least, most;      // rad/s2: how it could be turned about each axis, with the air's own push and the spin's in it
    V3 leave;            // N m: that push and the spin's, which a torque has to make good
    double wing;         // g the wing could give at ATTACK
};

double pushAt(double s, double mach) {   // the wing's push square to itself, by its coefficient, at an attack of this sine
    const double k = grab((mach - 1.5) / 3.5), as = std::fabs(s);
    return (1 - k) * (KP_LIFT * s * std::sqrt(1 - s * s) + KV_LIFT * s * as) + k * 2 * s * as;
}

double sineFor(double cn, double mach, double most) {   // and the other way about
    const double k = grab((mach - 1.5) / 3.5), kv = KV_LIFT * (1 - k) + 2 * k;
    double kp = KP_LIFT * (1 - k), s = 0;
    for (int i = 0; i < 3; ++i) {
        s = (-kp + std::sqrt(kp * kp + 4 * kv * std::fmax(cn, 0.0))) / (2 * kv);
        if (s >= most) return most;
        kp = KP_LIFT * (1 - k) * std::sqrt(1 - s * s);
    }
    return s;
}

Feel feel(const Ride& b, const Sky& a) {
    Feel f;
    const double h = clampd(b.at.z * 0.01, 0, AirTable::N - 1.001);
    const int i = (int)h;
    const double part = h - i, rho = TABLE.rho[i] + (TABLE.rho[i + 1] - TABLE.rho[i]) * part, sound = TABLE.sound[i] + (TABLE.sound[i + 1] - TABLE.sound[i]) * part;
    const V3 vb = irot(b.q, b.v - a.wind);
    f.up = irot(b.q, V3{0, 0, 1});
    f.tas = std::fmax(norm(vb), 1e-3);
    f.through = vb * (1 / f.tas);
    f.qS = 0.5 * rho * f.tas * f.tas * S_REF;
    f.mach = f.tas / sound;
    const double flat = std::fmax(std::sqrt(vb.x * vb.x + vb.z * vb.z), 1e-6);
    f.s = vb.z / flat;
    f.c = vb.x / flat;
    f.slip = std::asin(clampd(f.through.y, -1, 1));
    // The force model's own expressions (orbit_core.cpp: liftDrag, airMoment), without their sines and cosines: with n the
    // push square to the wing, the lift is its cosine part and the drag it brings its sine part.
    const double k = grab((f.mach - 1.5) / 3.5), as = std::fabs(f.s), per = 1 / (2 * f.tas);
    const double n = (1 - k) * (KP_LIFT * f.s * std::fabs(f.c) + KV_LIFT * f.s * as) + k * 2 * f.s * as;
    f.force = (f.through * (-cd0(f.mach) - std::fabs(n * f.s)) + V3{f.s, 0, -f.c} * (n * f.c) + V3{0, CY_BETA * f.slip, 0}) * f.qS;
    const V3 air{f.qS * SPAN * (CL_BETA * f.slip + CL_P * b.w.x * SPAN * per), f.qS * CHORD * (CM_ALPHA * f.s + CM_Q * b.w.y * CHORD * per),
                 f.qS * SPAN * (CN_BETA * f.slip + CN_R * b.w.z * SPAN * per)};
    const double jet = b.thr * std::sin(b.nozzle), tvc = TVC_ANG * b.thr;   // rateLoop's limits
    const V3 can{f.qS * SPAN * CL_CTRL + IXX * (RCS_ANG[0] + ROLL_POST_ANG * jet), f.qS * CHORD * CM_CTRL + IYY * (RCS_ANG[1] + tvc + LIFT_JET_ANG * jet),
                 f.qS * SPAN * CN_CTRL + IZZ * (RCS_ANG[2] + tvc)};
    f.leave = cross(b.w, V3{IXX * b.w.x, IYY * b.w.y, IZZ * b.w.z}) - air;
    f.least = {(-can.x - f.leave.x) / IXX, (-can.y - f.leave.y) / IYY, (-can.z - f.leave.z) / IZZ};
    f.most = {(can.x - f.leave.x) / IXX, (can.y - f.leave.y) / IYY, (can.z - f.leave.z) / IZZ};
    f.wing = f.qS * pushAt(std::sin(ATTACK), f.mach) / (a.mass * G0);
    return f;
}

// ---- the recovery -------------------------------------------------------------------------------

struct Ask { V3 w; double throttle, nozzle; int doing; V3 way; };   // rates, the drive, what it is about, and the way it bends the path, body axes

// 1 - e^-x, near enough for a lag: within 0.02 of it up to 4 and right at both ends.
double gone(double x) { return 1 - 1 / (1 + x * (1 + x * (0.5 + x * (1.0 / 6 + x / 24)))); }

// A rate that closes an angle: as steep as its gain near the end, and never faster than can still be stopped. The gain is what
// is left of it over a step of `time`, so that the model's long steps close as much of the angle as the core's short ones.
double toward(double angle, double gain, double most, double stops) {
    const double off = std::fabs(angle);
    return std::copysign(std::fmin(std::fmin(gain * off, std::sqrt(2 * STOPS * std::fmax(stops, 0.03) * off)), most), angle);
}

// The wing's: the lift turned about the way the craft goes until it points up, by the shorter side, and the pull taken up as
// it comes round; all the wing, the structure and the swivelled drive give, until the sink is nearly gone. Straight down there is no
// up to turn to and any way out is as good: there the lift stays where it is.
Ask pullOut(const Ride& b, const Sky& a, const Feel& f, double over, double time) {
    Ask k;
    const V3 way = f.through, lift{f.s, 0, -f.c};
    const double climbs = dot(f.up, way);
    const V3 across = f.up - way * climbs;
    const V3 want = unit(across + lift * (0.12 * (1 - norm(across))));
    const double upright = dot(lift, want), lean = std::atan2(dot(cross(lift, want), way), upright);
    const double roll = toward(lean, gone(K_ROLL * time) / time, ROLL_MOST, std::fmin(f.most.x, -f.least.x));

    const V3 all = (f.force + thrustAxis(b.nozzle) * drive(b)) * (1 / a.mass) - f.up * a.weight;
    const double climb = clampd(CLIMB * f.tas, CLIMB_LEAST, CLIMB_MOST);
    const double pull = clampd(a.weight * std::sqrt(std::fmax(0.0, 1 - climbs * climbs)) + EASE * (climb - b.v.z), 0, LOAD * G0);
    const double sine = sineFor(pull * a.mass / f.qS, f.mach, std::sin(ATTACK)) * grab((upright - OPENS) / (OPEN - OPENS));
    const double cosine = std::sqrt(1 - sine * sine);
    double more = std::atan2(sine * f.c - cosine * f.s, cosine * f.c + sine * f.s);   // attack still to take up
    if (over < 25 && upright > 0.7) {   // near the ground the nose goes no higher than the tail has room for
        const double nose = f.up.x, room = clampd((over - TAIL_DOWN - 0.6 * KEEP) / TAIL, 0.05, 1);
        more = std::fmin(more, (room - nose) / std::sqrt(std::fmax(0.1, 1 - nose * nose)));
    }
    const double pitch = clampd(toward(more, gone(K_PULL * time) / time, PITCH_MOST, more > 0 ? -f.least.y : f.most.y) + dot(all, lift) / f.tas, -PITCH_MOST, PITCH_MOST);
    k.w = way * roll + V3{0, pitch, K_SLIP * f.slip};
    k.throttle = f.wing > LOAD * SHUT * SHUT && climbs < SHUT_PATH ? 0 : 1;
    k.nozzle = upright > 0.3 ? CARRY * grab((CARRY_NONE - f.wing) / (CARRY_NONE - CARRY_ALL)) : 0;
    k.doing = std::fabs(lean) > 0.35 ? OC_GUARD_DO_ROLL : b.v.z < 0 ? OC_GUARD_DO_PULL : OC_GUARD_DO_EASE;
    k.way = want;
    return k;
}

// The drive's: too slow for the wing, the craft stands on its thrust. Wings level, the nose STAND over the horizon on the
// heading that is the least turn away, and the swivel pointing the thrust straight up from there; once that has stopped the
// sink, only as much of it up as keeps a climb, and the rest ahead, for the speed the wing needs to have the craft again.
Ask standUp(const Ride& b, const Sky& a, const Feel& f, double time) {
    Ask k;
    const V3 u = f.up;
    const double c = std::cos(STAND), s = std::sin(STAND);
    const V3 x = V3{1, 0, 0} - u * u.x, y = V3{0, 1, 0} - u * u.y, z = V3{0, 0, 1} - u * u.z;   // the body's axes on the level
    V3 ahead = x * c + z * s + cross(y, u);
    if (norm(ahead) < 1e-3) ahead = std::fabs(u.x) > 0.7 ? z : x;
    ahead = unit(ahead);
    const V3 nose = ahead * c + u * s, right = cross(ahead, u);
    Q turn = fromAxes(nose, right, cross(nose, right));
    if (turn.w < 0) turn = {-turn.w, -turn.x, -turn.y, -turn.z};
    const V3 axis{turn.x, turn.y, turn.z};
    const double sine = norm(axis), angle = 2 * std::atan2(sine, turn.w);
    const double stops = std::fmin(std::fmin(f.most.y, -f.least.y), std::fmin(f.most.z, -f.least.z));
    k.w = sine > 1e-9 ? axis * (toward(angle, gone(K_STAND * time) / time, STAND_RATE, stops) / sine) : V3{0, 0, 0};
    k.throttle = 1;
    const double straight = std::atan2(-u.z, u.x), plane = std::sqrt(u.x * u.x + u.z * u.z);   // the swivel that points the thrust straight up
    const double lacks = a.weight + 1.5 * (CLIMB_MOST - b.v.z) - dot(f.force, u) / a.mass, gives = drive(b) * plane / a.mass;
    k.nozzle = plane > 0.3 && straight > 0 ? clampd(straight - std::acos(clampd(lacks / std::fmax(gives, 1.0), 0, 1)), 0, NOZZLE_MAX) : 0;
    k.doing = OC_GUARD_DO_STAND;
    k.way = u;
    return k;
}

Ask recovery(const Ride& b, const Sky& a, const Feel& f, double over, double time) {   // over: m, the centre of mass over the ground; time: s, how long the ask will stand
    return f.wing > WING && f.through.x > 0.5 ? pullOut(b, a, f, over, time) : standUp(b, a, f, time);
}

// ---- the look ahead -----------------------------------------------------------------------------

double groundUnder(const Ride& b, const Sky& a) { return groundHeight(a.place + a.east * b.at.x + a.north * b.at.y); }

V3 speedsUp(const Ride& b, const Sky& a, const Feel& f) {   // m/s2, level axes
    const V3 push = f.force + (b.nozzle != 0 ? thrustAxis(b.nozzle) * drive(b) : V3{drive(b), 0, 0});
    return rot(b.q, push * (1 / a.mass)) + V3{0, 0, NUDGE - a.weight};
}

// The rates a time on, toward what is asked as the loop takes them there, or as fast as the craft can turn; and into mean
// what they were on the way.
double follow(double w, double asked, double least, double most, double time, double part, double* mean) {
    const double off = asked - w, by = off * part;
    if (by > most * time || by < least * time) {
        const double held = clampd(by, least * time, most * time);
        *mean = w + held / 2;
        return w + held;
    }
    *mean = asked - off * part / (GAIN * time);
    return w + by;
}
V3 turned(V3 w, const Ask& k, const Feel& f, double time, V3* mean) {
    const double part = gone(GAIN * time);
    return {follow(w.x, k.w.x, f.least.x, f.most.x, time, part, &mean->x), follow(w.y, k.w.y, f.least.y, f.most.y, time, part, &mean->y),
            follow(w.z, k.w.z, f.least.z, f.most.z, time, part, &mean->z)};
}

void driven(Ride& b, const Ask& k, double time) {
    b.thr += (k.throttle - b.thr) * gone(time / 0.39);   // 0.4 s of lag, taken in the core's steps
    b.nozzle += clampd(k.nozzle - b.nozzle, -NOZZLE_RATE * time, NOZZLE_RATE * time);
}

Q spun(Q q, V3 w, double time) { return qunit(qmul(q, Q{1, w.x * time / 2, w.y * time / 2, w.z * time / 2})); }

// How the craft flies where a look begins, which says how fast hands can use up the clearance there (leftAlone).
enum { CALM, FAST, SLOW };
struct Look { double high, low; int kind; };   // m: the clearance where it begins, and the least the recovery leaves

int kindOf(const Ride& b, const Feel& f) {
    if (f.wing < 1.5 || f.through.x < 0.5) return SLOW;
    const bool upright = f.up.z < -0.7 && std::fabs(b.w.x) < 0.9 && b.w.y > -0.3 && std::fabs(f.slip) < 0.2, attached = f.s > -0.09 && f.c > 0.8;
    return upright && attached && dot(f.up, f.through) > -0.12 ? CALM : FAST;
}

// The recovery flown by the model from b: the least clearance it leaves between the ground and any part of the craft. Each
// step takes the forces once, in its middle, which it reaches on the last step's own: short steps while the craft turns,
// long ones in the steady pull.
Look lookAhead(Ride b, const Sky& a) {
    double over = b.at.z - groundUnder(b, a);
    const Feel start = feel(b, a);
    const double high = over + lowest(start.up);
    double low = high;
    Ask k = recovery(b, a, start, over, OC_DT);
    V3 acc = speedsUp(b, a, start), mean;
    V3 turn = (turned(b.w, k, start, OC_DT, &mean) - b.w) * (1 / OC_DT);
    const int kind = kindOf(b, start);
    double swift = start.tas;
    for (int n = 0; n < 500; ++n) {
        // over the worst once it climbs, with nothing left to turn and the wing, or the drive, holding it there
        if (b.v.z > 1 && acc.z > 0 && (k.doing == OC_GUARD_DO_EASE || (k.doing == OC_GUARD_DO_STAND && b.v.z > CLIMB_LEAST))) break;
        const double dt = clampd(BEND / (norm(b.w) + norm(k.w - b.w) + norm(acc) / swift), STEP_LEAST, STEP_MOST), half = dt / 2;
        Ride m = b;
        m.v = b.v + acc * half;
        m.at = b.at + (b.v + m.v) * (half / 2);
        m.w = b.w + turn * half;
        m.q = spun(b.q, (b.w + m.w) * 0.5, half);
        driven(m, k, half);
        const Feel f = feel(m, a);
        k = recovery(m, a, f, over, dt);
        acc = speedsUp(m, a, f);
        swift = f.tas;
        const V3 w = turned(b.w, k, f, dt, &mean), v = b.v + acc * dt;
        turn = (w - b.w) * (1 / dt);
        b.at = b.at + (b.v + v) * half;
        b.v = v;
        b.q = spun(b.q, mean, dt);
        b.w = w;
        driven(b, k, dt);
        b.left -= b.thr * dt;
        over = b.at.z - groundUnder(b, a);
        if (over - REACH < low) low = std::fmin(low, over + lowest(irot(b.q, V3{0, 0, 1})));
        if (low < -100) break;   // no need to know how far under
    }
    return {high, low, kind};
}

// ---- from the state -----------------------------------------------------------------------------

Sky skyOf(const State& s, const Local& L) {
    Sky a;
    const V3 over = s.v - cross(V3{0, 0, WE}, s.r), wind = over - rot(s.q, L.vAirBody);
    const auto level = [&](V3 x) { return V3{dot(x, L.east), dot(x, L.north), dot(x, L.up)}; };
    a.wind = level(wind);
    const double r = norm(s.r);
    a.weight = MU / (r * r) - (dot(s.v, s.v) - L.vs * L.vs) / r;
    a.mass = M_DRY + s.prop;
    const double th = WE * timeOf(s), c = std::cos(th), n = std::sin(th);
    const auto earth = [&](V3 x) { return V3{c * x.x + n * x.y, -n * x.x + c * x.y, x.z}; };
    a.place = earth(s.r);
    a.east = earth(L.east);
    a.north = earth(L.north);
    return a;
}

Ride rideOf(const State& s, const Local& L) {
    Ride b;
    const auto level = [&](V3 x) { return V3{dot(x, L.east), dot(x, L.north), dot(x, L.up)}; };
    b.at = {0, 0, L.alt};
    b.v = level(s.v - cross(V3{0, 0, WE}, s.r));
    b.q = fromAxes(level(rot(s.q, {1, 0, 0})), level(rot(s.q, {0, 1, 0})), level(rot(s.q, {0, 0, 1})));
    b.w = s.w;
    b.thr = s.thr;
    b.nozzle = s.nozzle;
    b.left = s.prop * (ISP * G0 / T_MAX);
    return b;
}

// ---- who flies ----------------------------------------------------------------------------------

int silentFor(const State& s, const Local& L) {
    if (s.crashed || s.dock.held) return OC_GUARD_NO_WRECK;
    if (s.autoMode != OC_AUTO_OFF) return OC_GUARD_NO_CREW;
    if (s.onGround || s.deck.onDeck) return OC_GUARD_NO_GROUND;
    if (s.sas == OC_SAS_DECK && s.deck.armed) return OC_GUARD_NO_DECK;
    if (L.alt > TOP) return OC_GUARD_NO_HIGH;
    return OC_GUARD_NO_NONE;
}

// More height than a recovery can take from here, whatever the attitude: above it there is no need to look at all.
double worstLoss(const Local& L) { return 500 + 1.2 * L.tas + L.tas * L.tas / 70; }

// How many steps the hands may be left alone with this much clearance to spare: the most they can use up in a time t, measured
// over flights thrown about from every kind of state (test_guard.cpp, the_hands_take_no_more). Shallow and upright it is the
// sink and a little; at speed the way lost can turn as fast as the craft can fall; slow, one look can differ from the next by
// tens of metres, for there a hair decides which way round the recovery goes.
double usedUp(double t, int kind, const Local& L) {   // m
    if (kind == CALM) {
        const double quick = std::fmax(1.0, L.tas / 200);
        return 2.5 + (std::fmax(0.0, -L.vs) + (25 + 60 * t) * quick) * t;
    }
    return kind == FAST ? 15 + (2.3 * L.tas + 60) * t : 50 + 380 * t;
}

long long leftAlone(double spare, int kind, const Local& L) {
    int n = 0;
    for (int by = 32; by > 0; by /= 2)
        if (n + by <= ALONE_MOST && usedUp((n + by) * OC_DT, kind, L) < spare) n += by;
    return n;
}

// The clearance to keep, by the height a recovery takes: the more it takes, the more wrong the model can be about it.
double keepOf(const Look& l) { return KEEP + KEEP_OF_LOST * (l.high - l.low); }

void take(State& s) {
    GuardState& k = s.guard;
    k.flying = 1;
    ++k.saves;
    k.since = s.n;
    k.load = 0;
}

void giveBack(State& s, const Local& L) {
    GuardState& k = s.guard;
    k.flying = 0;
    k.doing = OC_GUARD_DO_NONE;
    k.since = s.n;
    k.next = 0;
    k.hopeless = 0;
    // The pilot's own law holds a pitch and a bank: from here on, those the craft is about to have, so that it is asked at
    // first for the very rates it is turning at, and nothing jumps.
    s.thetaT = L.pitch;
    s.phiT = L.roll;
    s.atmoLaw = 0;
    s.holdValid = 0;
}

// The craft is safe to give back once it climbs, the right way up and fast enough to fly on its wing, and the pull has gone out
// of it.
bool recovered(const State& s, const Local& L, const Feel& f, const Ask& k) {
    return L.vs > 1.5 && k.doing == OC_GUARD_DO_EASE && f.wing > WING_FLIES && norm(s.w) < 0.35;
}

}   // namespace

double guardLook(const State& s) {
    const Local L = localOf(s);
    return lookAhead(rideOf(s, L), skyOf(s, L)).low;
}

int guardFly(State& s, const Local& L, double* throttle) {
    const Ride b = rideOf(s, L);
    const Sky a = skyOf(s, L);
    const Feel f = feel(b, a);
    const Ask k = recovery(b, a, f, b.at.z - groundUnder(b, a), OC_DT);
    s.gear = hands.gearDown || (s.gear && (s.onGround || s.deck.onDeck)) ? 1 : 0;
    s.brake = clampd(hands.brake, 0, 1);
    s.steer = 0;
    // rateLoop's inversion with the guard's own gain, inside the same limits
    const V3 dw{clampd(GAIN * (k.w.x - s.w.x), f.least.x, f.most.x), clampd(GAIN * (k.w.y - s.w.y), f.least.y, f.most.y), clampd(GAIN * (k.w.z - s.w.z), f.least.z, f.most.z)};
    s.torque = V3{IXX * dw.x, IYY * dw.y, IZZ * dw.z} + f.leave;
    s.rcs = f.up * NUDGE;
    s.nozzleCmd = k.nozzle;
    *throttle = k.throttle;
    s.guard.doing = k.doing;
    s.guard.load = std::fmax(s.guard.load, -f.force.z / (a.mass * G0));
    return recovered(s, L, f, k) ? 1 : 0;
}

void guardPilot(State& s, const Local& L, double* throttle) {
    GuardState& k = s.guard;
    k.silent = silentFor(s, L);
    if (k.silent) {
        if (k.flying) giveBack(s, L);
        k.next = 0;
        pilot(s, L, throttle);
        return;
    }
    if (k.flying) {
        const State was = s;
        if (!guardFly(s, L, throttle)) return;
        s = was;
        giveBack(s, L);
    }
    if (s.n < k.next) { pilot(s, L, throttle); return; }
    const Ride b = rideOf(s, L);
    const Sky a = skyOf(s, L);
    const double over = b.at.z - groundUnder(b, a), spare = over - worstLoss(L);
    if (spare > 0) {   // out of reach, for two seconds at the most: in those, falling under full thrust, it can come back in by no more than this
        k.low = over;
        k.keep = KEEP;
        k.hopeless = 0;
        k.next = s.n + 1 + (long long)(2 * grab(spare / (4 * L.tas + 210)) / OC_DT);
        pilot(s, L, throttle);
        return;
    }
    const Look now = lookAhead(b, a);
    k.low = now.low;
    k.keep = std::fmin(now.high, keepOf(now));   // a craft lower than that already, climbing away or let down by a careful hand, is only kept from going lower
    k.hopeless = 0;
    const long long alone = leftAlone(now.low - k.keep, now.kind, L);
    if (alone > 0) {   // far enough: whatever the hands do, the recovery still works when it looks again
        k.next = s.n + alone;
        pilot(s, L, throttle);
        return;
    }
    // Near enough that this very step may be the one too many. So it is flown, on a copy, and looked at from where it leads.
    const State was = s;
    pilot(s, L, throttle);
    State then = s;
    driveFollows(then, *throttle);
    integrate(then);
    ++then.n;
    const Local M = localOf(then);
    const Look next = lookAhead(rideOf(then, M), skyOf(then, M));
    if (next.low >= std::fmin(now.high, keepOf(next))) return;
    s = was;
    k.hopeless = now.low < 0;
    take(s);
    guardFly(s, L, throttle);
}

void guardReset(State& s) { s.guard = GuardState{}; }

void guardWriteOut(const State& s) {
    const GuardState& k = s.guard;
    std::memset(out, 0, sizeof out);
    out[OC_GUARD_ON] = k.on;
    if (!k.on) return;
    const Local L = localOf(s);
    out[OC_GUARD_FLYING] = k.flying;
    out[OC_GUARD_DOING] = k.doing;
    out[OC_GUARD_SILENT] = silentFor(s, L);
    out[OC_GUARD_LOW_M] = k.low;
    out[OC_GUARD_KEEP_M] = k.keep;
    out[OC_GUARD_LEFT] = OC_GUARD_LEFT_MOST;
    out[OC_GUARD_LOAD] = k.load;
    out[OC_GUARD_SAVES] = k.saves;
    out[OC_GUARD_SINCE] = (s.n - k.since) * OC_DT;
    out[OC_GUARD_HOPELESS] = k.hopeless;
}

void guardHash(const State& s, unsigned& h) {
    const GuardState& k = s.guard;
    if (!k.on) return;
    const double v[] = {(double)k.on, (double)k.flying, (double)k.doing, (double)k.silent, (double)k.hopeless, (double)k.saves, (double)k.next, (double)k.since, k.low, k.keep, k.load};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
}

}   // namespace oc

extern "C" {

void oc_guard(int on) {
    const int was = oc::g.guard.on;
    if (was == (on ? 1 : 0)) return;
    oc::g.guard = oc::GuardState{};
    oc::g.guard.on = on ? 1 : 0;
    oc::writeOut();
}

const double* oc_guard_out(void) { return oc::out; }
int oc_guard_out_len(void) { return OC_GUARD_COUNT; }

}   // extern "C"
