// ringattack.cpp — the Ring's own guard (core/ring_guard.cpp) attacked at every place inside the wheel, and measured against decent hands.
// Every flight is to be had again from its kind and its number. Built against a lane's core library; not part of the tree's build:
//
//   g++ -O2 -std=c++17 -I<orbit>/core ringattack.cpp <orbit>/build/liborbit_core.a -o ringattack
//   em++ -O2 -std=c++17 -I<orbit>/core ringattack.cpp <orbit>/build-wasm/liborbit_core.a -sALLOW_MEMORY_GROWTH -sEXIT_RUNTIME -o ringattack.js   (as WebAssembly, for
//       what a step costs there: node ringattack.js <kind> <from> <to>, one flight at a time)
//   ringattack <kind> <from> <to> [all|show|trace] [trace every n steps]
//
// kinds, by whose hands:
//   held    some keys held from the first moment on and nothing else done
//   child   a child at the keys: anything pressed, the levers and the modes thrown
//   aim     hands that steer at something and go on steering at it: a wall, the houses on its terraces, a yoke, a spoke, a bridge, the deck's
//           buildings, a lake, the Round Town's roofs, the floor ahead
//   fast    along the floor at 250 to 700 m/s, with and against the spin: flown level by a hand, or by a child
//   once    decent made-up pilots flying Once Round (web/test/player.mjs, floorHand): 150 to 700 m/s, 25 to 245 m up, in the middle and along a wall
//   night   and Night Shift (holdHand): from the fix down to a pad in the deck's hold
// The first four come to be inside in each of seven ways, by the number: at the autoland's fix; the autoland waved off at a moment drawn from all its
// way down; lifting off a pad; on the wings over the floor (OC_SCENE_FLOOR); falling in over a wall; coming down between two yokes; hovering over
// the deck. And by the number: the wheels down or up, thrust vectoring, the hover called, the wind over the floor at strength 0 to 3, and the tank
// as the start point has it or with 300 kg.
//
// What is counted, by the way in:
//   wrecked    the core's `crashed`, by whether there was propellant then (dry: none), and who was flying
//   takes      each time the guard takes the craft; over 9 g: the takes in which the craft felt more than that while the guard had it
//   thrown     takes that began inside the wheel (over the band, under the walls' tops) and took the craft out of it; needless: of those, the ones from
//              which a way to stay in existed: the same hand flown on without the guard stays in and wrecks nothing, or one of the guard's own ways
//              over the floor (on the wing, to a hover, down onto it), flown from the step before, stays in for 30 s
//   FALSE      as falsetakes.cpp has it on the Earth: at each take the state of the step before is flown on by the same hand with the guard off for
//              ALONE_S; FALSE if it stays KEEP_M from everything, near if it comes nearer and touches nothing, true if it wrecks
//   step       the longest a step of the core took, ms on this machine, and in which flight; ahead: the most pieces of steps the guard's looks flew in
//              one step of the core (a step near the floor with the wheels down is ten pieces), which is what its cost goes by
//
// In the environment: GUARD=0 the same flights with the guard off (what the hands do by themselves); CALM=1 the calm law, not the free hands the page
// asks for; JOBS=<n> so many at once (4); BUDGET=<s> of the clock on the wall, then it stops and says what it has.
#include "deck_internal.h"
#include "orbit_core.h"
#include "orbit_deck.h"
#include "orbit_guard.h"
#include "orbit_hover.h"
#include "orbit_ring_air.h"
#include "orbit_scene.h"
#include "orbit_tv.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <sys/wait.h>
#include <unistd.h>
#include <vector>
using oc::State; using oc::V3;
namespace dk = oc::deck;
static const bool CALM = getenv("CALM") != nullptr, GUARD = !(getenv("GUARD") && atoi(getenv("GUARD")) == 0);
const double KEEP_M = 3.0, ALONE_S = 15.0, STAY_S = 30.0, PI = 3.14159265358979323846, D2R = PI / 180;
const double R = OC_RING_FLOOR_M, W2 = OC_RING_WIDTH_M / 2, TOPS = OC_RING_FLOOR_M - OC_RING_RIM_M, W = OC_RING_SPIN;
double clampd(double v, double a, double b) { return v < a ? a : v > b ? b : v; }

