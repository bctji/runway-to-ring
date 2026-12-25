// The guard under the crews (core/guard_crew.cpp, orbit_guard.h): a crew's own flight is watched as a person's is, and a flight that
// would have been flown without the guard is flown with it to the bit; a crew's flight that would end in a wreck does not. The
// flight's hash here is the core's own (oc_flight_hash) taken with the guard's memory left out, which is what it is with the guard
// off. Every number the README gives of this is printed here. Run one by name or all; ctest runs each line below that reads
// "// TEST: <name>". MIT.
//
// TEST: to_orbit_in_a_wind_to_the_bit
// TEST: home_in_a_wind_to_the_bit
// TEST: the_display_to_the_bit
// TEST: docking_to_the_bit
// TEST: the_deck_crew_to_the_bit
// TEST: the_carrier_to_the_bit
// TEST: the_airliner_and_its_way_out_to_the_bit
// TEST: home_called_in_the_climb
// TEST: a_crew_that_coasts_into_the_ring
// TEST: nothing_above_it_switches_it_off
// TEST: asleep_where_nothing_is_near

#include "../core/orbit_autoland.h"
#include "../core/orbit_core.h"
#include "../core/orbit_deck.h"
#include "../core/orbit_dock.h"
#include "../core/orbit_fd.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_return.h"
#include "../core/orbit_ring_air.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_show.h"
#include "../core/orbit_wind.h"
#include "../core/internal.h"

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

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double get(int i) { return oc_out()[i]; }
double guard(int i) { return oc_guard_out()[i]; }

// The flight's hash less the guard's own memory: with the guard off that is the flight's hash.
unsigned flightOf() {
    const int on = oc::g.guard.on;
    oc::g.guard.on = 0;
    const unsigned h = oc_flight_hash();
    oc::g.guard.on = on;
    return h;
}

// What a flight leaves behind it: its hash at every step, how often the guard had the craft, and how it ended.
struct Flown {
    std::vector<unsigned> hash;
    int saves = 0, wrecked = 0;
    double held = 0, crewless = 0;   // s the guard had the craft; steps it said it was silent because a crew flew
    double msMost = 0;
};
Flown* into = nullptr;
void step(long n = 1) {
    for (long i = 0; i < n; ++i) {
        oc_step(1);
        if (!into) continue;
        into->hash.push_back(flightOf());
        into->held += guard(OC_GUARD_FLYING) * OC_DT;
        into->crewless += guard(OC_GUARD_SILENT) == OC_GUARD_NO_CREW;
    }
}
template <class F> void until(F done, long most) { for (long i = 0; i < most && !done() && get(OC_CRASHED) == 0; ++i) step(); }

void begin(int on, int world = OC_WORLD_ROOFED) {
    oc_reset(LAT, LON, HDG);
    oc_world(world);
    oc_guard(on);
}
void toOrbit() { until([] { return get(OC_PHASE) == OC_PH_ORBIT; }, 100000); }
bool stopped() { return oc_return_out()[OC_RET_PHASE] == OC_RET_PH_STOPPED; }

// A crew's own flight, flown with the guard off and with it on: the same at every step, and the guard never had the craft.
void toTheBit(const char* what, const std::function<void(int)>& fly, const std::function<bool()>& ended) {
    Flown f[2];
    bool done[2] = {false, false};
    for (int on = 0; on < 2; ++on) {
        into = &f[on];
        fly(on);
        into = nullptr;
        f[on].saves = (int)guard(OC_GUARD_SAVES);
        f[on].wrecked = get(OC_CRASHED) != 0;
        done[on] = ended();
    }
    size_t same = 0;
    while (same < f[0].hash.size() && same < f[1].hash.size() && f[0].hash[same] == f[1].hash[same]) ++same;
    CHECK(f[0].hash.size() == f[1].hash.size() && same == f[0].hash.size(), "%s: another flight with the guard on, from step %zu of %zu", what, same, f[0].hash.size());
    CHECK(f[1].saves == 0 && f[1].held == 0, "%s: the guard took the craft %d times, for %.2f s", what, f[1].saves, f[1].held);
    CHECK(f[1].crewless == 0, "%s: for %.0f steps the guard said it was not watching because a crew flew", what, f[1].crewless);
    CHECK(done[0] && done[1] && !f[0].wrecked && !f[1].wrecked, "%s: the flight did not get where it was going (%d, %d): the test looked at nothing", what, done[0], done[1]);
    std::printf("  %s: %zu steps, the flight's hash the same at every one with the guard on; taken %d times\n", what, f[0].hash.size(), f[1].saves);
}

