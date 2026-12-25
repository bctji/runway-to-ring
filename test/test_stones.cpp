// Stones on their way to the hub (orbit_stones.h): that they come to the port when it is said they will; that the drive's plume pushes one by the share it
// stops, and no more than there is; what the holds point at among them; that a touch is a touch; that three can be blown away by hand in the time there is;
// and that where none have been let go nothing is there.
//
// TEST: they_come_when_it_is_said
// TEST: a_push_is_what_the_plume_has
// TEST: the_holds_point_by_the_next
// TEST: a_touch_is_a_touch
// TEST: three_blown_away_by_braking
// TEST: none_and_nothing_changes

#include "../core/orbit_core.h"
#include "../core/orbit_job.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_stones.h"
#include "../core/deck_internal.h"
#include "../core/internal.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <initializer_list>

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
const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double head(int i) { return oc_stones_out()[i]; }
double of(int i, int k) { return oc_stones_out()[OC_STONES_HEAD + i * OC_STONE_FIELDS + k]; }

void port(bool guard = true) {
    static bool have = false;
    if (!have) { oc_reset(LAT, LON, HDG); have = true; }
    oc_scene(OC_SCENE_PORT);
    oc_guard(guard);
}

// The craft set down among the stars, at rest beside the i-th stone, its bells `far` m from the middle of that and turned to it, or its nose.
void beside(int i, double far, bool bells, double prop = 12000) {
    oc::State& s = oc::g;
    const V3 way = oc::unit(s.stones.s[i].r - oc::ringPos(oc::timeOf(s)));   // from the hub to it
    s.prop = prop;
    s.thr = 0;
    s.nozzle = s.nozzleCmd = 0;
    s.w = {0, 0, 0};
    const V3 fwd = bells ? way * -1 : way, side = oc::unit(oc::cross(fwd, V3{0.1, 0.2, 0.97}));
    s.q = oc::fromAxes(fwd, side, oc::cross(fwd, side));
    s.r = s.stones.s[i].r - way * (far + (bells ? -oc::TAIL_X : 18));
    s.v = s.stones.s[i].v;
    s.sas = OC_SAS_HOLD;
    s.holdValid = 0;
    oc::hands = oc::Controls{};
    oc::writeOut();
}

// How fast something would be going that fell from there for so long, and nothing else: against that a push is told.
V3 falling(V3 r, V3 v, double secs) {
    for (int k = 0; k < std::lround(secs * 500); ++k) { const V3 a = oc::deck::pull(r); r = r + v * 0.002 + a * 2e-6; v = v + (a + oc::deck::pull(r)) * 0.001; }
    return v;
}

void theyComeWhenItIsSaid() {
    for (const unsigned seed : {1u, 2u, 3u, 4u, 5u}) {
        port();
        CHECK(oc_stones(3, 240, 60, seed) == 1 && head(OC_STONES_N) == 3, "refused");
        double nearest = 1e9, farthest = 0;
        for (int i = 0; i < 3; ++i) {
            CHECK(of(i, OC_STONE_MISS) == 0, "seed %u: stone %d will miss by %.0f m", seed, i + 1, of(i, OC_STONE_MISS));
            const V3 d = oc::g.stones.s[i].r - oc::ringPos(oc::timeOf(oc::g));
            nearest = std::fmin(nearest, norm(d));
            farthest = std::fmax(farthest, norm(d));
            CHECK(oc::dot(d, oc::ring.axis) < -OC_HUB_PORT_M - 100, "seed %u: stone %d is not before the port", seed, i + 1);
        }
        double struck[3] = {0, 0, 0};
        for (int k = 1; k <= 380 * 50; ++k) {
            oc_step(1);
            for (int i = 0; i < 3; ++i) if (!struck[i] && oc::g.stones.s[i].struck) struck[i] = k * OC_DT;
        }
        std::printf("  seed %u: from %.0f to %.0f m off the Ring's middle; at the hub after %.0f, %.0f and %.0f s\n", seed, nearest, farthest, struck[0], struck[1], struck[2]);
        for (int i = 0; i < 3; ++i) CHECK(struck[i] > 0 && std::fabs(struck[i] - (240 + 60 * i)) < 6, "seed %u: stone %d after %.1f s", seed, i + 1, struck[i]);
        CHECK(head(OC_STONES_STRUCK) == 3 && head(OC_STONES_NEXT) == 0, "%.0f struck, next %.0f", head(OC_STONES_STRUCK), head(OC_STONES_NEXT));
    }
}

