// The rendezvous law's tests (orbit_rendezvous.h). Run one by name (test_rendezvous the_hole) or all; ctest runs
// each line below that reads "// TEST: <name>". MIT.
//
// TEST: the_hole
// TEST: kepler_is_the_cores
// TEST: lambert_closes
// TEST: flies_from_a_minute_late
// TEST: flies_from_a_grid
// TEST: flies_from_the_hole
// TEST: led_back_after_a_bad_burn
// TEST: the_plan_stands
// TEST: out_of_reach_is_said
// TEST: asked_and_refused
// TEST: replays
// TEST: a_step_costs
// TEST: the_runway_knows
// TEST: the_price_of_time

#include "../core/orbit_core.h"
#include "../core/orbit_fd.h"
#include "../core/internal.h"
#include "../core/orbit_rendezvous.h"
#include "../core/rendezvous.h"

#include <cmath>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <algorithm>
#include <initializer_list>

namespace {

using namespace oc;

int failures = 0;

#define CHECK(cond, ...)                                              \
    do {                                                              \
        if (!(cond)) {                                                \
            std::printf("  FAIL %s:%d: %s — ", __FILE__, __LINE__, #cond); \
            std::printf(__VA_ARGS__);                                 \
            std::printf("\n");                                        \
            ++failures;                                               \
        }                                                             \
    } while (0)

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double get(int i) { return oc_out()[i]; }
double wrap180(double a) { a = std::fmod(a + 540.0, 360.0); return a < 0 ? a + 180 : a - 180; }

// ---- a person who flies the climb by the director alone (test_fd.cpp's, cut down to the way up) ----------
// They see the cues a reaction time late, 0.3 s, and move the stick in proportion to each cue's error; the
// throttle toward its cue at the keys' rate, and never past `most` of it: a person who climbs a little slowly.
struct Pilot {
    static const int DELAY = 15;
    double most = 1.0;
    struct Seen { double valid, phase, pitch, hdg, bank, thr, gear, aPitch, aHdg, aRoll, airLaw; };
    Seen seen[DELAY + 1];
    long n = 0;
    double throttle = 0;
    int gear = 1;
    void fly() {
        seen[n % (DELAY + 1)] = {get(OC_FD_VALID), get(OC_FD_PHASE), get(OC_FD_PITCH_DEG), get(OC_FD_HDG_DEG), get(OC_FD_BANK_DEG), get(OC_FD_THROTTLE),
                                 get(OC_FD_GEAR), get(OC_PITCH_DEG), get(OC_HDG_DEG), get(OC_ROLL_DEG), get(OC_AIR_LAW)};
        ++n;
        const Seen& s = seen[n <= DELAY ? 0 : n % (DELAY + 1)];
        double pitch = 0, roll = 0, yaw = 0, brake = 0;
        if (s.valid > 0.5) {
            const double ePitch = s.pitch - s.aPitch, eBank = wrap180(s.bank - s.aRoll), eHdg = wrap180(s.hdg - s.aHdg);
            pitch = clampd(ePitch / 10, -1, 1);
            if (s.airLaw > 0.5) roll = clampd(eBank / 60, -1, 1);
            else { roll = clampd(eBank / 20, -1, 1); yaw = clampd(eHdg / 10, -1, 1); }
            if (s.thr <= 0.0 && throttle > 0) throttle = 0;
            else if (s.thr >= 1.0 && throttle < 0.9) throttle = 1;
            else throttle += clampd(3 * (s.thr - throttle), -0.6, 0.6) * OC_DT;
            throttle = clampd(throttle, 0, most);
            gear = s.gear > 0.5;
            brake = s.phase == OC_FD_PH_HOLD ? 1 : 0;
        }
        oc_controls(pitch, roll, yaw, throttle, 0, 0, 0, gear, brake);
    }
};

// ---- where a craft is against the Ring -------------------------------------------------------------------

struct Against {
    double along;    // m along the Ring's orbit from the craft to the Ring: + the Ring is ahead
    double out;      // m out of the Ring's plane
    double plane;    // deg between the two orbits' planes
    double apo, peri, prop, dv, t;
};

Against against() {
    Against a;
    const double t = timeOf(g);
    const V3 c = ringPos(t), in = g.r - ring.normal * dot(g.r, ring.normal);
    a.along = std::atan2(dot(cross(in, c), ring.normal), dot(in, c)) * ring.radius;
    a.out = dot(g.r, ring.normal);
    a.plane = std::acos(clampd(dot(unit(cross(g.r, g.v)), ring.normal), -1, 1)) * R2D;
    const Orbit o = orbitOf(g);
    a.apo = o.apo; a.peri = o.peri; a.prop = g.prop;
    a.dv = ISP * G0 * std::log((M_DRY + g.prop) / M_DRY);
    a.t = t;
    return a;
}

// The climb from 17C, the brakes let go `late` s after the crew's moment: by the crew (who = 0), or by a person
// following the director with the throttle never past `most`. To ten seconds after the engine is shut.
bool climb(int who, double late, double most, Against* a) {
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    while (get(OC_T) < T_GO + late - 1e-9) oc_step(1);
    double cut = -1;
    if (who == 0) {
        oc_auto(OC_AUTO_CREW);
        while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 3000 + late && get(OC_CRASHED) == 0) oc_step(1);
        if (get(OC_PHASE) == OC_PH_ORBIT) cut = get(OC_T);
    } else {
        Pilot p;
        p.most = most;
        while (get(OC_T) < 3000 + late && get(OC_CRASHED) == 0) {
            p.fly();
            oc_step(1);
            if (cut < 0 && get(OC_FD_PHASE) == OC_FD_PH_ORBIT) cut = get(OC_T);
            if (cut > 0 && p.throttle == 0 && get(OC_T) > cut + 1) break;
        }
    }
    if (cut < 0 || get(OC_CRASHED) > 0) return false;
    const double end = get(OC_T) + 10;
    while (get(OC_T) < end) oc_step(1);
    *a = against();
    return true;
}

void row(const char* who, double late, double most, const Against& a) {
    std::printf("  %-22s %5.0f %5.1f  %8.1f %9.1f %8.1f %7.3f  %6.1f x %6.1f  %6.0f %6.0f\n", who, late, most, a.t, a.along / 1000, a.out / 1000, a.plane,
                a.apo / 1000, a.peri / 1000, a.prop, a.dv);
}

// The hole: where a craft that leaves the runway late, or climbs slowly, is against the Ring when its engine
// shuts. Nothing is promised here but that each of them reaches an orbit; the table is what the law must close.
void theHole() {
    std::printf("  %-22s %5s %5s  %8s %9s %8s %7s  %15s  %6s %6s\n", "who", "late", "most", "shut,s", "ahead,km", "out,km", "plane", "orbit, km", "kg", "dv,m/s");
    const double lates[] = {0, 15, 30, 60, 120, 300};
    for (double late : lates) {
        Against a;
        const bool ok = climb(0, late, 1, &a);
        CHECK(ok, "the crew, %.0f s late, made no orbit", late);
        if (ok) row("the crew", late, 1, a);
    }
    for (double late : lates) {
        Against a;
        const bool ok = climb(1, late, 1, &a);
        CHECK(ok, "by the cues, %.0f s late, no orbit", late);
        if (ok) row("a person, by the cues", late, 1, a);
    }
    for (double late : {0.0, 60.0}) {
        Against a;
        const bool ok = climb(1, late, 0.9, &a);
        CHECK(ok, "by the cues at nine tenths, %.0f s late, no orbit", late);
        if (ok) row("a person, slowly", late, 0.9, a);
    }
}

double rv(int i) { return oc_rdv_out()[i]; }

// The crew's own flight to orbit, and ten seconds on; then the craft put where a test wants it against the Ring:
// `behind` m behind it along its orbit (the Ring ahead), `up` m higher, its plane tilted by `tilt` rad about the
// line to the craft, and `ecc` m/s added along its way.
bool toOrbit() {
    oc_reset(LAT, LON, HDG);
    while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 3000 && get(OC_CRASHED) == 0) oc_step(50);
    oc_step(500);
    return get(OC_PHASE) == OC_PH_ORBIT && get(OC_CRASHED) == 0;
}

