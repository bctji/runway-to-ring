// The jobs' tests (orbit_job.h): what a flight is asked, given as rows of numbers, and judged as it is flown. What is held: rows it does not know are
// refused and change nothing; the stages go in their order, and within one any order does; a place is passed only as near, as fast and as leaning as was
// asked; what may be done makes a better mark, up to the moment it is over and not after; a rule broken loses it, and so does the wreck; the crew's own
// docking and landing are judged by the numbers of the touch; and a job replays to the bit and leaves a flight without one as it was. Run one by name or
// all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: what_it_does_not_know_it_refuses
// TEST: in_their_order
// TEST: a_place_passed_as_asked
// TEST: through_a_gate_and_not_beside_it
// TEST: not_over_in_the_middle_of_something
// TEST: what_one_may_makes_the_mark
// TEST: a_rule_broken_loses_it
// TEST: nerve_is_banked_at_the_end
// TEST: docked_and_landed_by_the_numbers
// TEST: low_still_round_and_over
// TEST: a_rule_until_a_stage
// TEST: standing_on_the_platform
// TEST: it_replays_and_changes_nothing

#include "../core/orbit_core.h"
#include "../core/orbit_job.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_skyline.h"
#include "../core/deck_internal.h"
#include "../core/internal.h"
#include "../core/orbit_dock.h"
#include "../core/orbit_rig.h"
#include "../core/orbit_sea.h"
#include "../core/sea.h"
#include "../core/skyline.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <initializer_list>
#include <limits>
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
const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double job(int i) { return oc_job_out()[i]; }
int stands(int row) { return (int)oc_job_rows_out()[3 * row]; }
double got(int row) { return oc_job_rows_out()[3 * row + 1]; }
double at(int row) { return oc_job_rows_out()[3 * row + 2]; }

typedef std::vector<double> Row;   // what, way, stage, A ...
bool ask(const std::vector<Row>& rows) {
    std::memset(oc_job_rows(), 0, sizeof(double) * OC_JOB_ROWS * OC_JOB_FIELDS);
    for (size_t i = 0; i < rows.size() && i < OC_JOB_ROWS; ++i)
        for (size_t k = 0; k < rows[i].size(); ++k) oc_job_rows()[i * OC_JOB_FIELDS + k] = rows[i][k];
    return oc_job((int)rows.size()) == 1;
}
void there() { static bool have = false; if (!have) { oc_reset(LAT, LON, HDG); have = true; } }   // 17C, and its towers
// with nerve off a job is over the moment all of it is done
void begin(int scene = OC_SCENE_STREETS, bool guard = true, bool nerve = true) {
    there();
    oc_scene(scene);
    oc_guard(guard);
    oc_nerve(nerve ? OC_NERVE_EARTH : OC_NERVE_OFF);
}
void plain() { begin(OC_SCENE_STREETS, true, false); }
void fly(double secs) { for (int k = 0; k < std::lround(secs * 50); ++k) oc_step(1); }
bool until(int now, double secs) { for (int k = 0; k < secs * 50 && (int)job(OC_JOB_NOW) != now; ++k) oc_step(1); return (int)job(OC_JOB_NOW) == now; }
V3 street(double u, double up) { there(); V3 p = oc::blockAt(0, u, -142.5); p.z = up - (p.x * p.x + p.y * p.y) / (2 * oc::RE); return p; }   // site axes: down with the Earth's curve

void whatItDoesNotKnowItRefuses() {
    begin();
    const unsigned before = oc_hash();
    const double nan = std::numeric_limits<double>::quiet_NaN();
    const std::vector<std::vector<Row>> bad = {
        {{0, OC_JOB_MUST, 0}}, {{OC_ASK_COUNT, OC_JOB_MUST, 0}}, {{OC_ASK_UP, 7, 0, 5}}, {{OC_ASK_UP, OC_JOB_MUST, 0, nan}}, {{OC_ASK_UP, OC_JOB_MUST, -1, 5}},
        {{OC_ASK_TIME, OC_JOB_MUST, 0, 60}}, {{OC_ASK_UP, OC_JOB_MUST, 0, 5}, {OC_ASK_MACH, OC_JOB_KEEP, 0, 1}}, {{OC_ASK_ACT, OC_JOB_MUST, 0, OC_ACT_COUNT, 1}},
        {{OC_ASK_UP, OC_JOB_MAY, 0, 5}},   // nothing that has to be done
        std::vector<Row>(OC_JOB_ROWS + 1, Row{OC_ASK_UP, OC_JOB_MUST, 0, 5}),
    };
    for (size_t i = 0; i < bad.size(); ++i) CHECK(!ask(bad[i]), "rows no. %d were taken", (int)i + 1);
    CHECK(oc_job(-1) == 0, "less than none");
    CHECK(oc_hash() == before && job(OC_JOB_NOW) == 0, "a refusal changed the flight: %08x and %08x", before, oc_hash());
    CHECK(ask({{OC_ASK_UP, OC_JOB_MUST, 0, 5}}) && job(OC_JOB_NOW) == OC_JOB_ON && oc_hash() != before, "and a good one was not");
    CHECK(oc_job(0) == 1 && oc_hash() == before, "taken away, it left something behind");
}

