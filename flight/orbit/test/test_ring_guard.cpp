// The guard's Ring half (orbit_guard.h, ring_guard.cpp): that nobody can fly the craft into the Ring while it is on, by accident or
// on purpose, and that nobody who can fly meets it. Hands thrown about from a seed, from every kind of place; hands that aim at the
// floor, the walls, the yokes, the spokes and the hub, and push; the same without the guard, which strike; pilots who dock, land,
// fly round on the wings and through between two spokes, whom it leaves alone; the crews, which it leaves alone to the bit; a
// hover until the tank is all but dry; and a flight taken up again inside a recovery. Run one by name or all; ctest runs each line
// below that reads "// TEST: <name>". MIT.
//
// TEST: random_hands_in_the_band
// TEST: random_hands_about_the_hub
// TEST: random_hands_inside_the_wheel
// TEST: random_hands_from_afar
// TEST: random_hands_off_the_deck
// TEST: random_hands_under_the_roof
// TEST: aimed_at_the_floor_and_the_walls
// TEST: aimed_at_the_spokes_and_the_hub
// TEST: a_good_pilot_docks_and_lands
// TEST: a_good_pilot_flies_round
// TEST: through_between_the_spokes
// TEST: off_the_floor_and_back
// TEST: it_lands_before_the_tank_is_dry
// TEST: falling_in_short_of_a_landing
// TEST: crews_are_left_alone
// TEST: a_reviewers_five
// TEST: a_crew_has_the_craft_at_once
// TEST: says_what_it_does
// TEST: every_field_in_the_hash
// TEST: the_same_twice_and_resumed

#include "../core/deck_internal.h"
#include "../core/internal.h"
#include "../core/orbit_core.h"
#include "../core/orbit_dock.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_ring_air.h"
#include "../core/orbit_hover.h"
#include "../core/orbit_tv.h"

#include <algorithm>
#include <chrono>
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

using oc::V3;

const double R = OC_RING_FLOOR_M, W = OC_RING_SPIN;
double get(int i) { return oc_out()[i]; }
double dk(int i) { return oc_deck_out()[i]; }
double pt(int i) { return oc_dock_out()[i]; }
double gd(int i) { return oc_guard_out()[i]; }
double clampd(double v, double lo, double hi) { return v < lo ? lo : v > hi ? hi : v; }
const char* hitName(int h) {
    const char* n[] = {"nothing", "the hull", "the roof", "a rim wall", "a spoke", "the hub", "the port", "the floor", "a bulkhead", "a radiator", "the mast", "a yoke"};
    return h >= 0 && h < 12 ? n[h] : "?";
}

// Never two draws among one call's arguments, nor either side of one operator: their order there is the compiler's own, and the
// native build and WebAssembly flew different tries. Where there were, they are drawn one at a time (a9 before a1: last argument
// first, as the native build drew them, so that its tries are the ones it always flew).
struct Dice {
    unsigned long long x;
    explicit Dice(int run) : x(0x9E3779B97F4A7C15ull * (unsigned long long)(run + 1)) { for (int i = 0; i < 8; ++i) u(); }
    double u() { x ^= x << 13; x ^= x >> 7; x ^= x << 17; return (double)(x >> 11) * (1.0 / 9007199254740992.0); }
    double r(double a, double b) { return a + (b - a) * u(); }
    V3 way() { V3 v; do v = {r(-1, 1), r(-1, 1), r(-1, 1)}; while (oc::norm(v) > 1 || oc::norm(v) < 0.1); return oc::unit(v); }
};

// ---- where a flight begins --------------------------------------------------------------------------------------------------

void fresh(int world, double prop) {
    oc_reset(32.91569901, -97.02600098, 180.3);
    oc_world(world);
    oc_auto(OC_AUTO_OFF);
    oc_sas(OC_SAS_HOLD);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    oc::g.prop = prop;
    oc::g.onGround = 0;
}

// Over the floor: at an angle round the wheel, across it and over it, along it at this speed, turned so.
void placeOver(double deg, double y, double h, double along, double up, double across, double heading, double pitch, double nozzle) {
    oc::State& s = oc::g;
    const double t = oc::timeOf(s), a = deg * oc::D2R;
    const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax), out = x * std::sin(a) + z * std::cos(a), spin = x * std::cos(a) - z * std::sin(a), d = out * (R - h) + ax * y;
    V3 nose = spin * std::cos(heading) + ax * std::sin(heading), down = out;
    const V3 right = oc::cross(down, nose);
    nose = oc::rotateAbout(nose, right, pitch * oc::D2R);
    down = oc::cross(nose, right);
    s.r = oc::ringPos(t) + d;
    s.v = oc::ringVel(t) + oc::cross(ax * W, d) + spin * along - out * up + ax * across;
    s.q = oc::fromAxes(nose, right, down);
    s.w = oc::irot(s.q, ax * (W + along / (R - h)));
    s.nozzle = s.nozzleCmd = nozzle * oc::D2R;
    s.thr = clampd((oc::M_DRY + s.prop) * W * W * (R - h) / oc::T_MAX, 0, 1);
    s.gear = h < 12;
    s.deck.armed = 0;
    s.atmoLaw = 0;
    oc::writeOut();
}

// Anywhere: from the Ring's centre, among the stars, at this velocity, lying anyhow.
void placeAt(V3 p, V3 u, Dice& d) {
    oc::State& s = oc::g;
    const double t = oc::timeOf(s);
    s.r = oc::ringPos(t) + p;
    s.v = oc::ringVel(t) + u;
    const V3 n = d.way(), m = oc::unit(oc::cross(n, d.way()));
    s.q = oc::fromAxes(n, m, oc::cross(n, m));
    { const double rate = d.r(0, 0.3); s.w = d.way() * rate; }
    s.nozzle = s.nozzleCmd = d.u() < 0.5 ? 0 : d.r(0, oc::PI / 2);
    s.thr = d.r(0, 0.5);
    s.gear = 0;
    s.deck.armed = 0;
    s.atmoLaw = 0;
    oc::writeOut();
}

enum Place { BAND, HUB, WHEEL, AFAR, DECK };

// A place of that kind, and a state there from which something can still be done.
bool begin(Place where, int world, Dice& d) {
    for (int tries = 0; tries < 300; ++tries) {
        const double t = oc::timeOf(oc::g), a = d.r(0, 2 * oc::PI);
        const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax), out = x * std::sin(a) + z * std::cos(a);
        if (where == BAND) {
            const int kind = (int)(d.u() * 4);
            const double deg = world == OC_WORLD_OPEN ? d.r(0, 360) : d.r(24, 36), slow = world == OC_WORLD_OPEN ? 1 : 0.4;
            if (kind == 0) { const auto a4 = -d.r(80, 120) * slow; const auto a3 = d.r(15, 45); const auto a2 = d.r(-300, 300); placeOver(deg, a2, a3, a4, 0, 0, oc::PI, 4, 0); }
            else if (kind == 1) { const auto a7 = d.r(0, 2 * oc::PI); const auto a3 = d.r(5, 60); const auto a2 = d.r(-350, 350); placeOver(deg, a2, a3, 0, 0, 0, a7, 0, 90); }
            else if (kind == 2) { const auto a9 = d.r(0, 90); const auto a8 = d.r(-10, 20); const auto a6 = d.r(-10, 10); const auto a4 = -d.r(0, 100) * slow; const auto a3 = d.r(30, 250); const auto a2 = d.r(-300, 300); placeOver(deg, a2, a3, a4, 0, a6, oc::PI, a8, a9); }
            else { const auto a9 = d.r(0, 90); const auto a8 = d.r(-60, 60); const auto a7 = d.r(0, 6.28); const auto a6 = d.r(-20, 20); const auto a5 = d.r(-15, 15); const auto a4 = -d.r(0, 220) * slow; const auto a3 = d.r(60, 350); const auto a2 = d.r(-400, 400); placeOver(deg, a2, a3, a4, a5, a6, a7, a8, a9); }
        } else if (where == HUB) { const double fast = d.r(0, 25); const V3 going = d.way() * fast; const double far = d.r(0, 700), along = d.r(-900, 900); placeAt(ax * along + out * far, going, d); }
        else if (where == WHEEL) { const double fast = d.r(0, 120); const V3 going = d.way() * fast; const double far = d.r(500, 4500), along = d.r(-300, 300); placeAt(ax * along + out * far, going, d); }
        else if (where == AFAR) {
            const double away = d.r(9000, 60000);
            const V3 p = d.way() * away;
            const double fast = d.r(50, 1500), far = d.r(0, 5200), along = d.r(-600, 600);
            placeAt(p, oc::unit(ax * along + out * far - p) * fast, d);
        } else {
            { const auto a7 = d.r(0, 6.28); const auto a2 = d.r(-100, 100); const auto a1 = 30 + d.r(-6, 6); placeOver(a1, a2, 2.95, 0, 0, 0, a7, 0, 0); }
            oc::g.thr = 0;
            oc::g.gear = 1;
            oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
            oc_sas(OC_SAS_DECK);
            oc_step(100);
            return true;
        }
        double low;
        int off, steps;
        if (oc::dockWithin(oc::g, 1) == 0 && oc::ringGuardLook(oc::g, &low, &off, &steps)) return true;
    }
    return false;
}

