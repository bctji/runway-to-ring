// The guard's tests (orbit_guard.h): that nobody can fly the craft into the ground while it is on, and that nobody who can
// fly meets it. The hands are thrown about from a seed; the recovery's fast model is held against the core flying the same
// recovery; and every number the README gives is printed here. Run one by name or all; ctest runs each line below that reads
// "// TEST: <name>". MIT.
//
// TEST: off_changes_nothing
// TEST: the_crew_flies_on
// TEST: the_model_is_the_core
// TEST: on_its_side_the_short_way_round
// TEST: never_more_height_than_that
// TEST: nobody_can_fly_it_into_the_ground
// TEST: low_and_supersonic
// TEST: an_ordinary_landing_is_the_pilots
// TEST: from_the_edge_of_space
// TEST: held_forward_at_mach_five
// TEST: hauled_up_off_the_runway
// TEST: the_stick_held_back_for_good
// TEST: nor_in_thrust_vectoring
// TEST: a_crew_called_in_trouble
// TEST: from_any_upset
// TEST: the_recovery_is_always_there
// TEST: ten_minutes_of_stick_forward
// TEST: until_the_tank_is_dry
// TEST: in_a_wind
// TEST: a_good_pilot_never_meets_it
// TEST: what_the_gear_bears
// TEST: a_landing_made_softer
// TEST: a_dive_on_its_wheels_is_a_dive
// TEST: rolling_out
// TEST: back_without_a_jerk
// TEST: says_what_it_cannot_save
// TEST: looks_no_more_than_it_must
// TEST: hash_covers_the_guard
// TEST: the_same_twice_and_resumed
// TEST: a_long_climb_is_not_doubted_away
// TEST: a_climb_that_falls_off_is_not_doubted_away
// TEST: given_back_it_is_not_taken_with_the_same_step
// TEST: under_the_bridge_with_air_over_the_fins
// TEST: saved_and_let_go_it_flies_on
// TEST: kept_until_a_hand_takes_it_and_then_theirs
// TEST: the_stick_held_back_off_the_runway

#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_range.h"
#include "../core/orbit_scene.h"
#include "../core/range.h"
#include "../core/skyline.h"
#include "../core/orbit_tv.h"
#include "../core/orbit_wind.h"
#include "../core/internal.h"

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
using oc::R2D;
using oc::State;
using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double get(int i) { return oc_out()[i]; }
double guard(int i) { return oc_guard_out()[i]; }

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
    double stop() { const double u = (*this)(0, 1); return u < 0.35 ? 1.0 : u < 0.7 ? -1.0 : 0.0; }   // a key: all the way or not at all
};

// ---- the craft put somewhere ---------------------------------------------------------------------

const State& fresh() {   // a pilot's craft on a new flight, the director off: it only draws
    static State s;
    static bool have = false;
    if (!have) { oc_reset(LAT, LON, HDG); oc_fd(0); oc_auto(OC_AUTO_OFF); s = oc::g; have = true; }
    return s;
}

struct Where { double h, speed, path, bank, attack, slip; V3 w; double prop, thr, course; };   // m, m/s, rad, kg

// h: the centre of mass over the ground; the path over the horizon; the bank of the lift about it, + right.
void put(const Where& a, int gear = 0) {
    oc::g = fresh();
    oc::hands = oc::Controls{};
    State& s = oc::g;
    s.prop = a.prop;
    s.thr = a.thr;
    s.gear = gear;
    s.w = a.w;
    s.onGround = 0;
    const V3 up = oc::site.u, ahead = oc::site.e * std::sin(a.course) + oc::site.n * std::cos(a.course);
    const V3 way = ahead * std::cos(a.path) + up * std::sin(a.path);
    const V3 lift = oc::rotateAbout(up * std::cos(a.path) - ahead * std::sin(a.path), way, a.bank), right = oc::cross(way, lift);
    const double ca = std::cos(a.attack), sa = std::sin(a.attack), cb = std::cos(a.slip), sb = std::sin(a.slip);
    s.r = up * (oc::RE + a.h);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * a.speed;
    s.q = oc::fromAxes(way * (ca * cb) - right * (ca * sb) + lift * sa, way * sb + right * cb, way * (sa * cb) - right * (sa * sb) - lift * ca);
}

