// Nerve's tests (orbit_nerve.h): what flying near and fast is worth. What is held: a street of Dallas flown hands off is told as it is, its gaps as
// wide as the towers stand apart; it changes no flight; the same hands earn the same, to the point and to the bit; another wall is worth as much as the
// first and the same one again half; a chain is its points times its kinds, melts in so many seconds and is banked, and the guard breaks it; without
// the guard all counts twice; each act is what its name says, with its measure; and whatever hands do, the sums are whole and finite. Run one by name
// or all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: a_street_told_as_it_is
// TEST: it_changes_no_flight
// TEST: played_again_it_earns_the_same
// TEST: another_wall_is_new
// TEST: a_chain_multiplies_and_melts
// TEST: the_guard_breaks_it
// TEST: without_it_all_counts_twice
// TEST: what_the_acts_are
// TEST: not_everybodys
// TEST: whole_and_finite
// TEST: about_the_ring

#include "../core/orbit_core.h"
#include "../core/orbit_deck.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_skyline.h"
#include "../core/deck_internal.h"
#include "../core/internal.h"
#include "../core/sea.h"
#include "../core/skyline.h"

#include <cmath>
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

using oc::State;
using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f
const double D2R = oc::D2R, PI = oc::PI;
const char* NAMES[OC_ACT_COUNT] = {"none", "thread", "edge", "shave", "roof", "brink", "shadow", "back", "roll", "loop", "round", "bang", "town", "slide", "still", "under"};

double nerve(int i) { return oc_nerve_out()[i]; }
double times(int act) { return oc_nerve_acts_out()[2 * act]; }
double best(int act) { return oc_nerve_acts_out()[2 * act + 1]; }

struct Dice {   // SplitMix64
    unsigned long long x;
    double u() {
        x += 0x9e3779b97f4a7c15ull;
        unsigned long long z = x;
        z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ull;
        z = (z ^ (z >> 27)) * 0x94d049bb133111ebull;
        return (double)((z ^ (z >> 31)) >> 11) / 9007199254740992.0;
    }
};

void begin(int scene = OC_SCENE_STREETS, bool guard = true) {
    static bool have = false;
    if (!have) { oc_reset(LAT, LON, HDG); have = true; }
    oc_scene(scene);
    oc_guard(guard);
    oc_hands(OC_HANDS_FREE);
    oc_nerve(OC_NERVE_EARTH);
}

// In the air x m east and y m north of the start point and h m up, on a course, going up by `path`, banked by `bank`.
void put(double x, double y, double h, double speed, double course, double path = 0, double bank = 0, double prop = 12000) {
    State& s = oc::g;
    s.prop = prop;
    s.thr = 0.3;
    s.gear = 0;
    s.onGround = 0;
    s.w = {0, 0, 0};
    s.sas = OC_SAS_HOLD;
    s.autoMode = OC_AUTO_OFF;
    const double t = oc::timeOf(s), c = std::cos(oc::WE * t), n = std::sin(oc::WE * t);
    const auto stars = [&](V3 v) { return V3{c * v.x - n * v.y, n * v.x + c * v.y, v.z}; };
    const V3 up = oc::unit(oc::site.u * oc::RE + oc::site.e * x + oc::site.n * y), e = oc::unit(oc::site.e - up * oc::dot(oc::site.e, up)), nn = oc::cross(up, e);
    const V3 ahead = e * std::sin(course) + nn * std::cos(course), way = ahead * std::cos(path) + up * std::sin(path);
    const V3 lift = oc::rotateAbout(up * std::cos(path) - ahead * std::sin(path), way, bank), right = oc::cross(way, lift);
    const double attack = std::cos(bank) * std::fmin(0.2, oc::G0 * (oc::M_DRY + prop) / (0.6 * speed * speed * oc::S_REF * 2.4 + 1)), ca = std::cos(attack), sa = std::sin(attack);
    s.r = stars(up) * (oc::RE + h);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + stars(way) * speed;
    s.q = oc::fromAxes(stars(way * ca + lift * sa), stars(right), stars(way * sa - lift * ca));
    oc::hands = oc::Controls{0, 0, 0, 0.3, 0, 0, 0, 0, 0};
}
// Beside or over a tower of Dallas's, by its number and its own axes: along its east, north, m from its middle.
void putBy(int i, double u, double v, double h, double speed, double course, double bank = 0) {
    const double* t = oc_towers_out() + i * OC_TOWER_FIELDS;
    const double c = std::cos(t[OC_TOWER_TURN]), s = std::sin(t[OC_TOWER_TURN]);
    put(t[0] + c * u - s * v, t[1] + s * u + c * v, h, speed, course - t[OC_TOWER_TURN], 0, bank);
}

// By the platform in the Gulf, m from its middle along the way to the shore and to the right of that, flying so.
void putAtRig(double along, double aside, double h, double speed, double course) {
    const auto flat = [](double a, double b) {
        const double w = OC_GULF_SHORE_DEG * D2R;
        const V3 d = oc::seaPlace(a * std::sin(w) + b * std::cos(w), a * std::cos(w) - b * std::sin(w));
        return V3{oc::RE * oc::dot(d, oc::site.e) / oc::dot(d, oc::site.u), oc::RE * oc::dot(d, oc::site.n) / oc::dot(d, oc::site.u), 0};
    };
    const V3 at = flat(along, aside), on = flat(along + 100 * std::cos(course), aside + 100 * std::sin(course)) - at;
    put(at.x, at.y, h, speed, std::atan2(on.x, on.y));
}

