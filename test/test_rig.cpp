// The platform in the Gulf (orbit_rig.h): solid, on legs with air under it, and a landing deck a craft stands on as on the ground; the guard keeps a
// craft off it; and the great wave goes over it. How far the craft is from a box is measured here from the numbers oc_rig_boxes_out gives, by
// nothing of the guard's own. MIT.
//
// TEST: what_it_is_made_of
// TEST: it_is_solid_and_there_is_air_under_it
// TEST: a_craft_stands_on_its_deck
// TEST: down_onto_it_and_off_its_edge
// TEST: not_into_the_platform
// TEST: thrown_about_near_it
// TEST: the_wave_takes_it
// TEST: nowhere_else
// TEST: nine_come_aboard
// TEST: nobody_is_left_when_the_wave_comes
// TEST: the_ship_rides_the_sea
// TEST: it_goes_out_to_meet_the_wave
// TEST: nor_into_the_ship

#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_rig.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_sea.h"
#include "../core/orbit_skyline.h"
#include "../core/orbit_tv.h"
#include "../core/internal.h"
#include "../core/sea.h"
#include "../core/skyline.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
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
using oc::State;
using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;

// Never two draws among one call's arguments, nor either side of one operator: their order there is the compiler's own, and the
// native build and WebAssembly flew different tries. Where there were, they are drawn one at a time (a9 before a1: last argument
// first, as the native build drew them, so that its tries are the ones it always flew).
struct Dice {
    unsigned long long a;
    explicit Dice(unsigned long long n) : a(n * 0x9E3779B97F4A7C15ull + 1) {}
    double u() { a ^= a >> 12; a ^= a << 25; a ^= a >> 27; return (double)((a * 0x2545F4914F6CDD1Dull) >> 11) / 9007199254740992.0; }
    double operator()(double p, double q) { return p + (q - p) * u(); }
    double stop() { const double x = u(); return x < 0.33 ? -1 : x < 0.66 ? 0 : 1; }
};

// The Gulf's level, worked out here again from where the header says it is.
struct Level { V3 e, n, u; };
Level gulf() {
    const double la = OC_GULF_LAT * D2R, lo = OC_GULF_LON * D2R;
    const V3 u{std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)}, e{-std::sin(lo), std::cos(lo), 0};
    return {e, oc::cross(u, e), u};
}
V3 fixed(V3 x, double t) {   // Earth-fixed
    const double th = oc::WE * t, c = std::cos(th), n = std::sin(th);
    return {c * x.x + n * x.y, -n * x.x + c * x.y, x.z};
}
V3 stars(V3 x, double t) { return fixed(x, -t); }
void latLon(V3 p, double* lat, double* lon) { *lat = std::asin(p.z / oc::norm(p)) / D2R; *lon = std::atan2(p.y, p.x) / D2R; }