void put(double behind, double up, double tilt, double ecc) {
    const double t = timeOf(g), rad = ring.radius + up;
    const V3 at = unit(rotateAbout(ringPos(t), ring.normal, -behind / ring.radius));
    const V3 normal = rotateAbout(ring.normal, at, tilt);
    g.r = at * rad;
    g.v = cross(normal, at) * (std::sqrt(MU / rad) + ecc);
    g.w = {0, 0, 0};
    oc_auto(OC_AUTO_OFF);
    oc_step(0);
}

const char* phaseName(int p) {
    static const char* n[] = {"none", "search", "coast", "burn", "transfer", "brake", "arrived", "no way"};
    return p >= 0 && p < 8 ? n[p] : "?";
}

// The rendezvous flown from where the craft is, until it holds at the hold point or `limit` s have gone.
struct Flown { bool there; double took, used, left, lowest, said, dv; int changes; };
Flown fly(double limit, bool tell) {
    Flown f{};
    const double t0 = get(OC_T), prop0 = get(OC_PROP);
    oc_auto(OC_AUTO_RENDEZVOUS);
    f.lowest = 1e30;
    f.said = -1;
    int last = -1, said = -1;
    while (get(OC_T) - t0 < limit && get(OC_CRASHED) == 0) {
        oc_step(10);
        f.lowest = std::fmin(f.lowest, get(OC_PERI));
        const int ph = (int)rv(OC_RDV_PHASE);
        if (rv(OC_RDV_PLANS) >= 1 && ph == OC_RDV_PH_COAST && (f.said < 0 || (int)rv(OC_RDV_CHANGES) != said)) {   // what it says when it has a plan, and again when it takes a better
            said = (int)rv(OC_RDV_CHANGES);
            f.said = rv(OC_RDV_PROP_AFTER);
            f.dv = rv(OC_RDV_DV1) + rv(OC_RDV_DV2);
        }
        if (tell && (ph != last || (int)rv(OC_RDV_CHANGES) != f.changes)) {
            f.changes = (int)rv(OC_RDV_CHANGES);
            std::printf("    %8.0f s  %-8s  the Ring %8.1f km  dv %6.1f + %6.1f m/s, %d turns, burn in %6.0f s, there in %6.0f s, %5.0f kg after; plans %0.f, changes %.0f\n",
                        get(OC_T) - t0, phaseName(ph), get(OC_RING_RANGE) / 1000, rv(OC_RDV_DV1), rv(OC_RDV_DV2), (int)rv(OC_RDV_REVS), rv(OC_RDV_T_BURN),
                        rv(OC_RDV_T_ARRIVE), rv(OC_RDV_PROP_AFTER), rv(OC_RDV_PLANS), rv(OC_RDV_CHANGES));
            last = ph;
        }
        if (get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 5 && norm(g.v - ringVel(timeOf(g))) < 0.2) { f.there = true; break; }   // the approach's own: at the hold point, at rest with the Ring
        if (get(OC_AUTO) != OC_AUTO_APPROACH && get(OC_AUTO) != OC_AUTO_RENDEZVOUS) break;
    }
    f.took = get(OC_T) - t0;
    f.used = prop0 - get(OC_PROP);
    f.left = get(OC_PROP);
    f.changes = (int)rv(OC_RDV_CHANGES);
    return f;
}

