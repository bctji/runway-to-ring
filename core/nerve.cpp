// nerve.cpp — see orbit_nerve.h: what flying near and fast is worth. It is shown each step after it has been flown and writes nothing but
// s.nerve. Every number is chosen, and README.md, "Nerve", says what the choices came to in made-up hands. MIT.

#include "deck_internal.h"
#include "internal.h"
#include "orbit_ring_air.h"
#include "skyline.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

double out[OC_NERVE_OUT_COUNT], told[2 * OC_ACT_COUNT], last[OC_NERVE_CALLS * OC_CALL_FIELDS];

// ---- chosen: what runs ---------------------------------------------------------------------------
const double LOOKS = 60;                 // m: what is further off than this is not looked at
const double LOOKS_UP = 240;             // m: but for what stands on legs over one out of town: a bridge over a gorge is gone under with that much air over one's back
const double TOP = 12000;                // m: nor is anything from over this
const double RUNS = 400;                 // points a second at NEAREST and FAST, upright
const double NEAREST = 5, FAST = 200;    // m, m/s
const double FASTEST = 2.5;              // and no more than this many times that for being faster still
const double ON_EDGE = 0.5, ON_BACK = 1; // more of itself on a wing's edge, and on its back
const double FRESH = 3, WEARS = 4;       // s it runs whole after an act, and the time in which what is left of it then falls to a third
const double HOLDS = 1.0 / 3;            // of the melting, near something solid, or
const double PULLS = 4, PULLS_LOW = 300; // g and more, lower than so many m: so that whoever goes straight round for another pass still has it, and whoever dawdles has it banked
// ---- chosen: the acts ----------------------------------------------------------------------------
const double WORTH[OC_ACT_COUNT] = {0, 300, 500, 250, 200, 300, 200, 400, 250, 500, 200, 600, 800, 500, 300, 600};   // points, done middlingly
const double APART = 105;                // m from wall to wall, and no more, to be between them;
const double SCRAPES = 7;                // m from one of them
const int PAIR = 3;                      // steps, for a gap to be one and not the corner of an eye
const double EDGE = 0.85;                // the sine of the lean from which it is done on edge
const double AT_IT = 3, BRINK = 2;       // s left at which it flies at something; and the most there may have been for that to be an act
const double SINKS = 40;                 // m/s down, to be flying at the ground
const double WINGSPAN = 18, SKIMS = 2, AGAIN = 6;    // m; s; and s more before the same counts again
const double ROLL_LOW = 200;             // m: a roll lower than this is near the ground
const double ROUND = 330 * D2R, ABOUT = 150 * D2R;   // rad: how far round is right round, and how far the way has to turn
const double TOWN_ROOFS = 0.55;          // of its tallest tower's height, under which one is among a downtown's roofs
const double STANDS = 4;                 // s

double grab(double x, double lo, double hi) { return x < lo ? lo : x > hi ? hi : x; }

// ---- the chain -----------------------------------------------------------------------------------

double worthOf(const NerveState& k) { return k.sum * (k.links > 1 ? k.links : 1); }

void end(State& s, int how) {
    NerveState& k = s.nerve;
    if (k.sum > 0) {
        ++k.ends;
        k.end = how;
        k.endWorth = worthOf(k);
        k.endLinks = k.links;
        k.endAt = s.n;
        if (how == OC_NERVE_BANKED) {
            k.bank += k.endWorth;
            k.best = std::fmax(k.best, k.endWorth);
        }
    }
    k.sum = k.left = k.loose = 0;
    k.links = 0;
    std::memset(k.had, 0, sizeof k.had);
    std::memset(k.seen, 0, sizeof k.seen);
    k.things = 0;
}

double times(const State& s) { return s.guard.on ? 1 : 2; }

// How often this act has been done at this thing in the chain, with this time.
int timesAt(NerveState& k, int act, int at) {
    for (NerveSeen& w : k.seen) if (w.act == act && w.at == at) return ++w.times;
    k.seen[k.things++ % NERVE_SEEN] = {act, at, 1};
    return 1;
}

// An act done: its points in tens, by how it was done (1: middlingly) and how often it is in the chain already. at: the thing it was done at, a
// wall, a roof or a gap: another one is as good as new, and only the same again is worth less; 0 for an act that is at nothing, where the act itself is.
void call(State& s, int act, double size, double how, int at = 0) {
    NerveState& k = s.nerve;
    ++k.had[act];
    const int nth = at ? timesAt(k, act, at) : k.had[act];
    const double worth = 10 * std::floor(std::fmax(1.0, WORTH[act] * how * times(s) / nth / 10) + 0.5);
    if (k.had[act] == 1) ++k.links;
    k.sum += worth;
    k.left = OC_NERVE_MELT_S;
    k.idle = 0;
    k.calls[k.called++ % NERVE_CALLS] = {act, k.had[act], size, worth, s.n};
    const bool most = act == OC_ACT_ROUND || act == OC_ACT_SLIDE;
    if (!k.count[act]++ || (most ? size > k.size[act] : size < k.size[act])) k.size[act] = size;
}