// The outermost points of the craft's drawing, as deck.cpp has them, and its wheels where they are down: m from the lowest of them to the water under it.
const V3 HARD[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05},
                   {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
double dry(const State& s) {
    double least = 1e9;
    const auto look = [&](V3 h) {
        const V3 p = fixed(s.r + oc::rot(s.q, h), oc::timeOf(s));
        double lat, lon;
        latLon(p, &lat, &lon);
        least = std::fmin(least, oc::norm(p) - oc::RE - oc_sea_at(lat, lon));
    };
    for (const V3& h : HARD) look(h);
    if (s.gear) for (const V3& h : oc::GEAR) look(h);
    return least;
}

State fresh() {
    static State s;
    static bool have = false;
    if (!have) {
        oc_reset(LAT, LON, HDG);
        oc_fd(0);
        oc_auto(OC_AUTO_OFF);
        s = oc::g;
        have = true;
    }
    return s;
}

// In the air at x, y on the Gulf's level and h m over the sphere, on a course from its north, at a time of the flight.
void put(double x, double y, double h, double speed, double course, double path, double bank, double prop, double t) {
    oc::g = fresh();
    oc::hands = oc::Controls{};
    State& s = oc::g;
    s.n = std::llround(t / OC_DT);
    t = oc::timeOf(s);
    s.prop = prop;
    s.thr = 0.5;
    s.gear = 0;
    s.onGround = 0;
    const Level g = gulf();
    const V3 at = oc::unit(g.u * std::sqrt(oc::RE * oc::RE - x * x - y * y) + g.e * x + g.n * y);   // straight up off that level
    const V3 e0 = oc::unit(g.e - at * oc::dot(g.e, at)), up = stars(at, t), e = stars(e0, t), n = oc::cross(up, e);
    const V3 ahead = e * std::sin(course) + n * std::cos(course), way = ahead * std::cos(path) + up * std::sin(path);
    const V3 lift = oc::rotateAbout(up * std::cos(path) - ahead * std::sin(path), way, bank), right = oc::cross(way, lift);
    const double attack = std::fmin(0.2, oc::G0 * (oc::M_DRY + prop) / (0.6 * std::fmax(speed * speed, 1) * oc::S_REF * 2.4)), ca = std::cos(attack), sa = std::sin(attack);
    s.r = up * (oc::RE + h);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed;
    s.q = oc::fromAxes(way * ca + lift * sa, right, way * sa - lift * ca);
    s.w = {0, 0, 0};
}

void level(double h, double speed) {   // a steady hand: level at a height, on a speed, the wings level
    const oc::Local L = oc::localOf(oc::g);
    const double climb = oc::clampd(0.3 * (h - L.alt), -3, 3), qS = L.qbar * oc::S_REF, need = (oc::M_DRY + oc::g.prop) * (oc::G0 + oc::clampd(0.8 * (climb - L.vs), -4, 6));
    double lo = -5 * D2R, hi = 25 * D2R, cl, cd;
    for (int i = 0; i < 25; ++i) {
        const double a = (lo + hi) / 2;
        oc::liftDrag(a, L.mach, &cl, &cd);
        (qS * cl < need ? lo : hi) = a;
    }
    const double want = std::asin(oc::clampd(L.vs / std::fmax(L.tas, 1), -1, 1)) + (lo + hi) / 2;
    oc::hands.pitch = oc::clampd((want - oc::g.thetaT) / (12 * D2R * OC_DT), -1, 1);
    oc::hands.roll = oc::clampd(-L.roll * 3, -1, 1);
    oc::hands.throttle = oc::clampd(0.35 + 0.03 * (speed - L.tas), 0, 1);
}
struct Child {   // at the keys: something else every so often
    double next = 0;
    void plays(Dice& d, double t) {
        if (t < next) return;
        next = t + d(0.1, 2.5);
        oc::Controls& h = oc::hands;
        h.pitch = d.u() < 0.35 ? -1 : d.stop();
        h.roll = d.u() < 0.5 ? 0 : d.stop();
        h.yaw = d.u() < 0.8 ? 0 : d.stop();
        if (d.u() < 0.5) h.throttle = d.u();
        if (d.u() < 0.03) oc_tv(!oc::g.tv.on);
        if (d.u() < 0.04) h.gearDown = !h.gearDown;
    }
};

struct Tally { int flights = 0, crashed = 0, wet = 0, taken = 0; double least = 1e9, minutes = 0, held = 0, longest = 0; };
template <class Hand>
void fly(Tally& f, double secs, Hand hand) {
    State& s = oc::g;
    double least = 1e9, held = 0;
    const int before = s.guard.saves;
    for (int k = 0; k < secs * 50 && !s.crashed; ++k) {
        hand(k * OC_DT);
        oc::stepOnce(s);
        if (oc::norm(s.r) - oc::RE < (s.sea.wave ? 220 : 60)) least = std::fmin(least, dry(s));
        held = s.guard.flying ? held + OC_DT : 0;
        f.longest = std::fmax(f.longest, held);
        f.held += s.guard.flying ? OC_DT / 60 : 0;
        f.minutes += OC_DT / 60;
    }
    ++f.flights;
    f.crashed += s.crashed != 0;
    f.wet += least < 0;
    f.taken += s.guard.saves > before;
    f.least = std::fmin(f.least, least);
}
void say(const char* what, const Tally& f) {
    std::printf("  %s: %d flights, %.0f minutes: %d wrecked, %d wet; %.2f m from the water at the least; taken in %d, held %.0f %% of the time, %.1f s at the longest\n", what, f.flights, f.minutes,
                f.crashed, f.wet, f.least, f.taken, 100 * f.held / f.minutes, f.longest);
}

// ---- the platform ----------------------------------------------------------------------------------------------------

const double SHORE = OC_GULF_SHORE_DEG * D2R;
const double* box(int i) { return oc_rig_boxes_out() + i * OC_BOX_FIELDS; }
int boxes() { return oc_rig_boxes_out_len() / OC_BOX_FIELDS; }
// A place along and aside of the platform, as east and north of it.
void level(double along, double aside, double* x, double* y) { *x = along * std::sin(SHORE) + aside * std::cos(SHORE); *y = along * std::cos(SHORE) - aside * std::sin(SHORE); }
void putBy(double along, double aside, double h, double speed, double course, double prop, double t = 14000) {   // the course from the way to the shore
    double x, y;
    level(along, aside, &x, &y);
    put(x, y, h, speed, SHORE + course, 0, 0, prop, t);
}
// The least way from any point of the craft's outline to a box there is, under nought inside.
double off(const State& s, bool gone = false) {
    const Level g = gulf();
    const V3 along = g.e * std::sin(SHORE) + g.n * std::cos(SHORE), aside = g.e * std::cos(SHORE) - g.n * std::sin(SHORE);
    double best = 1e9;
    for (const V3& h : HARD) {
        const V3 p = fixed(s.r + oc::rot(s.q, h), oc::timeOf(s));
        const double a = oc::dot(p, along), b = oc::dot(p, aside), z = oc::norm(p) - oc::RE;
        for (int i = 0; i < boxes(); ++i) {
            const double* o = box(i);
            if (o[OC_BOX_KIND] != OC_RIG_LEG && (o[OC_BOX_KIND] == OC_RIG_LEFT) != gone) continue;
            const double u = std::fabs(a - o[OC_BOX_ALONG]) - o[OC_BOX_LONG] / 2, v = std::fabs(b - o[OC_BOX_ASIDE]) - o[OC_BOX_WIDE] / 2, w = std::fmax(z - o[OC_BOX_TOP], o[OC_BOX_LOW] - z);
            const double x = std::fmax(u, 0), y = std::fmax(v, 0), q = std::fmax(w, 0);
            best = std::fmin(best, std::sqrt(x * x + y * y + q * q) + std::fmin(0.0, std::fmax(u, std::fmax(v, w))));
        }
    }
    return best;
}

void whatItIsMadeOf() {
    fresh();
    int legs = 0, landing = 0;
    double top = 0, low = 1e9;
    for (int i = 0; i < boxes(); ++i) {
        const double* o = box(i);
        CHECK(o[OC_BOX_LONG] > 0 && o[OC_BOX_WIDE] > 0 && o[OC_BOX_TOP] > o[OC_BOX_LOW], "box %d has no size", i);
        const int kind = (int)o[OC_BOX_KIND];
        legs += kind == OC_RIG_LEG;
        top = std::fmax(top, o[OC_BOX_TOP]);
        if (kind == OC_RIG_LEG) CHECK(o[OC_BOX_LOW] == -OC_GULF_DEPTH_M, "leg %d stands on nothing", i);
        else low = std::fmin(low, o[OC_BOX_LOW]);
        if (kind == OC_RIG_LANDING) {
            ++landing;
            CHECK(o[OC_BOX_TOP] == OC_RIG_DECK_M && o[OC_BOX_LONG] == OC_RIG_DECK_SIDE_M && o[OC_BOX_WIDE] == OC_RIG_DECK_SIDE_M && o[OC_BOX_ALONG] == OC_RIG_DECK_ALONG_M && o[OC_BOX_ASIDE] == 0, "the deck is not where the header has it");
        } else   // nothing stands over the landing deck, nor within a wing's breadth of its seaward side and its sides
            CHECK(!(o[OC_BOX_TOP] > OC_RIG_DECK_M && std::fabs(o[OC_BOX_ALONG] - OC_RIG_DECK_ALONG_M) < (OC_RIG_DECK_SIDE_M + o[OC_BOX_LONG]) / 2 && std::fabs(o[OC_BOX_ASIDE]) < (OC_RIG_DECK_SIDE_M + o[OC_BOX_WIDE]) / 2), "box %d stands on the landing deck", i);
    }
    std::printf("  %d boxes, %d legs, to %.0f m over the sea; %.0f m of air under the lowest of its decks\n", boxes(), legs, top, low);
    CHECK(legs == 6 && landing == 1 && low >= 20 && top > 80, "%d legs, %d landing decks, %.0f m, %.0f m", legs, landing, low, top);
}

void itIsSolidAndThereIsAirUnderIt() {
    int struck = 0, n = 0;
    fresh();
    for (int i = 0; i < boxes(); ++i) {
        const double* o = box(i);
        if ((int)o[OC_BOX_KIND] == OC_RIG_LEFT) continue;
        putBy(o[OC_BOX_ALONG], o[OC_BOX_ASIDE], std::fmax(0.5 * (o[OC_BOX_LOW] + o[OC_BOX_TOP]), 12), 60, 0.3, 9000);
        CHECK(off(oc::g) < 0, "box %d: the craft is not in it", i);
        oc_step(1);
        struck += oc::g.crashed;
        ++n;
    }
    CHECK(struck == n, "%d of %d boxes are solid", struck, n);
    // under the decks from side to side, between the legs, at a hundred metres a second, by a hand that can; and over the landing deck
    int through = 0, m = 0;
    double least = 1e9;
    for (int way = 0; way < 2; ++way) for (int k = 0; k < 6; ++k) {
        const double course = way ? oc::PI : 0, aside = -4 + 1.6 * k;
        putBy(way ? 420 : -480, aside, 9.6, 100, course, 6000, 14000 + 900 * k);
        double near = 1e9;
        for (int i = 0; i < 50 * 9 && !oc::g.crashed; ++i) { ::level(9.6, 100); oc::stepOnce(oc::g); near = std::fmin(near, off(oc::g)); }
        through += !oc::g.crashed;
        least = std::fmin(least, near);
        ++m;
    }
    std::printf("  each of %d boxes a wreck to fly into; under the decks between the legs %d of %d come through, %.1f m from it at the least\n", n, through, m, least);
    CHECK(through == m && least > 1 && least < 6, "%d of %d, %.2f m", through, m, least);
}

// Set on the landing deck on its wheels, as on the ground.
void onTheDeck(double along, double aside, double over, double prop = 9000, bool round = false) {   // its nose to the sea, or, turned round, to the house
    double x, y;
    level(OC_RIG_DECK_ALONG_M + along, aside, &x, &y);
    put(x, y, OC_RIG_DECK_M + 2.9 + over, 0, SHORE, 0, 0, prop, 14000);
    State& s = oc::g;
    const V3 up = oc::unit(s.r);
    const Level g = gulf();
    const V3 way = stars(g.e * std::sin(SHORE) + g.n * std::cos(SHORE), oc::timeOf(s)) * (round ? 1.0 : -1.0), ahead = oc::unit(way - up * oc::dot(way, up)), down = up * -1.0;   // the nose to the sea
    s.q = oc::fromAxes(ahead, oc::cross(down, ahead), down);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r);
    s.thr = 0;
    s.gear = oc::hands.gearDown = 1;
    oc::hands.brake = 1;
    oc::writeOut();
}
double rig(int i) { return oc_rig_out()[i]; }

