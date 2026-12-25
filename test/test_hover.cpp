// The hover's tests (orbit_hover.h): one touch, and the craft comes from flight to a stand over a spot; the stick for slow ways over the ground,
// the lever for height; another touch, and it flies away. What is asked of it is what somebody who has never flown would ask, by keys, all
// the way or not at all. Heights, places and times are measured on the flight; the hover's own readouts are held against them. Run one by name
// or all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: to_a_stand_from_flight
// TEST: from_any_attitude
// TEST: stays_in_a_gust
// TEST: a_tap_is_a_nudge
// TEST: where_it_says_it_will_stand
// TEST: the_nose_by_the_pedals
// TEST: the_lever_is_its_height
// TEST: set_down_and_off_again
// TEST: a_deck_that_heaves
// TEST: beside_a_cliff
// TEST: up_a_slope
// TEST: let_go_low_over_a_slope
// TEST: any_keys_among_towers
// TEST: any_keys_in_the_mountains
// TEST: blown_at_a_wall
// TEST: over_the_sea
// TEST: over_the_great_wave
// TEST: onto_the_platform
// TEST: away_again
// TEST: says_why_not
// TEST: a_crew_called
// TEST: dry
// TEST: nothing_until_asked
// TEST: hash_covers_the_hover
// TEST: the_same_twice_and_resumed
// TEST: looks_no_more_than_it_must

#include "../core/internal.h"
#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_hover.h"
#include "../core/orbit_rig.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_sea.h"
#include "../core/orbit_skyline.h"
#include "../core/orbit_tv.h"
#include "../core/orbit_wind.h"
#include "../core/sea.h"
#include "../core/skyline.h"
#include "../core/orbit_range.h"
#include "../core/range.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <functional>
#include <vector>

