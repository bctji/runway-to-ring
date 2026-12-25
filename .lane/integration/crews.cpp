// crews.cpp — the guard under the crews, measured. Two questions, every flight reproducible from its kind and its number:
//   own     what a guard that watches a crew would have to leave alone: every crew's own flight as the game flies it, flown twice, once
//           plain and once watched, and compared step for step: where the two part, how often the guard takes the craft, when, from
//           whom, for how long, and how each ends.
//   called, begun, home, ring
//           what it would save: crews' flights that end in a wreck with the guard on: a crew called from a bad state, a crew that begins
//           from a start point with a wind, little propellant or the gear the wrong way, the flight home from odd orbits, the crews
//           at the Ring called from anywhere. Who flew at the wreck, and whether the guard was silent because a crew flew.
// "Plain" and "watched": built with -DWATCH against a core that has oc::guardWatchesCrews (the scratch tree of the lane's first
// measurement: the least change that has the guard watch a crew as it does a person), plain is the guard on as it is and watched
// is that flag set. Built without, against the tree's own core, plain is the guard off and watched is the guard on.
// What is a wreck is the core's own word (State::crashed). Built against the core's library; not part of the tree's build.
//   g++ -O2 -std=c++17 [-DWATCH] -Iflight/orbit/core .lane/integration/crews.cpp flight/orbit/build/liborbit_core.a -o crews
//   ./crews own [from] [to]            ./crews <called|begun|home|ring> <from> <to> [all]      PLAIN=1: only the plain pass
#include "internal.h"
#include "orbit_autoland.h"
#include "orbit_core.h"
#include "orbit_deck.h"
#include "orbit_dock.h"
#include "orbit_guard.h"
#include "orbit_return.h"
#include "orbit_ring_air.h"
#include "orbit_scene.h"
#include "orbit_show.h"
#include "orbit_tv.h"
#include "orbit_wind.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <string>
#include <vector>
using oc::State;
using oc::V3;