void inTheirOrder() {
    // three places down the street, asked for in the order they lie, in the opposite one, and in any
    const V3 a = street(400, 84), b = street(0, 84), c = street(-400, 84);
    const auto place = [](V3 p, int stage) { return Row{OC_ASK_PASS, OC_JOB_MUST, (double)stage, p.x, p.y, p.z, 25}; };
    plain();
    ask({place(a, 0), place(b, 1), place(c, 2)});
    CHECK(job(OC_JOB_NEXT) == 0 || job(OC_JOB_NEXT) == 1, "next is %.0f", job(OC_JOB_NEXT));
    fly(0.1);
    CHECK(job(OC_JOB_NEXT) == 1 && job(OC_JOB_STAGE) == 0, "next is %.0f at stage %.0f", job(OC_JOB_NEXT), job(OC_JOB_STAGE));
    CHECK(until(OC_JOB_DONE, 20), "in their order it is not done: %d %d %d", stands(0), stands(1), stands(2));
    CHECK(at(0) < at(1) && at(1) < at(2) && job(OC_JOB_MARK) == 1, "%.2f %.2f %.2f, mark %.0f", at(0), at(1), at(2), job(OC_JOB_MARK));
    std::printf("  three places 400 m apart at %.2f, %.2f and %.2f s\n", at(0) - 9900, at(1) - 9900, at(2) - 9900);
    const double t = job(OC_JOB_T);
    fly(5);
    CHECK(job(OC_JOB_T) == t && job(OC_JOB_NOW) == OC_JOB_DONE, "its clock runs on: %.2f and %.2f", t, job(OC_JOB_T));
    plain();
    ask({place(a, 2), place(b, 1), place(c, 0)});
    CHECK(!until(OC_JOB_DONE, 18) && stands(2) == 1 && stands(1) == 0 && stands(0) == 0, "backwards: %d %d %d", stands(0), stands(1), stands(2));
    plain();
    ask({place(c, 0), place(a, 0), place(b, 0)});
    fly(0.1);
    CHECK(job(OC_JOB_NEXT) == 2, "the nearest is the second, and next is %.0f", job(OC_JOB_NEXT));
    CHECK(until(OC_JOB_DONE, 20), "in any order it is not done");
}

void aPlacePassedAsAsked() {
    const V3 on = street(300, 84), beside = street(300, 84 + 60);
    struct Try { V3 at; double within, lean, fast; bool passes; };
    for (const Try& y : {Try{on, 10, 0, 0, true}, Try{beside, 50, 0, 0, false}, Try{beside, 70, 0, 0, true}, Try{on, 10, 0, 155, true}, Try{on, 10, 0, 165, false}, Try{on, 10, 20, 0, false}}) {
        plain();
        ask({{OC_ASK_PASS, OC_JOB_MUST, 0, y.at.x, y.at.y, y.at.z, y.within, y.lean, y.fast}});
        const bool done = until(OC_JOB_DONE, 14);
        CHECK(done == y.passes, "within %.0f m, leaning %.0f, at %.0f m/s: %s, the nearest %.1f m", y.within, y.lean, y.fast, done ? "passed" : "not passed", got(0));
        if (&y.at == &on) CHECK(got(0) < 60, "%.1f", got(0));
    }
    // and leaning: banked 30 degrees by hand on the way
    plain();
    ask({{OC_ASK_PASS, OC_JOB_MUST, 0, on.x, on.y, on.z, 60, 25, 0}});
    for (int k = 0; k < 14 * 50 && job(OC_JOB_NOW) == OC_JOB_ON; ++k) {
        const oc::Local L = oc::localOf(oc::g);
        oc::hands.roll = oc::clampd(3 * (0.55 * (k > 2.4 * 50) - L.roll), -1, 1);
        oc_step(1);
    }
    CHECK(job(OC_JOB_NOW) == OC_JOB_DONE, "leaning as asked it does not pass: %.1f m", got(0));
}

// A frame across the street: through it either way, not beside it, over it or along it.
void throughAGateAndNotBesideIt() {
    const V3 mid = street(300, 84), far = street(300, 84 + 30);
    const double turn = oc_towers_out()[OC_TOWER_TURN] / oc::D2R, along = 90 - turn, across = -turn;   // the street's way, and square to it, degrees from north
    struct Try { V3 at; double way, wide, high; bool passes; const char* words; };
    const V3 aside = oc::blockAt(0, 300, -142.5 + 30);
    for (const Try& y : {Try{mid, along, 20, 20, true, "through it"}, Try{mid, along + 180, 20, 20, true, "from its other side"}, Try{far, along, 20, 20, false, "under it"}, Try{far, along, 20, 40, true, "a higher one"},
                         Try{{aside.x, aside.y, mid.z}, along, 20, 20, false, "beside it"}, Try{{aside.x, aside.y, mid.z}, along, 40, 20, true, "a wider one"}, Try{{aside.x, aside.y, mid.z}, across, 400, 20, false, "along it"}}) {
        plain();
        CHECK(ask({{OC_ASK_GATE, OC_JOB_MUST, 0, y.at.x, y.at.y, y.at.z, y.way, y.wide, y.high}}), "refused");
        const bool done = until(OC_JOB_DONE, 14);
        CHECK(done == y.passes, "%s: %s, %.1f m from its middle", y.words, done ? "passed" : "not passed", got(0));
    }
}