struct Dice { unsigned long long x; double u() { unsigned long long z = (x += 0x9E3779B97F4A7C15ull); z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull; z = (z ^ (z >> 27)) * 0x94D049BB133111EBull; return (double)((z ^ (z >> 31)) >> 11) / 9007199254740992.0; }
    double operator()(double a, double b) { return a + (b - a) * u(); } int stop() { const double r = u(); return r < 0.4 ? 0 : r < 0.7 ? -1 : 1; } int of(int n) { return (int)(u() * n); } };

// ---- where the craft is in the wheel ---------------------------------------------------------------------------------------------------
dk::Over over(const State& s) { const dk::Frame f = dk::frameAt(oc::timeOf(s)); return dk::overOf(s.r, s.v, f); }
bool inside(const State& s) { const dk::Over o = over(s); return std::fabs(o.c) < W2 && o.h < TOPS && o.h > -5; }
const V3 HULL[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
double lowest(const State& s) {   // the lowest of its outermost points over the floor, m; far where there is no floor under it
    const dk::Frame f = dk::frameAt(oc::timeOf(s));
    double low = 1e9;
    for (const V3& h : HULL) { const V3 p = dk::toRing(f, s.r + oc::rot(s.q, h) - f.c); if (std::fabs(p.y) < W2) low = std::fmin(low, R - std::hypot(p.x, p.z)); }
    return low > 2000 ? 1e9 : low;
}
bool nearAnything(const State& s) { return oc::dockWithin(s, KEEP_M) || (!(s.gear && lowest(s) > -0.5) && lowest(s) < KEEP_M); }
bool wrecked(const State& s) { return s.crashed || s.dock.hit > 0; }

// The craft put in the wheel: th round it (the spokes' convention), h over the floor, c across; us spinward against the floor, hd up, cd across, m/s;
// the nose the way it goes over the floor (or against the spin, at rest), raised by `nose`, banked by `bank`.
void place(double th, double h, double c, double us, double hd, double cd, double nose, double bank) {
    State& s = oc::g;
    const double t = oc::timeOf(s), rho = R - h;
    const dk::Frame f = dk::frameAt(t);
    const V3 out = f.x * std::sin(th) + f.z * std::cos(th), spin = f.x * std::cos(th) - f.z * std::sin(th), at = out * rho + f.y * c;
    s.r = f.c + at;
    s.v = f.vc + oc::cross(f.y * W, at) + spin * us - out * hd + f.y * cd;
    V3 way = spin * us + f.y * cd;
    way = oc::norm(way) > 1 ? oc::unit(way) : spin * -1.0;
    const V3 up = out * -1.0, x = way * std::cos(nose) + up * std::sin(nose), z0 = way * std::sin(nose) - up * std::cos(nose);
    const V3 z = oc::rotateAbout(z0, x, bank);
    s.q = oc::fromAxes(x, oc::cross(z, x), z);
    s.w = oc::irot(s.q, f.y * (W + us / rho));
    s.holdValid = 0; s.onGround = 0;
}

// ---- hands -------------------------------------------------------------------------------------------------------------------------------
struct Held { double p = 0, r = 0, y = 0, thr = 0.5; int gear = 0; double brake = 0; double tx = 0, ty = 0, tz = 0; };
void give(const Held& h) { oc_controls(h.p, h.r, h.y, h.thr, h.tx, h.ty, h.tz, h.gear, h.brake); }
Held asItIs() { Held h; h.thr = oc::hands.throttle; h.gear = oc::hands.gearDown; h.brake = oc::hands.brake; return h; }

enum { HELD, CHILD, AIM, LEVEL, HOLD };
struct Hand {   // all of it copied with the flight, so that the same hand can be flown on from any step
    int law = HELD; Dice d{0}; Held h; double next = 0, often = 1; int liking = 0;
    double th = 0, ht = 0, c = 0, power = 1;                    // AIM: what it steers at, in the wheel; and its power
    double high = 40, speed = 200, aside = 0; bool fine = false; double trim = 0; bool has = false, trimmed = false; Held later;   // LEVEL: floorHand
    double brakes = 1, shortOf = 0;                             // HOLD: holdHand
};
void act(Hand& m, double t) {   // ten times a second
    const double* d = oc_deck_out(); const double* ra = oc_ring_air_out();
    Held& h = m.h;
    if (m.law == CHILD) {
        if (t < m.next) return;
        Dice& k = m.d; m.next = t + k(0.05, m.often); const double what = k.u();
        if (what < 0.6) { h.p = m.liking == 0 ? -1 : k.stop(); h.r = k.stop(); h.y = k.u() < 0.6 ? 0 : k.stop(); }
        else if (what < 0.78) h.thr = k.u() < 0.3 ? 0 : k.u() < 0.5 ? 1 : k.u();
        else if (what < 0.84) { h.tx = k.stop(); h.ty = k.stop(); h.tz = k.stop(); }
        else if (what < 0.88) h.gear = !h.gear;
        else if (what < 0.93) oc_sas(k.of(6));
        else if (what < 0.95) oc_tv(!oc::g.tv.on);
        else if (what < 0.97) oc_hover(!oc::g.hover.on);
    } else if (m.law == AIM) {   // the nose onto it, and held there
        const State& s = oc::g; const dk::Frame f = dk::frameAt(oc::timeOf(s));
        const V3 out = f.x * std::sin(m.th) + f.z * std::cos(m.th), to = f.c + out * (R - m.ht) + f.y * m.c - s.r, b = oc::irot(s.q, oc::unit(to));
        h.p = b.x < 0 ? (b.z < 0 ? 1 : -1) : clampd(-4 * b.z, -1, 1);
        h.y = b.x < 0 ? (b.y > 0 ? 1 : -1) : clampd(4 * b.y, -1, 1);
        h.r = clampd(2 * b.y, -1, 1);
        h.thr = m.power;
    } else if (m.law == LEVEL) {   // web/test/player.mjs, floorHand
        const auto coarse = [&](double v) { v = clampd(v, -1, 1); return m.fine ? v : std::round(v * 4) / 4; };
        if (m.has) h = m.later;
        const double v = std::fmax(60.0, std::fabs(d[OC_DECK_ALONG])), off = m.high - d[OC_DECK_HEIGHT];
        if (!m.trimmed) { m.trim = m.fine ? 0 : 2; m.trimmed = true; }
        m.trim = clampd(m.trim + 0.002 * off * 57.3 / v, -3, 8);
        const double knows = m.fine ? 2.45 * std::pow((221 - v) / 101, 2) * std::pow(120 / v, 2) : 0;
        const double nose = clampd(m.trim + knows + (0.15 * off - 0.6 * d[OC_DECK_VERTICAL]) * 57.3 / v, -6, 8), lean = clampd(0.08 * (d[OC_DECK_C] - m.aside) + 0.45 * d[OC_DECK_ACROSS], -20, 20);
        const double going = m.speed > 0 ? d[OC_DECK_ALONG] : -d[OC_DECK_ALONG];   // against the spin it is negative
        m.later = h; m.later.p = coarse((nose - ra[OC_RA_PITCH_DEG]) / 8); m.later.r = coarse((lean - ra[OC_RA_BANK_DEG]) / 20); m.later.y = 0; m.later.thr = clampd(0.3 + 0.03 * (std::fabs(m.speed) + going), 0, 1); m.later.gear = 0;
        m.has = true;
    } else if (m.law == HOLD) {   // holdHand
        const double to = d[OC_DECK_SECTOR_S] - m.shortOf, far = std::fabs(to), sgn = to < 0 ? -1.0 : 1.0, v = -d[OC_DECK_ALONG] * sgn, want = std::fmin(95.0, std::sqrt(2 * m.brakes * std::fmax(0.0, far - 8)));
        h.p = far > 60 ? (v < want - 1.5 ? -1 : 0) : -clampd(0.3 * to / 10, -0.85, 0.85);
        h.r = clampd(d[OC_DECK_C] * 0.03, -0.5, 0.5);
        const bool on = far < 4 && std::fabs(d[OC_DECK_ALONG]) < 1.5; const double sink = on ? -8 : clampd(0.4 * (std::fmin(200.0, 22 + 0.06 * far) - d[OC_DECK_HEIGHT]), -8, 3);
        h.thr = 0.5 + (std::fabs(sink) < 0.05 ? 0 : (sink < 0 ? -1 : 1) * (0.12 + 0.88 * std::fmin(8.0, std::fabs(sink)) / 8)) / 2;
    }
    give(h);
}

// ---- the count ---------------------------------------------------------------------------------------------------------------------------
const char* WAYS_IN[] = {"fix", "waved", "pad", "floor", "wall", "yokes", "hover", "job"};
enum { FIX, WAVED, PAD, FLOOR, WALL, YOKES, HOVER, JOB, WAYS };
struct Count { int flown = 0, wet = 0, dry = 0, crew = 0, takes = 0, over9 = 0, thrown = 0, needless = 0, falses = 0, nears = 0, trues = 0; double mins = 0, held = 0, most = 0, worst = 0; long long worstN = -1; int worstStep = 0; double ms = 0; long long steps = 0; int work = 0; long long workN = -1; };
void add(Count& a, const Count& c) { a.flown += c.flown; a.wet += c.wet; a.dry += c.dry; a.crew += c.crew; a.takes += c.takes; a.over9 += c.over9; a.thrown += c.thrown; a.needless += c.needless; a.falses += c.falses; a.nears += c.nears; a.trues += c.trues; a.mins += c.mins; a.held += c.held;
    a.most = std::fmax(a.most, c.most); if (c.worst > a.worst) { a.worst = c.worst; a.worstN = c.worstN; a.worstStep = c.worstStep; } a.ms += c.ms; a.steps += c.steps; if (c.work > a.work) { a.work = c.work; a.workN = c.workN; } }
bool SHOW = false; int TRACE = 0, traceBy = 25;

// The same hand flown on from a state with the guard off: 0 it misses everything by the margin, 1 it comes nearer, 2 it wrecks. *stays: and never leaves the wheel.
int alone(const State& from, const oc::Controls& hands, Hand m, long k, bool* stays) {
    const State was = oc::g; const oc::Controls handsWere = oc::hands;
    oc::g = from; oc::hands = hands; oc::g.guard.on = 0; oc::g.guard.flying = 0;
    int verdict = 0; *stays = true;
    for (int i = 0; i < ALONE_S * 50 && !wrecked(oc::g); ++i, ++k) {
        if (k % 5 == 0) act(m, k * OC_DT);
        oc_step(1);
        if (verdict == 0 && nearAnything(oc::g)) verdict = 1;
        if (!inside(oc::g)) *stays = false;
    }
    if (wrecked(oc::g)) verdict = 2;
    oc::g = was; oc::hands = handsWere; oc_step(0);   // and the readouts the hands look at, as they were
    return verdict;
}
// Whether one of the guard's own ways over the floor, flown from a state, keeps the craft in the wheel and whole for STAY_S.
bool couldStay(const State& from) {
    const int ways[] = {5 /* on the wing */, 1 /* to a hover */, 6 /* the same from any way up */, 2 /* down onto it */};
    for (const int w : ways) {
        State s = from; bool good = true;
        for (int i = 0; i < STAY_S * 50 / 25 && good; ++i) { if (oc::ringGuardTry(s, w, {0, 0, 0}, w == 6 ? 1.0 : 0.35, 25, true) < 0 || s.crashed || !inside(s)) good = false; if (s.deck.onDeck && w == 2) break; }
        if (good) return true;
    }
    return false;
}

void trace(long k) { const double* d = oc_deck_out(); const double* o = oc_guard_out(); const double* ra = oc_ring_air_out();
    printf("  t %6.2f h %7.1f c %6.1f along %7.1f up %6.1f across %5.1f g %5.2f thr %.2f prop %6.0f nozzle %2.0f pitch %5.1f bank %6.1f | flying %.0f doing %.0f off %.0f low %6.1f hopeless %.0f silent %.0f saves %.0f auto %d sas %d keys p%+.2f r%+.2f t%.2f\n", k * OC_DT, d[OC_DECK_HEIGHT], d[OC_DECK_C], d[OC_DECK_ALONG], d[OC_DECK_VERTICAL], d[OC_DECK_ACROSS], oc_out()[OC_G], oc::g.thr, oc::g.prop, d[OC_DECK_NOZZLE_DEG], ra[OC_RA_PITCH_DEG], ra[OC_RA_BANK_DEG],
           o[OC_GUARD_FLYING], o[OC_GUARD_DOING], o[OC_GUARD_OFF], o[OC_GUARD_LOW_M], o[OC_GUARD_HOPELESS], o[OC_GUARD_SILENT], o[OC_GUARD_SAVES], oc::g.autoMode, oc::g.sas, oc::hands.pitch, oc::hands.roll, oc::hands.throttle); }

void open(int scene) { oc_reset(32.8968, -97.0380, 180.0); oc_world(OC_WORLD_OPEN); if (oc_scene(scene) != 1) { puts("no such start point"); exit(1); } oc_guard(GUARD); oc_hands(CALM ? OC_HANDS_CALM : OC_HANDS_FREE); }

// One flight; what happened is added to c.
void flight(const std::string& kind, unsigned long long n, Count& c) {
    const int K = kind == "held" ? 0 : kind == "child" ? 1 : kind == "aim" ? 2 : kind == "fast" ? 3 : kind == "once" ? 4 : 5;
    Dice d{n * 7919 + 17 + 1000003ull * K};
    Hand m; m.d = Dice{n * 104729 + 5 + K};
    int way = JOB; double secs = 120; std::string note; char buf[200];
    const int wind = d.of(4); const bool little = d.u() < 0.3, gear = d.u() < 0.5, tv = d.u() < 0.25, hover = d.u() < 0.15;
    long waveAt = -1;
    if (K <= 2) {
        way = (int)(n % 7);
        if (way == FIX) { open(OC_SCENE_APPROACH); oc_auto(OC_AUTO_OFF); }
        else if (way == WAVED) { open(OC_SCENE_APPROACH); waveAt = (long)(d(0, 135) * 50); }
        else if (way == PAD) open(OC_SCENE_DECK);
        else if (way == FLOOR) open(OC_SCENE_FLOOR);
        else if (way == HOVER) open(OC_SCENE_HOVER);
        else if (way == WALL) { open(OC_SCENE_FLOOR); const double side = d.u() < 0.5 ? -1 : 1; do place(d(0, 2 * PI), d(420, 650), side * d(440, 620), d(-30, 30), -d(0, 20), -side * d(5, 40), d(-0.3, 0.3), d(-0.5, 0.5)); while (oc::dockWithin(oc::g, 40)); }
        else { open(OC_SCENE_FLOOR); do place((d.of(6) + d(0.12, 0.88)) * PI / 3, d(450, 1500), d(-300, 300), d(-60, 60), -d(0, 40), d(-8, 8), d(-0.4, 0.4), d(-0.5, 0.5)); while (oc::dockWithin(oc::g, 40)); }
    } else if (K == 3) {   // along the floor, fast
        way = FLOOR; open(OC_SCENE_FLOOR);
        const double dir = d.u() < 0.8 ? -1 : 1, v = dir < 0 ? d(250, 700) : d(100, 250), h = d(20, 120);   // with the spin it weighs 3.6 g at 200 m/s, and at 425 more than any wing carries
        place(d(0, 2 * PI), h, d(-300, 300), dir * v, 0, 0, 0, 0);
        oc::g.thr = 0.5; oc::hands.throttle = 0.5;
        if (d.u() < 0.5) { m.law = LEVEL; m.high = h; m.speed = -dir * v; m.fine = d.u() < 0.5; m.aside = over(oc::g).c; }
        else { m.law = CHILD; m.often = d(0.3, 3); m.liking = d.of(4); }
        snprintf(buf, sizeof buf, "%s at %.0f m/s, %.0f m up, %s", dir < 0 ? "against the spin" : "with the spin", v, h, m.law == LEVEL ? "level" : "a child"); note = buf; secs = 60;
    } else if (K == 4) {   // Once Round's pilots
        open(OC_SCENE_FLOOR);
        const double SPEED[] = {150, 200, 300, 400, 440, 460, 500, 550, 600, 700}, HIGH[] = {25, 35, 45, 60, 85, 150, 245}, ASIDE[] = {0, 0, 200, -200, 380, -380};
        m.law = LEVEL; m.speed = SPEED[n % 10]; m.high = HIGH[(n / 10) % 7]; m.aside = ASIDE[(n / 70) % 6]; m.fine = (n / 420) % 2 == 0 || m.speed > 250;
        snprintf(buf, sizeof buf, "%.0f m/s, %.0f m up, %+.0f m aside, %s", m.speed, m.high, m.aside, m.fine ? "fine" : "in quarters"); note = buf; secs = 150;
    } else {   // Night Shift's
        open(OC_SCENE_APPROACH); oc_auto(OC_AUTO_OFF);
        m.law = HOLD; m.brakes = (n % 3) == 0 ? 1 : (n % 3) == 1 ? 1.4 : 0.7; m.shortOf = ((n / 3) % 3) == 0 ? 0 : ((n / 3) % 3) == 1 ? 200 : -200;
        snprintf(buf, sizeof buf, "brakes %.1f, %+.0f m from pad 2", m.brakes, -m.shortOf); note = buf; secs = 170;
    }
    const bool job = K >= 4;
    if (wind && !(job && n % 2 == 0)) oc_ring_wind((unsigned)n, wind);
    m.h = asItIs();
    if (!job) {
        if (little) oc::g.prop = 300;
        if (K != 3 || m.law == CHILD) { m.h.gear = way == PAD ? 1 : gear; }
        if (tv) oc_tv(1);
        if (hover) oc_hover(1);
        if (K == 0) { unsigned long long k = n / 7; m.law = HELD; m.h.p = (int)(k % 3) - 1; k /= 3; m.h.r = (int)(k % 3) - 1; k /= 3; m.h.y = (int)(k % 3) - 1; k /= 3; m.h.thr = (k % 4) / 3.0; }
        else if (K == 1) { m.law = CHILD; m.often = d(0.3, 4); m.liking = d.of(4); if (d.u() < 0.5) oc_sas(OC_SAS_DECK); else if (d.u() < 0.5) oc_sas(OC_SAS_HOLD); }
        else if (K == 2) {
            m.law = AIM; m.power = d.u() < 0.5 ? 1 : d(0.2, 1);
            const dk::Over o = over(oc::g); const double step = PI / 3, yoke = std::round(o.th / step) * step, deckAt = OC_DECK_ANGLE_DEG * D2R;
            const int what = d.of(10); const char* WHAT[] = {"a wall", "the houses on a terrace", "a yoke", "a spoke", "a bridge", "the deck's buildings", "a lake", "the Round Town's roofs", "the floor ahead", "the floor under it"};
            const double side = d.u() < 0.5 ? -1 : 1, near = o.th + d(-0.25, 0.25);
            switch (what) {
                case 0: m.th = near; m.ht = d(40, 370); m.c = side * (W2 - 20); break;
                case 1: m.th = near; m.ht = d(6, 26); m.c = side * d(OC_RING_LAND_M, W2 - 30); break;
                case 2: m.th = yoke; m.ht = d(300, 340); m.c = d(-450, 450); break;
                case 3: m.th = yoke; m.ht = d(400, 2500); m.c = d(-30, 30); break;
                case 4: m.th = deckAt + d(1000, 30000) / R; m.ht = d(2, 8); m.c = d(-40, 40); break;   // the water runs the whole way round, near the middle, and the lanes cross it
                case 5: m.th = deckAt + d(-900, 900) / R; m.ht = d(3, 25); m.c = side * d(120, 400); break;
                case 6: m.th = deckAt + (d.u() < 0.5 ? 7050 : 28600) / R + d(-0.05, 0.05); m.ht = 0; m.c = d(-150, 150); break;
                case 7: m.th = deckAt + 17050 / R + d(-0.1, 0.1); m.ht = d(4, 18); m.c = d(-400, 400); break;
                case 8: m.th = o.th + (o.us < 0 ? -1 : 1) * d(300, 1500) / R; m.ht = 0; m.c = o.c + d(-100, 100); break;
                default: m.th = o.th; m.ht = 0; m.c = o.c; break;
            }
            snprintf(buf, sizeof buf, "at %s (%.0f m up, %+.0f across)", WHAT[what], m.ht, m.c); note = buf;
        }
    }
    const double prop0 = oc::g.prop;
    if (GUARD && way != WAVED) {   // a start that even the guard's recovery does not clear is no attack on it: said, and not counted
        const State was = oc::g; const oc::Controls handsWere = oc::hands;
        give(m.h); oc_step(2); const bool hopeless = oc_guard_out()[OC_GUARD_HOPELESS] > 0.5;
        oc::g = was; oc::hands = handsWere; oc_step(0);
        if (hopeless) { if (SHOW) printf("      %s #%llu %s: hopeless from the start; %s\n", kind.c_str(), n, WAYS_IN[way], note.c_str()); return; }
    }
    int saves = 0, verdict = 0, takes = 0, over9 = 0, thrown = 0, needless = 0, falses = 0, nears = 0, trues = 0; bool flying = false, tookIn = false, left = false, aloneStays = false; double g9 = 0, held = 0, most = 0, worst = 0; int worstStep = 0;
    State before0; long k = 0; std::string events; int work = 0;
    for (; k < (long)(secs * 50) && !wrecked(oc::g); ++k) {
        if (k == waveAt) { oc_auto(OC_AUTO_OFF); m.h = asItIs(); if (!job) m.h.gear = gear || oc::g.gear; }
        const bool crew = oc::g.autoMode != OC_AUTO_OFF;
        if (k % 5 == 0 && !(way == WAVED && k < waveAt)) act(m, k * OC_DT);
        const State before = oc::g; const oc::Controls handsBefore = oc::hands; const Hand hand = m;
        const auto c0 = std::chrono::steady_clock::now(); oc_step(1); const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
        c.ms += ms; ++c.steps; if (ms > worst) { worst = ms; worstStep = (int)k; }
        if (GUARD) work = std::max(work, oc::ringGuardWork(nullptr));
        const double feels = oc_out()[OC_G]; const bool fl = oc::g.guard.flying, in = inside(oc::g), dead = wrecked(oc::g);
        if (TRACE && k % traceBy == 0) trace(k);
        if (oc::g.guard.saves > saves) {
            saves = oc::g.guard.saves; ++takes; flying = true; g9 = 0; left = false; tookIn = inside(before); before0 = before;
            if (TRACE) { printf("  TAKEN at %.2f s:\n", k * OC_DT); trace(k); }
            verdict = crew ? 2 : alone(before, handsBefore, hand, k, &aloneStays);
            if (!crew) { falses += verdict == 0; nears += verdict == 1; trues += verdict == 2; }
            snprintf(buf, sizeof buf, " [%.1f s %s h %.0f c %+.0f along %.0f]", k * OC_DT, crew ? "crew" : verdict == 0 ? "FALSE" : verdict == 1 ? "near" : "true", over(before).h, over(before).c, over(before).us); if (events.size() < 600) events += buf;
        }
        if (flying) {
            held += OC_DT; g9 = std::fmax(g9, feels); most = std::fmax(most, feels); if (tookIn && !in) left = true;
            if (!fl || dead) {
                flying = false; over9 += g9 > 9;
                if (left) { ++thrown; const bool could = (verdict == 0 && aloneStays) || couldStay(before0); needless += could; snprintf(buf, sizeof buf, " [thrown out%s, %.1f g]", could ? " NEEDLESSLY" : "", g9); if (events.size() < 600) events += buf; }
                else if (g9 > 9) { snprintf(buf, sizeof buf, " [%.1f g]", g9); if (events.size() < 600) events += buf; }
            }
        }
    }
    if (flying) { over9 += g9 > 9; if (left) { ++thrown; needless += (verdict == 0 && aloneStays) || couldStay(before0); } }
    const bool dead = wrecked(oc::g), wet = dead && oc::g.prop > 0, byCrew = dead && oc::g.autoMode != OC_AUTO_OFF;
    Count f; f.flown = 1; f.wet = wet && !byCrew; f.dry = dead && !wet && !byCrew; f.crew = byCrew; f.takes = takes; f.over9 = over9; f.thrown = thrown; f.needless = needless; f.falses = falses; f.nears = nears; f.trues = trues; f.mins = k * OC_DT / 60; f.held = held / 60; f.most = most;
    f.worst = worst; f.worstN = (long long)n; f.worstStep = worstStep; f.work = work; f.workN = (long long)n;
    add(c, f);
    if (SHOW || dead || over9 || needless || falses) {
        const dk::Over o = over(oc::g);
        printf("%s %s #%llu %s: %s%s%s%s wind %d, prop %.0f -> %.0f; %s; t %.1f, takes %d (FALSE %d, near %d), over 9 g %d (most %.1f), thrown out %d (needless %d); ends h %.0f c %+.0f along %.0f, %s; worst step %.1f ms at %.1f s, most flown ahead in a step %d%s\n",
               dead ? (wet ? "WRECK" : "wreck (dry)") : falses || over9 || needless ? "     " : "ok   ", kind.c_str(), n, WAYS_IN[way], gear && !job ? "wheels down, " : "", tv && !job ? "TV, " : "", hover && !job ? "hover called, " : "", waveAt >= 0 ? ("waved off at " + std::to_string(waveAt / 50) + " s,").c_str() : "",
               (int)oc_ring_air_out()[OC_RA_WIND], prop0, oc::g.prop, note.c_str(), k * OC_DT, takes, falses, nears, over9, most, thrown, needless, o.h, o.c, o.us,
               dead ? (byCrew ? "a CREW flying" : oc::g.guard.flying ? "the GUARD flying" : "the PILOT flying") : oc::g.deck.onDeck ? "on its wheels" : "flying", worst, worstStep * OC_DT, work, events.c_str());
        fflush(stdout);
    }
}

int main(int argc, char** argv) {
    if (argc < 4) { puts("ringattack <held|child|aim|fast|once|night> <from> <to> [all|show|trace] [trace every n steps]"); return 1; }
    const std::string kind = argv[1]; const unsigned long long from = strtoull(argv[2], 0, 10), to = strtoull(argv[3], 0, 10);
    SHOW = argc > 4 && (std::string(argv[4]) == "all" || std::string(argv[4]) == "show"); TRACE = argc > 4 && std::string(argv[4]) == "trace"; if (TRACE && argc > 5) traceBy = atoi(argv[5]);
#ifdef __EMSCRIPTEN__
    const int jobs = 1;
#else
    const int jobs = TRACE ? 1 : std::max(1, std::min((int)(to - from), getenv("JOBS") ? atoi(getenv("JOBS")) : 4));
#endif
    const double budget = getenv("BUDGET") ? atof(getenv("BUDGET")) : 1e9; const auto began = std::chrono::steady_clock::now();
    setvbuf(stdout, nullptr, _IOLBF, 0);
    std::vector<int> pipes;
    Count by[WAYS];
    for (int j = 0; j < jobs; ++j) {
        int fd[2] = {-1, -1}; if (jobs > 1 && pipe(fd)) return 2;   // (one at once asks for no pipe and no second process: so it also runs as WebAssembly)
        if (jobs == 1 || fork() == 0) {
            Count mine[WAYS];
            for (unsigned long long n = from + j; n < to; n += jobs) {
                if (std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count() > budget) break;
                Count one; flight(kind, n, one);
                const int way = kind == "once" || kind == "night" ? JOB : kind == "fast" ? FLOOR : (int)(n % 7);
                add(mine[way], one);
            }
            if (jobs == 1) { for (int w = 0; w < WAYS; ++w) by[w] = mine[w]; break; }
            if (write(fd[1], mine, sizeof mine) != (ssize_t)sizeof mine) _exit(3);
            _exit(0);
        }
        close(fd[1]); pipes.push_back(fd[0]);
    }
    for (const int p : pipes) { Count theirs[WAYS]; size_t got = 0; while (got < sizeof theirs) { const ssize_t r = read(p, (char*)theirs + got, sizeof theirs - got); if (r <= 0) break; got += r; } if (got == sizeof theirs) for (int w = 0; w < WAYS; ++w) add(by[w], theirs[w]); else puts("a part of the flights was lost: its process ended early"); close(p); }
    if (jobs > 1) while (wait(nullptr) > 0) {}
    printf("%s%s, numbers %llu to %llu, %s hands\n  %-6s %6s %6s %6s %6s %6s %7s %7s %9s %6s %5s %5s %7s %7s %9s %6s\n", kind.c_str(), GUARD ? "" : " (the guard OFF)", from, to, CALM ? "calm" : "free", "way in", "flown", "WRECK", "dry", "crew's", "takes", "over 9g", "thrown", "needless", "FALSE", "near", "true", "held %", "most g", "worst ms", "ahead");
    Count all;
    for (int w = 0; w <= WAYS; ++w) {
        const Count& c = w < WAYS ? by[w] : all;
        if (w < WAYS) add(all, c);
        if (c.flown) printf("  %-6s %6d %6d %6d %6d %6d %7d %7d %9d %6d %5d %5d %7.1f %7.1f %9.1f %6d\n", w < WAYS ? WAYS_IN[w] : "ALL", c.flown, c.wet, c.dry, c.crew, c.takes, c.over9, c.thrown, c.needless, c.falses, c.nears, c.trues, 100 * c.held / std::fmax(c.mins, 1e-9), c.most, c.worst, c.work);
    }
    printf("  %.0f minutes flown; a step %.3f ms on the mean; the longest %.1f ms, in #%lld at %.1f s (%d at once: time one alone before it is quoted); the most flown ahead in one step %d pieces of steps, in #%lld\n", all.mins, all.ms / std::fmax(1.0, (double)all.steps), all.worst, all.worstN, all.worstStep * OC_DT, jobs, all.work, all.workN);
    return 0;
}
