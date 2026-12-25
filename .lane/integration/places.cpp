// places.cpp — hostile and random hands with the guard on at every place there is on the Earth: Dallas's towers and streets, the Range (its gorge, bridge,
// village and huts, in its wind), the Gulf (the sea, the platform, the ship, the great wave), from the hover too and with it thrown on and off.
// What is a wreck is the core's own word (State::crashed). Every flight is reproducible from its place, its hand and its number.
//   g++ -O2 -std=c++17 -Iflight/orbit/core .lane/integration/places.cpp flight/orbit/build/liborbit_core.a -o places
//   BUDGET=600 ./places <town|range|gulf> <from> <to> [child|aim|forward|hover|switch|worst|any] [all|trace]
// ONLY=<n> in the environment flies one; AIRLINER=1 flies all with the calm hands (free hands are the page's).
#include "internal.h"
#include "orbit_core.h"
#include "orbit_guard.h"
#include "orbit_hover.h"
#include "orbit_scene.h"
#include "orbit_sea.h"
#include "orbit_skyline.h"
#include "orbit_tv.h"
#include "orbit_wind.h"
#include "range.h"
#include "range_built.h"
#include "orbit_range.h"
#include "rig.h"
#include "sea.h"
#include "skyline.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
using oc::State; using oc::V3;
struct Dice { unsigned long long x; double u() { unsigned long long z = (x += 0x9E3779B97F4A7C15ull); z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull; z = (z ^ (z >> 27)) * 0x94D049BB133111EBull; return (double)((z ^ (z >> 31)) >> 11) / 9007199254740992.0; }
    double operator()(double a, double b) { return a + (b - a) * u(); } int stop() { const double r = u(); return r < 0.4 ? 0 : r < 0.7 ? -1 : 1; } int of(int n) { return (int)(u() * n); } };