void aCraftStandsOnItsDeck() {
    for (int guard = 0; guard < 2; ++guard) {
        onTheDeck(5, -8, 0);
        oc_guard(guard);
        oc_step(50 * 30);
        std::printf("  half a minute on it, the guard %s: %.2f m over its top, %.2f m along and %.2f aside of where it was set, crashed %d\n", guard ? "on" : "off", rig(OC_RIG_ABOVE), rig(OC_RIG_ALONG) - 5, rig(OC_RIG_ASIDE) + 8, oc::g.crashed);
        CHECK(!oc::g.crashed && oc::g.onGround && rig(OC_RIG_ON_DECK) == 1 && std::fabs(rig(OC_RIG_ABOVE)) < 0.3, "%.2f m over it, on the ground %d, on the deck %.0f", rig(OC_RIG_ABOVE), oc::g.onGround, rig(OC_RIG_ON_DECK));
        CHECK(std::hypot(rig(OC_RIG_ALONG) - 5, rig(OC_RIG_ASIDE) + 8) < 0.05 && std::fabs(oc_out()[OC_PITCH_DEG]) < 2 && std::fabs(oc_out()[OC_ROLL_DEG]) < 0.5, "it slides, or leans: %.2f, %.2f", oc_out()[OC_PITCH_DEG], oc_out()[OC_ROLL_DEG]);
    }
}