void toOrbitInAWind() {
    for (int day = 1; day <= 3; ++day) {
        char what[80];
        std::snprintf(what, sizeof what, "to orbit from 17C, wind %.1f (day %d)", day < 3 ? 1.5 : 3.0, day);
        toTheBit(what, [=](int on) { begin(on); oc_wind(day, day < 3 ? 1.5 : 3.0); toOrbit(); step(1000); }, [] { return get(OC_PHASE) == OC_PH_ORBIT; });
    }
    toTheBit("to orbit from 17C, still air", [](int on) { begin(on); toOrbit(); step(1000); }, [] { return get(OC_PHASE) == OC_PH_ORBIT; });
}

void homeInAWind() {
    for (int day = 41; day <= 43; day += 2) {
        char what[80];
        std::snprintf(what, sizeof what, "home from the entry to 17C, wind %.1f (day %d)", day < 43 ? 1.5 : 3.0, day);
        toTheBit(what, [=](int on) { begin(on); oc_scene(OC_SCENE_ENTRY); oc_guard(on); oc_wind(day, day < 43 ? 1.5 : 3.0); until(stopped, 300000); }, stopped);
    }
}

void theDisplay() {
    const auto down = [] { return get(OC_ON_GROUND) == 1 && get(OC_T) > 60 && get(OC_TAS) < 0.5; };
    toTheBit("the display from the runway, to its landing", [&](int on) { begin(on); oc_auto(OC_AUTO_SHOW); until(down, 100000); }, down);
    toTheBit("the display called in the air", [&](int on) { begin(on); oc_scene(OC_SCENE_AEROBATICS); oc_guard(on); oc_auto(OC_AUTO_SHOW); step(15000); }, [] { return (int)get(OC_AUTO) != OC_AUTO_OFF; });
}

void docking() {
    const auto docked = [] { return oc_dock_out()[OC_DOCK_PHASE] == OC_DOCK_PH_DOCKED; };
    toTheBit("docking from orbit", [&](int on) { begin(on); toOrbit(); oc_auto(OC_AUTO_DOCK); until(docked, 200000); step(200); }, docked);
}

void theDeckCrew() {
    for (int world = 0; world < 2; ++world)
        toTheBit(world ? "the deck's landing and its take-off, open" : "the deck's landing and its take-off, roofed", [=](int on) {
            begin(on, world); toOrbit(); oc_auto(OC_AUTO_DECK);
            until([] { return oc::g.deck.onDeck && oc_deck_out()[OC_DECK_PHASE] == OC_DECK_PH_LANDED; }, 200000);
            step(1000); oc_auto(OC_AUTO_TAKEOFF);
            until([] { return (int)get(OC_AUTO) != OC_AUTO_TAKEOFF; }, 100000); step(500); },
            [] { return (int)get(OC_AUTO) == OC_AUTO_APPROACH && oc_deck_out()[OC_DECK_TD_VERDICT] == OC_DECK_V_LANDED; });
}

void autoland(int on, int pad, int manner, int day, double wind, bool out) {
    begin(on, OC_WORLD_OPEN);
    oc_ring_wind(day, wind);
    oc_autoland_pad(pad);
    oc_autoland_manner(manner);
    toOrbit();
    oc_auto(OC_AUTO_AUTOLAND);
    until([] { return oc_autoland_out()[OC_AL_PHASE] == OC_AL_PH_LANDED; }, 200000);
    step(500);
    if (!out) return;
    oc_autoland_depart();
    until([] { return (int)get(OC_AUTO) != OC_AUTO_AUTOLAND; }, 200000);
    step(500);
}
bool onItsPad() { return oc::g.deck.onDeck && oc_deck_out()[OC_DECK_TD_VERDICT] == OC_DECK_V_LANDED && oc_deck_out()[OC_DECK_TD_OFF] < 1.0; }