double swift(double v) { return grab(v / 150, 0.4, 2.5); }   // how much of an act's worth is its speed: 1 at 150 m/s

// ---- what there is about the craft ---------------------------------------------------------------

struct About {
    V3 up;              // body axes
    V3 v;               // m/s over the turning Earth, start's axes
    V3 at;              // m, start's axes
    double speed, sinks;
    double over;        // m from the craft's lowest point to the ground under it
    double gap, past;   // m to the nearest solid thing, m/s past it
    V3 way;
    double left;        // s, going on so, to what it flies at; 99 with nothing
    int town;
    V3 there;           // where it is in that town's own ways, m
    Passing by;
    // about the Ring (lookRing): the wall it goes along, counted from 1, and m from it; the yoke it is under, counted from 1, and m of air over its back
    int wall = 0, yoke = 0;
    double toWall = 999, room = 999;
};

// The ground where it is not level, m from the craft: the nearest of it on eight ways out from under it, with the way there.
double slopeGap(const State& s, V3 at, V3 e, V3 n, V3 up, double alt, double most, V3* way) {
    static const double OUT[] = {6, 14, 26, 42};
    const double t = timeOf(s);
    double least = most;
    for (int i = 0; i < 8; ++i) {
        const double c = std::cos(i * PI / 4), q = std::sin(i * PI / 4);
        double wasOff = 0, wasOver = alt - groundHeight(earthFixed(at, t), t);
        for (const double off : OUT) {
            const double over = alt - groundHeight(earthFixed(at + (e * c + n * q) * off, t), t);
            const double where = over < 0 && wasOver > 0 ? wasOff + (off - wasOff) * wasOver / (wasOver - over) : off, drop = std::fmax(0.0, over);
            const double far = std::sqrt(where * where + drop * drop);
            if (far < least) { least = far; *way = ((e * c + n * q) * where - up * drop) * (1 / std::fmax(1e-6, far)); }
            if (over < 0) break;
            wasOff = off;
            wasOver = over;
        }
    }
    return least;
}

About look(const State& s) {
    About a;
    const double t = timeOf(s), rm = norm(s.r), alt = rm - RE;
    const V3 up = s.r * (1 / rm), v = s.v - cross(V3{0, 0, WE}, s.r);
    a.up = irot(s.q, up);
    a.speed = norm(v);
    a.sinks = -dot(v, up);
    a.v = alongStart(earthFixed(v, t));
    a.at = fromStart(earthFixed(s.r, t));
    const double down = reaches(a.up * -1.0);
    const bool uneven = groundUneven(earthFixed(s.r, t), 100);
    a.over = alt - (uneven ? groundHeight(earthFixed(s.r, t), t) : 0) - down;
    a.gap = 999;
    a.way = {0, 0, -1};
    a.left = 99;
    const V3 upThere = alongStart(earthFixed(up, t));
    // The ground counts but for whoever comes to land on it.
    const bool lands = s.gear && a.over < LOOKS;
    if (!lands) {
        a.gap = std::fmax(0.0, a.over);
        a.way = upThere * -1.0;
        if (uneven) {
            const V3 east = unit(cross(V3{0, 0, 1}, up)), north = cross(up, east);
            V3 way{0, 0, 0};
            const double side = slopeGap(s, s.r, east, north, up, alt - down, a.gap, &way);
            if (side < a.gap) { a.gap = std::fmax(0.0, side - 6); a.way = alongStart(earthFixed(way, t)); }   // from its middle, and so less its half height and a little
        }
        if (a.sinks > SINKS) a.left = std::fmax(0.0, a.over) / a.sinks;
        if (uneven && a.speed > SINKS) {   // what it flies at where the ground is not level: along its way, a tenth of a second at a time
            for (int i = 1; i <= 10 * AT_IT; ++i) {
                const V3 on = s.r + v * (0.1 * i);
                if (norm(on) - RE - groundHeight(earthFixed(on, t), t) < 2) { a.left = std::fmin(a.left, 0.1 * i); break; }
            }
        }
    }
    const V3 place = earthFixed(s.r, t);
    a.town = alt < 1500 ? townAbout(place, AT_IT * a.speed + LOOKS, t) : -1;
    if (a.town >= 0) {
        Posed p;
        p.at = a.there = inTown(a.town, place);
        p.x = alongTown(a.town, earthFixed(rot(s.q, {1, 0, 0}), t));
        p.y = alongTown(a.town, earthFixed(rot(s.q, {0, 1, 0}), t));
        p.z = alongTown(a.town, earthFixed(rot(s.q, {0, 0, 1}), t));
        a.by = passing(a.town, p, alongTown(a.town, earthFixed(v, t)), LOOKS, (AT_IT + 0.5) * a.speed);
        if (a.by.gap < a.gap && a.by.gap < LOOKS) { a.gap = a.by.gap; a.way = outOfTown(a.town, a.by.way); }
        if (a.by.above < 0 && !townHome(a.town)) {
            const Passing high = passing(a.town, p, alongTown(a.town, earthFixed(v, t)), LOOKS_UP, 0);
            if (high.above >= 0) { a.by.above = high.above; a.by.under = high.under; }
        }
        if (a.speed > OC_NERVE_SLOW) a.left = std::fmin(a.left, a.by.ahead / a.speed);
    }
    if (a.gap > LOOKS) a.gap = 999;
    a.past = norm(a.v - a.way * dot(a.v, a.way));
    return a;
}