struct Flight { std::vector<oc::NerveCall> calls; int saved = 0, banked = 0; double lost = 0; };
// Flies so many seconds by a hand that is asked at every step, and keeps what was called.
Flight fly(double secs, const std::function<void(double)>& hand = [](double) {}) {
    Flight f;
    const State& s = oc::g;
    int seen = s.nerve.called, ends = s.nerve.ends;
    for (int k = 0; k < secs * 50 && !s.crashed; ++k) {
        hand(k * OC_DT);
        oc_step(1);
        CHECK(s.nerve.called - seen <= oc::NERVE_CALLS, "%d acts in one step", s.nerve.called - seen);
        for (; seen < s.nerve.called; ++seen) f.calls.push_back(s.nerve.calls[seen % oc::NERVE_CALLS]);
        if (s.nerve.ends > ends) {
            ends = s.nerve.ends;
            if (s.nerve.end == OC_NERVE_SAVED) { ++f.saved; f.lost += s.nerve.endWorth; } else ++f.banked;
        }
    }
    return f;
}
int count(const Flight& f, int act) { int n = 0; for (const auto& c : f.calls) n += c.act == act; return n; }
double sum(const Flight& f, int act = 0) { double n = 0; for (const auto& c : f.calls) if (!act || c.act == act) n += c.worth; return n; }

void aStreetToldAsItIs() {
    begin();
    // the four pairs of towers that stand on the street's two sides, from the table the page draws them by: how far apart they are
    std::vector<double> wide;
    const double* t = oc_towers_out();
    const V3 mid = oc::blockAt(0, 0, 0);
    const double c = std::cos(t[OC_TOWER_TURN]), s = std::sin(t[OC_TOWER_TURN]);
    for (int block = 2; block >= -1; --block) {
        double low = 0, high = 0;
        for (int i = 0; i < 74; ++i) {
            const double* p = t + i * OC_TOWER_FIELDS;
            const double u = c * (p[0] - mid.x) + s * (p[1] - mid.y), v = -s * (p[0] - mid.x) + c * (p[1] - mid.y);
            if (std::fabs(u - 95 * block) > 5) continue;
            if (std::fabs(v + 190) < 5) low = p[OC_TOWER_DEEP] / 2;
            if (std::fabs(v + 95) < 5) high = p[OC_TOWER_DEEP] / 2;
        }
        wide.push_back(95 - low - high);
    }
    const Flight f = fly(24);
    CHECK(count(f, OC_ACT_THREAD) == 4 && wide.size() == 4, "%d gaps", count(f, OC_ACT_THREAD));
    int k = 0;
    for (const auto& a : f.calls)
        if (a.act == OC_ACT_THREAD && k < 4) {
            std::printf("  between two walls %.1f m apart, %.1f by their table: %.0f points\n", a.size, wide[k], a.worth);
            CHECK(std::fabs(a.size - wide[k]) < 0.6, "%.2f and %.2f", a.size, wide[k]);
            ++k;
        }
    CHECK(count(f, OC_ACT_TOWN) == 1 && f.saved == 0 && f.banked == 1, "through town %d times, saved %d, banked %d", count(f, OC_ACT_TOWN), f.saved, f.banked);
    std::printf("  hands off through the street: %d acts, banked at %.0f\n", (int)f.calls.size(), nerve(OC_NERVE_BANK));
    CHECK(nerve(OC_NERVE_BANK) > 3 * sum(f) && nerve(OC_NERVE_BEST) == nerve(OC_NERVE_BANK), "%.0f of %.0f", nerve(OC_NERVE_BANK), sum(f));   // three kinds, and what ran besides
}

// A child at the keys, from a seed; one that likes the towers and turns back to them when it has flown past.
std::function<void(double)> child(unsigned long long seed) {
    Dice d{seed};
    double next = 0;
    return [=](double t) mutable {
        const State& s = oc::g;
        const V3 p = oc::fromStart(oc::earthFixed(s.r, oc::timeOf(s))), v = oc::alongStart(oc::earthFixed(s.v - oc::cross(V3{0, 0, oc::WE}, s.r), oc::timeOf(s))), mid = oc::blockAt(0, 0, 0);
        if (std::hypot(p.x - mid.x, p.y - mid.y) > 1000) {
            const oc::Local L = oc::localOf(s);
            const double to = oc::wrap(std::atan2(mid.x - p.x, mid.y - p.y) - std::atan2(v.x, v.y)), bank = oc::clampd(3 * to, -1.3, 1.3), want = 60 + 60 * (double)(seed % 3);
            oc::hands.roll = oc::clampd(1.5 * oc::wrap(bank - L.roll) - 0.4 * s.w.x, -1, 1);
            oc::hands.pitch = oc::clampd(0.4 * std::fabs(bank) + 0.004 * (want - L.alt) - 0.012 * L.vs, -0.6, 1);
            oc::hands.yaw = 0;
            oc::hands.throttle = 0.6;
            next = t;
            return;
        }
        if (t < next) return;
        next = t + 0.2 + 1.6 * d.u();
        const auto key = [&](double rest) { const double u = d.u(); return u < rest ? 0.0 : u < rest + (1 - rest) / 2 ? 1.0 : -1.0; };
        oc::hands.pitch = d.u() < 0.55 ? 0.6 * d.u() : key(0.4);
        oc::hands.roll = key(0.45);
        oc::hands.yaw = key(0.9);
        oc::hands.throttle = 0.2 + 0.8 * d.u();
    };
}