// The place it asks for is passed in the middle of town, three gaps still ahead: its clock stops there and its rules with it, and it is over when the
// craft is out of the town again, with all four gaps; and of two gates the one the craft is going the way of comes first, though the other is nearer.
void notOverInTheMiddleOfSomething() {
    const V3 on = street(330, 84);
    begin();
    CHECK(ask({{OC_ASK_PASS, OC_JOB_MUST, 0, on.x, on.y, on.z, 30}, {OC_ASK_ACT, OC_JOB_MAY, 0, OC_ACT_THREAD, 4}, {OC_ASK_TIME, OC_JOB_KEEP, 0, 6}, {OC_ASK_UNSAVED, OC_JOB_KEPT, 0}}), "refused");
    for (int k = 0; k < 20 * 50 && job(OC_JOB_SETTLED) == 0; ++k) oc_step(1);
    const double t = job(OC_JOB_T), began = oc_out()[OC_T] - t;
    CHECK(t > 3 && t < 5 && job(OC_JOB_NOW) == OC_JOB_ON && job(OC_JOB_NEXT) == 0 && stands(1) == 0, "passed at %.2f s: %.0f, next %.0f, gaps %d", t, job(OC_JOB_NOW), job(OC_JOB_NEXT), stands(1));
    CHECK(until(OC_JOB_DONE, 30), "it is never over");
    const double over = job(OC_JOB_OVER_T) - began;
    const V3 p = oc::fromStart(oc::earthFixed(oc::g.r, oc::timeOf(oc::g))), mid = oc::blockAt(0, 0, 0);
    CHECK(over > 9 && over < 40 && job(OC_JOB_T) == t && stands(1) == 1 && stands(2) == 1 && job(OC_JOB_MARK) == 3 && std::hypot(p.x - mid.x, p.y - mid.y) > 900, "over at %.1f s, its clock at %.2f; gaps %d, the rule %d, mark %.0f, %.0f m from the middle", over, job(OC_JOB_T),
          stands(1), stands(2), job(OC_JOB_MARK), std::hypot(p.x - mid.x, p.y - mid.y));
    std::printf("  done at %.2f s, over at %.1f, %.0f banked\n", t, over, job(OC_JOB_BANKED));
    // hands that stay in it: a minute, and it is over all the same
    begin();
    ask({{OC_ASK_PASS, OC_JOB_MUST, 0, on.x, on.y, on.z, 30}});
    for (int k = 0; k < 90 * 50 && job(OC_JOB_NOW) == OC_JOB_ON; ++k) {
        if (job(OC_JOB_SETTLED) > 0) { const V3 back = oc::unit(oc::site.e * oc::blockAt(0, 0, -142.5).x + oc::site.n * oc::blockAt(0, 0, -142.5).y + oc::site.u * oc::RE) * (oc::RE + 300); oc::g.r = oc::earthFixed(back, -oc::timeOf(oc::g)); oc::g.v = oc::cross(V3{0, 0, oc::WE}, oc::g.r); }
        oc_step(1);
    }
    CHECK(job(OC_JOB_NOW) == OC_JOB_DONE && std::fabs(job(OC_JOB_OVER_T) - (began + job(OC_JOB_T)) - 60) < 0.1, "stayed in town: over %.1f s after", job(OC_JOB_OVER_T) - (began + job(OC_JOB_T)));
    const double turn = oc_towers_out()[OC_TOWER_TURN] / oc::D2R;
    const V3 near = street(700, 84), far = street(200, 84);
    begin();
    ask({{OC_ASK_GATE, OC_JOB_MUST, 0, near.x, near.y + 60, near.z, -turn, 20, 20}, {OC_ASK_GATE, OC_JOB_MUST, 0, far.x, far.y, far.z, 90 - turn, 20, 20}});
    fly(0.1);
    CHECK(job(OC_JOB_NEXT) == 2, "the one across its way first: %.0f", job(OC_JOB_NEXT));
}

