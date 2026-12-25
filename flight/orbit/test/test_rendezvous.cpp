// The rendezvous law's tests (orbit_rendezvous.h). Run one by name (test_rendezvous the_hole) or all; ctest runs
// each line below that reads "// TEST: <name>". MIT.
//
// TEST: the_hole

#include "../core/orbit_core.h"
#include "../core/orbit_fd.h"
#include "../core/internal.h"

#include <cmath>
#include <cstdio>
#include <cstring>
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

struct Test { const char* name; void (*run)(); };
const Test tests[] = {
    {"the_hole", theHole},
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