void itChangesNoFlight() {
    const auto flown = [](int how) {
        begin();
        if (how != 1) oc_nerve(OC_NERVE_OFF);
        const auto hand = child(7);
        auto h = hand;
        for (int k = 0; k < 60 * 50; ++k) { h(k * OC_DT); oc_step(1); }
        return oc::g;
    };
    const State with = flown(1), without = flown(0);
    CHECK(with.nerve.called > 0 && without.nerve.called == 0, "%d acts, and %d", with.nerve.called, without.nerve.called);
    CHECK(!std::memcmp(&with.r, &without.r, sizeof with.r) && !std::memcmp(&with.v, &without.v, sizeof with.v) && !std::memcmp(&with.q, &without.q, sizeof with.q) &&
              !std::memcmp(&with.w, &without.w, sizeof with.w) && with.prop == without.prop && with.guard.saves == without.guard.saves,
          "a flight that is scored went another way");
    // and switched off it leaves nothing in the hash
    begin();
    oc_nerve(OC_NERVE_OFF);
    const unsigned bare = oc_hash();
    oc_nerve(OC_NERVE_EARTH);
    CHECK(oc_hash() != bare, "the score is not in the hash while it is on");
    oc_nerve(OC_NERVE_OFF);
    CHECK(oc_hash() == bare, "%08x and %08x", oc_hash(), bare);
}

void playedAgainItEarnsTheSame() {
    for (int seed = 1; seed <= 6; ++seed) {
        unsigned hash[2];
        double bank[2];
        for (int way = 0; way < 2; ++way) {
            begin();
            auto hand = child((unsigned long long)seed);
            for (int k = 0; k < 90 * 50; k += 5) {
                hand(k * OC_DT);
                if (way) oc_step(5);
                else for (int i = 0; i < 5; ++i) { oc_step(1); oc_out(); oc_nerve_out(); }
            }
            hash[way] = oc_hash();
            bank[way] = nerve(OC_NERVE_BANK);
        }
        CHECK(hash[0] == hash[1] && bank[0] == bank[1], "seed %d: %08x and %08x, %.0f and %.0f", seed, hash[0], hash[1], bank[0], bank[1]);
        std::printf("  child %d: %.0f points, twice\n", seed, bank[0]);
    }
    // and the hash knows all of it: what the chain is made of, what is being done, what it was done at, and what was banked
    const State was = oc::g;
    const unsigned h = oc_hash();
    const auto touched = [&](const char* what, const std::function<void(oc::NerveState&)>& f) {
        oc::g = was;
        f(oc::g.nerve);
        CHECK(oc_hash() != h, "%s is not in the hash", what);
    };
    touched("the bank", [](oc::NerveState& n) { n.bank += 10; });
    touched("the chain", [](oc::NerveState& n) { n.sum += 1; });
    touched("its kinds", [](oc::NerveState& n) { n.had[OC_ACT_LOOP] += 1; });
    touched("what it was done at", [](oc::NerveState& n) { n.seen[3].times += 1; });
    touched("an act called", [](oc::NerveState& n) { n.calls[2].worth += 10; });
    touched("the brink", [](oc::NerveState& n) { n.doing.brink += 0.1; });
    touched("the floor over it", [](oc::NerveState& n) { n.doing.under += 1; });
    oc::g = was;
    CHECK(oc_hash() == h, "put back it is not the same");
}

// The same street again in one chain: the craft put back to its start with the chain as it was.
void anotherWallIsNew() {
    begin();
    const State start = oc::g;
    const Flight one = fly(12);
    const oc::NerveState kept = oc::g.nerve;
    oc::g = start;
    oc::g.nerve = kept;
    oc::g.nerve.left = OC_NERVE_MELT_S * 2;
    oc::g.nerve.doing = oc::NerveDoing{};
    const Flight two = fly(12);
    std::vector<double> a, b;
    for (const auto& c : one.calls) if (c.act == OC_ACT_THREAD) a.push_back(c.worth);
    for (const auto& c : two.calls) if (c.act == OC_ACT_THREAD) b.push_back(c.worth);
    CHECK(a.size() == 4 && b.size() == 4, "%d and %d", (int)a.size(), (int)b.size());
    for (size_t i = 0; i < a.size() && i < b.size(); ++i) CHECK(std::fabs(b[i] - a[i] / 2) <= 5.01, "gap %d: %.0f, and again %.0f", (int)i + 1, a[i], b[i]);
    CHECK(a.size() == 4 && a[1] > a[0], "the narrower gap is worth no more: %.0f and %.0f", a.size() > 1 ? a[1] : 0, a.empty() ? 0 : a[0]);
    std::printf("  four gaps for %.0f, the same four again for %.0f\n", sum(one, OC_ACT_THREAD), sum(two, OC_ACT_THREAD));
}

