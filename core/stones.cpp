// stones.cpp — see orbit_stones.h: a few stones that drift toward the hub, the drive's plume that blows them aside, and what touches what. Nothing of it is there until
// oc_stones is called. MIT.

#include "deck_internal.h"
#include "internal.h"
#include "orbit_stones.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

static_assert(STONES_MOST == OC_STONES, "the state has room for as many as the header says");
double out[OC_STONES_HEAD + OC_STONES * OC_STONE_FIELDS];

const double SNOW = 60;            // kg/m3: hoar and old frost, as light as new snow, and a little gravel in it: a house of it weighs what the craft does, and a stop forty metres off moves it
const double DRIFT = 1.5;          // m/s: how fast they come to the port, a stroll: what is to be blown out of one, and how far out they are met
const double CONE = 11;            // the plume thins as the cosine to this power: half at OC_STONE_CONE_DEG
const double CLEAR = 150;          // m from the hub's skin: a stone that will pass farther off than this is seen to
const double DONE_WITH = 250;      // m: a stone that is off its way is still seen to while the craft comes at it from nearer than this
const double AHEAD = 1200;         // s: how far on a stone's way is looked down
const double LOOK = 4;             // s of it at a time
const double SLOW = 12, AT_LEAST = 5;                                   // m/s: aimBy
const double COME_OFF = 90, COME_S = 22, COME_LEAST = 4, COME_MOST = 40;   // m, s, m/s, m/s: comeAt
// the craft as three rods: from nose to tail, and out to either wing's tip; m in the body, and how thick
const V3 RODS[3][2] = {{{16.5, 0, 0}, {-17, 0, 0}}, {{-2, -3, 0.4}, {-13.5, -8.5, 0.5}}, {{-2, 3, 0.4}, {-13.5, 8.5, 0.5}}};
const double ROD = 1.4;

// so many steps of a fall, forward or back: the same path either way
void falls(V3& r, V3& v, double dt, int steps) {
    V3 a = deck::pull(r);
    for (int i = 0; i < steps; ++i) {
        r = r + v * dt + a * (0.5 * dt * dt);
        const V3 b = deck::pull(r);
        v = v + (a + b) * (0.5 * dt);
        a = b;
    }
}

// m from the hub's skin, a drum from face to face, at a time; under nought within it.
double hubOff(V3 r, double t) {
    const V3 d = r - ringPos(t);
    const double along = dot(d, ring.axis), past = std::fabs(along) - OC_HUB_PORT_M, out_ = norm(d - ring.axis * along) - OC_HUB_RADIUS_M;
    return past > 0 && out_ > 0 ? std::hypot(past, out_) : std::fmax(past, out_);
}

// How near the hub a stone will come, left alone, m from skin to skin, and when, s from now: nought once it strikes.
double missOf(const Stone& k, double t, double* when) {
    V3 r = k.r, v = k.v;
    double least = hubOff(r, t) - k.radius, at = 0;
    for (double on = LOOK; on <= AHEAD && least > 0; on += LOOK) {
        falls(r, v, LOOK, 1);
        const double off = hubOff(r, t + on) - k.radius;
        if (off < least) { least = off; at = on; }
    }
    if (when) *when = at;
    return std::fmax(0, least);
}

// The one to see to, counted from 1; 0 with none left. It stays the one it is until it is off its way and the craft has no more to do with it: whoever brakes at a
// stone is not to have the craft turn to another in the middle of that.
int nextOf(const State& s) {
    if (s.stones.at) {
        const Stone& k = s.stones.s[s.stones.at - 1];
        const V3 to = k.r - s.r;
        if (!k.struck && (k.miss < CLEAR || (norm(to) < DONE_WITH && dot(k.v - s.v, to) < 0))) return s.stones.at;
    }
    int best = 0;
    double soonest = 1e18;
    for (int i = 0; i < s.stones.n; ++i) {
        const Stone& k = s.stones.s[i];
        if (k.struck || k.miss >= CLEAR) continue;
        const double off = hubOff(k.r, timeOf(s));
        if (off < soonest) { soonest = off; best = i + 1; }
    }
    return best;
}

// the nearest place of a rod to a point
V3 onRod(V3 a, V3 b, V3 p) { const V3 d = b - a; return a + d * clampd(dot(p - a, d) / dot(d, d), 0, 1); }

double dice(unsigned& h) { h ^= h << 13; h ^= h >> 17; h ^= h << 5; return (h % 100003) / 100003.0; }

}   // namespace

void stonesReset(State& s) { s.stones = StonesState{}; }