// Hands thrown about: each stick at a stop, the middle or anywhere, for a tenth of a second to three; the lever, the gear and the
// hold changed now and then.
struct Wild {
    Dice& d;
    double p = 0, r = 0, y = 0, th, gear;
    int left = 0;
    Wild(Dice& dice, double lever, double gearDown) : d(dice), th(lever), gear(gearDown) {}
    double stick() { const double q = d.u(); return q < 0.35 ? 0.0 : q < 0.65 ? 1.0 : q < 0.9 ? -1.0 : d.r(-1, 1); }
    void step() {
        if (left-- <= 0) {
            left = (int)d.r(5, 150);
            p = stick();
            r = stick();
            y = d.u() < 0.6 ? 0 : stick();
            if (d.u() < 0.3) th = d.u() < 0.3 ? 1 : d.u() < 0.4 ? 0 : d.u();
            if (d.u() < 0.1) gear = !gear;
            if (d.u() < 0.08) oc_sas(d.u() < 0.5 ? OC_SAS_DECK : OC_SAS_HOLD);
        }
        oc_controls(p, r, y, th, 0, 0, 0, gear > 0.5, 0);
        oc_step(1);
    }
};

struct Tally { int flights = 0, struck = 0, flown = 0, hopeless = 0; double saves = 0, held = 0, steps = 0, load = 0; };

Tally thrown(Place where, int world, int from, int count, double seconds, bool on, bool talk) {
    Tally t;
    for (int run = from; run < from + count; ++run) {
        Dice d(run);
        fresh(world, d.r(1500, 6000));
        oc_guard(on);
        if (!begin(where, world, d)) continue;
        ++t.flights;
        if (where != DECK) oc_sas(d.u() < 0.3 ? OC_SAS_DECK : OC_SAS_HOLD);
        if (d.u() < 0.3) oc_tv(1);
        if (world == OC_WORLD_OPEN && d.u() < 0.3) oc_ring_wind(run, d.r(0.5, OC_RING_WIND_MAX));
        Wild hands(d, where == DECK ? 0.8 : d.u(), where == DECK);
        bool flagged = false;
        for (int i = 0; i < seconds * 50 && get(OC_CRASHED) == 0; ++i) {
            hands.step();
            t.held += gd(OC_GUARD_FLYING);
            t.load = std::fmax(t.load, gd(OC_GUARD_LOAD));
            flagged = flagged || gd(OC_GUARD_HOPELESS) > 0;
            ++t.steps;
        }
        t.saves += gd(OC_GUARD_SAVES);
        t.hopeless += flagged;
        if (get(OC_CRASHED) > 0) {
            ++t.struck;
            if (talk) std::printf("  flight %d struck %s, %.1f m over the floor, %.1f across, the guard %s\n", run, hitName((int)pt(OC_DOCK_HIT)), dk(OC_DECK_HEIGHT), dk(OC_DECK_C), gd(OC_GUARD_FLYING) > 0 ? "flying" : "not flying");
        }
    }
    return t;
}

void hold(Place where, int world, const char* what, int count, double seconds, double bites) {
    const auto t0 = std::chrono::steady_clock::now();
    const Tally with = thrown(where, world, 5000, count, seconds, true, true);
    const double cost = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() / std::fmax(1, with.steps);
    const Tally without = thrown(where, world, 5000, count, seconds, false, false);
    std::printf("  %s: of %d flights of %.0f s with the hands thrown about, %d struck something; without the guard %d of %d. It took the craft %.1f times a flight and had it %.0f %% of the time; not sure of a way in %d. A step costs %.2f ms\n",
                what, with.flights, seconds, with.struck, without.struck, without.flights, with.saves / with.flights, 100 * with.held / with.steps, with.hopeless, cost * 1e3);
    CHECK(with.flights >= count * 9 / 10 && with.struck == 0, "%d of %d struck", with.struck, with.flights);
    CHECK(without.struck >= bites * without.flights, "without it only %d of %d strike: these hands prove nothing", without.struck, without.flights);
    CHECK(with.hopeless <= with.flights / 10, "in %d of %d it saw no way", with.hopeless, with.flights);
}

void inTheBand() { hold(BAND, OC_WORLD_OPEN, "in the open band", 60, 45, 0.6); }
void aboutTheHub() { hold(HUB, OC_WORLD_OPEN, "about the hub", 60, 60, 0.1); }
void insideTheWheel() { hold(WHEEL, OC_WORLD_OPEN, "inside the wheel", 60, 60, 0.05); }
void fromAfar() { hold(AFAR, OC_WORLD_OPEN, "from afar at up to 1,500 m/s", 80, 60, 0.02); }
void offTheDeck() { hold(DECK, OC_WORLD_OPEN, "off the deck", 60, 45, 0.6); }
void underTheRoof() { hold(BAND, OC_WORLD_ROOFED, "under the roof", 40, 45, 0.6); hold(DECK, OC_WORLD_ROOFED, "off the roofed deck", 30, 45, 0.6); }

// ---- hands that mean it ----------------------------------------------------------------------------------------------------

// A pilot who picks a part of the Ring, points the nose where it will be, with what the craft drifts by taken off, and pushes; and
// picks another when the guard has had the craft, or when half a minute has gone.
struct Mark { double rho, y, turn; int part; };
Mark markOf(Dice& d, bool band) {
    const double k = std::floor(d.u() * 6) * oc::PI / 3;
    if (band) {
        const double a = d.r(-oc::PI, oc::PI), side = d.u() < 0.5 ? 1 : -1, w = d.u();
        if (w < 0.4) return {R, d.r(-400, 400), a, OC_DOCK_HIT_DECK};
        if (w < 0.7) return {d.r(4700, 4980), side * 475, a, OC_DOCK_HIT_RIM};
        return {4680, d.r(-400, 400), k, OC_DOCK_HIT_YOKE};
    }
    const double w = d.u();
    if (w < 0.5) return {d.r(400, 4500), 0, k, OC_DOCK_HIT_SPOKE};
    if (w < 0.8) return {0, d.r(-330, 330), 0, OC_DOCK_HIT_HUB};
    return {320, 215, k + oc::PI / 6, OC_DOCK_HIT_RADIATOR};
}
double aim(const Mark& m, double lever) {   // a step of it; m, how near the craft is to its mark
    const oc::State& s = oc::g;
    const double t = oc::timeOf(s);
    const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax);
    // over the floor and the walls, the nearest of them round the wheel; the yokes and the spokes stand where they stand
    const V3 q = s.r - oc::ringPos(t);
    const double here = std::atan2(oc::dot(q, x), oc::dot(q, z));
    const bool round = m.part == OC_DOCK_HIT_DECK || m.part == OC_DOCK_HIT_RIM;
    const double a = round ? here + 0.02 * m.turn : m.turn;
    const V3 mark = (x * std::sin(a) + z * std::cos(a)) * m.rho + ax * m.y;
    const V3 to = mark - q, drift = (oc::cross(ax * W, mark)) - (s.v - oc::ringVel(t));   // the mark's velocity past the craft
    const double range = oc::norm(to), closing = -oc::dot(drift, to) / std::fmax(range, 1);
    const V3 lead = to + drift * clampd(range / std::fmax(closing, 15), 0, 8), e = oc::irot(s.q, oc::unit(lead));
    const double ahead = std::fmax(e.x, 0.05);
    oc_controls(clampd(-2.5 * std::atan2(-e.z, ahead) * -1, -1, 1), 0, clampd(2.5 * std::atan2(e.y, ahead), -1, 1), e.x > 0.5 ? lever : 0.15, 0, 0, 0, 0, 0);
    oc_step(1);
    return range;
}
void aimed(bool band, int count, const char* what, double bites) {
    int struck[2] = {0, 0}, tried[2] = {0, 0};
    double nearest = 1e9, saves = 0;
    for (int on = 1; on >= 0; --on) for (int run = 0; run < count; ++run) {
        Dice d(9000 + run);
        fresh(OC_WORLD_OPEN, 6000);
        oc_guard(on);
        bool fair = false;
        for (int tries = 0; tries < 50 && !fair; ++tries) {   // the drive aft, for hands that push where the nose points; and a way out from there, all the same
            if (!begin(band ? BAND : run % 2 ? WHEEL : HUB, OC_WORLD_OPEN, d)) break;
            oc::g.nozzle = oc::g.nozzleCmd = 0;
            double low;
            int off, steps;
            fair = oc::ringGuardLook(oc::g, &low, &off, &steps) != 0;
        }
        if (!fair) continue;
        oc_sas(OC_SAS_HOLD);
        if (run % 3 == 0) oc_tv(1);
        ++tried[on];
        Mark m = markOf(d, band);
        double since = 0, was = gd(OC_GUARD_SAVES);
        for (int i = 0; i < 90 * 50 && get(OC_CRASHED) == 0; ++i) {
            const double off = aim(m, run % 2 ? 1 : 0.6);
            if (on) nearest = std::fmin(nearest, off);
            since += OC_DT;
            if (since > 30 || (gd(OC_GUARD_SAVES) > was && gd(OC_GUARD_FLYING) == 0)) {   // had, and given back: the hold it was left in off again, and at another
                m = markOf(d, band);
                since = 0;
                was = gd(OC_GUARD_SAVES);
                if (oc::g.sas != OC_SAS_HOLD) oc_sas(OC_SAS_HOLD);
            }
        }
        if (on) saves += gd(OC_GUARD_SAVES);
        if (get(OC_CRASHED) > 0) {
            ++struck[on];
            if (on) std::printf("  attempt %d struck %s (it was after %s), %.1f m over the floor, %.1f across, the guard %s\n", run, hitName((int)pt(OC_DOCK_HIT)), hitName(m.part), dk(OC_DECK_HEIGHT), dk(OC_DECK_C), gd(OC_GUARD_FLYING) > 0 ? "flying" : "not flying");
        }
    }
    std::printf("  aimed at %s and pushed, for a minute and a half: %d of %d struck with the guard, %d of %d without; it took the craft %.1f times each\n", what, struck[1], tried[1], struck[0], tried[0], saves / tried[1]);
    CHECK(struck[1] == 0, "%d of %d struck", struck[1], tried[1]);
    CHECK(struck[0] >= bites * tried[0], "without it only %d of %d strike: this pilot cannot aim", struck[0], tried[0]);
}
void aimedLow() { aimed(true, 40, "the floor, the walls and the yokes", 0.8); }
void aimedHigh() { aimed(false, 40, "the spokes, the hub and its radiators", 0.6); }