void whatOneMayMakesTheMark() {
    const V3 end = street(-350, 84);
    const Row pass{OC_ASK_PASS, OC_JOB_MUST, 0, end.x, end.y, end.z, 30}, gaps{OC_ASK_ACT, OC_JOB_MAY, 0, OC_ACT_THREAD, 4}, five{OC_ASK_ACT, OC_JOB_MAY, 0, OC_ACT_THREAD, 5}, narrow{OC_ASK_ACT, OC_JOB_MAY, 0, OC_ACT_THREAD, 2, 45},
        alone{OC_ASK_UNSAVED, OC_JOB_KEPT, 0};
    const auto mark = [&](const std::vector<Row>& rows) { begin(); CHECK(ask(rows), "refused"); CHECK(until(OC_JOB_DONE, 20), "not done"); return (int)job(OC_JOB_MARK); };
    CHECK(mark({pass, five, {OC_ASK_MACH, OC_JOB_MAY, 0, 1}}) == 1, "neither: %.0f", job(OC_JOB_MARK));
    CHECK(mark({pass, gaps, five}) == 2 && got(1) == 4 && got(2) == 4, "one: %.0f, %.0f and %.0f gaps", job(OC_JOB_MARK), got(1), got(2));
    // asked loosely, a tower square on either side within so far is between two of them: the street has that all the way, and the five are given at once;
    // and with no tower within 10 m on either side it is the four gaps as before
    const Row loosely{OC_ASK_ACT, OC_JOB_MAY, 0, OC_ACT_THREAD, 5, 0, 250}, nearly{OC_ASK_ACT, OC_JOB_MAY, 0, OC_ACT_THREAD, 5, 0, 10};
    CHECK(mark({pass, five, loosely}) == 2 && got(1) == 4 && got(2) == 5, "loosely: %.0f, %.0f gaps and %.0f", job(OC_JOB_MARK), got(1), got(2));
    CHECK(mark({pass, five, nearly}) == 1 && got(2) == 4, "with none within 10 m: %.0f, %.0f", job(OC_JOB_MARK), got(2));
    CHECK(mark({pass, gaps, alone}) == 3, "both: %.0f", job(OC_JOB_MARK));
    CHECK(mark({pass, narrow, alone}) == 3 && got(1) == 2, "of the four gaps two are under 45 m: %.0f", got(1));
    CHECK(mark({pass, gaps, alone, narrow}) == 3, "and no better than beautifully: %.0f", job(OC_JOB_MARK));
    // done after it is over, it counts for nothing
    begin();
    ask({{OC_ASK_UP, OC_JOB_MUST, 0, 50}, gaps});
    fly(0.1);
    CHECK(job(OC_JOB_NOW) == OC_JOB_DONE, "over at once");
    fly(16);
    CHECK(stands(1) == 0 && job(OC_JOB_MARK) == 1, "four gaps flown after the end: %d, mark %.0f", stands(1), job(OC_JOB_MARK));
}

void aRuleBrokenLosesIt() {
    const V3 end = street(-350, 84);
    const Row pass{OC_ASK_PASS, OC_JOB_MUST, 0, end.x, end.y, end.z, 30};
    begin();
    ask({pass, {OC_ASK_TIME, OC_JOB_KEEP, 0, 8}});
    CHECK(until(OC_JOB_LOST, 20) && job(OC_JOB_WHY) == 2 && std::fabs(job(OC_JOB_T) - 8) < 0.05 && job(OC_JOB_MARK) == 0, "eight seconds: lost %.0f by row %.0f at %.2f s", job(OC_JOB_NOW), job(OC_JOB_WHY), job(OC_JOB_T));
    begin();
    ask({pass, {OC_ASK_HAND, OC_JOB_KEEP, 0}});
    fly(2);
    oc_auto(OC_AUTO_RETURN);
    CHECK(until(OC_JOB_LOST, 1) && job(OC_JOB_WHY) == 2, "a crew called: %.0f by row %.0f", job(OC_JOB_NOW), job(OC_JOB_WHY));
    begin();
    ask({pass, {OC_ASK_LOAD, OC_JOB_KEEP, 0, 3}});
    oc::hands.pitch = 1;
    CHECK(until(OC_JOB_LOST, 10) && got(1) > 3 && got(1) < 4, "pulled: %.0f, at %.2f g", job(OC_JOB_NOW), got(1));
    // the guard's help is no help where it was not wanted, and the wreck loses any
    begin();
    ask({pass, {OC_ASK_UNSAVED, OC_JOB_KEEP, 0}});
    oc::hands.pitch = -1;
    CHECK(until(OC_JOB_LOST, 10) && job(OC_JOB_WHY) == 2 && !oc::g.crashed, "saved: %.0f", job(OC_JOB_NOW));
    begin(OC_SCENE_STREETS, false);
    ask({pass});
    oc::hands.pitch = -1;
    CHECK(until(OC_JOB_LOST, 10) && job(OC_JOB_WHY) == 0 && oc::g.crashed, "the ground: %.0f by row %.0f, crashed %d", job(OC_JOB_NOW), job(OC_JOB_WHY), oc::g.crashed);
}

void nerveIsBankedAtTheEnd() {
    const V3 end = street(-350, 84);
    begin();
    ask({{OC_ASK_PASS, OC_JOB_MUST, 0, end.x, end.y, end.z, 30}, {OC_ASK_BANK, OC_JOB_MAY, 0, 3000}, {OC_ASK_CHAIN, OC_JOB_MAY, 0, 1e6}});
    CHECK(until(OC_JOB_DONE, 20), "not done");
    const double banked = job(OC_JOB_BANKED);
    CHECK(banked > 3000 && oc_nerve_out()[OC_NERVE_SUM] == 0 && oc_nerve_out()[OC_NERVE_BANK] == banked, "%.0f, with %.0f still running", banked, oc_nerve_out()[OC_NERVE_SUM]);
    CHECK(stands(1) == 1 && got(1) == banked && stands(2) == 0 && got(2) == banked, "%d at %.0f, %d at %.0f", stands(1), got(1), stands(2), got(2));
    std::printf("  the chain still in the air is the pilot's: %.0f\n", banked);
}