// ---- about the Ring ----------------------------------------------------------------------------------
// In the open Ring (OC_NERVE_RING) what is near is its floor, its rim walls with the terraces at their feet, and the yokes across it (orbit_core.h); up is the
// way to its axis; and the craft's way is its way over the floor, which goes round with the wheel. So the same acts are done there: low over the floor, along
// a wall, on its back, a roll, a loop, the way turned about, Mach 1 under the air's top, at the floor and away; and under a yoke with less than LOOKS over the
// back, which is 240 m up, where the air is a hundredth and the wing carries nothing. The lakes, the houses and the bridges are the page's and not solid: the
// core knows nothing of them (INVARIANTS, GJ2).

const double RING_TOP = OC_RING_FLOOR_M - OC_RING_RIM_M;   // m over the floor: the walls' tops

// Whether nerve looks at the Ring now: asked to, the open one, and the craft in its band, between the walls and under their tops.
bool aboutRing(const State& s, deck::Over* o, deck::Frame* f) {
    if (s.nerve.on != OC_NERVE_RING || !ring.valid || !ringOpen(s)) return false;
    *f = deck::frameAt(timeOf(s));
    *o = deck::overOf(s.r, s.v, *f);
    return o->h > -5 && o->h < RING_TOP && std::fabs(o->c) < OC_RING_WIDTH_M / 2;
}

// m from a place in the band to the nearer wall or its terraces, with the way there in the floor's ways (spinward, along the axis, up): c across, h over the
// floor, half and low how far the craft reaches that way and down; open, m inside the deck's sector, where the terraces end and the wall is thin.
double wallGap(double c, double h, double half, double low, double open, V3* way) {
    const double ac = std::fabs(c) + half, at = h - low;
    double least = 999;
    for (int k = 0; k <= OC_TERRACES; ++k) {
        const double face = OC_RING_LAND_M + k * OC_TERRACE_WIDE_M, top = k < OC_TERRACES ? (k + 1) * OC_TERRACE_TALL_M : RING_TOP;
        const double dx = std::fmax(face - ac, 0.0), dz = std::fmax(at - top, 0.0), far = std::hypot(std::hypot(dx, dz), open);
        if (far < least) { least = far; *way = far > 1e-6 ? V3{0, (c < 0 ? -dx : dx) / far, -dz / far} : V3{0, c < 0 ? -1.0 : 1.0, 0}; }
    }
    return least;
}

// The yoke over or ahead of a place: its number from 1, how far along the floor's arc the place is from under its edge (0 under it), and the m between a
// height and its underside.
int yokeAt(double th, double rho, double top, double* off, double* room) {
    const double step = 2 * PI / OC_RING_SPOKES, k = std::round(th / step), across = std::fabs(rho * std::sin(th - k * step));
    *off = std::fmax(across - OC_YOKE_HALF_M, 0.0);
    *room = (rho - top) - OC_YOKE_R1_M;
    return ((int)k % OC_RING_SPOKES + OC_RING_SPOKES) % OC_RING_SPOKES + 1;
}