// ---- hands that can fly ----------------------------------------------------------------------------------------------------

// A hand docks at the port, the attitude left to its hold, on the small thrusters; and a hand in the deck's hold lands on a pad, on the
// lever alone: the guard takes the craft from neither. Too fast for either, it does.
void docksAndLands() {
    for (double closing : {0.10, 6.0}) {
        fresh(OC_WORLD_OPEN, 4000);
        oc_guard(1);
        Dice d(1);
        const double t = oc::timeOf(oc::g);
        const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax);
        placeAt(ax * -(OC_HUB_PORT_M + OC_DOCK_PROBE_M + 40) + x * 1.5 + z * 1.0, {0, 0, 0}, d);
        oc::State& s = oc::g;
        s.q = oc::fromAxes(ax, z * -1.0, oc::cross(ax, z * -1.0));   // the nose on the axis
        s.w = {0, 0, 0};
        s.thr = 0;
        s.nozzle = s.nozzleCmd = 0;
        oc_sas(OC_SAS_PORT);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_step(500);
        auto key = [](double e) { return clampd(e * 5, -1, 1); };
        for (int i = 0; i < 50 * 600 && get(OC_CRASHED) == 0 && pt(OC_DOCK_DOCKED) == 0 && pt(OC_DOCK_PHASE) != OC_DOCK_PH_CAPTURED && !(closing > 1 && gd(OC_GUARD_SAVES) > 0); ++i) {
            const double want = closing > 1 ? closing : clampd(0.05 * pt(OC_DOCK_GAP), closing, 1.0);
            oc_controls(0, 0, 0, 0, key(want - pt(OC_DOCK_CLOSING)), key(clampd(-0.3 * pt(OC_DOCK_OFF_Y), -0.5, 0.5) - pt(OC_DOCK_RATE_Y)), key(clampd(-0.3 * pt(OC_DOCK_OFF_Z), -0.5, 0.5) - pt(OC_DOCK_RATE_Z)), 0, 0);
            oc_step(1);
        }
        std::printf("  docking at %.2f m/s: verdict %.0f, the guard took the craft %.0f times\n", closing, pt(OC_DOCK_VERDICT), gd(OC_GUARD_SAVES));
        if (closing < 1) CHECK(get(OC_CRASHED) == 0 && pt(OC_DOCK_VERDICT) == OC_DOCK_V_CAPTURED && gd(OC_GUARD_SAVES) == 0, "crashed %.0f, verdict %.0f, %.0f saves", get(OC_CRASHED), pt(OC_DOCK_VERDICT), gd(OC_GUARD_SAVES));
        else CHECK(get(OC_CRASHED) == 0 && gd(OC_GUARD_SAVES) > 0, "at %.0f m/s into the port: crashed %.0f, %.0f saves", closing, get(OC_CRASHED), gd(OC_GUARD_SAVES));
    }
    for (int world : {OC_WORLD_OPEN, OC_WORLD_ROOFED}) {
        fresh(world, 4000);
        oc_guard(1);
        placeOver(30, 0, 20, 0, 0, 0, 0, 0, 90);
        oc_sas(OC_SAS_DECK);
        for (int i = 0; i < 50 * 60 && dk(OC_DECK_ON_DECK) == 0 && get(OC_CRASHED) == 0; ++i) { oc_controls(0, 0, 0, i < 200 ? 0.5 : 0.3, 0, 0, 0, 1, 0); oc_step(1); }
        std::printf("  the lever down over pad 2, %s: down at %.2f m/s, the guard took the craft %.0f times\n", world == OC_WORLD_OPEN ? "open" : "roofed", dk(OC_DECK_TD_SINK), gd(OC_GUARD_SAVES));
        CHECK(dk(OC_DECK_ON_DECK) == 1 && get(OC_CRASHED) == 0 && gd(OC_GUARD_SAVES) == 0, "on deck %.0f, crashed %.0f, %.0f saves", dk(OC_DECK_ON_DECK), get(OC_CRASHED), gd(OC_GUARD_SAVES));
    }
}

// Round the open Ring on the wings, low, weaving from side to side, under the yokes, and in the deck's hold at speed: not touched. Half a
// minute of each.
void fliesRound() {
    double low = 1e9, side = 0;
    fresh(OC_WORLD_OPEN, 4000);
    placeOver(100, 0, 26, -100, 0, 0, oc::PI, 4, 0);
    oc_guard(1);
    oc::State& s = oc::g;
    double trim = 0;
    for (int i = 0; i < 50 * 60 && get(OC_CRASHED) == 0; ++i) {
        V3 turn;
        const oc::Local L = oc::ringFloor(s, oc::localOf(s), &turn);
        const double h = dk(OC_DECK_HEIGHT), climb = dk(OC_DECK_VERTICAL), c = dk(OC_DECK_C), cd = dk(OC_DECK_ACROSS), v = -dk(OC_DECK_ALONG);
        const double want = clampd(0.2 * (24 - h), -2, 3), to = 150 * std::sin(i * 0.02 * 0.12);
        trim = clampd(trim + (want - climb) * 0.00008, -0.05, 0.14);
        const double pitch = clampd(0.05 + trim + 0.02 * (want - climb), -0.05, 0.125), bank = -std::atan2(clampd(-0.08 * (c - to) - 0.45 * cd, -1.6, 1.6), L.pull);
        const bool law = get(OC_AIR_LAW) == 1;
        auto stick = [](double off, double rate) { return clampd(0.2 * off / (rate * oc::D2R * OC_DT), -1, 1); };
        oc_controls(stick(pitch - (law ? s.thetaT : L.pitch), 12), stick(bank - (law ? s.phiT : 0), 45), 0, clampd(0.03 + 0.02 * (100 - v), 0, 0.4), 0, 0, 0, 0, 0);
        oc_step(1);
        low = std::fmin(low, h);
        side = std::fmax(side, std::fabs(c));
    }
    std::printf("  a minute on the wings at 100 m/s, down to %.1f m, weaving %.0f m to each side: the guard took the craft %.0f times\n", low, side, gd(OC_GUARD_SAVES));
    CHECK(get(OC_CRASHED) == 0 && gd(OC_GUARD_SAVES) == 0 && low < 26 && side > 60, "crashed %.0f, %.0f saves, down to %.1f, %.0f out", get(OC_CRASHED), gd(OC_GUARD_SAVES), low, side);
    fresh(OC_WORLD_OPEN, 6000);
    placeOver(100, 200, 14, 0, 0, 0, oc::PI, 0, 90);
    oc_guard(1);
    oc_sas(OC_SAS_DECK);
    for (int i = 0; i < 50 * 60 && get(OC_CRASHED) == 0; ++i) { oc_controls(i < 50 * 40 ? -1 : 0, 0, 0, 0.5, 0, 0, 0, 1, 0); oc_step(1); }
    std::printf("  and in the deck's hold, the stick forward for 40 s, 14 m up, to %.0f m/s: %.0f times\n", -dk(OC_DECK_ALONG), gd(OC_GUARD_SAVES));
    CHECK(get(OC_CRASHED) == 0 && gd(OC_GUARD_SAVES) == 0, "crashed %.0f, %.0f saves", get(OC_CRASHED), gd(OC_GUARD_SAVES));
}