namespace {

int failures = 0;

#define CHECK(cond, ...)                                                   \
    do {                                                                   \
        if (!(cond)) {                                                     \
            std::printf("  FAIL %s:%d: %s — ", __FILE__, __LINE__, #cond); \
            std::printf(__VA_ARGS__);                                      \
            std::printf("\n");                                             \
            ++failures;                                                    \
        }                                                                  \
    } while (0)

using oc::D2R;
using oc::g;
using oc::PI;
using oc::R2D;
using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double hover(int i) { return oc_hover_out()[i]; }

// Never two draws among one call's arguments, nor either side of one operator: their order there is the compiler's own, and the
// native build and WebAssembly flew different tries. Where there were, they are drawn one at a time (a9 before a1: last argument
// first, as the native build drew them, so that its tries are the ones it always flew).
// SplitMix64, so that every build throws the same hands about.
struct Dice {
    std::uint64_t s;
    explicit Dice(std::uint64_t seed) : s(seed * 0x9E3779B97F4A7C15ull + 1) {}
    double operator()(double lo, double hi) {
        std::uint64_t z = (s += 0x9E3779B97F4A7C15ull);
        z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
        z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
        return lo + (hi - lo) * (double)((z ^ (z >> 31)) >> 11) / 9007199254740992.0;
    }
};

struct Keys { double pitch = 0, roll = 0, yaw = 0, lever = 0.5; };
void step(const Keys& k) {
    oc_controls(k.pitch, k.roll, k.yaw, k.lever, 0, 0, 0, 0, 0);
    oc_step(1);
}
void fly(double seconds, const Keys& k = {}, const std::function<void()>& see = {}) {
    for (int i = 0; i < (int)std::lround(seconds / OC_DT) && !g.crashed; ++i) {
        step(k);
        if (see) see();
    }
}

// Where the craft is and how it goes, off the state itself: Earth-fixed, and over the ground.
V3 place() { return oc::earthFixed(g.r, oc::timeOf(g)); }
struct Over { double e, n, up, level; };
Over goes() {
    const oc::Local L = oc::localOf(g);
    const V3 v = g.v - oc::cross(V3{0, 0, oc::WE}, g.r);
    Over o{oc::dot(v, L.east), oc::dot(v, L.north), oc::dot(v, L.up), 0};
    o.level = std::hypot(o.e, o.n);
    return o;
}
double apart(V3 a, V3 b) { return oc::norm(oc::unit(a) - oc::unit(b)) * oc::RE; }   // m over the ground
double nose() { const oc::Local L = oc::localOf(g); const V3 x = oc::rot(g.q, {1, 0, 0}); return std::atan2(oc::dot(x, L.east), oc::dot(x, L.north)); }
double alt() { return oc::norm(g.r) - oc::RE; }

// In the air by hand, level, over a place x east and y north of the start point, `over` its ground; the hands a page's player has, and the guard.
void put(double x, double y, double over, double speed, double heading, double prop, bool reset = true) {
    if (reset) oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    const V3 u = oc::unit(oc::site.u * oc::RE + oc::site.e * x + oc::site.n * y), e = oc::unit(oc::site.e - u * oc::dot(oc::site.e, u)), n = oc::cross(u, e);
    const V3 ahead = n * std::cos(heading) + e * std::sin(heading), right = oc::cross(ahead, u), x3 = ahead * std::cos(0.07) + u * std::sin(0.07);
    const double t = oc::timeOf(g);
    g.onGround = g.gear = 0;
    g.prop = prop;
    g.thr = 0.4;
    g.r = u * (oc::RE + oc::groundHeight(oc::earthFixed(u * oc::RE, t), t) + over);
    g.v = oc::cross(V3{0, 0, oc::WE}, g.r) + ahead * speed;
    g.q = oc::fromAxes(x3, right, oc::cross(x3, right));
    g.w = {0, 0, 0};
    oc_controls(0, 0, 0, 0.4, 0, 0, 0, 0, 0);
    oc_hands(OC_HANDS_FREE);
    oc_guard(1);
    oc::writeOut();
}
// At rest in the hold, so high over flat ground, the nose this way.
bool held(double over, double prop, double heading = 0, bool reset = true) {
    put(4000, 6000, over + 12, 30, heading, prop, reset);
    if (!oc_hover(1)) return false;
    for (int i = 0; i < 50 * 40 && !g.crashed; ++i) {
        step({});
        if (hover(OC_HOVER_PHASE) == OC_HOVER_HOLD && goes().level < 0.02) return true;
    }
    return false;
}

struct Tally { int flights = 0, held = 0, crashed = 0, taken = 0; double longest = 0; std::vector<double> times, ways; };
void toTheHold(Tally* f, double limit) {
    ++f->flights;
    const V3 from = place();
    bool taken = false;
    double t = 0;
    for (; t < limit && !g.crashed; t += OC_DT) {
        step({});
        taken |= g.guard.flying != 0;
        if (hover(OC_HOVER_PHASE) == OC_HOVER_HOLD) break;
    }
    f->crashed += g.crashed;
    f->taken += taken;
    if (g.crashed || t >= limit) return;
    ++f->held;
    f->times.push_back(t);
    f->ways.push_back(apart(from, place()));
    f->longest = std::fmax(f->longest, t);
}

// From any speed a craft flies at, high or low, light or full, still air or half a gale: to a stand, and the guard need not lift a finger.
void toAStandFromFlight() {
    Tally f;
    for (int i = 0; i < 36; ++i) {
        Dice d(4100 + i);
        const double speed = 15 * std::pow(20, (i % 12) / 11.0);   // 15 to 300 m/s, each three times
        { const auto a6 = i % 3 == 0 ? 1500 : d(1500, 30000); const auto a5 = d(0, 2 * PI); const auto a3 = 60 * std::pow(60, d(0, 1)); const auto a2 = d(5000, 12000); const auto a1 = d(-9000, 9000); put(a1, a2, a3, speed, a5, a6); }
        oc_wind(i, i % 3);
        fly(0.2);
        CHECK(oc_hover(1) == 1, "refused at %.0f m/s: %.0f", speed, hover(OC_HOVER_WHY));
        toTheHold(&f, 45);
        fly(6);
        CHECK(!g.crashed && goes().level < 0.1 && std::fabs(goes().up) < 0.1, "flight %d from %.0f m/s: %.2f and %.2f m/s in the hold", i, speed, goes().level, goes().up);
    }
    std::sort(f.times.begin(), f.times.end());
    std::sort(f.ways.begin(), f.ways.end());
    std::printf("  from 15 to 300 m/s: %d of %d in the hold, after %.0f s at the middle and %.0f at the most; %.0f m from where the key was struck at the middle; the guard took %d\n",
                f.held, f.flights, f.times[f.times.size() / 2], f.longest, f.ways[f.ways.size() / 2], f.taken);
    CHECK(f.held == f.flights && f.crashed == 0, "%d of %d, %d crashed", f.held, f.flights, f.crashed);
    CHECK(f.longest < 35 && f.times[f.times.size() / 2] < 20, "%.0f s at the most", f.longest);
    CHECK(f.taken == 0, "the guard took %d", f.taken);
}

// Struck in the middle of anything: on its back, on its tail, tumbling, in a dive. The guard is there for what the hover finds no way out of.
void fromAnyAttitude() {
    Tally f;
    for (int i = 0; f.flights < 40; ++i) {
        Dice d(4200 + i);
        { const auto a6 = d(1500, 30000); const auto a5 = d(0, 2 * PI); const auto a4 = d(30, 280); const auto a3 = 150 * std::pow(20, d(0, 1)); const auto a2 = d(5000, 12000); const auto a1 = d(-9000, 9000); put(a1, a2, a3, a4, a5, a6); }
        const Keys k{d(0, 1) < 0.5 ? 1.0 : -1.0, d(0, 1) < 0.7 ? (d(0, 1) < 0.5 ? 1.0 : -1.0) : 0, d(0, 1) < 0.3 ? 1.0 : 0, d(0, 1)};
        fly(d(0.5, 5), k);
        if (g.crashed || g.guard.flying) continue;
        CHECK(oc_hover(1) == 1, "refused: %.0f", hover(OC_HOVER_WHY));
        toTheHold(&f, 90);
    }
    std::printf("  thrown about first: %d of %d in the hold, %.0f s at the most; the guard took %d\n", f.held, f.flights, f.longest, f.taken);
    CHECK(f.held == f.flights && f.crashed == 0, "%d of %d, %d crashed", f.held, f.flights, f.crashed);
}

// Hands off in a wind that gusts to twenty metres a second and more it stays, within half a metre, for a minute: light, half full, full.
void staysInAGust() {
    for (double prop : {2500.0, 15000.0, 30000.0}) {
        CHECK(held(90, prop), "no hold with %.0f kg", prop);
        const V3 at = place();
        const double high = alt();
        oc_wind(7, 2);
        double off = 0, rises = 0, wind = 0, tips = 0;
        fly(60, {}, [&] {
            const oc::Local L = oc::localOf(g);
            off = std::fmax(off, apart(at, place()));
            rises = std::fmax(rises, std::fabs(alt() - high));
            wind = std::fmax(wind, L.tas);
            tips = std::fmax(tips, std::fmax(std::fabs(L.roll), std::fabs(L.pitch)) * R2D);
        });
        std::printf("  %.1f t in up to %.0f m/s of wind: %.2f m off its place at the most, %.2f m of height, leaning %.0f degrees\n", (oc::M_DRY + prop) / 1000, wind, off, rises, tips);
        CHECK(wind > 14, "only %.0f m/s of wind: the test asks nothing", wind);
        CHECK(off < 0.5 && rises < 0.5, "%.2f m off, %.2f m of height", off, rises);
    }
}

// The stick is a way over the ground: a tap is a nudge of a few metres, held it is ten metres a second the way it is pushed, held on it is more, and let go
// the craft stands. And whatever it does, it keeps its height.
void aTapIsANudge() {
    const double heading = 40 * D2R;
    struct { Keys k; double way; const char* name; } ways[] = {{{-1, 0, 0}, 0, "ahead"}, {{1, 0, 0}, PI, "back"}, {{0, 1, 0}, PI / 2, "right"}, {{0, -1, 0}, -PI / 2, "left"}};
    for (const auto& w : ways) {
        if (!held(80, 15000, heading)) { CHECK(false, "no hold"); return; }
        const double high = alt(), points = nose();
        const V3 from = place();
        double dips = 0;
        const auto see = [&] { dips = std::fmax(dips, std::fabs(alt() - high)); };
        fly(0.5, w.k, see);
        fly(8, {}, see);
        const double nudge = apart(from, place());
        CHECK(nudge > 0.3 && nudge < 5 && goes().level < 0.1, "%s: a tap of half a second goes %.1f m", w.name, nudge);
        fly(4, w.k, see);
        const Over o = goes();
        const double off = oc::wrap(std::atan2(o.e, o.n) - points - w.way) * R2D;
        CHECK(o.level > 7 && o.level < 11, "%s: %.1f m/s after four seconds", w.name, o.level);
        CHECK(std::fabs(off) < 6, "%s: %.0f degrees off the way it was pushed", w.name, off);
        const V3 at = place();
        double stands = -1, t = 0;
        fly(10, {}, [&] { see(); t += OC_DT; if (stands < 0 && goes().level < 0.5) stands = t; });
        std::printf("  %s: a tap of half a second is %.1f m; held four seconds, %.1f m/s; let go it stands after %.1f s, %.0f m on; its height within %.2f m\n", w.name, nudge, o.level, stands, apart(at, place()), dips);
        CHECK(stands > 0 && stands < 7 && apart(at, place()) < 35, "%s: stands after %.1f s and %.0f m", w.name, stands, apart(at, place()));
        CHECK(dips < 1, "%s: %.2f m of height", w.name, dips);
        fly(15, w.k);
        CHECK(goes().level > 20 && goes().level < OC_HOVER_V + 31, "%s: held on, %.0f m/s", w.name, goes().level);
    }
}

// Over the platform's landing deck in the Gulf, or so far to the side of it, at a stand, and nobody's yet.
void overTheDeck(double east, double north, double high, double prop, double heading) {
    oc_reset(LAT, LON, HDG);
    oc_scene(OC_SCENE_GULF);
    oc_auto(OC_AUTO_OFF);
    oc_hands(OC_HANDS_FREE);
    oc_guard(1);
    const double t = oc::timeOf(g), a = OC_GULF_SHORE_DEG * D2R, along = OC_RIG_DECK_ALONG_M;
    const V3 up = oc::unit(oc::earthFixed(oc::seaPlace(along * std::sin(a) + east, along * std::cos(a) + north), -t)), e = oc::unit(oc::cross(V3{0, 0, 1}, up)), n = oc::cross(up, e);
    const V3 ahead = n * std::cos(heading) + e * std::sin(heading), right = oc::cross(ahead, up);
    g.r = up * (oc::RE + high);
    g.v = oc::cross(V3{0, 0, oc::WE}, g.r);
    g.q = oc::fromAxes(ahead, right, up * -1.0);
    g.w = {0, 0, 0};
    g.prop = prop;
    g.nozzle = 88 * D2R;
    g.thr = 0.7;
    oc::writeOut();
}

// Its mark on the ground is where it will stand, from the moment the stick is let go.
void whereItSaysItWillStand() {
    double worst = 0;
    for (int i = 0; i < 12; ++i) {
        Dice d(4300 + i);
        const double course = d(0, 2 * PI), tank = d(2000, 30000);
        if (!held(80, tank, course)) { CHECK(false, "no hold"); return; }
        const double a = d(0, 2 * PI);
        fly(d(0.5, 9), {std::sin(a) > 0 ? 1.0 : -1.0, std::cos(a), 0, 0.5});
        step({});
        const V3 says{hover(OC_HOVER_SPOT_E), hover(OC_HOVER_SPOT_N), 0};
        const double fast = goes().level;
        fly(16);
        const V3 is = oc::sitePos(g.r, oc::timeOf(g));
        const double off = std::hypot(is.x - says.x, is.y - says.y);
        worst = std::fmax(worst, off);
        CHECK(off < 0.3, "from %.0f m/s it stood %.2f m from its mark", fast, off);   // by tenths of a second, and with no thought of when the hands are next looked at, it was 1 to 2.9 m, and other metres as WebAssembly than natively
        CHECK(goes().level < 0.1, "and still goes at %.2f m/s", goes().level);
    }
    std::printf("  let go at anything up to twenty metres a second it stands within %.2f m of its mark\n", worst);
    // and that is straight under it, high up and far from the start point too, where down is not the site's down
    double beside = 0;
    for (double high : {40.0, 3000.0}) for (int far = 0; far < 2; ++far) {
        if (far) overTheDeck(0, 900, high, 15000, 0); else if (!held(high, 15000)) { CHECK(false, "no hold"); return; }
        oc_hover(1);
        fly(12);
        const V3 under = oc::unit(g.r) * (oc::norm(g.r) - hover(OC_HOVER_HEIGHT)), is = oc::sitePos(under, oc::timeOf(g));
        const double off = std::hypot(is.x - hover(OC_HOVER_SPOT_E), is.y - hover(OC_HOVER_SPOT_N));
        beside = std::fmax(beside, off);
        CHECK(hover(OC_HOVER_PHASE) == OC_HOVER_HOLD && off < 0.3, "%s, %.0f m up: its mark is %.1f m from under it", far ? "over the Gulf" : "at the field", high, off);
    }
    std::printf("  standing, it has its mark under it within %.2f m, at 40 m and at 3 km, at the field and over the Gulf\n", beside);
}

// The pedals turn the nose, over the same spot, and it stops when they are let go.
void theNoseByThePedals() {
    if (!held(80, 15000)) { CHECK(false, "no hold"); return; }
    const V3 at = place();
    const double from = nose();
    double off = 0;
    const auto see = [&] { off = std::fmax(off, apart(at, place())); };
    fly(4, {0, 0, 1, 0.5}, see);
    fly(6, {}, see);
    const double right = oc::wrap(nose() - from) * R2D, was = nose();
    fly(3, {}, see);
    std::printf("  four seconds of right pedal: %.0f degrees to the right, within %.2f m of the spot\n", right, off);
    CHECK(right > 50 && right < 160, "%.0f degrees", right);
    CHECK(std::fabs(oc::wrap(nose() - was)) < 0.5 * D2R && off < 1, "it turns on by %.1f degrees, %.2f m off", oc::wrap(nose() - was) * R2D, off);
}

// The lever about its middle is height: up, down, and in the middle it stays. Full, the craft goes down no faster than its drive can stop.
void theLeverIsItsHeight() {
    for (double prop : {2500.0, 30000.0}) {
        if (!held(150, prop)) { CHECK(false, "no hold"); return; }
        const V3 at = place();
        double from = alt();
        fly(5, {0, 0, 0, 1});
        const double up = alt() - from, climbs = goes().up;
        fly(6);
        const double there = alt();
        fly(4);
        CHECK(std::fabs(alt() - there) < 0.2, "it does not stay: %.2f m in four seconds", alt() - there);
        from = alt();
        fly(5, {0, 0, 0, 0});
        const double down = from - alt(), sinks = -goes().up, let = alt();
        fly(8);
        std::printf("  %.1f t: five seconds up %.0f m (%.1f m/s), five down %.0f m (%.1f m/s), and stands %.0f m further down\n", (oc::M_DRY + prop) / 1000, up, climbs, down, sinks, let - alt());
        CHECK(up > 15 && down > 15 && climbs < OC_HOVER_CLIMB + 0.5 && sinks < OC_HOVER_CLIMB + 0.5, "%.0f m up, %.0f m down", up, down);
        CHECK(let - alt() < 12, "%.0f m to stop a sink of %.1f m/s", let - alt(), sinks);
        CHECK(apart(at, place()) < 0.5, "%.2f m off its spot", apart(at, place()));
    }
}

// The lever down is a landing: onto its wheels, on the spot, as gently as a good one. There it stands, and the lever up takes it off again.
void setDownAndOffAgain() {
    for (int i = 0; i < 6; ++i) {
        const double prop = i % 3 == 0 ? 2500 : i % 3 == 1 ? 15000 : 30000;
        if (!held(60, prop, 1)) { CHECK(false, "no hold"); return; }
        oc_wind(9, i / 3 * 2);
        const V3 at = place();
        double sinks = 0, was = 0, t = 0, down = -1;
        fly(40, {0, 0, 0, 0}, [&] { t += OC_DT; if (down < 0 && g.onGround) { down = t; sinks = -was; } was = goes().up; });
        CHECK(down > 0 && down < 20 && hover(OC_HOVER_PHASE) == OC_HOVER_DOWN, "on its wheels after %.0f s, part %.0f", down, hover(OC_HOVER_PHASE));
        CHECK(sinks < 1, "at %.2f m/s", sinks);
        CHECK(apart(at, place()) < 0.6, "%.2f m from the spot", apart(at, place()));
        const V3 stood = place();
        fly(15);
        CHECK(g.onGround && apart(stood, place()) < 0.5, "it does not stand: %.2f m", apart(stood, place()));
        const double from = alt();
        fly(5, {0, 0, 0, 1});
        std::printf("  %.1f t%s: down from 60 m after %.0f s at %.2f m/s, %.2f m from its spot; and up again, %.0f m in five seconds\n", (oc::M_DRY + prop) / 1000, i > 2 ? " in a wind" : "", down, sinks, apart(at, stood), alt() - from);
        CHECK(alt() - from > 8 && hover(OC_HOVER_PHASE) == OC_HOVER_HOLD, "%.1f m, part %.0f", alt() - from, hover(OC_HOVER_PHASE));
    }
    // And from the runway, where a flight begins: full, its swivel aft. With the lever up from the first moment it waits for the swivel, and goes straight up.
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    CHECK(g.onGround && oc_hover(1) == 1 && hover(OC_HOVER_PHASE) == OC_HOVER_DOWN, "not on its wheels, or refused");
    step({});
    CHECK(hover(OC_HOVER_WAITS) == 2, "it does not say that it waits: %.0f", hover(OC_HOVER_WAITS));
    const V3 at = place();
    double t = 0, high = -1, rolled = 0;
    fly(25, {0, 0, 0, 1}, [&] { t += OC_DT; if (high < 0 && alt() > 10) high = t; rolled = std::fmax(rolled, apart(at, place())); });
    std::printf("  from the runway, full: ten metres up after %.0f s, never more than %.2f m from where it stood\n", high, rolled);
    CHECK(high > 0 && high < 16 && rolled < 0.5 && !g.crashed, "%.1f s, %.1f m", high, rolled);
}

// A deck that heaves five metres from its lowest to its highest in nine seconds, and shudders: it comes down on it no harder than on the ground, stands on it, and lifts off.
double heaves(double, double, void*) { const double t = oc::timeOf(g); return 20 + 2 * std::sin(2 * PI * t / 9) + 0.5 * std::sin(2 * PI * t / 4.1); }
void aDeckThatHeaves() {
    for (double prop : {2500.0, 30000.0}) {
        oc_reset(LAT, LON, HDG);
        oc_ground_by(heaves, nullptr, 23);
        CHECK(held(60, prop, 0, false), "no hold");
        double t = 0, down = -1, hard = 0, was = 0, over = alt() - heaves(0, 0, nullptr);
        fly(60, {0, 0, 0, 0}, [&] {
            t += OC_DT;
            const double now = alt() - heaves(0, 0, nullptr), sinks = (over - now) / OC_DT;
            if (down < 0 && g.onGround) { down = t; hard = was; }
            was = sinks;
            over = now;
        });
        CHECK(down > 0 && hard < 2, "down after %.0f s, %.2f m/s against it", down, hard);
        double least = 1e9, most = -1e9;
        fly(30, {}, [&] { const double now = alt() - heaves(0, 0, nullptr); least = std::fmin(least, now); most = std::fmax(most, now); });
        CHECK(!g.crashed && hover(OC_HOVER_PHASE) == OC_HOVER_DOWN && most - least < 1.2, "part %.0f, %.2f m to and fro on it", hover(OC_HOVER_PHASE), most - least);
        fly(5, {0, 0, 0, 1});
        std::printf("  %.1f t: down on it after %.0f s at %.1f m/s against it; stands on it half a minute; five seconds of lever, and %.0f m over it\n", (oc::M_DRY + prop) / 1000, down, hard, hover(OC_HOVER_HEIGHT));
        CHECK(!g.crashed && hover(OC_HOVER_HEIGHT) > 6, "%.1f m over it", hover(OC_HOVER_HEIGHT));
        oc_ground_by(nullptr, nullptr, 0);
    }
}

// Ground of our own: a cliff three hundred metres high to the east, and a slope as steep as is asked.
V3 eastNorth(double lat, double lon) { return oc::fromStart(V3{std::cos(lat * D2R) * std::cos(lon * D2R), std::cos(lat * D2R) * std::sin(lon * D2R), std::sin(lat * D2R)} * oc::RE); }
double cliff(double lat, double lon, void*) { return 300 * oc::clampd(eastNorth(lat, lon).x - 4300, 0, 1); }
double slope(double lat, double lon, void* steep) { return std::fmax(0.0, (eastNorth(lat, lon).x - 4100) * *(double*)steep); }
double offTheCliff() {   // m from the nearest part of the craft to its foot
    double least = 1e9;
    for (const V3& h : {V3{18, 0, 0}, V3{-14, -9, 0.6}, V3{-14, 9, 0.6}, V3{-17.8, 0, 1}, V3{-14.6, -3.9, -5.1}, V3{-14.6, 3.9, -5.1}})
        least = std::fmin(least, 4300 - oc::fromStart(oc::earthFixed(g.r + oc::rot(g.q, h), oc::timeOf(g))).x);
    return least;
}

// The job the hover was asked for: beside a shelf in a gorge, in a wind that gusts. The stick held toward the wall brings the craft to it and no further; let
// go it stays, a few metres off, for as long as it takes two climbers to step across. Nose first and wing first; light and full.
void besideACliff() {
    for (int i = 0; i < 6; ++i) {
        const double prop = i % 2 ? 30000 : 2500;
        const bool wing = i / 2 == 1;
        oc_reset(LAT, LON, HDG);
        oc_ground_by(cliff, nullptr, 300);
        CHECK(held(100, prop, wing ? 0 : PI / 2, false), "no hold");
        oc_wind(11, i / 2);
        double least = 1e9;
        fly(45, wing ? Keys{0, 1, 0, 0.5} : Keys{-1, 0, 0, 0.5}, [&] { least = std::fmin(least, offTheCliff()); });
        CHECK(!g.crashed && least > 1.2, "%s: %.1f m from the wall", wing ? "wing first" : "nose first", least);
        CHECK(offTheCliff() < 9 && hover(OC_HOVER_NEAR) == 1, "it stopped %.0f m short of it, and says %.0f", offTheCliff(), hover(OC_HOVER_NEAR));
        fly(8);
        const V3 at = place();
        double off = 0;
        fly(12, {}, [&] { off = std::fmax(off, apart(at, place())); least = std::fmin(least, offTheCliff()); });
        std::printf("  %s, %.1f t, wind %d: %.1f m off the wall, %.1f at the least; twelve seconds beside it within %.2f m\n", wing ? "wing first" : "nose first", (oc::M_DRY + prop) / 1000, i / 2, offTheCliff(), least, off);
        CHECK(!g.crashed && off < 0.6 && least > 1.2, "%.2f m to and fro, %.1f m from the wall", off, least);
    }
    oc_ground_by(nullptr, nullptr, 0);
}

// Over ground that rises it climbs by itself, as fast as that takes, with nothing but the stick held.
void upASlope() {
    for (double steep : {0.15, 0.4, 0.8}) {
        oc_reset(LAT, LON, HDG);
        oc_ground_by(slope, &steep, 3000);
        CHECK(held(25, 15000, PI / 2, false), "no hold");
        double least = 1e9;
        const double from = alt();
        fly(40, {-1, 0, 0, 0.5}, [&] { least = std::fmin(least, oc::clearOfHills(place(), alt(), oc::earthFixed(oc::rot(g.q, {1, 0, 0}), oc::timeOf(g)), oc::earthFixed(oc::rot(g.q, {0, 1, 0}), oc::timeOf(g)), oc::earthFixed(oc::rot(g.q, {0, 0, 1}), oc::timeOf(g)), oc::timeOf(g), 0, 80)); });
        std::printf("  a slope of %.0f in a hundred: %.0f m up it in forty seconds, no part of the craft nearer to it than %.1f m\n", steep * 100, alt() - from, least);
        CHECK(!g.crashed && alt() - from > 40 && least > 0.3, "%.0f m up, %.1f m over it", alt() - from, least);
    }
    oc_ground_by(nullptr, nullptr, 0);
}

// Let go low over a slope it is being sunk onto and driven up, the hover would fly away; but from there the guard, which watches a craft that flies away, has no way
// out of its own, and its best one put the tail into the hill (an attack's find, 2026-12-25). There the hover keeps the craft; higher, it is let go as ever.
void letGoLowOverASlope() {
    int tries = 0, crashed = 0, kept = 0, away = 0;
    for (double steep : {0.3, 0.5, 0.8})
        for (double sunkTo : {7.0, 9.0, 11.0, 14.0})
            for (double lever : {0.0, 0.3}) {
                oc_reset(LAT, LON, HDG);
                oc_ground_by(slope, &steep, 3000);
                CHECK(held(25, 15000, PI / 2, false), "no hold");
                fly(1, {0, 0, 0, 0.5});
                for (int i = 0; i < 50 * 30 && !g.crashed && hover(OC_HOVER_HEIGHT) > sunkTo; ++i) step({-1, 0, 0, lever});   // up the slope, and down onto it
                oc_hover(0);
                bool stayed = false;
                fly(1.0, {-1, 0, 0, lever}, [&] { stayed = stayed || hover(OC_HOVER_PHASE) == OC_HOVER_HOLD; });
                fly(25, {-1, 0, 0, lever});
                ++tries;
                crashed += g.crashed != 0;
                kept += stayed;
                if (g.crashed) std::printf("  a slope of %.0f in a hundred, let go %.0f m over it, the lever at %.1f: wrecked\n", steep * 100, sunkTo, lever);
            }
    oc_ground_by(nullptr, nullptr, 0);
    // and well clear of flat ground it goes as it is told
    CHECK(held(60, 15000), "no hold");
    oc_hover(0);
    fly(20, {0, 0, 0, 0.5});
    away += hover(OC_HOVER_ON) == 0 && !g.crashed;
    std::printf("  let go low over a slope %d times: %d wrecked, %d kept by the hover; and from 60 m over flat ground it %s\n", tries, crashed, kept, away ? "flew away" : "did not fly away");
    CHECK(crashed == 0 && away == 1, "%d wrecked of %d; away %d", crashed, tries, away);
}

// Somebody hits any keys at all, for a minute.
void anyKeys(Dice& d, double seconds, const std::function<void()>& see) {
    for (double t = 0; t < seconds && !g.crashed;) {
        Keys k;
        const double q = d(0, 1), for_ = d(0.2, 6);
        if (q < 0.6) { k.pitch = d(0, 1) < 0.5 ? -1 : d(0, 1) < 0.5 ? 1 : 0; k.roll = d(0, 1) < 0.35 ? -1 : d(0, 1) < 0.5 ? 1 : 0; k.yaw = d(0, 1) < 0.2 ? -1 : d(0, 1) < 0.3 ? 1 : 0; }
        if (d(0, 1) < 0.35) k.lever = d(0, 1) < 0.55 ? 0 : 1;
        fly(for_, k, see);
        t += for_;
    }
}
double offTheTowers() {
    const double t = oc::timeOf(g);
    const int town = oc::townAbout(place(), 100, t);
    if (town < 0) return 80;
    const auto way = [&](V3 x) { return oc::alongTown(town, oc::earthFixed(oc::rot(g.q, x), t)); };
    return oc::clearOfTowers(town, {oc::inTown(town, place()), way({1, 0, 0}), way({0, 1, 0}), way({0, 0, 1})}, 80);
}
void anyKeysAmongTowers() {
    int flights = 0, crashed = 0, near = 0;
    double least = 1e9;
    for (int i = 0; flights < 16; ++i) {
        Dice d(4400 + i);
        { const auto a6 = d(8000, 30000); const auto a5 = d(0, 2 * PI); const auto a4 = d(0, 35); const auto a3 = d(50, 220); const auto a2 = -14922 + d(-450, 450); const auto a1 = 21143 + d(-450, 450); put(a1, a2, a3, a4, a5, a6); }
        if (offTheTowers() < 25 || oc::guardLook(g) < 20) continue;
        ++flights;
        oc_wind(i, i % 3);
        oc_hover(1);
        anyKeys(d, 75, [&] { if (hover(OC_HOVER_PHASE) == OC_HOVER_HOLD) { least = std::fmin(least, offTheTowers()); near += hover(OC_HOVER_NEAR) > 0; } });
        crashed += g.crashed;
        CHECK(!g.crashed, "flight %d struck something at %.0f s, part %.0f", i, oc::timeOf(g), hover(OC_HOVER_PHASE));
    }
    std::printf("  a downtown, %d flights of 75 s of any keys: %d crashed, no wall nearer than %.1f m; held back for %.0f s of it\n", flights, crashed, least, near * OC_DT);
    CHECK(least > 1.5 && near > 500, "%.1f m from a wall; held back in %d steps", least, near);
}
void anyKeysInTheMountains() {
    int flights = 0, crashed = 0, near = 0;
    double least = 1e9;
    for (int i = 0; flights < 14; ++i) {
        Dice d(4500 + i);
        oc_reset(LAT, LON, HDG);
        if (!oc_scene(OC_SCENE_RANGE)) { CHECK(false, "there are no mountains"); return; }
        { const auto a6 = d(8000, 28000); const auto a5 = d(0, 2 * PI); const auto a4 = d(0, 40); const auto a3 = d(40, 300); const auto a2 = d(0, 22000); const auto a1 = d(-12000, 12000); put(a1, a2, a3, a4, a5, a6, false); }
        if (oc::guardLook(g) < 25) continue;
        ++flights;
        oc_wind(i, i % 3);
        oc_hover(1);
        anyKeys(d, 75, [&] {
            const double t = oc::timeOf(g);
            if (hover(OC_HOVER_PHASE) != OC_HOVER_HOLD) return;
            near += hover(OC_HOVER_NEAR) > 0;
            least = std::fmin(least, oc::clearOfHills(place(), alt(), oc::earthFixed(oc::rot(g.q, {1, 0, 0}), t), oc::earthFixed(oc::rot(g.q, {0, 1, 0}), t), oc::earthFixed(oc::rot(g.q, {0, 0, 1}), t), t, 0, 80));
        });
        crashed += g.crashed;
        CHECK(!g.crashed, "flight %d struck the mountain, part %.0f", i, hover(OC_HOVER_PHASE));
    }
    std::printf("  the Range, %d flights of 75 s of any keys: %d crashed, no part of the craft nearer to it than %.1f m but on its wheels; held back for %.0f s of it\n", flights, crashed, least, near * OC_DT);
    CHECK(near > 200, "held back in %d steps: the test asks nothing", near);
}

// In the gorge in a gale: the hover keeps off a wall in the wind it can hold against, and in more it is blown or walked into one. There the guard watches it as it
// watches a pilot, and takes the craft up and away. (An attack's find, 2026-12-25: held, the stick over, 35 m/s of air, into the gorge's wall with the guard silent.)
void blownAtAWall() {
    int flights = 0, crashed = 0, taken = 0;
    for (int i = 0; flights < 30 && i < 200; ++i) {
        Dice d(9100 + i);
        oc_reset(LAT, LON, HDG);
        if (!oc_scene(OC_SCENE_RANGE)) { CHECK(false, "there are no mountains"); return; }
        const double* w = oc_range_way_out() + (int)(d(0, 1) * (oc_range_way_out_len() / OC_WAY_FIELDS)) * OC_WAY_FIELDS;
        const V3 there = oc::rangePlace(w[OC_WAY_X] + d(-60, 60), w[OC_WAY_Y] + d(-60, 60));
        const V3 east = oc::unit(oc::cross(V3{0, 0, 1}, there)), north = oc::cross(there, east);   // Earth-fixed; put() wants the start point's own
        (void)east; (void)north;
        const double t = oc::timeOf(g), c = std::cos(oc::WE * t), n = std::sin(oc::WE * t);
        const V3 core{c * there.x - n * there.y, n * there.x + c * there.y, there.z};
        put(oc::dot(core, oc::site.e) * oc::RE, oc::dot(core, oc::site.n) * oc::RE, d(40, 120), d(0, 25), d(0, 2 * PI), d(8000, 28000), false);
        if (oc::guardLook(g) < 25) continue;
        ++flights;
        oc_wind(i, 3);
        oc_hover(1);
        const int before = g.guard.saves;
        anyKeys(d, 75, [] {});
        crashed += g.crashed != 0;
        taken += g.guard.saves > before;
        if (g.crashed) std::printf("  flight %d struck the mountain at %.0f s, part %.0f\n", i, oc::timeOf(g), hover(OC_HOVER_PHASE));
    }
    std::printf("  in the gorge in the strongest wind there is, %d flights of 75 s of any keys on the hover: %d crashed; the guard took it in %d\n", flights, crashed, taken);
    CHECK(flights >= 20 && crashed == 0, "%d of %d crashed", crashed, flights);
}

// Water bears no wheels: with the lever down it comes low and stays over the waves.
void overTheSea() {
    oc_reset(LAT, LON, HDG);
    if (!oc_scene(OC_SCENE_GULF)) { CHECK(false, "there is no sea"); return; }
    oc_hands(OC_HANDS_FREE);
    oc_guard(1);
    CHECK(oc_hover(1) == 1, "refused");
    fly(30);
    double least = 1e9;
    fly(60, {0, 0, 0, 0}, [&] { least = std::fmin(least, alt() - oc::seaHeight(place(), oc::timeOf(g))); });
    std::printf("  a minute with the lever down: %.1f m over the sphere, its middle never nearer to the water than %.1f m\n", alt(), least);
    CHECK(!g.crashed && hover(OC_HOVER_PHASE) == OC_HOVER_HOLD && least > 6 && alt() < 20, "crashed %d, %.1f m over the water, at %.0f m", g.crashed, least, alt());
}

// And the great wave: full, low, hands off, in the middle of its way. It rises before it, and lets it pass under.
void overTheGreatWave() {
    for (double prop : {12000.0, 30000.0}) {
        oc_reset(LAT, LON, HDG);
        oc_scene(OC_SCENE_GULF);
        oc_auto(OC_AUTO_OFF);
        oc_hands(OC_HANDS_FREE);
        oc_guard(1);
        const double t = oc::timeOf(g);
        const V3 up = oc::unit(oc::earthFixed(oc::seaPlace(700, 200), -t)), e = oc::unit(oc::cross(V3{0, 0, 1}, up)), n = oc::cross(up, e);
        g.r = up * (oc::RE + 40);
        g.v = oc::cross(V3{0, 0, oc::WE}, g.r);
        g.q = oc::fromAxes(n, e, up * -1.0);
        g.w = {0, 0, 0};
        g.prop = prop;
        g.nozzle = 88 * D2R;
        g.thr = 0.7;
        oc::writeOut();
        CHECK(oc_hover(1) == 1, "refused");
        fly(12);
        fly(20, {0, 0, 0, 0});
        const double low = alt();
        CHECK(oc_wave(45) == 1, "there is no wave");
        double crest = 0, least = 1e9;
        fly(80, {}, [&] { const double w = oc::seaHeight(place(), oc::timeOf(g)); crest = std::fmax(crest, w); least = std::fmin(least, alt() - w); });
        std::printf("  %.1f t, from %.0f m over the water: a crest of %.0f m passes under it, %.1f m under its middle at the least\n", (oc::M_DRY + prop) / 1000, low, crest, least);
        CHECK(crest > 90, "a crest of %.0f m: the test asks little", crest);
        CHECK(!g.crashed && least > 6 && g.hover.on, "crashed %d, %.1f m", g.crashed, least);
    }
}

// The platform in the Gulf (orbit_rig.h): out of a hold over it down onto its deck, which bears wheels as the ground does, with the quarters a wall beside it; any keys about it for a
// while and nothing touched; and off it again before the great wave takes it.
void ontoThePlatform() {
    for (double prop : {6000.0, 30000.0}) {
        overTheDeck(0, 0, 95, prop, OC_GULF_SHORE_DEG * D2R + PI / 2);
        CHECK(oc_hover(1) == 1, "refused");
        fly(10);
        oc_wind(3, 1);
        fly(40, {0, 0, 0, 0});
        CHECK(!g.crashed && oc_rig_out()[OC_RIG_ON_DECK] == 1 && hover(OC_HOVER_PHASE) == OC_HOVER_DOWN, "on the deck %.0f, part %.0f, %.1f m over the sea", oc_rig_out()[OC_RIG_ON_DECK], hover(OC_HOVER_PHASE), alt());
        const double off = std::hypot(oc_rig_out()[OC_RIG_ALONG], oc_rig_out()[OC_RIG_ASIDE]), stood = alt();
        CHECK(oc_wave(30) == 1, "there is no wave");
        fly(8);
        double crest = 0, least = 1e9;
        fly(12, {0, 0, 0, 1});   // twenty-two seconds before it is there
        fly(45, {}, [&] { const double w = oc::seaHeight(place(), oc::timeOf(g)); crest = std::fmax(crest, w); least = std::fmin(least, alt() - w); });
        std::printf("  %.1f t: down on the deck, %.1f m from its middle, at %.1f m; off it, and the wave of %.0f m under it, %.0f m under its middle; the platform is gone: %.0f\n", (oc::M_DRY + prop) / 1000, off, stood, crest, least, oc_rig_out()[OC_RIG_GONE]);
        CHECK(!g.crashed && crest > 90 && least > 6 && oc_rig_out()[OC_RIG_GONE] == 1, "crashed %d, %.1f m", g.crashed, least);
    }
    int crashed = 0;
    double least = 1e9;
    for (int i = 0; i < 12; ++i) {
        Dice d(5000 + i);
        { const auto a5 = d(0, 2 * PI); const auto a4 = d(9000, 30000); const auto a3 = d(80, 130); const auto a2 = d(-60, 60); const auto a1 = d(-60, 60); overTheDeck(a1, a2, a3, a4, a5); }
        if (offTheTowers() < 15) continue;
        oc_wind(i, i % 3);
        oc_hover(1);
        anyKeys(d, 75, [&] { if (hover(OC_HOVER_PHASE) != OC_HOVER_DOWN && hover(OC_HOVER_HEIGHT) > 6) least = std::fmin(least, offTheTowers()); });
        crashed += g.crashed;
        CHECK(!g.crashed, "flight %d struck something, part %.0f, %.0f m over the sea", i, hover(OC_HOVER_PHASE), alt());
    }
    std::printf("  a quarter of an hour of any keys about it: %d crashed, no wall nearer than %.1f m but the deck under it\n", crashed, least);
    CHECK(least > 1.5, "%.1f m", least);
}

// Another touch and it flies away, ahead and up, and the hands have it once the wing does.
void awayAgain() {
    double longest = 0, dips = 0;
    for (int i = 0; i < 18; ++i) {
        Dice d(4600 + i);
        const double prop = i % 3 == 0 ? 2500 : d(5000, 30000);
        if (i < 12) CHECK(held(i % 4 ? 40 : 6, prop, d(0, 2 * PI)), "no hold");
        else { put(4000, 6000, 700, d(60, 240), 1, prop); oc_hover(1); fly(d(0.5, 9)); }   // or thought better of on the way there
        oc_wind(i, i % 3);
        const double from = alt();
        CHECK(oc_hover(0) == 1, "refused");
        double t = 0;
        while (g.hover.on && t < 60 && !g.crashed) { step({0, 0, 0, 0.7}); t += OC_DT; if (i < 12) dips = std::fmax(dips, from - alt()); }
        longest = std::fmax(longest, t);
        fly(5, {0, 0, 0, 0.7});
        const oc::Local L = oc::localOf(g);
        CHECK(!g.crashed && t < 60, "flight %d: crashed %d after %.0f s", i, g.crashed, t);
        CHECK(L.tas > 60 && std::fabs(L.alpha) < 25 * D2R && g.nozzle < 30 * D2R, "flight %d: %.0f m/s, attack %.0f, swivel %.0f", i, L.tas, L.alpha * R2D, g.nozzle * R2D);
    }
    std::printf("  from the hold, or on the way to it: flying after %.0f s at the most; from the hold it dips %.1f m\n", longest, dips);
    CHECK(longest < 30 && dips < 3, "%.0f s, %.1f m", longest, dips);
}

// Where it cannot be had it says why, and nothing else happens.
void saysWhyNot() {
    const auto refused = [](int why, const char* what) {
        const unsigned was = oc_hash();
        const int got = oc_hover(1);
        CHECK(got == 0 && hover(OC_HOVER_WHY) == why && hover(OC_HOVER_ON) == 0, "%s: %d, and says %.0f", what, got, hover(OC_HOVER_WHY));
        CHECK(oc_hash() == was, "%s: the flight is not what it was", what);
    };
    oc_reset(LAT, LON, HDG);
    refused(OC_HOVER_NO_CREW, "the crew flying");
    put(0, 5000, 16000, 250, 0, 9000);
    refused(OC_HOVER_NO_HIGH, "at sixteen kilometres");
    g.autoMode = OC_AUTO_RETURN;
    refused(OC_HOVER_NO_HIGH, "a crew at sixteen kilometres: it is not the crew alone that is in the way");
    g.autoMode = OC_AUTO_OFF;
    put(0, 5000, 3000, 420, 0, 9000);
    refused(OC_HOVER_NO_FAST, "faster than sound");
    put(0, 5000, 3000, 200, 0, 0);
    refused(OC_HOVER_NO_PROP, "with nothing in the tank");
    put(0, 5000, 3000, 200, 0, 9000);
    g.crashed = 1;
    refused(OC_HOVER_NO_WRECK, "a wreck");
    oc_reset(LAT, LON, HDG);
    if (oc_scene(OC_SCENE_HOVER)) refused(OC_HOVER_NO_HIGH, "over the Ring's deck");   // it has a hold of its own (OC_SAS_DECK)
}

// A crew called takes the craft from it, and flies.
void aCrewCalled() {
    if (!held(120, 15000)) { CHECK(false, "no hold"); return; }
    oc_auto(OC_AUTO_CREW);
    step({});
    CHECK(hover(OC_HOVER_ON) == 0 && hover(OC_HOVER_WHY) == OC_HOVER_NO_CREW, "on %.0f, says %.0f", hover(OC_HOVER_ON), hover(OC_HOVER_WHY));
    fly(60);
    std::printf("  a crew called in the hold, a minute on: %.0f m up, %.0f m/s\n", alt(), oc::localOf(g).tas);
    CHECK(!g.crashed && oc::localOf(g).tas > 80, "crashed %d, %.0f m/s", g.crashed, oc::localOf(g).tas);
}

// It says how long the tank lasts, and how much the drive has over the weight; and when the tank is dry it lets go, and says so.
void dry() {
    if (!held(400, 2500)) { CHECK(false, "no hold"); return; }
    const double says = hover(OC_HOVER_LASTS);
    double t = 0;
    while (g.hover.on && t < 400 && !g.crashed) { step({}); t += OC_DT; }
    std::printf("  %.0f s in the tank, it said; it let go after %.0f, and says %.0f. Full, the drive has %.0f %% over the weight, dry %.0f\n", says, t, hover(OC_HOVER_WHY), 100 * (oc::T_MAX / (60000 * oc::G0) - 1), 100 * (oc::T_MAX / (30000 * oc::G0) - 1));
    CHECK(std::fabs(t - says) < 0.05 * says + 2 && hover(OC_HOVER_WHY) == OC_HOVER_NO_PROP, "%.0f s against %.0f", t, says);
    if (!held(80, 30000)) { CHECK(false, "no hold"); return; }
    const double g0 = oc::MU / oc::dot(g.r, g.r);
    CHECK(std::fabs(hover(OC_HOVER_SPARE) - (oc::T_MAX / ((oc::M_DRY + g.prop) * g0) - 1)) < 1e-6 && hover(OC_HOVER_SPARE) < 0.25, "it says %.3f", hover(OC_HOVER_SPARE));
}

// Until it is asked for there is nothing of it in a flight; and refused, there is nothing either.
void nothingUntilAsked() {
    unsigned h[2];
    for (int i = 0; i < 2; ++i) {
        put(0, 6000, 900, 180, 0, 12000);
        if (i) { g.prop = 0; oc_hover(1); g.prop = 12000; oc_hover(0); }
        Dice d(4700);
        anyKeys(d, 40, {});
        h[i] = oc_hash();
    }
    CHECK(h[0] == h[1], "%08x and %08x", h[0], h[1]);
}

// Every part of its state is in the hash while it is on, and none while it is off.
void hashCoversTheHover() {
    static_assert(sizeof(oc::HoverState) == 8 * 32, "a field added to HoverState belongs in hoverHash, and in this test");
    if (!held(80, 15000)) { CHECK(false, "no hold"); return; }
    const oc::State was = g;
    const unsigned h = oc_hash();
    int seen = 0, fields = 0;
    const auto tries = [&](const std::function<void(oc::HoverState&)>& change) {
        g = was;
        change(g.hover);
        ++fields;
        seen += oc_hash() != h;
    };
    for (int oc::HoverState::*f : {&oc::HoverState::phase, &oc::HoverState::why, &oc::HoverState::side, &oc::HoverState::kept, &oc::HoverState::keptAlt, &oc::HoverState::leverSeen, &oc::HoverState::slowed, &oc::HoverState::safe})
        tries([&](oc::HoverState& k) { k.*f += 1; });
    for (long long oc::HoverState::*f : {&oc::HoverState::step, &oc::HoverState::since}) tries([&](oc::HoverState& k) { k.*f += 1; });
    for (double oc::HoverState::*f : {&oc::HoverState::alt, &oc::HoverState::heading, &oc::HoverState::turns, &oc::HoverState::pitch, &oc::HoverState::lean, &oc::HoverState::goE, &oc::HoverState::goN, &oc::HoverState::byE,
                                      &oc::HoverState::byN, &oc::HoverState::lateE, &oc::HoverState::lateN, &oc::HoverState::lever, &oc::HoverState::ground, &oc::HoverState::wantE, &oc::HoverState::wantN, &oc::HoverState::wantMost,
                                      &oc::HoverState::wantTurn, &oc::HoverState::wantUp, &oc::HoverState::pushE, &oc::HoverState::pushN, &oc::HoverState::overs, &oc::HoverState::hull})
        tries([&](oc::HoverState& k) { k.*f += 0.5; });
    tries([](oc::HoverState& k) { k.spot.x += 1; });
    tries([](oc::HoverState& k) { k.spot.y += 1; });
    tries([](oc::HoverState& k) { k.spot.z += 1; });
    CHECK(seen == fields, "%d of %d", seen, fields);
    g = was;
    g.hover.on = 0;
    const unsigned off = oc_hash();
    g.hover.alt += 100;
    CHECK(oc_hash() == off, "off, it is in the hash");
    std::printf("  %d of %d fields\n", seen, fields);
}

// The same flight twice is the same flight; and stopped in the middle and gone on with, it is too.
void theSameTwiceAndResumed() {
    unsigned h[3];
    for (int i = 0; i < 3; ++i) {
        put(21143, -14922, 180, 60, 1, 14000);
        oc_wind(5, 2);
        oc_hover(1);
        Dice d(4800);
        for (int k = 0; k < 14; ++k) {
            anyKeys(d, 5, {});
            if (i == 2 && k % 3 == 1) {   // put away, something else flown, and taken out again
                const oc::State kept = g;
                const oc::Controls hands = oc::hands;
                put(0, 5000, 500, 100, 0, 5000);
                oc_hover(1);
                fly(3);
                const oc::Site at = oc::site;
                (void)at;
                g = kept;
                oc::hands = hands;
                oc::writeOut();
            }
        }
        h[i] = oc_hash();
    }
    CHECK(h[0] == h[1] && h[0] == h[2], "%08x, %08x, and stopped and gone on with %08x", h[0], h[1], h[2]);
}

// What it looks ahead costs: steps flown on copies for each step of the flight. In the open next to none; between towers, where every tenth of a second a stop is
// flown first, no more than a frame can bear.
void looksNoMoreThanItMust() {
    if (!held(150, 15000)) { CHECK(false, "no hold"); return; }
    long long from = oc::hoverFlown;
    fly(20, {-1, 0, 0, 0.5});
    const double open = (double)(oc::hoverFlown - from) / (20 * 50);
    double most = 0;
    long long steps = 0, flown = 0;
    for (int i = 0; i < 6; ++i) {
        Dice d(4900 + i);
        { const auto a5 = d(0, 2 * PI); const auto a3 = d(60, 160); const auto a2 = -14922 + d(-300, 300); const auto a1 = 21143 + d(-300, 300); put(a1, a2, a3, 20, a5, 15000); }
        if (offTheTowers() < 25) continue;
        oc_hover(1);
        fly(20);
        from = oc::hoverFlown;
        long long was = from;
        anyKeys(d, 60, [&] { ++steps; most = std::fmax(most, (double)(oc::hoverFlown - was)); was = oc::hoverFlown; });
        flown += was - from;
    }
    std::printf("  steps flown on a copy for each of the flight's: %.1f in the open, %.0f between towers on the mean, %.0f in one step at the most\n", open, (double)flown / steps, most);
    CHECK(open < 0.1, "%.1f in the open", open);
    CHECK((double)flown / steps < 60 && most < 4000, "%.0f on the mean, %.0f at the most", (double)flown / steps, most);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"to_a_stand_from_flight", toAStandFromFlight},
    {"from_any_attitude", fromAnyAttitude},
    {"stays_in_a_gust", staysInAGust},
    {"a_tap_is_a_nudge", aTapIsANudge},
    {"where_it_says_it_will_stand", whereItSaysItWillStand},
    {"the_nose_by_the_pedals", theNoseByThePedals},
    {"the_lever_is_its_height", theLeverIsItsHeight},
    {"set_down_and_off_again", setDownAndOffAgain},
    {"a_deck_that_heaves", aDeckThatHeaves},
    {"beside_a_cliff", besideACliff},
    {"up_a_slope", upASlope},
    {"let_go_low_over_a_slope", letGoLowOverASlope},
    {"any_keys_among_towers", anyKeysAmongTowers},
    {"any_keys_in_the_mountains", anyKeysInTheMountains},
    {"blown_at_a_wall", blownAtAWall},
    {"over_the_sea", overTheSea},
    {"over_the_great_wave", overTheGreatWave},
    {"onto_the_platform", ontoThePlatform},
    {"away_again", awayAgain},
    {"says_why_not", saysWhyNot},
    {"a_crew_called", aCrewCalled},
    {"dry", dry},
    {"nothing_until_asked", nothingUntilAsked},
    {"hash_covers_the_hover", hashCoversTheHover},
    {"the_same_twice_and_resumed", theSameTwiceAndResumed},
    {"looks_no_more_than_it_must", looksNoMoreThanItMust},
};

}   // namespace

int main(int argc, char** argv) {
    int ran = 0;
    for (const Test& t : tests) {
        if (argc > 1 && std::strcmp(argv[1], t.name) != 0) continue;
        const int before = failures;
        std::printf("%s\n", t.name);
        t.fn();
        std::printf("  %s\n", failures == before ? "ok" : "FAILED");
        ++ran;
    }
    if (ran == 0) { std::printf("no test named %s\n", argc > 1 ? argv[1] : "?"); return 2; }
    return failures ? 1 : 0;
}