// Kepler's problem as rendezvous.cpp solves it is the core's own motion: a craft left alone for a turn and a
// half is where it says, to what the thin air up there (350 km, where the craft is put) and the step's rounding leave:
// a metre after half a turn, twenty after a turn and a half.
void keplerIsTheCores() {
    if (!toOrbit()) { CHECK(false, "no orbit"); return; }
    put(300000, -150000, 0.02, 60);
    const V3 r0 = g.r, v0 = g.v;
    const double t0 = timeOf(g);
    for (double dt : {600.0, 2800.0, 8500.0}) {
        while (timeOf(g) - t0 < dt - 1e-9) oc_step(1);
        V3 r, v;
        const bool ok = rdvKepler(r0, v0, timeOf(g) - t0, &r, &v);
        std::printf("  after %.0f s: %.2f m and %.5f m/s from the core's\n", dt, norm(r - g.r), norm(v - g.v));
        CHECK(ok && norm(r - g.r) < 5 + 0.005 * dt && norm(v - g.v) < 0.005 + 5e-6 * dt, "%.2f m, %.5f m/s", norm(r - g.r), norm(v - g.v));
    }
    V3 r, v;
    rdvKepler(r0, v0 * 1.0001, 8500, &r, &v);   // able to fail: a ten-thousandth more speed is kilometres away
    CHECK(norm(r - g.r) > 1000, "a different orbit, %.1f m away only", norm(r - g.r));
}

// Lambert's problem closes: the velocity it gives at the one place, left alone for the time, comes to the other
// place with the velocity it gave there; for none to ten whole turns, both ways, short way and long.
void lambertCloses() {
    int solved = 0, tried = 0;
    double worst = 0, worstV = 0;
    const V3 sense = unit(V3{0.1, -0.2, 1});
    for (int i = 0; i < 400; ++i) {
        const double a1 = 0.37 * i, a2 = a1 + 0.3 + 5.6 * std::fmod(0.618034 * i, 1.0);
        const double h1 = RE + 200000 + 900000 * std::fmod(0.754877 * i, 1.0), h2 = RE + 500000;
        const V3 e1 = unit(cross(sense, V3{1, 0, 0})), e2 = cross(sense, e1);
        const V3 r1 = (e1 * std::cos(a1) + e2 * std::sin(a1) + sense * (0.05 * std::sin(1.3 * i))) * h1, r2 = (e1 * std::cos(a2) + e2 * std::sin(a2)) * h2;
        const int k = i % 11;
        const double tof = (k + 0.2 + 0.9 * std::fmod(0.569840 * i, 1.0)) * 5800;
        for (int way = 0; way < (k ? 2 : 1); ++way) {
            V3 v1, v2, r, v;
            ++tried;
            if (!rdvLambert(r1, r2, tof, sense, k, way, &v1, &v2)) continue;
            ++solved;
            CHECK(rdvKepler(r1, v1, tof, &r, &v), "Kepler's did not settle");
            worst = std::fmax(worst, norm(r - r2));
            worstV = std::fmax(worstV, norm(v - v2));
            CHECK(dot(cross(r1, v1), sense) > 0, "the wrong way round");
        }
    }
    std::printf("  %d of %d had a path; the worst comes %.4f m and %.6f m/s from where it should\n", solved, tried, worst, worstV);
    CHECK(solved > 200 && worst < 1.0 && worstV < 1e-3, "%d solved, %.3f m, %.6f m/s", solved, worst, worstV);
    V3 v1, v2, r, v;   // able to fail: the same path flown a second longer is kilometres off
    if (rdvLambert(V3{RE + 300000, 0, 0}, V3{0, RE + 500000, 0}, 1500, V3{0, 0, 1}, 0, 0, &v1, &v2)) {
        rdvKepler(V3{RE + 300000, 0, 0}, v1, 1501, &r, &v);
        CHECK(norm(r - V3{0, RE + 500000, 0}) > 1000, "a second late and still there");
    } else CHECK(false, "a quarter turn has no path");
}

// The first whole flight: the crew leaves a minute late and arrives 457 km behind the Ring; the rendezvous, asked
// for there, takes it to the hold point.
void fliesFromAMinuteLate() {
    Against a;
    if (!climb(0, 60, 1, &a)) { CHECK(false, "no orbit"); return; }
    std::printf("  from %.1f km behind the Ring, %.1f km out of its plane, %.0f kg:\n", a.along / 1000, a.out / 1000, a.prop);
    const Flown f = fly(40000, true);
    std::printf("  %s after %.0f s; %.0f kg used, %.0f left (it said %.0f); lowest point of the way %.1f km; %d changes of plan\n", f.there ? "at the hold point" : "NOT there",
                f.took, f.used, f.left, f.said, f.lowest / 1000, f.changes);
    CHECK(f.there, "not at the hold point: auto %.0f, phase %s, %.1f km off, crashed %.0f", get(OC_AUTO), phaseName((int)rv(OC_RDV_PHASE)), get(OC_PORT_RANGE) / 1000, get(OC_CRASHED));
    CHECK(f.lowest > 150000, "the way went down to %.1f km", f.lowest / 1000);
}