About lookRing(const State& s, const deck::Over& o, const deck::Frame& f) {
    About a;
    const V3 upW = deck::fromRing(f, o.out * -1.0), acrossW = deck::fromRing(f, V3{0, o.c < 0 ? -1.0 : 1.0, 0});
    a.up = irot(s.q, upW);
    a.v = {o.us, o.cd, o.hd};
    a.at = {OC_RING_FLOOR_M * o.th, o.c, o.h};
    a.speed = norm(a.v);
    a.sinks = -o.hd;
    a.town = -1;
    a.there = {0, 0, 0};
    a.by = Passing{};
    const double down = reaches(a.up * -1.0), high = reaches(a.up), half = reaches(irot(s.q, acrossW));
    a.over = o.h - down;
    a.gap = 999;
    a.way = {0, 0, -1};
    a.left = 99;
    // The floor counts but for whoever comes to land on it.
    const bool lands = s.gear && a.over < LOOKS;
    if (!lands) {
        a.gap = std::fmax(0.0, a.over);
        if (a.sinks > SINKS) a.left = std::fmax(0.0, a.over) / a.sinks;
    }
    // the walls: along one within LOOKS it is that wall of that sixth of the wheel, and another sixth's is another wall
    const double in = OC_DECK_ARC_M / 2 / OC_RING_FLOOR_M - std::fabs(wrap(o.th - OC_DECK_ANGLE_DEG * D2R)), open = in > 0 ? o.rho * std::sin(std::fmin(in, PI / 2)) : 0;
    V3 way{0, 0, 0};
    a.toWall = wallGap(o.c, o.h, half, down, open, &way);
    if (a.toWall < LOOKS) {
        const int sixth = (int)std::floor(wrap(o.th) / (2 * PI / OC_RING_SPOKES) + OC_RING_SPOKES) % OC_RING_SPOKES;
        a.wall = 5001 + (o.c < 0 ? 0 : 1) + 2 * sixth;
        if (a.toWall < a.gap) { a.gap = a.toWall; a.way = way; }
    }
    // a yoke: under it, with so much over the back; or its face ahead
    double off, room;
    const int yoke = yokeAt(o.th, o.rho, high, &off, &room);
    if (room >= 0 && std::hypot(off, room) < LOOKS) {
        if (off <= 0) { a.yoke = yoke; a.room = room; }
        if (std::hypot(off, room) < a.gap) { a.gap = std::hypot(off, room); a.way = off > 0 ? unit(V3{o.us < 0 ? -off : off, 0, room}) : V3{0, 0, 1}; }
    }
    // what it flies at: along its way over the floor a tenth of a second at a time, the floor's curve followed, as a craft that flies level over it does
    if (a.speed > SINKS) {
        for (int i = 1; i <= 10 * AT_IT; ++i) {
            const double t = 0.1 * i, h = o.h + o.hd * t, c = o.c + o.cd * t, th = o.th + o.us / o.rho * t;
            V3 none{0, 0, 0};
            double ahead, over;
            yokeAt(th, OC_RING_FLOOR_M - h, high, &ahead, &over);
            const bool struck = (!lands && h - down < 2) || wallGap(c, h, half, down, open, &none) < 2 || (ahead <= 0 && over < 2 && over > -(OC_YOKE_R1_M - OC_YOKE_R0_M) - 2 * high);
            if (struck) { a.left = std::fmin(a.left, t); break; }
        }
    }
    if (a.gap > LOOKS) a.gap = 999;
    a.past = norm(a.v - a.way * dot(a.v, a.way));
    return a;
}

// ---- the acts ------------------------------------------------------------------------------------

void between(State& s, const About& a) {
    NerveDoing& d = s.nerve.doing;
    const int left = a.town >= 0 ? a.by.left + 1 : 0, right = a.town >= 0 ? a.by.right + 1 : 0;
    const bool in = left && right && a.by.apart < APART;
    if (d.left && (!in || left != d.left || right != d.right)) {
        if (d.pairFor >= PAIR) {
            const bool edge = d.apartLean > EDGE;
            call(s, edge ? OC_ACT_EDGE : OC_ACT_THREAD, d.apart, swift(d.apartFast) * grab((APART - d.apart) / 52, 0.3, 1.5), d.left < d.right ? d.left * 1000 + d.right : d.right * 1000 + d.left);
        }
        d.left = d.right = d.pairFor = 0;
    }
    if (in && a.speed > OC_NERVE_SLOW) {
        if (!d.left) { d.left = left; d.right = right; d.apart = 1e9; }
        ++d.pairFor;
        if (a.by.apart < d.apart) { d.apart = a.by.apart; d.apartFast = a.speed; d.apartLean = std::fabs(a.up.y); }
    }
}