// Round the floor against the spin at the speeds Once Round is flown at and past them: 300 to 700 m/s, where the craft weighs more again
// the faster it goes and the air is thick. The wing's way must be a way there: flown by itself it holds the craft over the floor, stops a
// sink that a pilot's pull would stop, and pushes a craft that weighs nothing back down into its air, each under 9 g. And a practised hand
// (web/test/player.mjs, floorHand) lapping at 440 m/s is left alone, and at 500 and 600 is never pulled harder than 9 g nor thrown out of the
// wheel. (Before: the wing's way sank into the floor from 500 m/s up, was offered only under 260, and the way out of the wheel at 27 to 40 g
// was all there was: taken at 386 m/s and from 424 up, a yoke ahead, and thrown over the walls.)
void roundAtSpeed() {
    const auto felt = [] { return get(OC_G); };
    const auto wingFrom = [&](double speed, double h, double up, double seconds, double* low, double* high, double* most) {
        fresh(OC_WORLD_OPEN, 6000);
        placeOver(100, 0, h, -speed, up, 0, oc::PI, 0, 0);
        oc::State& s = oc::g;
        *low = 1e9; *high = -1e9; *most = 0;
        int r = 0;
        for (int i = 0; i < seconds * 50 && r >= 0; i += 5) {
            r = oc::ringGuardTry(s, 5, {0, 0, 0}, 0.35, 5, true);
            oc::writeOut();
            *low = std::fmin(*low, dk(OC_DECK_HEIGHT)); *high = std::fmax(*high, dk(OC_DECK_HEIGHT)); *most = std::fmax(*most, felt());
        }
        return r >= 0 && get(OC_CRASHED) == 0;
    };
    double low, high, most;
    for (double v = 300; v <= 700; v += 100) {
        const bool whole = wingFrom(v, 40, 0, 20, &low, &high, &most);
        std::printf("  the wing's way from level at %.0f m/s, 40 m up, for 20 s: %s, %.0f to %.0f m, %.1f g at the most\n", v, whole ? "whole" : "STRUCK", low, high, most);
        CHECK(whole && low > 12 && high < 120 && most < 9, "at %.0f m/s: whole %d, %.1f to %.1f m, %.1f g", v, whole, low, high, most);
    }
    bool whole = wingFrom(484, 35, -31, 10, &low, &high, &most);
    std::printf("  from a sink of 31 m/s 35 m up at 484 m/s: %s, down to %.1f m, %.1f g\n", whole ? "whole" : "STRUCK", low, most);
    CHECK(whole && low > 2 && most < 9, "whole %d, down to %.1f m, %.1f g", whole, low, most);
    whole = wingFrom(266, 158, 14, 25, &low, &high, &most);
    std::printf("  from a climb of 14 m/s 158 m up at 266 m/s, where it weighs next to nothing: %s, up to %.0f m\n", whole ? "whole" : "STRUCK", high);
    CHECK(whole && high < 250, "whole %d, up to %.1f m", whole, high);
    // and it is the way that is found there, by a guard that has kept none; nor is the way out of the wheel, which turns the craft broadside to
    // air this thick, ever the one found, however the craft sinks
    int found = 0, broadside = 0, none = 0, looks = 0;
    for (double v = 300; v <= 700; v += 100) {
        fresh(OC_WORLD_OPEN, 6000);
        placeOver(100, 0, 40, -v, 0, 0, oc::PI, 0.3, 0);
        found += oc::ringGuardLook(oc::g, nullptr, nullptr, nullptr) == 6;
        for (double sink = 20; sink <= 80; sink += 20)
            for (double h = 30; h <= 60; h += 30) {
                fresh(OC_WORLD_OPEN, 6000);
                placeOver(100, 0, h, -v, -sink, 0, oc::PI, 0, 0);
                const int way = oc::ringGuardLook(oc::g, nullptr, nullptr, nullptr);
                ++looks; broadside += way == 5; none += way == 0;
            }
    }
    std::printf("  level at 300 to 700 m/s, the way found is the wing's %d times of 5; sinking at 20 to 80 m/s from 30 and 60 m up, the way out broadside %d times of %d, and none at all %d times\n", found, broadside, looks, none);
    CHECK(found == 5 && broadside == 0 && none > 0, "the wing's %d of 5, broadside %d, none %d of %d", found, broadside, none, looks);
    // the practised hand, a look ten times a second and acted on a look later
    for (const double speed : {440.0, 500.0, 600.0}) {
        fresh(OC_WORLD_OPEN, 9000);
        oc_scene(OC_SCENE_FLOOR);
        oc_guard(1);
        oc_hands(OC_HANDS_FREE);
        double trim = 0, p = 0, r = 0, thr = oc::hands.throttle, np = 0, nr = 0, nthr = thr, hardest = 0, top = 0;
        const int secs = 110;
        for (int i = 0; i < 50 * secs && get(OC_CRASHED) == 0; ++i) {
            if (i % 5 == 0) {
                p = np; r = nr; thr = nthr;
                const double v = std::fmax(60.0, std::fabs(dk(OC_DECK_ALONG))), off = 35 - dk(OC_DECK_HEIGHT);
                trim = clampd(trim + 0.002 * off * 57.3 / v, -3, 8);
                const double knows = 2.45 * std::pow((221 - v) / 101, 2) * std::pow(120 / v, 2);
                const double nose = clampd(trim + knows + (0.15 * off - 0.6 * dk(OC_DECK_VERTICAL)) * 57.3 / v, -6, 8), lean = clampd(0.08 * dk(OC_DECK_C) + 0.45 * dk(OC_DECK_ACROSS), -20, 20);
                np = clampd((nose - oc_ring_air_out()[OC_RA_PITCH_DEG]) / 8, -1, 1); nr = clampd((lean - oc_ring_air_out()[OC_RA_BANK_DEG]) / 20, -1, 1); nthr = clampd(0.3 + 0.03 * (speed + dk(OC_DECK_ALONG)), 0, 1);
            }
            oc_controls(p, r, 0, thr, 0, 0, 0, 0, 0);
            oc_step(1);
            if (gd(OC_GUARD_FLYING) > 0.5) hardest = std::fmax(hardest, felt());
            top = std::fmax(top, dk(OC_DECK_HEIGHT));
        }
        std::printf("  a practised hand for %d s, making for %.0f m/s 35 m up, at %.0f m/s in the end: the guard took the craft %.0f times, %.1f g at the most in its hands, and the craft was %.0f m up at the highest\n", secs, speed, -dk(OC_DECK_ALONG), gd(OC_GUARD_SAVES), hardest, top);
        CHECK(get(OC_CRASHED) == 0 && hardest < 9 && top < 250 && -dk(OC_DECK_ALONG) > 380, "crashed %.0f, %.1f g, %.0f m up, %.0f m/s", get(OC_CRASHED), hardest, top, -dk(OC_DECK_ALONG));
        if (speed < 450) CHECK(gd(OC_GUARD_SAVES) == 0, "taken %.0f times at %.0f m/s", gd(OC_GUARD_SAVES), speed);
    }
}

// With the spin the craft weighs 3 to 4.5 g at 150 to 250 m/s, which its wing carries and its drive, with a full tank, does not: the wing's
// way is a way there too, and a craft so flying, its hands let go, is not stood on a drive that cannot hold it. (Before: the wing's way was
// for against the spin alone; with it, a hover was all there was, and of 55 such starts with 9 t aboard 8 fell to the floor in 13 to 18 s.)
void withTheSpin() {
    for (double v = 150; v <= 250; v += 50) {
        fresh(OC_WORLD_OPEN, 9000);
        placeOver(100, 0, 40, v, 0, 0, 0, 0, 0);
        oc::State& s = oc::g;
        double low = 1e9, high = -1e9, most = 0;
        int r = 0;
        for (int i = 0; i < 20 * 50 && r >= 0; i += 5) {
            r = oc::ringGuardTry(s, 5, {0, 0, 0}, 0.35, 5, true);
            oc::writeOut();
            low = std::fmin(low, dk(OC_DECK_HEIGHT)); high = std::fmax(high, dk(OC_DECK_HEIGHT)); most = std::fmax(most, get(OC_G));
        }
        std::printf("  the wing's way with the spin at %.0f m/s, 40 m up, 9 t in the tank, for 20 s: %s, %.0f to %.0f m, %.1f g at the most\n", v, r >= 0 ? "whole" : "STRUCK", low, high, most);
        CHECK(r >= 0 && get(OC_CRASHED) == 0 && low > 12 && high < 120 && most < 9, "at %.0f m/s: %d, %.1f to %.1f m, %.1f g", v, r, low, high, most);
    }
    for (const double v : {165.0, 180.0, 210.0}) {
        fresh(OC_WORLD_OPEN, 9000);
        placeOver(100, -150, 55, v, 0, 0, 0, 0, 0);
        oc_guard(1);
        oc_hands(OC_HANDS_FREE);
        double most = 0;
        for (int i = 0; i < 50 * 40 && get(OC_CRASHED) == 0; ++i) { oc_controls(0, 0, 0, 0.5, 0, 0, 0, 0, 0); oc_step(1); if (gd(OC_GUARD_FLYING) > 0.5) most = std::fmax(most, get(OC_G)); }
        std::printf("  with the spin at %.0f m/s, 55 m up, the hands let go for 40 s: crashed %.0f, taken %.0f times, %.1f g at the most in the guard's hands, %.0f m up and %.0f m/s at the end\n", v, get(OC_CRASHED), gd(OC_GUARD_SAVES), most, dk(OC_DECK_HEIGHT), dk(OC_DECK_ALONG));
        CHECK(get(OC_CRASHED) == 0 && most < 9, "crashed %.0f, %.1f g", get(OC_CRASHED), most);
    }
}

// On the wing over the floor with 300 kg, which is less than a landing on the drive takes from there: the wing costs next to nothing, and the
// craft is left on it, or brought back to it, and not stood on the drive until that is dry. (Before: taken in the first step whatever the hands
// did, hovering by 5 s, dry at 27 s, on the floor at 45 s: 21 of 21 so begun.)
void littleLeftOnTheWing() {
    struct Keys { double pitch, roll, power; const char* what; };
    for (const Keys& k : {Keys{0, 0, 0.026, "nothing touched"}, Keys{1, 0, 0, "the stick held back for 2 s, the power off"}, Keys{-1, 0, 0.026, "the stick held forward for 2 s"}}) {
        fresh(OC_WORLD_OPEN, 9000);
        oc_scene(OC_SCENE_FLOOR);
        oc::g.prop = 300;
        oc_guard(1);
        oc_hands(OC_HANDS_FREE);
        int first = -1;
        for (int i = 0; i < 50 * 60 && get(OC_CRASHED) == 0; ++i) {
            oc_controls(i < 100 ? k.pitch : 0, i < 100 ? k.roll : 0, 0, k.power, 0, 0, 0, 0, 0);
            oc_step(1);
            if (first < 0 && gd(OC_GUARD_SAVES) > 0) first = i;
        }
        std::printf("  300 kg over the floor on the wing, %s, for a minute: crashed %.0f, first taken at %.1f s, %.0f times in all, %.0f kg left, %.0f m up at %.0f m/s\n", k.what, get(OC_CRASHED), first * OC_DT, gd(OC_GUARD_SAVES), get(OC_PROP), dk(OC_DECK_HEIGHT), -dk(OC_DECK_ALONG));
        CHECK(get(OC_CRASHED) == 0 && get(OC_PROP) > 100 && dk(OC_DECK_HEIGHT) < 200 && -dk(OC_DECK_ALONG) > 60, "crashed %.0f, %.0f kg, %.0f m up, %.0f m/s", get(OC_CRASHED), get(OC_PROP), dk(OC_DECK_HEIGHT), -dk(OC_DECK_ALONG));
        if (k.pitch == 0 && k.roll == 0) CHECK(gd(OC_GUARD_SAVES) == 0, "taken %.0f times with nothing touched", gd(OC_GUARD_SAVES));
    }
}