void dockedAndLandedByTheNumbers() {
    begin(OC_SCENE_PORT);
    CHECK(ask({{OC_ASK_DOCK, OC_JOB_MUST, 0, 0, 0}, {OC_ASK_DOCK, OC_JOB_MAY, 0, 0.12, 0}, {OC_ASK_DOCK, OC_JOB_MAY, 0, 0.05, 0}}), "refused");
    oc_auto(OC_AUTO_DOCK);
    CHECK(until(OC_JOB_DONE, 600), "the crew docked, and it is not done");
    CHECK(stands(1) == 1 && stands(2) == 0 && std::fabs(got(0) - oc::g.dock.cSpeed) < 1e-12 && job(OC_JOB_MARK) == 2, "at %.3f m/s: %d %d, mark %.0f", got(0), stands(1), stands(2), job(OC_JOB_MARK));
    std::printf("  docked at %.2f m/s after %.0f s\n", got(0), job(OC_JOB_T));
    begin(OC_SCENE_FINAL);
    CHECK(ask({{OC_ASK_LAND, OC_JOB_MUST, 0, 0, 3000, 3, 20}, {OC_ASK_LAND, OC_JOB_MAY, 0, 300, 600, 3, 5}, {OC_ASK_LAND, OC_JOB_MAY, 0, 0, 100, 3, 5}}), "refused");
    oc_auto(OC_AUTO_RETURN);
    CHECK(until(OC_JOB_DONE, 400) && stands(1) == 1 && stands(2) != 1, "landed by the crew %.0f m down: %.0f, %d %d", got(0), job(OC_JOB_NOW), stands(1), stands(2));
    std::printf("  down %.0f m past the threshold\n", got(0));
    // a landing asked for by one who stands there from the last is another landing
    ask({{OC_ASK_LAND, OC_JOB_MUST, 0, 0, 3000, 3, 20}});
    fly(1);
    CHECK(job(OC_JOB_NOW) == OC_JOB_ON, "the last landing was taken for the next");
    // where it was not to be, it is lost when it has stopped
    begin(OC_SCENE_FINAL);
    ask({{OC_ASK_LAND, OC_JOB_MUST, 0, 0, 100, 3, 20}});
    oc_auto(OC_AUTO_RETURN);
    CHECK(until(OC_JOB_LOST, 400) && job(OC_JOB_WHY) == 1, "%.0f by row %.0f", job(OC_JOB_NOW), job(OC_JOB_WHY));
    // on a pad of the deck
    begin(OC_SCENE_HOVER);
    ask({{OC_ASK_PAD, OC_JOB_MUST, 0, 1, 0.5, 5}});
    oc_auto(OC_AUTO_DECK);
    CHECK(until(OC_JOB_DONE, 120), "down on pad 2, and not done: %.0f", job(OC_JOB_NOW));
}