void past(State& s, const About& a) {
    NerveDoing& d = s.nerve.doing;
    int wall = 0, roof = 0;
    double near = OC_ACT_SHAVE_M, over = OC_ACT_SHAVE_M;
    if (a.wall && a.speed > OC_NERVE_SLOW && a.toWall < near) { near = a.toWall; wall = a.wall; }   // a wall of the Ring's
    if (a.town >= 0 && a.speed > OC_NERVE_SLOW) {
        if (a.by.apart > 0 && a.by.apart < APART) near = SCRAPES;   // with a wall on either side it is the gap that is told of, but for one this near
        if (a.by.left >= 0 && a.by.toLeft < near) { near = a.by.toLeft; wall = a.by.left + 1; }
        if (a.by.right >= 0 && a.by.toRight < near) { near = a.by.toRight; wall = a.by.right + 1; }
        if (a.by.below >= 0 && a.by.over < over) { over = a.by.over; roof = a.by.below + 1; }
    }
    if (d.shaved && wall != d.shaved) call(s, OC_ACT_SHAVE, d.shave, swift(d.shaveFast) * (1.5 - 1.2 * d.shave / OC_ACT_SHAVE_M), d.shaved);
    if (wall != d.shaved) { d.shaved = wall; d.shave = 1e9; }
    if (wall && near < d.shave) { d.shave = std::fmax(0.0, near); d.shaveFast = a.speed; }
    if (d.roofed && roof != d.roofed) call(s, OC_ACT_ROOF, d.roof, swift(d.roofFast) * (1.5 - 1.2 * d.roof / OC_ACT_SHAVE_M), d.roofed);
    if (roof != d.roofed) { d.roofed = roof; d.roof = 1e9; }
    if (roof && over < d.roof) { d.roof = over; d.roofFast = a.speed; }
    const int floor = a.speed <= OC_NERVE_SLOW ? 0 : a.town >= 0 ? a.by.above + 1 : a.yoke ? 5100 + a.yoke : 0;   // a tower's floor on legs, or a yoke of the Ring's
    const double roomHere = a.town >= 0 ? a.by.under : a.room;
    if (d.under && !floor) call(s, OC_ACT_UNDER, d.roomy, swift(d.underFast) * grab(1.5 - d.roomy / OC_NERVE_NEAR_M, 0.5, 1.5), d.under);
    if (!floor || !d.under) { d.under = floor; d.roomy = 1e9; }   // one floor after another is under them all
    if (floor && roomHere < d.roomy) { d.roomy = roomHere; d.underFast = a.speed; }
}

void atIt(State& s, const About& a) {
    NerveDoing& d = s.nerve.doing;
    if (a.left < AT_IT) {
        if (d.brink <= 0 || a.left < d.brink) { d.brink = std::fmax(a.left, 0.01); d.brinkFast = a.speed; }
    } else if (d.brink > 0) {
        if (d.brink < BRINK) call(s, OC_ACT_BRINK, d.brink, swift(d.brinkFast) * grab((BRINK + 0.2 - d.brink) / 1.2, 0.2, 1.6));
        d.brink = 0;
    }
}

void lowOver(State& s, const About& a) {
    NerveDoing& d = s.nerve.doing;
    if (!s.gear && a.over < WINGSPAN && a.speed > OC_NERVE_SLOW + 20) {
        if (d.lowFor <= 0) d.low = 1e9;
        d.lowFor += OC_DT;
        d.low = std::fmin(d.low, std::fmax(0.0, a.over));
        if (d.lowFor >= SKIMS) { call(s, OC_ACT_SHADOW, d.low, swift(a.speed) * (1.4 - d.low / WINGSPAN)); d.lowFor = -AGAIN; }
    } else if (d.lowFor > 0) d.lowFor = 0;
    else if (d.lowFor < 0) d.lowFor = std::fmin(0.0, d.lowFor + OC_DT);
    if (a.up.z > 0.5 && a.gap < OC_NERVE_NEAR_M && a.speed > OC_NERVE_SLOW) {
        if (d.backFor <= 0) d.back = 1e9;
        d.backFor += OC_DT;
        d.back = std::fmin(d.back, a.gap);
        if (d.backFor >= 1) { call(s, OC_ACT_BACK, d.back, swift(a.speed) * (1.4 - d.back / OC_NERVE_NEAR_M)); d.backFor = -AGAIN; }
    } else if (d.backFor > 0) d.backFor = 0;
    else if (d.backFor < 0) d.backFor = std::fmin(0.0, d.backFor + OC_DT);
}