void downOntoItAndOffItsEdge() {
    const double sinks[] = {1, 3, 6, 9.5};   // m/s at the touch: the gear bears up to eight
    for (double sink : sinks) {
        onTheDeck(0, 0, sink * sink / (2 * oc::G0));
        oc_step(50 * 6);
        CHECK((oc::g.crashed != 0) == (sink > 8), "let fall at %.1f m/s: crashed %d", sink, oc::g.crashed);
        if (sink < 8) CHECK(rig(OC_RIG_ON_DECK) == 1, "at %.1f m/s it did not stay on it", sink);
    }
    // rolled off its edge under power it is in the air, and no longer on it
    onTheDeck(0, 0, 0);
    oc::hands.brake = 0;
    oc::hands.throttle = 0.5;
    int left = 0;
    for (int i = 0; i < 50 * 12 && !left; ++i) { oc_step(1); left = !rig(OC_RIG_ON_DECK) && rig(OC_RIG_ALONG) < -OC_RIG_DECK_SIDE_M / 2; }
    CHECK(left && !oc::g.onGround && !oc::g.crashed, "it did not go over the edge");
    // and one under the deck is not on it
    putBy(OC_RIG_DECK_ALONG_M, 0, 12, 60, 0, 9000);
    oc_step(0);
    oc::writeOut();
    CHECK(rig(OC_RIG_ON_DECK) == 0 && rig(OC_RIG_ABOVE) < -20, "%.1f m", rig(OC_RIG_ABOVE));
}

struct Kind { const char* name; double from, to, h0, h1, v0, v1; bool child, tv; };
void flown(const Kind& c, int on, int n, Tally* f, double* near) {
    for (int i = 0; f->flights < n && i < 6 * n; ++i) {
        Dice d(500 + i);
        const double round = d(0, 2 * oc::PI), away = d(c.from, c.to), h = d(c.h0, c.h1), speed = d(c.v0, c.v1);
        { const auto a7 = 14000 + d(0, 30000); const auto a6 = d(3000, 25000); const auto a5 = round + d(-0.12, 0.12) * (c.child ? 6 : 1); putBy(-std::cos(round) * away, -std::sin(round) * away, h, speed, a5, a6, a7); }
        if (c.tv) oc_tv(1);
        State s = oc::g;
        s.guard.on = 1;
        if (off(oc::g) < 12 || dry(oc::g) < 5 || oc::guardLook(s) < 5) continue;   // no way out from where it begins
        oc_guard(on);
        Child child;
        const int was = f->crashed;
        double least = 1e9;
        fly(*f, 25, [&](double at) {
            least = std::fmin(least, off(oc::g));
            if (c.child) child.plays(d, at); else ::level(h, speed);
        });
        *near = std::fmin(*near, least);
        if (on && f->crashed > was) std::printf("  flight %d wrecked at %.1f m from it, hopeless %d\n", i, off(oc::g), oc::g.guard.hopeless);
    }
}
void notIntoThePlatform() {
    const Kind cases[] = {{"flown at it", 1200, 3000, 18, 80, 60, 330, false, false}};
    for (const Kind& c : cases) for (int on = 1; on >= 0; --on) {
        Tally f;
        double near = 1e9;
        flown(c, on, on ? 40 : 20, &f, &near);
        say(on ? "flown at it, with the guard" : "flown at it, without", f);
        std::printf("    %.2f m from a box at the least\n", near);
        if (on) CHECK(f.crashed == 0 && f.wet == 0 && near > 0, "%d wrecked, %d wet", f.crashed, f.wet);
        else CHECK(f.crashed >= 4, "only %d of %d: the test asks nothing", f.crashed, f.flights);
    }
}
void thrownAboutNearIt() {
    const Kind cases[] = {{"a child at the keys near it", 60, 700, 30, 200, 70, 300, true, false}, {"slowly, on the drive", 40, 250, 40, 160, 5, 70, true, true}};
    for (const Kind& c : cases) for (int on = 1; on >= 0; --on) {
        Tally f;
        double near = 1e9;
        flown(c, on, on ? 40 : 16, &f, &near);
        char words[96];
        std::snprintf(words, sizeof words, "%s, %s", c.name, on ? "with the guard" : "without");
        say(words, f);
        std::printf("    %.2f m from a box at the least\n", near);
        if (on) CHECK(f.crashed == 0 && f.wet == 0 && near > 0, "%s: %d wrecked, %d wet", c.name, f.crashed, f.wet);
        else CHECK(f.crashed >= 4, "%s: only %d of %d: the test asks nothing", c.name, f.crashed, f.flights);
    }
}