void stonesAfterStep(State& s) {
    StonesState& all = s.stones;
    if (!all.n) return;
    const double t = timeOf(s);
    const V3 blows = rot(s.q, thrustAxis(s.nozzle)) * -1, bells = s.r + rot(s.q, V3{TAIL_X, 0, 0});
    const double drive = s.thr * T_MAX, over = (CONE + 1) / (2 * PI);
    for (int i = 0; i < all.n; ++i) {
        Stone& k = all.s[i];
        if (k.struck) continue;
        falls(k.r, k.v, OC_DT, 1);
        const V3 to = k.r - bells;
        const double far = std::fmax(norm(to), k.radius), c = dot(to, blows) / far;
        k.push = 0;
        if (drive > 0 && c > 0) {
            const double share = over * std::pow(c, CONE) * PI * k.radius * k.radius / (far * far);
            k.push = share / (1 + share);   // near enough, it stops all but all of it, and no more
            k.v = k.v + to * (drive * k.push / (far * k.mass) * OC_DT);
            if (s.n % 10 == 0 && k.push > 1e-4) k.miss = missOf(k, t, nullptr);
        }
        if (hubOff(k.r, t) <= k.radius) { k.struck = 1; k.miss = 0; ++all.struck; continue; }
        if (s.dock.held) continue;
        // the craft and the stone, skin to skin
        const V3 in = irot(s.q, k.r - s.r);
        for (const V3 (&rod)[2] : RODS) {
            const V3 at = onRod(rod[0], rod[1], in), off = in - at;
            const double apart = norm(off) - k.radius - ROD;
            if (apart > 0 || norm(off) < 1e-6) continue;
            const V3 way = rot(s.q, off * (1 / norm(off)));   // from the craft to the stone
            const double meets = dot(k.v - s.v, way);
            if (meets >= 0) break;
            ++all.touched;
            if (-meets > OC_STONE_BUMP_MPS) { s.crashed = 1; break; }
            const double heavy = M_DRY + s.prop, knock = -1.2 * meets / (1 / k.mass + 1 / heavy);
            k.v = k.v + way * (knock / k.mass);
            s.v = s.v - way * (knock / heavy);
            k.miss = missOf(k, t, nullptr);
            break;
        }
    }
    all.at = nextOf(s);
}

// How fast to come at a stone that is so far off, m from the craft's middle to its skin: so that there is time to turn about, which takes thirteen seconds, and to stop;
// and half as long again, for a hand that shuts the drive late comes faster than it meant to.
static double comeAt(double range) { return clampd((range - COME_OFF) / COME_S, COME_LEAST, COME_MOST); }

// What the craft's way lacks to be the way in to a stone, m/s: up to the speed to come at it by, and all of what it slides past it by.
static V3 lacks(const State& s, const Stone& k) {
    const V3 d = k.r - s.r, to = unit(d), goes = s.v - k.v;
    const double closing = dot(goes, to);
    return to * std::fmax(comeAt(norm(d) - k.radius) - closing, 0) - (goes - to * closing);
}

// Where a hold points the nose by the next stone. To go in: the way the drive has to push to make the craft's way the way in, and at the stone where that is all but so.
// To stop: against the way it comes, which is how one brakes there, and never far off the stone's line, so that the bells look at it as the craft stands.
static V3 aimBy(const State& s, const Stone& k, int sas) {
    const V3 to = unit(k.r - s.r), goes = s.v - k.v, slides = goes - to * dot(goes, to);
    if (sas == OC_SAS_TARGET) { const V3 l = lacks(s, k); return to * std::fmax(0, AT_LEAST - norm(l)) + l; }
    return (to * std::fmax(dot(goes, to), SLOW) + slides) * (sas == OC_SAS_PROGRADE ? 1 : -1);
}

// Where the holds point while there are stones: false where they mean what they always do.
bool stonesAim(const State& s, V3* way) {
    const int i = s.stones.at - 1;
    if (i < 0 || (s.sas != OC_SAS_TARGET && s.sas != OC_SAS_PROGRADE && s.sas != OC_SAS_RETROGRADE)) return false;
    *way = aimBy(s, s.stones.s[i], s.sas);
    return true;
}

// How many will pass the hub by so much, m, or are gone by; and how many have struck.
int stonesPast(const State& s, double by, int* struck) {
    int past = 0;
    for (int i = 0; i < s.stones.n; ++i) past += !s.stones.s[i].struck && s.stones.s[i].miss >= by;
    *struck = s.stones.struck;
    return past;
}

void stonesWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    const StonesState& all = s.stones;
    if (!all.n) return;
    const double t = timeOf(s);
    out[OC_STONES_N] = all.n;
    out[OC_STONES_STRUCK] = all.struck;
    out[OC_STONES_NEXT] = all.at;
    out[OC_STONES_TOUCHED] = all.touched;
    if (all.at) {
        const V3 nose = rot(s.q, V3{1, 0, 0});
        const auto off = [&](int sas) { return std::acos(clampd(dot(nose, unit(aimBy(s, all.s[all.at - 1], sas))), -1, 1)) / D2R; };
        out[OC_STONES_NOSE_OFF] = off(OC_SAS_TARGET);
        out[OC_STONES_BELLS_OFF] = off(OC_SAS_RETROGRADE);
        out[OC_STONES_COME] = comeAt(norm(all.s[all.at - 1].r - s.r) - all.s[all.at - 1].radius);
        out[OC_STONES_LACKS] = norm(lacks(s, all.s[all.at - 1]));
    }
    for (int i = 0; i < all.n; ++i) {
        const Stone& k = all.s[i];
        double* o = out + OC_STONES_HEAD + i * OC_STONE_FIELDS;
        const V3 at = sitePos(k.r, t), to = k.r - s.r;
        double eta = 0;
        missOf(k, t, &eta);
        o[OC_STONE_E] = at.x; o[OC_STONE_N] = at.y; o[OC_STONE_U] = at.z;
        o[OC_STONE_RADIUS] = k.radius;
        o[OC_STONE_MISS] = k.miss;
        o[OC_STONE_ETA] = eta;
        o[OC_STONE_RANGE] = norm(to) - k.radius;
        o[OC_STONE_CLOSING] = -dot(k.v - s.v, unit(to));
        o[OC_STONE_PUSH] = k.push;
        o[OC_STONE_GONE] = k.struck;
    }
}

void stonesHash(const State& s, unsigned& h) {
    const StonesState& all = s.stones;
    if (!all.n) return;
    const double head[] = {(double)all.n, (double)all.struck, (double)all.touched, (double)all.at};
    hashDoubles(h, head, 4);
    for (int i = 0; i < all.n; ++i) {
        const Stone& k = all.s[i];
        const double v[] = {k.r.x, k.r.y, k.r.z, k.v.x, k.v.y, k.v.z, k.radius, k.mass, k.miss, k.push, (double)k.struck};
        hashDoubles(h, v, sizeof v / sizeof v[0]);
    }
}

}   // namespace oc

extern "C" {

int oc_stones(int n, double soon, double apart, unsigned seed) {
    using namespace oc;
    if (n == 0) { g.stones = StonesState{}; writeOut(); return 1; }
    if (n < 0 || n > OC_STONES || !(soon >= 60 && soon <= 1800) || !(apart >= 0 && apart <= 600) || !ring.valid) return 0;
    StonesState all{};
    all.n = n;
    unsigned h = seed * 2654435761u + 77u;
    if (!h) h = 1;
    const V3 out_ = ring.axis * -1, e1 = unit(cross(std::fabs(ring.axis.z) < 0.9 ? V3{0, 0, 1} : V3{1, 0, 0}, ring.axis)), e2 = cross(ring.axis, e1);
    const double first = 2 * PI * dice(h);
    for (int i = 0; i < n; ++i) {
        Stone& k = all.s[i];
        k.radius = 4.3 + 1.5 * dice(h);
        k.mass = SNOW * 4 / 3 * PI * k.radius * k.radius * k.radius;
        // it is worked out from its end: at the port, coming at DRIFT from somewhere in the cone the port looks into; and from there back to now
        const double round = first + 2 * PI * i / n + 0.5 * (dice(h) - 0.5), lean = (22 + 24 * dice(h)) * D2R;
        const V3 from = out_ * std::cos(lean) + (e1 * std::cos(round) + e2 * std::sin(round)) * std::sin(lean);
        const long long steps = std::llround((soon + apart * i) / OC_DT);
        const double at = timeOf(g) + steps * OC_DT;
        // one die at a time: two in one sum are drawn in whichever order the compiler likes, and two compilers laid two lots for one seed
        const double off2 = dice(h) - 0.5, off1 = dice(h) - 0.5;   // e2's first, as the native build always drew them
        k.r = ringPos(at) - ring.axis * OC_HUB_PORT_M + (e1 * off1 + e2 * off2) * 60.0;
        k.v = ringVel(at) + from * -DRIFT;
        falls(k.r, k.v, -OC_DT, (int)steps);
        k.miss = missOf(k, timeOf(g), nullptr);
    }
    g.stones = all;
    g.stones.at = nextOf(g);
    writeOut();
    return 1;
}

const double* oc_stones_out(void) { return oc::out; }
int oc_stones_out_len(void) { return OC_STONES_HEAD + OC_STONES * OC_STONE_FIELDS; }

}   // extern "C"