void turning(State& s, const About& a) {
    NerveDoing& d = s.nerve.doing;
    // about its nose
    if (std::fabs(s.w.x) > 20 * D2R) {
        if (d.rolled * s.w.x <= 0) { d.rolled = 0; d.rollLow = 1e9; }
        d.rolled += s.w.x * OC_DT;
        d.rollLow = std::fmin(d.rollLow, a.over);
        if (std::fabs(d.rolled) >= ROUND) {
            if (d.rollLow < ROLL_LOW) call(s, OC_ACT_ROLL, std::fmax(0.0, d.rollLow), swift(a.speed) * (1.5 - d.rollLow / ROLL_LOW));
            d.rolled -= d.rolled > 0 ? 2 * PI : -2 * PI;
            d.rollLow = 1e9;
        }
    } else d.rolled = 0;
    // nose over tail, which a hard turn is not: there the wings stand up and down
    if (std::fabs(s.w.y) > 4 * D2R && std::fabs(a.up.y) < 0.6 && d.looped * s.w.y >= 0) {
        if (d.looped == 0) d.loopLow = 1e9;
        d.looped += s.w.y * OC_DT;
        d.loopSlack = 0;
    } else if (d.looped != 0 && (d.loopSlack += OC_DT) > 0.6) d.looped = d.loopSlack = 0;
    if (d.looped != 0) {
        d.loopLow = std::fmin(d.loopLow, a.over);
        if (std::fabs(d.looped) >= ROUND) {
            if (d.loopLow < OC_ACT_LOW_M) call(s, OC_ACT_LOOP, std::fmax(0.0, d.loopLow), 1.6 - d.loopLow / OC_ACT_LOW_M);
            d.looped = d.loopSlack = 0;
        }
    }
    // the way over the ground
    const double level = std::hypot(a.v.x, a.v.y);
    if (level < OC_NERVE_SLOW || a.over > OC_ACT_LOW_M) { d.coursed = 0; d.turned = d.turnLoad = 0; return; }
    const double course = std::atan2(a.v.x, a.v.y), by = d.coursed ? wrap(course - d.course) : 0, rate = by / OC_DT;
    d.course = course;
    d.coursed = 1;
    if (std::fabs(rate) < 6 * D2R || by * d.turned < 0) { d.turned = d.turnLoad = 0; }
    if (std::fabs(rate) >= 6 * D2R) {
        d.turned += by;
        d.turnLoad = std::fmax(d.turnLoad, std::hypot(rate * level, G0) / G0);
        if (std::fabs(d.turned) >= ABOUT) { call(s, OC_ACT_ROUND, d.turnLoad, d.turnLoad / 5 * (1.3 - a.over / OC_ACT_LOW_M)); d.turned = d.turnLoad = 0; }
    }
}

void throughTown(State& s, const About& a) {
    NerveDoing& d = s.nerve.doing;
    const int in = a.town >= 0 && townHome(a.town) && townAbout(earthFixed(s.r, timeOf(s)), 0, timeOf(s)) == a.town ? a.town + 1 : 0;
    if (!in) {
        if (d.town > 0) {
            const double across = std::hypot(a.at.x - d.townE, a.at.y - d.townN);
            if (across > townWide(d.town - 1)) call(s, OC_ACT_TOWN, d.townFor, swift(across / std::fmax(0.1, d.townFor)));
        }
        d.town = 0;
        return;
    }
    const bool under = a.there.z < TOWN_ROOFS * townTall(a.town);
    if (!d.town) { d.town = under ? in : -1; d.townFor = 0; d.townE = a.at.x; d.townN = a.at.y; }
    if (!under) d.town = -1;
    d.townFor += OC_DT;
}

void slow(State& s, const About& a, V3 v) {   // v: over the ground, body axes
    NerveDoing& d = s.nerve.doing;
    if (v.x < -4 && a.up.x > 0.6 && a.over < 2.5 * OC_ACT_LOW_M) d.slid = std::fmax(d.slid, -v.x);
    else if (d.slid > 0 && v.x > -1) {
        if (d.slid > 6) call(s, OC_ACT_SLIDE, d.slid, grab(d.slid / 15, 0.5, 2));
        d.slid = 0;
    }
    if (a.speed < 4 && a.gap < OC_NERVE_NEAR_M && a.over > 1) {
        if (d.still <= 0) d.stillGap = 1e9;
        d.still += OC_DT;
        d.stillGap = std::fmin(d.stillGap, a.gap);
        if (d.still >= STANDS) { call(s, OC_ACT_STILL, d.stillGap, 1.5 - d.stillGap / OC_NERVE_NEAR_M); d.still = -3 * AGAIN; }
    } else if (d.still > 0) d.still = 0;
    else if (d.still < 0) d.still = std::fmin(0.0, d.still + OC_DT);
}