// What the later jobs ask: never high, held beside a place, once round the wheel, and over the great wave.
void lowStillRoundAndOver() {
    // below 100 m: 84 m up in the street it holds, and once pulled up over it, after the second it is given it is broken
    begin();
    CHECK(ask({{OC_ASK_UP, OC_JOB_MUST, 0, 5000}, {OC_ASK_BELOW, OC_JOB_KEEP, 0, 100, 1}}), "refused");
    fly(4);
    CHECK(stands(1) == 1 && got(1) > 80 && got(1) < 90, "84 m up: %d, %.1f", stands(1), got(1));
    oc::hands.pitch = 0.6;
    oc::hands.throttle = 1;
    int over = 0;
    for (int k = 0; k < 20 * 50 && job(OC_JOB_NOW) == OC_JOB_ON; ++k) { oc_step(1); over += norm(oc::g.r) - oc::RE > 100; }
    CHECK(job(OC_JOB_NOW) == OC_JOB_LOST && job(OC_JOB_WHY) == 2 && over >= 50 && over <= 52, "lost by row %.0f after %d steps over it", job(OC_JOB_WHY), over);
    // held: within so far of a place, no faster than so: at 160 m/s it is and it is not
    const V3 on = street(600, 84);
    for (const double fast : {200.0, 100.0}) {
        plain();
        CHECK(ask({{OC_ASK_HOLD, OC_JOB_MUST, 0, on.x, on.y, on.z, 320, 3, fast}}), "refused");
        const bool done = until(OC_JOB_DONE, 10);
        CHECK(done == (fast > 160) && std::fabs(got(0) - (done ? 3 : 0)) < 0.03, "held %.2f s at no more than %.0f m/s", got(0), fast);
    }
    // no faster than so past a place
    for (const double fast : {-170.0, -150.0}) {
        plain();
        ask({{OC_ASK_PASS, OC_JOB_MUST, 0, on.x, on.y, on.z, 30, 0, fast}});
        CHECK(until(OC_JOB_DONE, 8) == (fast < -160), "past it at 160 m/s, and no more than %.0f was asked", -fast);
    }
    // round the wheel: carried round by the test itself, a step at a time, along its floor, 60 m up; then half of it over 300 m, which does not count
    for (const int high : {0, 1}) {
        begin(OC_SCENE_APPROACH);
        CHECK(ask({{OC_ASK_LAP, OC_JOB_MUST, 0, 1, 250}}), "refused");
        const double rho = oc::deck::R - 60;
        const int steps = 4000;
        const oc::State was = oc::g;
        for (int k = 0; k <= steps * 1.02 && oc::g.job.now == OC_JOB_ON; ++k) {
            const oc::JobState kept = oc::g.job;
            oc::g = was;
            oc::g.job = kept;
            oc::g.n = was.n + k;
            const oc::deck::Frame f = oc::deck::frameAt(oc::timeOf(oc::g));
            const double at = -2 * oc::PI * k / steps, r = high && k > steps / 2 ? rho - 400 : rho;
            oc::g.r = f.c + oc::deck::fromRing(f, {r * std::cos(at), 0, r * std::sin(at)});
            oc::jobAfterStep(oc::g);
        }
        oc::writeOut();
        CHECK(high ? job(OC_JOB_NOW) == OC_JOB_ON && std::fabs(got(0) - 0.5) < 0.01 : job(OC_JOB_NOW) == OC_JOB_DONE && std::fabs(got(0) - 1) < 0.001, "%s: %.3f of the way round", high ? "half of it high up" : "along the floor", got(0));
    }
    // in the Ring's band: carried along its floor 60 m up, it holds; over the walls' tops for two seconds and back, it holds, and tells of the two; for three and a
    // bit, or as long beyond a wall, it is broken
    struct Out { double h, c, secs; bool held; };
    for (const Out& y : {Out{60, 0, 0, true}, Out{500, 0, 2, true}, Out{500, 0, 3.2, false}, Out{60, 520, 3.2, false}, Out{60, 520, 2, true}}) {
        begin(OC_SCENE_APPROACH);
        CHECK(ask({{OC_ASK_LAP, OC_JOB_MUST, 0, 1, 250}, {OC_ASK_INSIDE, OC_JOB_KEEP, 0, 3}}), "refused");
        const oc::State was = oc::g;
        const int from = 100, to = from + (int)std::lround(y.secs / OC_DT);
        for (int k = 0; k <= 400 && oc::g.job.now == OC_JOB_ON; ++k) {
            const oc::JobState kept = oc::g.job;
            oc::g = was;
            oc::g.job = kept;
            oc::g.n = was.n + k;
            const oc::deck::Frame f = oc::deck::frameAt(oc::timeOf(oc::g));
            const bool out = k >= from && k < to;
            const double at = -0.001 * k, rho = oc::deck::R - (out ? y.h : 60);
            oc::g.r = f.c + oc::deck::fromRing(f, {rho * std::cos(at), out ? y.c : 0, rho * std::sin(at)});
            oc::jobAfterStep(oc::g);
        }
        oc::writeOut();
        CHECK(y.held ? job(OC_JOB_NOW) == OC_JOB_ON && stands(1) == 1 && std::fabs(got(1) - y.secs) < 0.03 : job(OC_JOB_NOW) == OC_JOB_LOST && job(OC_JOB_WHY) == 2 && std::fabs(got(1) - 3) < 0.05,
              "%.0f m up, %.0f m across for %.1f s: %.0f, by row %.0f, %.2f s out of it", y.h, y.c, y.secs, job(OC_JOB_NOW), job(OC_JOB_WHY), got(1));
    }
    CHECK(!ask({{OC_ASK_LAP, OC_JOB_MUST, 0, 1, 250}, {OC_ASK_INSIDE, OC_JOB_MAY, 0, 3}}), "being in the band taken as a thing to do");
    // over the wave: flown toward the platform 260 m up, and the crest goes by under it
    begin(OC_SCENE_GULF);
    oc::g.r = oc::g.r + oc::unit(oc::g.r) * 210;
    CHECK(oc_wave(OC_WAVE_SOON) == 1 && ask({{OC_ASK_CREST, OC_JOB_MUST, 0, 0}, {OC_ASK_CREST, OC_JOB_MAY, 0, 50}}), "refused");
    for (int k = 0; k < 120 * 50 && job(OC_JOB_NOW) == OC_JOB_ON; ++k) oc_step(1);
    CHECK(job(OC_JOB_NOW) == OC_JOB_DONE && got(0) > 60 && got(0) < 230 && stands(1) == 0 && std::fabs(oc_sea_out()[OC_SEA_WAVE_AWAY]) < 6, "over it: %.0f, %.0f m, %.1f m from its crest", job(OC_JOB_NOW), got(0), oc_sea_out()[OC_SEA_WAVE_AWAY]);
    std::printf("  the crest went by %.0f m under it\n", got(0));
    // a MAY with a stage of its own counts from that stage only: the same flight, and a place far off to be passed first, which it never is. The crest goes by under it
    // as near as before, and the one that waits for the stage does not stand; the one that does not wait does
    begin(OC_SCENE_GULF);
    oc::g.r = oc::g.r + oc::unit(oc::g.r) * 210;
    CHECK(oc_wave(OC_WAVE_SOON) == 1 && ask({{OC_ASK_PASS, OC_JOB_MUST, 0, 0, 0, 0, 30}, {OC_ASK_CREST, OC_JOB_MUST, 1, 0}, {OC_ASK_CREST, OC_JOB_MAY, 1, 500}, {OC_ASK_CREST, OC_JOB_MAY, 0, 500}}), "refused");
    for (int k = 0; k < 120 * 50 && stands(3) == 0; ++k) oc_step(1);
    for (int k = 0; k < 100; ++k) oc_step(1);
    CHECK(job(OC_JOB_NOW) == OC_JOB_ON && stands(2) == 0 && got(2) == 0 && stands(3) == 1 && got(3) > 60, "a stage too soon: it stands at %d with %.0f m, and the one without a stage at %d with %.0f m", stands(2), got(2), stands(3), got(3));
}