void aChainMultipliesAndMelts() {
    begin();
    fly(12.1);
    CHECK(nerve(OC_NERVE_LINKS) == 3 && nerve(OC_NERVE_WORTH) == 3 * nerve(OC_NERVE_SUM), "%.0f times %.0f is %.0f", nerve(OC_NERVE_LINKS), nerve(OC_NERVE_SUM), nerve(OC_NERVE_WORTH));
    const double last = oc::g.nerve.calls[(oc::g.nerve.called - 1) % oc::NERVE_CALLS].at * OC_DT, worth = nerve(OC_NERVE_WORTH);
    while (nerve(OC_NERVE_ENDS) < 1 && oc_out()[OC_T] < last + 60) oc_step(1);
    std::printf("  out over the fields it melts in %.2f s, and is banked at %.0f\n", oc_out()[OC_T] - last, nerve(OC_NERVE_BANK));
    CHECK(std::fabs(oc_out()[OC_T] - last - OC_NERVE_MELT_S) < 0.06, "%.2f s", oc_out()[OC_T] - last);
    CHECK(nerve(OC_NERVE_END) == OC_NERVE_BANKED && nerve(OC_NERVE_BANK) == worth, "%.0f of %.0f", nerve(OC_NERVE_BANK), worth);
    // a hard turn low down holds it three times as long
    begin();
    fly(12.1);
    const Flight f = fly(9, [](double t) { oc::hands.roll = t < 0.42 ? -1 : 0; oc::hands.pitch = t > 0.5 ? 0.85 : 0; oc::hands.throttle = 0.9; });
    CHECK(f.banked == 0 && f.saved == 0, "pulled round, it was banked %d times and saved %d", f.banked, f.saved);
    std::printf("  pulled round low down it is still there after 9 s, %.0f %% left\n", 100 * nerve(OC_NERVE_LEFT));
}

void theGuardBreaksIt() {
    begin();
    fly(12);
    const double worth = nerve(OC_NERVE_WORTH);
    CHECK(worth > 1000, "%.0f", worth);
    const Flight f = fly(6, [](double) { oc::hands.pitch = -1; });   // the nose down at the streets
    CHECK(f.saved >= 1 && !oc::g.crashed, "saved %d times, crashed %d", f.saved, oc::g.crashed);
    CHECK(nerve(OC_NERVE_BANK) == 0 && f.lost >= worth, "banked %.0f, lost %.0f of %.0f", nerve(OC_NERVE_BANK), f.lost, worth);
    std::printf("  a chain of %.0f, the nose pushed down, and the guard: it is gone\n", f.lost);
    // what was banked before stays
    begin();
    fly(24);
    const double bank = nerve(OC_NERVE_BANK);
    fly(8, [](double) { oc::hands.pitch = -1; });
    CHECK(oc::g.guard.saves > 0 && bank > 0 && nerve(OC_NERVE_BANK) >= bank, "%.0f and then %.0f", bank, nerve(OC_NERVE_BANK));
}

void withoutItAllCountsTwice() {
    begin(OC_SCENE_STREETS, true);
    const Flight with = fly(24);
    const double bank = nerve(OC_NERVE_BANK);
    begin(OC_SCENE_STREETS, false);
    const Flight without = fly(24);
    CHECK(with.calls.size() == without.calls.size(), "%d and %d acts", (int)with.calls.size(), (int)without.calls.size());
    for (size_t i = 0; i < with.calls.size() && i < without.calls.size(); ++i) CHECK(std::fabs(without.calls[i].worth - 2 * with.calls[i].worth) <= 10.01, "%.0f and %.0f", with.calls[i].worth, without.calls[i].worth);
    CHECK(std::fabs(nerve(OC_NERVE_BANK) / bank - 2) < 0.03 && nerve(OC_NERVE_TIMES) == 2, "%.0f and %.0f", bank, nerve(OC_NERVE_BANK));
    std::printf("  the street with the guard %.0f, without it %.0f\n", bank, nerve(OC_NERVE_BANK));
    fly(20, [](double) { oc::hands.pitch = -1; });
    CHECK(oc::g.crashed && nerve(OC_NERVE_WHY) == OC_NERVE_NO_WRECK, "the ground was not real");
}