void aPushIsWhatThePlumeHas() {
    // ten seconds of the whole drive from thirty metres, and a stone's speed after it against what of it the plume's own shape lays on the stone, step by step
    port(false);
    oc_stones(1, 400, 0, 3);
    beside(0, 30, true);
    const oc::Stone was = oc::g.stones.s[0];
    double least = 1, most = 0;
    oc::hands.throttle = 1;
    for (int k = 0; k < 4 * 50; ++k) { oc_step(1); const double p = oc::g.stones.s[0].push; most = std::fmax(most, p); least = std::fmin(least, p); }
    const oc::Stone& is = oc::g.stones.s[0];
    const V3 left = falling(was.r, was.v, 4);
    const double gained = norm(is.v - left), craft = norm(oc::g.v - left);
    std::printf("  %.1f m, %.0f t: %.2f m/s from four seconds of the drive, begun 30 m off, and the craft %.0f the other way; %.1f %% of the plume at the most\n", is.radius, is.mass / 1000, gained, craft, 100 * most);
    CHECK(gained > 0.3 && gained < 4 && craft > 40, "%.2f and %.1f m/s", gained, craft);
    CHECK(gained * is.mass < craft * (oc::M_DRY + 12000), "the stone took more than the craft gave: %.3g and %.3g", gained * is.mass, craft * 42000);
    CHECK(most < 0.2 && least < 0.02, "the share it stops, from %.4f to %.4f", least, most);
    // the shape: half at the cone's edge, nothing before the craft, and a quarter at twice as far
    const auto push = [&](double far, double off, bool bells) {
        port(false);
        oc_stones(1, 400, 0, 3);
        beside(0, far, bells);
        const V3 turn = oc::rot(oc::g.q, V3{0, 1, 0}), tail = oc::g.stones.s[0].r;
        // the craft turned about the stone, and not about itself: the same distance, another angle
        const V3 bell = oc::g.r + oc::rot(oc::g.q, V3{oc::TAIL_X, 0, 0});
        const double a = off * oc::D2R;
        const V3 f0 = oc::rot(oc::g.q, V3{1, 0, 0}), f = oc::rotateAbout(f0, turn, a), r = oc::rotateAbout(turn, turn, a);
        oc::g.q = oc::fromAxes(f, r, oc::cross(f, r));
        oc::g.r = bell - f * oc::TAIL_X;
        (void)tail;
        oc::g.thr = 1;
        oc::hands.throttle = 1;
        oc_step(1);
        return oc::g.stones.s[0].push;
    };
    const double on = push(300, 0, true), edge = push(300, OC_STONE_CONE_DEG, true), twice = push(600, 0, true), before = push(300, 0, false);
    CHECK(std::fabs(edge / on - 0.5) < 0.02, "at the cone's edge %.3f of it", edge / on);
    CHECK(std::fabs(twice / on - 0.25) < 0.02, "at twice as far %.3f of it", twice / on);
    CHECK(before == 0, "before the nose %.5f", before);
}