void theCarrier() {
    toTheBit("the autoland as onto a carrier, pad 0, still air", [](int on) { autoland(on, 0, OC_AL_CARRIER, 0, 0, false); }, onItsPad);
    toTheBit("the autoland as onto a carrier, pad 2, wind 3 (day 5)", [](int on) { autoland(on, 2, OC_AL_CARRIER, 5, 3, false); }, onItsPad);
}

void theAirliner() {
    toTheBit("the autoland as an airliner, pad 1, wind 2 (day 4)", [](int on) { autoland(on, 1, OC_AL_AIRLINER, 4, 2, false); }, onItsPad);
    toTheBit("the autoland as an airliner, pad 0, wind 3 (day 6), and its way out", [](int on) { autoland(on, 0, OC_AL_AIRLINER, 6, 3, true); }, [] { return (int)get(OC_AUTO) == OC_AUTO_APPROACH; });
}

// The flight home called in the climb, before there is an orbit to come home from: a key anybody may press. Its crew flies the craft
// into the ground with half its propellant aboard. Under the guard it is taken at the last, and the crew, begun again from where the
// craft then flies, brings it home.
void homeCalledInTheClimb() {
    const double at[] = {45, 60, 90, 150, 253, 271, 300, 350, 408, 450, 483, 495};
    int wrecked[2] = {0, 0}, home = 0, saves = 0;
    double prop = 1e9;
    for (int on = 0; on < 2; ++on)
        for (const double t : at) {
            begin(on);
            until([=] { return get(OC_T) >= t; }, 100000);
            oc_auto(OC_AUTO_RETURN);
            CHECK((int)get(OC_AUTO) == OC_AUTO_RETURN, "called at %.0f s: refused", t);
            until(stopped, 700000);
            wrecked[on] += get(OC_CRASHED) != 0;
            if (!on && get(OC_CRASHED) != 0) prop = std::fmin(prop, get(OC_PROP));
            if (on) { home += stopped(); saves += (int)guard(OC_GUARD_SAVES); }
            std::printf("    called at %3.0f s, the guard %s: %s at %.0f s, %.0f kg aboard, taken %.0f times\n", t, on ? "on " : "off", get(OC_CRASHED) != 0 ? "a wreck" : stopped() ? "home and stopped" : "flying", get(OC_T), get(OC_PROP), guard(OC_GUARD_SAVES));
            if (on) CHECK(get(OC_CRASHED) == 0, "called at %.0f s: a wreck under the guard, at %.0f s, %.0f kg aboard", t, get(OC_T), get(OC_PROP));
        }
    CHECK(wrecked[0] >= 4, "without the guard only %d of 12 were wrecked: the test looks at nothing", wrecked[0]);
    std::printf("  the flight home called at 45 to 495 s of the climb: without the guard %d of 12 wrecked, with %.0f kg aboard at the least; with it %d, %d home and stopped on the runway, the craft taken %d times in all\n",
                wrecked[0], prop, wrecked[1], home, saves);
}

// The Ring waits where the crew arrives in still air. In a wind of 2.2 (day 42) the crew to orbit comes to it a little otherwise, and
// coasts into it, 714 s after the brakes were let go. Under the guard it is taken out of the way.
void coastsIntoTheRing() {
    int wrecked[2] = {0, 0};
    for (int on = 0; on < 2; ++on) {
        begin(on);
        oc_wind(42, 2.2);
        step(50 * 900);
        wrecked[on] = get(OC_CRASHED) != 0;
        std::printf("  the crew to orbit in a wind of 2.2 (day 42), the guard %s: %s; the craft taken %.0f times\n", on ? "on" : "off", wrecked[on] ? "a wreck on the Ring" : "past it", guard(OC_GUARD_SAVES));
    }
    CHECK(wrecked[0] == 1, "without the guard it is no wreck: the test looks at nothing");
    CHECK(wrecked[1] == 0, "a wreck under the guard");
}