// From a grid of orbits: the Ring ahead and behind, the craft higher and lower, a little out of the plane, on an
// eccentric orbit; and from half the world away. Each arrives at the hold point, having kept over the floor, with
// the propellant it said it would have when it last took a plan (to 40 kg: the stop by the Ring and the burn's
// own losses are in the plan, the engine's last thrust and what the approach's thrusters cost, nothing, are not).
void fliesFromAGrid() {
    struct Case { const char* what; double behind, up, tilt, ecc; };
    oc_reset(LAT, LON, HDG);   // for the Ring's radius
    const char* only = std::getenv("RDV_ONLY");
    const Case cases[] = {
        {"100 km behind", 100e3, 0, 0, 0},
        {"450 km behind", 450e3, 0, 0, 0},
        {"2,200 km behind, 0.68 deg out of plane", 2200e3, 0, 0.68 * D2R, 0},
        {"300 km ahead of it", -300e3, 0, 0, 0},
        {"3,000 km ahead of it", -3000e3, 0, 0, 0},
        {"150 km lower, 800 km behind", 800e3, -150e3, 0, 0},
        {"250 km lower, 4,000 km ahead", -4000e3, -250e3, 0, 0},
        {"300 km higher, 1,500 km behind", 1500e3, 300e3, 0, 0},
        {"2 deg out of plane, 600 km behind", 600e3, 0, 2 * D2R, 0},
        {"eccentric (+60 m/s), 1,000 km behind", 1000e3, -100e3, 0.3 * D2R, 60},
        {"half the world away", PI * ring.radius, 0, 0, 0},
        {"a third of the world behind, 1 deg out", 2.1 * ring.radius, 50e3, 1 * D2R, -20},
    };
    std::printf("  %-42s %7s %9s %8s %8s %8s %9s %s\n", "from", "arrived", "took, h", "dv, m/s", "used, kg", "left, kg", "said, kg", "lowest, km");
    for (const Case& c : cases) {
        if (only && !std::strstr(c.what, only)) continue;
        if (!toOrbit()) { CHECK(false, "no orbit"); return; }
        put(c.behind, c.up, c.tilt, c.ecc);
        const Flown f = fly(OC_RDV_LONGEST_S + 6000, only != nullptr);
        std::printf("  %-42s %7s %9.2f %8.1f %8.0f %8.0f %9.0f %8.1f   (%d changes)\n", c.what, f.there ? "yes" : "NO", f.took / 3600, f.dv, f.used, f.left, f.said, f.lowest / 1000, f.changes);
        CHECK(f.there, "%s: not at the hold point: auto %.0f, phase %s, the Ring %.1f km off, crashed %.0f", c.what, get(OC_AUTO), phaseName((int)rv(OC_RDV_PHASE)),
              get(OC_RING_RANGE) / 1000, get(OC_CRASHED));
        CHECK(f.lowest > 150000, "%s: the way went down to %.1f km", c.what, f.lowest / 1000);
        CHECK(std::fabs(f.left - f.said) < 40, "%s: %.0f kg left, and it said %.0f", c.what, f.left, f.said);
    }
}

// From where the hole's table leaves a craft: the crew a minute and five minutes late, and a person who climbed
// slowly and left a minute late, with 775 kg less.
void fliesFromTheHole() {
    struct Row { const char* who; int person; double late, most; };
    const Row rows[] = {{"the crew, 60 s late", 0, 60, 1}, {"the crew, 300 s late", 0, 300, 1}, {"a person, slowly, 60 s late", 1, 60, 0.9}};
    std::printf("  %-28s %9s %7s %9s %8s %8s %9s\n", "who", "ahead,km", "arrived", "took, h", "used, kg", "left, kg", "said, kg");
    for (const Row& r : rows) {
        Against a;
        if (!climb(r.person, r.late, r.most, &a)) { CHECK(false, "%s: no orbit", r.who); continue; }
        const Flown f = fly(OC_RDV_LONGEST_S + 6000, false);
        std::printf("  %-28s %9.1f %7s %9.2f %8.0f %8.0f %9.0f\n", r.who, a.along / 1000, f.there ? "yes" : "NO", f.took / 3600, f.used, f.left, f.said);
        CHECK(f.there && f.lowest > 150000 && std::fabs(f.left - f.said) < 40, "%s: there %d, lowest %.1f km, %.0f kg left and it said %.0f", r.who, f.there, f.lowest / 1000, f.left, f.said);
        CHECK(f.left > OC_RDV_HOME_KG && rv(OC_RDV_REACH) == OC_RDV_REACH_YES, "%s: %.0f kg left, reach %.0f", r.who, f.left, rv(OC_RDV_REACH));
    }
}

// A burn flown badly, by a made-up person in the law's place: the throttle shut for 20 s from the burn's first
// second (the drive held off); the thrust 10 degrees off the nose for 30 s (the velocity the drive gave, turned);
// and the crew sent away in mid-burn and asked again a minute later, its memory gone. From 600 km behind and two
// degrees out of the Ring's plane, whose burn is among the longest of the grid. Each time the law leads the craft on from where that left it. Able to
// fail: sent away and not asked again, the craft does not arrive.
void ledBackAfterABadBurn() {
    std::printf("  %-44s %7s %9s %8s %8s\n", "what", "arrived", "took, h", "used, kg", "changes");
    double clean = 0;
    for (int what = 0; what < 5; ++what) {
        static const char* names[] = {"flown as the law has it", "the throttle shut for 20 s", "the thrust 10 degrees off for 30 s", "sent away for a minute in mid-burn", "sent away and not asked again"};
        if (!toOrbit()) { CHECK(false, "no orbit"); return; }
        put(600e3, 0, 2 * D2R, 0);
        const double t0 = get(OC_T), prop0 = get(OC_PROP);
        oc_auto(OC_AUTO_RENDEZVOUS);
        double burn = -1;
        bool there = false, away = false;
        while (get(OC_T) - t0 < 20000 && get(OC_CRASHED) == 0) {
            if (burn < 0 && (int)rv(OC_RDV_PHASE) == OC_RDV_PH_BURN && get(OC_THROTTLE) > 0.5) burn = get(OC_T);
            const double since = burn < 0 ? -1 : get(OC_T) - burn;
            if (what == 1 && since >= 0 && since < 20) g.thr = 0;
            const V3 before = g.v, r0 = g.r;
            if (what >= 3 && since >= 2 && !away) { oc_auto(OC_AUTO_OFF); oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0); away = true; }
            if (what == 3 && away && since >= 62 && get(OC_AUTO) == OC_AUTO_OFF) oc_auto(OC_AUTO_RENDEZVOUS);
            oc_step(1);
            if (what == 2 && since >= 0 && since < 30 && g.thr > 0) {   // what the drive gave in the step, turned 10 degrees about the craft's z
                const V3 pull = r0 * (-MU / std::pow(norm(r0), 3)) * OC_DT, gave = g.v - before - pull;
                g.v = before + pull + rotateAbout(gave, rot(g.q, {0, 0, 1}), 10 * D2R);
            }
            if (get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 5 && norm(g.v - ringVel(timeOf(g))) < 0.2) { there = true; break; }
        }
        const double used = prop0 - get(OC_PROP);
        std::printf("  %-44s %7s %9.2f %8.0f %8.0f\n", names[what], there ? "yes" : "no", (get(OC_T) - t0) / 3600, used, rv(OC_RDV_CHANGES));
        if (what == 0) clean = used;
        CHECK(burn > 0, "%s: no burn seen", names[what]);
        if (what < 4) CHECK(there, "%s: not at the hold point, the Ring %.1f km off, phase %s", names[what], get(OC_RING_RANGE) / 1000, phaseName((int)rv(OC_RDV_PHASE)));
        else CHECK(!there, "sent away for good, and it arrived all the same");
        if (what > 0 && what < 4) CHECK(used < clean + 400, "%s cost %.0f kg, flown cleanly %.0f", names[what], used, clean);
    }
}