void aRuleUntilAStage() {
    // two places down the street, passed 3.8 and 8.8 s on, and five seconds to do it in: for all of it, for the first alone, and for the first when that is too late too
    const V3 a = street(400, 84), b = street(-400, 84);
    const auto place = [](V3 p, int stage) { return Row{OC_ASK_PASS, OC_JOB_MUST, (double)stage, p.x, p.y, p.z, 25}; };
    for (const int until_ : {0, 1})
        for (const double within : {6.0, 2.0}) {
            plain();
            CHECK(ask({place(a, 0), place(b, 1), {OC_ASK_TIME, OC_JOB_KEEP, (double)until_, within}}), "refused");
            const bool kept = until_ == 1 && within == 6;
            CHECK(until(kept ? OC_JOB_DONE : OC_JOB_LOST, 20), "until stage %d, %.0f s: %.0f", until_, within, job(OC_JOB_NOW));
            CHECK(kept ? stands(2) == 1 && got(2) < within && job(OC_JOB_MARK) == 1 : stands(2) == -1 && job(OC_JOB_WHY) == 3 && std::fabs(job(OC_JOB_T) - within) < 0.03, "until stage %d, %.0f s: it stands at %d after %.2f s, and it was over at %.2f", until_, within, stands(2), got(2), job(OC_JOB_T));
        }
    // and one that is kept for the mark is given for the part it was asked for
    plain();
    ask({place(a, 0), place(b, 1), {OC_ASK_TIME, OC_JOB_KEPT, 1, 6}});
    CHECK(until(OC_JOB_DONE, 20) && stands(2) == 1 && job(OC_JOB_MARK) == 2, "mark %.0f", job(OC_JOB_MARK));
    // a mark is met when the clock one is shown says so: the first place is passed 3.8 s on, and a clock of whole seconds shows 0:03 then
    for (const double within : {3.0, 2.0}) {
        plain();
        ask({place(a, 0), place(b, 1), {OC_ASK_TIME, OC_JOB_KEPT, 1, within}});
        CHECK(until(OC_JOB_DONE, 20) && (within == 3 ? got(2) > 3.5 && got(2) < 4 && stands(2) == 1 && job(OC_JOB_MARK) == 2 : std::fabs(got(2) - 3) < 0.03 && stands(2) == -1 && job(OC_JOB_MARK) == 1), "within %.0f s, after %.2f: it stands at %d, mark %.0f", within, got(2), stands(2), job(OC_JOB_MARK));
    }
}

