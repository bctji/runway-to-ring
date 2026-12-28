// guard.cpp — see orbit_guard.h: the craft is not let into the ground, whoever flies it. One recovery, a fast model of
// the craft to look ahead with, and the decision, once a step, whether the pilot's step may stand. Every number is chosen,
// unless it says it was measured; the recovery's were found by flying it from thousands of upsets and keeping what lost the
// least height (test/test_guard.cpp holds what they came to). MIT.

#include "tv_internal.h"
#include "touchdown17.h"
#include "skyline.h"
#include "orbit_hover.h"

#include <cmath>
#include <cstring>
#include <initializer_list>

namespace oc {

long long guardLooks = 0, guardSteps = 0;

namespace {

double out[OC_GUARD_COUNT];

double grab(double x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

// ---- chosen: the recovery -----------------------------------------------------------------------

const double LOAD = OC_GUARD_LOAD_G;             // g: the most it asks of the wing
const double ATTACK = 33 * D2R;                  // the most attack: a slender delta's lift ends a degree further on
const double GAIN = 10.0;                        // 1/s: how fast the rates follow what is asked
const double K_ROLL = 5.0, ROLL_MOST = 260 * D2R, ROLL_LEAST = 45 * D2R;    // the lift turned upright: 1/s, and no faster; nor slower for fear of tumbling
const double K_PULL = 7.0, PITCH_MOST = 90 * D2R;    // the attack taken up
const double K_SLIP = 0.6;                       // the nose brought back into the wind
const double STOPS = 0.8;                        // of the turning the craft has, what a turn may count on to stop itself,
const double LATE = 0.12;                        // s: this much late, for the bells have to swing over first
const double CARRIED_MOST = 2.0;                 // rad: and the furthest it reckons a turn to carry on
const double BELLS_ROLL = 0.5;                   // of the roll the bells could give, what it counts on: the pitch and the yaw have them first
const double OPENS = -0.35, OPEN = 0.2;          // the cosine of the lift's lean off upright: the pull begins at the first and is whole at the second
const double CARRY = 60 * D2R;                   // the swivel's part in the pull: all of it while the wing gives CARRY_ALL g or less,
const double CARRY_ALL = 3.0, CARRY_NONE = LOAD; // none once it gives all the craft may bear
const double CLIMB_OVER = 6;                     // m/s faster up than it need be, at which the swivel is let go
const double SHUT = 1.2, SHUT_PATH = -0.25;      // the drive shut diving steeper than this sine at over this many times the speed the wing needs for LOAD
// Slow or sideways there are two ways out, by the wing and on the drive, and which has the craft first can be all the
// difference. So there are several to try, the next only where the one before does not do: g the wing must be able to give for
// its law to have the craft, and whether it has it going sideways or backward too, and turns the nose into the wind first.
// The last is for a craft that falls out of space: broadside to the wind, on the drive, until it comes down no faster than the third number, m/s,
// whatever the wing would give. The wing is asked for LOAD at the most, and to stop three and a half kilometres a second in the thirty of air there
// are takes twenty g: across the wind the air gives that by itself.
// And one for between walls: wings level first and only then the pull (its last two numbers, as OPENS and OPEN), for a pull begun while the craft still rolls
// upright goes sideways, into a wall that the roll by itself would never have touched. (Without it a roll in a street of towers was taken from the
// pilot 33 times in 34, and with nobody taking it none of the 34 touched one: the play-test, 2026-12-24.)
struct Way { double wing; bool inward; double falls, opens, open; };
const Way WAYS[] = {{1.0, true, 1e9, OPENS, OPEN}, {3.0, false, 1e9, OPENS, OPEN}, {0.4, true, 1e9, OPENS, OPEN}, {1.0, true, 250, OPENS, OPEN}, {1.0, true, 1e9, 0.80, 0.97},
                    {1.0, true, 1e9, OPENS, OPEN}, {1.0, true, 1e9, OPENS, OPEN}};
const int ACROSS = 3, LEVEL_FIRST = 4, UNDER = 5, ALONG = 6;
const double FROM_SPACE = 1500;                  // m/s of sink from which it may go broadside at all: low down, at a thousand, what that promises changes by thirty metres from one
                                                 // step to the next, and chosen for a lucky look it lost craft that a plain pull would have saved
// UNDER is by the first's law, where a bridge hangs over the way or a deck on legs, and over it there is no going any more: on under it, no higher than
// that leaves room for, and only then up. Without it nobody the guard watches could fly under a bridge.
const double HEADROOM = 13, UNDER_FROM = 2 * 21;   // m of its centre of mass under such a thing, at the least; and over the ground, from where on it climbs no nearer to that
// And ALONG, in a valley whose way it knows (the Range's): on along it, round its bends, over the water. Without it whoever flew low through the gorge was taken
// out over its walls, for at two hundred metres a second there is nearly always a wall ahead that cannot be gone over any more. It counts as a way out if
// it is one for ALONG_FOR seconds, and flies at a speed that all of the bends can be flown at.
const double ALONG_FOR = 7, ALONG_SPEED = 170;   // s, m/s
const double ALONG_DOUBT = 8;                    // m: no more than this of its clearance is not counted on, for it is flown back to its line wherever the model was wrong
const double LEAN_LEAST = 0.2, NOSE_LEAVES = 8 * D2R;   // rad: how far ahead of straight up the thrust leans at the least while the craft climbs on it; and the pitch it goes ahead at
const double BELLS_LIT = 0.3;                    // of the lever: the drive open enough for hands to turn the craft on it
const double WING_FLIES = 1.7;                   // g: what the wing must be able to give for the craft to go back to a pilot
const double WING_GLIDES = 1.8;                  // g: and for its law to fly with no drive to help it
const double K_STAND = 3.0, STAND_RATE = 100 * D2R;   // on the drive: the thrust turned up, 1/s, and no faster
const double CARRY_MOST = 60 * D2R;              // and the furthest the swivel goes: past it the bells no longer turn the craft (tv.cpp)
const double EASE = 1.6, EASE_LEAST = 1.2, EASE_MOST = 5.0;   // 1/s: how the climb is brought to what it should be, by the root of the pitching the craft has: faster than the nose can follow, it hunts
const double CLIMB = 0.06, CLIMB_LEAST = 2.5, CLIMB_MOST = 14;   // the climb it leaves the craft in: this much of its speed, m/s
const double NUDGE = RCS_ACC;                    // m/s2: the small thrusters, straight up
// A craft it has saved and nobody takes: kept level, on what the lever gives and no slower than the wing could give HOLD_WING g at, until a hand is on the
// stick again or the lever as it stands holds that speed (the drag there made good HOLD_SURE times over). STILL: a stick nearer its middle than this is nobody's.
const double HOLD_WING = 4.0, HOLD_SURE = 1.05, STILL = 0.02;   // g; -; of the stick's way
const double HOLD_OVER = 60, HOLD_CLIMB = 1.0;                 // m over the ground: it climbs to there as after any save, and from there on only so fast, m/s: what is let go level and a hair too slow sinks
const double HOLD_CLEAR = 200;                                 // m: with a tower of a downtown nearer than this, whatever its height, it keeps nothing: the craft is given back as after any save
const double HOLD_SINK = 1.5, HOLD_FALLS = 0.6, HOLD_TURN = 0.1, HOLD_LEAN = 0.985;   // m/s off that, m/s2, rad/s and the cosine of the bank: within these it is level, and carried by its wing

// ---- chosen: a landing --------------------------------------------------------------------------
// What the core's gear bears was measured (test_guard.cpp, what_the_gear_bears): a sink under 8 m/s at the touch, at any crab;
// a wingtip is under the runway past 13 degrees of bank and the bells' mouths past 7.5 of pitch, which break nothing there but
// look it. The pilot may touch as hard as HARD; the guard's own flare is after TOUCH, and good enough up to SOFT.

const double HARD = 6.5, SOFT = 3.0, TOUCH = 1.2;    // m/s of sink at the wheels
const double GENTLE = 1.8, GENTLE_TAIL = -2.0;       // and what the pilot's own hands must promise, m/s and m of the bells, for a flare begun to be given back
const double BRUSH = -1.05, SCRAPE = -2.6, BANKED = 0.21;   // m: the lowest the rest of the craft may be at the touch, and the bells: a heavy rotation pulled hard puts the wings' hind corners 0.4 under and the bells 2.1; and the sine of the most bank, 12 degrees
const double SOFT_GLIDE = 4.5, HOLD_GLIDE = 80, ROOM = 0.6;      // with nothing to burn a harder touch is good enough too, m of height are kept in hand while it is stalled, and this much under the craft for the wheels to come down
const double SPUN = 0.35, ASKEW = 0.35;               // rad/s and rad: turning faster than that as the wheels touch, or going so far sideways, it goes over its wing
const double FLARE = 5.0, FLARE_LEAD = 0.5;          // m/s2: how fast the flare takes the sink off; and s ahead that it is begun, for the nose to come up
const double LAND_SPEED = 160, LAND_PATH = -0.14, LAND_LEAN = 0.8, LAND_CRAB = 0.94;   // m/s; the path's sine; the cosines of the bank and the crab: past these it is a dive, not a landing
const double LAND_WING = 2.3;                        // g the wing could give: about there its throttle keeps the speed in a landing, open under it and shut over
const double GLIDES = 7, GLIDE_PATH = -12 * D2R;     // g the wing could give at the speed it glides at, and its path
const double RESERVE = 15;                           // s of full thrust: the last of the tank, which it does not count on
const double SPENT = 10;                             // g: with nothing to burn and the wing giving less than this, a landing is all that is left
const double LOW_OVER = 12, DOWN_LEAST = 0.8;        // m under the wheels, and m/s: lower than that a landing it has begun goes on down
const double SOFTLY = 1.0;                           // s: and in its last metres the sink falls with the height, a metre a second for each metre over this
const double LAND_BRAKES = 2.5, LAND_COMES = 5, LAND_ROOM = 200;   // m/s2, s, m: how far ahead the ground must be fit to land on: what the brakes take, the way down to it, and a little
const double LAND_LEVEL = 0.03, LAND_ROUGH = 1.0;    // and fit is no steeper than this, rise over run, nor rougher than that, m
const double DIVES = 1.0, GLIDE_FLARE = 8.0;         // rad of path steeper for all of that speed that is missing; and the flare's m/s2 with only the speed to pay for it

const double ROLL_BRAKES = 3.2, ROLL_LAG = 0.4, ROLL_GAINS = 0.5, ROLL_SHORT = 6, ROLL_CREEPS = 0.3;   // on its wheels: m/s2 the brakes are counted on for (measured: 3.6 and more), s before they bite, m/s it may gain in a step, m short of a wall that its nose stops; and m/s under which it is standing
const double TAIL_MOST = -2.7, TAIL_LATE = 0.06;     // m, and s: how low the bells may swing under a craft just off the ground before it has stopped its nose, begun so late; at three metres under it is a wreck
const double ROLL_FAST = 20, ROLL_SKID = 5 * D2R, ROLL_NOSE = -1.0 * D2R, ROLL_TAIL = 2.6;   // m/s, and the skid or the lean, the pitch, and m of tail in the runway, past which a craft on its wheels is going over

// ---- chosen: the steps of the look ahead ---------------------------------------------------------

const double WHOLE_TO = std::cos(ALPHA_BURST), WHOLE_FAST = std::cos(ALPHA_FAST), SLIPS_TO = std::sin(20 * D2R);   // the wing flies whole short of this attack's cosine and this slip's sine (orbit_core.cpp, lostAt)
const double SWING = std::sin(tv::GIMBAL_MAX), SWIFT = tv::GIMBAL_RATE / tv::GIMBAL_MAX;   // the bells at their stops, by the sine; and how many times that they turn in a second
const double BEND = 0.10;                        // rad: how far the craft or its path may turn in one
const double STEP_LEAST = 0.05, STEP_MOST = 0.3, STEP_LAST = 0.03;   // s
const double STEP_SWIFT = 400;                   // m/s: faster than this its longest step grows shorter as the speed grows: the wing takes up its load in tenths of a second there, and
                                                 // in steps of three the look had it pulling two g more than it did (a hand held forward from the entry down, 2026-12-24: sixty metres short at 1,700 m/s)
const double STEADY = 0.7, STEADY_SLIP = 0.3;    // rad/s and rad: turning or sliding faster than this a craft that climbs is not out of it yet
const double REACH = 18.1;                       // m: no part of the craft is further from its centre of mass

// ---- chosen: what it keeps, and when it looks ---------------------------------------------------

const double KEEP = 3.0, KEEP_OF_LOST = 0.03, KEEP_OF_SLOW = 0.05;   // m between the ground and the craft, and this much more of the height a recovery takes, and more yet of a slow one's;
const double SLACK = 1.0;                        // m a recovery may fall short of what it promised before another is taken instead, and that one must gain as much
const double WHEELS_UP = 4.0;                    // m under the wheels before they are let fold
const double KEEP_SWIFT = 0.02, SWIFT_FROM = 900;   // and for each m/s over so many: a twentieth of a second's error in the wing's taking hold is metres by the ten there
const double KEEP_WIND = 0.15, KEEP_WIND_OF_LOST = 0.004;   // and more of both for each m/s of wind it feels: where there is a wind there are gusts, and those it cannot know
const double LEVEL_LEAN = 0.6;                   // the cosine of the lean a crew is handed the craft at, or better
const int EDGE = 8;                              // steps: how far along the pilot's own path it looks for a fork
const int ALONE_MOST = 30;                       // steps: the longest it goes without a look within reach of the ground, and the longest usedUp was measured over
const double HOVER_NEAR = 40, HOVER_STEP = 8, HOVER_UNDER = 8;   // m: how near ground must stand beside a hover, how much higher than what is under it, and reaching to within so much under the craft's middle,
const double HOVER_BLOWN = 20;                   // and m/s of air over a craft that hovers, for the guard to watch the hover too: in less the hover keeps off a wall by itself (test_hover.cpp, beside_a_cliff)
const double TOP = 45000;                        // m: above it there is no air to pull on, and nothing near to hit; but for a craft that falls
const double TOP_SINK = 1000, TOP_LEAD = 14, TOP_MOST = 85000;   // faster than this, m/s, it looks so many seconds of the rest of that higher, and no higher than this
double topFor(double sink) { return std::fmin(TOP_MOST, TOP + TOP_LEAD * std::fmax(0.0, sink - TOP_SINK)); }

// What stands (skyline.cpp): towers, and hills if the host has any. The recovery goes over what is in its way: it climbs STEEPLY times
// as steeply as it takes to be OVER it when it comes there, which near by is all it has. What counts as in its way is a
// strip as wide as the craft and SIDE, for as far as it goes in WITHIN_S and WITHIN more: a wall beside it is not, so that it may
// be flown between two. And the look follows its path through what stands, not only over it, and trusts that the less the further on.
const double WITHIN_S = 6, WITHIN = 150, SIDE = 13, OVER = 21, STEEPLY = 3;   // s, m, m from the middle of the craft, m from its centre of mass over the roof, for the tail hangs down
const double ASK_PART = 0.5, ASK_SINKS = 4, ASK_S = 0.5;   // of the distance between two places it asks about, m of height, and s: gone so far since, a look asks again what is in its way
const double DOUBT = 0.006;                      // m of clearance not counted on for each m on the way there
const double DOUBT_HILL = 0.02;                  // and from a mountain's side, whose every rib and gully the way goes by: of 569 flights with the first of these two met rock at two seconds' distance, by one and two metres
const double RUNS = 25, COMES_S = 12;           // m/s and s: slower than this it is rather the ground that comes to the craft, and it looks ahead by the clock, so long
const double ON_S = 1.0, ON_M = 150;              // s and m: how far on its straight way a craft that climbs among towers must be clear of them to be out of it,
const double ON_BEND = 6, ON_ASIDE = 1.5;        // by so many m more than it keeps, and pushed aside by no more than this, m/s2, for that way to be taken for straight
const double STAND_CLIMB = 40;                   // m/s: how fast it climbs out on the drive with walls about it
const double WALLS = 60;                         // m: a wall this near is about it
const double BESIDE = 90;                        // m of clearance under the middle of the craft, at and over which no wing of it can be in a hill, steep as they are
const double SLANTS = 0.25, WINGS = 10;          // rise over run about it from which on a mountain counts as steep to the side, and m from the middle to either wing's way
const double CLOSE = 25;                         // m from a mountain's side: nearer than this it is measured from each of the craft's outermost points too
const int AHEAD = 12;                            // how finely the readouts look along the way for the moment a wall takes the pilot's last way out
const double NEAR_S = 9, NEAR = 400;             // s and m: how near a downtown it begins to look for its towers

// ---- the craft, where it may not touch ----------------------------------------------------------
// The outermost points of its drawing (deck.cpp's hard points, the ones that can be lowest): the probe, the nose, the belly,
// the wingtips, the fins, the canopy and the back; and the bells, which a rotation or a slow landing brushes along the runway.
const V3 BODY[] = {{18, 0, 0}, {15.5, 0, 0.5}, {9, 0, 1.25}, {-12, 0, 1.25}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}, {10.6, 0, -1.7}, {-2, 0, -2.1}};
const double TAIL = 17.8, TAIL_DOWN = 1.05, TAIL_SIDE = 1.3;   // m: the bells' mouths, behind the centre of mass, under it and to each side
const V3 WHEELS[] = {{10.0, 0, 3.0}, {-3.0, -3.5, 3.0}, {-3.0, 3.5, 3.0}};   // GEAR

// How far each stands over the centre of mass's height, the lowest of them, m, for up in the body's axes.
double body(V3 up) {
    double least = 0;
    for (const V3& p : BODY) least = std::fmin(least, dot(p, up));
    return least;
}
double tail(V3 up) { return -TAIL * up.x + TAIL_DOWN * up.z - TAIL_SIDE * std::fabs(up.y); }
double lowest(V3 up) { return std::fmin(body(up), tail(up)); }
double wheels(V3 up) { return std::fmin(dot(WHEELS[0], up), std::fmin(dot(WHEELS[1], up), dot(WHEELS[2], up))); }

// A moving leg may hit the ground before it can bear any weight.
double wheelHeight(const State& s, V3 up) {
    if (!s.sys.enabled) return wheels(up);
    double low = 1e9;
    for (int i=0; i<3; ++i) if (legPresent(s,i))
        low = std::fmin(low, dot(legPoint(s,i),up));
    return low;
}

// ---- the air, by a table ------------------------------------------------------------------------
// The standard atmosphere costs more than all the rest of a look ahead. Its density and speed of sound every 100 m to 90 km, and the
// straight line between, are within 2 parts in 100,000 of it.

struct AirTable {
    enum { N = 900 };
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
    V3 bells;            // the drive's two bells set apart, turned up and to the side (about x, y and z), as shares of all they turn, -1 to 1
    double authority=1;  // current delivered fraction on the enabled aircraft
    double control=1, surface=1, bias=0;
    bool limited=false;
    double left;         // s of full throttle in the tank
};

enum { OUT, LAND, GLIDE };   // up and away; down onto the wheels; and, with nothing to burn, down onto them from wherever it is

const double NONE = 1e9;
struct Sky {             // what stays the same while it looks
    V3 wind;             // the air's way over the ground
    double weight;       // m/s2 down: gravity, less what the way round the Earth takes off it
    double mass;         // kg
    bool canLower=true;
    bool surfaceModel=false;
    int plan, gear;      // what the recovery is after (OUT, LAND, GLIDE), and 1 with the wheels down
    int way;             // of WAYS
    int round;           // the way round it rolls when the lift is more than a right angle off upright: 1 right, -1 left, 0 not chosen yet
    V3 place, east, north, over;   // where the look began, Earth-fixed, for the ground, and up there
    int town;            // the downtown near enough to matter, or -1
    bool hills;          // whether the ground is anything but flat near enough to matter: mountains, a wave, a host's hills
    double level;        // m: where it lies flat: nought, or over a sea that moves among its highest crests (sea.h)
    bool water;          // which it then is: nothing is landed on it, but on a deck over it
    double t;            // the time the look began, for water moves
    double most;         // m: the highest that ground may be
    V3 at, x, y, z;      // where the look began and its axes, in the town's own, for its towers; with none near, in the start point's, for the trees
    bool bare;           // the houses and the trees left out of it: what is solid alone
    double needs;        // how steep the way has to be to pass over what is in it, height over distance; 0 with nothing in it
    double ceiling;      // m: on the way under something, no higher than this; else NONE
    double turn, rise;   // on the way along a valley: the push to the left that it asks for, m/s2, and the climb, m/s
    double comes;        // m/s: how fast it has to climb, being slow, for the ground not to come up at it; 0 if none does
    bool rocks;          // whether those hills are the Range's, whose steepness and whose valleys it knows (range.h)
    bool holds;          // keeping a craft level that nobody takes: no climb but what the ground asks, and the drive for a speed
};

double drive(const Ride& b) { return b.left > 0 ? b.thr * T_MAX * b.authority : 0; }   // N

struct Feel {            // what the craft feels at one place
    V3 through, up;      // its way through the air, and up, body axes
    double tas, qS, mach;
    double s, c, slip;   // the attack's sine and cosine, and the slip
    V3 force, push;      // N, body axes: the air's; and the drive's, by its swivel and its bells
    V3 can, bells;       // N m: what the surfaces, the thrusters and the roll posts can give about each axis, and what the bells can at their stops
    V3 leave;            // N m: what the air and the spin do by themselves, which a moment has to make good
    V3 own, least, most; // rad/s2: how fast the craft could change its turn about each axis with all of it in still air; and as it is, one way and the other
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

double groundUnder(const Ride& b, const Sky& a, double later);
Feel feel(const Ride& b, const Sky& a, double later=0.) {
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
    V3 air, grip{1, 1, 1};
    if (f.c > (f.mach >= MACH_ENTRY ? WHOLE_FAST : WHOLE_TO) && std::fabs(f.through.y) < SLIPS_TO) {
        // The whole wing: the force model's own expressions (orbit_core.cpp: wholeWing, airMoment), without their sines and
        // cosines. With n the push square to the wing, the lift is its cosine part and the drag it brings its sine part.
        const double k = grab((f.mach - 1.5) / 3.5), as = std::fabs(f.s), per = 1 / (2 * f.tas);
        const double n = (1 - k) * (KP_LIFT * f.s * std::fabs(f.c) + KV_LIFT * f.s * as) + k * 2 * f.s * as;
        f.force = (f.through * (-cd0(f.mach) - std::fabs(n * f.s)) + V3{f.s, 0, -f.c} * (n * f.c) + V3{0, CY_BETA * f.slip, 0}) * f.qS;
        air = {f.qS * SPAN * (CL_BETA * f.slip + CL_P * b.w.x * SPAN * per), f.qS * CHORD * (CM_ALPHA * f.s + CM_Q * b.w.y * CHORD * per),
               f.qS * SPAN * (CN_BETA * f.slip + CN_R * b.w.z * SPAN * per)};
    } else {   // past the burst, or sliding sideways: the force model itself
        const double alpha = std::atan2(f.s, f.c);
        f.force = airForce(alpha, f.slip, f.mach, f.through) * f.qS;
        air = airMoment(f.qS / S_REF, f.tas, alpha, f.slip, f.mach, b.w);
        grip = surfaceGrip(alpha, f.slip, f.mach);
    }
    // The drive, as tv.cpp has it (tvDrive, reachOf): the lift nozzle's part of what the swivel turns down, and the bells'.
    const double T = drive(b), fwd = b.nozzle != 0 ? std::cos(b.nozzle) : 1, down = b.nozzle != 0 ? std::sin(b.nozzle) : 0, dn = tv::BELL_DOWN * down;
    const double both = down != 0 ? std::sqrt(fwd * fwd + dn * dn) : 1, reach = T * SWING;
    const double su = b.bells.y * SWING, ss = b.bells.z * SWING, sa = b.bells.x * SWING;
    const double ca = std::sqrt(1 - sa * sa), cu = std::sqrt(1 - su * su) * ca, cs = std::sqrt(1 - ss * ss);
    f.push = V3{(fwd * cu + dn * su * ca) * cs, -both * ss, (fwd * su * ca - dn * cu) * cs + dn - down} * T;
    // This reduced look-ahead uses a level frame. Include the same bounded
    // air loads, sampled at the predicted height and delivered drive.
    if(a.surfaceModel && b.at.z<a.most+a.level+200.){
        const auto angle=[](double u){return std::asin(clampd(u,-1.,1.));};
        const td17::Plume jets{T,b.nozzle,b.bias,{angle(sa),angle(su),angle(ss)}};
        const td17::Surface surface{f.up,b.at.z-groundUnder(b,a,later),{},0,false};
        const auto e=td17::nearSurface(surface,vb,rho,sound,jets);
        f.force=f.force+e.force;
        air=air+e.moment;
    }
    f.bells = {tv::BELL_OUT * reach * fwd, tv::BELL_AFT * reach * fwd, tv::BELL_AFT * reach * both};
    const double giving = b.thr * b.authority;
    f.can = {f.qS * SPAN * CL_CTRL * grip.x + IXX * (RCS_ANG[0] + ROLL_POST_ANG * giving), f.qS * CHORD * CM_CTRL * grip.y + IYY * (RCS_ANG[1] + LIFT_JET_ANG * giving * down),
             f.qS * SPAN * CN_CTRL * grip.z + IZZ * RCS_ANG[2]};
    f.leave = cross(b.w, V3{IXX * b.w.x, IYY * b.w.y, IZZ * b.w.z}) - air;
    if (b.limited) {
        f.can = f.can * b.surface;
        if (b.bias != 0) f.leave = f.leave - cross({0,b.bias*tv::BELL_OUT,0},{T*fwd,0,-T*dn});
    }
    const V3 all = f.can + V3{BELLS_ROLL * f.bells.x, f.bells.y, f.bells.z};
    f.own = {all.x / IXX, all.y / IYY, all.z / IZZ};
    f.least = {(-all.x - f.leave.x) / IXX, (-all.y - f.leave.y) / IYY, (-all.z - f.leave.z) / IZZ};
    f.most = {(all.x - f.leave.x) / IXX, (all.y - f.leave.y) / IYY, (all.z - f.leave.z) / IZZ};
    f.wing = f.qS * pushAt(std::sin(ATTACK), f.mach) / (a.mass * G0);
    return f;
}

// ---- the recovery -------------------------------------------------------------------------------

struct Ask { V3 w; double throttle, nozzle; int doing; V3 way; double spare = 0; };   // rates, the drive, what it is about, and the way it bends the path, body axes; and m/s it climbs faster than it need

// 1 - e^-x, near enough for a lag: within 0.02 of it up to 4 and right at both ends.
double gone(double x) { return 1 - 1 / (1 + x * (1 + x * (0.5 + x * (1.0 / 6 + x / 24)))); }

// A rate that closes an angle: as steep as its gain near the end, and never faster than can still be stopped, by so much,
// rad/s2, once the bells have swung over. The gain is what is left of it over a step of `time`, so that the model's long
// steps close as much of the angle as the core's short ones.
double toward(double angle, double gain, double most, double stops) {
    const double off = std::fabs(angle), by = STOPS * std::fmax(stops, 0.03);
    return std::copysign(std::fmin(std::fmin(gain * off, by * (std::sqrt(LATE * LATE + 2 * off / by) - LATE)), most), angle);
}

// The shorter way round is not the one with the smaller angle, but the one with the less to do: a craft already turning goes on
// so far before it could be stopped. From there the least turn is taken, and the two together are what is asked. (By the angle
// alone, a craft rolling through upside down was first stopped and sent back, went over all the same, and was sent on again.)
V3 carried(V3 w, const Feel& f) {   // rad, about each axis
    const auto against = [](double turn, double least, double most, double own) { return std::fmax(1e-12, std::fmax(0.3 * own, turn > 0 ? -least : most)); };
    const double turn = norm(w);
    if (turn < 1e-6) return {0, 0, 0};
    const V3 stops{against(w.x, f.least.x, f.most.x, f.own.x), against(w.y, f.least.y, f.most.y, f.own.y), against(w.z, f.least.z, f.most.z, f.own.z)};
    const double by = turn / std::sqrt((w.x * w.x) / (stops.x * stops.x) + (w.y * w.y) / (stops.y * stops.y) + (w.z * w.z) / (stops.z * stops.z));   // rad/s2 against the whole of it
    return w * (std::fmin(turn * (LATE + turn / (2 * STOPS * by)), CARRIED_MOST) / turn);
}
double roundTo(double angle, double carries) { return carries + std::remainder(angle - carries, 2 * PI); }

// The least turn from one frame to another, as a vector about its axis, rad.
V3 leastTurn(Q q) {
    const double k = q.w < 0 ? -1 : 1, sine = std::sqrt(q.x * q.x + q.y * q.y + q.z * q.z);
    return sine > 1e-9 ? V3{q.x, q.y, q.z} * (k * 2 * std::atan2(sine, k * q.w) / sine) : V3{0, 0, 0};
}
Q turnedBy(V3 turn) {   // and back
    const double angle = norm(turn), k = angle > 1e-9 ? std::sin(angle / 2) / angle : 0.5;
    return {std::cos(angle / 2), turn.x * k, turn.y * k, turn.z * k};
}

// Of a place and of a way in the look's own axes: in the start point's, where the towers stand.
V3 placeOf(const Sky& a, V3 at) { return a.at + a.x * at.x + a.y * at.y + a.z * at.z; }
V3 wayOf(const Sky& a, V3 way) { return a.x * way.x + a.y * way.y + a.z * way.z; }

V3 spotOf(const Sky& a, V3 at) { const V3 p = a.place + a.east * at.x + a.north * at.y; return p * ((RE + at.z) / norm(p)); }   // Earth-fixed
double hillUnder(const Sky& a, V3 at, double later) { return groundKept(spotOf(a, at), a.t + later); }   // m over the sphere, so many s after the look began

// m from the nearest of the craft's outermost points to the ground under it, no more than `most`: beside a wall a wing is nearer than the middle.
double clearOfHill(const Sky& a, V3 at, Q q, double later, double most) {
    const auto fixed = [&](V3 x) { return a.east * x.x + a.north * x.y + a.over * x.z; };
    return clearOfHills(a.place + a.east * at.x + a.north * at.y, at.z, fixed(rot(q, {1, 0, 0})), fixed(rot(q, {0, 1, 0})), fixed(rot(q, {0, 0, 1})), a.t + later, a.gear ? -SCRAPE : 0, most);
}

// m from the ground to the nearest of the craft, whose middle is so high over it, and whose lowest is that much higher or lower. What lies under a place is not
// what is nearest to it: where the ground is steep that is a wall beside it. (By the height alone a craft climbing along the gorge's wall had thirty metres
// to spare, and a tenth of a second later a buttress through its wing.) Two reckonings of it, neither ever more than it is, and the better counts.
double offHill(const Sky& a, V3 at, Q q, double later, double high, double lowest) {
    const V3 spot = spotOf(a, at);
    const double middle = high + lowest;
    if (!a.rocks) return middle < BESIDE && !a.water ? clearOfHill(a, at, q, later, middle) : middle;   // a hill whose steepness nobody knows; and what the water keeps clear of has the craft's length in it (sea.h, seaKeptAt)
    const double whole = groundOff(spot, high) - REACH;
    if (whole > CLOSE) return whole;
    const double down = clearOfHill(a, at, q, later, middle);   // of each of its outermost points over what lies under that,
    if (down <= 0) return down;
    const double steep = groundSteep(spot, down + REACH);       // and the ground as steep as any that near
    return std::fmax(whole, down / std::sqrt(1 + steep * steep));
}

// How steep its way has to be from here to pass over what stands in it.
double needOf(const Ride& b, const Sky& a, double later) {
    if (a.town < 0 && !a.hills) return 0;
    const double fast = std::hypot(b.v.x, b.v.y), within = WITHIN_S * fast + WITHIN;
    double need = a.town < 0 ? 0 : overRoofs(a.town, placeOf(a, b.at), wayOf(a, b.v), within, SIDE, OVER);
    if (a.hills && fast > 0.5) {
        // along the middle's way; or beside steep ground along each wing's, for a crest that slants is met by the wing it is higher under
        const V3 ahead = V3{b.v.x, b.v.y, 0} * (1 / fast), aside{-ahead.y, ahead.x, 0};
        const int lines = a.rocks && groundSteep(spotOf(a, b.at), 128) > SLANTS ? 2 : 1;
        for (int k = 0; k < lines; ++k)
            for (int i = 1; i <= 24; ++i) {   // the highest between each two places, for a sharp crest would stand between them unseen
                const double far = within * i / 24, was = within * (i - 1) / 24, off = lines == 1 ? 0 : k ? WINGS : -WINGS;
                const auto there = [&](double d) { const V3 at = b.at + ahead * d + aside * off; return a.place + a.east * at.x + a.north * at.y; };
                const double lacks = groundHighest(there(was), there(far), a.t + later + far / fast, b.at.z - OVER) + OVER - b.at.z;
                if (lacks > 0) need = std::fmax(need, lacks / ((far + was) / 2));
            }
    }
    return need;
}
// How fast it has to climb, if it goes no faster than RUNS, for the ground to come no nearer than OVER, or than it is: a hillside it drifts at, and a
// great wave, which comes to a craft that hangs still. (By the way it goes, height over distance, a craft with no way on it saw none coming: it settled
// on an easy climb and leaned ahead for it, and the water came up twice as fast. The sea's tests found it, 2026-12-24.)
double comesUp(const Ride& b, const Sky& a, double later) {
    const V3 goes{b.v.x, b.v.y, 0};
    if (!a.hills || dot(goes, goes) > RUNS * RUNS) return 0;
    const double keeps = std::fmin(OVER, b.at.z - hillUnder(a, b.at, later));
    double fast = 0;
    for (int i = 1; i <= 16; ++i) {
        const double t = COMES_S * i / 16;
        fast = std::fmax(fast, (hillUnder(a, b.at + goes * t, later + t) + keeps - b.at.z) / t);
    }
    return fast;
}
// What is in its way from here, for the way out it is on, and what comes to it: how steep it has to be to pass over that; or while it goes under something, how high
// it may; or along a valley, how that turns and rises.
void looksAbout(const Ride& b, Sky& a, double later) {
    double low, until;
    a.ceiling = NONE;
    a.needs = a.comes = a.turn = a.rise = 0;
    if (a.way == ALONG) {
        if (!valleyAlong(spotOf(a, b.at), a.east * b.v.x + a.north * b.v.y, &a.turn, &a.rise, &low)) { a.turn = 0; a.rise = CLIMB_MOST; }
        if (a.town >= 0 && roofAhead(a.town, placeOf(a, b.at), wayOf(a, b.v), 2 * std::hypot(b.v.x, b.v.y) + WITHIN, SIDE, &low, &until)) a.ceiling = low - HEADROOM;
        return;
    }
    if (a.way == UNDER && a.town >= 0 && roofAhead(a.town, placeOf(a, b.at), wayOf(a, b.v), WITHIN_S * std::hypot(b.v.x, b.v.y) + WITHIN, SIDE, &low, &until)) {
        a.ceiling = low - HEADROOM;
        return;
    }
    a.needs = needOf(b, a, later);
    a.comes = comesUp(b, a, later);
}
// Whether the way it has clears all that by itself.
bool passes(const Ride& b, const Sky& a) { return (a.needs <= 0 || b.v.z > 1.02 * a.needs * std::hypot(b.v.x, b.v.y)) && (a.comes <= 0 || b.v.z > 1.02 * a.comes); }

// How fast the recovery wants to be climbing, m/s, and into `push` what it takes to follow that, m/s2: away; or in a landing no
// faster down than the flare can still take off before the wheels touch; or, with nothing to burn, along the glide that keeps
// its speed, or gains it back, to that same flare.
double rises(const Ride& b, const Sky& a, const Feel& f, double over, double* push) {
    *push = 0;
    if (a.plan == OUT) {
        const double climb = std::fmax(std::fmax(a.rise, a.holds && over > HOLD_OVER ? HOLD_CLIMB : clampd(CLIMB * f.tas, CLIMB_LEAST, CLIMB_MOST)), a.needs > 0 ? f.tas * STEEPLY * a.needs / std::sqrt(1 + STEEPLY * STEEPLY * a.needs * a.needs) : 0);
        // Under something it does not climb to be away from the ground, but for the ground that is near, or rises: what hangs over it is as near as HEADROOM, and
        // a craft that went under an arch with twenty metres of air over its fins was reckoned to be lifted to eight, less than it keeps, and so taken.
        return a.ceiling < NONE ? clampd((a.ceiling - b.at.z) / 1.5, -CLIMB_MOST, over < UNDER_FROM ? climb : std::fmax(0.0, a.rise)) : climb;
    }
    const double high = std::fmax(0.0, over + wheels(f.up) + FLARE_LEAD * std::fmin(0.0, b.v.z)), takes = a.plan == GLIDE ? GLIDE_FLARE : FLARE;
    const double flare = -TOUCH - std::fmin(std::sqrt(2 * takes * high), high / SOFTLY);
    double rise = b.v.z;
    if (a.plan == GLIDE) {
        const double quick = std::sqrt(f.wing / GLIDES);
        rise = f.tas * std::sin(clampd(GLIDE_PATH - (1 - quick) * (quick < 1 ? DIVES : 0.5), -70 * D2R, 0));
    }
    // A landing taken slow already is landed: down to the wheels at no less than this. (It held what climb there was, a hand's
    // breadth up a second became more, and a gentle landing was flown away with until the tank was dry.)
    if (a.plan == LAND && high < LOW_OVER) rise = std::fmin(rise, -DOWN_LEAST);
    if (flare <= rise) return rise;
    if (b.v.z < -TOUCH) *push = std::fmin(takes, -b.v.z / SOFTLY);
    return flare;
}

// The wing's: the lift turned about the way the craft goes until it points up, by the shorter side, and the pull taken up as
// it comes round; all the wing, the structure and the swivelled drive give, until the sink is nearly what it should be. Straight
// down there is no up to turn to and any way out is as good: there the lift stays where it is.
V3 leant(const Ride& b, const Sky& a, const Feel& f) {
    if (a.turn == 0) return f.up;
    const double fast = std::hypot(b.v.x, b.v.y);
    return unit(f.up * a.weight + irot(b.q, V3{-b.v.y, b.v.x, 0} * (a.turn / std::fmax(1.0, fast))));
}
struct Lean { V3 lift, want; double off; };   // the way the lift points, the way it should, square to the way the craft goes, and the roll between, rad
Lean leanOf(const Feel& f, V3 up) {   // up: where that is for it, body axes, unit: leant into the turn it is to make
    const V3 way = f.through, across = up - way * dot(up, way), lift{f.s, 0, -f.c}, want = unit(across + lift * (0.12 * (1 - norm(across))));
    return {lift, want, std::atan2(dot(cross(lift, want), way), dot(lift, want))};
}
// The fastest roll about the way it goes that the craft can hold itself in: rolled off its own axis it throws itself further off
// (its spin's own moment, which grows with the square of the roll), and past what the pitch and the yaw can hold it tumbles.
double rollHeld(const Ride& b, const Feel& f) {   // rad/s
    const V3 way = f.through, air = cross(b.w, V3{IXX * b.w.x, IYY * b.w.y, IZZ * b.w.z}) - f.leave;
    const double y = way.x * way.z * (IXX - IZZ), z = way.x * way.y * (IYY - IXX);   // that moment, for a radian a second
    const double holdY = STOPS * f.own.y * IYY + std::copysign(air.y, air.y * y), holdZ = STOPS * f.own.z * IZZ + std::copysign(air.z, air.z * z);
    const double most = std::fmin(holdY / std::fmax(std::fabs(y), 1e3), holdZ / std::fmax(std::fabs(z), 1e3));
    return clampd(std::sqrt(std::fmax(0.0, most)), ROLL_LEAST, ROLL_MOST);
}
int roundFor(const Ride& b, const Feel& f) { return roundTo(leanOf(f, f.up).off, carried(V3{dot(b.w, f.through), 0, 0}, f).x) < 0 ? -1 : 1; }

Ask pullOut(const Ride& b, const Sky& a, const Feel& f, double over, double time) {
    Ask k;
    const Lean from = leanOf(f, leant(b, a, f));
    const V3 way = f.through, lift = from.lift, want = from.want;
    const double climbs = dot(f.up, way), upright = dot(lift, want);
    const double lean = std::fabs(from.off) > PI / 2 && from.off * a.round < 0 ? from.off + a.round * 2 * PI : from.off;
    const double roll = toward(lean, gone(K_ROLL * time) / time, rollHeld(b, f), std::fmin(f.most.x, -f.least.x));

    const V3 all = (f.force + f.push) * (1 / a.mass) - f.up * a.weight;
    double push;
    const double off = rises(b, a, f, over, &push) - b.v.z, most = std::sin(ATTACK);
    const double ease = clampd(EASE * std::sqrt(std::fmax(0.0, std::fmin(f.most.y, -f.least.y))), EASE_LEAST, EASE_MOST);
    const double hold = std::hypot(a.weight * std::sqrt(std::fmax(0.0, 1 - climbs * climbs)), a.turn), pull = clampd(hold + push + ease * off, 0, LOAD * G0);
    const double sine = sineFor(pull * a.mass / f.qS, f.mach, most) * grab((upright - WAYS[a.way].opens) / (WAYS[a.way].open - WAYS[a.way].opens));
    const double cosine = std::sqrt(1 - sine * sine);
    double more = std::atan2(sine * f.c - cosine * f.s, cosine * f.c + sine * f.s);   // attack still to take up
    if (over < 25 && upright > 0.7) {   // near the ground the nose goes no higher than the tail has room for, unless it takes that to stay up
        const double nose = f.up.x, spare = a.plan == OUT ? 0.6 * KEEP : 0.1;
        const double room = std::fmax(clampd((over - TAIL_DOWN - spare) / TAIL, 0.05, 1), sineFor(hold * a.mass / f.qS, f.mach, most));
        more = std::fmin(more, (room - nose) / std::sqrt(std::fmax(0.1, 1 - nose * nose)));
    }
    const double pitch = clampd(toward(more, gone(K_PULL * time) / time, PITCH_MOST, more > 0 ? -f.least.y : f.most.y) + dot(all, lift) / f.tas, -PITCH_MOST, PITCH_MOST);
    // Rolled about the way it goes, the nose neither swings up into the wind nor out of it; so the pitch and the yaw of that
    // roll are asked for the roll the craft will have by the time they come, not for the one it is on its way to.
    const double has = dot(b.w, way), rolling = has + clampd(roll - has, f.least.x / GAIN, f.most.x / GAIN);
    k.w = V3{way.x * roll, way.y * rolling, way.z * rolling} + V3{0, pitch, K_SLIP * f.slip};
    k.throttle = a.plan == GLIDE ? 0 : a.holds && a.plan == OUT ? std::fmax(grab(hands.throttle), grab(0.35 + 0.05 * f.tas * (std::sqrt(HOLD_WING / f.wing) - 1) + 1.2 * a.rise / f.tas)) : a.way == ALONG && a.plan == OUT ? grab(0.35 + 0.05 * (ALONG_SPEED - f.tas) + 1.2 * a.rise / f.tas) : a.plan == LAND ? grab(0.2 + (LAND_WING - f.wing) * 1.2) : f.wing > LOAD * SHUT * SHUT && climbs < SHUT_PATH ? 0 : 1;
    // The swivel carries what the wing does not; but once the craft climbs faster than it need the thrust goes behind it, for the speed that lets the
    // pilot have it again. (Left down, it lifted a light craft on at sixty metres a second, ever steeper, for a minute.)
    const double eased = grab(1 + off / CLIMB_OVER);
    k.nozzle = upright > 0.3 && (a.plan == OUT || f.wing < WING_FLIES) ? CARRY * grab((CARRY_NONE - f.wing) / (CARRY_NONE - CARRY_ALL)) * eased : 0;
    k.doing = std::fabs(lean) > 0.35 ? OC_GUARD_DO_ROLL : a.plan == LAND ? OC_GUARD_DO_FLARE : a.plan == GLIDE ? OC_GUARD_DO_GLIDE : b.v.z < 0 ? OC_GUARD_DO_PULL : OC_GUARD_DO_EASE;
    k.way = want;
    k.spare = -off;
    return k;
}

// The drive's: too slow for the wing, the craft stands on its thrust. The thrust is turned to point straight up, by the least
// turn there is, whichever side of the craft comes with it. Once that has stopped the sink the swivel goes on out, and the nose
// comes down under it, which leaves the craft upright with its nose over the horizon by what the swivel has not reached; and
// the thrust leans ahead by as much as it can spare, for the speed the wing needs to have the craft again.
Ask standUp(const Ride& b, const Sky& a, const Feel& f, double time) {
    Ask k;
    const V3 u = f.up;
    const bool walls = a.needs > 0 || a.comes > CLIMB_LEAST || (a.town >= 0 && amongTowers(a.town, placeOf(a, b.at), WALLS, OVER));
    const double lacks = a.weight + 1.5 * ((walls ? STAND_CLIMB : CLIMB_MOST) - b.v.z) - dot(f.force, u) / a.mass, gives = T_MAX * b.authority / a.mass;
    // Once it climbs it always leans a little ahead: that costs a fiftieth of the lift, and brings it out of a hang going backward.
    double lean = std::fmax(std::acos(gives>0?clampd(lacks / gives, 0, 1):1.), LEAN_LEAST * grab(b.v.z / 2));
    V3 ahead = V3{1, 0, 0.3} - u * (u.x + 0.3 * u.z);   // the nose's way on the level; the belly's, with the nose straight up
    ahead = unit(ahead);
    if (walls) {   // with a wall about it there is no going ahead: up, and against the way it drifts
        const V3 drift{b.v.x, b.v.y, 0};
        const double fast = norm(drift);
        lean = std::fmin(std::fmax(lean, 0.3), 0.6) * grab(fast / 8);
        if (fast > 0.1) ahead = irot(b.q, drift * (-1 / fast));
    }
    const double stops = std::fmin(std::fmin(f.most.y, -f.least.y), std::fmin(f.most.z, -f.least.z));
    const V3 want = u * std::cos(lean) + ahead * std::sin(lean), has = thrustAxis(b.nozzle), on = carried(b.w - has * dot(b.w, has), f);
    const V3 then = irot(turnedBy(on), want), axis = cross(has, then);   // where it will want it, once stopped
    const double sine = norm(axis);
    const V3 turn = on + (sine > 1e-6 ? axis * (std::atan2(sine, dot(has, then)) / sine) : V3{0, dot(has, then) < 0 ? PI : 0, 0});
    const double angle = norm(turn);
    k.w = angle > 1e-9 ? turn * (toward(angle, gone(K_STAND * time) / time, STAND_RATE, stops) / angle) : V3{0, 0, 0};
    k.throttle = 1;
    const double straight = std::atan2(-u.z, u.x);   // the swivel that points the thrust straight up
    // Climbing, the swivel takes the thrust ahead and the nose stays over the horizon. (Left out, it was the nose that had to go down for it: thirty
    // degrees down, the climb lost, hauled up again, for as long as the wing took to have the craft.)
    k.nozzle = b.v.z > 0 && angle < 0.5 ? clampd(PI / 2 - lean - NOSE_LEAVES, 0, CARRY_MOST) : clampd(straight, 0, CARRY_MOST);
    k.doing = OC_GUARD_DO_STAND;
    k.way = u;
    return k;
}

// With nothing to burn and too slow for the wing: the nose to the wind, and down, until the wing has the craft again.
Ask noseDown(const Ride& b, const Feel& f, double time) {
    Ask k;
    const double stops = std::fmin(std::fmin(f.most.y, -f.least.y), std::fmin(f.most.z, -f.least.z));
    const V3 on = carried(V3{0, b.w.y, b.w.z}, f), then = irot(turnedBy(on), f.through), axis = cross(V3{1, 0, 0}, then);
    const double sine = norm(axis);
    const V3 turn = on + (sine > 1e-6 ? axis * (std::atan2(sine, then.x) / sine) : V3{0, then.x < 0 ? PI : 0, 0});
    const double angle = norm(turn);
    k.w = angle > 1e-9 ? turn * (toward(angle, gone(K_STAND * time) / time, STAND_RATE, stops) / angle) : V3{0, 0, 0};
    k.throttle = k.nozzle = 0;
    k.doing = OC_GUARD_DO_GLIDE;
    k.way = f.up;
    return k;
}

// Fast enough for the wing, but going sideways or backward: the craft turned, by the least turn, to where the wing pulls it out.
Ask noseIn(const Ride& b, const Feel& f, double time) {
    Ask k;
    const V3 way = f.through, across = f.up - way * dot(f.up, way), has = V3{0, 0, -1} - way * dot(V3{0, 0, -1}, way) + V3{1, 0, 0} - way * way.x;
    const V3 lift = unit(across + unit(has) * (0.12 * (1 - norm(across))));   // straight down, the side the craft's back or its nose is on
    const double c = std::cos(ATTACK), s = std::sin(ATTACK);
    const double stops = std::fmin(std::fmin(f.most.y, -f.least.y), std::fmin(f.most.z, -f.least.z));
    const V3 on = carried(b.w, f), turn = on + leastTurn(qmul(qconj(turnedBy(on)), fromAxes(way * c + lift * s, cross(way, lift), way * s - lift * c)));
    const double angle = norm(turn);
    k.w = angle > 1e-9 ? turn * (toward(angle, gone(K_STAND * time) / time, STAND_RATE, stops) / angle) : V3{0, 0, 0};
    k.throttle = 1;
    k.nozzle = 0;
    k.doing = OC_GUARD_DO_ROLL;
    k.way = lift;
    return k;
}

Ask recovery(const Ride& b, Sky& a, const Feel& f, double over, double time) {   // over: m, the centre of mass over the ground; time: s, how long the ask will stand
    if (f.wing > (a.plan == GLIDE ? WING_GLIDES : WAYS[a.way].wing) && (a.plan == GLIDE || b.v.z > -WAYS[a.way].falls)) {
        if (f.through.x > 0.5) {
            if (!a.round) a.round = roundFor(b, f);   // chosen once, and kept to
            return pullOut(b, a, f, over, time);
        }
        if (WAYS[a.way].inward) return noseIn(b, f, time);
    }
    return a.plan == GLIDE ? noseDown(b, f, time) : standUp(b, a, f, time);
}

// What a recovery from here would be after. With the wheels down, shallow, upright, slow enough and pointing about where it
// goes, the craft is landing and is let down; else it is a dive, wheels or no wheels.
bool wetUnder(const Ride& b, const Sky& a, double later) { return a.water && groundWater(spotOf(a, b.at), a.t + later); }
// Whether what lies ahead is ground to land on: level, or nearly, for as far as the craft comes down and rolls, with nothing standing on it. A mountainside is not,
// nor the end of a street: with the wheels down the guard let the craft down onto both, as onto a runway, and what the wheels met there was a slope
// or a wall. (Of 1,622 flights thrown about the town and the Range with the wheels down or up, 18 with propellant ended so: the attack of 2026-12-25.)
// m of such ground ahead of it, along a way on the level, and no more than `most`: to the first tower in its strip, or the first ground that is not level with what it is over.
double fitAhead(const Ride& b, const Sky& a, V3 ahead, double most) {
    if (a.town < 0 && !a.hills) return most;
    const V3 aside{-ahead.y, ahead.x, 0};
    const double under = a.hills ? hillUnder(a, b.at, 0) : a.level;
    double far = most;
    if (a.town >= 0) {
        const V3 from = placeOf(a, V3{b.at.x, b.at.y, under + 1}), way = wayOf(a, ahead);
        if (overRoofs(a.town, from, way, far, SIDE, OVER) > 0) {
            double near = 0;
            for (int i = 0; i < 10; ++i) { const double mid = (near + far) / 2; (overRoofs(a.town, from, way, mid, SIDE, OVER) > 0 ? far : near) = mid; }
            far = near;
        }
    }
    if (a.hills)
        for (int i = 1; i <= 24 && most * (i - 1) / 24 < far; ++i)
            for (const double off : {0.0, -WINGS, WINGS}) {
                const double at = most * i / 24;
                if (std::fabs(hillUnder(a, V3{b.at.x, b.at.y, 0} + ahead * at + aside * off, 0) - under) > LAND_LEVEL * at + LAND_ROUGH) far = std::fmin(far, most * (i - 1) / 24);
            }
    return far;
}
bool landsOn(const Ride& b, const Sky& a) {
    if (a.town < 0 && !a.hills) return true;
    const V3 nose = rot(b.q, {1, 0, 0});
    const double fast = std::hypot(b.v.x, b.v.y), run = fast * fast / (2 * LAND_BRAKES) + LAND_COMES * fast + LAND_ROOM;
    return fitAhead(b, a, fast > 5 ? V3{b.v.x, b.v.y, 0} * (1 / fast) : unit(V3{nose.x, nose.y, 0}), run) >= run;
}
int planFor(const Ride& b, const Feel& f, int gear, bool water) {
    if (b.left <= 0 && f.wing < SPENT) return GLIDE;
    if (!gear || water || f.tas > LAND_SPEED || f.wing < 1.2 || -f.up.z < LAND_LEAN || dot(f.up, f.through) < LAND_PATH) return OUT;
    const V3 nose = rot(b.q, {1, 0, 0});
    const double along = (nose.x * b.v.x + nose.y * b.v.y) / std::fmax(1e-6, std::hypot(nose.x, nose.y) * std::hypot(b.v.x, b.v.y));
    return along > LAND_CRAB ? LAND : OUT;
}

// ---- the look ahead -----------------------------------------------------------------------------

// What would meet the ground first, against the centre of mass; on its wheels, the first of the wheels and of what may not be
// lower than they let it; over water, which bears no wheels, whatever is lowest.
double under(V3 up, int gear, bool water = false) {
    return !gear ? lowest(up) : water ? std::fmin(wheels(up), lowest(up)) : std::fmin(wheels(up), std::fmin(body(up) - BRUSH, tail(up) - SCRAPE));
}

double groundUnder(const Ride& b, const Sky& a, double later = 0) { return a.hills ? hillUnder(a, b.at, later) : a.level; }
// With the wheels up, how high the houses and the trees may stand on it. They count when a dive is pulled out of, not for a craft flown low on
// purpose, which is a stunt; and for how much clearance there is, never for how the craft is flown: taken for the ground, they held
// the nose of a craft among them down, and it struck the real one.
double treesUnder(const Ride& b, const Sky& a) { return a.bare || a.gear || b.at.z > 400 || !townHome(a.town) ? 0 : treetops(placeOf(a, b.at)); }

// The clearance from the towers and the hills along one step of the look, m, followed as far at a time as there is room; no more
// than `most`. gone: m on the way before it.
double past(const Ride& from, const Ride& to, const Sky& a, double dt, double gone, double most, double later) {
    const V3 bends = (to.v - from.v) * (1 / (2 * dt));
    const double swift = std::fmax(norm(from.v), norm(to.v)) + REACH * std::fmax(norm(from.w), norm(to.w)) + 1;
    double least = most;
    for (double t = 0;;) {
        const double k = t / dt;
        Q q{from.q.w + (to.q.w - from.q.w) * k, from.q.x + (to.q.x - from.q.x) * k, from.q.y + (to.q.y - from.q.y) * k, from.q.z + (to.q.z - from.q.z) * k};
        q = qunit(q);
        const V3 at = from.at + from.v * t + bends * (t * t);
        // What is not counted on comes off the room there is, not off the most that is asked after: taken off that, a climb that went on for five
        // kilometres with a kilometre of air about it came out a hundred metres under the ground, and the craft was taken from whoever flew it.
        const double doubt = a.way == ALONG ? std::fmin(ALONG_DOUBT, DOUBT_HILL * (gone + swift * t)) : (a.rocks ? DOUBT_HILL : DOUBT) * (gone + swift * t);
        double room = most + doubt;
        if (a.town >= 0) room = clearOfTowers(a.town, {placeOf(a, at), wayOf(a, rot(q, {1, 0, 0})), wayOf(a, rot(q, {0, 1, 0})), wayOf(a, rot(q, {0, 0, 1}))}, room);
        if (a.hills) room = std::fmin(room, offHill(a, at, q, later + t, at.z - hillUnder(a, at, later + t), under(irot(q, V3{0, 0, 1}), a.gear, a.water)));
        least = std::fmin(least, room - doubt);
        if (t >= dt) return least;
        t = std::fmin(dt, t + std::fmax(room, a.rocks ? KEEP : 5.0) / swift);
    }
}

// Whether the way it is on, flown straight on from here, is clear of the towers for a while yet: asked of a craft that stands on its drive. One that climbs, steady, is
// over the worst if nothing stands in the strip its middle goes along; but a wing reaches nine metres out of that strip, and a craft on its drive drifts as it leans. (One climbing out of a street at
// fifty degrees was called clear with a tower forty metres off beside its way, and a tenth of a second later had no way left: the attack of 2026-12-25. Its way on was not straight: standing on the drive it leaned, and was pushed into it.)
bool clearOn(const Ride& b, const Sky& a, V3 acc, double gone, double least, double later) {
    if (a.town < 0) return true;
    const double fast = std::fmax(1.0, std::hypot(b.v.x, b.v.y));
    if (std::fabs(acc.x * b.v.y - acc.y * b.v.x) > ON_ASIDE * fast) return false;   // pushed aside, its way is not straight on
    const double time = ON_S + ON_M / std::fmax(1.0, norm(b.v));
    Ride to = b;
    to.at = b.at + b.v * time;
    return past(b, to, a, time, gone, std::fmax(least, 0.0) + 60, later) >= std::fmin(least, KEEP + ON_BEND);
}

V3 speedsUp(const Ride& b, const Sky& a, const Feel& f) {   // m/s2, level axes
    return rot(b.q, (f.force + f.push) * (1 / a.mass)) + V3{0, 0, NUDGE * b.control - a.weight};
}

// The bells for a moment on the craft, as shares of all they turn: the part of it that they have of the whole, the pitch and the
// yaw before the roll but for a little kept for it (tv.cpp, shareOut).
V3 bellsFor(V3 moment, const Feel& f) {
    const auto share = [](double want, double available) { return available > 0 ? clampd(want/available,-1,1) : 0.; };
    const double x = share(moment.x, f.can.x + f.bells.x);
    double y = share(moment.y, f.can.y + f.bells.y), z = share(moment.z, f.can.z + f.bells.z);
    const double off = std::sqrt(y * y + z * z), room = 1 - std::fmin(std::fabs(x), tv::TWIST_KEPT / tv::GIMBAL_MAX);
    if (off > room) { y *= room / off; z *= room / off; }
    const double left = std::sqrt(1 - z * z) - std::fabs(y);
    return {clampd(x, -left, left), y, z};
}
double farthest(V3 way) { return std::hypot(std::fabs(way.y) + std::fabs(way.x), way.z); }   // of the two bells, the one that has further to go
V3 swung(V3 bells, V3 to, double time) {
    const V3 way = to - bells;
    return bells + way * std::fmin(1.0, SWIFT * time / std::fmax(1e-9, farthest(way)));
}

// The rates a time on, toward what is asked as the loop takes them there, or as fast as the craft can turn: the bells on their
// way, and the rest making up what they have not reached. And into mean what the rates were on the way, into aim where the
// bells are bound at its end.
V3 turned(const Ride& b, const Ask& k, const Feel& f, double time, V3* mean, V3* aim) {
    const double part = gone(GAIN * time);
    const V3 off = k.w - b.w, needs = V3{IXX * off.x, IYY * off.y, IZZ * off.z} * (part / time) + f.leave;
    const V3 to = bellsFor(needs, f), way = to - b.bells;
    const double takes = farthest(way) / SWIFT;
    const V3 mid = takes < time ? to - way * (takes / (2 * time)) : b.bells + way * (time / (2 * takes));
    const auto axis = [&](double w, double asked, double inertia, double need, double leave, double can, double by, double* on) {
        const double short_ = need - by;
        if (std::fabs(short_) <= can) { *on = asked - (asked - w) * part / (GAIN * time); return w + (asked - w) * part; }
        const double speeds = (by + std::copysign(can, short_) - leave) / inertia;
        *on = w + speeds * time / 2;
        return w + speeds * time;
    };
    const V3 w{axis(b.w.x, k.w.x, IXX, needs.x, f.leave.x, f.can.x, f.bells.x * mid.x, &mean->x), axis(b.w.y, k.w.y, IYY, needs.y, f.leave.y, f.can.y, f.bells.y * mid.y, &mean->y),
               axis(b.w.z, k.w.z, IZZ, needs.z, f.leave.z, f.can.z, f.bells.z * mid.z, &mean->z)};
    const V3 still = k.w - w;
    *aim = bellsFor(V3{IXX * still.x, IYY * still.y, IZZ * still.z} * GAIN + f.leave, f);
    return w;
}

void driven(Ride& b, const Ask& k, double time) {
    b.thr += (k.throttle - b.thr) * gone(time / 0.39);   // 0.4 s of lag, taken in the core's steps
    if (b.left <= 0) b.thr = 0;   // and with no thrust there is no gimbal either
    b.nozzle += clampd(k.nozzle - b.nozzle, -NOZZLE_RATE * time, NOZZLE_RATE * time);
}

Q spun(Q q, V3 w, double time) { return qunit(qmul(q, Q{1, w.x * time / 2, w.y * time / 2, w.z * time / 2})); }

// How the craft flies where a look begins, which says how fast hands can use up the clearance there (leftAlone).
enum { CALM, FAST, SLOW };
struct Look {
    double high, low;    // m: the clearance where it begins, and the least the recovery leaves
    int kind;            // CALM, FAST, SLOW
    int touched;         // the wheels came down on the way: 1 on a touch good enough, -1 on one that is not
    double sink;         // m/s, there
    int round;           // the way round it began to roll, if it had so far to go that the other might do better; else 0
    double speed = 0;    // m/s through the air, where it begins
};

int kindOf(const Ride& b, const Feel& f) {
    if (f.wing < 1.5 || f.through.x < 0.5) return SLOW;
    const bool upright = f.up.z < -0.7 && std::fabs(b.w.x) < 0.9 && b.w.y > -0.3 && std::fabs(f.slip) < 0.2, attached = f.s > -0.09 && f.c > 0.8;
    return upright && attached && dot(f.up, f.through) > -0.12 ? CALM : FAST;
}

// The height the flare needs under the wheels for this much sink once it is steady, m, the time it takes to come on in it.
double flareNeeds(double sink) { return sink > TOUCH ? (sink - TOUCH) * (sink - TOUCH) / (2 * FLARE) + 0.6 * sink : 0; }

// The recovery flown by the model from b: the least clearance it leaves between the ground and any part of the craft. Each
// step takes the forces once, in its middle, which it reaches on the last step's own: short steps while the craft turns,
// long ones in the steady pull.
Look lookAhead(Ride b, Sky a) {
    double over = b.at.z - groundUnder(b, a);
    const Feel start = feel(b, a);
    const bool stands = a.town >= 0 || a.hills;
    const bool dives = kindOf(b, start) != CALM;
    double high = over + under(start.up, a.gear, a.water) - (dives ? treesUnder(b, a) : 0), gone = 0;
    if (a.hills) high = offHill(a, b.at, b.q, 0, over, high - over);
    if (a.town >= 0) high = std::fmin(high, clearOfTowers(a.town, {placeOf(a, b.at), wayOf(a, rot(b.q, {1, 0, 0})), wayOf(a, rot(b.q, {0, 1, 0})), wayOf(a, rot(b.q, {0, 0, 1}))}, std::fmax(high, 1.0)));
    Look r{high, high, kindOf(b, start), 0, 0, 0, start.tas};
    double when = 0, askedAt = 0;   // s since it began; and when it last asked what is in its way,
    V3 asked = b.at;                 // and where
    looksAbout(b, a, 0);
    Ask k = recovery(b, a, start, over, OC_DT);
    if (a.round && std::fabs(leanOf(start, start.up).off) > PI / 2) r.round = a.round;
    V3 acc = speedsUp(b, a, start), mean, aim;
    V3 turn = (turned(b, k, start, OC_DT, &mean, &aim) - b.w) * (1 / OC_DT);
    double swift = start.tas, sideways = k.doing == OC_GUARD_DO_STAND ? 0 : start.slip;
    ++guardLooks;
    for (int n = 0; n < 500; ++n) {
        // over the worst once it climbs, with nothing left to turn and the wing, or the drive, holding it there
        if (b.v.z > 1 && acc.z > 0 && (k.doing == OC_GUARD_DO_EASE || (k.doing == OC_GUARD_DO_STAND && b.v.z > CLIMB_LEAST)) && norm(b.w) < STEADY && std::fabs(sideways) < STEADY_SLIP && a.ceiling == NONE && a.way != ALONG && passes(b, a) && (k.doing != OC_GUARD_DO_STAND || clearOn(b, a, acc, gone, r.low, when))) break;
        if (a.way == ALONG && when > ALONG_FOR) break;
        // a landing is sure once the sink is steady, with height over what the flare will want
        if (a.plan == LAND && k.doing == OC_GUARD_DO_FLARE && acc.z > -1 && (b.v.z > 0 || over - 3.5 - flareNeeds(-b.v.z) > 4)) break;
        double dt = clampd(BEND / (norm(b.w) + norm(k.w - b.w) + norm(acc) / swift), STEP_LEAST, STEP_MOST * std::fmin(1.0, STEP_SWIFT / swift));
        if (a.plan != OUT) dt = std::fmin(dt, std::fmax(STEP_LAST, 0.25 * (over - 3) / std::fmax(1.0, -b.v.z)));   // down to the wheels in ever shorter ones
        const double half = dt / 2, wasOver = over, wasSink = -b.v.z;
        ++guardSteps;
        const V3 wasUp = irot(b.q, V3{0, 0, 1});
        const Ride was = b;
        Ride m = b;
        m.v = b.v + acc * half;
        m.at = b.at + (b.v + m.v) * (half / 2);
        m.w = b.w + turn * half;
        m.q = spun(b.q, (b.w + m.w) * 0.5, half);
        m.bells = swung(b.bells, aim, half);
        driven(m, k, half);
        // The long-step predictor charges the impulse it actually samples.
        // Bound the last partial interval by its own remaining inventory.
        if (m.limited && m.authority > 0)
            m.thr = std::fmin(m.thr, std::fmax(0.,m.left) / (dt*m.authority));
        const Feel f = feel(m, a,when+half);
        k = recovery(m, a, f, over, dt);
        acc = speedsUp(m, a, f);
        swift = f.tas;
        sideways = k.doing == OC_GUARD_DO_STAND ? 0 : f.slip;
        const V3 w = turned(b, k, f, dt, &mean, &aim), v = b.v + acc * dt;
        turn = (w - b.w) * (1 / dt);
        b.at = b.at + (b.v + v) * half;
        b.v = v;
        b.q = spun(b.q, mean, dt);
        b.w = w;
        b.bells = swung(b.bells, aim, dt);
        driven(b, k, dt);
        if (b.limited) b.left = std::fmax(0., b.left - m.thr*dt*b.authority);
        else b.left -= b.thr * dt;
        over = b.at.z - groundUnder(b, a, when + dt);
        if (stands) {
            r.low = std::fmin(r.low, past(was, b, a, dt, gone, std::fmax(r.low, 0.0) + 60, when));
            // While it climbs faster than it need, and lets that fall off, the way it goes adds nothing to what is not counted on: it is flown to its law, ten looks
            // a second, and what the model had wrong so far is in already. (From a steep climb that is twenty seconds and six kilometres, by when a fiftieth of
            // the way was more than the room that can be reckoned over steep ground, and whoever climbed out of the gorge at forty degrees was taken for it.)
            if (!(b.v.z > 1 && k.doing == OC_GUARD_DO_EASE && k.spare > 0)) gone += dt * 0.5 * (norm(was.v) + norm(b.v));
            // What is in its way is asked again once it has gone a part of the distance between two of the places that are asked about, or half a second on: at every
            // step of every look it was half of all a step near mountains cost (a profile of 21 minutes of flight there, 2026-12-25: 420 million such questions).
            const double goes = std::hypot(b.v.x, b.v.y);
            if (a.way >= UNDER || std::hypot(b.at.x - asked.x, b.at.y - asked.y) > ASK_PART * (WITHIN_S * goes + WITHIN) / 24 || std::fabs(b.at.z - asked.z) > ASK_SINKS || when + dt - askedAt > ASK_S) {
                looksAbout(b, a, when + dt);
                asked = b.at;
                askedAt = when + dt;
            }
            if (r.low < 0 && a.plan != OUT) { r.touched = -1; return r; }   // that is no landing
        }
        when += dt;
        const double trees = dives ? treesUnder(b, a) : 0;
        if (over - trees - REACH < r.low) {
            const V3 up = irot(b.q, V3{0, 0, 1});
            const bool wet = wetUnder(b, a, when);
            // the wheels are down, or something else is: is it a landing, there and then? (what each has left before it may not go lower)
            const double tyres = over + wheels(up), rest = over + body(up) - BRUSH, end = over + tail(up) - SCRAPE;
            if (a.gear && std::fmin(tyres, std::fmin(rest, end)) <= 0) {
                const auto when = [](double was, double is) { return is < 0 && was > 0 ? was / (was - is) : is < 0 ? 0.0 : 1.0; };
                const double restWas = wasOver + body(wasUp) - BRUSH, endWas = wasOver + tail(wasUp) - SCRAPE;
                const double tyresWas = wasOver + wheels(wasUp), at = std::fmin(when(tyresWas, tyres), std::fmin(when(restWas, rest), when(endWas, end)));
                r.sink = wasSink + (-b.v.z - wasSink) * at;
                r.low = std::fmin(restWas + (rest - restWas) * at + BRUSH, endWas + (end - endWas) * at + SCRAPE);
                const bool clean = tyresWas + (tyres - tyresWas) * at < 0.02 && restWas + (rest - restWas) * at > -0.02 && endWas + (end - endWas) * at > -0.02 && std::fabs(up.y) < BANKED;
                r.touched = clean && !wet && r.sink <= (a.plan == GLIDE ? SOFT_GLIDE : SOFT) ? 1 : -1;
                return r;
            }
            r.low = std::fmin(r.low, over - trees + under(up, a.gear, wet));
        }
        if (r.low < -100) {   // How far under is no matter; but of two ways that do not clear the ground the one that comes down slower is the better,
            const double sinks = std::fmin(0.0, b.v.z);   // and may yet clear it. (Cut off alike they were chosen between by chance.)
            r.low -= sinks * sinks / (2 * LOAD * G0);
            break;
        }
    }
    return r;
}

// ---- from the state -----------------------------------------------------------------------------

Sky skyOf(const State& s, const Local& L) {
    Sky a;
    const V3 over = s.v - cross(V3{0, 0, WE}, s.r), wind = over - rot(s.q, L.vAirBody);
    const auto level = [&](V3 x) { return V3{dot(x, L.east), dot(x, L.north), dot(x, L.up)}; };
    a.wind = level(wind);
    const double r = norm(s.r);
    a.weight = MU / (r * r) - (dot(s.v, s.v) - L.vs * L.vs) / r;
    a.mass = flightMass(s);
    a.surfaceModel=s.td17.enabled;
    // The accelerated predictor has no motor integration. Only the full
    // flight copies can earn a future lock by spending actual electrical work.
    if (s.sys.enabled) a.canLower = supportedGear(s);
    a.plan = OUT;
    a.gear = supportedGear(s);
    a.way = a.round = 0;
    const double th = WE * timeOf(s), c = std::cos(th), n = std::sin(th);
    const auto earth = [&](V3 x) { return V3{c * x.x + n * x.y, -n * x.x + c * x.y, x.z}; };
    a.place = earth(s.r);
    a.east = earth(L.east);
    a.north = earth(L.north);
    a.over = earth(L.up);
    const double within = NEAR + NEAR_S * L.tas;
    a.t = timeOf(s);
    a.town = townAbout(a.place, within, a.t);
    a.at = inTown(a.town, a.place);
    a.at = a.at - alongTown(a.town, a.place) * (L.alt / r);   // from the sphere under it, for the look's heights are over that
    a.x = alongTown(a.town, a.east);
    a.y = alongTown(a.town, a.north);
    a.z = alongTown(a.town, a.place) * (1 / r);
    a.hills = groundHilly(a.place, within, a.t);
    a.most = a.hills ? groundMost(a.place, within) : 0;
    a.level = groundLevel(a.place, within);
    a.water = a.level > 0;
    a.needs = a.comes = 0;
    a.ceiling = NONE;
    a.turn = a.rise = 0;
    a.rocks = groundRocky(a.place, within);
    a.bare = false;
    a.holds = false;
    return a;
}

// How high what stands may be, wherever it could come to before it looks again, m over the sphere.
double tallest(const Sky& a) { return std::fmax(a.town < 0 ? 0 : townTall(a.town) + OVER, a.most); }

Ride rideOf(const State& s, const Local& L) {
    Ride b;
    const auto level = [&](V3 x) { return V3{dot(x, L.east), dot(x, L.north), dot(x, L.up)}; };
    b.at = {0, 0, L.alt};
    b.v = level(s.v - cross(V3{0, 0, WE}, s.r));
    b.q = fromAxes(level(rot(s.q, {1, 0, 0})), level(rot(s.q, {0, 1, 0})), level(rot(s.q, {0, 0, 1})));
    b.w = s.w;
    b.authority=forecastDrive(s);
    b.thr = s.thr;
    b.nozzle = s.nozzle;
    b.bells = s.tv.flying ? V3{std::sin(s.tv.twist), std::sin(s.tv.up), std::sin(s.tv.side)} * (1 / SWING) : V3{0, 0, 0};
    b.left = s.prop * (ISP * G0 / T_MAX);
    if (s.sys.enabled) {
        b.limited = true;
        b.control = s.sys.control;
        b.surface = b.control * std::fmin(s.sys.skin.authority[0],s.sys.skin.authority[1]);
        b.bias = s.sys.bias;
        if (b.authority <= 0 || b.left <= 0) b.left = b.thr = 0;
    }
    return b;
}

// ---- how long the hands may be left alone --------------------------------------------------------

// More height than a recovery can take from here, whatever the attitude (test_guard.cpp, never_more_height_than_that): above it
// there is no need to look at all. A craft tumbling with nothing to burn wants a thousand metres to be landed from.
double worstLoss(const State& s, const Local& L) { return (forecastDrive(s)>0 && s.prop * (ISP * G0 / T_MAX) > RESERVE ? 750 : 1100) + 0.6 * L.tas + L.tas * L.tas / 70; }

// The most clearance the hands can use up in a time t: measured over flights thrown about from every kind of state
// (test_guard.cpp, the_hands_take_no_more). Shallow and upright it is the sink and a little; at speed the way lost can turn as
// fast as the craft can fall. In thrust vectoring the nose goes anywhere, and there a hair can decide which way round a
// recovery goes, and one look differ from the next by a hundred metres and more: near the ground it looks at every step.
// The nose goes down at 12 degrees a second whatever the speed, so the push grows with it: at 600 m/s it is 13 g, against the 8 a
// pull has over. What is lost to a sink is then not the sink alone but the pull-out from what the push makes of it, 1 + push/pull
// times as much. (That was left out, and nobody had been faster than 350 m/s down low: of 1,992 flights thrown about there at 350
// to 1,050, 13 met the ground.)
double usedUp(double t, int kind, bool vectored, const Local& L) {   // m
    if (kind == CALM) {
        const double quick = std::fmax(1.0, L.tas / 200), sink = std::fmax(0.0, -L.vs) * (1 + L.tas / 370);
        return vectored ? 3 + (sink + (60 + 260 * t) * quick) * t : 2.5 + (sink + (25 + 60 * t) * quick) * t;
    }
    if (vectored) return 280 + (560 + 2 * std::fmax(0.0, L.tas - 200)) * t;
    return kind == FAST ? 15 + (2.3 * L.tas + 60) * t : 60 + 300 * t;
}

long long leftAlone(double spare, int kind, bool vectored, const Local& L) {   // steps, with this much clearance to spare
    int n = 0;
    for (int by = 16; by > 0; by /= 2)
        if (n + by <= ALONE_MOST && usedUp((n + by) * OC_DT, kind, vectored, L) < spare) n += by;
    return n;
}

// ---- the judgement ------------------------------------------------------------------------------

// The clearance to keep, by the height a recovery takes: the more it takes, the more wrong the model can be about it.
double keepOf(const Look& l, const Sky& a) {
    const double wind = norm(a.wind);
    return KEEP + KEEP_WIND * wind + KEEP_SWIFT * std::fmax(0.0, l.speed - SWIFT_FROM) + (KEEP_OF_LOST + (l.kind == SLOW ? KEEP_OF_SLOW : 0) + KEEP_WIND_OF_LOST * wind) * (l.high - l.low);
}

// A recovery is good if it keeps that; or, begun lower than that, goes no lower than `floor`, where the craft is now; or puts
// the wheels down as a landing should.
bool good(const Look& l, const Sky& a, double floor) { return l.touched ? l.touched > 0 : l.low >= std::fmin(floor, keepOf(l, a)); }

struct Verdict { Look look; int plan, way, round; bool good; double spare, keep; };   // spare: m of clearance more than it needs; keep: what it needs

Verdict judgeAs(Ride b, Sky a, double floor, bool best) {   // best: not the first of its ways that will do, but the best of them
    const double over = b.at.z - groundUnder(b, a);
    const Feel f = feel(b, a);
    a.plan = planFor(b, f, a.gear, wetUnder(b, a, 0));
    if (a.plan == LAND && !landsOn(b, a)) a.plan = OUT;   // wheels or no wheels, that is a dive
    if (a.plan != OUT) {   // onto the wheels: good, and with this much height to spare, if it still is from that much lower
        // With nothing to burn it puts them down itself, whatever the lever says, while there is room under the craft to.
        const bool room = a.gear || (a.canLower&&over + wheels(f.up) > ROOM);
        a.gear = a.canLower;
        // Stalled with nothing to burn, tail first or tumbling, a hair decides which way round the nose comes: it keeps some height in hand, as in any wind.
        const double hold = (a.plan == GLIDE && f.wing < 3 ? std::fmin(HOLD_GLIDE, 0.3 * over) : 0) + 1.5 * KEEP_WIND * norm(a.wind), spare = clampd(0.5 * (over - hold - 3), 0, 40);
        b.at.z -= hold + spare;
        Look l = lookAhead(b, a);
        l.high += hold + spare;
        l.low += hold + spare;
        const Look lower = l;
        b.at.z += spare;
        l = lookAhead(b, a);
        // And from here too: pushed over just off the runway, the wheels are down gently from a metre lower, before there is any sink
        // to speak of, and from here at eight metres a second. (One take-off in five hundred of an attack ended so, 2026-12-24.)
        if (room && good(lower, a, 0) && good(l, a, 0)) return {lower, a.plan, 0, 0, true, spare, KEEP};
        if (a.plan == GLIDE || good(l, a, 0)) return {{l.high + hold, l.low + hold, l.kind, l.touched, l.sink, 0}, a.plan, 0, 0, room && good(l, a, 0), 0, KEEP};
        a.plan = OUT;      // not to be landed from here: round again, if that still works
        const Look round = lookAhead(b, a);
        if (good(round, a, floor)) return {round, OUT, 0, 0, true, round.low - keepOf(round, a), keepOf(round, a)};
        return {l, LAND, 0, 0, false, 0, KEEP};
    }
    Look l = lookAhead(b, a);
    int way = a.way, round = 0;
    // Choosing the way it will go, slow or tumbling, it counts what each would come to with a twentieth more speed too, and a twentieth
    // less: some rest on a hair. (One promised eighty metres, turned over into another in the middle of its own swing, and gave none.)
    // Another way than the first is counted so in every look, and not only when the craft is taken: else a state is called safe on a way
    // that is not there to be flown. (The stick held back off the runway, 2026-12-25: seven steps called safe with fifty metres on such a way,
    // which came to eighteen under the ground a twentieth faster; taken, the craft met the ground.) The first way is counted as it was.
    const auto firm = [&](Look o, bool other = true) {
        if ((!best && !other) || o.kind != SLOW) return o;
        for (const double k : {0.95, 1.05}) {
            Ride c = b;
            c.v = b.v * k;
            o.low = std::fmin(o.low, lookAhead(c, a).low);
        }
        return o;
    };
    l = firm(l, false);
    const auto tries = [&](int by, int side) {
        a.way = by;
        a.round = side;
        const Look o = firm(lookAhead(b, a));
        if (o.low > l.low) { l = o; way = by; round = side; }
    };
    const int side = l.round, kind = l.kind;
    // Nearly upside down, the other way round: taken only if it is clearly the better. A degree past the right angle and rolling back, the two are one way in the
    // look's long steps, which the roll it has carries back over the right angle, and the other came out a hair the better by chance; the core, in its short
    // steps, then flew that one all the way round, three quarters of a turn for a quarter. (An attack's find, 2026-12-25: 288 m/s, 19 m up, promised 3.4 m.)
    if (side && (best || !good(l, a, floor))) {
        a.round = -side;
        const Look o = firm(lookAhead(b, a));
        if (o.low > l.low + SLACK) { l = o; round = -side; }
    }
    for (int other = 1; other < ACROSS && kind == SLOW && (best || !good(l, a, floor)); ++other) tries(other, 0);
    if ((a.town >= 0 || a.needs > 0) && !good(l, a, floor)) tries(LEVEL_FIRST, side);
    double low, until, sure = 1;
    if ((best || !good(l, a, floor)) && a.town >= 0 && roofAhead(a.town, placeOf(a, b.at), wayOf(a, b.v), WITHIN_S * std::hypot(b.v.x, b.v.y) + WITHIN, SIDE, &low, &until)) tries(UNDER, 0);
    if ((best || !good(l, a, floor)) && a.rocks && valleyAlong(spotOf(a, b.at), a.east * b.v.x + a.north * b.v.y, &low, &until, &sure)) tries(ALONG, 0);
    if (b.v.z < -FROM_SPACE && l.low < 0) tries(ACROSS, 0);   // when all the others strike, and never waited for: begun late enough it is four hundred g
    // along a valley only for as long as there is room to turn into it: from a pilot who goes across it the craft is taken while that way out is still there to be flown
    const bool holds = way != ACROSS && good(l, a, floor) && (way != ALONG || sure >= 1);
    return {l, OUT, way, round, holds, l.low - std::fmin(floor, keepOf(l, a)), keepOf(l, a)};
}

// The tank's last seconds are not counted on. From RESERVE of them on, a state is safe if the craft could be landed from it with
// the drive already dead; if it could not, what is left is burned at once to bring it to where it can.
Verdict judge(const Ride& b, const Sky& a, double floor, bool best = false) {
    if (b.left <= 0 || b.left > RESERVE) return judgeAs(b, a, floor, best);
    Ride dead = b;
    dead.left = dead.thr = 0;
    Verdict v = judgeAs(dead, a, floor, best);
    if (v.good && landsOn(b, a)) return v;
    v = judgeAs(b, a, floor, best);
    v.good = false;
    return v;
}
Verdict judge(const State& s, const Local& L, double floor, bool best = false) { return judge(rideOf(s, L), skyOf(s, L), floor, best); }

// Whether what lies under it is a sea that moves; and m of its centre of mass over the ground itself, which is level but for hills, or over that sea's level.
bool overWater(const State& s, const Local& L) { return L.alt < 3000 && groundWater(earthFixed(s.r, timeOf(s)), timeOf(s)); }
double overGround(const State& s, const Local& L) { return L.alt - (overWater(s, L) ? groundLevel(earthFixed(s.r, timeOf(s)), 0) : hillAt(s.r, timeOf(s))); }

// The step of whoever flies, the pilot or a crew they have called; but that the pilot's lever does not fold the wheels while the
// ground is this near under them.
void pilotFlies(State& s, const Local& L, double* throttle) {
    const int lever = hands.gearDown;
    const double over = overGround(s, L);
    if (s.gear && !lever && over < 25 && over + wheelHeight(s,irot(s.q, L.up)) < WHEELS_UP) hands.gearDown = 1;
    whoFlies(s, L, throttle);
    hands.gearDown = lever;
}

// The pilot's step flown on, on a copy and by the core itself, with the hands held as they are: whether the wheels come down
// within a second and a half, no harder than this and with nothing but them on the ground.
bool pilotLands(State s, double sink, double bells) {
    if (overWater(s, localOf(s))) return false;
    double came = 0;   // m/s: the sink a step before. The wheels take two of eight metres a second off in the step they touch in, and it is what they met that counts.
    for (int i = 0; i < 75; ++i) {
        const Local L = localOf(s);
        const double over = overGround(s, L);
        if ((s.gear || hasLegs(s)) && over < 25) {
            const V3 up = irot(s.q, L.up);
            const bool clean = over + body(up) >= BRUSH && over + tail(up) >= bells && std::fabs(up.y) < BANKED && std::fabs(s.w.z) < SPUN && std::fabs(L.beta) < ASKEW;
            if (over + wheelHeight(s,up) <= 0 || over + body(up) < BRUSH)
                return supportedGear(s) && std::fmax(-L.vs, came) <= sink && clean;
        }
        came = -L.vs;
        double throttle = 0;
        s.rcs = {0, 0, 0};
        s.nozzleCmd = 0;
        pilotFlies(s, L, &throttle);
        driveFollows(s, throttle);
        integrate(s);
        ++s.n;
    }
    return false;
}

// The pilot's step flown on for as long, with the hands held: whether the craft is still off the ground, and from there as safe
// to be let down, or to go round, as it must be for a pilot to have it.
bool pilotFliesOn(State s) {
    for (int i = 0; i < 75; ++i) {
        const Local L = localOf(s);
        const V3 up = irot(s.q, L.up);
        const double over = overGround(s, L);
        if (over < 25 && over + under(up, supportedGear(s)) <= 0) return false;
        if (s.sys.enabled && over < 25 && over + wheelHeight(s,up) <= 0) return false;
        double throttle = 0;
        s.rcs = {0, 0, 0};
        s.nozzleCmd = 0;
        pilotFlies(s, L, &throttle);
        driveFollows(s, throttle);
        integrate(s);
        ++s.n;
    }
    return judge(s, localOf(s), 1e9).good;
}

// Whether the tail has room as the nose comes up: near the ground a hard pull swings it down at ten metres a second, faster than
// the look ahead has it stopped. So it is counted where it will be once the nose has been, with the turning the craft has.
bool tailHasRoom(const State& s, const Local& L) {
    const double over = overGround(s, L);
    if (over > 30 || s.w.y <= 0) return true;
    const double stops = STOPS * std::fmax(0.3, -feel(rideOf(s, L), skyOf(s, L)).least.y);
    return over + tail(irot(s.q, L.up)) - TAIL * s.w.y * (TAIL_LATE + s.w.y / (2 * stops)) > (overWater(s, L) ? 0 : TAIL_MOST);
}

// Whether the step the pilot's hands make from here may stand, as guardPilot judges it: flown on a copy, and a recovery from where it leads still good.
bool handsStand(State s, const Local& L) {
    const double floor = judge(s, L, 1e9).look.high;
    double power = 0;
    pilotFlies(s, L, &power);
    driveFollows(s, power);
    integrate(s);
    ++s.n;
    const Local M = localOf(s);
    if (!tailHasRoom(s, M)) return false;
    return judge(s, M, floor).good || (supportedGear(s) && pilotLands(s, HARD, SCRAPE));
}

// ---- who flies ----------------------------------------------------------------------------------

// Whether ground stands beside a craft that hovers, near enough and high enough to be walked or blown into: any of it within HOVER_NEAR m that is higher than the
// ground under the craft by HOVER_STEP and reaches the craft's own height. The hover keeps off walls by itself (hover.cpp), and in still air it does; in the Range's
// wind, 35 m/s and gusting behind a ridge, a stick held over walked it into the gorge's wall with the guard silent (an attack's find, 2026-12-25). So in air
// that fast, beside such ground, the hover is watched as a pilot is: taken at the last moment at which the guard's own way out, up and away, still misses.
bool wallBeside(const State& s, const Local& L) {
    const double t = timeOf(s);
    const V3 place = earthFixed(s.r, t);
    if (!groundUneven(place, 2 * HOVER_NEAR)) return false;
    const V3 up = unit(place), east = unit(cross(V3{0, 0, 1}, up)), north = cross(up, east);
    const double under = groundHeight(place, t);
    for (int ring = 1; ring <= 2; ++ring)
        for (int i = 0; i < 8; ++i) {
            const double a = i * PI / 4, far = HOVER_NEAR * ring / 2;
            const double high = groundHeight(place + (east * std::cos(a) + north * std::sin(a)) * far, t);
            if (high > under + HOVER_STEP && high > L.alt - HOVER_UNDER) return true;
        }
    return false;
}

int silentFor(const State& s, const Local& L) {
    if (s.crashed || s.dock.held) return OC_GUARD_NO_WRECK;
    if ((s.onGround || s.deck.onDeck) && (!s.sys.enabled || supportedGear(s))) return OC_GUARD_NO_GROUND;
    if ((s.sas == OC_SAS_DECK && s.deck.armed) || (hoverKeepsClear(s) && !(L.tas > HOVER_BLOWN && wallBeside(s, L)))) return OC_GUARD_NO_DECK;
    if (L.alt > topFor(-L.vs)) return OC_GUARD_NO_HIGH;
    return OC_GUARD_NO_NONE;
}

void take(State& s, const Verdict& v) {
    GuardState& k = s.guard;
    k.low = v.look.low;
    k.keep = v.keep;
    k.flying = 1;
    k.holds = 0;
    k.plan = v.plan;
    k.way = v.way;
    k.round = v.round;
    ++k.saves;
    k.since = s.n;
    k.load = 0;
}

bool hasFree(const State& s) { return s.tv.free == OC_HANDS_FREE; }

void giveBack(State& s, const Local& L) {
    GuardState& k = s.guard;
    k.flying = 0;
    k.holds = 0;
    k.doing = OC_GUARD_DO_NONE;
    k.since = s.n;
    k.next = 0;
    k.hopeless = 0;
    // The bells back to the normal law, which does not turn on them; thrust vectoring and free hands have them as they are. But so
    // near the ground the mode is not to be had, and what the guard flew on its bells does not count as its flying.
    if ((!s.tv.on && !hasFree(s)) || s.autoMode != OC_AUTO_OFF || (s.tv.on && overGround(s, L) < tv::CLEAR_M)) tvYield(s, OC_TV_NO_NONE);
    // The pilot's own law holds a pitch and a bank: from here on, those the craft is about to have, so that it is asked at
    // first for the very rates it is turning at, and nothing jumps.
    s.thetaT = L.pitch;
    s.phiT = L.roll;
    s.atmoLaw = 0;
    s.holdValid = 0;
}

// On its wheels the craft is the pilot's, but for three ways of throwing it over at speed: the stick held forward until it
// stands on its nose wheel, or back until it goes over its tail, and the pedals held in until it skids over a wing. The pitch
// the law holds is kept from going under level and from putting the tail further into the runway than a rotation pulled as hard
// as the stick allows does (1.7 m, test_tv.cpp); and a pedal that drives a skid further is not passed on. A pilot who does none
// of it meets nothing.
void rollOn(State& s, const Local& L, double* throttle) {
    const Controls asked = hands;
    if (L.tas > ROLL_FAST) {
        const double off = std::fabs(L.beta) > std::fabs(L.roll) ? -L.beta : L.roll;   // the way it is going over
        if (std::fabs(off) > ROLL_SKID && hands.yaw * off < 0) hands.yaw = 0;
    }
    if (hands.pitch < 0 && s.thetaT < ROLL_NOSE + 0.01) hands.pitch = 0;
    if (L.pitch < ROLL_NOSE && s.thetaT < ROLL_NOSE) s.thetaT = ROLL_NOSE;
    const double depth = -(overGround(s, L) + tail(irot(s.q, L.up)));   // m of tail in the runway, and a moment on
    if (depth + 0.15 * TAIL * s.w.y > ROLL_TAIL) { s.thetaT = std::fmin(s.thetaT, L.pitch); if (hands.pitch > 0) hands.pitch = 0; }
    pilot(s, L, throttle);
    hands = asked;
}

// And on its wheels where something stands, towers or hills, it is braked before it can no longer stop short of that: the brakes held and the drive shut for as long as
// the way ahead is shorter than they take, and the craft the pilot's again the moment it is not. The stick, the pedals and the wheels' lever stay the pilot's
// throughout: pulled off the ground it flies, and is watched as anything that flies. What the brakes take was measured on the runway (test_guard.cpp,
// braked_before_what_stands): 3.6 m/s2 at a walk and more with speed, light or full. On the hover's wheels it is the hover's. (Set down in a street or a valley
// and driven on, the craft met a tower at 13 m/s and a slope at 90 with the guard silent: an attack with the hover's hands, 2026-12-25.)
bool brakedShort(State& s, const Local& L, double* throttle) {
    if (s.hover.on) return false;
    const Sky a = skyOf(s, L);
    if ((a.town < 0 && !a.hills) || a.water) return false;
    const Ride b = rideOf(s, L);
    const double fast = std::hypot(b.v.x, b.v.y);
    if (fast < ROLL_CREEPS) return false;
    const double takes = (fast + ROLL_GAINS) * (fast + ROLL_GAINS) / (2 * ROLL_BRAKES) + ROLL_LAG * fast + REACH + ROLL_SHORT;
    if (fitAhead(b, a, V3{b.v.x, b.v.y, 0} * (1 / fast), takes) >= takes) return false;
    const Controls asked = hands;
    hands.throttle = 0;
    hands.brake = 1;
    rollOn(s, L, throttle);
    *throttle = 0;
    hands = asked;
    s.guard.doing = OC_GUARD_DO_BRAKE;
    return true;
}

// A crew's laws begin from the pitch and the bank they are handed, and hold them at first: they are handed a craft that flies
// on its wing, the right way up, not going down, and turning little.
bool crewCanHave(const State& s, const Local& L) {
    if (s.tv.flying) return false;
    const V3 up = irot(s.q, L.up);
    return L.vs > 0 && L.pitch > 0 && -up.z > LEVEL_LEAN && norm(s.w) < 0.5 && feel(rideOf(s, L), skyOf(s, L)).wing > WING_FLIES;
}

// The craft is safe to give back once the pull has gone out of it, the right way up and fast enough to fly on its wing: going
// away, once it climbs; gliding, on its path again and with twice the flare's height under it; landing, once the pilot's own
// hands would put it down well.
bool recovered(const State& s, const Local& L, const Ride& b, const Sky& a, const Feel& f, const Ask& k, double over) {
    if (a.plan == LAND) return (s.n - s.guard.since) % 5 == 4 && (pilotLands(s, GENTLE, GENTLE_TAIL) || pilotFliesOn(s));
    if (k.doing == OC_GUARD_DO_ROLL || norm(s.w) > 0.35 || !passes(b, a)) return false;
    // Hands that have the bells need no wing: once the craft climbs, steady, they have it, if a second and a half of what they are
    // doing leaves it as safe. (It was kept until the wing gave 1.7 g, for up to half a minute after a save at a walk.)
    if (f.wing < WING_FLIES) return a.plan == OUT && (s.tv.on || hasFree(s)) && hands.throttle > BELLS_LIT && L.vs > 3 && (s.n - s.guard.since) % 5 == 4 && pilotFliesOn(s);
    double push;
    if (a.plan == GLIDE) return std::fabs(rises(b, a, f, over, &push) - b.v.z) < 3 && over > 40 + 2 * flareNeeds(-b.v.z);
    return L.vs > 1.5 && k.doing == OC_GUARD_DO_EASE && (b.left > RESERVE || b.left <= 0 || judge(b, a, 1e9).good);
}

// Saved, and nobody takes it. What free hands let go of holds its nose where it is, whatever the lever says; and a craft given back climbing, with a lever
// that cannot hold it up, slows, stalls, falls, and is saved again, for as long as nobody touches it. A save that leads to the next save is not a save. So
// with no hand on the stick the guard goes on: it levels the craft, at a speed the wing is sure of, and gives it back there if the lever as it stands holds
// that; if not it keeps it so, at what power that takes, until a hand is on the stick. That hand has it at once, to stall it again if it likes: this
// limits nothing that anybody does.
bool handsOff() { return std::fabs(hands.pitch) < STILL && std::fabs(hands.roll) < STILL && std::fabs(hands.yaw) < STILL; }
bool keptLevel(const State& s, const Local& L, const Ride& b, const Sky& a, const Feel& f, double over) {   // whether it may be given back from that
    if (!handsOff()) return true;
    const bool level = over > HOLD_OVER && std::fabs(L.vs - HOLD_CLIMB) < HOLD_SINK && std::fabs(speedsUp(b, a, f).z) < HOLD_FALLS && norm(s.w) < HOLD_TURN && -f.up.z > HOLD_LEAN && f.wing > 0.8 * HOLD_WING && a.needs <= 0 && a.comes <= 0;
    if (!level) return false;
    // the drag in level flight at the slowest it would be let come to: if the lever makes that good, the craft, let go faster, slows no further than to there
    const double slower = std::fmin(1.0, HOLD_WING / f.wing), qS = f.qS * slower, mach = f.mach * std::sqrt(slower), cn = a.weight * a.mass / qS;
    return grab(hands.throttle) * T_MAX * forecastDrive(s) > HOLD_SURE * qS * (cd0(mach) + cn * sineFor(cn, mach, std::sin(ATTACK)));
}

// What a recovery promised rested on a model of the craft and on the wind it felt when it began. So it is looked at again as it
// is flown, ten times a second, and if another has become clearly the better one from here, or this one no longer ends as it
// should, that takes its place. Each such change gains height, so that it cannot go to and fro between two.
void thinkAgain(State& s, const Local& L) {
    GuardState& k = s.guard;
    if (k.plan == GLIDE || (s.n - k.since) % 5 != 0) return;
    const Ride b = rideOf(s, L);
    Sky a = skyOf(s, L);
    const Verdict v = judge(b, a, 1e9, true);
    a.plan = k.plan;
    a.gear = (a.plan != OUT && a.canLower) || a.gear;
    a.way = k.way;
    a.round = k.round;
    const Look l = lookAhead(b, a);
    const bool holds = l.touched ? l.touched > 0 : l.low >= std::fmin(k.keep, k.low) - SLACK, lands = v.look.touched > 0;
    if (holds ? k.plan == OUT && v.plan == OUT && v.look.low > l.low + 3 * SLACK : lands || (!v.look.touched && v.look.low > l.low + SLACK)) {
        k.plan = v.plan;
        k.way = v.way;
        k.round = v.round;
    }
}

}   // namespace

double guardLook(const State& s) {   // from what is solid: the trees are not
    const Local L = localOf(s);
    Sky a = skyOf(s, L);
    a.bare = true;
    return judge(rideOf(s, L), a, 1e9).look.low;
}

double guardReach(const State& s, const Local& L) { return worstLoss(s, L); }

bool guardSafe(const State& s) {
    const Local L = localOf(s);
    if (L.alt > topFor(-L.vs)) return true;
    const Ride b = rideOf(s, L);
    const Sky a = skyOf(s, L);
    if (std::fmin(b.at.z - groundUnder(b, a) - treesUnder(b, a), b.at.z - tallest(a)) > worstLoss(s, L)) return true;
    return judge(b, a, 1e9).good && tailHasRoom(s, L);
}

int guardAlone(const State& s) {
    const Local L = localOf(s);
    const Verdict now = judge(s, L, 1e9);
    return now.good ? (int)leftAlone(now.spare, now.look.kind, s.tv.on || s.tv.flying || hasFree(s), L) : 0;
}

bool guardCan(const State& s) {
    const Local L = localOf(s);
    const Look l = judge(s, L, 1e9).look;
    return good(l, skyOf(s, L), l.high);
}

int guardFly(State& s, const Local& L, double* throttle) {
    thinkAgain(s, L);
    const Ride b = rideOf(s, L);
    Sky a = skyOf(s, L);
    const Feel f = feel(b, a);
    a.plan = b.left > 0 ? s.guard.plan : f.wing < SPENT ? GLIDE : OUT;
    a.holds = s.guard.holds != 0;
    a.way = s.guard.way;
    a.round = s.guard.round;
    const double over = b.at.z - groundUnder(b, a);
    // A landing begun is landed, whatever the lever says; and wheels that are down stay down until the craft is given back. Folded low
    // over a wood they made the tops of the trees its ground in the middle of a pull, thirteen metres higher, and it flew on under
    // them with the nose held down. (Thrown levers over the city found it, 2026-12-24.)
    s.gear = a.plan != OUT || hands.gearDown || s.gear ? 1 : 0;
    a.gear = supportedGear(s);
    s.brake = clampd(hands.brake, 0, 1);
    s.steer = 0;
    looksAbout(b, a, 0);
    const Ask k = recovery(b, a, f, over, OC_DT);
    // It flies on the drive's own bells, as thrust vectoring does, whether that mode is on or not.
    const V3 off = k.w - s.w;
    tv::turn(s, L, V3{IXX * off.x, IYY * off.y, IZZ * off.z} * GAIN + f.leave);
    s.rcs = f.up * NUDGE;
    s.nozzleCmd = k.nozzle;
    *throttle = k.throttle;
    s.guard.plan = a.plan;
    s.guard.round = a.round;
    s.guard.doing = k.doing;
    s.guard.load = std::fmax(s.guard.load, -f.force.z / (a.mass * G0));
    // A landing, a glide, a crew's flight, the hover's (whose stick is nobody's because the hover is flying) and the tank's last end as they did; and so does a save with a tower of a downtown within HOLD_CLEAR, where to keep the craft would
    // be to fly it on past walls that no look of this recovery has seen, nearer than that look promised (skyline.what_it_promises_there).
    const bool ends = a.plan != OUT || s.gear || s.autoMode != OC_AUTO_OFF || s.hover.on || b.left <= RESERVE || (a.town >= 0 && townHome(a.town) && amongTowers(a.town, placeOf(a, b.at), HOLD_CLEAR, 1e4));
    if (ends) s.guard.holds = 0;
    if (s.guard.holds) return keptLevel(s, L, b, a, f, over) ? 1 : 0;
    if (!recovered(s, L, b, a, f, k, over)) return 0;
    if (ends || f.wing < WING_FLIES || !handsOff()) return 1;
    s.guard.holds = 1;   // over, and nobody takes it: on, to where it flies by itself
    return 0;
}

void guardPilot(State& s, const Local& L, double* throttle) {
    if (ringGuardHas(s)) { ringGuardPilot(s, L, throttle); return; }   // the Ring is what there is to fly into (ring_guard.cpp)
    GuardState& k = s.guard;
    const bool called = s.autoMode != OC_AUTO_OFF;   // a crew: watched as a person is, its own flight too, all the way
    if (!called && k.minds != 1) k.next = 0;   // hands have it from a crew: what was seen through was the crew's flight, not theirs
    if (!called) k.minds = 1;
    else if (!k.minds) k.minds = 2;   // one that began its own flight has had the craft from its first step
    k.silent = silentFor(s, L);
    if (called && (k.silent || (k.minds == 1 && !k.flying && L.alt - tallest(skyOf(s, L)) > worstLoss(s, L)))) {   // on the ground, or over the air; or called where nothing is in reach: it has the craft
        if (k.flying) giveBack(s, L);
        const bool waited = k.minds == 1;
        k.minds = 2;
        if (waited && s.tv.flying) { if (tvBack(s, L, throttle)) return; takesUpAfresh(s, L); }
        whoFlies(s, L, throttle);
        return;
    }
    if (k.silent) {
        if (k.flying) giveBack(s, L);
        k.next = 0;
        k.doing = OC_GUARD_DO_NONE;
        if (k.silent == OC_GUARD_NO_GROUND && s.onGround && !called) { if (!brakedShort(s, L, throttle)) rollOn(s, L, throttle); }
        else if (k.silent == OC_GUARD_NO_GROUND) rollOn(s, L, throttle);
        else whoFlies(s, L, throttle);
        return;
    }
    if (called && k.minds == 1 && !k.flying) {   // called in a dive, upside down or past the stall, it waits until that is over
        if (crewCanHave(s, L)) k.minds = 2;
        else take(s, judge(s, L, 1e9, true));
    }
    if (k.flying) {
        const State was = s;
        if (!guardFly(s, L, throttle)) return;
        // Given back only if the step the pilot's hands then make may stand: else it would be taken again with that very step, and given back, and taken,
        // for as long as the recovery's own end and the judgement of a pilot's step differ. (Out of the gorge: 32 takes of two steps each in one climb.)
        State mine = was;
        giveBack(mine, L);
        if (!called && !handsStand(mine, L)) return;
        s = mine;
        if (called) { k.minds = 2; takesUpAfresh(s, L); }
    }
    const int vectored = called ? s.tv.flying : s.tv.on || s.tv.flying || hasFree(s) || s.hover.on;   // free hands do what the mode does, and more slowly; a crew has neither, but the display's, which flies on the bells
    const bool lever = !called && hands.gearDown != s.gear;   // moved: a landing is a dive with this step, or a dive a landing (a crew has its own, and the hands' is not asked)
    if (lever || vectored != k.vectored) k.next = 0;   // or other hands have it, that can do more
    k.vectored = vectored;
    if (s.n < k.next) { pilotFlies(s, L, throttle); return; }
    const Ride b = rideOf(s, L);
    const Sky a = skyOf(s, L);
    const double over = b.at.z - groundUnder(b, a), clear = std::fmin(over - treesUnder(b, a), b.at.z - tallest(a)) - worstLoss(s, L);
    if (clear > 0) {   // out of reach, for two seconds at the most: in those, falling under full thrust, it can come back in by no more than this
        k.low = over;
        k.keep = KEEP;
        k.hopeless = 0;
        k.next = s.n + 1 + (long long)(2 * grab(clear / (4 * L.tas + 210)) / OC_DT);
        pilotFlies(s, L, throttle);
        return;
    }
    const Verdict now = judge(b, a, 1e9);
    const double floor = now.look.high;
    k.low = now.look.low;
    k.keep = std::fmin(floor, keepOf(now.look, a));   // a craft lower than that already, climbing away or let down by a careful hand, is only kept from going lower
    k.hopeless = 0;
    const bool swings = s.w.y > 0.05 && overGround(s, L) < 30;   // the nose coming up just over the ground: looked at every step
    const bool stands = a.town >= 0 || a.hills;   // with something near that stands, too: how fast hands can use up the way to a wall was not measured
    const long long alone = now.good && !lever && !swings && !stands && !s.hover.on ? leftAlone(now.spare, now.look.kind, vectored, L) : 0;
    if (alone > 0) {   // far enough: whatever the hands do, the recovery still works when it looks again
        k.next = s.n + alone;
        pilotFlies(s, L, throttle);
        return;
    }
    // Near enough that this very step may be the one too many. So it is flown, on a copy, and judged from where it leads.
    const State was = s;
    pilotFlies(s, L, throttle);
    State then = s;
    double power = *throttle;
    const auto on = [&] { driveFollows(then, power); integrate(then); ++then.n; };
    on();
    Local M = localOf(then);
    const bool room = tailHasRoom(then, M);
    bool safe = judge(then, M, floor).good && room;
    if (!safe && room && supportedGear(then) && pilotLands(then, HARD, SCRAPE) && landsOn(rideOf(then, M), skyOf(then, M))) return;
    // Tumbling, a hair decides which way round a recovery goes, and one that starts right at such an edge may go the other way
    // than it was judged by. There the hands are followed a little further, and the craft is taken before the edge.
    // Free hands on their wing do nothing of the kind, and there the guard waits as long as it does for calm ones.
    if (safe && vectored && now.look.kind != CALM && (now.look.kind == SLOW || s.tv.on || !hasFree(s))) {
        for (int i = 1; i < EDGE; ++i) {
            then.rcs = {0, 0, 0};
            then.nozzleCmd = 0;
            power = 0;
            pilotFlies(then, M, &power);
            on();
            M = localOf(then);
        }
        safe = judge(then, M, floor).good;
    }
    if (safe) return;
    // A crew's step that leads where no recovery is left stands all the same if its own flight from here, flown on a copy by the core, comes
    // through: a landing, a lift-off in a wind, are that. Then it is not asked again before the step that flight was seen through to.
    if (called) {
        const int through = guardCrewThrough(was);
        if (through > 0) { k.next = s.n + through; return; }
    }
    s = was;
    // Let go of the hover where the guard itself has no way out, low over a slope it was sinking onto: the hover is the way out, and keeps the craft.
    // (Taken there by the guard, it stood on its drive and put its tail into the slope: an attack's find, 2026-12-25.)
    if (s.hover.on && s.hover.phase == OC_HOVER_AWAY && !good(now.look, a, floor)) {
        hoverStays(s, L);
        k.next = 0;
        pilotFlies(s, L, throttle);
        return;
    }
    // And a hover that holds, watched beside a wall in fast air (silentFor), is taken only while the guard has a way out of its own: where it has none already,
    // the hover's hold is the better of the two. (Taken there all the same, it was stood on its drive into the ridge: the same attack, flown again.)
    if (hoverKeepsClear(s) && !good(now.look, a, floor)) {
        pilotFlies(s, L, throttle);
        return;
    }
    k.hopeless = !good(now.look, a, floor);
    take(s, now.look.kind == SLOW ? judge(b, a, 1e9, true) : now);
    guardFly(s, L, throttle);
}

void guardTake(State& s, const Local& L) { take(s, judge(s, L, 1e9, true)); }

void guardReset(State& s) { s.guard = GuardState{}; s.ringGuard = RingGuardState{}; }

// The seconds until this much height is gone, sinking so and falling away so: how long the pilot has.
double lasts(double height, double sink, double falls) {
    if (height <= 0) return 0;
    if (sink <= 0.5 && falls <= 0.5) return OC_GUARD_LEFT_MOST;
    falls = std::fmax(0.0, falls);
    const double t = falls > 0.05 ? (std::sqrt(std::fmax(0.0, sink * std::fabs(sink) + 2 * falls * height)) - sink) / falls : height / sink;
    return clampd(t, 0, OC_GUARD_LEFT_MOST);
}

void guardWriteOut(const State& s) {
    const GuardState& k = s.guard;
    std::memset(out, 0, sizeof out);
    out[OC_GUARD_ON] = k.on;
    if (!k.on) return;
    // The marks that close are for hands, whose way out runs out as they close. A crew's step is judged by its own flight ahead as well
    // (guard_crew.cpp), which they cannot show: under a crew they stay open until the guard has the craft.
    const bool crew = s.autoMode != OC_AUTO_OFF && !k.flying;
    if (ringGuardHas(s)) {
        ringGuardWriteOut(s, out);
        if (crew) { out[OC_GUARD_LEFT] = OC_GUARD_LEFT_MOST; out[OC_GUARD_CLOSE] = 0; }
        return;
    }
    const Local L = localOf(s);
    out[OC_GUARD_FLYING] = k.flying;
    out[OC_GUARD_DOING] = k.doing;
    out[OC_GUARD_SILENT] = silentFor(s, L);
    out[OC_GUARD_LOW_M] = k.low;
    out[OC_GUARD_KEEP_M] = k.keep;
    out[OC_GUARD_LOAD] = k.load;
    out[OC_GUARD_SAVES] = k.saves;
    out[OC_GUARD_SINCE] = (s.n - k.since) * OC_DT;
    out[OC_GUARD_HOPELESS] = k.hopeless;
    out[OC_GUARD_LEFT] = OC_GUARD_LEFT_MOST;
    out[OC_GUARD_WAY_U] = 1;
    if (out[OC_GUARD_SILENT] != OC_GUARD_NO_NONE || crew) return;
    // Which way it bends the path, or would, from here; and how long the pilot has if the craft goes on as it goes: until the
    // recovery's least clearance has sunk to what is kept, or in a landing coming down too hard for the gear, until the flare.
    const Ride b = rideOf(s, L);
    Sky a = skyOf(s, L);
    const Feel f = feel(b, a);
    const double over = b.at.z - groundUnder(b, a);
    const bool stands = a.town >= 0 || a.hills;
    if (k.flying) { a.plan = k.plan; a.way = k.way; a.round = k.round; }
    looksAbout(b, a, 0);
    const V3 way = siteDir(rot(s.q, recovery(b, a, f, over, OC_DT).way), timeOf(s));
    out[OC_GUARD_WAY_E] = way.x;
    out[OC_GUARD_WAY_N] = way.y;
    out[OC_GUARD_WAY_U] = way.z;
    if (k.flying) {
        out[OC_GUARD_LEFT] = 0;
        out[OC_GUARD_CLOSE] = 1;
        out[OC_GUARD_OFF] = a.needs > 0 ? a.town >= 0 ? OC_GUARD_OFF_TOWER : OC_GUARD_OFF_HILL : a.comes > CLIMB_LEAST ? OC_GUARD_OFF_HILL : 0;
        return;
    }
    if (std::fmin(over, b.at.z - tallest(a)) > worstLoss(s, L)) return;
    const Verdict v = judge(b, a, 1e9);
    const double sink = -b.v.z, falls = -speedsUp(b, a, f).z;
    out[OC_GUARD_LOW_M] = v.look.low;
    if (v.plan == OUT) out[OC_GUARD_LEFT] = lasts(v.look.low - v.keep, sink, falls);
    else if (sink > HARD) out[OC_GUARD_LEFT] = lasts(over + wheels(f.up) - flareNeeds(sink), sink, falls);
    if (stands && v.good)   // toward something that stands it is not the sink that uses them up but the way ahead: looked at from where that leads
        for (int i = 1; i <= AHEAD; ++i) {
            Ride on = b;
            on.at = on.at + on.v * (OC_GUARD_SHOW_S * i / AHEAD);
            if (judge(on, a, 1e9).good) continue;
            out[OC_GUARD_LEFT] = std::fmin(out[OC_GUARD_LEFT], OC_GUARD_SHOW_S * (i - 0.5) / AHEAD);
            break;
        }
    out[OC_GUARD_CLOSE] = grab(1 - out[OC_GUARD_LEFT] / OC_GUARD_SHOW_S);
}

void guardHash(const State& s, unsigned& h) {
    const GuardState& k = s.guard;
    if (!k.on) return;
    const double v[] = {(double)k.on, (double)k.flying, (double)k.doing, (double)k.silent, (double)k.hopeless, (double)k.saves, (double)k.holds, (double)k.vectored, (double)k.minds, (double)k.plan, (double)k.way, (double)k.round, (double)k.next, (double)k.since, k.low, k.keep, k.load};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
    ringGuardHash(s, h);
}

}   // namespace oc

extern "C" {

void oc_guard(int on) {
    const int was = oc::g.guard.on;
    if (was == (on ? 1 : 0)) return;
    oc::guardReset(oc::g);
    oc::g.guard.on = on ? 1 : 0;
    oc::writeOut();
}

const double* oc_guard_out(void) { return oc::out; }
int oc_guard_out_len(void) { return OC_GUARD_COUNT; }

}   // extern "C"