// Each act done as its name says, by a hand with free hands, and told once, with its measure.
void whatTheActsAre() {
    const double* t = oc_towers_out();
    struct Try { int act; double lo, hi; std::function<void()> from; std::function<void(double)> hand; double secs; };
    const auto nothing = [](double) {};
    // the tallest of Dallas's, and how high it and its neighbours stand
    begin();
    int tall = 0;
    for (int i = 1; i < 74; ++i) if (t[i * OC_TOWER_FIELDS + OC_TOWER_TALL] > t[tall * OC_TOWER_FIELDS + OC_TOWER_TALL]) tall = i;
    const double* T = t + tall * OC_TOWER_FIELDS;
    const Try tries[] = {
        {OC_ACT_ROLL, 20, 70, [] { put(6000, 9000, 70, 190, 1); }, [](double s) { oc::hands.roll = s < 2.35 ? 1 : 0; oc::hands.pitch = 0.05; oc::hands.throttle = 0.6; }, 3},
        {OC_ACT_LOOP, 30, 299, [] { put(6000, 9000, 90, 230, 1); }, [](double s) { oc::hands.pitch = s < 17 ? 1 : 0; oc::hands.throttle = 1; }, 17},
        {OC_ACT_BACK, 8, 40, [] { put(6000, 9000, 26, 190, 1, 0.05, PI); }, [](double) { oc::hands.pitch = -0.3; }, 1.6},
        {OC_ACT_BRINK, 0.4, 2, [] { put(6000, 9000, 420, 190, 1, -0.7); }, [](double s) { oc::hands.pitch = s > 1.05 ? 1 : 0; oc::hands.throttle = 1; }, 6},
        {OC_ACT_SHADOW, 5, 18, [] { put(6000, 9000, 16, 180, 1); }, nothing, 2.6},
        {OC_ACT_ROUND, 5, 9.5, [] { put(6000, 9000, 120, 190, 1, 0, 1.36); }, [](double) { oc::hands.pitch = 0.8; oc::hands.throttle = 1; }, 9},
        {OC_ACT_BANG, 60, 300, [] { put(6000, 9000, 170, 333, 1); }, [](double) { oc::hands.throttle = 1; }, 8},
        {OC_ACT_ROOF, 2, 20, [&] { putBy(tall, 0, -300, T[OC_TOWER_TALL] + 12, 170, 0); }, nothing, 3},
        {OC_ACT_SHAVE, 2, 20, [&] { putBy(tall, T[OC_TOWER_WIDE] / 2 + 9 + 8, -300, 170, 170, 0); }, nothing, 3},
        {OC_ACT_EDGE, 40, 70, [&] { const V3 p = oc::blockAt(0, 47.5, -95 - 60); put(p.x, p.y, 90, 170, -T[OC_TOWER_TURN], 0.06, 1.35); }, [](double) { oc::hands.throttle = 0.6; }, 0.5},
        {OC_ACT_UNDER, 2.5, 4.5, [] { putAtRig(8, -260, 12, 150, PI / 2); }, nothing, 3},
        {OC_ACT_SLIDE, 6, 40, [] { put(6000, 9000, 260, 46, 1, 1.5); }, [](double s) { oc::hands.throttle = s > 6.4 ? 1 : 0; }, 13},
    };
    for (const Try& y : tries) {
        begin(y.act == OC_ACT_UNDER ? OC_SCENE_GULF : OC_SCENE_STREETS, y.act != OC_ACT_SLIDE && y.act != OC_ACT_UNDER);
        y.from();
        oc::g.nerve = oc::NerveState{};
        oc::g.nerve.on = OC_NERVE_EARTH;
        oc::g.nerve.bangs = oc::g.boom.crossings;
        const Flight f = fly(y.secs, y.hand);
        std::printf("  %-7s", NAMES[y.act]);
        for (const auto& c : f.calls) std::printf(" %s %.1f (+%.0f)", NAMES[c.act], c.size, c.worth);
        std::printf("%s\n", f.saved || oc::g.guard.saves ? ", saved" : "");
        CHECK(count(f, y.act) == 1, "%s called %d times", NAMES[y.act], count(f, y.act));
        CHECK(times(y.act) == count(f, y.act) && best(y.act) >= y.lo && best(y.act) <= y.hi, "%s, of a size %.2f", NAMES[y.act], best(y.act));
    }
    // a wall is as near on the right as on the left, and a gap gone through leaning a little is not on edge
    const auto by = [&](double course) {
        begin();
        putBy(tall, T[OC_TOWER_WIDE] / 2 + 9 + 8, course > 1 ? 300 : -300, 170, 170, course);
        oc::g.nerve = oc::NerveState{};
        oc::g.nerve.on = OC_NERVE_EARTH;
        fly(3);
        return best(OC_ACT_SHAVE);
    };
    const double left = by(0), right = by(PI);
    CHECK(left > 2 && std::fabs(left - right) < 1.5, "the same wall %.1f m off on the left and %.1f on the right", left, right);
    begin();
    { const V3 p = oc::blockAt(0, 47.5, -95 - 60); put(p.x, p.y, 90, 170, -T[OC_TOWER_TURN], 0.03, 0.5); }
    oc::g.nerve = oc::NerveState{};
    oc::g.nerve.on = OC_NERVE_EARTH;
    fly(0.5);
    CHECK(times(OC_ACT_THREAD) == 1 && times(OC_ACT_EDGE) == 0, "leaning 29 degrees: %.0f threaded, %.0f on edge", times(OC_ACT_THREAD), times(OC_ACT_EDGE));
    // and the same a long way up are none of them
    for (const Try& y : tries) if (y.act == OC_ACT_ROLL || y.act == OC_ACT_LOOP || y.act == OC_ACT_ROUND || y.act == OC_ACT_BANG) {
        begin();
        y.from();
        oc::g.r = oc::g.r + oc::unit(oc::g.r) * 1200;
        const int bangs = oc::g.boom.crossings;
        const Flight f = fly(y.secs + 2, y.hand);
        CHECK(sum(f) == 0, "%s at 1,200 m and more: %.0f points", NAMES[y.act], sum(f));
        if (y.act == OC_ACT_BANG) CHECK(oc::g.boom.crossings > bangs, "it never went through Mach 1 up there");
    }
    // standing still beside a wall, on the drive, held there: four seconds of it
    begin();
    putBy(tall, 0, -T[OC_TOWER_DEEP] / 2 - 30, 90, 1, 0);
    oc::g.nerve = oc::NerveState{};
    oc::g.nerve.on = OC_NERVE_EARTH;
    const State held = oc::g;
    for (int k = 0; k < 230; ++k) {   // the craft put back where it was at each step: what holds it there is not nerve's to ask
        const oc::NerveState n = oc::g.nerve;
        const long long at = oc::g.n;
        oc::g = held;
        oc::g.nerve = n;
        oc::g.n = at + 1;
        const double th = oc::WE * OC_DT * (double)(oc::g.n - held.n), c = std::cos(th), q = std::sin(th);
        oc::g.r = {c * held.r.x - q * held.r.y, q * held.r.x + c * held.r.y, held.r.z};
        oc::g.v = oc::cross(V3{0, 0, oc::WE}, oc::g.r);
        oc::nerveAfterStep(oc::g);
    }
    oc::writeOut();
    CHECK(times(OC_ACT_STILL) == 1 && best(OC_ACT_STILL) > 5 && best(OC_ACT_STILL) < 40, "stood still %.0f times, %.1f m off", times(OC_ACT_STILL), best(OC_ACT_STILL));
    std::printf("  still   %.1f m from the wall\n", best(OC_ACT_STILL));
}