// The plan from a state on the plan is the plan. Once it has looked through every plan twice, the appointment's
// two times stand to the second while the craft waits for the burn, and the time of arrival stands from the burn
// to the Ring; it changes its appointment not once, and on the way the drive is not lit again. Able to fail: a
// craft pushed off its way by 30 m/s in mid-transfer is asked for a burn, or given another appointment (and
// arrives).
void thePlanStands() {
    for (int pushed = 0; pushed < 2; ++pushed) {
        if (!toOrbit()) { CHECK(false, "no orbit"); return; }
        put(900e3, -120e3, 0.3 * D2R, 0);
        const double t0 = get(OC_T);
        oc_auto(OC_AUTO_RENDEZVOUS);
        double t1 = -1, t2 = -1, drift1 = 0, drift2 = 0, lit = 0, tPush = -1;
        bool there = false, left = false;
        while (get(OC_T) - t0 < OC_RDV_LONGEST_S + 6000 && get(OC_CRASHED) == 0) {
            oc_step(10);
            const int ph = (int)rv(OC_RDV_PHASE);
            const double now = get(OC_T);
            if (ph == OC_RDV_PH_COAST && rv(OC_RDV_PLANS) >= 2 && rv(OC_RDV_T_BURN) > 5) {
                if (t1 < 0) { t1 = now + rv(OC_RDV_T_BURN); t2 = now + rv(OC_RDV_T_ARRIVE); }
                drift1 = std::fmax(drift1, std::fabs(now + rv(OC_RDV_T_BURN) - t1));
                drift2 = std::fmax(drift2, std::fabs(now + rv(OC_RDV_T_ARRIVE) - t2));
            }
            if (ph == OC_RDV_PH_TRANSFER) {
                if (!left) { left = true; t2 = now + rv(OC_RDV_T_ARRIVE); }
                if (pushed && tPush < 0 && rv(OC_RDV_T_ARRIVE) < 2500) { tPush = now; g.v = g.v + unit(g.r) * 30.0; }
                if (tPush < 0 && rv(OC_RDV_T_ARRIVE) > 60) drift2 = std::fmax(drift2, std::fabs(now + rv(OC_RDV_T_ARRIVE) - t2));
            }
            if (left && tPush > 0 && now > tPush && ph == OC_RDV_PH_BURN) lit = 1;
            if (left && !pushed && ph == OC_RDV_PH_BURN) lit = 1;
            if (get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 5 && norm(g.v - ringVel(timeOf(g))) < 0.2) { there = true; break; }
        }
        std::printf("  %s: the burn's time moved %.2f s and the arrival's %.2f s; %.0f changes of appointment; the drive %s on the way; %s\n", pushed ? "pushed 30 m/s off its way" : "left alone",
                    drift1, drift2, rv(OC_RDV_CHANGES), lit ? "lit again" : "not lit again", there ? "arrived" : "NOT arrived");
        CHECK(there && t1 > 0 && left, "there %d, a plan %d, left %d", there, t1 > 0, left);
        if (!pushed) CHECK(drift1 < 2 && drift2 < 2 && rv(OC_RDV_CHANGES) == 0 && !lit, "the times moved %.2f and %.2f s, %.0f changes, lit %.0f", drift1, drift2, rv(OC_RDV_CHANGES), lit);
        else CHECK(lit || rv(OC_RDV_CHANGES) > 0, "pushed 30 m/s off, and nothing was asked of it");
    }
}