// The outermost points of the craft's drawing, as deck.cpp has them, and the height of the lowest over the ground, measured
// on the sphere itself: nothing of the guard's own reckoning in it.
const V3 HARD[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05},
                   {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
double clearance(const State& s) {
    double least = 1e9;
    for (const V3& p : HARD) least = std::fmin(least, oc::norm(s.r + oc::rot(s.q, p)) - oc::RE);
    return least;
}

double sinkOf(const State& s) { return -oc::dot(s.v, oc::unit(s.r)); }

// Any state a craft can be thrown into: fast (0), slow and tumbling (1), or between (2).
Where upset(Dice& d, int kind, double h) {
    const double prop = d(0, 1) < 0.1 ? 1000 : d(1000, 30000), thr = d(0, 1), course = d(-3, 3);
    if (kind == 0) return {h, d(90, 350), d(-90, 5) * D2R, d(-180, 180) * D2R, d(-5, 20) * D2R, d(-5, 5) * D2R, {d(-1, 1), d(-0.3, 0.3), d(-0.2, 0.2)}, prop, thr, course};
    if (kind == 1) return {h, d(5, 90), d(-90, 60) * D2R, d(-180, 180) * D2R, d(-180, 180) * D2R, d(-60, 60) * D2R, {d(-1.5, 1.5), d(-0.8, 0.8), d(-0.6, 0.6)}, prop, thr, course};
    return {h, d(45, 130), d(-80, 5) * D2R, d(-180, 180) * D2R, d(-5, 30) * D2R, d(-10, 10) * D2R, {d(-1, 1), d(-0.4, 0.4), d(-0.3, 0.3)}, prop, thr, course};
}

// ---- hands ---------------------------------------------------------------------------------------

enum { SELDOM, ANYHOW, SHUT, OPEN, FORWARD, KINDS };   // keys held for seconds; a stick anywhere; the throttle cut; wide open; the stick held forward
void throwHands(Dice& d, int kind, bool lever, int k) {
    if (k % 10 != 0 || d(0, 1) > (kind == SELDOM ? 0.02 : 0.2)) return;
    oc::Controls& h = oc::hands;
    const auto key = [&] { return kind == ANYHOW ? d(-1, 1) : d.stop(); };
    h.pitch = kind == FORWARD ? -1 : key();
    h.roll = key();
    h.yaw = key();
    h.throttle = kind == SHUT ? 0 : kind == OPEN ? 1 : d(0, 1);
    if (lever && d(0, 1) < 0.15) h.gearDown = !h.gearDown;
}

// The switch of thrust vectoring among the hands too, if it is to be.
void throwSwitch(Dice& d, bool also, int k) { if (also && k % 10 == 0 && d(0, 1) < 0.03) oc_tv(!oc::g.tv.on); }

struct Flown { double low, load, hardest; int touched, crashed, saves, downs; double flying, minutes; };   // low: m, the least clearance with the wheels up
Flown& operator+=(Flown& a, const Flown& b) {
    a.low = std::fmin(a.low, b.low); a.load = std::fmax(a.load, b.load); a.hardest = std::fmax(a.hardest, b.hardest);
    a.touched += b.touched; a.crashed += b.crashed; a.saves += b.saves; a.downs += b.downs; a.flying += b.flying; a.minutes += b.minutes;
    return a;
}
const Flown NONE{1e9, 0, 0, 0, 0, 0, 0, 0, 0};

// Flown from where it is put, so long, by hands of a kind.
Flown thrown(Dice& d, int kind, bool lever, double secs, bool toggled = false) {
    Flown f = NONE;
    State& s = oc::g;
    double sink = 0;
    const int before = s.guard.saves;
    for (int k = 0; k < (int)(secs * 50) && !s.crashed; ++k) {
        throwHands(d, kind, lever, k);
        throwSwitch(d, toggled, k);
        const int down = s.onGround;
        oc::stepOnce(s);
        if (s.onGround && !down) { ++f.downs; f.hardest = std::fmax(f.hardest, sink); }
        sink = sinkOf(s);
        if (!s.gear && !s.onGround) f.low = std::fmin(f.low, clearance(s));
        if (s.guard.flying) { f.load = std::fmax(f.load, s.guard.load); f.flying += OC_DT / 60; }
        f.minutes += OC_DT / 60;
    }
    f.touched = f.low < 0;
    f.crashed = s.crashed;
    f.saves = s.guard.saves - before;
    return f;
}

void say(const char* what, int flights, const Flown& f) {
    std::printf("  %s: %d flights, %.0f minutes; %d touched the ground and %d crashed; the least clearance %.2f m; taken %.1f times a minute and flown %.0f %% of it, at %.2f g at the most; %d landings, the hardest at %.1f m/s\n", what, flights,
                f.minutes, f.touched, f.crashed, f.low, f.saves / f.minutes, 100 * f.flying / f.minutes, f.load, f.downs, f.hardest);
}

// The recovery itself flown by the core from where the craft is, until it can be given back or is down; clearance's least.
double recover(State s, int* done = nullptr, int without = 0) {   // without: 1 the drive, 2 the swivel
    double low = clearance(s);
    int over = 0;
    s.guard.on = 1;
    oc::guardTake(s, oc::localOf(s));
    for (int k = 0; k < 60 * 50 && !over; ++k) {
        const oc::Local L = oc::localOf(s);
        double throttle = 0;
        s.rcs = {0, 0, 0};
        s.nozzleCmd = 0;
        over = oc::guardFly(s, L, &throttle);
        if (over) break;
        if (without == 1) throttle = 0;
        if (without == 2) s.nozzleCmd = 0;
        oc::driveFollows(s, throttle);
        oc::integrate(s);
        ++s.n;
        low = std::fmin(low, clearance(s));
        if (low < -200) break;
    }
    if (done) *done = over;
    return low;
}

// ---- the tests -----------------------------------------------------------------------------------

// Never touched, or switched on and off again before: one flight, one hash. And off it puts nothing in the hash.
void offChangesNothing() {
    unsigned hash[2];
    double flown[2][OC_COUNT];
    for (int touched = 0; touched < 2; ++touched) {
        oc_reset(LAT, LON, HDG);
        if (touched) { oc_guard(1); CHECK(guard(OC_GUARD_ON) == 1, "not on"); oc_guard(0); }
        oc_auto(OC_AUTO_OFF);
        for (int k = 0; k < 90; ++k) {   // 90 s: the roll, a climbing turn, a dive
            oc_controls(k < 25 ? 0 : k < 70 ? 0.35 : -1, k > 50 ? 0.2 : 0, 0, 1, 0, 0, 0, k < 40, 0);
            oc_step(50);
        }
        hash[touched] = oc_hash();
        std::memcpy(flown[touched], oc_out(), sizeof flown[touched]);
    }
    CHECK(hash[0] == hash[1] && std::memcmp(flown[0], flown[1], sizeof flown[0]) == 0, "%08x against %08x", hash[0], hash[1]);
    unsigned h = 1998;
    oc::guardHash(oc::g, h);
    CHECK(h == 1998, "off, it still puts something in the hash");
    oc_guard(1);
    oc_reset(LAT, LON, HDG);
    CHECK(guard(OC_GUARD_ON) == 0, "a new flight starts with it on");
}

// On, with a crew flying: to orbit, and home again to the runway. The flight is the same, bit for bit, and it says who flies.
void theCrewFliesOn() {
    double r[2][3], v[2][3], out[2][OC_COUNT];
    for (int leg = 0; leg < 2; ++leg) {
        for (int on = 0; on < 2; ++on) {
            oc_reset(LAT, LON, HDG);
            oc_guard(on);
            oc_step(leg == 0 ? 20000 : 41000);
            if (leg == 1) { oc_auto(OC_AUTO_RETURN); oc_step(345000); }
            oc_eci(r[on], v[on]);
            std::memcpy(out[on], oc_out(), sizeof out[on]);
            if (on) CHECK(guard(OC_GUARD_ON) == 1 && guard(OC_GUARD_FLYING) == 0 && guard(OC_GUARD_SILENT) == (leg == 0 ? OC_GUARD_NO_HIGH : OC_GUARD_NO_GROUND) && guard(OC_GUARD_SAVES) == 0, "on %g, flying %g, silent %g", guard(OC_GUARD_ON), guard(OC_GUARD_FLYING), guard(OC_GUARD_SILENT));
        }
        std::printf("  %s: at %.0f s, %.1f m up\n", leg == 0 ? "to orbit" : "and home", out[0][OC_T], out[0][OC_ALT]);
        CHECK(std::memcmp(r[0], r[1], sizeof r[0]) == 0 && std::memcmp(v[0], v[1], sizeof v[0]) == 0 && std::memcmp(out[0], out[1], sizeof out[0]) == 0, "the crew's flight is another with the guard on");
    }
    CHECK(out[1][OC_ON_GROUND] == 1 && out[1][OC_CRASHED] == 0, "the flight home did not get there: the test looked at nothing");
}

// The fast model's promise, the least clearance of the recovery, against the core flying that recovery from the same place.
void theModelIsTheCore() {
    double over = 0, short_ = 0;
    int flown = 0, broken = 0;
    for (int kind = 0; kind < 3; ++kind) {
        Dice d(50 + kind);
        std::vector<double> off, part;
        double lost = 0;
        for (int i = 0; i < 1200; ++i) {
            put(upset(d, kind, 5000));
            const double said = oc::guardLook(oc::g), from = clearance(oc::g), came = recover(oc::g), takes = from - came;
            off.push_back(said - came);
            part.push_back(100 * (said - came) / (20 + takes));
            lost += takes;
            ++flown;
            broken += said - came > 3 + 0.03 * takes;   // more than the clearance it keeps for its own errors
        }
        std::sort(off.begin(), off.end());
        std::sort(part.begin(), part.end());
        const auto at = [](const std::vector<double>& v, double p) { return v[(size_t)(p * (v.size() - 1))]; };
        std::printf("  %s: %.0f m lost on the mean; the model says it stays higher than it does by %.1f m at the 1st, %.1f at the middle, %.1f at the 99th of a hundred, %.1f at the most; of the height lost %.1f to %.1f %%\n",
                    kind == 0 ? "fast" : kind == 1 ? "slow and tumbling" : "between", lost / off.size(), at(off, 0.01), at(off, 0.5), at(off, 0.99), off.back(), at(part, 0.01), at(part, 0.99));
        over = std::fmax(over, at(part, 0.99));
        short_ = std::fmin(short_, at(part, 0.25));   // looked at again as it is flown, a recovery may well end higher than was said: not more than a quarter of them do by much
        CHECK(std::fabs(at(off, 0.5)) < 2, "the middle is %.2f m off", at(off, 0.5));
    }
    std::printf("  %d of %d recoveries came lower than the look said by more than it keeps for that\n", broken, flown);
    CHECK(over < 5 && short_ > -5, "%.1f %% of the height lost at a quarter of them, %.1f at 99 of a hundred", short_, over);
    CHECK(broken * 100 <= flown, "%d of %d", broken, flown);
}

// On its side, a degree or two past the right angle and rolling back, the lift is upright again by a quarter turn; the other way round is three quarters. The look
// tries the other way too, and its long steps, in which the roll the craft has carries it back over the right angle, flew the short way under the long way's name
// and found it a hair better; the core, in its short ones, then flew the long way for good. (An attack's find, 2026-12-25: at 288 m/s and 19 m, promised 3.4 m.)
void onItsSideTheShortWayRound() {
    Dice d(77);
    int flown = 0, struck = 0, broken = 0;
    double worst = 0;
    for (int i = 0; i < 1200; ++i) {
        const double side = i % 2 ? 1 : -1, speed = d(200, 300), path = d(-6, -2) * D2R, bank = side * d(90.05, 90.7) * D2R, turns = -side * d(0.6, 1.6), prop = d(3000, 20000);
        const Where high{5000, speed, path, bank, d(-6, 1) * D2R, -side * d(3, 12) * D2R, {turns, 0, side * d(0, 0.2)}, prop, 0.5, 0};   // the nose under its way, as a stick held forward leaves it
        put(high);
        const double takes = clearance(oc::g) - oc::guardLook(oc::g);
        Where low = high;
        low.h = takes + (5000 - clearance(oc::g)) + d(4, 14);   // so that the look promises some metres over the ground
        put(low);
        const double said = oc::guardLook(oc::g);
        if (said < 3 || said > 30) continue;
        const double came = recover(oc::g);
        ++flown;
        struck += came < 0;
        broken += said - came > 3 + 0.03 * takes;
        worst = std::fmax(worst, said - came);
    }
    std::printf("  %d recoveries from on its side, rolling back: %d met the ground, %d came lower than the look said by more than it keeps; %.1f m at the worst\n", flown, struck, broken, worst);
    CHECK(flown > 600 && struck == 0 && broken == 0, "%d struck, %d broken of %d", struck, broken, flown);
}

// Above the height the guard calls out of reach, no recovery comes down to the ground, whatever the attitude and the speed.
void neverMoreHeightThanThat() {
    Dice d(12);
    double worst = -1e9, most = 0;
    for (int i = 0; i < 40000; ++i) {
        const bool slow = d(0, 1) < 0.5;
        const double speed = slow ? d(1, 120) : d(100, 900), turn = slow ? 180 : 20;
        put({12000, speed, d(-90, 30) * D2R, d(-180, 180) * D2R, d(-turn, turn) * D2R, (slow ? d(-60, 60) : d(-10, 10)) * D2R, {d(-3, 3), d(-1.2, 1.2), d(-0.8, 0.8)}, d(600, 30000), d(0, 1), 0});
        oc::g.r = oc::site.u * (oc::RE + 0.6 * oc::guardReach(oc::g, oc::localOf(oc::g)));   // in the air a recovery that begins there meets
        const oc::Local L = oc::localOf(oc::g);
        const double takes = clearance(oc::g) - oc::guardLook(oc::g), reach = oc::guardReach(oc::g, L);
        if (takes > 90 + 0.6 * reach) continue;   // it ran into the ground: how far under is not reckoned
        worst = std::fmax(worst, takes / reach);
        most = std::fmax(most, takes);
    }
    std::printf("  the most of its reach a recovery took: %.2f (%.0f m the most height)\n", worst, most);
    CHECK(worst < 0.95, "%.3f", worst);
    CHECK(worst > 0.5, "%.3f: the reach is no bound at all", worst);
}

// A person who cannot fly, over Dallas: every kind of hands, the gear lever among them, from 60 m to 1,500.
void nobodyCanFlyItIntoTheGround() {
    Flown all = NONE;
    int flights = 0;
    struct Set { double h; bool lever; int n; double secs; };
    for (const Set& set : {Set{200, false, 400, 60}, Set{60, false, 250, 60}, Set{200, true, 250, 60}, Set{60, true, 250, 60}, Set{1500, false, 120, 90}}) {
        Flown f = NONE;
        Dice d(1000 + (int)set.h + set.lever);
        for (int i = 0; i < set.n; ++i) {
            const double speed = d(70, 300);
            put({set.h * d(0.5, 1.5), speed, 0, 0, 5 * D2R, 0, {0, 0, 0}, d(3000, 30000), 0.5, d(-3, 3)});
            oc_guard(1);
            const Flown one = thrown(d, i % KINDS, set.lever, set.secs);
            if (one.touched || one.crashed) std::printf("  flight %d of %.0f m%s: %.1f m, crashed %d\n", i, set.h, set.lever ? ", the lever thrown" : "", one.low, one.crashed);
            f += one;
        }
        char what[80];
        std::snprintf(what, sizeof what, "from %.0f m%s", set.h, set.lever ? ", the gear lever thrown too" : "");
        say(what, set.n, f);
        all += f;
        flights += set.n;
    }
    say("in all", flights, all);
    CHECK(all.crashed == 0 && all.touched == 0, "%d touched, %d crashed", all.touched, all.crashed);
    CHECK(all.saves > 1000, "it was only needed %d times", all.saves);
    CHECK(all.load < OC_GUARD_LOAD_G + 1 && all.hardest < 8, "%.2f g, %.1f m/s", all.load, all.hardest);
}

// Low and faster than sound, where the stick turns the path thirteen g's worth and the way lost goes as fast: a dive from high up
// comes down to this. Half of them hold the stick forward. (An attack from outside found it, 2026-12-24: the bound on what the
// hands can use up had been measured to 350 m/s, and 13 in 1,992 such flights met the ground.)
void lowAndSupersonic() {
    Flown all = NONE;
    Dice d(2400);
    int flights = 0;
    for (int i = 0; i < 700; ++i) {
        const double h = std::exp(d(std::log(60), std::log(4000)));
        put({h, d(350, 1050), d(-30, 20) * D2R, d(0, 1) < 0.5 ? d(-30, 30) * D2R : d(-180, 180) * D2R, 0, 0, {0, 0, 0}, d(2000, 30000), 1, d(-3, 3)});
        oc_guard(1);
        if (oc::guardLook(oc::g) < 5 + 0.05 * h) continue;     // put where nothing would save it, or hardly
        const Flown one = thrown(d, i % 2 ? FORWARD : OPEN, false, 60);
        if (one.touched || one.crashed) std::printf("  flight %d: %.1f m, crashed %d\n", i, one.low, one.crashed);
        all += one;
        ++flights;
    }
    say("low and supersonic", flights, all);
    CHECK(flights > 400, "%d", flights);
    CHECK(all.crashed == 0 && all.touched == 0, "%d touched, %d crashed", all.touched, all.crashed);
}

// An ordinary pilot: comes down 17C's path at a sink and a speed, flares by the height, and closes the throttle over the runway,
// on a stick that follows the climb rate wanted. `wobble`: how hard the wings are held level; at 0.1 they rock by twelve degrees.
struct Hands { double attack = 5, sum = 0, wobble = 0.03; };
void ordinary(Hands& p, double sink, double speed, double flareAt, double slope, double aim) {
    const auto held = [](double v, double a, double b) { return v < a ? a : v > b ? b : v; };
    const double* o = oc_out();
    const double want = std::fmax(-sink, o[OC_ALT] < flareAt ? -std::fmax(aim, (o[OC_ALT] - 3) * slope) : -sink), off = want - o[OC_VS];
    p.attack += (o[OC_ALPHA_DEG] - p.attack) * 0.02;
    p.sum = held(p.sum + off * 0.005, -6, 6);
    const double nose = std::asin(held((want + 0.6 * off + p.sum) / std::fmax(40.0, o[OC_TAS]), -0.9, 0.9)) / D2R + p.attack;
    const bool down = o[OC_ON_GROUND] > 0.5;
    oc_controls(down ? 0 : held((nose - o[OC_PITCH_DEG]) * 0.5, -1, 1), held(-o[OC_ROLL_DEG] * p.wobble, p.wobble > 0.05 ? -1 : -0.4, p.wobble > 0.05 ? 1 : 0.4), 0,
                down ? 0 : o[OC_ALT] < 8 ? 0.05 : held(0.16 + 0.05 * (speed - o[OC_TAS]), 0, 1), 0, 0, 0, 1, down);
}

// Flown down by hand and flared, the craft lands, and whoever flies it well keeps it. (An audit found one in four flown away with,
// 2026-12-24: taken a metre over the runway at half a metre a second, held level, and climbed with until the tank was dry.)
void anOrdinaryLanding() {
    for (double wobble : {0.03, 0.1}) {
        int landed = 0, taken = 0, flights = 0;
        double longest = 0;
        Dice d(wobble < 0.05 ? 71 : 72);
        for (int i = 0; i < 40; ++i, ++flights) {
            const double sink = d(2.5, 5.5), speed = d(76, 105), flareAt = d(9, 18), slope = d(0.35, 0.6), aim = d(0.5, 1.4), tank = d(1500, 12000);
            oc_reset(32.91569901, -97.02600098, 180.3);
            oc_scene(OC_SCENE_FINAL);
            oc_auto(OC_AUTO_OFF);
            oc::g.prop = tank;
            oc_guard(1);
            Hands hand;
            hand.wobble = wobble;
            double held = 0;
            for (int k = 0; k < 50 * 400 && !oc::g.crashed && !(oc::g.onGround && oc_out()[OC_TAS] < 20); ++k) {
                ordinary(hand, sink, speed, flareAt, slope, aim);
                oc_step(1);
                held = oc::g.guard.flying ? held + OC_DT : 0;
                longest = std::fmax(longest, held);
                if (held > 20) break;
            }
            landed += oc::g.onGround && !oc::g.crashed;
            taken += oc::g.guard.saves > 0;
        }
        std::printf("  %s: %d of %d landed; taken in %d, for %.1f s at the longest\n", wobble < 0.05 ? "a steady hand" : "wings that rock by twelve degrees", landed, flights, taken, longest);
        CHECK(landed == flights, "%d of %d", landed, flights);
        CHECK(longest < 5, "held for %.1f s", longest);
        if (wobble < 0.05) CHECK(taken <= 2, "a steady hand's landing taken %d times in %d", taken, flights);
    }
}

// Up out of the air and straight down again with the drive open: at three to four kilometres a second the last forty-five are gone
// in as many tenths of a minute, and it has to begin above the air. (The same audit: from 195 km up and more, into the ground.)
// From much over two hundred kilometres no pull the wing is asked for stops it in the air there is, and it comes down broadside,
// begun as soon as the guard may look and no later: when that was waited for, it was four hundred g.
void fromTheEdgeOfSpace() {
    for (double top : {172500.0, 217500.0, 240000.0, 262500.0, 300000.0, 340000.0, 400000.0}) {
        oc_reset(32.91569901, -97.02600098, 180.3);
        oc_scene(OC_SCENE_EDGE);
        oc_auto(OC_AUTO_OFF);
        oc_guard(1);
        const double* o = oc_out();
        int part = 0;
        double lowest = 1e9, fastest = 0;
        for (int k = 0; k < 50 * 900 && !oc::g.crashed; ++k) {
            double stick = 0, thr = 0;
            if (part == 0) { thr = o[OC_ALT] < top && o[OC_VS] < 1500; if (o[OC_ALT] > top || (o[OC_VS] < 0 && o[OC_ALT] > 60000)) part = 1; }
            else if (part == 1) { stick = -1; if (o[OC_PITCH_DEG] < -85) part = 2; }
            else { thr = 1; if (o[OC_ALT] < 45000 || o[OC_PITCH_DEG] > -80) stick = -1; }
            oc_controls(stick, 0, 0, thr, 0, 0, 0, 0, 0);
            oc_step(1);
            if (part == 2) { lowest = std::fmin(lowest, o[OC_ALT]); fastest = std::fmax(fastest, -o[OC_VS]); }
            if (oc::g.guard.saves > 0 && o[OC_VS] > 0) break;
        }
        const double load = oc_guard_out()[OC_GUARD_LOAD];
        std::printf("  from %.0f km, straight down under full thrust at up to %.0f m/s: out at %.0f m, %.0f g at the most\n", top / 1000, fastest, lowest, load);
        CHECK(!oc::g.crashed && lowest > 100, "from %.0f km: crashed %d, lowest %.0f m", top / 1000, oc::g.crashed, lowest);
        CHECK(load < 90, "from %.0f km: %.0f g", top / 1000, load);
    }
}

// Dense air met at one to two and a half kilometres a second, coming down from an entry, the stick held somewhere for a second or more at a time and mostly
// forward. What the look thinks the wing pulls there has to be what it pulls: in steps too long for that speed it saw two g too many, and of 766 such
// flights nine struck, taken where it had seen its sixty metres left. Six of those are among these.
void heldForwardAtMachFive() {
    int crashed = 0, flown = 0;
    double least = 1e9;
    for (const int from : {120, 230, 298, 3040, 3125, 3280})
        for (int i = from; i < from + 12; ++i) {
            unsigned h = i * 2654435761u + 17;
            const auto u = [&] { h = h * 1664525u + 1013904223u; return (h >> 8) / 16777216.0; };
            for (int k = 0; k < 4; ++k) u();
            const double speed = 900 + 1700 * u(), path = -(6 + 60 * u()) * D2R, high = -speed * std::sin(path) * (2.2 + 5 * u()) + 300, bank = u() < 0.5 ? 0 : (u() - 0.5) * 6.28, course = 6.28 * u(), attack = (-4 + 6 * u()) * D2R;
            const double prop = 2000 + 20000 * u();
            const int gear = u() < 0.3;
            put({high, speed, path, bank, attack, 0, {0, 0, 0}, prop, 0, course}, gear);
            oc_hands(OC_HANDS_FREE);
            State s = oc::g;
            s.guard.on = 1;
            if (oc::guardLook(s) < 0.05 * high + 20) continue;   // begun too low for any way out
            ++flown;
            oc_guard(1);
            double pitch = -1, roll = 0, thr = 0;
            bool had = false;
            for (int k = 0; k < 50 * 40 && !oc::g.crashed; ++k) {
                if (k % 60 == 0) {
                    pitch = u() < 0.7 ? -1 : 2 * u() - 1;
                    roll = u() < 0.6 ? 0 : 2 * u() - 1;
                    thr = u() < 0.5 ? 0 : 1;
                }
                oc_controls(pitch, roll, 0, thr, 0, 0, 0, gear, 0);
                oc_step(1);
                least = std::fmin(least, oc_out()[OC_ALT]);
                had = had || oc::g.guard.flying;
                if (had && !oc::g.guard.flying) break;
            }
            if (oc::g.crashed) std::printf("  #%d struck: %.0f m/s, %.0f degrees down, from %.0f m\n", i, speed, -path / D2R, high);
            crashed += oc::g.crashed != 0;
        }
    std::printf("  %d dives at 900 to 2,600 m/s: %d struck, %.0f m the least\n", flown, crashed, least);
    CHECK(flown > 40 && crashed == 0, "%d of %d struck", crashed, flown);
}

// Off 17C by somebody who has never done it: hauled up at some speed, let go, pushed, hauled up again, thrust vectoring switched on and
// off in it. A hard pull just off the ground swings the bells down at ten metres a second, faster than a nose already on its way
// stops, and that they have room for it is not the wheels' to say.
// What a newcomer does first: off the runway, the wheels up, and the stick held at its stop with the power full, for as long as they like. With free hands the
// craft loops slowly on its drive, a hundred metres up, and is saved again and again; and each of its states there is one in which a hair decides the way out.
// (The only one of the 2,160 flights of an attack's list of held keys that was lost: at 110 s, 25 t aboard, promised fifty metres a step before: 2026-12-25.)
void theStickHeldBackForGood() {
    int flown = 0, crashed = 0;
    double lowest = 1e9;
    for (const double stick : {1.0, 0.9, 0.8})
        for (const double lever : {1.0, 0.85}) {
            oc_reset(32.8968, -97.0380, 180.0);
            oc_guard(1);
            oc_hands(OC_HANDS_FREE);
            oc_auto(OC_AUTO_OFF);
            const double thr = oc::hands.throttle;
            (void)thr;
            oc_controls(0.6, 0, 0, 1, 0, 0, 0, 1, 0);   // off the runway first, as anybody would
            oc_step(50 * 28);
            oc_controls(stick, 0, 0, lever, 0, 0, 0, 0, 0);
            double low = 1e9;
            for (int k = 0; k < 50 * 150 && !oc::g.crashed; ++k) {
                oc_step(1);
                if (!oc::g.onGround) low = std::fmin(low, clearance(oc::g));
            }
            ++flown;
            crashed += oc::g.crashed != 0;
            lowest = std::fmin(lowest, low);
            if (oc::g.crashed) std::printf("  the stick at %.1f, the lever at %.2f: lost at %.1f s with %.0f kg aboard\n", stick, lever, oc::timeOf(oc::g), oc::g.prop);
        }
    std::printf("  the stick held back for two and a half minutes from the take-off, %d ways: %d lost, %.1f m at the lowest\n", flown, crashed, lowest);
    CHECK(crashed == 0 && lowest > 0, "%d of %d lost, %.1f m", crashed, flown, lowest);
}

void hauledUpOffTheRunway() {
    Dice d(20005);
    int crashed = 0, flights = 0;
    double lowest = 1e9, flying = 0, minutes = 0;
    for (int i = 0; i < 60; ++i, ++flights) {
        oc_reset(32.91569901, -97.02600098, 180.3);
        oc_auto(OC_AUTO_OFF);
        oc_guard(1);
        oc::g.prop = d(4000, 30000);
        const double pullAt = d(75, 110);
        double pitch = 0, next = 1e9, off = -1;
        for (int k = 0; k < 50 * 60 && !oc::g.crashed && (off < 0 || k * OC_DT < off + 14); ++k) {
            const double t = k * OC_DT, *o = oc_out();
            if (next > 1e8 && o[OC_TAS] > pullAt) { pitch = 1; next = t + d(0.3, 3); }
            if (t >= next) { pitch = d(0, 1) < 0.5 ? 1 : d.stop(); next = t + d(0.1, 1.5); if (d(0, 1) < 0.15) oc_tv(!oc::g.tv.on); }
            oc_controls(pitch, 0, 0, 1, 0, 0, 0, 1, 0);
            oc_step(1);
            if (off < 0 && !oc::g.onGround) off = t;
            // under the wheels there is a runway: what may not touch it is the rest of the craft, which stands two metres over it on them
            if (off >= 0 && !oc::g.onGround) lowest = std::fmin(lowest, clearance(oc::g));
            flying += oc::g.guard.flying ? OC_DT / 60 : 0;
            minutes += OC_DT / 60;
        }
        crashed += oc::g.crashed;
    }
    std::printf("  %d of %d crashed; the hull's lowest point came down to %.2f m; the guard flew %.0f %% of it\n", crashed, flights, lowest, 100 * flying / minutes);
    CHECK(crashed == 0, "%d of %d", crashed, flights);
}

void balanced(double h, double speed, double prop, double path, int gear);

// The same in thrust vectoring, where nothing holds the attack down: the craft stood on its tail, thrown over backward, spun
// flat, let go; the mode kept on, or switched on and off in the middle of it; the gear lever thrown; from 60 m and from 200.
void norInThrustVectoring() {
    Flown all = NONE;
    int flights = 0;
    struct Set { const char* what; double h; int mode; bool lever; int n; };   // mode: 1 on, 2 switched
    for (const Set& set : {Set{"kept on, from 200 m", 200, 1, false, 300}, Set{"kept on, from 60 m", 60, 1, false, 300}, Set{"switched on and off, from 60 m", 60, 2, false, 200},
                           Set{"switched, and the gear lever thrown, from 200 m", 200, 2, true, 200}}) {
        Flown f = NONE;
        Dice d(4000 + (int)set.h + set.mode + 10 * set.lever);
        for (int i = 0; i < set.n; ++i) {
            const double speed = d(70, 300);
            put({set.h * d(0.5, 1.5), speed, 0, 0, 5 * D2R, 0, {0, 0, 0}, d(3000, 30000), 0.5, d(-3, 3)});
            oc_guard(1);
            oc_tv(set.mode == 1 || i % 2);
            const Flown one = thrown(d, i % KINDS, set.lever, 60, set.mode == 2);
            if (one.crashed) std::printf("  flight %d, %s: %.1f m, crashed\n", i, set.what, one.low);
            f += one;
        }
        say(set.what, set.n, f);
        all += f;
        flights += set.n;
        if (!set.lever) CHECK(f.touched == 0, "%s: %d touched", set.what, f.touched);   // with the wheels let down and folded again on the ground, the bells brush it
    }
    say("in all", flights, all);
    CHECK(all.crashed == 0, "%d crashed", all.crashed);
    CHECK(all.saves > 3000, "it was only needed %d times", all.saves);
    CHECK(all.load < OC_GUARD_LOAD_G + 1 && all.hardest < 8, "%.2f g, %.1f m/s", all.load, all.hardest);
}

// A person in trouble near the ground presses the first key they find: a crew is called in a dive, upside down, past the
// stall, in the middle of a recovery; and the craft taken back from it. A crew holds the attitude it is handed, so without the
// guard that is a wreck as often as not. With it the crew waits until the craft flies, and is watched until it is clear.
void aCrewCalledInTrouble() {
    int crashed[2] = {0, 0}, calls = 0, home = 0, again = 0;
    for (int on = 1; on >= 0; --on) {
        Dice d(61);
        for (int i = 0; i < (on ? 300 : 100); ++i) {
            const double speed = d(70, 300);
            put({250 * d(0.5, 1.5), speed, 0, 0, 5 * D2R, 0, {0, 0, 0}, d(6000, 30000), 0.5, d(-3, 3)});
            oc_guard(on);
            oc_tv(i % 2);
            for (int k = 0; k < 40 * 50 && !oc::g.crashed; ++k) {
                throwHands(d, ANYHOW, false, k);
                if (k > 100 && k % 25 == 0 && d(0, 1) < 0.06) { oc_auto(d(0, 1) < 0.5 ? OC_AUTO_CREW : d(0, 1) < 0.5 ? OC_AUTO_RETURN : OC_AUTO_SHOW); calls += on; }
                else if (oc::g.autoMode && k % 25 == 0 && d(0, 1) < 0.08) oc_auto(OC_AUTO_OFF);
                oc::stepOnce(oc::g);
            }
            crashed[on] += oc::g.crashed;
        }
    }
    // and a crew called from ordinary flight has the craft at once, to the end: home, down and stopped
    Dice d(62);
    for (int i = 0; i < 12; ++i) {
        const double speed = d(110, 240), course = d(-3, 3);
        { const auto a3 = d(9000, 25000); const auto a1 = d(120, 800); balanced(a1, speed, a3, 1 * D2R, 0); }
        oc::hands.throttle = 0.5;
        (void)course;
        oc_guard(1);
        oc::stepOnce(oc::g);
        oc_auto(OC_AUTO_RETURN);
        for (int k = 0; k < 900 * 50 && !oc::g.crashed && !(oc::g.onGround && oc::localOf(oc::g).tas < 1); ++k) oc::stepOnce(oc::g);
        home += oc::g.onGround && !oc::g.crashed;
        again += oc::g.guard.saves;
    }
    std::printf("  %d calls in 300 flights: %d crashed; without the guard, %d of 100 flights; from ordinary flight %d of 12 land at home, taken over %d times on the way\n", calls, crashed[1], crashed[0], home, again);
    CHECK(crashed[1] == 0, "%d", crashed[1]);
    CHECK(crashed[0] > 5, "%d: nothing to be saved from", crashed[0]);
    CHECK(home == 12 && again <= 2, "%d home, taken over %d times", home, again);
}

// Handed the craft in any upset, at any height: if any recovery saves it, the guard has. The others tried, from the same
// place and in the core: the guard's with the drive shut, the guard's without the swivel, and a pilot's under the normal law,
// levelling the wings and pulling all it lets them, with the throttle open and shut.
void fromAnyUpset() {
    int saved = 0, others = 0, lost = 0, n = 0;
    double margin = 0;
    for (int kind = 0; kind < 3; ++kind) {
        Dice d(300 + kind);
        for (int i = 0; i < 700; ++i, ++n) {
            put(upset(d, kind, d(40, kind == 0 ? 900 : 500)));
            if (clearance(oc::g) < 5) { --n; continue; }
            const State from = oc::g;
            oc_guard(1);
            Dice hands(7000 + n);
            const Flown f = thrown(hands, n % KINDS, false, 25);
            if (!f.crashed && !f.touched) { ++saved; continue; }
            double best = std::fmax(recover(from, nullptr, 1), recover(from, nullptr, 2));
            for (int open = 0; open < 2; ++open) {
                oc::g = from;
                double low = clearance(from);
                for (int k = 0; k < 25 * 50; ++k) {
                    const oc::Local L = oc::localOf(oc::g);
                    oc::hands = {1, oc::clampd(-3 * L.roll, -1, 1), 0, (double)open, 0, 0, 0, 0, 0};
                    if (L.pitch > 40 * D2R) oc::hands.pitch = 0;
                    oc::stepOnce(oc::g);
                    low = std::fmin(low, clearance(oc::g));
                    if (oc::g.crashed) break;
                }
                best = std::fmax(best, oc::g.crashed ? -1 : low);
            }
            if (best > 0) { ++others; margin = std::fmax(margin, best); }
            else ++lost;
        }
    }
    std::printf("  of %d upsets %d saved; %d that nothing tried saves; %d another way would have (by %.1f m at the most)\n", n, saved, lost, others, margin);
    CHECK(others * 200 <= n, "%d", others);
    CHECK(saved > n / 3 && lost > n / 50, "%d saved, %d lost: these heights test nothing", saved, lost);
}

// The promise itself, step by step: while the pilot flies, the recovery from where the craft is still keeps clear, however
// long ago the guard last looked. Judged by its own look at every step, which the guard does not make.
void theRecoveryIsAlwaysThere() {
    Dice d(77);
    long steps = 0, thin = 0;
    double least = 1e9;
    for (int i = 0; i < 150; ++i) {
        put({d(100, 500), d(70, 320), 0, 0, 5 * D2R, 0, {0, 0, 0}, d(3000, 30000), 0.5, 0});
        oc_guard(1);
        oc_tv(i % 2);
        for (int k = 0; k < 40 * 50 && !oc::g.crashed; ++k) {
            throwHands(d, i % KINDS, false, k);
            throwSwitch(d, i % 4 > 1, k);
            oc::stepOnce(oc::g);
            if (oc::g.guard.flying) continue;
            double low = oc::guardLook(oc::g);
            const double have = clearance(oc::g);
            // The look counts the trees a dive would come out of, thirteen metres of them. The promise is about the ground: there the recovery is flown.
            if (low < std::fmin(have, 3.0) - 0.05) low = recover(oc::g);
            ++steps;
            least = std::fmin(least, std::fmin(low, have > 3 ? low : 1e9));
            thin += low < std::fmin(have, 3.0) - 0.05;
        }
    }
    std::printf("  %ld steps of the pilot's; at the thinnest the recovery still kept %.2f m; at %ld it kept less than its 3\n", steps, least, thin);
    CHECK(least > 0, "%.2f m", least);
    CHECK(thin * 1000 < steps, "%ld of %ld", thin, steps);
}

// The nose held down on purpose for ten minutes: the craft skims the ground like a skipped stone.
void tenMinutesOfStickForward() {
    for (double throttle : {1.0, 0.4, 0.0}) {
        put({200, 200, 0, 0, 3 * D2R, 0, {0, 0, 0}, 30000, 0.4, 0});
        oc_guard(1);
        double low = 1e9, high = 0, slow = 1e9, fast = 0;
        int held = 0;
        for (int k = 0; k < 600 * 50 && !oc::g.crashed; ++k) {
            oc::hands = {-1, 0, 0, throttle, 0, 0, 0, 0, 0};
            oc::stepOnce(oc::g);
            const oc::Local L = oc::localOf(oc::g);
            low = std::fmin(low, clearance(oc::g));
            if (oc::g.guard.saves > 0) { high = std::fmax(high, L.alt); slow = std::fmin(slow, L.tas); fast = std::fmax(fast, L.tas); }
            held += oc::g.guard.flying;
        }
        std::printf("  throttle %.1f: %d skips, one in %.1f s, between %.1f m clear and %.0f m up, at %.0f to %.0f m/s; the guard flew %.0f %% of it; %.0f t of propellant left\n", throttle, oc::g.guard.saves, 600.0 / std::max(1, oc::g.guard.saves), low, high, slow, fast, held / 300.0,
                    oc::g.prop / 1000);
        CHECK(!oc::g.crashed && low > 1.5, "crashed %d, %.2f m", oc::g.crashed, low);
        CHECK(oc::g.guard.saves > 40 && high < 400, "%d skips, %.0f m high", oc::g.guard.saves, high);
    }
}

// Ten minutes of it, until the propellant is gone and past it: then there is a landing left, and it makes that.
void untilTheTankIsDry() {
    Flown f = NONE;
    Dice d(31);
    int dry = 0, down = 0;
    for (int i = 0; i < 40; ++i) {
        put({200 * d(0.5, 1.5), d(70, 300), 0, 0, 5 * D2R, 0, {0, 0, 0}, d(3000, 14000), 0.5, 0});
        oc_guard(1);
        const Flown one = thrown(d, i % KINDS, i % 2 == 0, 600);
        if (one.crashed) std::printf("  flight %d crashed\n", i);
        dry += oc::g.prop <= 0;
        down += oc::g.prop <= 0 && oc::g.onGround;
        f += one;
    }
    say("until the tank is dry", 40, f);
    std::printf("  %d ran dry, and %d of those stand on their wheels at the end\n", dry, down);
    CHECK(dry >= 10, "only %d ran dry", dry);
    CHECK(f.crashed == 0, "%d", f.crashed);
}

void inAWind() {
    for (double strength : {1.0, 2.0, 3.0}) {
        Flown f = NONE;
        Dice d(500 + (int)strength);
        for (int i = 0; i < 40; ++i) {
            put({d(60, 300), d(80, 300), 0, 0, 5 * D2R, 0, {0, 0, 0}, d(3000, 30000), 0.5, d(-3, 3)});
            oc_guard(1);
            oc_wind(900 + i, strength);
            f += thrown(d, i % KINDS, i % 2 == 0, 40);
        }
        char what[60];
        std::snprintf(what, sizeof what, "in a wind of %.0f", strength);
        say(what, 40, f);
        CHECK(f.crashed == 0 && f.touched == 0, "strength %.0f: %d crashed, %d touched", strength, f.crashed, f.touched);
    }
}

// ---- a pilot who can fly -------------------------------------------------------------------------

// A steady hand: the stick moves the pitch the law holds toward the one whose lift takes the climb rate to what is wanted.
double steady(const oc::Local& L, double climb) {
    const double qS = L.qbar * oc::S_REF, need = (oc::M_DRY + oc::g.prop) * (oc::G0 + oc::clampd(0.8 * (climb - L.vs), -4, 6));
    double lo = -5 * D2R, hi = 25 * D2R, cl, cd;
    for (int i = 0; i < 25; ++i) { const double a = (lo + hi) / 2; oc::liftDrag(a, L.mach, &cl, &cd); (qS * cl < need ? lo : hi) = a; }
    return oc::clampd(6 * (lo + std::asin(oc::clampd(L.vs / std::fmax(L.tas, 1.0), -1, 1)) - L.pitch), -1, 1);
}

// In balance at a speed, on a path, the wheels as asked.
void balanced(double h, double speed, double prop, double path, int gear) {
    double lo = 0, hi = 25 * D2R, cl = 0, cd = 0;
    const oc::Air air = oc::atmosphere(h);
    const double qS = 0.5 * air.rho * speed * speed * oc::S_REF, weight = (oc::M_DRY + prop) * oc::G0;
    for (int i = 0; i < 40; ++i) { const double a = (lo + hi) / 2; oc::liftDrag(a, speed / air.sound, &cl, &cd); (qS * cl < weight * std::cos(path) ? lo : hi) = a; }
    put({h, speed, path, 0, lo, 0, {0, 0, 0}, prop, oc::clampd((qS * cd + weight * std::sin(path)) / oc::T_MAX, 0, 1), 0}, gear);
}

struct Pass { int saves, crashed, down; double low, sink; };
typedef std::function<void(double, const oc::Local&)> Pilot;
Pass fly(double secs, const Pilot& pilot, int on) {
    Pass p{0, 0, 0, 1e9, 0};
    oc_guard(on);
    double sink = 0;
    for (int k = 0; k < (int)(secs * 50) && !oc::g.crashed; ++k) {
        pilot(k * OC_DT, oc::localOf(oc::g));
        const int was = oc::g.onGround;
        oc::stepOnce(oc::g);
        p.low = std::fmin(p.low, clearance(oc::g));
        if (oc::g.onGround && !was && !p.down) { p.down = 1; p.sink = sink; }
        sink = sinkOf(oc::g);
    }
    p.saves = oc::g.guard.saves;
    p.crashed = oc::g.crashed;
    return p;
}

// Low and fast, a dive pulled out close to the ground, a steep bank down low, an approach and flare, an arrival with no
// flare at all that the gear still bears, a take-off pulled as hard as the stick goes: each flown first without the guard, to
// see that the hand is good, and then with it, which must never take the craft and so changes nothing of the flight.
void aGoodPilotNeverMeetsIt() {
    int cases = 0, met = 0;
    const auto both = [&](const char* what, double secs, const Pilot& pilot, const std::function<void()>& start, double least, double most) {
        start();
        const Pass off = fly(secs, pilot, 0);
        const V3 end = oc::g.r;
        start();
        const Pass on = fly(secs, pilot, 1);
        ++cases;
        met += on.saves > 0;
        const bool same = std::memcmp(&end, &oc::g.r, sizeof end) == 0;
        if (on.saves || !same) std::printf("  %s: taken %d times\n", what, on.saves);
        CHECK(!off.crashed && off.low >= least && off.low <= most, "%s: without the guard it came to %.1f m, crashed %d: not the case it was to be", what, off.low, off.crashed);
        CHECK(on.saves == 0 && same, "%s: taken %d times", what, on.saves);
    };
    char what[100];
    for (double prop : {3000.0, 15000.0, 30000.0}) {
        const double tonnes = (oc::M_DRY + prop) / 1000;
        for (double h : {30.0, 12.0, 8.0}) {
            std::snprintf(what, sizeof what, "level at %.0f m and 200 m/s, %.0f t", h, tonnes);
            const auto start = [&] { balanced(h, 200, prop, 0, 0); oc::hands.throttle = oc::g.thr; };
            both(what, 40, [&](double, const oc::Local& L) { oc::hands.pitch = steady(L, oc::clampd(0.3 * (h - L.alt), -3, 3)); }, start, h - 3, h);
        }
        for (double path : {-20.0, -45.0}) {   // the figure flown by hand from the height that takes it to 60 m
            const Pilot pull = [](double, const oc::Local& L) { oc::hands.pitch = L.pitch < 12 * D2R ? 1 : 0; };
            double from = 100;
            for (;; from += 10) {
                balanced(from, 200, prop, path * D2R, 0);
                oc::hands.throttle = 0.3;
                if (fly(12, pull, 0).low > 58 || from > 1500) break;
            }
            std::snprintf(what, sizeof what, "a dive at %.0f degrees pulled out from %.0f m, %.0f t", -path, from, tonnes);
            both(what, 12, pull, [&] { balanced(from, 200, prop, path * D2R, 0); oc::hands.throttle = 0.3; }, 58, 75);
        }
        for (double h : {40.0, 60.0}) {
            std::snprintf(what, sizeof what, "banked 75 degrees at %.0f m, %.0f t", h, tonnes);
            both(what, 9, [&](double t, const oc::Local& L) { oc::hands.roll = t < 1.7 ? 1 : t < 3.5 ? 0 : t < 5.2 ? -1 : 0; oc::hands.pitch = t > 5.2 ? steady(L, oc::clampd(0.3 * (h - L.alt), -3, 3)) : 0; },
                 [&] { balanced(h, 200, prop, 0, 0); oc::hands.throttle = oc::g.thr; }, 5, h);
        }
        for (double sink : {0.0, 5.5, 6.0}) {
            const double speed = prop > 20000 ? 125 : 100, path = sink > 0 ? -std::asin(sink / speed) : -3 * D2R;
            std::snprintf(what, sizeof what, sink > 0 ? "down at %.1f m/s with no flare, %.0f t" : "an approach at 3 degrees and a flare (%.0f), %.0f t", sink, tonnes);
            both(what, 30, [&](double, const oc::Local& L) {
                const double wheels = L.alt - 3.3, want = sink > 0 ? -sink : wheels > 10 ? -speed * std::sin(3 * D2R) : -std::fmax(0.8, 0.4 * wheels);
                oc::hands.pitch = oc::g.onGround ? 0 : steady(L, want);
                if (oc::g.onGround) oc::hands.throttle = 0;
            }, [&] { balanced(80, speed, prop, path, 1); oc::hands.gearDown = 1; oc::hands.throttle = oc::g.thr; }, -1, 3);
        }
        std::snprintf(what, sizeof what, "a take-off pulled hard, %.0f t", tonnes);
        both(what, 40, [&](double, const oc::Local& L) { oc::hands.pitch = L.tas > 90 && L.pitch < 14 * D2R ? 1 : 0; oc::hands.gearDown = L.alt < 12; },
             [&] { oc::g = fresh(); oc::g.prop = prop; oc::hands = oc::Controls{}; oc::hands.throttle = 1; oc::hands.gearDown = 1; }, -2.2, 2);
    }
    std::printf("  %d of %d met it\n", met, cases);
    CHECK(cases == 33, "%d cases", cases);
}

// ---- landings ------------------------------------------------------------------------------------

// Set down at a sink, a crab and a pitch, hands off: what the core's gear bears, which the guard's numbers rest on.
bool bears(double sink, double crab, double pitch, double* lowest) {
    put({3.5, 110, 0, 0, pitch * D2R, 0, {0, 0, 0}, 10000, 0, 0}, 1);
    State& s = oc::g;
    const V3 up = oc::unit(s.r);
    s.q = oc::qunit(oc::qmul(oc::Q{std::cos(crab * D2R / 2), up.x * std::sin(-crab * D2R / 2), up.y * std::sin(-crab * D2R / 2), up.z * std::sin(-crab * D2R / 2)}, s.q));
    double wheel = 0;
    for (const V3& p : oc::GEAR) wheel = std::fmin(wheel, oc::dot(oc::rot(s.q, p), up));
    s.r = up * (oc::RE - wheel + 0.02);
    s.v = s.v - up * sink;
    oc::hands.gearDown = 1;
    *lowest = 1e9;
    for (int k = 0; k < 400 && !s.crashed; ++k) { oc::stepOnce(s); *lowest = std::fmin(*lowest, clearance(s)); }
    return !s.crashed;
}
void whatTheGearBears() {
    double low = 0, most = 0;
    for (double sink = 1; sink < 12; sink += 0.1) if (bears(sink, 0, 4, &low)) most = sink;
    std::printf("  a sink of up to %.1f m/s at the touch", most);
    CHECK(most > 7.7 && most < 8.1, "%.1f", most);
    for (double crab : {10.0, 20.0, 45.0}) CHECK(bears(6.5, crab, 4, &low), "not at a crab of %.0f degrees", crab);
    double brushes = 0;
    for (double pitch = 0; pitch < 20; pitch += 0.25) { bears(1, 0, pitch, &low); if (low > 0) brushes = pitch; }
    std::printf(", at any crab; the bells' mouths meet the runway past %.2f degrees of pitch\n", brushes);
    CHECK(brushes > 6 && brushes < 8, "%.2f", brushes);
}

// A pilot who does not flare, or holds the nose down, or comes in banked: down all the same, at what the gear bears and a
// good deal softer than they would have been.
void aLandingMadeSofter() {
    struct Bad { const char* what; double path, bank, pitch; };
    for (const Bad& b : {Bad{"at 5 degrees and never flared", -5, 0, 0}, Bad{"at 7 degrees and never flared", -7, 0, 0}, Bad{"at 3 degrees with the nose pushed down at the last", -3, 0, -1}, Bad{"at 5 degrees with 25 of bank", -5, 25, 0}})
        for (double prop : {3000.0, 15000.0}) {
            Pass p[2];
            double bank[2] = {0, 0};
            for (int on = 0; on < 2; ++on) {
                balanced(90, 110, prop, b.path * D2R, 1);
                if (b.bank != 0) oc::g.q = oc::qunit(oc::qmul(oc::g.q, oc::Q{std::cos(b.bank * D2R / 2), std::sin(b.bank * D2R / 2), 0, 0}));
                oc::hands.gearDown = 1;
                oc::hands.throttle = oc::g.thr;
                p[on] = fly(40, [&](double, const oc::Local& L) { oc::hands.pitch = L.alt < 18 && !oc::g.onGround ? b.pitch : 0; if (oc::g.onGround && bank[on] == 0) bank[on] = std::fabs(L.roll) * R2D + 1e-9; }, on);
            }
            std::printf("  %s, %.0f t: %s; with the guard down at %.1f m/s, banked %.1f degrees\n", b.what, (oc::M_DRY + prop) / 1000, p[0].crashed ? "a crash without it" : "down without it", p[1].sink, bank[1]);
            CHECK(p[1].down && !p[1].crashed && p[1].sink < 3 && bank[1] < 6, "down %d, crashed %d, %.1f m/s, banked %.1f", p[1].down, p[1].crashed, p[1].sink, bank[1]);
            CHECK(p[0].crashed || p[0].sink > p[1].sink, "it did better alone: %.1f", p[0].sink);
        }
}

// The gear down does not make a landing of a dive: it is pulled out of like any other, wheels and all.
void aDiveOnItsWheelsIsADive() {
    for (double path : {-15.0, -40.0, -85.0}) {
        balanced(900, 180, 15000, path * D2R, 1);
        oc::hands.gearDown = 1;
        const Pass p = fly(40, [](double, const oc::Local& L) { oc::hands.pitch = L.alt < 300 && oc::g.guard.saves == 0 ? -0.1 : 0; }, 1);
        std::printf("  at %.0f degrees: pulled out %.1f m clear, taken %d times\n", -path, p.low, p.saves);
        CHECK(p.saves >= 1 && !p.crashed && !p.down && p.low > 2, "taken %d times, crashed %d, down %d, %.1f m", p.saves, p.crashed, p.down, p.low);
    }
}

// On the wheels, everything thrown: without the guard the craft goes over its nose wheel or a wing; with it, never, and its tail
// goes no deeper into the runway than a hard rotation puts it.
void rollingOut() {
    int crashed[2] = {0, 0};
    double bank = 0;
    for (int on = 0; on < 2; ++on) {
        Dice d(3);
        for (int i = 0; i < 80; ++i) {
            oc::g = fresh();
            oc::hands = oc::Controls{};
            const V3 ahead = oc::rot(oc::g.q, {1, 0, 0});
            oc::g.v = oc::g.v + ahead * d(40, 130);
            oc::g.prop = d(1000, 28000);
            oc::hands.gearDown = 1;
            oc_guard(on);
            for (int k = 0; k < 1200 && !oc::g.crashed; ++k) { throwHands(d, i % 2 ? SHUT : FORWARD, false, k); oc::hands.throttle = 0; oc::stepOnce(oc::g); if (on && oc::g.onGround) bank = std::fmax(bank, std::fabs(oc::localOf(oc::g).roll) * R2D); }
            crashed[on] += oc::g.crashed;
        }
    }
    std::printf("  of 80 rolls with everything thrown %d go over without the guard, %d with it; on its wheels it leans %.0f degrees at the most\n", crashed[0], crashed[1], bank);
    CHECK(crashed[0] > 5 && crashed[1] == 0 && bank < 20, "%d and %d, %.0f degrees", crashed[0], crashed[1], bank);
}

// ---- the hand-over -------------------------------------------------------------------------------

// Given back, the craft goes on as it was going: the turn it is making and the load it bears change no faster over the
// hand-over than they do in the guard's own hands or the pilot's.
void backWithoutAJerk() {
    double worst = 0, load = 0;
    int back = 0;
    Dice d(91);
    for (int i = 0; i < 60; ++i) {
        put({d(150, 400), d(90, 300), d(-40, -5) * D2R, d(-60, 60) * D2R, 3 * D2R, 0, {0, 0, 0}, d(3000, 30000), 0.5, 0});
        oc_guard(1);
        oc::hands = {i % 3 == 0 ? -1.0 : 0.0, 0, 0, i % 2 ? 1.0 : 0.3, 0, 0, 0, 0, 0};
        const auto pull = [] { const oc::Local L = oc::localOf(oc::g); double cl, cd; oc::liftDrag(L.alpha, L.mach, &cl, &cd); return cl * L.qbar * oc::S_REF / ((oc::M_DRY + oc::g.prop) * oc::G0); };
        for (int k = 0; k < 20 * 50; ++k) {
            const int was = oc::g.guard.flying;
            const V3 w = oc::g.w;
            const double n = pull();
            oc::stepOnce(oc::g);
            if (!was || oc::g.guard.flying) continue;
            ++back;
            worst = std::fmax(worst, oc::norm(oc::g.w - w) * R2D / OC_DT);
            double most = 0;
            for (int j = 0; j < 5; ++j) { most = std::fmax(most, std::fabs(pull() - n)); oc::stepOnce(oc::g); }
            load = std::fmax(load, most);
        }
    }
    std::printf("  %d hand-overs: the turn changes by %.0f degrees a second a second at the most, and the load in the tenth of a second after by %.2f g\n", back, worst, load);
    CHECK(back > 60, "%d", back);
    CHECK(worst < 260 && load < 1.5, "%.0f, %.2f g", worst, load);
}

// Handed a craft that nothing can save, it says so, and flies the best it has.
void saysWhatItCannotSave() {
    put({120, 220, -80 * D2R, 0, 0, 0, {0, 0, 0}, 20000, 0.5, 0});
    oc_guard(1);
    oc_step(1);
    CHECK(guard(OC_GUARD_FLYING) == 1 && guard(OC_GUARD_HOPELESS) == 1, "flying %g, hopeless %g", guard(OC_GUARD_FLYING), guard(OC_GUARD_HOPELESS));
    CHECK(guard(OC_GUARD_LOW_M) < 0, "it says it comes to %.0f m", guard(OC_GUARD_LOW_M));
    put({1200, 220, -80 * D2R, 0, 0, 0, {0, 0, 0}, 20000, 0.5, 0});
    oc_guard(1);
    oc_step(1);
    CHECK(guard(OC_GUARD_FLYING) == 0 && guard(OC_GUARD_HOPELESS) == 0 && guard(OC_GUARD_LOW_M) > 100, "from 1,200 m: flying %g, hopeless %g, %.0f m", guard(OC_GUARD_FLYING), guard(OC_GUARD_HOPELESS), guard(OC_GUARD_LOW_M));
}

// The cost, in what does not depend on the machine: how many recoveries it looks at a second, and the model's steps in them.
void looksNoMoreThanItMust() {
    struct Case { const char* what; double h, speed; int kind; double most; };
    for (const Case& c : {Case{"level at 5,000 m", 5000, 200, 0, 1}, Case{"level at 200 m", 200, 200, 0, 8}, Case{"level at 30 m", 30, 200, 0, 12}, Case{"thrown about from 200 m", 200, 200, 1, 160}}) {
        balanced(c.h, c.speed, 15000, 0, 0);
        oc::hands.throttle = oc::g.thr;
        oc_guard(1);
        Dice d(4);
        const long long looks = oc::guardLooks, steps = oc::guardSteps;
        for (int k = 0; k < 60 * 50; ++k) {
            if (c.kind) throwHands(d, ANYHOW, false, k);
            else oc::hands.pitch = steady(oc::localOf(oc::g), oc::clampd(0.3 * (c.h - oc::localOf(oc::g).alt), -3, 3));
            oc::stepOnce(oc::g);
        }
        const double a = (oc::guardLooks - looks) / 60.0, b = (oc::guardSteps - steps) / 60.0;
        std::printf("  %s: %.1f looks a second, %.0f of the model's steps, where the core makes 50 of its own\n", c.what, a, b);
        CHECK(a <= c.most, "%.1f looks a second", a);
    }
}

// ---- the state -----------------------------------------------------------------------------------

void hashCoversTheGuard() {
    static_assert(sizeof(oc::GuardState) == 88, "guard_state.h has changed: list its fields below");
    put({400, 200, -30 * D2R, 0, 0, 0, {0, 0, 0}, 15000, 0.5, 0});
    oc_guard(1);
    oc_step(20);
    oc::GuardState& k = oc::g.guard;
    const unsigned was = oc_hash();
    const auto differs = [&](const char* name) { CHECK(oc_hash() != was, "%s is not in the hash", name); };
    struct I { const char* n; int* p; };
    for (const I& f : {I{"flying", &k.flying}, I{"doing", &k.doing}, I{"plan", &k.plan}, I{"way", &k.way}, I{"round", &k.round}, I{"silent", &k.silent}, I{"hopeless", &k.hopeless}, I{"saves", &k.saves}, I{"holds", &k.holds}, I{"vectored", &k.vectored}, I{"minds", &k.minds}}) { ++*f.p; differs(f.n); --*f.p; }
    struct N { const char* n; long long* p; };
    for (const N& f : {N{"next", &k.next}, N{"since", &k.since}}) { ++*f.p; differs(f.n); --*f.p; }
    struct D { const char* n; double* p; };
    for (const D& f : {D{"low", &k.low}, D{"keep", &k.keep}, D{"load", &k.load}}) { const double v = *f.p; *f.p = v + 1e-9 * std::fmax(1.0, std::fabs(v)); differs(f.n); *f.p = v; }
    CHECK(oc_hash() == was, "the state was not put back");
    k.on = 0;
    differs("on");
    k.on = 1;
}

// One script of hands: the same hash twice, and again when it is stopped inside a recovery, the core used for another
// flight, and taken up by flying the script from its start.
void theSameTwiceAndResumed() {
    const auto start = [] { put({300, 220, 0, 0, 3 * D2R, 0, {0, 0, 0}, 20000, 0.5, 0}); oc_guard(1); };
    const auto script = [](int from, int to, int piece) {
        for (int k = from; k < to;) {
            Dice d(600 + k / 25);
            const double nose = d(0, 1) < 0.6 ? -1 : d.stop();
            { const auto a8 = d(0, 1) < 0.2; const auto a4 = d(0, 1); const auto a3 = d.stop(); const auto a2 = d.stop(); oc_controls(nose, a2, a3, a4, 0, 0, 0, a8, 0); }
            const int n = std::min(piece, std::min(to - k, 25 - k % 25));
            oc_step(n);
            k += n;
        }
    };
    start();
    int inside = 0;
    for (int k = 0; k < 4000 && !inside; k += 25) { script(k, k + 25, 25); if (k > 500 && oc::g.guard.flying) inside = k + 25; }
    CHECK(inside > 0, "never inside a recovery");
    start(); script(0, 5000, 25);
    const unsigned straight = oc_hash();
    const int saves = oc::g.guard.saves;
    start(); script(0, 5000, 7);
    CHECK(oc_hash() == straight, "in pieces of 7 steps: %08x against %08x", oc_hash(), straight);
    start(); script(0, inside, 25);
    const State kept = oc::g;
    const oc::Controls hands = oc::hands;
    oc_reset(LAT, LON, HDG);
    oc_step(3000);
    start(); script(0, inside, 1);
    CHECK(std::memcmp(&kept.r, &oc::g.r, sizeof kept.r) == 0 && oc::g.guard.flying == 1, "not in the same place, or not in the recovery");
    oc::g = kept;
    oc::hands = hands;
    script(inside, 5000, 25);
    std::printf("  stopped at %.1f s inside a recovery and taken up again; %d recoveries in all; hash %08x\n", inside * OC_DT, saves, oc_hash());
    CHECK(oc_hash() == straight, "resumed: %08x against %08x", oc_hash(), straight);
}

// ---- among what stands: the hand that is flying well is left alone --------------------------------------------------------------

// The craft at a place on the Range's own map (orbit_range.h), so high over the sphere, in the axes of that place, east, north and up: how it goes, m/s,
// where its nose and its right wing point, how it turns, rad/s in its own axes, and what is in its tank, kg; the drive giving so much.
struct InRange { double x, y, alt; V3 v, nose, wing, w; double prop, thr; };
void inTheRange(const InRange& a) {
    oc_reset(LAT, LON, HDG);
    oc_scene(OC_SCENE_RANGE);
    oc_auto(OC_AUTO_OFF);
    State& s = oc::g;
    const double th = oc::WE * oc::timeOf(s), c = std::cos(th), k = std::sin(th);
    const V3 p = oc::rangePlace(a.x, a.y);
    s.r = V3{c * p.x - k * p.y, k * p.x + c * p.y, p.z} * (oc::RE + a.alt);   // fixed in the Earth, among the stars now
    const oc::Local L = oc::localOf(s);
    const auto among = [&](V3 x) { return L.east * x.x + L.north * x.y + L.up * x.z; };
    const V3 nose = oc::unit(among(a.nose)), wing = oc::unit(among(a.wing) - nose * oc::dot(among(a.wing), nose));
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + among(a.v);
    s.q = oc::fromAxes(nose, wing, oc::cross(nose, wing));
    s.w = a.w;
    s.prop = a.prop;
    s.thr = a.thr;
    s.gear = 0;
    oc::hands = oc::Controls{};
    oc_guard(1);
    oc_hands(OC_HANDS_FREE);
}

// A craft that climbs out of the gorge with half a kilometre of air under it is nobody's to take. (What a look does not count on, a fiftieth of the way
// it has gone, came off the most clearance it asks after, sixty metres, and not off what there was: so a recovery that eased a steep climb for five
// kilometres came out fifty metres under ground it was three kilometres over, and the craft was taken for two steps, given back and taken again, 73
// times in one climb. The state is one of those, as a made-up pilot left it after the guard had hauled it up out of the gorge: 2026-12-25. Held
// for eight seconds the same push leads into the mountain, and then the craft is taken, as it should be.)
void aLongClimbIsNotDoubtedAway() {
    inTheRange({10220.5, 7700.2, 2664.5, {89.57, 94.51, 118.84}, {0.5908, 0.6235, 0.5121}, {0.7258, -0.6879, 0.0001}, {0, -0.193, 0}, 14104, 1.0});
    const double look = oc::guardLook(oc::g);
    double least = 1e9;
    for (int i = 0; i < 50 * 5 && !oc::g.crashed; ++i) {
        oc_controls(-0.37, 0, 0, 1, 0, 0, 0, 0, 0);
        oc_step(1);
        least = std::fmin(least, oc::norm(oc::g.r) - oc::RE - oc::hillAt(oc::g.r, oc::timeOf(oc::g)));
    }
    std::printf("  climbing at 42 degrees and 176 m/s, 500 m over the gorge: a recovery was reckoned to leave %.0f m; in five seconds taken %d times, never nearer the ground than %.0f m\n", look, oc::g.guard.saves, least);
    CHECK(!oc::g.crashed && least > 400, "%.0f m", least);
    CHECK(oc::g.guard.saves == 0, "taken %d times", oc::g.guard.saves);
    CHECK(look > 40, "%.1f m", look);
}

// Nor one that climbs faster than a recovery would. There the recovery lets the climb fall off by itself, for twenty seconds and six kilometres from a
// climb as steep as this; and a fiftieth of that way, which a look among mountains does not count on, is more than the room it can reckon over steep
// ground: way out after way out came to nothing, and a craft 280 m over the gorge at 38 degrees up was taken 49 times in four seconds. While the craft climbs
// faster than it need the way it goes adds no more to that: the recovery is looked at again ten times a second as it is flown. (The look is still followed
// to where the wing holds the craft again: ended sooner, it called good what was not, and a bold hand on the Milk Run was saved ten times and thrown over
// the ridges where two saves had done.) The state is the first of those takes, its hand rolling the wings level: 2026-12-25.
void aClimbThatFallsOffIsNotDoubtedAway() {
    inTheRange({2056.0, 10291.4, 999.9, {-173.13, -1.26, 133.36}, {-0.7863, -0.0092, 0.6178}, {-0.6032, 0.2275, -0.7644}, {0.300, -0.001, 0.004}, 14632, 0.13});
    const double look = oc::guardLook(oc::g);
    double least = 1e9;
    for (int i = 0; i < 50 * 4 && !oc::g.crashed; ++i) {
        oc_controls(0, i < 30 ? -1 : 0, 0, 1, 0, 0, 0, 0, 0);
        oc_step(1);
        least = std::fmin(least, oc::norm(oc::g.r) - oc::RE - oc::hillAt(oc::g.r, oc::timeOf(oc::g)));
    }
    std::printf("  climbing at 38 degrees and 218 m/s, 280 m over the gorge: a recovery was reckoned to leave %.0f m; in four seconds taken %d times, never nearer the ground than %.0f m\n", look, oc::g.guard.saves, least);
    CHECK(!oc::g.crashed && least > 200, "%.0f m", least);
    CHECK(oc::g.guard.saves == 0, "taken %d times", oc::g.guard.saves);
    CHECK(look > 15, "%.1f m", look);
}

// The guard has the craft or it has not: it is not given back and taken again in one step. (A recovery's own end and the judgement of a pilot's step
// are two questions; where the first said yes and the second no, the craft was given back and taken with the same step, a save was counted, and so on,
// step after step: landings by hand in a wind were taken 91 times in 40, the entry's attack counted 1,241 saves in one flight, and whoever keeps a score
// by the saves lost it.) Now it is given back only with a step of the pilot's that may stand.
void givenBackItIsNotTakenWithTheSameStep() {
    int takes = 0, atOnce = 0, landed = 0, flights = 0;
    Dice d(73);
    for (int i = 0; i < 24; ++i, ++flights) {
        const double sink = d(2.5, 5.5), speed = d(76, 105), flareAt = d(9, 18), slope = d(0.35, 0.6), aim = d(0.5, 1.4), tank = d(1500, 12000);
        oc_reset(LAT, LON, HDG);
        oc_scene(OC_SCENE_FINAL);
        oc_auto(OC_AUTO_OFF);
        oc_wind((unsigned)(1000 + i), d(0.5, 2));
        oc::g.prop = tank;
        oc_guard(1);
        oc_hands(OC_HANDS_FREE);
        Hands hand;
        for (int k = 0; k < 50 * 400 && !oc::g.crashed && !(oc::g.onGround && oc_out()[OC_TAS] < 20); ++k) {
            const int saves = oc::g.guard.saves, was = oc::g.guard.flying;
            ordinary(hand, sink, speed, flareAt, slope, aim);
            oc_step(1);
            takes += oc::g.guard.saves - saves;
            atOnce += was && oc::g.guard.saves > saves;
        }
        landed += oc::g.onGround && !oc::g.crashed;
    }
    std::printf("  %d landings by hand in a wind: %d landed; taken %d times, %d of them in the step they were given back in\n", flights, landed, takes, atOnce);
    CHECK(landed == flights, "%d of %d", landed, flights);
    CHECK(atOnce == 0, "%d", atOnce);
}

// The craft on the Range's Way so many places (of 25 m) before its bridge, m over the water under the bridge, level, along the Way, the hands off.
// Tells the height of the water there, m over the sphere.
double beforeTheBridge(int places, double over, double speed) {
    const double* way = oc_range_way_out();
    const double* built = oc_range_built_out();   // its deck is the first of what is built
    const int n = oc_range_way_out_len() / OC_WAY_FIELDS;
    int bridge = 0;
    const auto off = [&](int i) { return std::hypot(way[i * OC_WAY_FIELDS + OC_WAY_X] - built[OC_BUILT_X], way[i * OC_WAY_FIELDS + OC_WAY_Y] - built[OC_BUILT_Y]); };
    for (int i = 1; i < n; ++i) if (off(i) < off(bridge)) bridge = i;
    const double* p = way + (bridge - places) * OC_WAY_FIELDS;
    const double water = way[bridge * OC_WAY_FIELDS + OC_WAY_Z], hx = built[OC_BUILT_X] - p[OC_WAY_X], hy = built[OC_BUILT_Y] - p[OC_WAY_Y], far = std::hypot(hx, hy);   // straight at the middle of it
    inTheRange({p[OC_WAY_X], p[OC_WAY_Y], water + over, {speed * hx / far, speed * hy / far, 0}, {hx / far, hy / far, 0.05}, {hy / far, -hx / far, 0}, {0, 0, 0}, 14000, 0.3});
    return water;
}

// A way under is a way. The Range's bridge has 202 m of air under the crown of its arch, and a craft that goes under it with twenty metres of that over
// its fins is nobody's to take, nor with thirteen (184 m over the river; at 188, with nine, it still is). (The recovery that goes on under a thing climbed as it climbs anywhere, up to thirteen metres under the arch, which left
// eight over the fins and less than it keeps: so a craft 176 m over the river was taken before the bridge and lifted over the deck, forty metres higher,
// and one at 73 m was not.) And one that is flown at the deck itself is taken, and misses it.
void underTheBridgeWithAirOverTheFins() {
    const double* built = oc_range_built_out();
    for (double speed : {150.0, 191.0})
        for (double over : {75.0, 130.0, 176.0, 180.0, 184.0, 204.0}) {
            const bool under = over < 200;
            const double water = beforeTheBridge(24, over, speed);
            double atBridge = 0, nearest = 1e9;
            for (int i = 0; i < 50 * 8 && !oc::g.crashed; ++i) {
                oc_controls(0, 0, 0, 0.3, 0, 0, 0, 0, 0);
                oc_step(1);
                const oc::RangeMap at = oc::rangeMap(oc::earthFixed(oc::g.r, oc::timeOf(oc::g)));
                const double far = std::hypot(at.x - built[OC_BUILT_X], at.y - built[OC_BUILT_Y]);
                if (far < nearest) { nearest = far; atBridge = oc_out()[OC_ALT] - water; }
                else if (far > nearest + 120) break;   // through, and well clear of it: the gorge's next wall is another matter
            }
            std::printf("  %.0f m over the river at %.0f m/s: taken %d times; %.0f m over it %.0f m from the middle of the bridge%s\n", over, speed, oc::g.guard.saves, atBridge, nearest, oc::g.crashed ? "; WRECKED" : "");
            CHECK(!oc::g.crashed, "wrecked from %.0f m at %.0f m/s", over, speed);
            if (under) {
                CHECK(oc::g.guard.saves == 0, "taken %d times from %.0f m at %.0f m/s", oc::g.guard.saves, over, speed);
                CHECK(nearest < 40 && atBridge < 190, "%.0f m over the river, %.0f m from the bridge", atBridge, nearest);
            } else CHECK(oc::g.guard.saves > 0, "not taken, flown at the deck");
        }
}

// ---- what is given back flies on ----------------------------------------------------------------------------------------------------

// Low over the Gulf, the stick held back with the lever at so much until the wing has let go, the craft has fallen and the guard has taken it; from then on
// the stick let go. Tells whether it came to that.
bool stalledAndSaved(double lever, int law) {
    oc_reset(LAT, LON, HDG);
    oc_scene(OC_SCENE_GULF);
    oc_auto(OC_AUTO_OFF);
    oc::g.r = oc::unit(oc::g.r) * (oc::norm(oc::g.r) + 400);
    oc_guard(1);
    oc_hands(law);
    for (int i = 0; i < 50 * 120 && !oc::g.guard.saves && !oc::g.crashed; ++i) { oc_controls(1, 0, 0, lever, 0, 0, 0, 0, 0); oc_step(1); }
    return oc::g.guard.saves > 0 && !oc::g.crashed;
}

// A save that leads to the next save is not a save. A craft stalled low over the sea with the lever at an eighth or a quarter is saved; let go then, it was
// given back climbing, slowed, stalled, fell and was saved again, two to seven times a minute for as long as nobody touched it (a stranger found it over the
// Gulf, 2026-12-25). Now nobody's craft is levelled first, and given back where the lever as it stands holds it (a quarter does, an eighth does not quite,
// and there the guard keeps it): one save, and three minutes on it flies.
void savedAndLetGoItFliesOn() {
    for (int law : {OC_HANDS_FREE, OC_HANDS_CALM})
        for (double lever : {0.12, 0.25, 0.39}) {
            if (law == OC_HANDS_CALM && lever > 0.3) continue;   // the calm law does not stall with so much
            const bool saved = stalledAndSaved(lever, law);
            CHECK(saved, "not saved at %.2f", lever);
            const int first = oc::g.guard.saves;
            double slowest = 1e9, lowest = 1e9, held = 0;
            for (int i = 0; i < 50 * 180 && !oc::g.crashed; ++i) {
                oc_controls(0, 0, 0, lever, 0, 0, 0, 0, 0);
                oc_step(1);
                held += oc::g.guard.flying ? OC_DT : 0;
                if (i > 50 * 20) { slowest = std::fmin(slowest, oc_out()[OC_TAS]); lowest = std::fmin(lowest, oc_out()[OC_ALT]); }
            }
            std::printf("  %s hands, the lever at %.0f %%: saved %d times more in three minutes of nobody; the guard had it %.1f s; after the first twenty never slower than %.0f m/s nor lower than %.0f m; at the end %.0f m/s, %.0f m up, %s\n",
                        law == OC_HANDS_FREE ? "free" : "calm", 100 * lever, oc::g.guard.saves - first, held, slowest, lowest, oc_out()[OC_TAS], oc_out()[OC_ALT], oc::g.guard.flying ? "the guard's" : "its own");
            CHECK(!oc::g.crashed, "wrecked");
            CHECK(oc::g.guard.saves == first, "saved %d times more", oc::g.guard.saves - first);
            CHECK(slowest > 90 && lowest > 50, "%.0f m/s, %.0f m", slowest, lowest);
            if (lever > 0.2) CHECK(!oc::g.guard.flying && held < 30, "the guard had it %.1f s, and has it %d", held, oc::g.guard.flying);
        }
}

// With the lever shut nothing holds the craft up, and the guard keeps it, level, for as long as nobody takes it. A hand on the stick has it at once; and
// the same hand, holding the stick back, stalls it again: this is no floor under the attack, and whoever flies gets what they fly.
void keptUntilAHandTakesItAndThenTheirs() {
    CHECK(stalledAndSaved(0, OC_HANDS_FREE), "not saved");
    const int first = oc::g.guard.saves;
    double lowest = 1e9;
    for (int i = 0; i < 50 * 120 && !oc::g.crashed; ++i) {
        oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_step(1);
        if (i > 50 * 30) lowest = std::fmin(lowest, oc_out()[OC_ALT]);
    }
    std::printf("  the lever shut, two minutes of nobody: saved %d times more; the guard has it %d, level at %.0f m/s, %.0f m up (never under %.0f after the first half minute), climbing %.1f m/s\n", oc::g.guard.saves - first, oc::g.guard.flying, oc_out()[OC_TAS], oc_out()[OC_ALT], lowest, oc_out()[OC_VS]);
    CHECK(!oc::g.crashed && oc::g.guard.saves == first && oc::g.guard.flying == 1, "saves %d, flying %d", oc::g.guard.saves - first, oc::g.guard.flying);
    CHECK(lowest > 50 && std::fabs(oc_out()[OC_VS]) < 3 && oc_out()[OC_TAS] > 80, "%.0f m, %.1f m/s up, %.0f m/s", lowest, oc_out()[OC_VS], oc_out()[OC_TAS]);
    int after = -1;   // steps from the hand on the stick to the craft in it
    double most = 0, slowest = 1e9;
    bool own = true;
    for (int i = 0; i < 50 * 25 && !oc::g.crashed; ++i) {
        oc_controls(1, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_step(1);
        if (after < 0 && !oc::g.guard.flying) after = i + 1;
        if (oc_out()[OC_ALPHA_DEG] > most) { most = oc_out()[OC_ALPHA_DEG]; own = !oc::g.guard.flying; }
        slowest = std::fmin(slowest, oc_out()[OC_TAS]);
    }
    std::printf("  the stick pulled back and held: the pilot's after %d steps; in 25 s the attack came to %.0f degrees (in the pilot's hands: %d) and the speed down to %.0f m/s\n", after, most, own, slowest);
    CHECK(after >= 0 && after <= 3, "%d steps", after);
    CHECK(most > 40 && own && slowest < 60, "attack %.0f, in the pilot's hands %d, %.0f m/s", most, own, slowest);
    CHECK(!oc::g.crashed, "wrecked");
}

// The first thing a newcomer does: off 17C with free hands, wheels up, the stick held at its stop in pitch, the power left full and
// nothing else touched. The craft goes over and over on its drive at fifty to a hundred metres and the guard takes it again and
// again. Once the upright way out no longer cleared, and a look took another way across on one reckoning that promised fifty to
// sixty metres; with a twentieth more speed or less that way came to eighteen under the ground. The guard called seven such states
// safe, took the craft when the promise fell to thirty short, and it met the ground 111 s after the wheels came up, at 24 m/s with 25 t
// aboard. (The one held-key flight of 2,160 that wrecked it: an attack's find, 2026-12-25.) Another way than the first is now
// counted with more speed and with less in every look, as it always was at the take.
void theStickHeldBackOffTheRunway() {
    oc_reset(32.8968, -97.0380, 180.0);
    oc_guard(1);
    oc_hands(OC_HANDS_FREE);
    oc_auto(OC_AUTO_OFF);
    oc_controls(0.6, 0, 0, 1, 0, 0, 0, 1, 0);
    oc_step(50 * 28);
    double least = 1e9, promised = 1e9;
    int k = 0;
    for (; k < 50 * 150 && !oc::g.crashed; ++k) {
        oc_controls(1, 0, 0, 1, 0, 0, 0, 0, 0);
        oc_step(1);
        if (!oc::g.onGround) least = std::fmin(least, get(OC_ALT));
        if (oc::g.guard.flying) promised = std::fmin(promised, guard(OC_GUARD_LOW_M));
    }
    std::printf("  the stick held back for %.0f s off the runway: taken %d times, never lower than %.0f m, and never promised less than %.1f m while the guard flew\n", k * OC_DT, oc::g.guard.saves, least, promised);
    CHECK(!oc::g.crashed, "met the ground after %.1f s with %.0f kg aboard", k * OC_DT, oc::g.prop);
    CHECK(least > 10, "%.1f m", least);
    CHECK(promised > 0, "%.1f m", promised);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"off_changes_nothing", offChangesNothing},
    {"the_crew_flies_on", theCrewFliesOn},
    {"the_model_is_the_core", theModelIsTheCore},
    {"on_its_side_the_short_way_round", onItsSideTheShortWayRound},
    {"never_more_height_than_that", neverMoreHeightThanThat},
    {"nobody_can_fly_it_into_the_ground", nobodyCanFlyItIntoTheGround},
    {"low_and_supersonic", lowAndSupersonic},
    {"an_ordinary_landing_is_the_pilots", anOrdinaryLanding},
    {"from_the_edge_of_space", fromTheEdgeOfSpace}, {"held_forward_at_mach_five", heldForwardAtMachFive},
    {"the_stick_held_back_for_good", theStickHeldBackForGood},
    {"hauled_up_off_the_runway", hauledUpOffTheRunway},
    {"nor_in_thrust_vectoring", norInThrustVectoring},
    {"a_crew_called_in_trouble", aCrewCalledInTrouble},
    {"from_any_upset", fromAnyUpset},
    {"the_recovery_is_always_there", theRecoveryIsAlwaysThere},
    {"ten_minutes_of_stick_forward", tenMinutesOfStickForward},
    {"until_the_tank_is_dry", untilTheTankIsDry},
    {"in_a_wind", inAWind},
    {"a_good_pilot_never_meets_it", aGoodPilotNeverMeetsIt},
    {"what_the_gear_bears", whatTheGearBears},
    {"a_landing_made_softer", aLandingMadeSofter},
    {"a_dive_on_its_wheels_is_a_dive", aDiveOnItsWheelsIsADive},
    {"rolling_out", rollingOut},
    {"back_without_a_jerk", backWithoutAJerk},
    {"says_what_it_cannot_save", saysWhatItCannotSave},
    {"looks_no_more_than_it_must", looksNoMoreThanItMust},
    {"hash_covers_the_guard", hashCoversTheGuard},
    {"the_same_twice_and_resumed", theSameTwiceAndResumed},
    {"a_long_climb_is_not_doubted_away", aLongClimbIsNotDoubtedAway},
    {"a_climb_that_falls_off_is_not_doubted_away", aClimbThatFallsOffIsNotDoubtedAway},
    {"given_back_it_is_not_taken_with_the_same_step", givenBackItIsNotTakenWithTheSameStep},
    {"under_the_bridge_with_air_over_the_fins", underTheBridgeWithAirOverTheFins},
    {"saved_and_let_go_it_flies_on", savedAndLetGoItFliesOn},
    {"kept_until_a_hand_takes_it_and_then_theirs", keptUntilAHandTakesItAndThenTheirs},
    {"the_stick_held_back_off_the_runway", theStickHeldBackOffTheRunway},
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