// The great wave goes over it: whoever stands on the deck then is lost, and after it there is no deck; the legs still stand.
void theWaveTakesIt() {
    onTheDeck(0, 0, 0);
    oc_wave(60);
    double lost = 0, gone = 0;
    for (int i = 0; i < 50 * 90; ++i) {
        oc_step(1);
        if (!lost && oc::g.crashed) lost = oc_sea_out()[OC_SEA_WAVE_ETA];
        if (!gone && rig(OC_RIG_GONE) > 0) gone = oc_sea_out()[OC_SEA_WAVE_ETA];
    }
    std::printf("  left standing on it, the craft is lost %.1f s before the crest is there; the deck is gone %.1f s before\n", lost, gone);
    CHECK(lost > 2 && lost < 8 && gone > 2 && gone < 8 && std::fabs(lost - gone) < 2.5, "%.1f and %.1f s", lost, gone);
    const State after = oc::g;
    const auto at = [&](double along, double aside, double h) {   // whether a craft is a wreck there now
        double x, y;
        level(along, aside, &x, &y);
        put(x, y, h, 60, SHORE, 0, 0, 9000, oc::timeOf(after));
        oc::g.sea = after.sea;
        oc_step(1);
        return oc::g.crashed != 0;
    };
    CHECK(!at(OC_RIG_DECK_ALONG_M, 0, 38), "the landing deck still stands");
    CHECK(!at(13, 0, 70), "the derrick still stands");
    CHECK(at(-66, 20, 22), "a leg does not");
    CHECK(at(9, 0, 23), "nor what is left of its lowest deck");
}

void nowhereElse() {
    // over another start point's country, and on a host's Earth, there is no platform; and a new flight has it whole again
    const auto there = [] { double x, y; level(13, 0, &x, &y); put(x, y, 70, 60, 0, 0, 0, 9000, 14000); oc_step(1); return oc::g.crashed != 0; };
    CHECK(there(), "there is none");
    oc_ground_by([](double, double, void*) { return 0.0; }, nullptr, 0);
    oc_reset(LAT, LON, HDG);
    CHECK(!there(), "it stands on a host's ground");
    oc_ground_by(nullptr, nullptr, 0);
    oc_reset(LAT, LON, HDG);
    CHECK(there(), "it is not back");
    oc_begin(28, -80, 0, 500, 200, 9000);
    oc_reset(28.5, -80.6, 90);
    CHECK(there(), "from another start point it is not where it is");
    oc_reset(LAT, LON, HDG);
    CHECK(oc_towers(nullptr, 0) == 136, "%d towers: the platform is counted among the downtowns'", oc_towers(nullptr, 0));
}