// Out of reach is said, and is true. Two degrees out of the Ring's plane, 600 km behind, costs some 280 m/s. With
// 200 kg there are 127: it says no, shows a plan that costs more than there is, and lights nothing for an hour.
// With 700 kg it can, but not and keep the flight home's 600: it says so, and goes. With the crew's 4,388 kg it
// says yes (which is the test able to fail).
void outOfReachIsSaid() {
    struct Row { double prop; int reach; };
    for (const Row& r : {Row{200, OC_RDV_REACH_NO}, Row{700, OC_RDV_REACH_NO_HOME}, Row{4388, OC_RDV_REACH_YES}}) {
        if (!toOrbit()) { CHECK(false, "no orbit"); return; }
        put(600e3, 0, 2 * D2R, 0);
        g.prop = r.prop;
        oc_auto(OC_AUTO_RENDEZVOUS);
        while (rv(OC_RDV_PLANS) < 2 && get(OC_T) < 20000) oc_step(10);
        const double cost = rv(OC_RDV_DV1) + rv(OC_RDV_DV2), all = ISP * G0 * std::log((M_DRY + r.prop) / M_DRY);
        std::printf("  with %.0f kg (%.0f m/s; %.0f keeping the flight home's): reach %.0f, the best plan found %.0f m/s, phase %s\n", r.prop, all, rv(OC_RDV_DV_HAVE),
                    rv(OC_RDV_REACH), cost, phaseName((int)rv(OC_RDV_PHASE)));
        CHECK((int)rv(OC_RDV_REACH) == r.reach, "with %.0f kg reach reads %.0f", r.prop, rv(OC_RDV_REACH));
        if (r.reach == OC_RDV_REACH_NO) {
            CHECK(cost > all && (int)rv(OC_RDV_PHASE) == OC_RDV_PH_NO_WAY, "the plan shown costs %.0f m/s of %.0f, phase %s", cost, all, phaseName((int)rv(OC_RDV_PHASE)));
            oc_step(180000);
            CHECK(get(OC_PROP) == r.prop && (int)rv(OC_RDV_REACH) == OC_RDV_REACH_NO, "an hour on: %.1f kg, reach %.0f", get(OC_PROP), rv(OC_RDV_REACH));
        } else {
            CHECK(cost <= all && cost > 100, "the plan costs %.0f m/s of %.0f", cost, all);
            if (r.reach == OC_RDV_REACH_NO_HOME) CHECK(cost > rv(OC_RDV_DV_HAVE), "%.0f m/s, and %.0f were there keeping the flight home", cost, rv(OC_RDV_DV_HAVE));
        }
    }
}

// Asked for on the runway it is refused, and says why, and who flew flies on. Asked for where the approach can be
// (the crew's own arrival, 25 km from the Ring), it is the approach at once, as it always was. Asked for from far
// away it has the craft, and its readouts are finite. The approach itself is still refused out there.
void askedAndRefused() {
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_RENDEZVOUS);
    CHECK(get(OC_AUTO) == OC_AUTO_CREW && (int)rv(OC_RDV_REFUSED) == OC_RDV_NO_HELD && (int)rv(OC_RDV_PHASE) == OC_RDV_PH_NONE, "on the runway: auto %.0f, refused %.0f", get(OC_AUTO), rv(OC_RDV_REFUSED));
    oc_step(15000);   // in the climb
    oc_auto(OC_AUTO_RENDEZVOUS);
    CHECK(get(OC_AUTO) == OC_AUTO_CREW && (int)rv(OC_RDV_REFUSED) == OC_RDV_NO_LOW, "in the climb: auto %.0f, refused %.0f", get(OC_AUTO), rv(OC_RDV_REFUSED));
    if (!toOrbit()) { CHECK(false, "no orbit"); return; }
    oc_auto(OC_AUTO_RENDEZVOUS);
    CHECK(get(OC_AUTO) == OC_AUTO_APPROACH && (int)rv(OC_RDV_REFUSED) == 0, "25 km from the Ring: auto %.0f", get(OC_AUTO));
    if (!toOrbit()) return;
    put(450e3, 0, 0, 0);
    oc_auto(OC_AUTO_APPROACH);
    CHECK(get(OC_AUTO) == OC_AUTO_OFF, "the approach from 450 km: auto %.0f", get(OC_AUTO));
    oc_auto(OC_AUTO_RENDEZVOUS);
    CHECK(get(OC_AUTO) == OC_AUTO_RENDEZVOUS && (int)rv(OC_RDV_PHASE) == OC_RDV_PH_SEARCH && (int)rv(OC_RDV_SEARCHING) == 1, "from 450 km: auto %.0f, phase %s", get(OC_AUTO), phaseName((int)rv(OC_RDV_PHASE)));
    CHECK(oc_rdv_out_len() == OC_RDV_COUNT, "%d readouts", oc_rdv_out_len());
    for (int n = 0; n < 400; ++n) {
        oc_step(50);
        for (int i = 0; i < OC_RDV_COUNT; ++i) CHECK(std::isfinite(rv(i)), "readout %d at %.0f s", i, get(OC_T));
    }
    const V3 nose{rv(OC_RDV_NOSE_E), rv(OC_RDV_NOSE_N), rv(OC_RDV_NOSE_U)};
    CHECK(std::fabs(norm(nose) - 1) < 1e-9, "the nose's way is %.6f long", norm(nose));
}

// The same flight twice is the same flight: the state's hash at every tenth of a minute through a rendezvous from
// 450 km, search and burn and all. And the hash has the rendezvous in it: with the appointment's time moved a
// second in the state, it is another (the test able to fail).
void replays() {
    unsigned marks[2][400];
    for (int run = 0; run < 2; ++run) {
        if (!toOrbit()) { CHECK(false, "no orbit"); return; }
        put(450e3, 0, 0, 0);
        oc_auto(OC_AUTO_RENDEZVOUS);
        for (int i = 0; i < 400; ++i) { oc_step(300); marks[run][i] = oc_hash(); }
    }
    int differ = 0;
    for (int i = 0; i < 400; ++i) differ += marks[0][i] != marks[1][i];
    std::printf("  400 marks over 2,400 s, %d differ; at the end phase %s\n", differ, phaseName((int)rv(OC_RDV_PHASE)));
    CHECK(differ == 0, "%d marks differ", differ);
    const unsigned h = oc_hash();
    g.rdv.plan.t2 += 1;
    CHECK(oc_hash() != h, "the appointment is not in the hash");
}