// Nothing that flies the craft or shows the way switches the guard off, or has it say that it is not watching because a crew flies:
// every crew called from every start point it can be called from, the director on and off, and each flown for a minute.
void nothingSwitchesItOff() {
    int calls = 0, had = 0;
    for (int scene = 0; scene < OC_SCENE_COUNT; ++scene)
        for (int crew = OC_AUTO_CREW; crew <= OC_AUTO_SHOW; ++crew)
            for (int world = 0; world < 2; ++world) {
                oc_reset(32.8968, -97.0380, 180.0);
                oc_world(world);
                if (scene && !oc_scene(scene)) continue;
                oc_guard(1);
                oc_fd(crew % 2);
                oc_auto(crew);
                ++calls;
                had += (int)get(OC_AUTO) == crew;
                for (int i = 0; i < 60; ++i) {
                    oc_step(50);
                    if (i == 30) oc_fd(!(crew % 2));
                    CHECK(guard(OC_GUARD_ON) == 1, "scene %d, crew %d: the guard is off after %d s", scene, crew, i);
                    CHECK(guard(OC_GUARD_SILENT) != OC_GUARD_NO_CREW, "scene %d, crew %d: not watching because a crew flies, after %d s", scene, crew, i);
                    CHECK(oc::g.guard.minds != 0, "scene %d, crew %d: it answers for nobody after %d s", scene, crew, i);
                }
                oc_auto(OC_AUTO_OFF);
                oc_step(1);
                CHECK(guard(OC_GUARD_ON) == 1 && oc::g.guard.minds == 1, "scene %d, crew %d: the hands are not watched after it", scene, crew);
            }
    std::printf("  %d calls of a crew at %d start points in both worlds, %d of them given the craft: the guard on throughout, and never silent because a crew flew\n", calls, OC_SCENE_COUNT, had);
}

// Far from everything a crew's flight costs what it did: in orbit, and above the air on the way there, the guard looks at nothing.
void asleepWhereNothingIsNear() {
    begin(1);
    until([] { return get(OC_ALT) > 90000; }, 100000);
    const long long looks = oc::guardLooks;
    const double t = get(OC_T);
    toOrbit();
    step(50 * 600);
    CHECK(oc::guardLooks == looks, "%lld looks from 90 km up to orbit and ten minutes on", oc::guardLooks - looks);
    CHECK(guard(OC_GUARD_SILENT) == OC_GUARD_NO_HIGH, "silent for %.0f", guard(OC_GUARD_SILENT));
    std::printf("  from 90 km up at %.0f s to orbit and ten minutes on, under the crew: %lld looks\n", t, oc::guardLooks - looks);
    begin(1);
    const long long before = oc::guardLooks;
    until([] { return get(OC_ALT) > 90000; }, 100000);
    std::printf("  from the runway to 90 km, %.0f s: %lld looks, %.2f a second\n", get(OC_T), oc::guardLooks - before, (oc::guardLooks - before) / get(OC_T));
    CHECK(oc::guardLooks - before < 4 * 50 * get(OC_T) / 10, "%lld looks on the way up", oc::guardLooks - before);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"to_orbit_in_a_wind_to_the_bit", toOrbitInAWind},
    {"home_in_a_wind_to_the_bit", homeInAWind},
    {"the_display_to_the_bit", theDisplay},
    {"docking_to_the_bit", docking},
    {"the_deck_crew_to_the_bit", theDeckCrew},
    {"the_carrier_to_the_bit", theCarrier},
    {"the_airliner_and_its_way_out_to_the_bit", theAirliner},
    {"home_called_in_the_climb", homeCalledInTheClimb},
    {"a_crew_that_coasts_into_the_ring", coastsIntoTheRing},
    {"nothing_above_it_switches_it_off", nothingSwitchesItOff},
    {"asleep_where_nothing_is_near", asleepWhereNothingIsNear},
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