// The nine run to a craft that stands there, and up its ladder one by one; one that moves leaves the rest; and set down on firm ground they get out.
void nineComeAboard() {
    const auto count = [](double secs, double* first, double* last) {   // when the first and the last of them are in
        *first = *last = 0;
        int was = (int)rig(OC_RIG_ABOARD);
        for (int i = 1; i <= secs * 50; ++i) {
            oc_step(1);
            const int now = (int)rig(OC_RIG_ABOARD);
            CHECK(now == was || now == was + 1, "%d of them at once", now - was);
            if (now > was && *first == 0) *first = i * OC_DT;
            if (now > was) *last = i * OC_DT;
            was = now;
        }
        return was;
    };
    double first, last, near, far;
    onTheDeck(0, 0, 0);
    const unsigned untouched = oc_hash();
    int in = count(40, &first, &last);
    std::printf("  from the deck's middle: the first is in after %.1f s, the ninth after %.1f\n", first, last);
    CHECK(in == 9 && std::fabs(last - 20) < 1 && first > 4 && first < 11, "%d in, %.1f s, %.1f s", in, first, last);
    CHECK(rig(OC_RIG_COMING) == 0 && !oc::g.crashed, "still running, and all of them in");
    onTheDeck(8, -6, 0);   // no nearer, or its tail is in the house
    count(40, &near, &last);
    onTheDeck(-8, 14, 0);
    in = count(40, &far, &last);
    std::printf("  near the door the first after %.1f s, far from it after %.1f\n", near, far);
    CHECK(in == 9 && near < first && far > first, "%.1f, %.1f, %.1f s", near, first, far);
    // with its nose to the house the ladder is on the far side: nearer, and round the nose
    onTheDeck(-4, 0, 0, 9000, true);
    in = count(40, &far, &last);
    const double straight = std::hypot(OC_RIG_DECK_ALONG_M - 4 + OC_RIG_LADDER_AHEAD_M - OC_RIG_DOOR_ALONG_M, -OC_RIG_LADDER_LEFT_M - OC_RIG_DOOR_ASIDE_M) / OC_RIG_RUN_MPS + OC_RIG_CLIMB_S;
    std::printf("  its nose to the house: after %.1f s, where the straight way is %.1f\n", far, straight);
    CHECK(in == 9 && far > straight + 1.5 && far < straight + 4, "%d, %.1f s, the straight way %.1f", in, far, straight);
    // to one that rolls, or whose drive is more than idling though its brakes hold it, nobody comes
    onTheDeck(0, 0, 0);
    oc_step(5);
    oc::hands.brake = 0;
    oc::g.v = oc::g.v + oc::rot(oc::g.q, {1.5, 0, 0});
    count(6, &first, &last);
    CHECK(rig(OC_RIG_ON_DECK) == 1 && rig(OC_RIG_COMING) == 0, "they run after a craft that rolls");
    onTheDeck(0, 0, 0);
    oc_step(50);
    CHECK(rig(OC_RIG_COMING) > 0, "it stands there, and nobody sets out");
    oc::hands.throttle = oc::g.thr = 0.16;
    oc_step(1);
    CHECK(rig(OC_RIG_COMING) == 0 && oc_out()[OC_TAS] < 0.4, "they come to a craft with its drive lit, that stands yet");
    // its drive opened, whoever is not in is left standing; shut again, they set out again, and those who are in stay in
    onTheDeck(0, 0, 0);
    count(13, &first, &last);
    const int some = (int)rig(OC_RIG_ABOARD);
    oc::hands.throttle = 0.2;   // its brakes hold it
    count(10, &first, &last);
    CHECK(some > 0 && some < 9 && rig(OC_RIG_ABOARD) <= some + 1 && rig(OC_RIG_COMING) == 0, "%d in, then %.0f, with the drive lit", some, rig(OC_RIG_ABOARD));
    oc::hands.throttle = 0;
    oc_step(100);
    CHECK(rig(OC_RIG_COMING) > 0, "the drive shut, and nobody sets out");
    CHECK(count(40, &first, &last) == 9, "%.0f in at the end", rig(OC_RIG_ABOARD));
    CHECK(oc_hash() != untouched, "nothing of it is in the hash");
    {
        const unsigned full = oc_hash();
        const int keep = oc::g.rig.aboard;
        oc::g.rig.aboard = 3;
        const unsigned three = oc_hash();
        oc::g.rig.aboard = keep;
        CHECK(full != three && oc_hash() == full, "three aboard and nine have one hash");
    }
    // away with them: nothing gets out in the air, nor back on the platform; on the runway they do, one by one
    State s = oc::g;
    put(0, 9000, 300, 120, SHORE, 0, 0, 9000, oc::timeOf(s));
    oc::g.rig = s.rig;
    oc_step(100);
    CHECK(rig(OC_RIG_ABOARD) == 9, "%.0f in the air", rig(OC_RIG_ABOARD));
    s = oc::g;
    oc::g = fresh();
    oc::hands = oc::Controls{};
    oc::hands.gearDown = 1;
    oc::hands.brake = 1;
    oc::g.rig = s.rig;
    oc::writeOut();
    int steps = 0;
    while (rig(OC_RIG_HOME) < 9 && steps < 50 * 60) { const double was = rig(OC_RIG_HOME); oc_step(1); ++steps; if (rig(OC_RIG_HOME) + rig(OC_RIG_ABOARD) != 9 || rig(OC_RIG_HOME) - was > 1) { CHECK(false, "%.0f out and %.0f in", rig(OC_RIG_HOME), rig(OC_RIG_ABOARD)); break; } }
    std::printf("  on the runway all are out after %.1f s\n", steps * OC_DT);
    CHECK(rig(OC_RIG_HOME) == 9 && steps * OC_DT < 20, "%.0f out", rig(OC_RIG_HOME));
    // over the deck, or on it and moving, or in a craft that never came there, nobody runs
    onTheDeck(0, 0, 6);
    oc::g.v = oc::g.v + oc::unit(oc::g.r) * 3.0;
    oc_step(20);
    CHECK(rig(OC_RIG_COMING) == 0, "they run to a craft in the air");
}

// Whoever is not in the craft goes down in the lifeboat, before the wave is there; whatever the craft does, nobody is on the platform when it goes.
void nobodyIsLeft() {
    struct { const char* what; double at, leaves; bool there; } cases[] = {{"no craft there", 0, 0, false}, {"a craft that came late", 24, 9, true}, {"a craft that waits too long", 14, 0, true}, {"a craft in good time", 60, 12, true}, {"a craft that is a wreck by then", 40, -1, false}};
    for (const auto& c : cases) {
        if (c.there) onTheDeck(0, 0, 0);
        else { double x, y; level(OC_RIG_DECK_ALONG_M, 0, &x, &y); put(x, y, 900, 150, SHORE, 0, 0, 9000, 14000); }
        oc::g.sea = {1, oc::timeOf(oc::g) - 600, oc::timeOf(oc::g) + (c.there ? c.at : 40)};
        if (c.leaves < 0) oc::g.crashed = 1;
        oc::writeOut();
        int most = 0;
        double boat = 0, gone = -1;
        for (int i = 0; i < 50 * 70 && gone < 0; ++i) {
            if (c.leaves > 0 && oc_sea_out()[OC_SEA_WAVE_ETA] < c.leaves && !oc::g.crashed) {   // straight up and away, as if it had flown
                const oc::RigState keep = oc::g.rig;
                const oc::SeaState sea = oc::g.sea;
                double x, y;
                level(OC_RIG_DECK_ALONG_M, 0, &x, &y);
                const double t = oc::timeOf(oc::g);
                put(x, y, 900, 150, SHORE, 0, 0, 9000, t);
                oc::g.rig = keep;
                oc::g.sea = sea;
                oc::writeOut();
            }
            const double was = rig(OC_RIG_BOAT);
            oc_step(1);
            most = std::max(most, (int)rig(OC_RIG_ABOARD));
            if (rig(OC_RIG_BOAT) > was) boat = oc_sea_out()[OC_SEA_WAVE_ETA];
            if (rig(OC_RIG_GONE) > 0) gone = oc_sea_out()[OC_SEA_WAVE_ETA];
        }
        std::printf("  %s: %d in it, %.0f by the boat, %.1f s before the crest; the platform goes %.1f s before\n", c.what, most, rig(OC_RIG_BOAT), boat, gone);
        if (rig(OC_RIG_BOAT) > 0) CHECK(std::fabs(rig(OC_RIG_WENT) - (boat - gone)) < 0.05, "it says it went %.2f s ago, and that was %.2f", rig(OC_RIG_WENT), boat - gone);
        CHECK(gone > 0 && most + (int)rig(OC_RIG_BOAT) == 9 && (rig(OC_RIG_BOAT) == 0 || boat > gone + 2), "%d and %.0f of nine", most, rig(OC_RIG_BOAT));
    }
}