// What a step costs. Counted, so that it is the same on every machine: Lambert's problems solved in a step, at the
// worst, through a whole flight from half the world away. And timed, for what that is on this one: the mean step
// and the slowest, beside a step of a craft left alone in the same orbit.
void aStepCosts() {
    if (!toOrbit()) { CHECK(false, "no orbit"); return; }
    put(PI * ring.radius, 0, 0, 0);
    using Clock = std::chrono::steady_clock;
    auto micros = [](Clock::duration d) { return std::chrono::duration<double, std::micro>(d).count(); };
    const auto a0 = Clock::now();
    oc_step(100000);
    const double alone = micros(Clock::now() - a0) / 100000;
    put(PI * ring.radius, 0, 0, 0);
    oc_auto(OC_AUTO_RENDEZVOUS);
    long long most = 0, steps = 0, first = 0;
    double slowest = 0, sum = 0;
    while (get(OC_AUTO) == OC_AUTO_RENDEZVOUS && steps < 3000000) {
        const long long before = rdvSolves;
        const auto t = Clock::now();
        oc_step(1);
        const double took = micros(Clock::now() - t);
        ++steps;
        sum += took;
        slowest = std::fmax(slowest, took);
        most = std::max(most, rdvSolves - before);
        if (!first && rv(OC_RDV_PLANS) >= 1) first = steps;
    }
    std::printf("  %lld steps of the rendezvous: %.2f Lambert's problems a step, %lld at the worst; its first plan after %lld steps\n", steps, (double)rdvSolves / steps, most, first);
    std::printf("  a step: %.2f us on the mean, %.0f us the slowest; left alone in the same orbit %.2f us (oc_step(1) and its readouts, on this machine)\n", sum / steps, slowest, alone);
    CHECK(most <= 1500, "%lld Lambert's problems in one step", most);
    CHECK(first < 3000, "no plan until step %lld", first);
}

// On the runway the readouts say what letting go now would leave to do. Where they say the craft would be against
// the Ring is where the crew's flight, begun that late, is (to 2 km and 0.002 degrees: the_hole's table); what they
// say the rendezvous would cost is what the law then spends, to within a third; and the
// propellant the climb takes is the number they reckon with. Then the day as they see it: until when going now is
// within reach, how long the wait is after that, and what the best moment costs. Able to fail: at the crew's own
// moment they say nothing is to pay, and some hours later that the Ring is out of reach.
void theRunwayKnows() {
    oc_reset(LAT, LON, HDG);
    CHECK(rv(OC_RDV_GO) == 1 && rv(OC_RDV_GO_LATE) == 0 && rv(OC_RDV_GO_DV) == 0 && std::fabs(rv(OC_RDV_GO_AHEAD) - 25000) < 1 && (int)rv(OC_RDV_GO_REACH) == OC_RDV_REACH_YES &&
          rv(OC_RDV_WAIT_S) == 0, "at the start: go %.0f, late %.0f, %.1f m/s, %.0f m ahead, reach %.0f, wait %.0f", rv(OC_RDV_GO), rv(OC_RDV_GO_LATE), rv(OC_RDV_GO_DV), rv(OC_RDV_GO_AHEAD), rv(OC_RDV_GO_REACH), rv(OC_RDV_WAIT_S));
    std::printf("  %6s | %9s %7s %8s %6s %9s | %9s %7s %9s %6s\n", "late,s", "ahead,km", "plane", "dv,m/s", "hours", "after,kg", "flown:km", "plane", "used,m/s", "hours");
    for (double late : {60.0, 300.0, 900.0}) {
        oc_reset(LAT, LON, HDG);
        oc_auto(OC_AUTO_OFF);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
        while (get(OC_T) < T_GO + late - 1e-9) oc_step(1);
        const double ahead = rv(OC_RDV_GO_AHEAD), plane = rv(OC_RDV_GO_PLANE_DEG), dv = rv(OC_RDV_GO_DV), hours = rv(OC_RDV_GO_HOURS), after = rv(OC_RDV_GO_PROP_AFTER);
        CHECK(rv(OC_RDV_GO) == 1 && std::fabs(rv(OC_RDV_GO_LATE) - late) < 0.03, "late reads %.2f", rv(OC_RDV_GO_LATE));
        Against a;
        if (!climb(0, late, 1, &a)) { CHECK(false, "no orbit"); continue; }
        CHECK(rv(OC_RDV_GO) == 0, "in orbit the runway's numbers are still given");
        const double m0 = M_DRY + get(OC_PROP);
        const Flown f = fly(OC_RDV_LONGEST_S + 6000, false);
        const double used = ISP * G0 * std::log(m0 / (M_DRY + f.left));
        std::printf("  %6.0f | %9.1f %7.3f %8.1f %6.2f %9.0f | %9.1f %7.3f %9.1f %6.2f\n", late, ahead / 1000, plane, dv, hours, after, a.along / 1000, a.plane, used, f.took / 3600);
        // the flown craft is measured ten seconds after its engine shuts, and the Ring is its own orbit's speed less the craft's further on by then: nothing, in the same orbit
        CHECK(std::fabs(ahead - a.along) < 2000 && std::fabs(plane - a.plane) < 0.002, "%.0f s late: said %.1f km and %.3f deg, flown %.1f km and %.3f deg", late, ahead / 1000, plane, a.along / 1000, a.plane);
        CHECK(std::fabs(a.prop - (M_PROP0 - 25612)) < 5, "the climb left %.0f kg", a.prop);
        CHECK(f.there && used > 0.67 * dv && used < 1.4 * dv, "%.0f s late: said %.1f m/s, the law spent %.1f (there %d)", late, dv, used, f.there);
        CHECK(std::fabs(f.left - after) < 0.4 * (a.prop - after) + 20, "%.0f s late: said %.0f kg after, %.0f left", late, after, f.left);
    }
    // the day, as the runway sees it
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    double lastYes = -1, firstNo = -1, wait = -1, best = -1, bestDv = -1, bestHours = -1;
    std::printf("  %8s %9s %7s %8s %6s %5s %9s %10s\n", "late", "ahead,km", "plane", "dv,m/s", "hours", "reach", "wait,h", "runway off");
    for (int i = 0; i <= 18000; i += 10) {
        while (get(OC_T) < T_GO + i - 1e-9) oc_step(250);
        const int reach = (int)rv(OC_RDV_GO_REACH);
        if (reach == OC_RDV_REACH_YES && firstNo < 0) lastYes = i;
        if (reach != OC_RDV_REACH_YES && firstNo < 0) { firstNo = i; wait = rv(OC_RDV_WAIT_S); best = rv(OC_RDV_BEST_S); bestDv = rv(OC_RDV_BEST_DV); bestHours = rv(OC_RDV_BEST_HOURS); }
        // the last column: how far the runway itself stands from the Ring's plane, which is the least any climb from it could leave to turn
        if (i % 1800 == 0 || i == 600) std::printf("  %5d min %9.1f %7.3f %8.1f %6.2f %5d %9.2f %7.3f deg\n", i / 60, rv(OC_RDV_GO_AHEAD) / 1000, rv(OC_RDV_GO_PLANE_DEG), rv(OC_RDV_GO_DV), rv(OC_RDV_GO_HOURS), reach,
                                                rv(OC_RDV_WAIT_S) / 3600, std::fabs(std::asin(clampd(dot(unit(g.r), ring.normal), -1, 1))) * R2D);
    }
    std::printf("  going now is within reach, the flight home kept, until %.1f min after the crew's moment; from then the wait is %.2f h; the best moment of the day is %.2f h off and costs %.0f m/s and %.1f h in orbit\n",
                lastYes / 60, wait / 3600, best / 3600, bestDv, bestHours);
    CHECK(lastYes > 1200 && firstNo > 0 && firstNo <= 18000, "within reach until %.0f s, out of it from %.0f", lastYes, firstNo);
    CHECK(wait > 3600 && wait < 86400 && best > 3600 && best < 87000 && bestDv >= 0 && bestDv < 1000, "wait %.0f s, best %.0f s at %.0f m/s", wait, best, bestDv);
}