void notEverybodys() {
    // a crew through the same town: nothing
    begin();
    fly(12);
    const double worth = nerve(OC_NERVE_WORTH);
    oc_auto(OC_AUTO_RETURN);
    oc_step(1);
    CHECK(nerve(OC_NERVE_BANK) == worth && nerve(OC_NERVE_END) == OC_NERVE_BANKED, "given away, a chain of %.0f was banked at %.0f", worth, nerve(OC_NERVE_BANK));
    oc_step(500);
    CHECK(nerve(OC_NERVE_WHY) == OC_NERVE_NO_CREW && nerve(OC_NERVE_SUM) == 0 && nerve(OC_NERVE_BANK) == worth, "a crew earned %.0f", nerve(OC_NERVE_BANK) - worth);
    // on the runway and in orbit
    begin(OC_SCENE_RUNWAY);
    oc_auto(OC_AUTO_OFF);
    oc_step(200);
    CHECK(nerve(OC_NERVE_WHY) == OC_NERVE_NO_GROUND && nerve(OC_NERVE_SUM) == 0, "why %.0f, %.0f points standing still", nerve(OC_NERVE_WHY), nerve(OC_NERVE_SUM));
    begin(OC_SCENE_PORT);
    oc_step(200);
    CHECK(nerve(OC_NERVE_WHY) == OC_NERVE_NO_HIGH && nerve(OC_NERVE_SUM) == 0, "why %.0f, %.0f points at the hub", nerve(OC_NERVE_WHY), nerve(OC_NERVE_SUM));
    // low over the ground with the wheels down is a landing's to be; with them up it is an act (what_the_acts_are)
    begin();
    put(6000, 9000, 16, 100, 1);
    oc::g.gear = 1;
    oc::hands.gearDown = 1;
    const Flight low = fly(2.6);
    CHECK(!count(low, OC_ACT_SHADOW) && nerve(OC_NERVE_GAP) > 100, "%d acts, the ground %.1f m off with the wheels down", (int)low.calls.size(), nerve(OC_NERVE_GAP));
    // coming in to land the ground is no act, and nor is touching it
    begin(OC_SCENE_FINAL);
    const Flight f = fly(60);
    CHECK(f.calls.empty() && nerve(OC_NERVE_BANK) == 0, "%d acts with the wheels down", (int)f.calls.size());
}

// ---- about the Ring --------------------------------------------------------------------------------------------------

// In the open Ring's band: th degrees about the axis from spoke 0, c m across from the middle, h m over the floor, going spinward at `along` m/s and across
// at `across`, level, its nose the way it goes along the floor, banked by `bank`. k steps after the flight as it was: carried, as test_job's lap is.
void ride(const State& was, int k, double th, double c, double h, double along, double across = 0, double bank = 0) {
    State& s = oc::g;
    const oc::NerveState kept = s.nerve;
    s = was;
    s.nerve = kept;
    s.n = was.n + k;
    s.gear = 0;
    s.autoMode = OC_AUTO_OFF;
    const oc::deck::Frame f = oc::deck::frameAt(oc::timeOf(s));
    const double a = th * D2R, rho = OC_RING_FLOOR_M - h;
    const V3 out = oc::deck::fromRing(f, {std::sin(a), 0, std::cos(a)}), spin = oc::deck::fromRing(f, {std::cos(a), 0, -std::sin(a)}), axis = f.y, at = out * rho + axis * c;
    const V3 nose = oc::unit(spin * along + axis * across), down = oc::rotateAbout(out, nose, bank);
    s.r = f.c + at;
    s.v = f.vc + oc::cross(axis * OC_RING_SPIN, at) + spin * along + axis * across;
    s.q = oc::fromAxes(nose, oc::cross(down, nose), down);
    s.w = {0, 0, 0};
    oc::nerveAfterStep(s);
}