// ---- the ship ------------------------------------------------------------------------------------------------------

double ship(int i) { return oc_ship_out()[i]; }
// The readouts at a time, the craft high over the platform and far from everything.
void look(double t, oc::SeaState sea = {}) {
    double x, y;
    level(0, 0, &x, &y);
    put(x, y, 5000, 150, SHORE, 0, 0, 9000, t);
    oc::g.sea = sea;
    oc::writeOut();
}
double water(double along, double aside, double t) { double x, y; level(along, aside, &x, &y); return oc_sea_level_at(x, y, t); }

// It heaves, pitches and rolls with the water under it, about where it lies, and is a function of the time and nothing else.
void theShipRidesTheSea() {
    double high = 0, low = 0, rolled = 0, pitched = 0, off = 0, rolls = 0, crossed = 0, last = 0;
    const int n = 6000;
    for (int i = 0; i < n; ++i) {
        const double t = 20000 + 0.5 * i;
        look(t);
        double mean = 0;
        for (int k = -6; k <= 6; ++k) mean += water(ship(OC_SHIP_ALONG) + 5.5 * k, ship(OC_SHIP_ASIDE), oc::timeOf(oc::g)) / 13;
        off = std::fmax(off, std::fabs(ship(OC_SHIP_UP) - mean));
        high = std::fmax(high, ship(OC_SHIP_UP));
        low = std::fmin(low, ship(OC_SHIP_UP));
        pitched = std::fmax(pitched, std::fabs(ship(OC_SHIP_PITCH_DEG)));
        rolled = std::fmax(rolled, std::fabs(ship(OC_SHIP_ROLL_DEG)));
        rolls += ship(OC_SHIP_ROLL_DEG) * ship(OC_SHIP_ROLL_DEG) / n;
        if (i && last * ship(OC_SHIP_ROLL_DEG) < 0) ++crossed;
        last = ship(OC_SHIP_ROLL_DEG);
        CHECK(std::fabs(ship(OC_SHIP_ALONG) - 6) < 1e-9 && ship(OC_SHIP_SPEED) == 0, "it is at %.1f", ship(OC_SHIP_ALONG));
    }
    std::printf("  fifty minutes beside the platform: it heaves from %.1f to %.1f m, pitches %.1f degrees at the most, rolls %.1f, %.1f on the mean, over and back in %.0f s; %.2f m off the water's mean under it\n", low, high, pitched, rolled, std::sqrt(rolls), n * 0.5 / (crossed / 2), off);
    CHECK(high > 0.8 && high < 3.5 && low < -0.8 && low > -3.5 && off < 0.6, "%.1f to %.1f m, %.2f m off", low, high, off);
    CHECK(rolled > 3 && rolled < 16 && pitched > 1 && pitched < 7, "%.1f and %.1f degrees", rolled, pitched);
    look(20123.5);
    double was[OC_SHIP_COUNT];
    std::memcpy(was, oc_ship_out(), sizeof was);
    look(31000);
    CHECK(std::memcmp(was, oc_ship_out(), sizeof was) != 0, "it lies still");
    look(20123.5);
    CHECK(std::memcmp(was, oc_ship_out(), sizeof was) == 0, "asked again, it lies otherwise");
}

// Let go in time, it is well out when the wave comes, goes up it and over, touches nothing of the platform, and lies behind it on the water.
void itGoesOutToMeetTheWave() {
    const oc::SeaState sea = {1, 20000, 20180};
    double met = 0, where = 0, top = 0, steep = 0, nearest = 1e9, last = 0, fastest = 0, at0 = 0, sailed = 0;
    for (int i = 0; i < 50 * 228; i += 5) {   // until the wave comes to where the floor rises, two and a half kilometres on: what it has carried is reckoned by its height (sea.cpp, greatAt), which grows there
        const double t = 20000 + i * OC_DT;
        look(t, sea);
        const double along = ship(OC_SHIP_ALONG), up = ship(OC_SHIP_UP);
        if (i == 0) at0 = along;
        if (up > top) { top = up; met = 20180 - t; where = along; }
        steep = std::fmax(steep, std::fabs(ship(OC_SHIP_PITCH_DEG)));
        nearest = std::fmin(nearest, std::hypot(std::fmax(0.0, std::fabs(along + 14) - 60 - 37), std::fmax(0.0, std::fabs(ship(OC_SHIP_ASIDE)) - 34 - 8)));
        if (i) fastest = std::fmax(fastest, std::fabs(along - last) / (5 * OC_DT));
        last = along;
        sailed += ship(OC_SHIP_SPEED) * 5 * OC_DT;
        CHECK(std::fabs(up - water(along, ship(OC_SHIP_ASIDE), oc::timeOf(oc::g))) < 6, "%.1f m up on water %.1f m up", up, water(along, ship(OC_SHIP_ASIDE), oc::timeOf(oc::g)));
    }
    std::printf("  let go three minutes before: it is on the crest, %.0f m up, %.0f m to seaward, %.1f s before the platform would be; its bow %.0f degrees up at the most; carried on at up to %.0f m/s; at the end %.0f m from the platform's middle along, and never within %.0f m of it\n", top, -where, met, steep, fastest, last, nearest);
    CHECK(at0 == 6 && top > 100 && where < -500 && met > 5 && steep > 15 && steep < 30, "%.0f m up, %.0f m, %.1f s, %.0f degrees", top, where, met, steep);
    std::printf("  it sailed %.0f m, and the wave has carried it back %.0f\n", sailed, last - at0 + sailed);
    CHECK(std::fabs(last - at0 + sailed - 345) < 12, "carried %.0f m", last - at0 + sailed);   // the wave's volume over the depth, as the rest of the water
    CHECK(nearest > 10 && fastest < 40, "%.0f m from the platform, %.0f m/s", nearest, fastest);
    look(20600, sea);
    CHECK(ship(OC_SHIP_SPEED) < 0.01 && std::fabs(ship(OC_SHIP_UP)) < 4, "it still goes %.2f m/s, %.1f m up", ship(OC_SHIP_SPEED), ship(OC_SHIP_UP));
}