void theHoldsPointByTheNext() {
    port();
    oc_stones(3, 420, 40, 7);
    const int next = (int)head(OC_STONES_NEXT) - 1;
    CHECK(next >= 0, "none to see to");
    oc_sas(OC_SAS_TARGET);
    for (int k = 0; k < 40 * 50; ++k) oc_step(1);
    const auto nose = [&](V3 way) { return std::acos(oc::clampd(oc::dot(oc::rot(oc::g.q, V3{1, 0, 0}), oc::unit(way)), -1, 1)) / oc::D2R; };
    const oc::Stone& k = oc::g.stones.s[next];
    CHECK(nose(k.r - oc::g.r) < 5, "the nose is %.1f degrees off it", nose(k.r - oc::g.r));   // it leans against what it slides by
    oc::hands.throttle = 0.6;
    for (int i = 0; i < 2 * 50; ++i) oc_step(1);
    oc::hands.throttle = 0;
    oc_sas(OC_SAS_RETROGRADE);
    for (int i = 0; i < 16 * 50; ++i) oc_step(1);
    CHECK(nose(k.v - oc::g.v) < 3 && nose(oc::g.r - k.r) < 8, "turned about, it is %.1f degrees off against its way past the stone, and the bells %.1f off the stone", nose(k.v - oc::g.v), nose(oc::g.r - k.r));
    CHECK(of(next, OC_STONE_CLOSING) > 15, "closing at %.1f m/s", of(next, OC_STONE_CLOSING));
    // and with none there they mean what they did
    oc_stones(0, 0, 0, 0);
    oc_sas(OC_SAS_RETROGRADE);
    for (int i = 0; i < 40 * 50; ++i) oc_step(1);
    CHECK(nose(oc::g.v * -1.0) < 1, "with no stones, %.1f degrees off its orbit's way back", nose(oc::g.v * -1.0));
}

void aTouchIsATouch() {
    for (const double fast : {1.0, 12.0}) {
        port(false);
        oc_stones(1, 400, 0, 5);
        beside(0, 14, false);
        const oc::Stone was = oc::g.stones.s[0];
        const V3 way = oc::unit(was.r - oc::g.r);
        const double began = oc::timeOf(oc::g);
        oc::g.v = oc::g.v + way * fast;
        for (int k = 0; k < 20 * 50 && !oc::g.crashed && !oc::g.stones.touched; ++k) oc_step(1);
        const oc::Stone& is = oc::g.stones.s[0];
        CHECK(oc::g.stones.touched == 1 && oc::g.crashed == (fast > OC_STONE_BUMP_MPS), "at %.0f m/s: touched %d times, crashed %d", fast, oc::g.stones.touched, oc::g.crashed);
        if (oc::g.crashed) continue;
        const V3 left = falling(was.r, was.v, oc::timeOf(oc::g) - began);
        const double heavy = oc::M_DRY + oc::g.prop, before = fast * heavy, after = oc::dot(oc::g.v - left, way) * heavy + oc::dot(is.v - left, way) * is.mass;
        CHECK(std::fabs(after - before) < 0.02 * before, "what the two had together, %.0f, is %.0f after it", before, after);
        CHECK(oc::dot(is.v - oc::g.v, way) > 0.1, "it goes off at %.2f m/s", oc::dot(is.v - oc::g.v, way));
    }
}