// Nerve about the Ring, asked for: low over its floor, along a wall, under a yoke with little over the back, straight at a wall and away; each wall of each
// sixth of the wheel a thing of its own. Not asked for, or in a crew's hands, nothing. And flown for real from the floor's start point, the drive wide open:
// through Mach 1 under the air's top, called; and the flight the one it is with nerve off.
void aboutTheRing() {
    begin(OC_SCENE_FLOOR);
    const State was = oc::g;
    const double R = OC_RING_FLOOR_M, half = oc::reaches({0, 1, 0}), low = oc::reaches({0, 0, 1}), high = oc::reaches({0, 0, -1});
    const auto run = [&](int mode, double secs, const std::function<void(int, double)>& at) {
        oc::g = was;
        oc_nerve(OC_NERVE_OFF);
        oc_nerve(mode);
        for (int k = 0; k < (int)(secs / OC_DT); ++k) at(k, k * OC_DT);
        oc::writeOut();
    };
    // low: 10 m of air under it at 200 m/s against the spin, three seconds
    const double th0 = 100;   // degrees: off the deck, between two spokes
    run(OC_NERVE_RING, 3, [&](int k, double t) { ride(was, k, th0 - 200 * t / R / D2R, 0, 10 + low, -200); });
    std::printf("  over the floor: %.1f m under it, %.0f m/s past it, %.0f points a second; on its shadow %.0f times, the lowest %.1f m\n", nerve(OC_NERVE_GAP), nerve(OC_NERVE_PAST), nerve(OC_NERVE_RUNS), times(OC_ACT_SHADOW),
                best(OC_ACT_SHADOW));
    CHECK(nerve(OC_NERVE_WHY) == OC_NERVE_NO_NONE && std::fabs(nerve(OC_NERVE_GAP) - 10) < 0.01 && std::fabs(nerve(OC_NERVE_PAST) - 200) < 0.5 && nerve(OC_NERVE_RUNS) > 100, "why %.0f, gap %.2f, past %.1f, %.0f a second", nerve(OC_NERVE_WHY),
          nerve(OC_NERVE_GAP), nerve(OC_NERVE_PAST), nerve(OC_NERVE_RUNS));
    CHECK(times(OC_ACT_SHADOW) == 1 && std::fabs(best(OC_ACT_SHADOW) - 10) < 0.01 && nerve(OC_NERVE_SUM) > 300, "on its shadow %.0f times, %.2f m, the chain at %.0f", times(OC_ACT_SHADOW), best(OC_ACT_SHADOW), nerve(OC_NERVE_SUM));
    // the same, not asked for about the Ring; and asked for, with the wheels down, which is a landing
    run(OC_NERVE_EARTH, 3, [&](int k, double t) { ride(was, k, th0 - 200 * t / R / D2R, 0, 10 + low, -200); });
    CHECK(nerve(OC_NERVE_WHY) == OC_NERVE_NO_HIGH && nerve(OC_NERVE_ACTS) == 0 && nerve(OC_NERVE_SUM) == 0, "not asked for: why %.0f, %.0f acts", nerve(OC_NERVE_WHY), nerve(OC_NERVE_ACTS));
    run(OC_NERVE_RING, 3, [&](int k, double t) { ride(was, k, th0 - 200 * t / R / D2R, 0, 10 + low, -200); oc::g.gear = 1; oc::g.nerve = oc::NerveState{}; oc::g.nerve.on = OC_NERVE_RING; oc::nerveAfterStep(oc::g); });
    CHECK(nerve(OC_NERVE_GAP) == 999 && nerve(OC_NERVE_ACTS) == 0, "the wheels down: gap %.1f, %.0f acts", nerve(OC_NERVE_GAP), nerve(OC_NERVE_ACTS));
    // along a wall: 8 m from the lowest terrace's face and under its top, then away; the other wall is as good as new, the same one again worth half
    const double beside = OC_RING_LAND_M - half - 8;
    const auto along = [&](double th, double side) { return [&, th, side](int k, double t) { ride(was, k, th - 200 * t / R / D2R, t < 2 ? side * beside : side * 200, 5 + low, -200); }; };
    double worth[3];
    oc::g = was; oc_nerve(OC_NERVE_OFF); oc_nerve(OC_NERVE_RING);
    int n = 0;
    for (const double side : {1.0, -1.0, 1.0}) {
        const auto leg = along(th0, side);
        for (int k = 0; k < 125; ++k) leg(k, k * OC_DT);
        oc::writeOut();
        worth[n++] = oc_nerve_calls_out()[OC_CALL_WORTH];
        CHECK(oc_nerve_calls_out()[OC_CALL_ACT] == OC_ACT_SHAVE && std::fabs(oc_nerve_calls_out()[OC_CALL_SIZE] - 8) < 0.01, "the last act %s, %.2f m", NAMES[(int)oc_nerve_calls_out()[OC_CALL_ACT]], oc_nerve_calls_out()[OC_CALL_SIZE]);
    }
    std::printf("  along a wall 8 m off at 200 m/s: %.0f points; the other wall %.0f; the first again %.0f\n", worth[0], worth[1], worth[2]);
    CHECK(times(OC_ACT_SHAVE) == 3 && worth[1] == worth[0] && std::fabs(worth[2] - worth[0] / 2) <= 10, "%.0f, %.0f, %.0f points, %.0f times", worth[0], worth[1], worth[2], times(OC_ACT_SHAVE));
    // the next sixth's wall is another: the same side, a spoke on
    for (int k = 0; k < 125; ++k) along(th0 + 60, 1.0)(k, k * OC_DT);
    oc::writeOut();
    CHECK(oc_nerve_calls_out()[OC_CALL_WORTH] == worth[0], "the next sixth's wall: %.0f points for %.0f", oc_nerve_calls_out()[OC_CALL_WORTH], worth[0]);
    // under a yoke, spoke 2's: 25 m of air over its back, 240 m up; and 100 m up, which is under it and nothing
    for (const double room : {25.0, 200.0}) {
        run(OC_NERVE_RING, 2.4, [&](int k, double t) { ride(was, k, 120 + (240 - 200 * t) / R / D2R, 0, OC_RING_FLOOR_M - OC_YOKE_R1_M - room - high, -200); });
        std::printf("  under a yoke with %.0f m over its back: called %.0f times, %.1f m\n", room, times(OC_ACT_UNDER), best(OC_ACT_UNDER));
        CHECK(room < 60 ? times(OC_ACT_UNDER) == 1 && std::fabs(best(OC_ACT_UNDER) - room) < 0.01 : times(OC_ACT_UNDER) == 0, "%.0f m over its back: %.0f times, %.2f m", room, times(OC_ACT_UNDER), best(OC_ACT_UNDER));
    }
    // straight at a wall at 150 m/s across, its nose first, 6 m up, which is under the lowest terrace's top; and away with 1.2 s left
    const double nose = oc::reaches({1, 0, 0});
    run(OC_NERVE_RING, 4, [&](int k, double t) { const double turn = (OC_RING_LAND_M - nose - 2 - 100) / 150 - 1.2; ride(was, k, th0, t < turn ? 100 + 150 * t : 100 + 150 * turn - 150 * (t - turn), 6 + low, 0, t < turn ? 150 : -150); });
    std::printf("  at a wall at 150 m/s, and away: the brink %.0f times, %.2f s left\n", times(OC_ACT_BRINK), best(OC_ACT_BRINK));
    CHECK(times(OC_ACT_BRINK) == 1 && std::fabs(best(OC_ACT_BRINK) - 1.2) < 0.12, "the brink %.0f times, %.2f s", times(OC_ACT_BRINK), best(OC_ACT_BRINK));
    // level along the floor at 400 m/s, 30 m up, it flies at nothing: the floor's curve is followed
    run(OC_NERVE_RING, 3, [&](int k, double t) { ride(was, k, th0 - 400 * t / R / D2R, 0, 30 + low, -400); });
    CHECK(times(OC_ACT_BRINK) == 0 && oc::g.nerve.doing.brink == 0, "level over the floor it is on the brink: %.2f s", oc::g.nerve.doing.brink);

    // flown: from the start point with the drive wide open, the nose by the height, to Mach 1.1; with nerve about the Ring, about the Earth only, and off
    struct Flown { V3 r, v; double bang, banged, mach, bank; } flown[3];
    int i = 0;
    for (const int mode : {(int)OC_NERVE_RING, (int)OC_NERVE_EARTH, (int)OC_NERVE_OFF}) {
        begin(OC_SCENE_FLOOR);
        oc_nerve(mode);
        double trim = 2;
        for (int k = 0; k < 25 * 50; ++k) {
            const double* d = oc_deck_out();
            const double v = std::fmax(60.0, -d[OC_DECK_ALONG]), off = 35 - d[OC_DECK_HEIGHT];
            trim = std::fmax(-3.0, std::fmin(8.0, trim + 0.002 * off * 57.3 / v * 0.2));
            const double nose = (trim + (0.15 * off - 0.6 * d[OC_DECK_VERTICAL]) * 57.3 / v) * D2R;
            oc_controls(std::fmax(-1.0, std::fmin(1.0, (nose - oc::g.thetaT) / (8 * D2R))), 0, 0, 1, 0, 0, 0, 0, 0);
            oc_step(1);
        }
        flown[i++] = {oc::g.r, oc::g.v, times(OC_ACT_BANG), best(OC_ACT_BANG), oc_out()[OC_MACH], nerve(OC_NERVE_BANK) + nerve(OC_NERVE_WORTH)};
    }
    std::printf("  flown from the floor's start, the drive wide open, 25 s: Mach %.2f; through Mach 1 called %.0f times, %.0f m over the floor; %.0f points\n", flown[0].mach, flown[0].bang, flown[0].banged, flown[0].bank);
    CHECK(flown[0].mach > 1.1 && flown[0].bang == 1 && flown[0].banged > 15 && flown[0].banged < 70 && flown[0].bank > 500, "Mach %.2f, %.0f bangs at %.1f m, %.0f points", flown[0].mach, flown[0].bang, flown[0].banged, flown[0].bank);
    CHECK(flown[1].bang == 0 && flown[1].bank == 0, "not asked for about the Ring: %.0f bangs, %.0f points", flown[1].bang, flown[1].bank);
    for (int j : {1, 2}) CHECK(std::memcmp(&flown[j].r, &flown[0].r, sizeof(V3)) == 0 && std::memcmp(&flown[j].v, &flown[0].v, sizeof(V3)) == 0, "the flight is another with nerve %s", j == 1 ? "about the Earth" : "off");
}