// It is solid where it is at that moment and nowhere else, and the guard keeps a craft off it.
void norIntoTheShip() {
    const int n = oc_ship_boxes_out_len() / OC_BOX_FIELDS;
    int wrecks = 0, free = 0, asked = 0;
    for (int k = 0; k < 40; ++k) for (int i = 0; i < n; ++i) {
        const double* b = oc_ship_boxes_out() + i * OC_BOX_FIELDS;
        const double t = 20000 + 37.3 * k;
        look(t);
        const double p = ship(OC_SHIP_PITCH_DEG) * D2R, r = ship(OC_SHIP_ROLL_DEG) * D2R, along = ship(OC_SHIP_ALONG), aside = ship(OC_SHIP_ASIDE), up = ship(OC_SHIP_UP);
        const auto wreck = [&](double a, double s, double h) {   // a craft set there, by the ship's own ways: ahead, to starboard, up
            const double z = up + h * std::cos(r) - s * std::sin(r) + a * std::sin(p), right = s * std::cos(r) + h * std::sin(r), ahead = a * std::cos(p) - h * std::sin(p);
            double x, y;
            level(along - ahead, aside - right, &x, &y);
            put(x, y, z, 300, SHORE, 0, 0, 9000, t);   // fast, for then it lies level
            return oc::hitsTower(oc::g);
        };
        ++asked;
        const double nose = b[OC_BOX_LONG] < 5 ? 18 : 0;   // the mast is thinner than the craft: its nose is put to that
        wrecks += wreck(b[OC_BOX_ALONG] + nose, b[OC_BOX_ASIDE], (b[OC_BOX_LOW] + b[OC_BOX_TOP]) / 2);
        free += !wreck(-60, 0, 12) && !wreck(0, -32, 12) && !wreck(20, 0, 45);
    }
    CHECK(wrecks == asked && free == asked, "%d of %d boxes, and %d of %d clear of it", wrecks, asked, free, asked);
    for (int on = 1; on >= 0; --on) {
        Tally f;
        for (int i = 0; f.flights < (on ? 40 : 20); ++i) {
            Dice d(31000 + i);
            const double from = d(1200, 3000), way = d(0, 2 * oc::PI), speed = d(60, 320), h = d(9, 24), side = d(-12, 12);   // at it, low, from anywhere, the platform's side too
            { const auto a7 = 20000 + d(0, 9000); const auto a6 = d(3000, 25000); putBy(6 - from * std::cos(way) - side * std::sin(way), -66 - from * std::sin(way) + side * std::cos(way), h, speed, way, a6, a7); }
            State s = oc::g;
            s.guard.on = 1;
            if (dry(oc::g) < 6 || oc::guardLook(s) < 4) continue;
            oc_guard(on);
            fly(f, 40, [&](double) { level(h, speed); });
        }
        say(on ? "flown at it, with the guard" : "flown at it, without", f);
        if (on) CHECK(f.crashed == 0 && f.wet == 0, "%d wrecked, %d wet", f.crashed, f.wet);
        else CHECK(f.crashed >= 6, "only %d of %d: the test asks nothing", f.crashed, f.flights);
    }
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"what_it_is_made_of", whatItIsMadeOf},
    {"it_is_solid_and_there_is_air_under_it", itIsSolidAndThereIsAirUnderIt},
    {"a_craft_stands_on_its_deck", aCraftStandsOnItsDeck},
    {"down_onto_it_and_off_its_edge", downOntoItAndOffItsEdge},
    {"not_into_the_platform", notIntoThePlatform},
    {"thrown_about_near_it", thrownAboutNearIt},
    {"the_wave_takes_it", theWaveTakesIt},
    {"nowhere_else", nowhereElse},
    {"nine_come_aboard", nineComeAboard},
    {"nobody_is_left_when_the_wave_comes", nobodyIsLeft},
    {"the_ship_rides_the_sea", theShipRidesTheSea},
    {"it_goes_out_to_meet_the_wave", itGoesOutToMeetTheWave},
    {"nor_into_the_ship", norIntoTheShip},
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