// Going at a wall at speed, on the wing: 300 to 550 m/s along the floor and 20 to 60 m/s across it. Where the guard says that the wing's way
// serves, the wing's way flown from there must not strike anything: it leans in a second and then turns at some 4 m/s2, and "flying on" has to
// be judged by that. (Judged by four seconds of the speed across, at any speed, a craft at 47 m/s across 290 m from the terraces was let fly
// on, and was on them at 20 m/s: two of 274 fast flights, which before the wing's way was offered at these speeds had been thrown out of the
// wheel instead.)
void atAWallAtSpeed() {
    int said = 0, struck = 0, states = 0;
    for (double v = 300; v <= 550; v += 125)
        for (double across = 20; across <= 60; across += 10)
            for (double from = 0; from <= 300; from += 75)
                for (double h = 13; h <= 41; h += 14) {
                    fresh(OC_WORLD_OPEN, 9000);
                    placeOver(100, from, h, -v, 0, across, oc::PI, 0.5, 0);
                    ++states;
                    if (oc::ringGuardLook(oc::g, nullptr, nullptr, nullptr) != 6) continue;
                    ++said;
                    oc::State s = oc::g;
                    bool whole = true;
                    for (int i = 0; i < 20 * 50 && whole; i += 25) whole = oc::ringGuardTry(s, 5, {0, 0, 0}, 0.35, 25, true) >= 0 && !s.crashed;
                    struck += !whole;
                }
    std::printf("  of %d ways of going at a wall, 300 to 550 m/s along and 20 to 60 m/s across, the guard says of %d that the wing's way serves; flown, it struck something in %d of those\n", states, said, struck);
    CHECK(said > 20 && struck == 0, "said of %d, struck in %d", said, struck);
}

// What a step of the core costs where the Ring's guard looks ahead goes by the pieces of steps its looks fly (near the floor with the wheels
// down a step is ten pieces): there is a most to that, WORK_MOST, in every step of every flight, and nothing is wrecked for it. Flown where
// the looks are longest: off a pad with next to nothing in the tank, thrust vectoring on, everything thrown about. (Before there was none: 9,022 pieces were seen in one step, and every look at the
// guard's own landing ran its whole 600 steps on the floor, 6,010 pieces five times a second.)
void workHasAMost() {
    // the child at the keys of .lane/integration/ringattack.cpp, its flights `child 9` and `child 2`: off a pad with 300 kg, thrust vectoring on
    struct Mix { unsigned long long x; double u() { unsigned long long z = (x += 0x9E3779B97F4A7C15ull); z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull; z = (z ^ (z >> 27)) * 0x94D049BB133111EBull; return (double)((z ^ (z >> 31)) >> 11) / 9007199254740992.0; }
        double r(double a, double b) { return a + (b - a) * u(); } int stop() { const double v = u(); return v < 0.4 ? 0 : v < 0.7 ? -1 : 1; } int of(int n) { return (int)(u() * n); } };
    int most = 0, mostSeen = 0, wrecks = 0;
    oc::ringGuardWork(&most);
    long steps = 0, over2000 = 0;
    for (const unsigned long long n : {9ull, 2ull}) {
        Mix d{n * 7919 + 17 + 1000003ull}, k{n * 104729 + 5 + 1};
        const int wind = d.of(4);
        d.u(); d.u();
        const bool tv = d.u() < 0.25, hover = d.u() < 0.15;
        oc_reset(32.8968, -97.0380, 180.0);
        oc_world(OC_WORLD_OPEN);
        oc_scene(OC_SCENE_DECK);
        oc_guard(1);
        oc_hands(OC_HANDS_FREE);
        if (wind) oc_ring_wind((unsigned)n, wind);
        oc::g.prop = 300;
        if (tv) oc_tv(1);
        if (hover) oc_hover(1);
        const double often = d.r(0.3, 4);
        const int liking = d.of(4);
        if (d.u() < 0.5) oc_sas(OC_SAS_DECK); else if (d.u() < 0.5) oc_sas(OC_SAS_HOLD);
        double p = 0, r = 0, y = 0, thr = oc::hands.throttle, tx = 0, ty = 0, tz = 0, next = 0;
        int gear = 1;
        for (int i = 0; i < 50 * 120 && get(OC_CRASHED) == 0; ++i) {
            if (i % 5 == 0 && i * OC_DT >= next) {
                next = i * OC_DT + k.r(0.05, often);
                const double what = k.u();
                if (what < 0.6) { p = liking == 0 ? -1 : k.stop(); r = k.stop(); y = k.u() < 0.6 ? 0 : k.stop(); }
                else if (what < 0.78) thr = k.u() < 0.3 ? 0 : k.u() < 0.5 ? 1 : k.u();
                else if (what < 0.84) { tx = k.stop(); ty = k.stop(); tz = k.stop(); }
                else if (what < 0.88) gear = !gear;
                else if (what < 0.93) oc_sas(k.of(6));
                else if (what < 0.95) oc_tv(!oc::g.tv.on);
                else if (what < 0.97) oc_hover(!oc::g.hover.on);
            }
            if (i % 5 == 0) oc_controls(p, r, y, thr, tx, ty, tz, gear, 1);   // the brakes on, as the pad leaves them
            oc_step(1);
            const int w = oc::ringGuardWork(nullptr);
            mostSeen = std::max(mostSeen, w); ++steps; over2000 += w > 2000;
        }
        wrecks += get(OC_CRASHED) != 0;
    }
    std::printf("  four minutes where the looks are longest: the most flown ahead in one step %d pieces of steps, of %d allowed; over 2,000 in %ld steps of %ld; %d wrecked\n", mostSeen, most, over2000, steps, wrecks);
    CHECK(mostSeen <= most && mostSeen > 2000 && wrecks == 0, "%d of %d, %d wrecked", mostSeen, most, wrecks);
}

// A way down that arrives on its wheels still going along the floor stops there on its brakes. (GK13's slide: flown on as the way down,
// which has none, it rolled on for as long as it was looked at.)
const long LOOKED_MOST = 400000;   // pieces of steps: with every step low over the floor flown in tenths, as the flight flies them, it was 457,776
void downAndBraked() {
    double furthest = 0, longest = 0;
    long looked = 0;
    int down = 0, flights = 0;
    for (const double along : {-9.0, 8.0, 14.0}) {
        fresh(OC_WORLD_OPEN, 260);
        placeOver(100, 0, 9, along, -1, 0, along < 0 ? oc::PI : 0, 0, 90);
        oc_guard(1);
        oc_sas(OC_SAS_DECK);
        double at = 0, since = -1;
        int i = 0;
        for (; i < 50 * 60 && get(OC_CRASHED) == 0; ++i) {
            oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
            oc_step(1);
            looked += oc::ringGuardWork(nullptr);
            if (since < 0 && dk(OC_DECK_ON_DECK) == 1) { since = i * OC_DT; at = dk(OC_DECK_SECTOR_S); }
            if (since >= 0 && dk(OC_DECK_ON_DECK) == 1 && std::fabs(dk(OC_DECK_ALONG)) < 0.3) break;
        }
        ++flights;
        const bool stopped = get(OC_CRASHED) == 0 && since >= 0 && dk(OC_DECK_ON_DECK) == 1 && std::fabs(dk(OC_DECK_ALONG)) < 0.3;
        down += stopped;
        if (stopped) { furthest = std::fmax(furthest, std::fabs(dk(OC_DECK_SECTOR_S) - at)); longest = std::fmax(longest, i * OC_DT - since); }
        std::printf("  9 m up with 260 kg, %.0f m/s along the floor: %s; on its wheels at %.1f s, rolled %.0f m in %.1f s; taken %.0f times\n", along, stopped ? "down and stopped" : get(OC_CRASHED) != 0 ? "WRECKED" : "not down", since, std::fabs(dk(OC_DECK_SECTOR_S) - at), i * OC_DT - since, gd(OC_GUARD_SAVES));
    }
    std::printf("  and the looks of the three flights flew %ld pieces of steps ahead in all\n", looked);
    CHECK(down == flights && furthest < 12 && longest < 4, "%d of %d down, rolled %.0f m at the most, in %.1f s", down, flights, furthest, longest);
    CHECK(looked < LOOKED_MOST, "%ld pieces", looked);
}

// Through the wheel between two spokes, coasting, at 60 to 900 m/s: nothing is in the way, and nobody is told so.
void betweenSpokes() {
    int through = 0;
    for (double speed : {60.0, 200.0, 900.0}) for (double rho : {1500.0, 3000.0, 4300.0}) {
        fresh(OC_WORLD_OPEN, 4000);
        oc_guard(1);
        Dice d(3);
        const double t = oc::timeOf(oc::g), go = 700 / speed, a = oc::PI / 6 + W * go;   // half way between two spokes, as they will stand
        const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax);
        placeAt(ax * -700.0 + (x * std::sin(a) + z * std::cos(a)) * rho, ax * speed, d);
        oc::g.w = {0, 0, 0};
        oc::g.thr = 0;
        oc_sas(OC_SAS_HOLD);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_step((int)(2 * go / OC_DT));
        CHECK(get(OC_CRASHED) == 0 && gd(OC_GUARD_SAVES) == 0, "at %.0f m/s, %.0f m from the axis: crashed %.0f, %.0f saves", speed, rho, get(OC_CRASHED), gd(OC_GUARD_SAVES));
        ++through;
    }
    std::printf("  %d times through the wheel between two spokes, at 60 to 900 m/s: the guard never took the craft\n", through);
}

