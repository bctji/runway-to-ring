// falsetakes.cpp — the guard measured against decent hands: made-up pilots, steady ones and bold ones, flown along what a player is asked to fly
// along or near, at every place, and each time the guard takes the craft the same hand flown on from the same state with the guard off. A take is
// FALSE if that hand, by itself, misses everything by the guard's own margin (KEEP_M) for ALONE_S seconds; NEAR if it comes nearer than that and
// touches nothing; TRUE if it wrecks. Counted by place: takes, false ones, how long each lasted, where the craft was put, and how many followed
// a hand-back within AGAIN_S (a save that leads to the next). Built against a lane's core library; not part of the tree's build.
//
//   falsetakes [dallas|range|gulf|runway|all] [show]      the table by place and pilot (show: each take, one line)
//   falsetakes bridge                                      under the Range's bridge at every height
//   falsetakes stranger                                    saved once, then the hands off for a minute, at 12, 25 and 39 % power, over the sea and the Range
//   falsetakes stall                                       a deep stall with the hands off, with power and without: step by step
// CALM=1 in the environment: the calm law instead of free hands, which the page asks for.
#include "internal.h"
#include "orbit_core.h"
#include "orbit_guard.h"
#include "orbit_range.h"
#include "orbit_rig.h"
#include "orbit_scene.h"
#include "orbit_sea.h"
#include "orbit_tv.h"
#include "orbit_wind.h"
#include "range.h"
#include "sea.h"
#include "skyline.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <string>
#include <vector>
using oc::State; using oc::V3; using oc::D2R; using oc::RE;
static const bool CALM = getenv("CALM") != nullptr;
#ifdef NO_HOLDS   // against a core from before the guard kept what nobody takes (GuardState.holds)
#define HOLDS(s) false
#else
#define HOLDS(s) ((s).guard.holds != 0)
#endif
const double KEEP_M = 3.0, ALONE_S = 10.0, AGAIN_S = 5.0, G = 9.80665;
double clampd(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
double wrap(double a) { return std::atan2(std::sin(a), std::cos(a)); }
V3 fromEarth(V3 x, double t) { const double th = oc::WE * t, c = std::cos(th), n = std::sin(th); return {c * x.x - n * x.y, n * x.x + c * x.y, x.z}; }   // a vector fixed in the Earth, among the stars at a time

// ---- what is true: the nearest of the craft's outermost points to anything, by the core's own ground and boxes ------------------------------
const V3 HULL[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
double clearOf(const State& s) {
    const double t = oc::timeOf(s);
    const V3 place = oc::earthFixed(s.r, t);
    double c = 1e9;
    const int town = oc::townAbout(place, 300, t);
    if (town >= 0) c = oc::clearOfTowers(town, {oc::inTown(town, place), oc::alongTown(town, oc::earthFixed(oc::rot(s.q, {1, 0, 0}), t)), oc::alongTown(town, oc::earthFixed(oc::rot(s.q, {0, 1, 0}), t)), oc::alongTown(town, oc::earthFixed(oc::rot(s.q, {0, 0, 1}), t))}, 300);
    for (const V3& h : HULL) { const V3 p = oc::earthFixed(s.r + oc::rot(s.q, h), t); c = std::fmin(c, oc::norm(p) - RE - oc::groundHeight(p, t)); }
    return c;
}
double overGround(const State& s) { const double t = oc::timeOf(s); const V3 p = oc::earthFixed(s.r, t); return oc::norm(p) - RE - oc::groundHeight(p, t); }

// ---- a way to fly: places some 25 m apart, Earth-fixed, each with the height to fly at and the name of where it is ----------------------------
struct At { V3 dir; double alt; int name; };
std::vector<std::string> NAMES;
int nameOf(const std::string& n) { for (size_t i = 0; i < NAMES.size(); ++i) if (NAMES[i] == n) return (int)i; NAMES.push_back(n); return (int)NAMES.size() - 1; }
struct Route { std::vector<At> at; double speed = 190; bool closed = false; std::string pilot; int gear = 0; };

// ---- the hand (web/test/player.mjs, in the core's terms): a look ten times a second, acted on a look later -------------------------------------
struct Hand { double roll = 0, pitch = 0, yaw = 0, thr = 0.5; };
struct Notes { bool has = false, was = false; Hand next; double t = 0, roll = 0, pitch = 0; int on = 0; Hand h; };
void player(const State& s, Notes& m, V3 at, double atAlt, double speed) {
    if (m.has) m.h = m.next;
    const oc::Local L = oc::localOf(s);
    const V3 vg = s.v - oc::cross(V3{0, 0, oc::WE}, s.r);
    const double ve = oc::dot(vg, L.east), vn = oc::dot(vg, L.north), t = oc::timeOf(s), dt = m.was ? std::fmax(1e-3, t - m.t) : 0.1;
    const double rollRate = m.was ? wrap(L.roll - m.roll) / dt : 0, rises = m.was ? (L.pitch - m.pitch) / dt : 0, high = overGround(s);
    m.was = true; m.t = t; m.roll = L.roll; m.pitch = L.pitch;
    const V3 d = at - s.r;
    const double track = std::hypot(ve, vn) > 5 ? std::atan2(ve, vn) : L.heading, to = std::atan2(oc::dot(d, L.east), oc::dot(d, L.north)), far = std::hypot(oc::dot(d, L.east), oc::dot(d, L.north));
    const double err = wrap(to - track), bank = L.roll, v = std::fmax(60.0, L.tas);
    const double climbs = clampd((atAlt - L.alt) * (far < 2500 ? 0.7 : 0.4), high > 200 ? -80 : -45, 45), rise = G + clampd(1.3 * (climbs - L.vs), -34, 30), c = std::cos(bank);
    const double across = L.vs > 25 && L.alt > atAlt + 70 ? 0 : clampd(2 * v * v * std::sin(clampd(err, -1.57, 1.57)) / clampd(far, 2.3 * v, std::fmax(2.3 * v, 1200.0)), -7.6 * G, 7.6 * G);
    const double over = rise < 0 && std::fabs(across) < 6 ? 0 : std::atan2(across, std::fmax(1.5, rise));
    const double off = wrap(over - bank), load = clampd(rise < 0 && over == 0 ? rise : std::hypot(across, std::fmax(1.5, rise)), -2.6 * G, 8.2 * G);
    const double turn = (load - G * c) / v, most = std::fmin(1.05, (load < 0 ? 5 : 9.5) * G / v + 0.244), had = std::fabs(bank) < 0.5 ? rises : turn;
    m.has = true;
    if (L.pitch > 50 * D2R) { m.next = {0, -1, 0, 1}; return; }
    m.next = {clampd(1.5 * off - 0.4 * rollRate, -1, 1), std::fabs(off) > 1.2 ? 0 : clampd(turn / most + 0.35 * (turn - had), -1, 1), 0, L.pitch > 25 * D2R ? 1 : L.tas > speed + 15 ? 0 : clampd(0.3 + (speed - L.tas) * 0.03, 0.03, 1)};
    if (high < std::fmin(25.0, 0.5 * (atAlt - (L.alt - high))) && L.vs < 0) m.next.pitch = 1;   // the page's player pulls under 25 m; a bold one under half the height it means to fly at
}
// Along a way: the place on it nearest the craft, never back, and from there as far ahead as the craft goes in a second and a half.
int nearest(const State& s, const Route& r, int on) {
    const V3 p = oc::unit(oc::earthFixed(s.r, oc::timeOf(s)));
    const int n = (int)r.at.size();
    int best = on; double least = 1e18;
    for (int k = 0; k < 60; ++k) { const int i = r.closed ? (on + k) % n : std::min(n - 1, on + k); const V3 d = r.at[i].dir - p; const double q = oc::dot(d, d); if (q < least) { least = q; best = i; } }
    return best;
}
void fly(const State& s, const Route& r, Notes& m) {
    m.on = nearest(s, r, m.on);
    const int n = (int)r.at.size(), ahead = (int)(std::fmax(250.0, 1.5 * r.speed) / 25), i = r.closed ? (m.on + ahead) % n : std::min(n - 1, m.on + ahead);
    player(s, m, fromEarth(r.at[i].dir, oc::timeOf(s)) * (RE + r.at[i].alt), r.at[i].alt, r.speed);
}
void give(const Hand& h, int gear) { oc_controls(h.pitch, h.roll, h.yaw, h.thr, 0, 0, 0, gear, 0); }

// The craft put on a way's first place, level, going along it.
void putOn(const Route& r, int from = 0) {
    State& s = oc::g;
    const double t = oc::timeOf(s);
    const V3 up = fromEarth(r.at[from].dir, t), to = fromEarth(r.at[std::min((int)r.at.size() - 1, from + 8)].dir, t);
    const V3 ahead = oc::unit(to - up * oc::dot(to, up));
    const double attack = std::fmin(0.2, G * (oc::M_DRY + s.prop) / (0.6 * r.speed * r.speed * 150 * 2.4)), ca = std::cos(attack), sa = std::sin(attack);
    s.r = up * (RE + r.at[from].alt);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + ahead * r.speed;
    const V3 rightOf = oc::cross(up * -1.0, ahead);   // nose x belly: to the right wing
    s.q = oc::fromAxes(ahead * ca + up * sa, rightOf, ahead * sa - up * ca);
    s.w = {0, 0, 0}; s.gear = r.gear; s.onGround = 0; s.thr = 0.5;
    oc::hands = oc::Controls{}; oc::hands.throttle = 0.5; oc::hands.gearDown = r.gear;
}

// ---- the count --------------------------------------------------------------------------------------------------------------------------------
struct Count { int takes = 0, falses = 0, nears = 0, trues = 0, again = 0, wrecks = 0; double held = 0, longest = 0, lift = 0, highest = 0; double km = 0; };
std::map<std::pair<std::string, std::string>, Count> TABLE;   // by place and pilot
std::vector<std::string> ORDER;
bool SHOW = false;

// The same hand flown on from a state with the guard off: 0 it misses everything by the margin, 1 it comes nearer, 2 it wrecks. *least: m.
int alone(const State& from, const oc::Controls& hands, const Route& r, Notes m, double* least) {
    const State was = oc::g; const oc::Controls handsWere = oc::hands;
    oc::g = from; oc::hands = hands; oc::g.guard.on = 0; oc::g.guard.flying = 0;
    *least = 1e9;
    int verdict = 0;
    for (int i = 0; i < ALONE_S * 50 && !oc::g.crashed; ++i) {
        if (i % 5 == 0) fly(oc::g, r, m);
        give(m.h, r.gear); oc_step(1);
        *least = std::fmin(*least, clearOf(oc::g));
    }
    if (oc::g.crashed) verdict = 2; else if (*least < KEEP_M) verdict = 1;
    oc::g = was; oc::hands = handsWere;
    return verdict;
}

// One flight along a way with the guard on, each take judged; `secs` at the most, or to the way's end.
void flown(const Route& r, double secs, bool guard = true) {
    State& s = oc::g;
    oc_guard(guard); oc_hands(CALM ? OC_HANDS_CALM : OC_HANDS_FREE);
    Notes m;
    int saves = 0, verdict = 0; bool flying = false; double held = 0, tookAlt = 0, backAt = -1e9, least = 0; std::string where; double lastKm = 0;
    const int n = (int)r.at.size();
    for (int i = 0; i < secs * 50 && !s.crashed; ++i) {
        if (i % 5 == 0) fly(s, r, m);
        const State before = s; const oc::Controls handsBefore = oc::hands; const Notes notes = m;
        const int was = m.on;
        give(m.h, r.gear); oc_step(1);
        Count& here = TABLE[{NAMES[r.at[m.on].name], r.pilot}];
        here.km += std::fabs(lastKm - (lastKm = i * OC_DT * r.speed / 1000));   // near enough: the way flown
        if (s.guard.saves > saves) {   // taken in this step: the same hand by itself, from before it
            saves = s.guard.saves; flying = true; held = 0; tookAlt = oc_out()[OC_ALT]; where = NAMES[r.at[was].name];
            Count& c = TABLE[{where, r.pilot}];
            verdict = alone(before, handsBefore, r, notes, &least);
            ++c.takes; c.falses += verdict == 0; c.nears += verdict == 1; c.trues += verdict == 2;
            if (i * OC_DT - backAt < AGAIN_S) ++c.again;
            if (getenv("DUMP") && verdict == 0 && least > atof(getenv("DUMP"))) {   // the state it was taken from, to be put in a test: on the Range's map, in the axes of the place
                const oc::Local L = oc::localOf(before); const oc::RangeMap at = oc::rangeMap(oc::earthFixed(before.r, oc::timeOf(before)));
                const V3 vg = before.v - oc::cross(V3{0, 0, oc::WE}, before.r), nose = oc::rot(before.q, {1, 0, 0}), wing = oc::rot(before.q, {0, 1, 0});
                printf("    DUMP {%.1f, %.1f, %.1f, {%.2f, %.2f, %.2f}, {%.4f, %.4f, %.4f}, {%.4f, %.4f, %.4f}, {%.3f, %.3f, %.3f}, %.0f, %.2f} hands p %.2f r %.2f thr %.2f\n", at.x, at.y, L.alt, oc::dot(vg, L.east), oc::dot(vg, L.north), oc::dot(vg, L.up),
                       oc::dot(nose, L.east), oc::dot(nose, L.north), oc::dot(nose, L.up), oc::dot(wing, L.east), oc::dot(wing, L.north), oc::dot(wing, L.up), before.w.x, before.w.y, before.w.z, before.prop, before.thr, notes.h.pitch, notes.h.roll, notes.h.thr);
            }
        }
        if (flying) {
            held += OC_DT;
            if (!s.guard.flying || s.crashed) {
                flying = false; backAt = i * OC_DT;
                Count& c = TABLE[{where, r.pilot}];
                const double lift = oc_out()[OC_ALT] - tookAlt;
                c.held += held; c.longest = std::fmax(c.longest, held); c.lift += lift; c.highest = std::fmax(c.highest, lift);
                if (SHOW) printf("    %-10s %-22s at %6.2f km, t %6.1f: %s (alone %.1f m), held %.2f s, put %+.0f m, back at %.0f m/s, pitch %+.0f, over the ground %.0f m\n", where.c_str(), r.pilot.c_str(), was * 0.025, i * OC_DT,
                                 verdict == 0 ? "FALSE" : verdict == 1 ? "near " : "true ", least, held, lift, oc_out()[OC_TAS], oc_out()[OC_PITCH_DEG], overGround(s));
            }
        }
        if (!r.closed && m.on >= n - 2) break;
    }
    if (s.crashed) { ++TABLE[{NAMES[r.at[m.on].name], r.pilot}].wrecks; if (SHOW) printf("    WRECK %s %s at %.2f km, guard %s, prop %.0f\n", NAMES[r.at[m.on].name].c_str(), r.pilot.c_str(), m.on * 0.025, guard ? "on" : "off", s.prop); }
    if (std::find(ORDER.begin(), ORDER.end(), r.pilot) == ORDER.end()) ORDER.push_back(r.pilot);
}

void table(const char* title) {
    printf("%s\n  %-12s %-24s %6s %6s %5s %5s %6s %8s %8s %8s %8s %6s\n", title, "place", "pilot", "takes", "FALSE", "near", "true", "again", "held s", "longest", "put m", "highest", "wrecks");
    std::map<std::string, Count> byPlace; Count all;
    const auto add = [](Count& a, const Count& c) { a.takes += c.takes; a.falses += c.falses; a.nears += c.nears; a.trues += c.trues; a.again += c.again; a.wrecks += c.wrecks; a.held += c.held; a.longest = std::fmax(a.longest, c.longest); a.lift += c.lift; a.highest = std::fmax(a.highest, c.highest); };
    const auto line = [](const char* a, const char* b, const Count& c) { printf("  %-12s %-24s %6d %6d %5d %5d %6d %8.2f %8.2f %8.0f %8.0f %6d\n", a, b, c.takes, c.falses, c.nears, c.trues, c.again, c.takes ? c.held / c.takes : 0, c.longest, c.takes ? c.lift / c.takes : 0, c.highest, c.wrecks); };
    for (const auto& e : TABLE) { if (e.second.takes || e.second.wrecks) line(e.first.first.c_str(), e.first.second.c_str(), e.second); add(byPlace[e.first.first], e.second); add(all, e.second); }
    printf("  by place:\n");
    for (const auto& e : byPlace) line(e.first.c_str(), "(all)", e.second);
    line("ALL", "", all);
    TABLE.clear();
}

// ---- the places --------------------------------------------------------------------------------------------------------------------------------
void begin(int scene) { oc_reset(32.91569901, -97.02600098, 180.3); if (!oc_scene(scene)) { puts("no scene"); exit(1); } oc_fd(0); oc_auto(OC_AUTO_OFF); }

// Dallas: down a street between the towers, in its middle or to one side of it, and across the grid the other way.
void dallas() {
    for (int across = 0; across < 2; ++across)
        for (int j = -3; j <= 2; ++j)
            for (const double* p : {(const double[]){84, 160, 0}, (const double[]){60, 190, 0}, (const double[]){40, 220, 0}, (const double[]){60, 190, 12}, (const double[]){60, 190, -12}, (const double[]){30, 150, 0}}) {
                begin(OC_SCENE_STREETS);
                Route r; r.speed = p[1];
                char name[64]; snprintf(name, sizeof name, "%s %.0f m %.0f m/s%s", p[0] > 70 ? "steady" : "bold", p[0], p[1], p[2] > 0 ? " right" : p[2] < 0 ? " left" : ""); r.pilot = name;
                const double v = (j + 0.5) * 95 + p[2];
                for (double u = -1900; u <= 1900; u += 25) {
                    const V3 b = across ? oc::blockAt(0, v, u) : oc::blockAt(0, u, v);
                    r.at.push_back({oc::unit(oc::site.e * b.x + oc::site.n * b.y + oc::site.u * RE), p[0], nameOf(std::fabs(u) < 700 ? "street" : "town's edge")});
                }
                putOn(r); flown(r, 60);
            }
}

// The Range: its Way, at a height over the river and the ice.
struct WayPts { std::vector<At> at; int bridge = -1, pass = -1; std::vector<double> z; };
WayPts theWay() {
    WayPts w;
    const double* o = oc_range_way_out(); const int n = oc_range_way_out_len() / OC_WAY_FIELDS;
    const double* b = oc_range_built_out(); const int nb = oc_range_built_out_len() / OC_BUILT_FIELDS;
    double bx = 0, by = 0, top = -1e9; std::vector<int> falls;
    for (int i = 0; i < nb; ++i) if ((int)b[i * OC_BUILT_FIELDS + OC_BUILT_KIND] == OC_BUILT_DECK) { bx = b[i * OC_BUILT_FIELDS]; by = b[i * OC_BUILT_FIELDS + 1]; }
    double nearest = 1e18;
    for (int i = 0; i < n; ++i) {
        const double* p = o + i * OC_WAY_FIELDS; const double d = std::hypot(p[0] - bx, p[1] - by);
        if (d < nearest) { nearest = d; w.bridge = i; }
        if (p[OC_WAY_Z] > top) { top = p[OC_WAY_Z]; w.pass = i; }
        if (i && p[OC_WAY_Z] - o[(i - 1) * OC_WAY_FIELDS + OC_WAY_Z] > 15) falls.push_back(i);
    }
    for (int i = 0; i < n; ++i) {
        const double* p = o + i * OC_WAY_FIELDS;
        std::string name = p[OC_WAY_RIM] > 0 ? "gorge" : i < w.pass ? "valley up" : "valley down";
        if (std::abs(i - w.pass) < 80) name = "pass"; else if (i < w.pass && i > w.pass - 400) name = "to the pass";
        for (int f : falls) if (std::abs(i - f) < 24) name = "falls";
        if (std::abs(i - w.bridge) < 24) name = "bridge";
        w.at.push_back({oc::rangePlace(p[0], p[1]), 0, nameOf(name)}); w.z.push_back(p[OC_WAY_Z]);
    }
    return w;
}
Route wayAt(const WayPts& w, double high, double speed, const char* kind) {
    Route r; r.at = w.at; r.speed = speed; r.closed = true;
    const int n = (int)w.at.size(), sees = (int)(1.5 * speed / 25);
    for (int i = 0; i < n; ++i) { double z = w.z[i]; for (int k = 1; k <= sees; ++k) z = std::fmax(z, w.z[(i + k) % n]); r.at[i].alt = z + high; }   // what rises ahead is climbed to before it is there
    char name[64]; snprintf(name, sizeof name, "%s %.0f m %.0f m/s", kind, high, speed); r.pilot = name;
    return r;
}
void range() {
    begin(OC_SCENE_RANGE);
    const WayPts w = theWay();
    printf("  the Way: %d places, %.1f km; the bridge %.2f km along, the pass %.2f km\n", (int)w.at.size(), w.at.size() * 0.025, w.bridge * 0.025, w.pass * 0.025);
    for (const double* p : {(const double[]){150, 170}, (const double[]){100, 190}, (const double[]){75, 190}, (const double[]){45, 190}, (const double[]){45, 240}, (const double[]){26, 240}, (const double[]){176, 191}}) {
        begin(OC_SCENE_RANGE);
        const Route r = wayAt(w, p[0], p[1], p[0] >= 100 ? "steady" : "bold");
        // the loop in six parts, each begun afresh: whoever is thrown off it in one is on it again in the next
        const int n = (int)r.at.size();
        if (getenv("ONLY") && r.pilot.find(getenv("ONLY")) == std::string::npos) continue;   // ONLY=<part of a pilot's name>, PART=<which sixth of the Way>: one flight alone
        for (int part = 0; part < 6; ++part) { if (getenv("PART") && atoi(getenv("PART")) != part) continue; begin(OC_SCENE_RANGE); Route q = r; q.closed = false; q.at.assign(r.at.begin() + part * n / 6, r.at.begin() + std::min(n, (part + 1) * n / 6 + 40)); putOn(q); flown(q, 400); }
    }
}

// Under the Range's bridge, at every height from the water to the deck.
void bridge() {
    begin(OC_SCENE_RANGE);
    const WayPts w = theWay();
    const double* b = oc_range_built_out(); const int nb = oc_range_built_out_len() / OC_BUILT_FIELDS;
    double low = 1e9, deck = 0;
    for (int i = 0; i < nb; ++i) { const double* x = b + i * OC_BUILT_FIELDS; if (std::hypot(x[0] - b[0], x[1] - b[1]) > 600) continue; const int k = (int)x[OC_BUILT_KIND]; if (k == OC_BUILT_DECK) deck = x[OC_BUILT_LOW]; if (k == OC_BUILT_ARCH) low = std::fmin(low, x[OC_BUILT_LOW]); printf("  box kind %d: %.0f x %.0f m, from %.0f to %.0f m, %.0f m from the first\n", k, x[OC_BUILT_LONG], x[OC_BUILT_WIDE], x[OC_BUILT_LOW], x[OC_BUILT_TOP], std::hypot(x[0] - b[0], x[1] - b[1])); }
    printf("  the water there %.0f m; the deck's underside %.0f, the lowest of the arch %.0f\n", w.z[w.bridge], deck, low);
    // in the middle of the arch, and to one side of it, where it hangs lower; BRIDGE="<speed> <m over the water> <m aside>" in the environment: that one alone
    const double* o = oc_range_way_out();
    const auto under = [&](double speed, double high, double aside) {
        begin(OC_SCENE_RANGE);
        Route r = wayAt(w, high, speed, "under");
        r.closed = false; r.at.assign(r.at.begin() + std::max(0, w.bridge - 120), r.at.begin() + w.bridge + 80);
        for (size_t i = 0; i < r.at.size(); ++i) { const double* p = o + (std::max(0, w.bridge - 120) + i) * OC_WAY_FIELDS; r.at[i].dir = oc::rangePlace(p[0] + aside * p[OC_WAY_HY], p[1] - aside * p[OC_WAY_HX]); r.at[i].name = nameOf("bridge"); }
        char name[64]; snprintf(name, sizeof name, "%3.0f m/s %3.0f m over%s", speed, high, aside ? " aside" : ""); r.pilot = name;
        putOn(r); flown(r, 60);
    };
    if (getenv("BRIDGE")) { double v, h, a; sscanf(getenv("BRIDGE"), "%lf %lf %lf", &v, &h, &a); under(v, h, a); return; }
    for (double speed : {150.0, 191.0, 240.0}) {
        for (double high = 40; high <= 190; high += 15) under(speed, high, 0);
        for (double high = 40; high <= 160; high += 30) under(speed, high, 60);
    }
}

// The Gulf: by the platform, over its landing deck, by the ship and over it, and low over the sea; and the same with the great wave coming.
void gulf() {
    for (int wave = 0; wave < 2; ++wave) {
        begin(OC_SCENE_GULF);
        V3 along, aside, up; oc::seaWays(&along, &aside, &up);
        const double* boxes = oc_rig_boxes_out(); const int n = oc_rig_boxes_out_len() / OC_BOX_FIELDS;
        double wide = 0, top = 0;
        for (int i = 0; i < n; ++i) { const double* x = boxes + i * OC_BOX_FIELDS; wide = std::fmax(wide, std::fabs(x[OC_BOX_ASIDE]) + x[OC_BOX_WIDE] / 2); top = std::fmax(top, x[OC_BOX_TOP]); }
        oc_step(1);
        const double shipAlong = oc_ship_out()[OC_SHIP_ALONG], shipAside = oc_ship_out()[OC_SHIP_ASIDE];
        if (!wave) printf("  the platform: %.0f m to its side, %.0f m high; the ship %.0f m along, %.0f aside\n", wide, top, shipAlong, shipAside);
        struct Line { const char* name; double a0, s0, a1, s1, alt, speed; const char* pilot; };
        const Line lines[] = {
            {"platform", -3000, wide + 40, 3000, wide + 40, 45, 160, "steady by it 40 m off"}, {"platform", -3000, -wide - 25, 3000, -wide - 25, 30, 200, "bold by it 25 m off"},
            {"platform", -3000, 0, 3000, 0, top + 40, 170, "steady over it by 40 m"}, {"platform", -3000, 0, 3000, 0, top + 20, 220, "bold over it by 20 m"},
            {"platform", OC_RIG_DECK_ALONG_M - 6, 3000, OC_RIG_DECK_ALONG_M - 6, -3000, OC_RIG_DECK_M + 18, 120, "bold over the deck 18 m"},
            {"ship", shipAlong - 3000, shipAside + (shipAside < 0 ? -45 : 45), shipAlong + 3000, shipAside + (shipAside < 0 ? -45 : 45), 25, 150, "steady by it 45 m off"}, {"ship", shipAlong - 3000, shipAside, shipAlong + 3000, shipAside, 60, 180, "bold over it at 60 m"},
            {"sea", -6000, 2500, 6000, 2500, 30, 190, "steady 30 m"}, {"sea", -6000, 2500, 6000, 2500, 15, 240, "bold 15 m"}, {"sea", 3000, -6000, 3000, 6000, 12, 150, "bold 12 m"}};
        for (const Line& l : lines) {
            begin(OC_SCENE_GULF);
            if (wave) oc_wave(55);
            Route r; r.speed = l.speed; r.pilot = l.pilot;
            const double len = std::hypot(l.a1 - l.a0, l.s1 - l.s0);
            for (double d = 0; d <= len; d += 25) {
                const double a = l.a0 + (l.a1 - l.a0) * d / len, s = l.s0 + (l.s1 - l.s0) * d / len;
                // with the wave on its way a decent hand goes over it: as high over the water as it flies over the still sea
                double alt = l.alt;
                if (wave) for (double t = 0; t <= 90; t += 3) alt = std::fmax(alt, l.alt + oc_wave_at(a, s, oc::timeOf(oc::g) + t));
                r.at.push_back({oc::unit(up * RE + along * a + aside * s), alt, nameOf(std::string(wave ? "wave, " : "") + l.name)});
            }
            putOn(r); flown(r, 80);
        }
    }
}

// The runway: 17C's approach by hand, the wheels down, flared and landed (test_guard.cpp's ordinary pilot); a take is false if the same hand lands by itself.
struct Lander { double attack = 5, sum = 0; };
void ordinary(Lander& p, double sink, double speed, double flareAt, double slope, double aim) {
    const double* o = oc_out();
    const double want = std::fmax(-sink, o[OC_ALT] < flareAt ? -std::fmax(aim, (o[OC_ALT] - 3) * slope) : -sink), off = want - o[OC_VS];
    p.attack += (o[OC_ALPHA_DEG] - p.attack) * 0.02;
    p.sum = clampd(p.sum + off * 0.005, -6, 6);
    const double nose = std::asin(clampd((want + 0.6 * off + p.sum) / std::fmax(40.0, o[OC_TAS]), -0.9, 0.9)) / D2R + p.attack;
    const bool down = o[OC_ON_GROUND] > 0.5;
    oc_controls(down ? 0 : clampd((nose - o[OC_PITCH_DEG]) * 0.5, -1, 1), clampd(-o[OC_ROLL_DEG] * 0.03, -0.4, 0.4), 0, down ? 0 : o[OC_ALT] < 8 ? 0.05 : clampd(0.16 + 0.05 * (speed - o[OC_TAS]), 0, 1), 0, 0, 0, 1, down);
}
struct Dice { unsigned long long a; explicit Dice(unsigned long long n) : a(n * 0x9E3779B97F4A7C15ull + 1) {} double u() { a ^= a >> 12; a ^= a << 25; a ^= a >> 27; return (double)((a * 0x2545F4914F6CDD1Dull) >> 11) / 9007199254740992.0; } double operator()(double p, double q) { return p + (q - p) * u(); } };
void runway() {
    for (int kind = 0; kind < 3; ++kind) {   // an ordinary approach; a slow one; an ordinary one in a wind
        Dice d(71 + kind);
        const char* pilot = kind == 0 ? "76 to 105 m/s" : kind == 1 ? "slow, 66 to 76 m/s" : "76 to 105 m/s in a wind";
        Count& c = TABLE[{"runway", pilot}];
        for (int i = 0; i < 40; ++i) {
            const double sink = d(2.5, 5.5), speed = kind == 1 ? d(66, 76) : d(76, 105), flareAt = d(9, 18), slope = d(0.35, 0.6), aim = d(0.5, 1.4), tank = d(1500, 12000);
            begin(OC_SCENE_FINAL);
            if (kind == 2) oc_wind((unsigned)(1000 + i), d(0.5, 2));
            oc::g.prop = tank; oc_guard(1); oc_hands(CALM ? OC_HANDS_CALM : OC_HANDS_FREE);
            Lander hand; State& s = oc::g;
            int saves = 0; bool flying = false; double held = 0, tookAlt = 0, backAt = -1e9; int verdict = 0;
            for (int k = 0; k < 50 * 400 && !s.crashed && !(s.onGround && oc_out()[OC_TAS] < 20); ++k) {
                const State before = s; const oc::Controls handsBefore = oc::hands; const Lander was = hand;
                ordinary(hand, sink, speed, flareAt, slope, aim); oc_step(1);
                if (s.guard.saves > saves) {
                    saves = s.guard.saves; flying = true; held = 0; tookAlt = oc_out()[OC_ALT];
                    const State now = s; const oc::Controls handsNow = oc::hands;
                    oc::g = before; oc::hands = handsBefore; oc::g.guard.on = 0; Lander alone = was;
                    for (int q = 0; q < 50 * 400 && !s.crashed && !(s.onGround && oc_out()[OC_TAS] < 20); ++q) { ordinary(alone, sink, speed, flareAt, slope, aim); oc_step(1); }
                    verdict = s.crashed ? 2 : 0;
                    oc::g = now; oc::hands = handsNow;
                    ++c.takes; c.falses += verdict == 0; c.trues += verdict == 2; if (k * OC_DT - backAt < AGAIN_S) ++c.again;
                }
                if (flying) { held += OC_DT; if (!s.guard.flying || s.crashed || held > 30) { flying = false; backAt = k * OC_DT; c.held += held; c.longest = std::fmax(c.longest, held); c.lift += oc_out()[OC_ALT] - tookAlt; c.highest = std::fmax(c.highest, oc_out()[OC_ALT] - tookAlt);
                    if (SHOW) printf("    runway %-24s #%d: %s, taken %.1f m up, held %.2f s, put %+.1f m\n", pilot, i, verdict ? "true" : "FALSE", tookAlt, held, oc_out()[OC_ALT] - tookAlt); if (held > 30) break; } }
            }
            c.wrecks += s.crashed;
        }
    }
}

// ---- the stranger: saved once, and then nobody touches it ---------------------------------------------------------------------------------------
// The craft is brought to its first save in one of three ways (the nose pushed over from level flight low down; the stick held back until it has stalled and
// fallen; or flown on as it is until something stands in its way), and from then on the stick is let go and the lever stays where it is. Counted for three
// minutes: how often it is taken again in each, how long it is held, and how the craft goes meanwhile. A save that leads to the next is not a save.
void stranger() {
    printf("%-10s %-12s %5s %5s | %5s %5s %5s | %7s %8s %8s %8s | %s\n", "over", "first saved", "power", "hands", "min 1", "min 2", "min 3", "held s", "lowest m", "highest", "slowest", "after three minutes");
    for (int place = 0; place < 2; ++place)
        for (int how = 0; how < 3; ++how)
            for (int law = 0; law < 2; ++law)
                for (double power : {0.12, 0.25, 0.39, 0.0, 0.7}) {
                    if (getenv("ONLY") && atoi(getenv("ONLY")) != place * 100 + how * 10 + law) continue;
                    begin(place ? OC_SCENE_RANGE : OC_SCENE_GULF);
                    oc_guard(1); oc_hands(law ? OC_HANDS_CALM : OC_HANDS_FREE);
                    State& s = oc::g;
                    if (how == 1) s.r = oc::unit(s.r) * (oc::norm(s.r) + 400);
                    int i = 0;
                    for (; i < 50 * 120 && !s.guard.saves && !s.crashed; ++i) { oc_controls(how == 0 ? -0.5 : how == 1 ? 1 : 0, 0, 0, power, 0, 0, 0, 0, 0); oc_step(1); }
                    if (!s.guard.saves) { printf("%-10s %-12s %4.0f%% %5s | never saved\n", place ? "the Range" : "the sea", how == 0 ? "pushed over" : how == 1 ? "stalled" : "at a wall", 100 * power, law ? "calm" : "free"); continue; }
                    const int first = s.guard.saves;
                    int by[3] = {0, 0, 0}, last = first;
                    double held = 0, low = 1e9, high = -1e9, slow = 1e9;
                    for (i = 0; i < 50 * 180 && !s.crashed; ++i) {
                        oc_controls(0, 0, 0, power, 0, 0, 0, 0, 0); oc_step(1);
                        if (s.guard.saves > last) { by[i / (50 * 60)] += s.guard.saves - last; last = s.guard.saves; }
                        if (getenv("TRACE") && std::fabs(power - atof(getenv("TRACE"))) < 0.01 && i % 50 == 0 && i < 50 * 60) printf("   t %3d: %s%s tas %5.1f up %6.0f vs %+6.1f pitch %+5.1f attack %+5.1f roll %+4.0f thr %.2f saves %d\n", i / 50, s.guard.flying ? "GUARD" : "     ", HOLDS(s) ? " holds" : "      ", oc_out()[OC_TAS], overGround(s), oc_out()[OC_VS], oc_out()[OC_PITCH_DEG], oc_out()[OC_ALPHA_DEG], oc_out()[OC_ROLL_DEG], oc_out()[OC_THROTTLE], s.guard.saves);
                        held += s.guard.flying ? OC_DT : 0; low = std::fmin(low, overGround(s)); high = std::fmax(high, overGround(s)); slow = std::fmin(slow, oc_out()[OC_TAS]);
                    }
                    printf("%-10s %-12s %4.0f%% %5s | %5d %5d %5d | %7.1f %8.0f %8.0f %8.0f | %3.0f m/s, %5.0f m up, pitch %+3.0f, sinking %+4.0f m/s, %s%s\n", place ? "the Range" : "the sea", how == 0 ? "pushed over" : how == 1 ? "stalled" : "at a wall", 100 * power, law ? "calm" : "free",
                           by[0], by[1], by[2], held, low, high, slow, oc_out()[OC_TAS], overGround(s), oc_out()[OC_PITCH_DEG], -oc_out()[OC_VS], s.guard.flying ? "the guard flying" : "the pilot's", s.crashed ? " WRECK" : "");
                }
}

// A deep stall with the hands off: from level flight at 1,500 m over the sea the stick is held back until the wing lets go and the craft sinks, and then let go.
void stall() {
    for (double power : {0.0, 0.3, 1.0}) {
        begin(OC_SCENE_GULF);
        State& s = oc::g; s.r = oc::unit(s.r) * (RE + 1500);
        oc_guard(1); oc_hands(CALM ? OC_HANDS_CALM : OC_HANDS_FREE);
        printf("power %.0f %%\n", 100 * power);
        int saves = 0; bool was = false;
        for (int i = 0; i < 50 * 120 && !s.crashed; ++i) {
            const bool back = i < 50 * 14;
            oc_controls(back ? 1 : 0, 0, 0, power, 0, 0, 0, 0, 0); oc_step(1);
            const double* o = oc_out(); const double* q = oc_guard_out();
            const bool now = s.guard.flying;
            if (i % 100 == 0 || now != was || s.guard.saves != saves)
                printf("  t %5.1f %s height %6.0f tas %5.1f vs %6.1f pitch %6.1f attack %6.1f roll %6.1f thr %.2f nozzle %4.0f | low %7.1f keep %5.1f %s doing %.0f plan %d way %d saves %d\n", i * OC_DT, back ? "stick back" : "hands off ", overGround(s), o[OC_TAS], o[OC_VS], o[OC_PITCH_DEG], o[OC_ALPHA_DEG], o[OC_ROLL_DEG], o[OC_THROTTLE], s.nozzle / D2R, q[OC_GUARD_LOW_M], q[OC_GUARD_KEEP_M], now ? "GUARD" : "     ", q[OC_GUARD_DOING], s.guard.plan, s.guard.way, s.guard.saves);
            was = now; saves = s.guard.saves;
        }
        if (s.crashed) puts("  WRECK");
    }
}

int main(int argc, char** argv) {
    const std::string what = argc > 1 ? argv[1] : "all";
    SHOW = argc > 2 && !strcmp(argv[2], "show");
    if (what == "stranger") { stranger(); return 0; }
    if (what == "stall") { stall(); return 0; }
    if (what == "bridge") { bridge(); table("under the Range's bridge"); return 0; }
    if (what == "dallas" || what == "all") { dallas(); table("Dallas"); }
    if (what == "range" || what == "all") { range(); table("the Range"); }
    if (what == "gulf" || what == "all") { gulf(); table("the Gulf"); }
    if (what == "runway" || what == "all") { runway(); table("17C"); }
    return 0;
}