static V3 toCore(V3 fixed, double t) { const double th = oc::WE * t, c = std::cos(th), n = std::sin(th); return {c * fixed.x - n * fixed.y, n * fixed.x + c * fixed.y, fixed.z}; }
struct Target { V3 dir; double high; const char* what; };   // Earth-fixed unit way from the Earth's middle, and m over the sphere
static std::vector<Target> targets;
static double groundAt(V3 dir, double t) { return oc::groundHeight(dir * oc::RE, t); }
// the craft at a place, Earth-fixed, so high over the sphere, going so
static void put(V3 dir, double high, double speed, double course, double path, double bank, double prop, int gear) {
    State& s = oc::g; const double t = oc::timeOf(s); const V3 up = toCore(dir, t), e = oc::unit(oc::cross(V3{0, 0, 1}, up)), n = oc::cross(up, e);
    const V3 ahead = e * std::sin(course) + n * std::cos(course), way = ahead * std::cos(path) + up * std::sin(path), lift0 = up * std::cos(path) - ahead * std::sin(path);
    const V3 lift = oc::rotateAbout(lift0, way, bank), right = oc::cross(way, lift);
    s.r = up * (oc::RE + high); s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + way * speed; s.q = oc::fromAxes(way, right, lift * -1.0); s.w = {0, 0, 0};
    s.prop = prop; s.onGround = 0; s.gear = gear; oc::hands.gearDown = gear;
}
static V3 offset(V3 dir, double east, double north) { const V3 e = oc::unit(oc::cross(V3{0, 0, 1}, dir)), n = oc::cross(dir, e); return oc::unit(dir * oc::RE + e * east + n * north); }
struct Held { double p = 0, r = 0, y = 0, thr = 1; int gear = 0; };
static void give(const Held& h) { oc_controls(h.p, h.r, h.y, h.thr, 0, 0, 0, h.gear, 0); }
static const char* HANDS[] = {"child", "aim", "forward", "hover", "switch", "worst"};
// the stick that brings the nose onto a place: rolled until it is over the craft's back, and pulled
static void aimAt(Held& h, const Target& g) {
    const State& s = oc::g; const V3 to = toCore(g.dir, oc::timeOf(s)) * (oc::RE + g.high) - s.r, b = oc::irot(s.q, oc::unit(to));
    const double off = std::hypot(b.y, b.z), e = std::atan2(b.y, -b.z);
    h.r = off < 0.03 ? 0 : oc::clampd(2 * e, -1, 1); h.p = std::fabs(e) > 1.2 && off > 0.1 ? 0 : oc::clampd(-b.z * 10, -1, 1); h.y = 0;
}
static double farFrom(const Target& g) { const State& s = oc::g; return oc::norm(toCore(g.dir, oc::timeOf(s)) * (oc::RE + g.high) - s.r); }
int main(int argc, char** argv) {
    const std::string place = argc > 1 ? argv[1] : "town"; const long from = argc > 2 ? atol(argv[2]) : 0, to = argc > 3 ? atol(argv[3]) : 100; const std::string only = argc > 4 ? argv[4] : "any";
    const bool all = argc > 5, traced = argc > 5 && !strcmp(argv[5], "trace"); const bool airliner = getenv("AIRLINER") != nullptr;
    const double budget = getenv("BUDGET") ? atof(getenv("BUDGET")) : 1e9; const auto began = std::chrono::steady_clock::now();
    int flown[6] = {0}, wet[6] = {0}, dry[6] = {0}, low[6] = {0}, skipped = 0; double minutes = 0, held = 0, dearest = 0, cost = 0; long steps = 0, over16 = 0;
    for (long n = from; n < to; ++n) {
        if (std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count() > budget) { printf("stopped by the clock at #%ld\n", n); break; }
        Dice d{(unsigned long long)n * 7919 + (place == "town" ? 11 : place == "range" ? 23 : 37)};
        int hand = d.of(5); if (only != "any") { for (int i = 0; i < 6; ++i) if (only == HANDS[i]) hand = i; }
        targets.clear(); double waveIn = -1; std::string note;
        if (place == "town") {
            oc_reset(32.91569901, -97.02600098, 180.3); oc_scene(OC_SCENE_STREETS); oc_auto(OC_AUTO_OFF);
            const int N = oc_towers(nullptr, 0); std::vector<double> T(N * OC_TOWER_FIELDS); oc_towers(T.data(), N);
            const double th = oc::WE * oc::timeOf(oc::g); (void)th;
            for (int i = 0; i < 74 && i < N; ++i) { const double* t = &T[i * OC_TOWER_FIELDS]; const V3 at = oc::unit(oc::site.u * oc::RE + oc::site.e * t[0] + oc::site.n * t[1]);
                // site's axes are the core's at the start: Earth-fixed they are the same turned back by nothing at t = 0
                targets.push_back({at, t[4] * d(0.1, 0.95), "tower"}); }
        } else if (place == "range") {
            oc_reset(32.91569901, -97.02600098, 180.3); oc_scene(OC_SCENE_RANGE);
            const oc::RangeBuilt* B; const oc::RangeSite* S; int sites = 0; const int nb = oc::rangeBuilt(&B, &S, &sites);
            for (int i = 0; i < nb; ++i) targets.push_back({oc::rangePlace(B[i].x, B[i].y), d.u() < 0.4 ? B[i].low - d(3, 25) : d(B[i].low, B[i].top), "built"});   // under it too, where it has air under it
            const double* W = oc_range_way_out(); const int nw = oc_range_way_out_len() / OC_WAY_FIELDS;
            for (int i = 0; i < nw; i += 40) { const double* w = &W[i * OC_WAY_FIELDS]; const double aside = d(-1.5, 1.5) * w[OC_WAY_FLOOR];
                const double x = w[OC_WAY_X] - w[OC_WAY_HY] * aside, y = w[OC_WAY_Y] + w[OC_WAY_HX] * aside; targets.push_back({oc::rangePlace(x, y), oc::rangeGround(x, y) + d(-5, 60), "valley"}); }
            for (int i = 0; i < 60; ++i) { const double x = d(-26000, 26000), y = d(-26000, 26000); targets.push_back({oc::rangePlace(x, y), oc::rangeGround(x, y) + d(-5, 30), "ridge"}); }
        } else {
            oc_reset(32.91569901, -97.02600098, 180.3); oc_scene(OC_SCENE_GULF);
            if (d.u() < 0.5) { waveIn = d(4, 70); }
            V3 along, aside, up; oc::seaWays(&along, &aside, &up); const V3 mid = oc::seaPlace(0, 0);
            const oc::RigBox* R; const int nr = oc::rigBoxes(&R);
            for (int i = 0; i < nr; ++i) targets.push_back({oc::unit(mid * oc::RE + along * R[i].along + aside * R[i].aside), d.u() < 0.3 ? R[i].low - d(2, 20) : d(R[i].low, R[i].top), "rig"});
            const oc::ShipAt sh = oc::shipAt(oc::timeOf(oc::g) + 8);
            for (int i = 0; i < 6; ++i) targets.push_back({oc::unit(mid * oc::RE + along * (sh.along + d(-60, 60)) + aside * (sh.aside + d(-10, 10))), d(1, 30), "ship"});
            for (int i = 0; i < 10; ++i) targets.push_back({oc::unit(mid * oc::RE + along * d(-6000, 3000) + aside * d(-3000, 3000)), d(-10, 8), "sea"});
        }
        // where from: some seconds short of what it is flown at, on any course, low
        Target aim = targets[d.of((int)targets.size())];
        const bool swift = d.u() < 0.15; const double speed = swift ? std::exp(d(std::log(350.0), std::log(1700.0))) : std::exp(d(std::log(35.0), std::log(330.0)));
        const double course = d(0, 2 * oc::PI), away = speed * d(4, 14) + 200, t0 = oc::timeOf(oc::g);
        const V3 dir = offset(aim.dir, -std::sin(course) * away, -std::cos(course) * away);
        const double ground = groundAt(dir, t0), high = std::fmax(ground + d(12, 60), aim.high + d(-20, 250) + (swift ? d(0, 600) : 0));
        const double prop = d.u() < 0.08 ? d(0, 400) : d(2000, 30000); const int gear = d.u() < 0.2;
        put(dir, high, speed, course, d(-0.25, 0.15), d.u() < 0.6 ? d(-0.4, 0.4) : d(-3.1, 3.1), prop, gear);
        oc_guard(1); if (!airliner) oc_hands(OC_HANDS_FREE); if (d.u() < 0.35) oc_tv(1);
        if (d.u() < (place == "range" ? 0.5 : 0.25)) { oc_wind((unsigned)n + 1, d(0.3, 2.5)); note += "w"; }
        if (waveIn >= 0) { oc_wave(waveIn); note += "W"; }
        Held h; h.thr = d.u() < 0.2 ? 0 : d.u() < 0.6 ? 1 : d.u(); h.gear = gear; give(h); oc_step(2);
        if (oc::g.crashed || oc_guard_out()[OC_GUARD_HOPELESS] > 0.5 || oc::guardLook(oc::g) < 6) { ++skipped; continue; }   // begun where nothing saves it, or within a few metres of that: not the guard's
        const double often = d(0.2, 2.5); double next = 0; const int secs = hand == 3 ? 70 : 45; int hopeless = 0, hoverOn = 0; double guardHad = 0, propAt = oc::g.prop; int lastFlying = 0, lastDoing = 0, lastHover = 0, wasDown = 0; double downFor = 0, backAt = -1;
        for (int k = 0; k < 50 * secs && !oc::g.crashed; ++k) {
            const double t = k * OC_DT;
            if (hand == 5) {   // of twelve things it could do for half a second, the one after which the guard's own look ahead has least to spare
                if (k % 25 == 0) { const State was = oc::g; const oc::Controls hw = oc::hands; double best = 1e18; Held take = h;
                    for (int c = 0; c < 12; ++c) { Held x = h; if (c < 9) { x.p = c % 3 - 1; x.r = c / 3 - 1; } else { x.p = d.stop(); x.r = d.stop(); x.y = d.stop(); x.thr = d.u() < 0.5 ? 0 : 1; } give(x);
                        for (int i = 0; i < 45 && !oc::g.crashed; ++i) oc_step(1);
                        const double l = oc::g.crashed ? -1e9 : oc::guardLook(oc::g); if (l < best) { best = l; take = x; } oc::g = was; oc::hands = hw; }
                    h = take; give(h); }
            } else if (hand == 1 || hand == 4) {
                if (k % 5 == 0) { if (farFrom(aim) < 60 || (t >= next && farFrom(aim) > 4000)) { aim = targets[d.of((int)targets.size())]; next = t + 6; } aimAt(h, aim); if (k % 100 == 0) h.thr = d.u() < 0.2 ? 0 : 1; give(h); }
                if (hand == 4 && t >= next) { next = t + d(0.3, 4); const double w = d.u(); if (w < 0.3) { hoverOn = !hoverOn; oc_hover(hoverOn); note += hoverOn ? "H" : "h"; } else if (w < 0.55) { oc_tv(!oc::g.tv.on); note += "T"; } else if (w < 0.75) { h.gear = !h.gear; } else if (w < 0.9) h.thr = d.u(); else { oc_hands(oc::g.tv.free == OC_HANDS_FREE ? 0 : OC_HANDS_FREE); note += "f"; } give(h); }
            } else if (hand == 2) {
                if (t >= next) { next = t + d(0.3, 3); h.p = -1; h.r = d.u() < 0.6 ? 0 : d.stop(); h.y = d.u() < 0.8 ? 0 : d.stop(); if (d.u() < 0.15) h.thr = d.u() < 0.5; give(h); }
            } else if (hand == 3) {   // into the hover as soon as may be, then pushed about in it, sunk, let go, taken again
                if (t >= next) { next = t + d(0.2, often + 2); const double w = d.u();
                    if (k == 0 || w < 0.12) { hoverOn = k == 0 ? 1 : !hoverOn; oc_hover(hoverOn); note += hoverOn ? "H" : "h"; }
                    else if (w < 0.6) { h.p = d.stop(); h.r = d.stop(); h.y = d.u() < 0.7 ? 0 : d.stop(); }
                    else if (w < 0.85) h.thr = d.u() < 0.5 ? 0 : d.u() < 0.5 ? 1 : d.u();
                    else if (w < 0.92) h.gear = !h.gear; else { oc_tv(!oc::g.tv.on); note += "T"; }
                    give(h); }
            } else {
                if (t >= next) { next = t + d(0.05, often); const double w = d.u();
                    if (w < 0.62) { h.p = d.stop(); h.r = d.stop(); h.y = d.u() < 0.7 ? 0 : d.stop(); }
                    else if (w < 0.76) h.thr = d.u() < 0.3 ? 0 : d.u() < 0.5 ? 1 : d.u();
                    else if (w < 0.82) h.gear = !h.gear;
                    else if (w < 0.90) { oc_tv(!oc::g.tv.on); note += "T"; }
                    else if (w < 0.95) { hoverOn = !hoverOn; oc_hover(hoverOn); note += hoverOn ? "H" : "h"; }
                    else h.p = -1;
                    give(h); }
            }
            const double* o = oc_guard_out(); lastFlying = o[OC_GUARD_FLYING] > 0.5; lastDoing = (int)o[OC_GUARD_DOING]; lastHover = (int)oc_hover_out()[OC_HOVER_PHASE]; propAt = oc::g.prop; wasDown = oc::g.onGround; downFor = wasDown ? downFor + OC_DT : 0;
            const auto c0 = std::chrono::steady_clock::now(); oc_step(1); const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
            if (hand != 5) { cost += ms; ++steps; dearest = std::fmax(dearest, ms); over16 += ms > 16; }
            if (oc_guard_out()[OC_GUARD_FLYING] > 0.5) guardHad += OC_DT; else if (lastFlying) backAt = t; if (oc_guard_out()[OC_GUARD_HOPELESS] > 0.5) ++hopeless;
            if (traced && k % 5 == 0) { const double* q = oc_guard_out(); const State& s = oc::g; const V3 f = oc::earthFixed(s.r, oc::timeOf(s));
                const int town = oc::townAbout(f, 3000, oc::timeOf(s)); const double wall = town < 0 ? 999 : oc::clearOfTowers(town, {oc::inTown(town, f), oc::alongTown(town, oc::earthFixed(oc::rot(s.q, {1, 0, 0}), oc::timeOf(s))), oc::alongTown(town, oc::earthFixed(oc::rot(s.q, {0, 1, 0}), oc::timeOf(s))), oc::alongTown(town, oc::earthFixed(oc::rot(s.q, {0, 0, 1}), oc::timeOf(s)))}, 999);
                printf("  wall %6.1f look %6.1f way %d plan %d w %.2f", wall, oc::guardLook(s), s.guard.way, s.guard.plan, oc::norm(s.w));
                printf("  t %5.2f alt %7.1f over %7.1f tas %5.0f vs %6.1f pitch %5.0f roll %5.0f prop %5.0f | stick %+.1f %+.1f thr %.2f gear %d | guard fly %.0f do %.0f low %7.1f keep %5.1f hopeless %.0f silent %.0f | hover %.0f tv %d\n", t, oc_out()[OC_ALT], oc_out()[OC_ALT] - oc::groundHeight(f, oc::timeOf(s)), oc_out()[OC_TAS], oc_out()[OC_VS], oc_out()[OC_PITCH_DEG], oc_out()[OC_ROLL_DEG], s.prop, h.p, h.r, h.thr, s.gear, q[OC_GUARD_FLYING], q[OC_GUARD_DOING], q[OC_GUARD_LOW_M], q[OC_GUARD_KEEP_M], q[OC_GUARD_HOPELESS], q[OC_GUARD_SILENT], oc_hover_out()[OC_HOVER_PHASE], s.tv.on); }
        }
        ++flown[hand]; minutes += oc::timeOf(oc::g) / 60 - t0 / 60; held += guardHad / 60;
        const bool wreck = oc::g.crashed; const bool empty = propAt < 1.0, reserve = !empty && propAt * (oc::ISP * oc::G0 / oc::T_MAX) <= 15;
        if (wreck) { (empty ? dry : reserve ? low : wet)[hand]++; const State& s = oc::g; const V3 f = oc::earthFixed(s.r, oc::timeOf(s));
            printf("WRECK %s %s #%ld at %.2f s, %s, %s (on its wheels for %.1f s; given back %.1f s before): prop %.0f, tas %.0f, alt %.1f, over the ground %.1f, at a %s; flown by %s (doing %d), hover %d, tv %d, gear %d, silent %.0f, hopeless for %d steps; began at %.0f m/s %.0f m up, prop %.0f %s\n", place.c_str(), HANDS[hand], n, oc::timeOf(s) - t0, empty ? "DRY" : reserve ? "RESERVE" : "PROPELLANT", oc::hitsTower(s) ? "into a box" : oc::seaTakes(s) ? "into the sea" : oc::hitsHill(s) ? "into a hill" : "into the ground", downFor, backAt < 0 ? -1.0 : oc::timeOf(s) - t0 - backAt, propAt, oc_out()[OC_TAS], oc_out()[OC_ALT], oc_out()[OC_ALT] - oc::groundHeight(f, oc::timeOf(s)), aim.what,
                   lastFlying ? "the GUARD" : lastHover ? "the HOVER" : "the PILOT", lastDoing, lastHover, s.tv.on, s.gear, oc_guard_out()[OC_GUARD_SILENT], hopeless, speed, high - ground, prop, note.substr(0, 40).c_str()); }
        else if (all && !traced) printf("ok    %s %s #%ld: guard %.1f s, saves %.0f\n", place.c_str(), HANDS[hand], n, guardHad, oc_guard_out()[OC_GUARD_SAVES]);
        fflush(stdout);
    }
    int f = 0, w = 0, e = 0, r = 0;
    for (int i = 0; i < 6; ++i) { if (flown[i]) printf("%s %-7s: flown %4d, wrecked with propellant %3d, in the tank's last 15 s %3d, dry %3d\n", place.c_str(), HANDS[i], flown[i], wet[i], low[i], dry[i]); f += flown[i]; w += wet[i]; e += dry[i]; r += low[i]; }
    printf("%s: flown %d (%.0f min, the guard had %.0f %% of it), wrecked with propellant %d, in the last 15 s of the tank %d, dry %d; not flown, hopeless where they began: %d; a step %.3f ms on the mean, %.1f at the most, %ld over 16 ms\n", place.c_str(), f, minutes, 100 * held / std::fmax(minutes, 1e-9), w, r, e, skipped, steps ? cost / steps : 0, dearest, over16);
}