void standingOnThePlatform() {
    // put on the landing deck's middle, held there three seconds on its wheels; let fall onto it from a metre and a half up, which is not standing; and beside the place that was asked
    const double along = OC_GULF_SHORE_DEG * oc::D2R;
    for (const int how : {0, 1, 2}) {
        begin(OC_SCENE_GULF, true, false);
        const double t = oc::timeOf(oc::g), m = OC_RIG_DECK_ALONG_M + (how == 2 ? 12 : 0);
        const auto stars = [t](V3 x) { const double th = oc::WE * t, c = std::cos(th), n = std::sin(th); return V3{c * x.x - n * x.y, n * x.x + c * x.y, x.z}; };   // from the Earth's axes
        const V3 up = oc::seaPlace(m * std::sin(along), m * std::cos(along)), mid = oc::seaPlace(OC_RIG_DECK_ALONG_M * std::sin(along), OC_RIG_DECK_ALONG_M * std::cos(along));
        const double high = oc::RE + OC_RIG_DECK_M + 3;
        const V3 at = oc::sitePos(stars(mid) * high, t), u = stars(up), ahead = oc::unit(oc::cross(V3{0, 0, 1}, u));
        oc::g.r = u * (high + (how == 1 ? 1.5 : 0));
        oc::g.v = oc::cross(V3{0, 0, oc::WE}, oc::g.r);
        oc::g.w = oc::irot(oc::g.q = oc::fromAxes(ahead, oc::cross(ahead, u), u * -1), V3{0, 0, oc::WE});
        oc::g.thr = 0;
        oc::g.gear = 1;
        oc::hands = oc::Controls{};
        oc::hands.gearDown = 1;
        oc::hands.brake = 1;
        CHECK(ask({{OC_ASK_HOLD, OC_JOB_MUST, 0, at.x, at.y, at.z, 6, 3, 0}}), "refused");
        double fell = 0;
        for (int k = 0; k < 12 * 50 && job(OC_JOB_NOW) == OC_JOB_ON && !oc::g.crashed; ++k) { oc_step(1); fell += oc::g.onGround ? 0 : OC_DT; }
        std::printf("  %s: %.2f s in the air, %.2f s of standing there after %.2f s\n", how == 0 ? "put on it" : how == 1 ? "let fall onto it" : "12 m beside the place", fell, got(0), job(OC_JOB_T));
        CHECK(how == 2 ? got(0) == 0 && job(OC_JOB_NOW) == OC_JOB_ON : job(OC_JOB_NOW) == OC_JOB_DONE && std::fabs(got(0) - 3) < 0.03 && job(OC_JOB_T) >= 3 + fell - 0.03, "%d: %.2f s, %.0f", how, got(0), job(OC_JOB_NOW));
        if (how) continue;
        // and the nine who come to it there, for all of them, and for four
        for (const int many : {9, 4}) {
            oc_job(0);
            oc::g.rig = oc::RigState{};
            CHECK(ask({{OC_ASK_ABOARD, OC_JOB_MUST, 0, (double)many}}) && until(OC_JOB_DONE, 40), "%d aboard: %.0f, and %.0f of them", many, job(OC_JOB_NOW), got(0));
            std::printf("  %d of the platform's aboard after %.1f s\n", many, job(OC_JOB_T));
            CHECK(got(0) == many && std::fabs(job(OC_JOB_T) - (many == 9 ? 20 : 13)) < 1.6, "%.0f of them after %.1f s", got(0), job(OC_JOB_T));
        }
    }
    // with nobody there for them they go by the lifeboat, and then there are not nine
    begin(OC_SCENE_GULF, true, false);
    CHECK(oc_wave(OC_WAVE_SOON) == 1 && ask({{OC_ASK_ABOARD, OC_JOB_MUST, 0, 9}}) && until(OC_JOB_LOST, 20), "the boat has gone, and it is %.0f", job(OC_JOB_NOW));
    CHECK(job(OC_JOB_WHY) == 1 && std::fabs(job(OC_JOB_T) - (OC_WAVE_SOON - OC_RIG_BOAT_S)) < 0.1, "lost by row %.0f after %.1f s", job(OC_JOB_WHY), job(OC_JOB_T));
}

void itReplaysAndChangesNothing() {
    const V3 end = street(-350, 84);
    const auto flown = [&](int by, bool asked) {
        begin();
        if (asked) ask({{OC_ASK_PASS, OC_JOB_MUST, 0, end.x, end.y, end.z, 60}, {OC_ASK_ACT, OC_JOB_MAY, 0, OC_ACT_THREAD, 2}, {OC_ASK_TIME, OC_JOB_KEEP, 0, 60}});
        for (int k = 0; k < 20 * 50; k += by) {
            oc::hands.roll = k % 200 < 50 ? 0.1 : 0;
            oc::hands.pitch = k % 170 < 10 ? 0.1 : 0;
            oc_step(by);
            if (by == 1) { oc_out(); oc_job_out(); }
        }
        return oc::g;
    };
    const oc::State one = flown(1, true);
    const unsigned h1 = oc_hash();
    flown(10, true);
    CHECK(oc_hash() == h1, "%08x and %08x", h1, oc_hash());
    const oc::State bare = flown(10, false);
    CHECK(!std::memcmp(&one.r, &bare.r, sizeof one.r) && !std::memcmp(&one.v, &bare.v, sizeof one.v) && !std::memcmp(&one.q, &bare.q, sizeof one.q), "a flight with a job went another way");
    CHECK(one.job.now != 0 && bare.job.now == 0, "%d and %d", one.job.now, bare.job.now);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"what_it_does_not_know_it_refuses", whatItDoesNotKnowItRefuses},
    {"in_their_order", inTheirOrder},
    {"a_place_passed_as_asked", aPlacePassedAsAsked},
    {"through_a_gate_and_not_beside_it", throughAGateAndNotBesideIt},
    {"not_over_in_the_middle_of_something", notOverInTheMiddleOfSomething},
    {"what_one_may_makes_the_mark", whatOneMayMakesTheMark},
    {"a_rule_broken_loses_it", aRuleBrokenLosesIt},
    {"nerve_is_banked_at_the_end", nerveIsBankedAtTheEnd},
    {"docked_and_landed_by_the_numbers", dockedAndLandedByTheNumbers},
    {"low_still_round_and_over", lowStillRoundAndOver},
    {"a_rule_until_a_stage", aRuleUntilAStage},
    {"standing_on_the_platform", standingOnThePlatform},
    {"it_replays_and_changes_nothing", itReplaysAndChangesNothing},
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