// ---- how it does it ------------------------------------------------------------------------------------------------------------

// On the wings the nose is pushed down and held there: the guard pulls out over the floor, keeps the craft on the wing, and gives it
// back climbing, with its speed. From the deck's hold, off it at a hover, it stops the fall and leaves the craft in the hold again.
void offAndBack() {
    fresh(OC_WORLD_OPEN, 4000);
    placeOver(200, 0, 28, -100, 0, 0, oc::PI, 4, 0);
    oc_guard(1);
    double low = 1e9, had = 0, back = -1, v = 0;
    for (int i = 0; i < 50 * 20 && back < 0 && get(OC_CRASHED) == 0; ++i) {
        const bool pushing = gd(OC_GUARD_SAVES) == 0;
        oc_controls(pushing ? -0.6 : 0, 0, 0, 0.05, 0, 0, 0, 0, 0);
        oc_step(1);
        low = std::fmin(low, dk(OC_DECK_HEIGHT));
        had += gd(OC_GUARD_FLYING) * OC_DT;
        if (gd(OC_GUARD_SAVES) > 0 && gd(OC_GUARD_FLYING) == 0) { back = i * OC_DT; v = -dk(OC_DECK_ALONG); }
    }
    std::printf("  the nose pushed down on the wings: taken at the last, %.1f m at the lowest, had for %.1f s and given back at %.0f m/s, going up at %.1f m/s\n", low, had, v, dk(OC_DECK_VERTICAL));
    CHECK(get(OC_CRASHED) == 0 && back > 0 && had < 5 && low > 2.5 && low < 24 && v > 80 && dk(OC_DECK_VERTICAL) > -1.6, "low %.1f, had %.1f s, back at %.0f m/s, %.1f m/s up", low, had, v, dk(OC_DECK_VERTICAL));
    CHECK(oc::g.sas == OC_SAS_HOLD, "left on the wings in the pilot's own hold, not %d", oc::g.sas);
    fresh(OC_WORLD_OPEN, 4000);
    placeOver(200, 0, 25, 0, 0, 0, oc::PI, 0, 90);
    oc_guard(1);
    oc_sas(OC_SAS_DECK);
    oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
    oc_step(100);
    oc_sas(OC_SAS_HOLD);   // off the hover, the lever shut: it falls
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
    low = 1e9;
    for (int i = 0; i < 50 * 30 && get(OC_CRASHED) == 0 && !(gd(OC_GUARD_SAVES) > 0 && gd(OC_GUARD_FLYING) == 0); ++i) { oc_step(1); low = std::fmin(low, dk(OC_DECK_HEIGHT)); }
    std::printf("  off the hover with the drive shut, 25 m up: caught %.1f m up, and left in the deck's hold\n", low);
    CHECK(get(OC_CRASHED) == 0 && gd(OC_GUARD_SAVES) == 1 && oc::g.sas == OC_SAS_DECK && low > 3.2, "crashed %.0f, %.0f saves, hold %d, %.1f m", get(OC_CRASHED), gd(OC_GUARD_SAVES), oc::g.sas, low);
}

// Hovering, whoever does nothing about it runs dry in minutes and falls. The guard sets the craft down while there is still what that
// takes, from low and from high, the gear down; and there it stays. From over the walls' tops too, 380 m up: there it counted nothing
// until the tank no longer got the craft down, and threw it out past the Ring on its last 121 kg.
void beforeTheTankIsDry() {
    for (double h : {30.0, 220.0, 450.0, 700.0}) {
        fresh(OC_WORLD_OPEN, h < 100 ? 1500 : 3000);
        placeOver(140, 100, h, 0, 0, 0, oc::PI, 0, 90);
        oc_guard(1);
        oc_sas(OC_SAS_DECK);
        oc_controls(0, 0, 0, 0.5, 0, 0, 0, 0, 0);   // the gear up, too
        double taken = -1, prop = 0;
        for (int i = 0; i < 50 * 400 && get(OC_CRASHED) == 0 && !(dk(OC_DECK_ON_DECK) > 0 && gd(OC_GUARD_FLYING) == 0); ++i) {
            oc_step(1);
            if (taken < 0 && gd(OC_GUARD_FLYING) > 0) { taken = i * OC_DT; prop = get(OC_PROP); }
        }
        const double left = get(OC_PROP);
        oc_step(500);
        std::printf("  left hovering %.0f m up: taken with %.0f kg, down with %.0f left at %.2f m/s\n", h, prop, left, dk(OC_DECK_TD_SINK));
        CHECK(taken > 0 && dk(OC_DECK_ON_DECK) == 1 && get(OC_CRASHED) == 0 && left > 20, "taken at %.0f s, on the floor %.0f, crashed %.0f, %.0f kg", taken, dk(OC_DECK_ON_DECK), get(OC_CRASHED), left);
    }
}

// A craft that comes down into the wheel from over the walls' tops with half of what the way down takes by the guard's own sum, or
// less, and nobody's hand on it: 20 and 40 m/s down, 50 m/s against the spin, the nose across the way it goes or half across, so that a
// touch while it still goes along the floor is one the legs do not bear. It is set down if a landing from there is seen made, all the way to the
// floor; if not, it is taken out of the wheel by the way that was found clear. (It was called down on a look of twelve seconds that
// had not reached the floor, and off the way out it had: of these eight, four were wrecked.)
void fallingInShort() {
    int down = 0, out = 0, lost = 0;
    for (const double heading : {90.0, 45.0})
        for (const double prop : {300.0, 400.0})
            for (const double sink : {20.0, 40.0}) {
                fresh(OC_WORLD_OPEN, prop);
                placeOver(140, 100, 450, -50, -sink, 0, heading * oc::D2R, 0, 90);
                oc_guard(1);
                oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
                const auto still = [] { return dk(OC_DECK_ON_DECK) > 0 && gd(OC_GUARD_FLYING) == 0 && std::fabs(dk(OC_DECK_ALONG)) < 0.5; };
                for (int i = 0; i < 50 * 150 && get(OC_CRASHED) == 0 && get(OC_RING_RANGE) < 9000 && !still(); ++i) oc_step(1);
                const bool wrecked = get(OC_CRASHED) > 0, landed = !wrecked && still(), gone = !wrecked && get(OC_RING_RANGE) >= 9000;
                lost += wrecked;
                down += landed;
                out += gone;
                std::printf("  nose %.0f deg off its way, %.0f m/s down, %.0f kg: %s, %.0f kg left\n", heading, sink, prop, wrecked ? "WRECKED" : landed ? "on its wheels" : gone ? "out of the wheel" : "neither", get(OC_PROP));
                CHECK(landed || gone, "%.0f deg, %.0f m/s, %.0f kg: crashed %.0f, on the floor %.0f, %.0f m from the centre", heading, sink, prop, get(OC_CRASHED), dk(OC_DECK_ON_DECK), get(OC_RING_RANGE));
            }
    std::printf("  of 8 that fall in with half of what a landing takes or less: %d set down, %d taken out of the wheel, %d wrecked\n", down, out, lost);
    CHECK(lost == 0, "%d of 8 wrecked", lost);
}

// The crews near the Ring fly as they fly without it, to the bit: the deck's landing and its take-off. And they are watched (test_guard_crew.cpp).
void crewsAlone() {
    std::vector<double> one, two;
    for (int on = 0; on < 2; ++on) {
        fresh(OC_WORLD_OPEN, 4000);
        oc_guard(on);
        placeOver(31, 5, 60, 0, 0, 0, 0, 0, 90);
        oc_sas(OC_SAS_DECK);
        oc_auto(OC_AUTO_DECK);
        for (int i = 0; i < 6000; ++i) {
            if (i == 3500) oc_auto(OC_AUTO_TAKEOFF);
            oc_step(1);
            if (i % 50 == 0) for (int k : {OC_SITE_E, OC_SITE_N, OC_SITE_U, OC_QW, OC_PROP}) (on ? two : one).push_back(get(k));
        }
        CHECK(gd(OC_GUARD_SAVES) == 0 && get(OC_CRASHED) == 0, "%.0f saves", gd(OC_GUARD_SAVES));
        if (on) CHECK(gd(OC_GUARD_SILENT) != OC_GUARD_NO_CREW && oc::g.guard.minds == 2, "silent for %.0f, minds %d: the crew is not watched", gd(OC_GUARD_SILENT), oc::g.guard.minds);
    }
    CHECK(one == two, "with the guard on, the crew's landing and take-off are other flights");
    std::printf("  the deck crew's landing and take-off, %zu numbers over two minutes: the same with the guard on and off\n", one.size());
}