namespace {

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // 17C, as orbit_fingerprint has it

struct Dice {
    unsigned long long x;
    double u() { unsigned long long z = (x += 0x9E3779B97F4A7C15ull); z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull; z = (z ^ (z >> 27)) * 0x94D049BB133111EBull; return (double)((z ^ (z >> 31)) >> 11) / 9007199254740992.0; }
    double operator()(double a, double b) { return a + (b - a) * u(); }
    int stop() { const double r = u(); return r < 0.4 ? 0 : r < 0.7 ? -1 : 1; }
    int of(int n) { return (int)(u() * n); }
};

bool watched = false;   // the pass that is being flown
void guardFor(bool watch) {
#ifdef WATCH
    oc_guard(1);
    oc::guardWatchesCrews = watch ? 1 : 0;
#else
    oc_guard(watch ? 1 : 0);
#endif
}

const char* CREWS[] = {"hands", "CREW", "APPROACH", "RETURN", "DOCK", "DECK", "TAKEOFF", "AUTOLAND", "SHOW"};
bool nearRing() { return oc_out()[OC_RING_RANGE] < 9000; }
int phaseOf(int crew) {
    switch (crew) {
        case OC_AUTO_CREW: return (int)oc_out()[OC_PHASE];
        case OC_AUTO_RETURN: return (int)oc_return_out()[OC_RET_PHASE];
        case OC_AUTO_DOCK: return (int)oc_dock_out()[OC_DOCK_PHASE];
        case OC_AUTO_DECK: case OC_AUTO_TAKEOFF: return (int)oc_deck_out()[OC_DECK_PHASE];
        case OC_AUTO_AUTOLAND: return (int)oc_autoland_out()[OC_AL_PHASE];
        case OC_AUTO_SHOW: return (int)oc_show_out()[OC_SHOW_FIGURE];
        default: return 0;
    }
}

unsigned physOf() {   // the flight itself: where the craft is, how it goes and lies, what it weighs, and who flies
    const State& s = oc::g;
    const double v[] = {s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z, s.q.w, s.q.x, s.q.y, s.q.z, s.w.x, s.w.y, s.w.z, s.prop, s.thr, s.nozzle, (double)s.gear, (double)s.onGround, (double)s.crashed, (double)s.autoMode, (double)s.dock.held, (double)s.deck.onDeck};
    unsigned h = 2166136261u;
    const unsigned char* b = reinterpret_cast<const unsigned char*>(v);
    for (unsigned long i = 0; i < sizeof v; ++i) { h ^= b[i]; h *= 16777619u; }
    return h;
}

struct Take { double t, height, speed, dur; int crew, phase, doing, off, ring, hopeless; };
struct Rec {
    std::vector<unsigned> trace;
    std::vector<Take> takes;
    long steps = 0, near = 0;
    double ms = 0, msNear = 0, msMost = 0, flown = 0;
    bool flying = false;
    int crashed = 0, crashAuto = 0, crashSilent = 0, crashFlying = 0, crashPhase = 0, crashRing = 0, everCrew = 0;
    double crashT = 0, crashHeight = 0, crashProp = 0, crewT = -1e9;
};

void tick(Rec& r, int n = 1) {
    for (int i = 0; i < n; ++i) {
        if (oc::g.crashed && r.crashed) return;
        const int crew = (int)oc::g.autoMode, phase = phaseOf(crew), silent = (int)oc_guard_out()[OC_GUARD_SILENT], had = oc_guard_out()[OC_GUARD_FLYING] > 0.5, ring = nearRing();
        const double height = ring ? oc_deck_out()[OC_DECK_HEIGHT] : oc_out()[OC_ALT], t = oc_out()[OC_T], prop = oc::g.prop;
        const bool close = ring || oc_out()[OC_ALT] < 3000;
        if (crew) { r.everCrew = 1; r.crewT = t; }
        const auto c0 = std::chrono::steady_clock::now();
        oc_step(1);
        const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
        r.ms += ms; ++r.steps; r.msMost = std::fmax(r.msMost, ms);
        if (close) { r.msNear += ms; ++r.near; }
        r.trace.push_back(physOf());
        const double* o = oc_guard_out();
        const bool flies = o[OC_GUARD_FLYING] > 0.5;
        if (flies) r.flown += OC_DT;
        if (flies && !r.flying) r.takes.push_back({t, height, ring ? std::hypot(oc_deck_out()[OC_DECK_VERTICAL], oc_deck_out()[OC_DECK_ALONG]) : oc_out()[OC_TAS], 0, crew, phase, (int)o[OC_GUARD_DOING], (int)o[OC_GUARD_OFF], ring, (int)o[OC_GUARD_HOPELESS]});
        if (flies && !r.takes.empty()) r.takes.back().dur += OC_DT;
        r.flying = flies;
        if (oc::g.crashed && !r.crashed) { r.crashed = 1; r.crashAuto = crew; r.crashSilent = silent; r.crashFlying = had; r.crashPhase = phase; r.crashT = t; r.crashHeight = height; r.crashProp = prop; r.crashRing = ring; }
    }
}
template <class F> bool until(Rec& r, F done, long most) {
    for (long i = 0; i < most && !oc::g.crashed; ++i) { if (done()) return true; tick(r); }
    return done();
}

std::string outcome() {
    char b[200];
    const State& s = oc::g;
    if (s.crashed) return "WRECK";
    if (s.dock.held) return "docked";
    if (s.deck.onDeck) { snprintf(b, sizeof b, "on the deck (pad %d, %.2f m off it, %.2f m/s of sink, verdict %d)", (int)oc_deck_out()[OC_DECK_TD_PAD], oc_deck_out()[OC_DECK_TD_OFF], oc_deck_out()[OC_DECK_TD_SINK], (int)oc_deck_out()[OC_DECK_TD_VERDICT]); return b; }
    if (s.onGround) { snprintf(b, sizeof b, "on the ground at %.1f m/s", oc_out()[OC_TAS]); return b; }
    snprintf(b, sizeof b, "flying, %s, %.0f m up, %.0f m/s, %.0f kg", CREWS[s.autoMode], oc_out()[OC_ALT], oc_out()[OC_VORB], s.prop);
    return b;
}

// ---- the crews' own flights ---------------------------------------------------------------------------------------------------

void begin(int world = OC_WORLD_ROOFED) { oc_reset(LAT, LON, HDG); oc_world(world); guardFor(watched); }
void toOrbit(Rec& r) { until(r, [] { return oc_out()[OC_PHASE] == OC_PH_ORBIT || oc_out()[OC_T] > 1500; }, 100000); }
void home(Rec& r) {
    oc_auto(OC_AUTO_RETURN);
    until(r, [] { return oc_return_out()[OC_RET_PHASE] == OC_RET_PH_STOPPED; }, 500000);
}
void landed(Rec& r, long most) { until(r, [] { return oc::g.deck.onDeck && oc_deck_out()[OC_DECK_PHASE] == OC_DECK_PH_LANDED; }, most); }

struct Own { std::string name; std::function<void(Rec&)> fly; };
std::vector<Own> catalogue() {
    std::vector<Own> all;
    char b[200];
    for (int w = 0; w < 5; ++w) {   // the crew to orbit: still air, and four days of wind
        const double strength = w == 0 ? 0 : w < 3 ? 1.5 : 3.0;
        snprintf(b, sizeof b, "to orbit from 17C, wind %.1f (day %d)", strength, w);
        all.push_back({b, [=](Rec& r) { begin(); oc_wind(w, strength); toOrbit(r); tick(r, 3000); }});
    }
    for (const double at : {800.0, 2620.0, 3700.0})
        for (int w = 0; w < 3; ++w) {   // and home again to 17C
            const double strength = w == 0 ? 0 : w == 1 ? 1.5 : 3.0;
            snprintf(b, sizeof b, "home to 17C, called at %.0f s, wind %.1f (day %d)", at, strength, w + 10);
            all.push_back({b, [=](Rec& r) { begin(); oc_wind(w + 10, strength); toOrbit(r); until(r, [=] { return oc_out()[OC_T] >= at; }, 300000); home(r); }});
        }
    all.push_back({"home from the entry's start point", [](Rec& r) { begin(); oc_scene(OC_SCENE_ENTRY); guardFor(watched); until(r, [] { return oc_return_out()[OC_RET_PHASE] == OC_RET_PH_STOPPED; }, 500000); }});
    for (int w = 1; w < 5; ++w) {   // and its landing alone in a wind, the take-off being another flight in one
        const double strength = w < 3 ? 1.5 : 3.0;
        snprintf(b, sizeof b, "home from the entry's start point, wind %.1f (day %d)", strength, w + 40);
        all.push_back({b, [=](Rec& r) { begin(); oc_scene(OC_SCENE_ENTRY); guardFor(watched); oc_wind(w + 40, strength); until(r, [] { return oc_return_out()[OC_RET_PHASE] == OC_RET_PH_STOPPED; }, 500000); }});
    }
    all.push_back({"the approach's crew, from orbit, five minutes", [](Rec& r) { begin(); toOrbit(r); oc_auto(OC_AUTO_APPROACH); tick(r, 15000); }});
    for (int world = 0; world < 2; ++world) {
        snprintf(b, sizeof b, "docking from orbit, undocking, home (%s)", world ? "open" : "roofed");
        all.push_back({b, [=](Rec& r) { begin(world); toOrbit(r); oc_auto(OC_AUTO_DOCK); until(r, [] { return oc_dock_out()[OC_DOCK_PHASE] == OC_DOCK_PH_DOCKED; }, 200000); tick(r, 500); oc_undock(); home(r); }});
        snprintf(b, sizeof b, "the deck's landing from orbit, its take-off, home (%s)", world ? "open" : "roofed");
        all.push_back({b, [=](Rec& r) {
            begin(world); toOrbit(r); oc_auto(OC_AUTO_DECK);
            if ((int)oc_out()[OC_AUTO] != OC_AUTO_DECK) { printf("    (refused: %d)\n", (int)oc_deck_out()[OC_DECK_REFUSED]); return; }
            landed(r, 200000); tick(r, 1500); oc_auto(OC_AUTO_TAKEOFF);
            until(r, [] { return oc::g.autoMode != OC_AUTO_TAKEOFF; }, 100000); tick(r, 500); home(r); }});
    }
    // the autoland into the open Ring: to each pad in each manner in still air; in wind; waved off; and its way out, and home
    const auto autoland = [&](int pad, int manner, int day, double strength, bool waved, bool on) {
        snprintf(b, sizeof b, "the autoland from orbit to pad %d, %s, wind %.0f (day %d)%s%s", pad, manner ? "carrier" : "airliner", strength, day, waved ? ", waved off" : "", on ? ", its way out, home" : "");
        all.push_back({b, [=](Rec& r) {
            begin(OC_WORLD_OPEN); oc_ring_wind(day, strength); oc_autoland_pad(pad); oc_autoland_manner(manner); toOrbit(r); oc_auto(OC_AUTO_AUTOLAND);
            if ((int)oc_out()[OC_AUTO] != OC_AUTO_AUTOLAND) { printf("    (refused: %d)\n", (int)oc_autoland_out()[OC_AL_REFUSED]); return; }
            if (waved) { until(r, [] { return oc_autoland_out()[OC_AL_PHASE] == OC_AL_PH_FINAL && std::fabs(oc_autoland_out()[OC_AL_TO_GO]) < 1500; }, 200000); printf("    (waved off: %d)\n", oc_autoland_waveoff()); }
            until(r, [] { return oc_autoland_out()[OC_AL_PHASE] == OC_AL_PH_LANDED || oc::g.autoMode != OC_AUTO_AUTOLAND; }, 200000);
            tick(r, 1000);
            if (!on) return;
            if (!oc_autoland_depart()) { printf("    (the way out refused: %d)\n", (int)oc_autoland_out()[OC_AL_REFUSED]); return; }
            until(r, [] { return oc::g.autoMode != OC_AUTO_AUTOLAND; }, 200000); tick(r, 500); home(r); }});
    };
    for (int pad = 0; pad < 3; ++pad) for (int manner = 0; manner < 2; ++manner) autoland(pad, manner, 0, 0, false, pad == 1);
    for (int day = 1; day <= 6; ++day) autoland(day % 3, day % 2, day, day <= 2 ? 1 : day <= 4 ? 2 : 3, false, day == 6);
    autoland(1, 0, 0, 0, true, false);
    autoland(2, 1, 7, 2, true, false);
    for (int day = 0; day < 3; ++day) {
        snprintf(b, sizeof b, "the autoland from its start point on the way in, wind %d (day %d)", day ? day + 1 : 0, day + 20);
        all.push_back({b, [=](Rec& r) { begin(OC_WORLD_OPEN); oc_scene(OC_SCENE_APPROACH); guardFor(watched); oc_ring_wind(day + 20, day ? day + 1 : 0); until(r, [] { return oc_autoland_out()[OC_AL_PHASE] == OC_AL_PH_LANDED || oc::g.autoMode != OC_AUTO_AUTOLAND; }, 100000); tick(r, 500); }});
    }
    // the display: from the runway, and called in the air over the field
    all.push_back({"the display from the runway, to its landing", [](Rec& r) { begin(); oc_auto(OC_AUTO_SHOW); if ((int)oc_out()[OC_AUTO] != OC_AUTO_SHOW) { printf("    (refused: %d)\n", (int)oc_show_out()[OC_SHOW_WHY]); return; } until(r, [] { return oc::g.onGround && oc_out()[OC_T] > 60 && oc_out()[OC_TAS] < 0.5; }, 100000); }});
    all.push_back({"the display called in the air over the field, to its landing", [](Rec& r) { begin(); oc_scene(OC_SCENE_AEROBATICS); guardFor(watched); oc_auto(OC_AUTO_SHOW); if ((int)oc_out()[OC_AUTO] != OC_AUTO_SHOW) { printf("    (refused: %d)\n", (int)oc_show_out()[OC_SHOW_WHY]); return; } until(r, [] { return oc::g.onGround && oc_out()[OC_TAS] < 0.5; }, 100000); }});
    all.push_back({"the display from the runway in a wind of 2 (day 30)", [](Rec& r) { begin(); oc_wind(30, 2); oc_auto(OC_AUTO_SHOW); until(r, [] { return oc::g.onGround && oc_out()[OC_T] > 60 && oc_out()[OC_TAS] < 0.5; }, 100000); }});
    return all;
}

const double RESERVE_KG = 15 * oc::T_MAX / (oc::ISP * oc::G0);   // the tank's last fifteen seconds of full thrust, which the guard does not count on (guard.cpp, RESERVE)
const char* DOING[] = {"-", "roll", "pull", "stand", "flare", "ease", "glide", "brake", "away", "hover"};
void printTakes(const Rec& r) {
    for (const Take& k : r.takes)
        printf("      taken at t %.2f from %s (its phase %d), %s %.1f m up at %.1f m/s: %s%s, kept off %d, for %.2f s\n", k.t, CREWS[k.crew], k.phase, k.ring ? "at the Ring" : "over the Earth", k.height, k.speed, DOING[k.doing], k.hopeless ? " (hopeless)" : "", k.off, k.dur);
}

int own(int from, int to) {
    const std::vector<Own> all = catalogue();
    int parted = 0, taken = 0, wrecksPlain = 0, wrecksWatched = 0, n = 0;
    double flownS = 0;
    for (int i = from; i < to && i < (int)all.size(); ++i, ++n) {
        Rec plain, watch;
        watched = false; all[i].fly(plain); const std::string endPlain = outcome();
        if (getenv("PLAIN")) { printf("#%d %s: %ld steps, %s; %.1f us a step, %.1f near, %.2f ms at the most\n", i, all[i].name.c_str(), plain.steps, endPlain.c_str(), 1000 * plain.ms / plain.steps, 1000 * plain.msNear / std::fmax(1, plain.near), plain.msMost); continue; }
        watched = true; all[i].fly(watch); const std::string endWatch = outcome();
        long same = 0;
        while (same < (long)plain.trace.size() && same < (long)watch.trace.size() && plain.trace[same] == watch.trace[same]) ++same;
        const bool whole = same == (long)plain.trace.size() && same == (long)watch.trace.size();
        printf("#%d %s\n    plain: %ld steps, %s; %.1f us a step, %.1f near, %.2f ms at the most\n    watched: %ld steps, %s; %.1f us a step, %.1f near, %.2f ms at the most\n    %s; taken %zu times, %.1f s in all\n", i, all[i].name.c_str(),
               plain.steps, endPlain.c_str(), 1000 * plain.ms / plain.steps, 1000 * plain.msNear / std::fmax(1, plain.near), plain.msMost,
               watch.steps, endWatch.c_str(), 1000 * watch.ms / watch.steps, 1000 * watch.msNear / std::fmax(1, watch.near), watch.msMost,
               whole ? "THE SAME FLIGHT to the bit" : "ANOTHER FLIGHT", watch.takes.size(), watch.flown);
        if (!whole) printf("    the same for %ld steps (%.2f s)\n", same, same * OC_DT);
        if (!plain.takes.empty()) { printf("    plain:\n"); printTakes(plain); }
        printTakes(watch);
        parted += !whole; taken += (int)watch.takes.size(); flownS += watch.flown; wrecksPlain += plain.crashed; wrecksWatched += watch.crashed;
        fflush(stdout);
    }
    printf("own: %d flights; %d another flight when watched; taken %d times, %.1f s in all; wrecks: %d plain, %d watched\n", n, parted, taken, flownS, wrecksPlain, wrecksWatched);
    return 0;
}

// ---- what it would save ---------------------------------------------------------------------------------------------------------

struct Held { double p = 0, r = 0, y = 0, thr = 1; int gear = 0; double brake = 0, tx = 0, ty = 0, tz = 0; };
void give(const Held& h) { oc_controls(h.p, h.r, h.y, h.thr, h.tx, h.ty, h.tz, h.gear, h.brake); }
Held asItIs() { Held h; h.thr = oc::hands.throttle; h.gear = oc::hands.gearDown; h.brake = 0; return h; }
void thrown(Held& h, Dice& d, bool ring) {   // a child's hands, for a moment
    const double what = d.u();
    if (what < 0.62) { h.p = d.stop(); h.r = d.stop(); h.y = d.stop(); if (d.u() < 0.6) h.y = 0; }
    else if (what < 0.80) { h.thr = d.u(); if (d.u() < 0.3) h.thr = 0; else if (d.u() < 0.3) h.thr = 1; }
    else if (what < 0.86) h.gear = !h.gear;
    else if (what < 0.93) oc_tv(!oc::g.tv.on);
    else if (ring) { h.tx = d.stop(); h.ty = d.stop(); h.tz = d.stop(); }
    else oc_sas(d.of(6));
    give(h);
}
// The crew is flown on until its flight is over, or for so long.
void crewOn(Rec& r, double seconds) {
    until(r, [] {
        const State& s = oc::g;
        if (s.dock.held || (s.deck.onDeck && s.thr < 0.02 && oc_deck_out()[OC_DECK_PHASE] == OC_DECK_PH_LANDED)) return true;
        if (s.onGround && oc_out()[OC_TAS] < 0.5 && s.thr < 0.02) return true;
        return false; }, (long)(seconds / OC_DT));
}

struct Flight { std::string where, note; };
// a crew called from every bad state a person can make over the Earth, and left to fly: called once, after the hands have thrown the craft about
Flight called(unsigned long long n, Rec& r) {
    Dice d{n * 7919 + 101};
    const int SCENES[] = {OC_SCENE_AEROBATICS, OC_SCENE_FINAL, OC_SCENE_EDGE, OC_SCENE_ENTRY, OC_SCENE_RUNWAY, OC_SCENE_STREETS, OC_SCENE_RANGE, OC_SCENE_GULF, OC_SCENE_GLIDE, OC_SCENE_AEROBATICS};
    const char* NAMES[] = {"aerobatics", "final", "edge", "entry", "runway", "streets", "range", "gulf", "glide", "aerobatics"};
    const int k = d.of(10), scene = SCENES[k];
    oc_reset(32.8968, -97.0380, 180.0);
    if (scene) oc_scene(scene);
    guardFor(watched);
    const int day = d.of(1000);
    if (d.u() < 0.4) oc_wind(day, d(0.5, 3));
    if (d.u() < 0.5) oc_hands(OC_HANDS_FREE);
    if ((int)oc_out()[OC_AUTO] != OC_AUTO_OFF) oc_auto(OC_AUTO_OFF);
    Held h = asItIs();
    if (scene == OC_SCENE_RUNWAY) { h.thr = 1; h.gear = 1; h.p = 0.6; give(h); tick(r, 50 * 28); }
    const double play = d(1, 40), often = d(0.2, 3);
    double next = 0;
    for (int i = 0; i < play * 50 && !oc::g.crashed; i += 5) {
        if (i * OC_DT >= next) { next = i * OC_DT + d(0.05, often); thrown(h, d, false); }
        tick(r, 5);
    }
    const double pick = d.u();
    const int crew = pick < 0.4 ? OC_AUTO_CREW : pick < 0.8 ? OC_AUTO_RETURN : OC_AUTO_SHOW;
    if (oc::g.crashed) return {NAMES[k], "wrecked before the call"};
    oc_auto(crew);
    char b[120];
    snprintf(b, sizeof b, "%s asked for after %.0f s, %s", CREWS[crew], play, (int)oc_out()[OC_AUTO] == crew ? "has it" : "refused");
    crewOn(r, crew == OC_AUTO_CREW ? 900 : 4000);
    return {NAMES[k], b};
}
// a crew that begins its own flight on the runway, in a wind, with little in the tank, the lever the wrong way, on another heading or another field
Flight begun(unsigned long long n, Rec& r) {
    Dice d{n * 7919 + 202};
    const double heading = d.u() < 0.5 ? 180.0 : d(0, 360);
    const bool dallas = d.u() < 0.7;
    const double lat = dallas ? 32.8968 : d(-60, 60), lon = dallas ? -97.0380 : d(-180, 180);
    oc_reset(lat, lon, heading);
    guardFor(watched);
    const int day = d.of(1000);
    const double strength = d.u() < 0.6 ? d(0, 3) : 0;
    oc_wind(day, strength);
    const double prop = d.u() < 0.5 ? oc::M_PROP0 : std::exp(d(std::log(300.0), std::log(oc::M_PROP0)));
    oc::g.prop = prop;
    const int lever = d.u() < 0.3 ? 0 : 1;
    oc_controls(0, 0, 0, 0, 0, 0, 0, lever, 1);
    const int crew = d.u() < 0.75 ? OC_AUTO_CREW : OC_AUTO_SHOW;
    if (crew == OC_AUTO_SHOW) oc_auto(OC_AUTO_SHOW);
    char b[160];
    snprintf(b, sizeof b, "%s heading %.0f, wind %.1f (day %d), %.0f kg, lever %s%s", CREWS[crew], heading, strength, day, prop, lever ? "down" : "up", (int)oc_out()[OC_AUTO] == crew ? "" : ", refused");
    if (crew == OC_AUTO_CREW) { until(r, [] { return oc_out()[OC_PHASE] == OC_PH_ORBIT; }, 60000); tick(r, 1000); }
    else until(r, [] { return oc::g.onGround && oc_out()[OC_T] > 60 && oc_out()[OC_TAS] < 0.5; }, 100000);
    return {dallas ? "17C's field" : "another field", b};
}
// the flight home from odd orbits: the crew's own orbit pushed about, the call at any time, little in the tank, a wind at home
Flight homeFrom(unsigned long long n, Rec& r) {
    Dice d{n * 7919 + 303};
    oc_reset(LAT, LON, HDG);
    guardFor(watched);
    const int day = d.of(1000);
    const double strength = d.u() < 0.5 ? d(0, 3) : 0;
    oc_wind(day, strength);
    const int kind = d.of(5);
    char b[200];
    if (kind == 4) {   // from the climb, before orbit
        const double at = d(60, 520);
        until(r, [=] { return oc_out()[OC_T] >= at; }, 100000);
        snprintf(b, sizeof b, "called in the climb at %.0f s, %.0f m up; wind %.1f (day %d)", at, oc_out()[OC_ALT], strength, day);
    } else {
        until(r, [] { return oc_out()[OC_PHASE] == OC_PH_ORBIT; }, 100000);
        const double at = oc_out()[OC_T] + d(5, 6000);
        until(r, [=] { return oc_out()[OC_T] >= at; }, 400000);
        V3 push{0, 0, 0};
        if (kind >= 1) {   // pushed: along the way, up, and across, m/s
            const V3 way = oc::unit(oc::g.v), up = oc::unit(oc::g.r), across = oc::cross(way, up);
            const double a = d(-60, 40), u = d(-80, 80), c = d(-150, 150);
            push = way * a + up * u + across * c;
            oc::g.v = oc::g.v + push;
        }
        if (kind >= 2) oc::g.prop = std::exp(d(std::log(200.0), std::log(oc::g.prop)));
        if (kind == 3) { oc::g.w = V3{d(-0.3, 0.3), d(-0.3, 0.3), d(-0.3, 0.3)}; }
        snprintf(b, sizeof b, "called at %.0f s, pushed by %.0f m/s, %.0f kg%s; wind %.1f (day %d)", at, oc::norm(push), oc::g.prop, kind == 3 ? ", tumbling" : "", strength, day);
    }
    oc_auto(OC_AUTO_RETURN);
    std::string note = b;
    if ((int)oc_out()[OC_AUTO] != OC_AUTO_RETURN) note += ", refused";
    until(r, [] { return oc_return_out()[OC_RET_PHASE] == OC_RET_PH_STOPPED || (oc::g.onGround && oc_out()[OC_TAS] < 0.5 && oc_out()[OC_T] > 100); }, 700000);
    return {"home", note};
}
// the crews at the Ring, called from anywhere a child's hands have brought the craft, and left to fly
Flight ringCall(unsigned long long n, Rec& r) {
    Dice d{n * 7919 + 404};
    const int SCENES[] = {OC_SCENE_PORT, OC_SCENE_APPROACH, OC_SCENE_HOVER, OC_SCENE_DECK, OC_SCENE_FLOOR, OC_SCENE_HOVER};
    const char* NAMES[] = {"port", "approach", "hover", "deck", "floor", "hover"};
    const int k = d.of(6), world = d.u() < 0.75 ? OC_WORLD_OPEN : OC_WORLD_ROOFED;
    oc_reset(32.8968, -97.0380, 180.0);
    oc_world(world);
    if (!oc_scene(SCENES[k])) return {NAMES[k], "no such place in this world"};
    guardFor(watched);
    const int day = d.of(1000);
    if (world == OC_WORLD_OPEN && d.u() < 0.5) oc_ring_wind(day, d(0.5, 3));
    if ((int)oc_out()[OC_AUTO] != OC_AUTO_OFF) oc_auto(OC_AUTO_OFF);
    Held h = asItIs();
    if (d.u() < 0.5) oc_sas(OC_SAS_DECK);
    const double play = d(0.5, 45), often = d(0.3, 4);
    double next = 0;
    for (int i = 0; i < play * 50 && !oc::g.crashed; i += 5) {
        if (i * OC_DT >= next) { next = i * OC_DT + d(0.05, often); thrown(h, d, true); }
        tick(r, 5);
    }
    if (oc::g.crashed) return {NAMES[k], "wrecked before the call"};
    const int CALLS[] = {OC_AUTO_AUTOLAND, OC_AUTO_AUTOLAND, OC_AUTO_DECK, OC_AUTO_DOCK, OC_AUTO_TAKEOFF, OC_AUTO_RETURN, OC_AUTO_APPROACH, OC_AUTO_CREW};
    const int crew = CALLS[d.of(8)];
    oc_auto(crew);
    char b[160];
    snprintf(b, sizeof b, "%s, %s asked for after %.0f s: %s", world ? "open" : "roofed", CREWS[crew], play, (int)oc_out()[OC_AUTO] == crew ? "has it" : "refused or waits");
    crewOn(r, crew == OC_AUTO_RETURN ? 600 : 900);
    return {NAMES[k], b};
}

int kindOf(const std::string& kind, unsigned long long from, unsigned long long to, bool all) {
    const auto began = std::chrono::steady_clock::now();
    const double budget = getenv("BUDGET") ? atof(getenv("BUDGET")) : 1e9;
    int flights = 0, wrecks[2] = {0, 0}, underCrew[2] = {0, 0}, silentCrew[2] = {0, 0}, byCrew[2][9] = {{0}}, takes = 0, saved = 0, lost = 0;
    double ms[2] = {0, 0};
    long steps[2] = {0, 0};
    for (unsigned long long n = from; n < to; ++n) {
        if (std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count() > budget) break;
        Rec rec[2];
        Flight f[2];
        for (int pass = 0; pass < (getenv("PLAIN") ? 1 : 2); ++pass) {
            watched = pass == 1;
            Rec& r = rec[pass];
            f[pass] = kind == "called" ? called(n, r) : kind == "begun" ? begun(n, r) : kind == "home" ? homeFrom(n, r) : ringCall(n, r);
            ms[pass] += r.ms; steps[pass] += r.steps;
            wrecks[pass] += r.crashed;
            if (r.crashed && r.crashAuto) { ++underCrew[pass]; ++byCrew[pass][r.crashAuto]; silentCrew[pass] += r.crashSilent == OC_GUARD_NO_CREW; }
            {
                const char* tank = !r.crashed ? "" : r.crashProp > RESERVE_KG ? " PROPELLANT" : r.crashProp > 0 ? " RESERVE" : " DRY";
                printf("%s%s %s #%llu %s %s: %s; %s; taken %zu\n", r.crashed ? "WRECK" : "ok   ", tank, kind.c_str(), n, pass ? "watched" : "plain  ", f[pass].where.c_str(), f[pass].note.c_str(), outcome().c_str(), r.takes.size());
                if (r.crashed) printf("      at t %.2f flown by %s (its phase %d)%s, guard silent %d; %s %.1f m up, %.0f kg; a crew last had it %.1f s before; taken %zu times before\n", r.crashT, CREWS[r.crashAuto], r.crashPhase, r.crashFlying ? " in the GUARD's hands" : "", r.crashSilent,
                                     r.crashRing ? "at the Ring" : "over the Earth", r.crashHeight, r.crashProp, r.crashT - r.crewT, r.takes.size());
                if (pass && !rec[1].takes.empty() && (all || r.crashed)) printTakes(rec[1]);
            }
        }
        ++flights;
        takes += (int)rec[1].takes.size();
        saved += rec[0].crashed && !rec[1].crashed;
        lost += !rec[0].crashed && rec[1].crashed;
        if (!rec[0].crashed && rec[1].crashed) printf("      (#%llu is a wreck only when watched)\n", n);
        fflush(stdout);
    }
    for (int pass = 0; pass < 2; ++pass) {
        printf("%s %s: %d flights, %d wrecked, %d of them under a crew (", kind.c_str(), pass ? "watched" : "plain", flights, wrecks[pass], underCrew[pass]);
        for (int c = 1; c < 9; ++c) if (byCrew[pass][c]) printf("%s %d ", CREWS[c], byCrew[pass][c]);
        printf("), in %d of those the guard silent because a crew flew; %.1f us a step\n", silentCrew[pass], 1000 * ms[pass] / std::fmax(1, steps[pass]));
    }
    printf("%s: watched, the guard took the craft %d times; wrecks only plain %d, only watched %d\n", kind.c_str(), takes, saved, lost);
    return 0;
}

}   // namespace

int main(int argc, char** argv) {
    const std::string kind = argc > 1 ? argv[1] : "own";
    const unsigned long long from = argc > 2 ? strtoull(argv[2], 0, 10) : 0, to = argc > 3 ? strtoull(argv[3], 0, 10) : 1000;
    if (kind == "own") return own((int)from, (int)to);
    return kindOf(kind, from, to, argc > 4);
}