int whyNot(const State& s, double alt, bool inRing) {
    if (s.crashed || s.dock.held) return OC_NERVE_NO_WRECK;
    if (s.autoMode != OC_AUTO_OFF) return OC_NERVE_NO_CREW;
    if (s.onGround || s.deck.onDeck) return OC_NERVE_NO_GROUND;
    if (alt > TOP && !inRing) return OC_NERVE_NO_HIGH;
    return OC_NERVE_NO_NONE;
}

}   // namespace

void nerveReset(State& s) { s.nerve = NerveState{}; }
void nerveBank(State& s) { if (s.nerve.on) end(s, OC_NERVE_BANKED); }

void nerveAfterStep(State& s) {
    NerveState& k = s.nerve;
    if (!k.on) return;
    const int was = k.why;
    deck::Over over;
    deck::Frame frame;
    const bool inRing = aboutRing(s, &over, &frame);
    k.why = whyNot(s, norm(s.r) - RE, inRing);
    k.runs = k.hot = 0;
    k.gap = 999;
    const int bangs = s.boom.crossings;
    if (k.why == OC_NERVE_NO_WRECK) end(s, s.dock.held && !s.crashed ? OC_NERVE_BANKED : OC_NERVE_WRECKED);
    else if (k.why == OC_NERVE_NO_CREW || k.why == OC_NERVE_NO_GROUND) end(s, OC_NERVE_BANKED);   // given away, or down: it ends of itself
    if (k.why && k.why != OC_NERVE_NO_HIGH) { k.doing = NerveDoing{}; k.bangs = bangs; k.guarded = 0; k.idle = 0; return; }
    const int guarded = s.guard.on && s.guard.flying;
    if (guarded) {
        if (!k.guarded) end(s, OC_NERVE_SAVED);
        k.guarded = 1;
        k.doing = NerveDoing{};
        k.bangs = bangs;
        return;
    }
    k.guarded = 0;
    double low = 1e9;
    if (k.why == OC_NERVE_NO_NONE) {
        if (was) k.doing = NerveDoing{};
        const About a = inRing ? lookRing(s, over, frame) : look(s);
        low = a.over;
        k.gap = a.gap;
        k.past = a.past;
        k.way[0] = a.way.x;
        k.way[1] = a.way.y;
        k.way[2] = a.way.z;
        between(s, a);
        past(s, a);
        atIt(s, a);
        lowOver(s, a);
        turning(s, a);
        throughTown(s, a);
        slow(s, a, irot(s.q, inRing ? deck::fromRing(frame, over.u) : s.v - cross(V3{0, 0, WE}, s.r)));
        if (bangs > k.bangs && a.over < OC_ACT_BANG_M) call(s, OC_ACT_BANG, a.over, 1.5 - a.over / OC_ACT_BANG_M);
        const double near = grab((OC_NERVE_NEAR_M - a.gap) / (OC_NERVE_NEAR_M - NEAREST), 0, 1), fast = grab((a.past - OC_NERVE_SLOW) / (FAST - OC_NERVE_SLOW), 0, FASTEST);
        k.hot = grab(near * near * fast, 0, 1);
        k.runs = RUNS * near * near * fast * (1 + ON_EDGE * std::fabs(a.up.y) + ON_BACK * std::fmax(0.0, a.up.z)) * std::exp(-std::fmax(0.0, k.idle - FRESH) / WEARS) * times(s);
        k.idle = k.hot > 0 ? k.idle + OC_DT : std::fmax(0.0, k.idle - 2 * OC_DT);
        k.loose += k.runs * OC_DT;
        const double whole = std::floor(k.loose);
        if (whole > 0) {
            if (k.sum <= 0) k.left = OC_NERVE_MELT_S;
            k.sum += whole;
            k.loose -= whole;
        }
    }
    k.bangs = bangs;
    const bool held = k.hot > 0.02 || (k.why == OC_NERVE_NO_NONE && s.ret.load > PULLS && low < PULLS_LOW);
    if (k.sum > 0 && (k.left -= OC_DT * (held ? HOLDS : 1)) <= 0) end(s, OC_NERVE_BANKED);
}