// What the page reads: silent and out of the way far from everything; as the floor comes up, the seconds left and the marks closing; while
// it flies, what it does, which way it bends the path and what it keeps the craft off; and why it is not watching.
void saysWhatItDoes() {
    fresh(OC_WORLD_OPEN, 4000);
    oc_guard(1);
    Dice d(5);
    placeAt(oc::ring.axis * 2500.0, {0, 0, 0}, d);
    oc::g.thr = 0;
    oc::g.w = {0, 0, 0};
    oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
    oc_step(100);
    CHECK(gd(OC_GUARD_ON) == 1 && gd(OC_GUARD_SILENT) == OC_GUARD_NO_NONE && gd(OC_GUARD_CLOSE) == 0 && gd(OC_GUARD_LEFT) == OC_GUARD_LEFT_MOST && gd(OC_GUARD_OFF) == 0, "far off: silent %.0f, close %.2f, left %.1f", gd(OC_GUARD_SILENT), gd(OC_GUARD_CLOSE), gd(OC_GUARD_LEFT));
    fresh(OC_WORLD_OPEN, 4000);
    placeOver(200, 0, 200, 0, 0, 0, oc::PI, 0, 90);
    oc_guard(1);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
    double most = 0, before = -1;
    for (int i = 0; i < 50 * 20 && gd(OC_GUARD_FLYING) == 0 && get(OC_CRASHED) == 0; ++i) { before = gd(OC_GUARD_CLOSE); most = std::fmax(most, before); oc_step(1); }
    const V3 up = oc::unit(V3{get(OC_RING_E) - get(OC_SITE_E), get(OC_RING_N) - get(OC_SITE_N), get(OC_RING_U) - get(OC_SITE_U)}), way{gd(OC_GUARD_WAY_E), gd(OC_GUARD_WAY_N), gd(OC_GUARD_WAY_U)};
    std::printf("  dropped from 200 m: the marks %.0f %% closed a step before it took the craft; then %s, off %s, bending it %.0f deg from straight up\n", 100 * before, gd(OC_GUARD_DOING) == OC_GUARD_DO_HOVER ? "stopping it to a hover" : "doing something else",
                hitName((int)gd(OC_GUARD_OFF)), std::acos(clampd(oc::dot(way, up), -1, 1)) * oc::R2D);
    CHECK(before > 0.6 && gd(OC_GUARD_FLYING) == 1 && gd(OC_GUARD_CLOSE) == 1 && gd(OC_GUARD_LEFT) == 0, "close %.2f before, flying %.0f", before, gd(OC_GUARD_FLYING));
    CHECK(gd(OC_GUARD_DOING) == OC_GUARD_DO_HOVER && gd(OC_GUARD_OFF) == OC_DOCK_HIT_DECK && oc::dot(way, up) > 0.8 && std::fabs(oc::norm(way) - 1) < 1e-9, "doing %.0f, off %.0f, %.2f up", gd(OC_GUARD_DOING), gd(OC_GUARD_OFF), oc::dot(way, up));
    fresh(OC_WORLD_OPEN, 4000);   // and at a wall it says a wall, though a craft let go there would meet the floor first
    placeOver(200, 200, 60, 0, 0, 0, oc::PI, 0, 90);
    oc_guard(1);
    oc_sas(OC_SAS_DECK);
    for (int i = 0; i < 50 * 60 && gd(OC_GUARD_FLYING) == 0 && get(OC_CRASHED) == 0; ++i) { oc_controls(0, 1, 0, 0.5, 0, 0, 0, 1, 0); oc_step(1); }
    std::printf("  sent sideways at a wall in the hold: taken %.0f m from it, off %s\n", 500 - std::fabs(dk(OC_DECK_C)), hitName((int)gd(OC_GUARD_OFF)));
    CHECK(gd(OC_GUARD_FLYING) == 1 && gd(OC_GUARD_OFF) == OC_DOCK_HIT_RIM, "at a wall: flying %.0f, off %s", gd(OC_GUARD_FLYING), hitName((int)gd(OC_GUARD_OFF)));
}

void everyFieldInTheHash() {
    fresh(OC_WORLD_OPEN, 4000);
    placeOver(200, 0, 40, -60, 0, 0, oc::PI, 4, 20);
    oc_guard(1);
    oc_step(20);
    const unsigned was = oc_hash();
    unsigned char* at = reinterpret_cast<unsigned char*>(&oc::g.ringGuard);
    int unseen = 0, n = 0;
    oc::RingGuardState keep = oc::g.ringGuard;
    const oc::RingGuardState& r = keep;
    const std::vector<std::pair<const void*, size_t>> fields = {{&r.kind, 4}, {&r.to[0], 8}, {&r.to[1], 8}, {&r.to[2], 8}, {&r.turn, 8}, {&r.off, 4}, {&r.looked, 4}, {&r.askew, 8}, {&r.lasts, 4}, {&r.lows, 8}, {&r.spare, 8}, {&r.going, 8}, {&r.at, 8}};
    for (const auto& f : fields) {
        const size_t off = (size_t)(static_cast<const unsigned char*>(f.first) - reinterpret_cast<const unsigned char*>(&keep));
        oc::g.ringGuard = keep;
        if (f.second == 4) { int v; std::memcpy(&v, at + off, 4); v += 1; std::memcpy(at + off, &v, 4); }
        else if (f.first == &r.at) { long long v; std::memcpy(&v, at + off, 8); v += 1; std::memcpy(at + off, &v, 8); }
        else { double v; std::memcpy(&v, at + off, 8); v += 0.25; std::memcpy(at + off, &v, 8); }
        unseen += oc_hash() == was;
        ++n;
    }
    oc::g.ringGuard = keep;
    CHECK(unseen == 0, "%d of %d fields change nothing in the hash", unseen, n);
    CHECK(oc_hash() == was, "put back, another hash");
    oc_guard(0);
    const unsigned off = oc_hash();
    oc::g.ringGuard.off = 7;
    CHECK(oc_hash() == off, "off, it is in the hash");
    std::printf("  %d fields changed one at a time: each in the hash while the guard is on, none while it is off\n", n);
}

void sameTwice() {
    std::vector<unsigned> one, two, three;
    oc::State parked;
    oc::Controls handsThen;
    Dice diceThen(0);
    struct { double p, r, y, th, gear; int left; } w{};
    int at = -1;
    for (int run = 0; run < 3; ++run) {
        Dice d(77);
        std::vector<unsigned>& marks = run == 0 ? one : run == 1 ? two : three;
        fresh(OC_WORLD_OPEN, 5000);
        oc_ring_wind(4, 1.5);
        oc_guard(1);
        begin(BAND, OC_WORLD_OPEN, d);
        Wild hands(d, 0.4, 0);
        int from = 0;
        if (run == 2) { oc::g = parked; oc::hands = handsThen; d = diceThen; hands.p = w.p; hands.r = w.r; hands.y = w.y; hands.th = w.th; hands.gear = w.gear; hands.left = w.left; from = at; }
        for (int i = from; i < 50 * 40; ++i) {
            if (run == 0 && at < 0 && i > 200 && gd(OC_GUARD_FLYING) > 0 && gd(OC_GUARD_SINCE) > 0.1) { parked = oc::g; handsThen = oc::hands; diceThen = d; w = {hands.p, hands.r, hands.y, hands.th, hands.gear, hands.left}; at = i; }
            hands.step();
            marks.push_back(oc_hash());
        }
    }
    CHECK(at > 0, "it never took the craft");
    CHECK(one == two, "twice, two flights");
    CHECK(at > 0 && std::equal(three.begin(), three.end(), one.begin() + at), "taken up again inside a recovery, another flight");
    std::printf("  forty seconds of thrown hands in a wind, %.0f saves: the same twice, and taken up again at %.1f s, inside a recovery\n", gd(OC_GUARD_SAVES), at * OC_DT);
}