// The price of time is one number to turn (oc_rdv_price). From 450 km behind and from 2,200 km behind and 0.68
// degrees out of plane: with time free the cheapest way, however long; at the sketch's 30 m/s an hour; and with an
// hour worth 300 and 1,000 m/s, sooner for more. Dearer time never arrives later, and never for less propellant
// by more than the margin between two plans (the test able to fail: were the price not taken, the rows would be one).
void thePriceOfTime() {
    struct From { const char* what; double behind, tilt; };
    for (const From& f : {From{"450 km behind", 450e3, 0}, From{"2,200 km behind, 0.68 deg out", 2200e3, 0.68 * D2R}}) {
        double before = 1e30, first = 0, last = 0;
        for (double price : {0.0, 30.0, 300.0, 1000.0}) {
            if (!toOrbit()) { CHECK(false, "no orbit"); return; }
            put(f.behind, 0, f.tilt, 0);
            oc_rdv_price(price);
            CHECK(rv(OC_RDV_PRICE_NOW) == price, "the price reads %.1f", rv(OC_RDV_PRICE_NOW));
            const Flown g2 = fly(OC_RDV_LONGEST_S + 6000, false);
            std::printf("  %-30s an hour worth %5.0f m/s: %6.2f h, %5.0f kg%s\n", f.what, price, g2.took / 3600, g2.used, g2.there ? "" : "  NOT there");
            CHECK(g2.there, "%s at %.0f: not there", f.what, price);
            CHECK(g2.took < before + 600, "%s: dearer time, and later: %.0f s after %.0f", f.what, g2.took, before);
            before = g2.took;
            if (price == 0) first = g2.took;
            last = g2.took;
        }
        CHECK(last < 0.8 * first, "%s: the price changed nothing: %.0f s and %.0f s", f.what, first, last);
    }
    oc_reset(LAT, LON, HDG);
    CHECK(rv(OC_RDV_PRICE_NOW) == OC_RDV_PRICE, "a new flight's price is %.1f", rv(OC_RDV_PRICE_NOW));
    oc_rdv_price(-1);
    oc_rdv_price(NAN);
    CHECK(rv(OC_RDV_PRICE_NOW) == OC_RDV_PRICE, "a price that is none was taken: %.1f", rv(OC_RDV_PRICE_NOW));
}

struct Test { const char* name; void (*run)(); };
const Test tests[] = {
    {"the_hole", theHole},
    {"kepler_is_the_cores", keplerIsTheCores},
    {"lambert_closes", lambertCloses},
    {"flies_from_a_minute_late", fliesFromAMinuteLate},
    {"flies_from_a_grid", fliesFromAGrid},
    {"flies_from_the_hole", fliesFromTheHole},
    {"led_back_after_a_bad_burn", ledBackAfterABadBurn},
    {"the_plan_stands", thePlanStands},
    {"out_of_reach_is_said", outOfReachIsSaid},
    {"asked_and_refused", askedAndRefused},
    {"replays", replays},
    {"a_step_costs", aStepCosts},
    {"the_runway_knows", theRunwayKnows},
    {"the_price_of_time", thePriceOfTime},
};

}   // namespace

int main(int argc, char** argv) {
    int ran = 0;
    for (const Test& t : tests) {
        if (argc > 1 && std::strcmp(argv[1], t.name) != 0) continue;
        std::printf("%s\n", t.name);
        t.run();
        ++ran;
    }
    if (!ran) { std::printf("no such test\n"); return 2; }
    std::printf(failures ? "%d FAILED\n" : "ok\n", failures);
    return failures ? 1 : 0;
}