void wholeAndFinite() {
    double most = 0;
    int acts = 0, saves = 0;
    for (int seed = 11; seed <= 20; ++seed) {
        begin(OC_SCENE_STREETS, seed % 4 != 0);
        auto hand = child((unsigned long long)seed);
        double bank = 0;
        for (int k = 0; k < 100 * 50 && !oc::g.crashed; ++k) {
            hand(k * OC_DT);
            oc_step(1);
            const oc::NerveState& n = oc::g.nerve;
            bool fine = true;
            for (int i = 0; i < OC_NERVE_OUT_COUNT; ++i) fine = fine && std::isfinite(nerve(i));
            fine = fine && n.sum == std::floor(n.sum) && n.bank == std::floor(n.bank) && n.bank >= bank && nerve(OC_NERVE_LEFT) >= 0 && nerve(OC_NERVE_LEFT) <= 1 && n.hot >= 0 && n.hot <= 1 && n.gap >= 0;
            if (!fine) { CHECK(fine, "seed %d at %.2f s: sum %.3f bank %.3f left %.3f hot %.3f gap %.3f", seed, k * OC_DT, n.sum, n.bank, n.left, n.hot, n.gap); break; }
            bank = n.bank;
        }
        most = std::fmax(most, bank);
        acts += oc::g.nerve.called;
        saves += oc::g.guard.saves;
    }
    std::printf("  ten children, a hundred seconds each: %d acts, %d saves, %.0f points at the most\n", acts, saves, most);
    CHECK(acts > 10, "%d acts", acts);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"a_street_told_as_it_is", aStreetToldAsItIs},
    {"it_changes_no_flight", itChangesNoFlight},
    {"played_again_it_earns_the_same", playedAgainItEarnsTheSame},
    {"another_wall_is_new", anotherWallIsNew},
    {"a_chain_multiplies_and_melts", aChainMultipliesAndMelts},
    {"the_guard_breaks_it", theGuardBreaksIt},
    {"without_it_all_counts_twice", withoutItAllCountsTwice},
    {"what_the_acts_are", whatTheActsAre},
    {"not_everybodys", notEverybodys},
    {"whole_and_finite", wholeAndFinite},
    {"about_the_ring", aboutTheRing},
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