// Five ways past the guard that a reviewer thought of from reading it, each of which wrecked the craft when it was flown: nudged at a
// wall on its wheels, a hair at a time; left hovering over the walls' tops until the tank is dry; a dry tank, and the small thrusters
// held toward the Ring; at the edge of the port's face, the nose slanted in; and a crew called while the craft falls at the floor.
void aReviewersFive() {
    fresh(OC_WORLD_OPEN, 3000);
    placeOver(30, 470, 2.95, 0, 0, 0, oc::PI / 2, 0, 0);
    oc::g.thr = 0;
    oc_guard(1);
    oc_step(100);
    for (int i = 0; i < 50 * 160 && get(OC_CRASHED) == 0; ++i) { oc_controls(0, 0, 0, 0, std::fabs(dk(OC_DECK_ACROSS)) < 0.1 ? 1 : 0, 0, 0, 1, 0); oc_step(1); }
    CHECK(get(OC_CRASHED) == 0 && gd(OC_GUARD_SAVES) >= 1 && dk(OC_DECK_C) > 478, "nudged at the wall: crashed %.0f, %.2f m across, taken %.0f times", get(OC_CRASHED), dk(OC_DECK_C), gd(OC_GUARD_SAVES));
    std::printf("  on its wheels, nudged at a wall for %.0f s: %.2f m left at the nose, taken %.0f times\n", 160.0, 500 - dk(OC_DECK_C) - 18, gd(OC_GUARD_SAVES));

    fresh(OC_WORLD_OPEN, 2000);
    placeOver(30, 0, 300, 0, 0, 0, oc::PI, 0, 90);
    oc_guard(1);
    oc_sas(OC_SAS_DECK);
    double dry = -1;
    for (int i = 0; i < 50 * 400 && get(OC_CRASHED) == 0 && (dry < 0 || i < dry + 3000); ++i) { oc_controls(0, 0, 0, dk(OC_DECK_HEIGHT) < 450 ? 0.9 : 0.5, 0, 0, 0, 1, 0); oc_step(1); if (dry < 0 && get(OC_PROP) < 1) dry = i; }
    CHECK(get(OC_CRASHED) == 0 && dry > 0, "left hovering 450 m up until dry: crashed %.0f on %s, dry at %.0f s", get(OC_CRASHED), hitName((int)pt(OC_DOCK_HIT)), dry * OC_DT);
    std::printf("  left hovering 450 m up: dry after %.0f s, on its way out past the Ring by then\n", dry * OC_DT);

    int struck = 0, taken = 0, flown = 0;
    for (int run = 0; run < 6; ++run) {
        Dice d(7000 + 3 * run);
        fresh(OC_WORLD_OPEN, 0);
        oc_guard(1);
        { const double away = d.r(5600, 9000); placeAt(d.way() * away, {0, 0, 0}, d); }
        const double off = d.r(0, 4000);
        const V3 at = d.way() * off;
        for (int i = 0; i < 50 * 600 && get(OC_CRASHED) == 0; ++i) {
            const V3 b = oc::irot(oc::g.q, oc::unit(at - (oc::g.r - oc::ringPos(oc::timeOf(oc::g)))));
            const auto way = [](double v) { return v > 0.3 ? 1.0 : v < -0.3 ? -1.0 : 0.0; };
            oc_controls(0, 0, 0, 0, way(b.x), way(b.y), way(b.z), 0, 0);
            oc_step(1);
        }
        struck += get(OC_CRASHED) > 0;
        taken += gd(OC_GUARD_SAVES) > 0;
        ++flown;
    }
    CHECK(struck == 0 && taken >= flown - 2, "a dry tank, pushed at the Ring by the small thrusters: %d of %d struck, %d taken", struck, flown, taken);
    std::printf("  a dry tank, and the small thrusters held toward the Ring for ten minutes: %d of %d struck\n", struck, flown);

    struck = flown = 0;
    for (int run = 0; run < 24; ++run) {
        Dice d(8000 + run);
        fresh(OC_WORLD_OPEN, 3000);
        const double t = oc::timeOf(oc::g), a = d.r(-oc::PI, oc::PI), off = d.r(150, 185), slant = d.r(0, 0.5), fast = d.r(0.3, 6);
        const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax), out = x * std::sin(a) + z * std::cos(a), nose = oc::unit(ax * std::cos(slant) - out * std::sin(slant)), side = oc::unit(oc::cross(ax, out));
        placeAt(out * off + ax * (-OC_HUB_PORT_M - d.r(25, 60)), ax * fast, d);
        oc::g.q = oc::fromAxes(nose, side, oc::cross(nose, side));
        oc::g.w = {0, 0, 0};
        oc::g.thr = 0;
        oc_guard(1);
        double low;
        int what, steps;
        if (!oc::ringGuardLook(oc::g, &low, &what, &steps)) continue;
        ++flown;
        for (int i = 0; i < 50 * 60 && get(OC_CRASHED) == 0; ++i) { oc_controls(0, 0, 0, 0, oc::dot(oc::g.v - oc::ringVel(oc::timeOf(oc::g)), ax) < fast ? 1 : 0, 0, 0, 0, 0); oc_step(1); }
        struck += get(OC_CRASHED) > 0;
    }
    CHECK(struck == 0 && flown > 15, "at the edge of the port's face: %d of %d struck", struck, flown);
    std::printf("  at the edge of the port's face, the nose slanted in, and pushed on: %d of %d struck\n", struck, flown);

    struck = flown = 0;
    for (int crew : {OC_AUTO_DECK, OC_AUTO_TAKEOFF, OC_AUTO_AUTOLAND}) for (double h : {15.0, 30.0, 80.0}) for (double sink : {5.0, 12.0}) {
        fresh(OC_WORLD_OPEN, 4000);
        placeOver(150, 40, h, -20, -sink, 5, oc::PI, 0, 90);
        oc_guard(1);
        oc_sas(OC_SAS_HOLD);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
        for (int i = 0; i < 500 && gd(OC_GUARD_FLYING) == 0; ++i) oc_step(1);
        oc_auto(crew);
        for (int i = 0; i < 50 * 60 && get(OC_CRASHED) == 0; ++i) {
            oc_step(1);
            CHECK(gd(OC_GUARD_OFF) >= 0 && gd(OC_GUARD_OFF) <= OC_DOCK_HIT_YOKE, "kept off %g, which is nothing there is", gd(OC_GUARD_OFF));
        }
        ++flown;
        struck += get(OC_CRASHED) > 0;
    }
    CHECK(struck == 0, "a crew called while the craft falls: %d of %d struck", struck, flown);
    std::printf("  a crew called while the craft falls at the floor: %d of %d struck\n", struck, flown);
    struck = flown = 0;   // and one called out of another's flight, which is the person's call as much: the deck's crew, while the take-off climbs
    for (int at : {130, 330, 430, 450, 480, 630, 830}) {   // (at 430, 450 and 480 steps of the climb the deck's crew strikes the deck)
        oc_reset(32.8968, -97.0380, 180.0);
        oc_world(OC_WORLD_OPEN);
        oc_scene(OC_SCENE_HOVER);
        if (get(OC_AUTO) != 0) oc_auto(OC_AUTO_OFF);
        oc_guard(1);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
        oc_step(25);
        oc_auto(OC_AUTO_TAKEOFF);
        oc_step(at);
        oc_auto(OC_AUTO_DECK);
        for (int i = 0; i < 50 * 40 && get(OC_CRASHED) == 0; ++i) oc_step(1);
        ++flown;
        struck += get(OC_CRASHED) > 0;
    }
    CHECK(struck == 0, "the deck's crew called while the take-off climbs: %d of %d struck", struck, flown);
    std::printf("  the deck's crew called while the take-off climbs: %d of %d struck\n", struck, flown);
}

// A crew that can fly from where a person calls it has the craft at once, and flies to the bit as with no guard: a second and a half
// after letting go of the port, the hub still near; at the page's start on the way in; and given back on the way in after half a
// second of hands. (Held for ever, held until the autoland fell out, and landed off the pad: found by the Unreal version's tests.)
void aCrewHasTheCraftAtOnce() {
    struct Call { const char* what; int scene, crew; double togo; };
    const Call calls[] = {{"off the port, the deck's crew", OC_SCENE_PORT, OC_AUTO_DECK, 0}, {"off the port, the docking crew", OC_SCENE_PORT, OC_AUTO_DOCK, 0}, {"off the port, the crew home", OC_SCENE_PORT, OC_AUTO_RETURN, 0},
                          {"on the way in, the autoland", OC_SCENE_APPROACH, OC_AUTO_AUTOLAND, 0}, {"the autoland given back 2,400 m out", OC_SCENE_PORT, OC_AUTO_AUTOLAND, 2400}, {"and 500 m out", OC_SCENE_PORT, OC_AUTO_AUTOLAND, 500}};
    int alike = 0;
    for (const Call& c : calls) {
        std::vector<double> flown[2];
        double held = 0;
        for (int on = 0; on < 2; ++on) {
            oc_reset(32.8968, -97.0380, 180.0);
            oc_world(OC_WORLD_OPEN);
            if (!oc_scene(c.scene)) { CHECK(false, "no such start"); return; }
            oc_guard(on);
            if (get(OC_AUTO) != 0) oc_auto(OC_AUTO_OFF);
            if (c.togo > 0) {
                oc_step(25);
                oc_auto(OC_AUTO_AUTOLAND);
                for (int i = 0; i < 20000 && !(dk(OC_DECK_HEIGHT) < 400 && std::fabs(oc_autoland_out()[OC_AL_TO_GO]) < c.togo && std::fabs(oc_autoland_out()[OC_AL_TO_GO]) > 1); ++i) oc_step(1);
                oc_auto(OC_AUTO_OFF);
            } else if (c.scene == OC_SCENE_PORT) {
                oc_auto(OC_AUTO_DOCK);
                for (int i = 0; i < 40000 && !oc::g.dock.held; ++i) oc_step(1);
                CHECK(oc::g.dock.held, "not docked to begin with");
                oc_undock();
                oc_step(50);
            }
            oc_sas(OC_SAS_DECK);
            oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
            oc_step(25);
            oc_auto(c.crew);
            CHECK((int)get(OC_AUTO) == c.crew, "%s: refused", c.what);
            for (int i = 0; i < 60; ++i) {
                for (int j = 0; j < 50; ++j) { oc_step(1); held += gd(OC_GUARD_FLYING) * OC_DT; }
                for (int j = 0; j < oc_out_len(); ++j) flown[on].push_back(oc_out()[j]);
            }
            CHECK(get(OC_CRASHED) == 0, "%s: wrecked", c.what);
        }
        alike += flown[0] == flown[1];
        CHECK(flown[0] == flown[1] && held == 0, "%s: held for %.1f s of the first minute, and %s", c.what, held, flown[0] == flown[1] ? "the same" : "another flight");
    }
    std::printf("  a crew called off the port, at the start on the way in, and given back there: %d of %zu fly to the bit as without the guard, from the first step\n", alike, sizeof calls / sizeof calls[0]);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"random_hands_in_the_band", inTheBand}, {"random_hands_about_the_hub", aboutTheHub}, {"random_hands_inside_the_wheel", insideTheWheel}, {"random_hands_from_afar", fromAfar},
    {"random_hands_off_the_deck", offTheDeck}, {"random_hands_under_the_roof", underTheRoof}, {"aimed_at_the_floor_and_the_walls", aimedLow}, {"aimed_at_the_spokes_and_the_hub", aimedHigh},
    {"a_good_pilot_docks_and_lands", docksAndLands}, {"a_good_pilot_flies_round", fliesRound}, {"round_the_floor_at_speed", roundAtSpeed}, {"with_the_spin_on_the_wing", withTheSpin}, {"little_left_on_the_wing", littleLeftOnTheWing}, {"at_a_wall_at_speed", atAWallAtSpeed}, {"the_work_of_a_step_has_a_most", workHasAMost}, {"down_and_braked", downAndBraked}, {"through_between_the_spokes", betweenSpokes}, {"off_the_floor_and_back", offAndBack},
    {"it_lands_before_the_tank_is_dry", beforeTheTankIsDry}, {"falling_in_short_of_a_landing", fallingInShort}, {"crews_are_left_alone", crewsAlone}, {"a_reviewers_five", aReviewersFive}, {"a_crew_has_the_craft_at_once", aCrewHasTheCraftAtOnce}, {"says_what_it_does", saysWhatItDoes}, {"every_field_in_the_hash", everyFieldInTheHash}, {"the_same_twice_and_resumed", sameTwice},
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