// By the holds and the drive alone, ten lots of three: the nose at the next, two seconds of the drive, about, and braked as near it as the hand dares; and on to the one after.
void threeBlownAwayByBraking() {
    int done = 0;
    for (unsigned seed = 1; seed <= 10; ++seed) {
        port();
        oc_stones(3, 400, 40, seed);
        int stage = 0, passes = 0, was = -1;
        double t = 0, since = 0;
        const auto nose = [&](V3 way) { return std::acos(oc::clampd(oc::dot(oc::rot(oc::g.q, V3{1, 0, 0}), oc::unit(way)), -1, 1)) / oc::D2R; };
        for (; t < 400 && !oc::g.crashed && !oc::g.stones.struck; t += OC_DT) {
            const int next = (int)head(OC_STONES_NEXT) - 1;
            if (next < 0) break;
            const oc::Stone& k = oc::g.stones.s[next];
            const double range = of(next, OC_STONE_RANGE) + oc::TAIL_X, closing = of(next, OC_STONE_CLOSING), push = oc::T_MAX / (oc::M_DRY + oc::g.prop);
            if (next != was) { was = next; stage = 0; since = t; }
            oc::hands.throttle = 0;
            const double want = std::fmin(45, std::fmax(4, (range - 30) / 17));   // it takes thirteen seconds to turn about, and two or three to stop
            if (stage == 0) {   // the nose at it; or straight about, where the craft is on its way there as fast as it should be
                if (closing > 0.8 * want) { stage = 2; oc_sas(OC_SAS_RETROGRADE); ++passes; }
                else if (oc::g.sas != OC_SAS_TARGET) oc_sas(OC_SAS_TARGET);
                else if (t - since > 1 && norm(oc::g.w) < 0.02) { stage = 1; since = t; }   // it has stopped turning
            } else if (stage == 1) {
                oc::hands.throttle = closing < want ? 1 : 0;
                if (closing >= want || t - since > 5) { stage = 2; oc_sas(OC_SAS_RETROGRADE); ++passes; }
            } else {   // tail first: braked when what is left is what it takes and a dozen metres
                const bool turned = nose(oc::g.r - k.r) < 12, late = range < closing * closing / (2 * 0.92 * push) + 14 + 0.4 * closing;
                if (stage == 2 && turned && late) stage = 3;
                if (stage == 3) {   // and left on past the stop, until it is off: which is what blows it off
                    const bool over = closing <= -34 || (closing <= 0 && k.miss > 170);
                    oc::hands.throttle = !over;
                    if (over) was = -1;
                }
                if (stage == 2 && closing < 1) was = -1;
            }
            oc_step(1);
        }
        std::printf("  seed %u: %d stops, %.0f s, %.1f t burnt; they pass by %.0f, %.0f and %.0f m\n", seed, passes, t, (14000 - oc::g.prop) / 1000, of(0, OC_STONE_MISS), of(1, OC_STONE_MISS), of(2, OC_STONE_MISS));
        const bool all = !oc::g.crashed && head(OC_STONES_NEXT) == 0 && head(OC_STONES_STRUCK) == 0;
        done += all;
        if (all) CHECK(passes <= 5, "seed %u: %d stops for three stones", seed, passes);
    }
    // so simple a hand, that never looks where the last stop has sent it, ends in a stone now and then
    // and which of them is a matter of the last bits: natively six lots of the ten, as WebAssembly four (seeds 2, 3, 8, 9), for a stop a metre nearer or farther blows a
    // stone twice as hard or half. So the bound is what both give; a job is given a lot that its own pilots do (web/test/game.test.mjs).
    CHECK(done >= 4, "%d lots of ten", done);
}

void noneAndNothingChanges() {
    port();
    const unsigned before = oc_hash();
    for (const double bad : {10.0, 5000.0, std::nan("")}) CHECK(oc_stones(2, bad, 10, 1) == 0, "%.0f s were taken", bad);
    CHECK(oc_stones(5, 300, 10, 1) == 0 && oc_stones(-1, 300, 10, 1) == 0 && oc_stones(2, 300, -5, 1) == 0, "taken");
    CHECK(oc_hash() == before && head(OC_STONES_N) == 0, "a refusal changed something");
    CHECK(oc_stones(2, 300, 10, 1) == 1 && oc_hash() != before, "let go, they are not in the hash");
    CHECK(oc_stones(0, 0, 0, 0) == 1 && oc_hash() == before, "taken away, they left something");
    oc_stones(2, 300, 10, 1);
    oc_scene(OC_SCENE_PORT);
    CHECK(head(OC_STONES_N) == 0, "a start point has %.0f of them", head(OC_STONES_N));
    // the same twice, stepped one at a time and ten
    unsigned h[2];
    for (const int by : {1, 10}) {
        port();
        oc_stones(3, 300, 30, 9);
        oc_sas(OC_SAS_TARGET);
        for (int k = 0; k < 60 * 50; k += by) { oc::hands.throttle = k % 900 < 100 ? 0.6 : 0; oc_step(by); }
        h[by == 10] = oc_hash();
    }
    CHECK(h[0] == h[1], "%08x and %08x", h[0], h[1]);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"they_come_when_it_is_said", theyComeWhenItIsSaid},
    {"a_push_is_what_the_plume_has", aPushIsWhatThePlumeHas},
    {"the_holds_point_by_the_next", theHoldsPointByTheNext},
    {"a_touch_is_a_touch", aTouchIsATouch},
    {"three_blown_away_by_braking", threeBlownAwayByBraking},
    {"none_and_nothing_changes", noneAndNothingChanges},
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