void nerveWriteOut(const State& s) {
    const NerveState& k = s.nerve;
    std::memset(out, 0, sizeof out);
    std::memset(told, 0, sizeof told);
    std::memset(last, 0, sizeof last);
    out[OC_NERVE_GAP] = 999;
    out[OC_NERVE_TIMES] = times(s);
    if (!k.on) return;
    out[OC_NERVE_ON] = k.on;
    out[OC_NERVE_WHY] = k.why;
    out[OC_NERVE_GAP] = k.gap;
    out[OC_NERVE_WAY_E] = k.way[0];
    out[OC_NERVE_WAY_N] = k.way[1];
    out[OC_NERVE_WAY_U] = k.way[2];
    out[OC_NERVE_PAST] = k.past;
    out[OC_NERVE_RUNS] = k.runs;
    out[OC_NERVE_HOT] = k.hot;
    out[OC_NERVE_SUM] = k.sum;
    out[OC_NERVE_LINKS] = k.links;
    out[OC_NERVE_WORTH] = worthOf(k);
    out[OC_NERVE_LEFT] = k.sum > 0 ? k.left / OC_NERVE_MELT_S : 0;
    out[OC_NERVE_BANK] = k.bank;
    out[OC_NERVE_BEST] = k.best;
    out[OC_NERVE_ACTS] = k.called;
    out[OC_NERVE_ENDS] = k.ends;
    out[OC_NERVE_END] = k.end;
    out[OC_NERVE_END_WORTH] = k.endWorth;
    out[OC_NERVE_END_LINKS] = k.endLinks;
    out[OC_NERVE_END_T] = k.endAt * OC_DT;
    for (int i = 0; i < OC_ACT_COUNT; ++i) { told[2 * i] = k.count[i]; told[2 * i + 1] = k.size[i]; }
    for (int i = 0; i < OC_NERVE_CALLS && i < k.called; ++i) {
        const NerveCall& c = k.calls[(k.called - 1 - i) % NERVE_CALLS];
        const double v[OC_CALL_FIELDS] = {(double)c.act, c.size, c.worth, (double)c.nth, c.at * OC_DT};
        std::memcpy(last + i * OC_CALL_FIELDS, v, sizeof v);
    }
}

void nerveHash(const State& s, unsigned& h) {
    const NerveState& k = s.nerve;
    if (!k.on) return;
    const NerveDoing& d = k.doing;
    const double v[] = {(double)k.on, (double)k.why, k.gap, k.past, k.way[0], k.way[1], k.way[2], k.runs, k.hot, k.loose, k.idle, (double)k.guarded, (double)k.bangs, k.sum, k.left,
                        (double)k.links, k.bank, k.best, (double)k.called, (double)k.ends, (double)k.end,
                        (double)k.endLinks, k.endWorth, (double)k.endAt, (double)d.left, (double)d.right, (double)d.pairFor, d.apart, d.apartFast, d.apartLean, (double)d.shaved,
                        (double)d.roofed, d.shave, d.shaveFast, d.roof, d.roofFast, d.brink, d.brinkFast, d.low, d.lowFor, d.back, d.backFor, d.rolled, d.rollLow, d.looped, d.loopLow,
                        d.loopSlack, d.course, d.turned, d.turnLoad, (double)d.coursed, (double)d.town, (double)k.things, d.townFor, d.townE, d.townN, d.townFast, d.slid, d.still, d.stillGap, (double)d.under, d.roomy, d.underFast};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
    for (int i = 0; i < NERVE_ACTS; ++i) {
        const double a[] = {(double)k.had[i], (double)k.count[i], k.size[i]};
        hashDoubles(h, a, 3);
    }
    for (const NerveSeen& w : k.seen) {
        const double a[] = {(double)w.act, (double)w.at, (double)w.times};
        hashDoubles(h, a, 3);
    }
    for (const NerveCall& c : k.calls) {
        const double a[] = {(double)c.act, (double)c.nth, c.size, c.worth, (double)c.at};
        hashDoubles(h, a, 5);
    }
}

}   // namespace oc

extern "C" {

void oc_nerve(int where) {
    oc::NerveState& k = oc::g.nerve;
    const int on = where == OC_NERVE_RING ? OC_NERVE_RING : where ? OC_NERVE_EARTH : OC_NERVE_OFF;
    if (on == k.on) return;
    if (!on || !k.on) k = oc::NerveState{};   // switched on it begins from nothing
    k.on = on;
    k.bangs = oc::g.boom.crossings;
    oc::writeOut();
}
const double* oc_nerve_out(void) { return oc::out; }
int oc_nerve_out_len(void) { return OC_NERVE_OUT_COUNT; }
const double* oc_nerve_calls_out(void) { return oc::last; }
int oc_nerve_calls_out_len(void) { return OC_NERVE_CALLS * OC_CALL_FIELDS; }
const double* oc_nerve_acts_out(void) { return oc::told; }
int oc_nerve_acts_out_len(void) { return 2 * OC_ACT_COUNT; }

}   // extern "C"
