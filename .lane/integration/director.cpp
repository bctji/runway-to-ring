// director.cpp — the flight director measured as the owner asked for it: "no matter where I am or how off track I got, within reason, I can
// still just follow the flight director and get back." Made-up people fly each stretch of the mission: they wander (the stick let go, held where
// it was, or pushed about as a child would) and then follow the director's cues and nothing else. The verdict is the game's own: the orbit against
// the Ring's, and so on. Every flight is reproducible from its stretch and its number. Flown as a player has it: the guard on, free hands (CALM in
// a person's number: the calm law). Built against the core's library; not part of the tree's build; changes nothing in the core.
//
//   g++ -O2 -std=c++17 -Iflight/orbit/core .lane/integration/director.cpp flight/orbit/build/liborbit_core.a -o director
//   director <stretch> all [jobs] [every] [from] [to]   every flight of the stretch (each every-th number, from a number to before another), the lines to
//                                             director-<stretch>.tsv (OUT=<name> in the environment: to <name>.tsv), the table printed
//   director <stretch> table                  the table again, from director-<stretch>.tsv
//   director <stretch> <number> [trace]       one flight: its line; trace: a line each second of it
//   director <stretch> list                   what each number is
//   director <stretch> compare <a.tsv> <b.tsv>   two lines' flights of the stretch, number by number: better, worse, changed
//   director cost [pad|home]                  what the director's shadow costs a step, natively: on the climb; on the way in to a pad; on the flight home
// Stretches: climb (the runway to orbit), ring (orbit to the hold point; the hold point to docked), round (off the runway and round to land again), pad (the hub to a pad in the open Ring), home (the Ring to runway 17C; `director home check` first shows that its start points are the crew's flight).
//
// THE PEOPLE (test_fd.cpp's person is the first of them). They see the cues and the craft's attitude late, and move the stick in proportion to each
// cue's error (with calm hands full at 10 degrees of pitch, 60 of bank in the air; with free hands, which turn the craft faster, at 25 and 240; above the
// air 10 of pitch and heading, 20 of bank), or press whole keys: every
// half second a key goes down for as much of the half second as the error is of a full stick's (a tenth of a second at the least, nothing under a
// tenth of a full stick's error). The throttle goes toward its cue at the keys' rate with Z and X at the ends, or is slammed full until the cue
// says shut. A number is a scenario times 24 and a person: the hand's delay (0.3, 0.6, 1.0 s) x (stick, keys) x (throttle by keys, slammed) x
// (free hands, calm).
#include "internal.h"
#include "orbit_autoland.h"
#include "orbit_core.h"
#include "orbit_deck.h"
#include "orbit_dock.h"
#include "orbit_fd.h"
#include "orbit_guard.h"
#include "orbit_return.h"
#include "orbit_ring_air.h"
#include "orbit_scene.h"
#include "orbit_tv.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <string>
#include <sys/wait.h>
#include <unistd.h>
#include <vector>

namespace {

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f
double get(int i) { return oc_out()[i]; }
double guard(int i) { return oc_guard_out()[i]; }
double wrap180(double a) { a = std::fmod(a + 540.0, 360.0); return a < 0 ? a + 180 : a - 180; }
double clampd(double v, double a, double b) { return v < a ? a : v > b ? b : v; }

struct Rng {
    unsigned long long s;
    explicit Rng(unsigned long long seed) : s(seed * 0x9E3779B97F4A7C15ull + 0x1234567ull) {}
    double u() { s += 0x9E3779B97F4A7C15ull; unsigned long long z = s; z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull; z = (z ^ (z >> 27)) * 0x94D049BB133111EBull; z ^= z >> 31; return (z >> 11) * (1.0 / 9007199254740992.0); }
};

// ---- who flies, and how they wander --------------------------------------------------------------------------------------------------------
enum { THR_KEYS = 0, THR_SLAM = 1 };
enum { W_NONE = 0, W_LETGO = 1, W_HELD = 2, W_CHILD = 3 };
enum { IG_NONE = 0, IG_PITCH = 1, IG_BANK = 2, IG_YAW = 3, IG_THROTTLE = 4, IG_GEAR = 5, IG_GRAB = 6 };
const char* const KIND[] = {"follows", "let go", "held", "child"};
const char* const IGNORED[] = {"", "never the pitch", "never the bank", "never the heading", "never the throttle", "never the gear", "a free stick moved as far as a calm one"};
const double DELAYS[] = {0.3, 0.6, 1.0};
const int PEOPLE = 24;

struct Who { int delay, keys, thr, calm; };
Who whoOf(int p) { return {p % 3, (p / 3) % 2, (p / 6) % 2, (p / 12) % 2}; }
std::string whoName(int p) {
    const Who w = whoOf(p);
    char b[64];
    std::snprintf(b, sizeof b, "%.1fs %s %s %s", DELAYS[w.delay], w.keys ? "keys" : "stick", w.thr ? "slam" : "lever", w.calm ? "calm" : "free");
    return b;
}

// from: 0 the person has it from the brakes; 1 the crew flies until T, and the person takes it then. From T the person wanders for D seconds
// (kind), then follows. ignore: a cue never followed, the whole flight.
struct Scn { int from; double T, D; int kind, ignore; };
std::string scnName(const Scn& s) {
    char b[96];
    if (s.ignore) std::snprintf(b, sizeof b, "%s", IGNORED[s.ignore]);
    else if (s.kind == W_NONE && !s.from) std::snprintf(b, sizeof b, "follows from the start");
    else if (s.kind == W_NONE) std::snprintf(b, sizeof b, "takes it from the crew at %.0f s", s.T);
    else std::snprintf(b, sizeof b, "%s at %.0f s: %s for %.0f s", s.from ? "from the crew" : "own flight", s.T, KIND[s.kind], s.D);
    return b;
}

// ---- the hand ------------------------------------------------------------------------------------------------------------------------------
struct Seen { double valid, phase, pitch, hdg, bank, thr, gear, aPitch, aHdg, aRoll, airLaw, t, alt; };
Seen seeNow() {
    return {get(OC_FD_VALID), get(OC_FD_PHASE), get(OC_FD_PITCH_DEG), get(OC_FD_HDG_DEG), get(OC_FD_BANK_DEG), get(OC_FD_THROTTLE), get(OC_FD_GEAR),
            get(OC_PITCH_DEG), get(OC_HDG_DEG), get(OC_ROLL_DEG), get(OC_AIR_LAW), get(OC_T), get(OC_ALT)};
}

struct Hand {
    Who who{};
    int ignore = 0;
    std::vector<Seen> seen;
    long n = 0;
    double pitch = 0, roll = 0, yaw = 0, throttle = 0, brake = 1;
    int gear = 1;
    int keyDir[3] = {0, 0, 0}, keyLeft[3] = {0, 0, 0};
    long sinceKeys = 0;
    bool byTheView = false;   // above the air, the stick by the view's cue (the pad's stretch)
    // how they followed
    Seen last{};
    long after = 0, judged = 0, faithful = 0, silent = 0, followed = 0;
    double sumPitch = 0, sumBank = 0, silentFrom = -1;

    int delaySteps() const { return (int)std::lround(DELAYS[who.delay] / OC_DT); }
    void look() {
        if (seen.empty()) seen.resize(delaySteps() + 1);
        seen[n % seen.size()] = seeNow();
        ++n;
    }
    const Seen& now() const { return seen[n <= (long)seen.size() - 1 ? 0 : n % seen.size()]; }
    void give() const { oc_controls(pitch, roll, yaw, throttle, 0, 0, 0, gear, brake); }

    // One step of following the cues.
    void follow() {
        look();
        const Seen& s = now();
        ++followed;
        if (s.valid < 0.5) {   // nothing to follow: the hands off, the lever where it is
            pitch = roll = yaw = 0;
            ++silent;
            if (silentFrom < 0) silentFrom = s.t;
            give();
            return;
        }
        const double ePitch = s.pitch - s.aPitch, eBank = wrap180(s.bank - s.aRoll), eHdg = wrap180(s.hdg - s.aHdg);
        // In the air: the calm law says so itself (OC_AIR_LAW). With free hands that readout is 0 in the air too, and the free law has the craft up to
        // 60 km (tv.cpp, AIR_TOP), turning it some 2.5 times faster in pitch and 4 times in roll for the same stick than the calm law (README, "Free hands":
        // three rolls in 6.2 s, where the calm law banks at 45 degrees a second): a person moves a free stick that much less, or the first turn is a roll,
        // which is IG_GRAB's flight.
        const bool freeLaw = !who.calm && s.airLaw < 0.5 && s.alt < 60000 && s.alt > 5;
        const bool freeAir = freeLaw && ignore != IG_GRAB, air = s.airLaw > 0.5 || freeLaw;
        double want[3] = {clampd(ePitch / (freeAir ? 25 : 10), -1, 1), clampd(eBank / (freeAir ? 240 : air ? 60 : 20), -1, 1), air ? 0 : clampd(eHdg / 10, -1, 1)};
        if (byTheView && !air) {
            // At the Ring the craft is at any bank, and a pitch bar over the symbol is then no call for the stick back. The person goes by the view's cue
            // instead (README, "The flight director": a ring with wings where the director wants the nose, a W where the nose is): up and right as the craft
            // has them. Wings level it is the same hand.
            const double d2r = M_PI / 180, th = s.aPitch * d2r, ps = s.aHdg * d2r, ph = s.aRoll * d2r, tt = s.pitch * d2r, tp = s.hdg * d2r;
            const double n[3] = {std::cos(th) * std::cos(ps), std::cos(th) * std::sin(ps), std::sin(th)}, r0[3] = {-std::sin(ps), std::cos(ps), 0};
            const double u0[3] = {-std::sin(th) * std::cos(ps), -std::sin(th) * std::sin(ps), std::cos(th)}, t[3] = {std::cos(tt) * std::cos(tp), std::cos(tt) * std::sin(tp), std::sin(tt)};
            double up = 0, right = 0, ahead = 0;
            for (int k = 0; k < 3; ++k) { up += t[k] * (u0[k] * std::cos(ph) + r0[k] * std::sin(ph)); right += t[k] * (r0[k] * std::cos(ph) - u0[k] * std::sin(ph)); ahead += t[k] * n[k]; }
            const double far = ahead < 0 ? 1 : 0;   // behind: round the shorter way, hard
            want[0] = clampd(far ? (up >= 0 ? 1 : -1) : std::asin(clampd(up, -1, 1)) / d2r / 10, -1, 1);
            want[2] = clampd(far ? 0 : std::asin(clampd(right, -1, 1)) / d2r / 10, -1, 1);
            if (far || std::hypot(up, right) > 0.5) want[1] = 0;   // the nose first, then the wings
        }
        double stick[3];
        if (!who.keys) {
            for (int k = 0; k < 3; ++k) stick[k] = want[k];
            // A free stick held a hair off its middle turns nothing, and nobody leaves the bank index 5 degrees off its pointer: past 2 degrees they
            // push at least enough to move it.
            if (freeAir && std::fabs(eBank) > 2 && std::fabs(stick[1]) < 0.04) stick[1] = eBank > 0 ? 0.04 : -0.04;
        }
        else {
            if (sinceKeys % 25 == 0)
                for (int k = 0; k < 3; ++k) {
                    const double x = std::fabs(want[k]);
                    keyDir[k] = x < 0.1 ? 0 : want[k] > 0 ? 1 : -1;
                    keyLeft[k] = keyDir[k] ? (int)clampd(std::lround(x * 25), 5, 25) : 0;
                }
            ++sinceKeys;
            for (int k = 0; k < 3; ++k) { stick[k] = keyLeft[k] > 0 ? keyDir[k] : 0; if (keyLeft[k] > 0) --keyLeft[k]; }
        }
        pitch = ignore == IG_PITCH ? 0 : stick[0];
        roll = ignore == IG_BANK ? 0 : stick[1];
        yaw = ignore == IG_YAW ? 0 : stick[2];
        // how closely: not in the 5 s after a cue steps (as test_fd.cpp judges its person)
        if (std::fabs(s.pitch - last.pitch) > 0.5 || std::fabs(wrap180(s.bank - last.bank)) > 0.5 || s.phase != last.phase) after = n + 250;
        if (n > after && s.phase >= OC_FD_PH_CLIMB) {
            ++judged;
            sumPitch += std::fabs(ePitch);
            sumBank += std::fabs(eBank);
            faithful += std::fabs(ePitch) < 5 && std::fabs(eBank) < 10 && (air || std::fabs(eHdg) < 10);
        }
        last = s;
        if (ignore == IG_THROTTLE) { if (s.thr > 0.5) throttle = 1; }   // opened when first asked for, and never touched again
        else if (s.thr <= 0.0) throttle = 0;                                                  // X
        else if (who.thr == THR_SLAM || (s.thr >= 1.0 && throttle < 0.9)) throttle = 1;       // Z
        else throttle += clampd(3 * (s.thr - throttle), -0.6, 0.6) * OC_DT;
        throttle = clampd(throttle, 0, 1);
        if (ignore != IG_GEAR) gear = s.gear > 0.5;
        const bool down = s.phase == OC_FD_PH_ROLLOUT || s.phase == OC_FD_PH_STOPPED;
        brake = s.phase == OC_FD_PH_HOLD || s.phase == OC_FD_PH_STOPPED ? 1 : down && s.aPitch < 1 ? 0.8 : 0;
        give();
    }
    // The following begins (again): nothing of a key half pressed.
    void wake() { sinceKeys = 0; for (int k = 0; k < 3; ++k) keyDir[k] = keyLeft[k] = 0; after = n + 250; }
};

// A child at the controls: every 0.2 to 1 s something else, on every axis; the lever's keys now and then, Z and X and the gear rarely.
struct Child {
    Rng rng;
    int left = 0;
    double thrRate = 0;
    explicit Child(unsigned long long seed) : rng(seed) {}
    void play(Hand& h) {
        if (left <= 0) {
            left = 10 + (int)(rng.u() * 40);
            auto axis = [&]() { const double u = rng.u(); return u < 0.3 ? -1.0 : u < 0.6 ? 1.0 : u < 0.8 ? 0.0 : 2 * rng.u() - 1; };
            h.pitch = axis(); h.roll = axis(); h.yaw = rng.u() < 0.3 ? axis() : 0;
            const double u = rng.u();
            thrRate = u < 0.15 ? 0.6 : u < 0.30 ? -0.6 : 0;
            if (u > 0.97) h.throttle = 1; else if (u > 0.94) h.throttle = 0;
            if (rng.u() < 0.02) h.gear = !h.gear;
        }
        --left;
        h.throttle = clampd(h.throttle + thrRate * OC_DT, 0, 1);
    }
};

// ---- the crew's own flight, to measure against -----------------------------------------------------------------------------------------------
struct Ref { double r[3], v[3], pitch, hdg, roll; };
std::vector<Ref> crewRef;   // every 0.1 s
double crewInc = 0, crewProp = 0, crewCut = 0;
void flyCrewRef() {
    oc_reset(LAT, LON, HDG);
    bool cut = false;
    for (long i = 0; i < 3600 * 50; ++i) {
        if (i % 5 == 0) { Ref a; oc_eci(a.r, a.v); a.pitch = get(OC_PITCH_DEG); a.hdg = get(OC_HDG_DEG); a.roll = get(OC_ROLL_DEG); crewRef.push_back(a); }
        oc_step(1);
        if (!cut && get(OC_PHASE) == OC_PH_ORBIT) { cut = true; crewCut = get(OC_T); }
        if (cut && std::fabs(get(OC_T) - (crewCut + 10)) < 0.011) { crewInc = get(OC_INC_DEG); crewProp = get(OC_PROP); }
    }
}

// ---- a flight, and what came of it ------------------------------------------------------------------------------------------------------------
struct Result {
    int number = 0, arrived = 0, atRing = 0;
    std::string cause = "-", where = "-";
    double tEnd = 0, apo = 0, peri = 0, inc = 0, prop = 0, ringKm = 0, vrel = 0;
    double offKm = 0, offMs = 0, offDeg = 0, altAt = 0, tasAt = 0, pitchAt = 0, rollAt = 0, tFollow = 0;   // as the following begins
    int saves = 0, savesFollowing = 0;
    double saveT = -1, saveAlt = 0;
    double maxG = 0, maxQ = 0, faithful = 0, meanPitch = 0, meanBank = 0, silentS = 0, silentFrom = -1;
    double stepPitch = 0, stepBank = 0, stepThr = 0, ratePitch = 0, rateBank = 0, stepPitchT = 0, stepBankT = 0;   // the worst the cue asked
    double costMs = 0, costMost = 0, costMostT = 0;
    int costMostGuard = 0;   // the dearest step: when, and whether the guard had the craft or was looking
    long steps = 0;
    char mark = ' ';   // the table's letter for it
    int soft = 0;      // the lesser goal met (climb: an orbit at all; home: down and stopped on the runway)
};

std::vector<Scn> climbScenarios() {
    std::vector<Scn> v;
    v.push_back({0, 0, 0, W_NONE, IG_NONE});
    const double Ts[] = {10, 30, 45, 80, 150, 250, 400, 600, 740}, Ds[] = {5, 10, 20, 40, 80, 160};
    for (double T : Ts) v.push_back({1, T, 0, W_NONE, IG_NONE});
    // The wander is the person's own, in a flight they have followed from the brakes: taken from the crew at T and wandering at once is all but the same
    // flight (the shadow's memory is the same guidance's either way), and is not flown twice.
    for (double T : Ts)
        if (T != 30 && T != 740)
            for (int kind = W_LETGO; kind <= W_CHILD; ++kind)
                for (double D : Ds) v.push_back({0, T, D, kind, IG_NONE});
    for (int ig = IG_PITCH; ig <= IG_GRAB; ++ig) v.push_back({0, 0, 0, W_NONE, ig});
    return v;
}

const char* const FDPH[] = {"none", "hold", "roll", "rotate", "climb", "ascent", "insert", "orbit", "depart", "wait", "burn", "coast", "entry", "terminal", "approach",
                            "flare", "rollout", "stopped", "al-capture", "al-final", "al-convert", "al-descend"};

Result flyClimb(int number, bool trace) {
    static const std::vector<Scn> scns = climbScenarios();
    const Scn sc = scns[number / PEOPLE];
    Result R;
    R.number = number;
    Hand h;
    h.who = whoOf(number % PEOPLE);
    h.ignore = sc.ignore;
    Child child((unsigned long long)number + 1);
    oc_reset(LAT, LON, HDG);
    oc_guard(1);
    oc_hands(h.who.calm ? OC_HANDS_CALM : OC_HANDS_FREE);
    if (!sc.from) oc_auto(OC_AUTO_OFF);
    enum { CREW, WANDER, FOLLOW };
    int mode = sc.from ? CREW : FOLLOW, was = -1;
    long orbitFor = 0;
    double lastSaves = 0, dryAt = -1;
    std::vector<double> cueP, cueB;   // the last second of the cue, for how fast it moved
    Seen prev{};
    const double tWander = sc.kind == W_NONE ? 1e30 : sc.T, tBack = sc.T + sc.D, tCap = tBack + 1200;
    for (long i = 0;; ++i) {
        const double t = get(OC_T);
        mode = sc.from && t + 1e-9 < sc.T ? CREW : t + 1e-9 >= tWander && t + 1e-9 < tBack ? WANDER : FOLLOW;
        if (mode != was) {
            if (was == CREW) {   // the person takes it: the lever and the gear as the crew left them
                oc_auto(OC_AUTO_OFF);
                h.throttle = get(OC_THROTTLE); h.gear = get(OC_GEAR) > 0.5; h.brake = get(OC_PHASE) == OC_PH_HOLD ? 1 : 0; h.pitch = h.roll = h.yaw = 0;
            }
            if (mode == WANDER && sc.kind == W_LETGO) h.pitch = h.roll = h.yaw = 0;
            if (mode == FOLLOW) {
                h.wake();
                R.tFollow = t;
                const size_t k = std::min(crewRef.size() - 1, (size_t)std::lround(t / 0.1));
                double r[3], v[3]; oc_eci(r, v);
                const Ref& c = crewRef[k];
                R.offKm = std::sqrt((r[0] - c.r[0]) * (r[0] - c.r[0]) + (r[1] - c.r[1]) * (r[1] - c.r[1]) + (r[2] - c.r[2]) * (r[2] - c.r[2])) / 1000;
                R.offMs = std::sqrt((v[0] - c.v[0]) * (v[0] - c.v[0]) + (v[1] - c.v[1]) * (v[1] - c.v[1]) + (v[2] - c.v[2]) * (v[2] - c.v[2]));
                R.offDeg = std::fmax(std::fabs(get(OC_PITCH_DEG) - c.pitch), std::fmax(std::fabs(wrap180(get(OC_ROLL_DEG) - c.roll)), std::fabs(wrap180(get(OC_HDG_DEG) - c.hdg))));
                R.altAt = get(OC_ALT); R.tasAt = get(OC_TAS); R.pitchAt = get(OC_PITCH_DEG); R.rollAt = get(OC_ROLL_DEG);
            }
            was = mode;
        }
        if (mode == CREW) h.look();
        else if (mode == WANDER) {
            h.look();
            if (sc.kind == W_CHILD) child.play(h);
            h.give();
        } else h.follow();
        const auto c0 = std::chrono::steady_clock::now();
        oc_step(1);
        const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
        R.costMs += ms; ++R.steps;
        if (ms > R.costMost) { R.costMost = ms; R.costMostT = get(OC_T); R.costMostGuard = guard(OC_GUARD_FLYING) > 0.5 ? 2 : guard(OC_GUARD_SILENT) < 0.5 ? 1 : 0; }
        // what the cue asked of the hand, while it was being followed
        const Seen s = seeNow();
        if (mode == FOLLOW && s.valid > 0.5 && prev.valid > 0.5) {
            const double dp = std::fabs(s.pitch - prev.pitch), db = std::fabs(wrap180(s.bank - prev.bank)), dt = std::fabs(s.thr - prev.thr);
            if (dp > R.stepPitch) { R.stepPitch = dp; R.stepPitchT = s.t; }
            if (db > R.stepBank) { R.stepBank = db; R.stepBankT = s.t; }
            R.stepThr = std::fmax(R.stepThr, dt);
            cueP.push_back(s.pitch); cueB.push_back(s.bank);
            if (cueP.size() > 50) {
                R.ratePitch = std::fmax(R.ratePitch, std::fabs(s.pitch - cueP[cueP.size() - 51]));
                R.rateBank = std::fmax(R.rateBank, std::fabs(wrap180(s.bank - cueB[cueB.size() - 51])));
            }
        } else { cueP.clear(); cueB.clear(); }
        prev = s;
        if (get(OC_T) > 1) R.maxG = std::fmax(R.maxG, get(OC_G));
        R.maxQ = std::fmax(R.maxQ, get(OC_QBAR));
        if (guard(OC_GUARD_SAVES) > lastSaves) {
            ++R.saves;
            if (mode == FOLLOW && get(OC_T) > R.tFollow + 5) { ++R.savesFollowing; if (R.saveT < 0) { R.saveT = get(OC_T); R.saveAlt = get(OC_ALT); } }
            lastSaves = guard(OC_GUARD_SAVES);
        }
        if (dryAt < 0 && get(OC_PROP) <= 0.5) dryAt = get(OC_T);
        if (trace && i % 50 == 49)
            std::printf("%7.1f %s%s %-7s alt %8.2f km tas %6.0f vs %6.0f | pitch %6.1f cue %6.1f | bank %7.1f cue %7.1f | hdg %5.1f cue %5.1f | thr %.2f cue %.2f | stick %+.2f %+.2f %+.2f | "
                        "prop %5.0f g %.1f q %.0f law %.0f apo %.0f peri %.0f inc %.2f | ring %.1f km %+.1f m/s vrel %.0f %.0f %.0f\n", get(OC_T), mode == CREW ? "crew  " : mode == WANDER ? "wander" : "follow", guard(OC_GUARD_FLYING) > 0.5 ? " GUARD" : "",
                        s.valid > 0.5 ? FDPH[(int)s.phase] : "SILENT", get(OC_ALT) / 1000, get(OC_TAS), get(OC_VS), get(OC_PITCH_DEG), s.pitch, get(OC_ROLL_DEG), s.bank, get(OC_HDG_DEG), s.hdg,
                        h.throttle, s.thr, h.pitch, h.roll, h.yaw, get(OC_PROP), get(OC_G), get(OC_QBAR), get(OC_AIR_LAW), std::fmin(get(OC_APO), 9.9e6) / 1000, get(OC_PERI) / 1000, get(OC_INC_DEG), get(OC_RING_RANGE) / 1000, get(OC_RING_RATE), get(OC_VREL_E), get(OC_VREL_N), get(OC_VREL_U));
        if (get(OC_CRASHED) > 0.5) break;
        if (mode == FOLLOW && s.valid > 0.5 && s.phase == OC_FD_PH_ORBIT && h.throttle == 0) { if (++orbitFor >= 500) break; } else orbitFor = 0;
        if (mode == FOLLOW && s.valid < 0.5 && get(OC_RING_RANGE) < 8000) break;   // at the Ring: its own displays
        if (get(OC_T) > tCap) break;
        if (dryAt >= 0 && get(OC_PERI) < 100000 && get(OC_T) > dryAt + 5) break;   // the tank dry and no orbit: nothing more can come of it
        bool fin = true;
        for (int k = 0; k < oc_out_len(); ++k) fin = fin && std::isfinite(oc_out()[k]);
        if (!fin) { R.cause = "not a number"; break; }
    }
    R.tEnd = get(OC_T); R.apo = get(OC_APO); R.peri = get(OC_PERI); R.inc = get(OC_INC_DEG); R.prop = get(OC_PROP); R.ringKm = get(OC_RING_RANGE) / 1000;
    R.vrel = std::sqrt(get(OC_VREL_E) * get(OC_VREL_E) + get(OC_VREL_N) * get(OC_VREL_N) + get(OC_VREL_U) * get(OC_VREL_U));
    R.faithful = h.judged ? 100.0 * h.faithful / h.judged : 0;
    R.meanPitch = h.judged ? h.sumPitch / h.judged : 0; R.meanBank = h.judged ? h.sumBank / h.judged : 0;
    R.silentS = h.silent * OC_DT; R.silentFrom = h.silentFrom;
    const bool saidOrbit = orbitFor >= 500;
    // the orbit against the Ring's, as test_fd.cpp judges its person: both ends within 10 km of 500, inclined within 0.3 degrees of the crew's
    R.arrived = get(OC_CRASHED) < 0.5 && saidOrbit && std::fabs(R.apo - 500000) < 10000 && std::fabs(R.peri - 500000) < 10000 && std::fabs(R.inc - crewInc) < 0.3;
    // and the Ring within the docking crew's reach (orbit_dock.h: OC_DOCK_ENGAGE_M, OC_DOCK_ENGAGE_SPEED)
    R.atRing = R.arrived && R.ringKm * 1000 < OC_DOCK_ENGAGE_M && R.vrel < OC_DOCK_ENGAGE_SPEED;
    char w[96];
    std::snprintf(w, sizeof w, "%s %.0f km %.0f m/s", get(OC_FD_VALID) > 0.5 ? FDPH[(int)get(OC_FD_PHASE)] : "silent", get(OC_ALT) / 1000, get(OC_TAS));
    R.where = w;
    if (!R.arrived && R.cause == "-") {
        const bool true_ = R.faithful >= 90 && !sc.ignore;   // followed faithfully, and failed
        if (get(OC_CRASHED) > 0.5) R.cause = dryAt >= 0 ? "wrecked, dry" : true_ ? "LED WRONG: wrecked" : "wrecked";
        else if (saidOrbit) {   // an orbit at all is one the docking crew would take for one (orbit_dock.h, OC_DOCK_NO_LOW: the lowest point over 150 km)
            const std::string what = R.peri > 150000 ? "said orbit: one, not the Ring's" : "said orbit: it is none";
            R.cause = (dryAt >= 0 ? "dry, " : true_ ? "LED WRONG: " : "") + what;
        }
        else if (dryAt >= 0) R.cause = "dry";
        else if (R.silentS > 5) R.cause = "silence";
        else R.cause = true_ ? "LED WRONG: never there" : "could not follow";
    }
    R.soft = R.arrived || R.cause.find("said orbit: one") != std::string::npos;
    R.mark = R.atRing ? 'R' : R.arrived ? 'o' : R.cause.find("said orbit: one") != std::string::npos ? (R.cause.rfind("LED WRONG", 0) == 0 ? 'N' : 'n') : R.cause.rfind("LED WRONG", 0) == 0 ? 'L' :
             R.cause.find("dry") != std::string::npos ? 'd' : R.cause.find("wrecked") != std::string::npos ? 'x' : R.cause.find("it is none") != std::string::npos ? 'w' : R.cause == "silence" ? 's' : '?';
    return R;
}

// ---- the Ring to runway 17C ------------------------------------------------------------------------------------------------------------------------
// The crew flies home from the insertion orbit (RETURN at 800 s, as test_return.cpp's lands_from_insertion and test_fd.cpp's flown_home), and the
// person takes it at one of twelve moments, wanders or not, and follows to a stop. The crew's flight is flown once and kept at those moments (the
// core's whole state, oc::g and the hands), so a flight begins there: `director home check` shows the crew flown on from each moment landing as it did.
double ret(int i) { return oc_return_out()[i]; }
struct Moment { const char* name; double t; oc::State g; oc::Controls hands; };
std::vector<Moment> moments;
std::vector<Ref> homeRef;   // the crew's flight home every 0.1 s, from homeRef0
double homeRef0 = 0, homeStop = 0, homeProp = 0, homeTd[4] = {0, 0, 0, 0};
const char* const MOMENTS[] = {"waiting for the pass", "the burn begun 5 s", "the burn half done", "falling to the air", "the entry begun 30 s", "a third into the entry", "two thirds into the entry",
                               "the terminal glide begun 20 s", "half down the glide", "the approach begun 10 s", "half down the approach", "20 s before the flare"};
const int N_MOMENTS = 12;
void prepareHome() {
    double begun[OC_RET_PH_STOPPED + 2] = {0};
    std::vector<double> at;
    for (int pass = 0; pass < 2; ++pass) {
        oc_reset(LAT, LON, HDG);
        oc_guard(1);
        while (get(OC_T) < 800) oc_step(50);
        oc_auto(OC_AUTO_RETURN);
        if (pass) {
            const double b = begun[OC_RET_PH_BURN], c = begun[OC_RET_PH_COAST], e = begun[OC_RET_PH_ENTRY], g = begun[OC_RET_PH_TERMINAL], a = begun[OC_RET_PH_APPROACH], f = begun[OC_RET_PH_FLARE];
            at = {2600, b + 5, (b + c) / 2, c + 300, e + 30, e + (g - e) / 3, e + 2 * (g - e) / 3, g + 20, (g + a) / 2, a + 10, (a + f) / 2, f - 20};
            homeRef0 = 2600;
        }
        size_t k = 0;
        int last = -1;
        while (ret(OC_RET_STOPPED) < 0.5 && get(OC_CRASHED) < 0.5 && get(OC_T) < 12000) {
            const int ph = (int)ret(OC_RET_PHASE);
            if (!pass && ph != last) { begun[ph] = get(OC_T); last = ph; }
            if (pass && k < at.size() && get(OC_T) + 1e-9 >= at[k]) { moments.push_back({MOMENTS[k], get(OC_T), oc::g, oc::hands}); ++k; }
            if (pass && get(OC_T) + 1e-9 >= homeRef0 && oc::g.n % 5 == 0) { Ref r; oc_eci(r.r, r.v); r.pitch = get(OC_PITCH_DEG); r.hdg = get(OC_HDG_DEG); r.roll = get(OC_ROLL_DEG); homeRef.push_back(r); }
            oc_step(1);
        }
    }
    homeStop = get(OC_T); homeProp = get(OC_PROP);
    homeTd[0] = ret(OC_RET_TD_ALONG); homeTd[1] = ret(OC_RET_TD_OFF); homeTd[2] = ret(OC_RET_TD_SINK); homeTd[3] = ret(OC_RET_LOAD_PEAK);
}

std::vector<Scn> homeScenarios() {
    std::vector<Scn> v;
    for (int m = 0; m < N_MOMENTS; ++m) v.push_back({1, (double)m, 0, W_NONE, IG_NONE});
    for (int m = 0; m < N_MOMENTS; ++m)
        for (int kind = W_LETGO; kind <= W_CHILD; ++kind)
            for (double D : {10.0, 30.0, 90.0}) v.push_back({1, (double)m, D, kind, IG_NONE});
    return v;
}
std::string homeScnName(const Scn& s) {
    char b[112];
    if (s.kind == W_NONE) std::snprintf(b, sizeof b, "taken %s", MOMENTS[(int)s.T]);
    else std::snprintf(b, sizeof b, "%s: %s for %.0f s", MOMENTS[(int)s.T], KIND[s.kind], s.D);
    return b;
}
bool homeFlies(int person) { return whoOf(person).thr == THR_KEYS && whoOf(person).delay != 1; }   // the lever by its keys, 0.3 and 1.0 s late: eight people

// What came of a flight that was to end on runway 17C: the flight home's own judge, and why not.
void judgeLanding(Result& R, const Hand& h, double dryAt, bool limits = true) {
    R.tEnd = get(OC_T); R.apo = get(OC_APO); R.peri = get(OC_PERI); R.inc = get(OC_INC_DEG); R.prop = get(OC_PROP); R.ringKm = ret(OC_RET_RANGE) / 1000; R.vrel = get(OC_TAS);
    R.faithful = h.judged ? 100.0 * h.faithful / h.judged : 0;
    R.meanPitch = h.judged ? h.sumPitch / h.judged : 0; R.meanBank = h.judged ? h.sumBank / h.judged : 0;
    R.silentS = h.silent * OC_DT; R.silentFrom = h.silentFrom;
    const bool crashed = get(OC_CRASHED) > 0.5, touched = ret(OC_RET_TOUCHED) > 0.5, atRest = touched && get(OC_ON_GROUND) > 0.5 && get(OC_TAS) < 0.5;
    const double along = ret(OC_RET_TD_ALONG), off = ret(OC_RET_TD_OFF), sink = ret(OC_RET_TD_SINK), stopAlong = ret(OC_RET_STOP_ALONG), stopOff = ret(OC_RET_STOP_OFF);
    const double heat = ret(OC_RET_HEAT_PEAK), load = ret(OC_RET_LOAD_PEAK), q = ret(OC_RET_QBAR_PEAK);
    // down and stopped on the runway; and the flight home's own judge of a landing (orbit_return.h, as test_fd.cpp holds its person to it): in the first 900 m,
    // within 3 m of the centreline, the heat, the load and the dynamic pressure inside their limits, and the sink under 5 m/s
    R.soft = !crashed && ret(OC_RET_STOPPED) > 0.5 && along > 0 && stopAlong < OC_RET_RUNWAY_M && std::fabs(stopOff) < OC_RET_RUNWAY_HALF_M;
    std::string lacks;
    char b[160];
    if (touched) {
        if (along <= 0 || along >= OC_RET_ZONE_M) { std::snprintf(b, sizeof b, " down %.0f m past the threshold;", along); lacks += b; }
        if (std::fabs(off) >= 3) { std::snprintf(b, sizeof b, " %.1f m off the centreline;", off); lacks += b; }
        if (sink >= 5) { std::snprintf(b, sizeof b, " sinking %.1f m/s;", sink); lacks += b; }
    }
    // (the heat, the load and the pressure are the flight from orbit's limits: round the field a landing is judged as a landing)
    if (limits && load >= OC_RET_LOAD_LIMIT) { std::snprintf(b, sizeof b, " %.2f g;", load); lacks += b; }
    if (limits && heat >= OC_RET_HEAT_LIMIT) { std::snprintf(b, sizeof b, " %.0f kW/m2;", heat / 1000); lacks += b; }
    if (limits && q >= OC_RET_QBAR_LIMIT) { std::snprintf(b, sizeof b, " %.1f kPa;", q / 1000); lacks += b; }
    R.arrived = R.soft && lacks.empty();
    R.atRing = R.arrived;
    R.apo = along; R.peri = off; R.inc = sink; R.ringKm = ret(OC_RET_RANGE) / 1000;   // the landing, in the orbit's columns: m past the threshold, m off, m/s
    std::snprintf(b, sizeof b, "%s %.1f km up %.0f m/s %.1f km out", get(OC_FD_VALID) > 0.5 ? FDPH[(int)get(OC_FD_PHASE)] : "silent", get(OC_ALT) / 1000, get(OC_TAS), ret(OC_RET_RANGE) / 1000);
    R.where = b;
    const bool true_ = R.faithful >= 90;
    if (R.arrived) R.mark = 'A';
    else if (R.soft) { R.mark = true_ ? 'B' : 'b'; R.cause = std::string(true_ ? "LED WRONG: " : "") + "down and stopped on the runway, but" + lacks; R.cause.pop_back(); }
    else if (crashed) { R.mark = dryAt >= 0 ? 'd' : true_ ? 'L' : 'x'; R.cause = dryAt >= 0 ? "wrecked, dry" : true_ ? "LED WRONG: wrecked" : "wrecked"; }
    else if (atRest) {
        std::snprintf(b, sizeof b, "down, not on the runway: touched %.0f m past the threshold, at rest %.0f m past it and %.1f m off the centreline", along, stopAlong, stopOff);
        R.mark = true_ ? 'L' : 'f'; R.cause = std::string(true_ ? "LED WRONG: " : "") + b;
    }
    else if (dryAt >= 0) { R.mark = 'd'; R.cause = "dry"; }
    else if (R.silentS > 5) { R.mark = 's'; R.cause = "silence"; }
    else { R.mark = true_ ? 'L' : '?'; R.cause = true_ ? "LED WRONG: never down" : get(OC_PERI) > 100000 ? "still in orbit" : "could not follow"; }
}

Result flyHome(int number, bool trace) {
    static const std::vector<Scn> scns = homeScenarios();
    const Scn sc = scns[number / PEOPLE];
    const Moment& m = moments[(int)sc.T];
    Result R;
    R.number = number;
    Hand h;
    h.who = whoOf(number % PEOPLE);
    Child child((unsigned long long)number + 1);
    oc::g = m.g;
    oc::hands = m.hands;
    oc_hands(h.who.calm ? OC_HANDS_CALM : OC_HANDS_FREE);
    oc_auto(OC_AUTO_OFF);
    h.throttle = get(OC_THROTTLE) > 0.5 ? 1 : get(OC_THROTTLE); h.gear = get(OC_GEAR) > 0.5; h.brake = 0;
    const double t0 = m.t, tBack = t0 + (sc.kind == W_NONE ? 0 : sc.D), tCap = homeStop + 900;
    double lastSaves = guard(OC_GUARD_SAVES), dryAt = -1;
    std::vector<double> cueP, cueB;
    Seen prev{};
    bool following = false;
    long rested = 0;
    for (long i = 0;; ++i) {
        const double t = get(OC_T);
        const bool follow = t + 1e-9 >= tBack;
        if (follow && !following) {
            following = true;
            h.wake();
            R.tFollow = t;
            const size_t k = std::min(homeRef.size() - 1, (size_t)std::lround((t - homeRef0) / 0.1));
            double r[3], v[3]; oc_eci(r, v);
            const Ref& c = homeRef[k];
            R.offKm = std::sqrt((r[0] - c.r[0]) * (r[0] - c.r[0]) + (r[1] - c.r[1]) * (r[1] - c.r[1]) + (r[2] - c.r[2]) * (r[2] - c.r[2])) / 1000;
            R.offMs = std::sqrt((v[0] - c.v[0]) * (v[0] - c.v[0]) + (v[1] - c.v[1]) * (v[1] - c.v[1]) + (v[2] - c.v[2]) * (v[2] - c.v[2]));
            R.offDeg = std::fmax(std::fabs(get(OC_PITCH_DEG) - c.pitch), std::fmax(std::fabs(wrap180(get(OC_ROLL_DEG) - c.roll)), std::fabs(wrap180(get(OC_HDG_DEG) - c.hdg))));
            R.altAt = get(OC_ALT); R.tasAt = get(OC_TAS); R.pitchAt = get(OC_PITCH_DEG); R.rollAt = get(OC_ROLL_DEG);
        }
        if (!follow) {
            h.look();
            if (sc.kind == W_LETGO) h.pitch = h.roll = h.yaw = 0;
            if (sc.kind == W_CHILD) child.play(h);
            h.give();
        } else h.follow();
        const auto c0 = std::chrono::steady_clock::now();
        oc_step(1);
        const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
        R.costMs += ms; ++R.steps;
        if (ms > R.costMost) { R.costMost = ms; R.costMostT = get(OC_T); R.costMostGuard = guard(OC_GUARD_FLYING) > 0.5 ? 2 : guard(OC_GUARD_SILENT) < 0.5 ? 1 : 0; }
        const Seen s = seeNow();
        if (follow && s.valid > 0.5 && prev.valid > 0.5) {
            const double dp = std::fabs(s.pitch - prev.pitch), db = std::fabs(wrap180(s.bank - prev.bank));
            if (dp > R.stepPitch) { R.stepPitch = dp; R.stepPitchT = s.t; }
            if (db > R.stepBank) { R.stepBank = db; R.stepBankT = s.t; }
            R.stepThr = std::fmax(R.stepThr, std::fabs(s.thr - prev.thr));
            cueP.push_back(s.pitch); cueB.push_back(s.bank);
            if (cueP.size() > 50) {
                R.ratePitch = std::fmax(R.ratePitch, std::fabs(s.pitch - cueP[cueP.size() - 51]));
                R.rateBank = std::fmax(R.rateBank, std::fabs(wrap180(s.bank - cueB[cueB.size() - 51])));
            }
        } else { cueP.clear(); cueB.clear(); }
        prev = s;
        if (get(OC_ON_GROUND) < 0.5) R.maxG = std::fmax(R.maxG, get(OC_G));
        R.maxQ = std::fmax(R.maxQ, get(OC_QBAR));
        if (guard(OC_GUARD_SAVES) > lastSaves) {
            ++R.saves;
            if (follow && get(OC_T) > R.tFollow + 5) { ++R.savesFollowing; if (R.saveT < 0) { R.saveT = get(OC_T); R.saveAlt = get(OC_ALT); } }
            lastSaves = guard(OC_GUARD_SAVES);
        }
        if (dryAt < 0 && get(OC_PROP) <= 0.5) dryAt = get(OC_T);
        if (trace && i % 50 == 49)
            std::printf("%7.1f %s%s %-9s alt %7.2f km tas %5.0f vs %5.0f | pitch %6.1f cue %6.1f | bank %7.1f cue %7.1f | hdg %5.1f cue %5.1f | thr %.2f cue %.2f gear %d cue %.0f | stick %+.2f %+.2f %+.2f | "
                        "alpha %5.1f cue %5.1f lift bank cue %6.1f | prop %5.0f g %.2f q %5.0f law %.0f | to go %7.1f km cross %7.0f m glide %+6.0f m heat %3.0f kW\n", get(OC_T), follow ? "follow" : "wander",
                        guard(OC_GUARD_FLYING) > 0.5 ? " GUARD" : "", s.valid > 0.5 ? FDPH[(int)s.phase] : "SILENT", get(OC_ALT) / 1000, get(OC_TAS), get(OC_VS), get(OC_PITCH_DEG), s.pitch, get(OC_ROLL_DEG), s.bank,
                        get(OC_HDG_DEG), s.hdg, h.throttle, s.thr, h.gear, s.gear, h.pitch, h.roll, h.yaw, get(OC_ALPHA_DEG), get(OC_FD_ALPHA_DEG), get(OC_FD_LIFT_BANK_DEG), get(OC_PROP), get(OC_G), get(OC_QBAR),
                        get(OC_AIR_LAW), ret(OC_RET_RANGE) / 1000, ret(OC_RET_CROSS), ret(OC_RET_GLIDE_DEV), ret(OC_RET_HEAT) / 1000);
        if (get(OC_CRASHED) > 0.5 || ret(OC_RET_STOPPED) > 0.5 || get(OC_T) > tCap) break;
        if (get(OC_ON_GROUND) > 0.5 && get(OC_TAS) < 0.5 && ret(OC_RET_TOUCHED) > 0.5) { if (++rested > 1500) break; } else rested = 0;   // at rest half a minute, wherever
    }
    judgeLanding(R, h, dryAt);
    return R;
}

// The crew flown on from each moment kept: it must land as the crew's own flight did, or the flights that begin there are not the flight's.
void checkHome() {
    std::printf("the crew's own flight home: stopped at %.1f s, down %.1f m past the threshold, %.2f m off, sinking %.2f m/s, %.2f g at most, %.0f kg left\n", homeStop, homeTd[0], homeTd[1], homeTd[2],
                homeTd[3], homeProp);
    for (const Moment& m : moments) {
        oc::g = m.g; oc::hands = m.hands;
        while (ret(OC_RET_STOPPED) < 0.5 && get(OC_CRASHED) < 0.5 && get(OC_T) < 12000) oc_step(1);
        const bool same = get(OC_T) == homeStop && ret(OC_RET_TD_ALONG) == homeTd[0] && ret(OC_RET_TD_OFF) == homeTd[1] && ret(OC_RET_TD_SINK) == homeTd[2] && get(OC_PROP) == homeProp;
        std::printf("  flown on from %-30s (%7.1f s, %6.1f km up, %5.0f m/s): stopped at %.1f s, %.1f m past, %s\n", m.name, m.t, m.g.n ? oc::localOf(m.g).alt / 1000 : 0, oc::localOf(m.g).tas, get(OC_T),
                    ret(OC_RET_TD_ALONG), same ? "the same to the bit" : "NOT THE SAME");
    }
}

// ---- orbit to the Ring's hold point, and the hold point to docked ----------------------------------------------------------------------------------
// From the start points there are: the orbit (the crew's own, the Ring 25 km ahead) and the hold point off the hub's port. The person takes the craft,
// wanders or not, and follows the director. Arrived: at the hold point (within 30 m of it and slower than 1 m/s against the Ring), or docked.
std::vector<Scn> ringScenarios() {
    std::vector<Scn> v;
    v.push_back({OC_SCENE_ORBIT, 0, 0, W_NONE, IG_NONE});
    for (double D : {10.0, 40.0, 160.0}) v.push_back({OC_SCENE_ORBIT, 0, D, W_CHILD, IG_NONE});
    v.push_back({OC_SCENE_PORT, 0, 0, W_NONE, IG_NONE});
    v.push_back({OC_SCENE_PORT, 0, 10, W_CHILD, IG_NONE});
    return v;
}
std::string ringScnName(const Scn& s) {
    char b[112];
    const char* where = s.from == OC_SCENE_ORBIT ? "in orbit, the Ring 25 km ahead, to the hold point" : "at the hold point, to docked";
    if (s.kind == W_NONE) std::snprintf(b, sizeof b, "%s: follows", where);
    else std::snprintf(b, sizeof b, "%s: child for %.0f s", where, s.D);
    return b;
}
bool eight(int person) { return whoOf(person).thr == THR_KEYS && whoOf(person).delay != 1; }
// A start point chosen before any flight has begun leaves the guard's tables unmade (oc_scene as the process's first call, then oc_guard(1), is a wild read
// natively and a LOW_M that is no number in the WebAssembly): a flight is begun first, as the page begins one.
void noPrepare() { oc_reset(LAT, LON, HDG); }

Result flyRing(int number, bool trace) {
    static const std::vector<Scn> scns = ringScenarios();
    const Scn sc = scns[number / PEOPLE];
    Result R;
    R.number = number;
    Hand h;
    h.who = whoOf(number % PEOPLE);
    Child child((unsigned long long)number + 1);
    oc_scene(sc.from);
    oc_guard(1);
    oc_hands(h.who.calm ? OC_HANDS_CALM : OC_HANDS_FREE);
    oc_auto(OC_AUTO_OFF);
    if (sc.from == OC_SCENE_PORT) oc_sas(OC_SAS_HOLD);   // the hands on the craft itself: the hold on the port is a display of its own, and the director is not in it
    h.throttle = 0; h.gear = 0; h.brake = 0;
    const double t0 = get(OC_T), tBack = t0 + sc.D, tCap = tBack + 3000;
    double least = 1e30, leastAt = 0, burnt = get(OC_PROP), thrustAsked = 0, range0 = get(OC_PORT_RANGE);
    bool following = false, there = false;
    for (long i = 0;; ++i) {
        const double t = get(OC_T);
        const bool follow = t + 1e-9 >= tBack;
        if (follow && !following) { following = true; h.wake(); h.pitch = h.roll = h.yaw = 0; R.tFollow = t; R.offKm = std::fabs(get(OC_PORT_RANGE) - range0) / 1000; R.altAt = get(OC_ALT); R.tasAt = get(OC_TAS); }
        if (!follow) { h.look(); child.play(h); h.give(); } else h.follow();
        const auto c0 = std::chrono::steady_clock::now();
        oc_step(1);
        const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
        R.costMs += ms; ++R.steps;
        if (ms > R.costMost) { R.costMost = ms; R.costMostT = get(OC_T); R.costMostGuard = guard(OC_GUARD_FLYING) > 0.5 ? 2 : guard(OC_GUARD_SILENT) < 0.5 ? 1 : 0; }
        const double vrel = std::sqrt(get(OC_VREL_E) * get(OC_VREL_E) + get(OC_VREL_N) * get(OC_VREL_N) + get(OC_VREL_U) * get(OC_VREL_U));
        if (follow && get(OC_PORT_RANGE) < least) { least = get(OC_PORT_RANGE); leastAt = get(OC_T); }
        if (follow && get(OC_FD_VALID) > 0.5) thrustAsked = std::fmax(thrustAsked, get(OC_FD_THROTTLE));
        if (follow && R.silentFrom < 0 && get(OC_FD_VALID) < 0.5) { R.silentFrom = get(OC_T); R.saveAlt = get(OC_RING_RANGE); }
        if (guard(OC_GUARD_SAVES) > R.saves) { R.saves = (int)guard(OC_GUARD_SAVES); if (follow) ++R.savesFollowing; }
        if (trace && i % 250 == 249)
            std::printf("%7.1f %s%s %-7s | the hold point %9.1f m, the Ring %9.1f m at %7.2f m/s (closing %+.2f) | pitch %6.1f cue %6.1f | hdg %5.1f cue %5.1f | bank %6.1f cue %6.1f | thr %.2f cue %.2f | "
                        "stick %+.2f %+.2f %+.2f | prop %.0f | %.0f x %.0f km\n", get(OC_T), follow ? "follow" : "wander", guard(OC_GUARD_FLYING) > 0.5 ? " GUARD" : "",
                        get(OC_FD_VALID) > 0.5 ? FDPH[(int)get(OC_FD_PHASE)] : "SILENT", get(OC_PORT_RANGE), get(OC_RING_RANGE), vrel, -get(OC_RING_RATE), get(OC_PITCH_DEG), get(OC_FD_PITCH_DEG), get(OC_HDG_DEG),
                        get(OC_FD_HDG_DEG), get(OC_ROLL_DEG), get(OC_FD_BANK_DEG), h.throttle, get(OC_FD_THROTTLE), h.pitch, h.roll, h.yaw, get(OC_PROP), std::fmin(get(OC_APO), 9.9e9) / 1000, get(OC_PERI) / 1000);
        there = sc.from == OC_SCENE_ORBIT ? get(OC_PORT_RANGE) < 30 && vrel < 1 : oc_dock_out()[OC_DOCK_DOCKED] > 0.5;
        if (get(OC_CRASHED) > 0.5 || (follow && there) || get(OC_T) > tCap) break;
    }
    R.tEnd = get(OC_T); R.apo = get(OC_APO); R.peri = get(OC_PERI); R.inc = get(OC_INC_DEG); R.prop = get(OC_PROP); R.ringKm = get(OC_RING_RANGE) / 1000;
    R.vrel = std::sqrt(get(OC_VREL_E) * get(OC_VREL_E) + get(OC_VREL_N) * get(OC_VREL_N) + get(OC_VREL_U) * get(OC_VREL_U));
    R.faithful = h.judged ? 100.0 * h.faithful / h.judged : 0;
    R.silentS = h.silent * OC_DT;
    R.arrived = R.soft = R.atRing = there && get(OC_CRASHED) < 0.5;
    (void)burnt;
    char b[200];
    std::snprintf(b, sizeof b, "%s; nearest the hold point %.0f m at %.0f s, then %.0f m off, the Ring %.1f km off at %.1f m/s", get(OC_FD_VALID) > 0.5 ? FDPH[(int)get(OC_FD_PHASE)] : "silent", least, leastAt,
                  get(OC_PORT_RANGE), get(OC_RING_RANGE) / 1000, R.vrel);
    R.where = b;
    if (R.arrived) R.mark = 'A';
    else if (get(OC_CRASHED) > 0.5) { R.mark = 'x'; R.cause = "wrecked"; }
    else if (R.silentFrom >= 0 && R.silentS > 5) {
        R.mark = 's';
        std::snprintf(b, sizeof b, "silence: nothing said from %.0f s, %.1f km from the Ring's centre", R.silentFrom, R.saveAlt / 1000);
        R.cause = b;
    } else if (thrustAsked <= 0) { R.mark = 'n'; R.cause = "no way given: the cue is an attitude, the throttle shut, all the way"; }
    else { R.mark = '?'; R.cause = "never there"; }
    return R;
}

// ---- off the runway, and round to land again -----------------------------------------------------------------------------------------------------------
// The director follows the crew to orbit unless a flight home is under way (README, "The flight director": What is weak), so a person who is in the air
// near the field and means to land has two things they can do. Follow it as it is: the first rows. Or call the crew home (R: oc_auto(OC_AUTO_RETURN)) and
// take the craft back two seconds later, which leaves the flight home's guidance in the director: the rest. From the runway after following the climb for
// a while; from over Dallas (the aerobatics' start point); from the long final (its start point). Judged as the flight home is.
struct RoundScn { const char* name; int scene; double climb; int home; double D; };
const RoundScn ROUNDS[] = {
    {"off 17C, the climb followed 60 s; then only the director", OC_SCENE_RUNWAY, 60, 0, 0},
    {"over Dallas; only the director", OC_SCENE_AEROBATICS, 0, 0, 0},
    {"on the long final; only the director", OC_SCENE_FINAL, 0, 0, 0},
    {"off 17C, the climb followed 60 s; the crew called home, taken back after 2 s", OC_SCENE_RUNWAY, 60, 1, 0},
    {"off 17C, the climb followed 120 s; called home, taken back", OC_SCENE_RUNWAY, 120, 1, 0},
    {"off 17C, the climb followed 200 s; called home, taken back", OC_SCENE_RUNWAY, 200, 1, 0},
    {"over Dallas; called home, taken back", OC_SCENE_AEROBATICS, 0, 1, 0},
    {"over Dallas; a child for 20 s; called home, taken back", OC_SCENE_AEROBATICS, 0, 1, 20},
    {"over Dallas; a child for 60 s; called home, taken back", OC_SCENE_AEROBATICS, 0, 1, 60},
    {"on the long final; called home, taken back", OC_SCENE_FINAL, 0, 1, 0},
    {"on the long final; a child for 10 s; called home, taken back", OC_SCENE_FINAL, 0, 1, 10},
    {"on the long final; a child for 30 s; called home, taken back", OC_SCENE_FINAL, 0, 1, 30},
};
std::vector<Scn> roundScenarios() {
    std::vector<Scn> v;
    for (size_t i = 0; i < sizeof ROUNDS / sizeof ROUNDS[0]; ++i) v.push_back({(int)i, (double)i, ROUNDS[i].D, ROUNDS[i].D > 0 ? W_CHILD : W_NONE, IG_NONE});
    return v;
}
std::string roundScnName(const Scn& s) { return ROUNDS[s.from].name; }

Result flyRound(int number, bool trace) {
    const RoundScn& sc = ROUNDS[number / PEOPLE];
    Result R;
    R.number = number;
    Hand h;
    h.who = whoOf(number % PEOPLE);
    Child child((unsigned long long)number + 1);
    oc_scene(sc.scene);
    oc_guard(1);
    oc_hands(h.who.calm ? OC_HANDS_CALM : OC_HANDS_FREE);
    oc_auto(OC_AUTO_OFF);
    h.throttle = get(OC_THROTTLE); h.gear = get(OC_GEAR) > 0.5; h.brake = sc.scene == OC_SCENE_RUNWAY ? 1 : 0;
    const double t0 = get(OC_T), tChild = t0 + sc.climb, tCall = tChild + sc.D, tBack = tCall + (sc.home ? 2 : 0), tCap = tBack + 3000;
    double dryAt = -1, lastSaves = 0;
    bool called = false, back = !sc.home;
    long rested = 0;
    for (long i = 0;; ++i) {
        const double t = get(OC_T);
        if (sc.home && !called && t + 1e-9 >= tCall) { called = true; oc_auto(OC_AUTO_RETURN); R.rollAt = get(OC_AUTO); }
        if (called && !back && t + 1e-9 >= tBack) { back = true; oc_auto(OC_AUTO_OFF); h.throttle = get(OC_THROTTLE); h.gear = get(OC_GEAR) > 0.5; h.wake(); R.tFollow = t; R.altAt = get(OC_ALT); R.tasAt = get(OC_TAS); }
        const bool wander = t + 1e-9 >= tChild && t + 1e-9 < tCall, crew = called && !back;
        if (crew) h.look();
        else if (wander) { h.look(); child.play(h); h.give(); }
        else h.follow();
        const auto c0 = std::chrono::steady_clock::now();
        oc_step(1);
        const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
        R.costMs += ms; ++R.steps;
        if (ms > R.costMost) { R.costMost = ms; R.costMostT = get(OC_T); R.costMostGuard = guard(OC_GUARD_FLYING) > 0.5 ? 2 : guard(OC_GUARD_SILENT) < 0.5 ? 1 : 0; }
        if (get(OC_ON_GROUND) < 0.5) R.maxG = std::fmax(R.maxG, get(OC_G));
        R.maxQ = std::fmax(R.maxQ, get(OC_QBAR));
        if (guard(OC_GUARD_SAVES) > lastSaves) {
            ++R.saves;
            if (back && !wander && get(OC_T) > R.tFollow + 5) { ++R.savesFollowing; if (R.saveT < 0) { R.saveT = get(OC_T); R.saveAlt = get(OC_ALT); } }
            lastSaves = guard(OC_GUARD_SAVES);
        }
        if (dryAt < 0 && get(OC_PROP) <= 0.5) dryAt = get(OC_T);
        if (trace && i % 50 == 49)
            std::printf("%7.1f %s%s %-9s alt %7.0f m tas %5.0f vs %5.0f | pitch %6.1f cue %6.1f | bank %7.1f cue %7.1f | hdg %5.1f | thr %.2f cue %.2f gear %d cue %.0f | stick %+.2f %+.2f | prop %5.0f g %.2f | "
                        "to go %6.1f km cross %7.0f m glide %+6.0f m\n", get(OC_T), crew ? "crew  " : wander ? "wander" : "follow", guard(OC_GUARD_FLYING) > 0.5 ? " GUARD" : "",
                        get(OC_FD_VALID) > 0.5 ? FDPH[(int)get(OC_FD_PHASE)] : "SILENT", get(OC_ALT), get(OC_TAS), get(OC_VS), get(OC_PITCH_DEG), get(OC_FD_PITCH_DEG), get(OC_ROLL_DEG), get(OC_FD_BANK_DEG), get(OC_HDG_DEG),
                        h.throttle, get(OC_FD_THROTTLE), h.gear, get(OC_FD_GEAR), h.pitch, h.roll, get(OC_PROP), get(OC_G), ret(OC_RET_RANGE) / 1000, ret(OC_RET_CROSS), ret(OC_RET_GLIDE_DEV));
        if (get(OC_CRASHED) > 0.5 || ret(OC_RET_STOPPED) > 0.5 || get(OC_T) > tCap) break;
        if (!sc.home && get(OC_ALT) > 30000) break;   // on its way to orbit: not round to the runway
        if (get(OC_ON_GROUND) > 0.5 && get(OC_TAS) < 0.5 && ret(OC_RET_TOUCHED) > 0.5) { if (++rested > 1500) break; } else rested = 0;
    }
    const bool climbedAway = !sc.home && get(OC_ALT) > 30000;
    judgeLanding(R, h, dryAt, false);
    if (climbedAway) { R.mark = R.faithful >= 90 ? 'L' : 'c'; R.cause = std::string(R.faithful >= 90 ? "LED WRONG: " : "") + "the cues are the climb to orbit's: 30 km up and climbing"; }
    else if (sc.home && R.rollAt != OC_AUTO_RETURN && !R.arrived) R.cause += " (the crew refused the call home)";
    return R;
}

// ---- the hub to a pad inside the open Ring -------------------------------------------------------------------------------------------------------------
// The autoland's way, by hand. The crew's autoland is asked for from the orbit's start point with the Ring open, and flies out from the hold point into the
// wheel, to the fix and down; its flight is kept at nine moments, and the person takes it at one. Until the fix they follow the director (attitude and
// throttle: OC_FD_PH_AL_CAPTURE). When it says the final they do what the page tells a person there: the deck's hold (OC_SAS_DECK), and the velocity the
// path wants (OC_AL_FD_*), looked at five times a second, the stick and the lever moved toward it as test_autoland.cpp's hand moves them
// (flown_by_hand_on_the_cues), a reaction time late. Arrived: the deck's own verdict, landed on a pad.
double al(int i) { return oc_autoland_out()[i]; }
double dk(int i) { return oc_deck_out()[i]; }
std::vector<Moment> padMoments;
Moment padHold{"", 0, {}, {}};
double padLand = 0, padProp = 0, padSink = 0, padOff = 0;
const char* const PAD_MOMENTS[] = {"the burn out into the wheel begun 5 s", "the coast begun 20 s", "half way to the fix", "30 s before the fix", "2 s past the fix", "14 s past the fix",
                                   "26 s past the fix", "38 s past the fix", "50 s past the fix"};
const int N_PAD = 9;
enum { PAD_NO_HOLD = 7 };   // Scn.ignore: the deck's hold never pressed, the director's attitude and throttle followed all the way down
void toOrbitOpen() {
    oc_reset(LAT, LON, HDG);
    oc_guard(1);
    while (get(OC_PHASE) != OC_PH_ORBIT) oc_step(50);
    oc_step(2000);
    oc_world(OC_WORLD_OPEN);
}
void preparePad() {
    double begun[16] = {0};
    std::vector<double> at;
    for (int pass = 0; pass < 2; ++pass) {
        toOrbitOpen();
        oc_auto(OC_AUTO_AUTOLAND);
        if (pass) {
            const double d = begun[OC_AL_PH_DEPART], c = begun[OC_AL_PH_CAPTURE], f = begun[OC_AL_PH_FINAL];
            at = {d + 5, c + 20, (c + f) / 2, f - 30, f + 2, f + 14, f + 26, f + 38, f + 50};
        }
        size_t k = 0;
        int last = -1;
        long down = 0;
        while (get(OC_CRASHED) < 0.5 && get(OC_T) < 6000 && down < 200) {
            const int ph = (int)al(OC_AL_PHASE);
            if (!pass && ph != last && ph < 16) { if (begun[ph] == 0) begun[ph] = get(OC_T); last = ph; }
            if (pass && k < at.size() && get(OC_T) + 1e-9 >= at[k]) { padMoments.push_back({PAD_MOMENTS[k], get(OC_T), oc::g, oc::hands}); ++k; }
            oc_step(1);
            down = dk(OC_DECK_ON_DECK) > 0.5 ? down + 1 : 0;
        }
    }
    padLand = get(OC_T); padProp = get(OC_PROP); padSink = dk(OC_DECK_TD_SINK); padOff = dk(OC_DECK_TD_OFF);
    // and the hold point with the Ring open, the autoland never asked for
    toOrbitOpen();
    oc_auto(OC_AUTO_APPROACH);
    while ((get(OC_PORT_RANGE) > 5 || get(OC_T) < 1600) && get(OC_T) < 6000) oc_step(50);
    padHold = {"at the hold point, the Ring open, the autoland never asked for", get(OC_T), oc::g, oc::hands};
}
std::vector<Scn> padScenarios() {
    std::vector<Scn> v;
    for (int m = 0; m < N_PAD; ++m) v.push_back({1, (double)m, 0, W_NONE, IG_NONE});
    for (int m = 0; m < N_PAD; ++m)
        for (int kind : {W_LETGO, W_CHILD})
            for (double D : {5.0, 15.0}) v.push_back({1, (double)m, D, kind, IG_NONE});
    v.push_back({1, 3, 0, W_NONE, PAD_NO_HOLD});
    v.push_back({1, 4, 0, W_NONE, PAD_NO_HOLD});
    v.push_back({2, 0, 0, W_NONE, IG_NONE});
    return v;
}
std::string padScnName(const Scn& s) {
    char b[128];
    if (s.from == 2) std::snprintf(b, sizeof b, "at the hold point, the Ring open, the autoland never asked for");
    else if (s.ignore == PAD_NO_HOLD) std::snprintf(b, sizeof b, "taken %s; never the deck's hold: the attitude and throttle cues only", PAD_MOMENTS[(int)s.T]);
    else if (s.kind == W_NONE) std::snprintf(b, sizeof b, "taken %s", PAD_MOMENTS[(int)s.T]);
    else std::snprintf(b, sizeof b, "%s: %s for %.0f s", PAD_MOMENTS[(int)s.T], KIND[s.kind], s.D);
    return b;
}
bool padFlies(int person) { return person < 3; }   // a stick, 0.3, 0.6 and 1.0 s late: at the Ring free hands are the calm ones, and the lever is the hover's

Result flyPad(int number, bool trace) {
    static const std::vector<Scn> scns = padScenarios();
    const Scn sc = scns[number / PEOPLE];
    const Moment& m = sc.from == 2 ? padHold : padMoments[(int)sc.T];
    Result R;
    R.number = number;
    Hand h;
    h.who = whoOf(number % PEOPLE);
    Child child((unsigned long long)number + 1);
    oc::g = m.g;
    oc::hands = m.hands;
    oc_hands(OC_HANDS_FREE);
    oc_auto(OC_AUTO_OFF);
    h.throttle = get(OC_THROTTLE); h.gear = get(OC_GEAR) > 0.5; h.brake = 0;
    h.byTheView = true;
    const double t0 = m.t, tBack = t0 + (sc.kind == W_NONE ? 0 : sc.D), tCap = padLand + 400;
    const int delay = h.delaySteps();
    struct Cue { double valid, along, across, vertical, vAlong, vAcross; };
    std::vector<Cue> cues;
    bool following = false, deck = (int)get(OC_SAS) == OC_SAS_DECK;
    long down = 0, blind = 0, looked = 0;
    double stick = 0, side = 0, lever = 0.5, lastSaves = guard(OC_GUARD_SAVES), offPath = 0, pushAsked = 0, quietAt = -1, quietRange = 0, quietUp = 0;
    for (long i = 0;; ++i) {
        const double t = get(OC_T);
        const bool follow = t + 1e-9 >= tBack;
        if (follow && !following) { following = true; h.wake(); R.tFollow = t; R.altAt = dk(OC_DECK_HEIGHT); R.tasAt = al(OC_AL_SPEED); R.offKm = al(OC_AL_GS_M) / 1000; R.offMs = al(OC_AL_LOC_M); }
        cues.push_back({al(OC_AL_FD_VALID), al(OC_AL_FD_ALONG), al(OC_AL_FD_ACROSS), al(OC_AL_FD_VERTICAL), dk(OC_DECK_ALONG), dk(OC_DECK_ACROSS)});
        if (!follow) {
            h.look();
            if (sc.kind == W_LETGO) h.pitch = h.roll = h.yaw = 0;
            if (sc.kind == W_CHILD) child.play(h);
            h.give();
        } else {
            // the deck's hold, once the director says the path has begun (or straight away, where the autoland was already on it)
            if (!deck && sc.ignore != PAD_NO_HOLD && ((get(OC_FD_VALID) > 0.5 && get(OC_FD_PHASE) >= OC_FD_PH_AL_FINAL) || (get(OC_FD_VALID) < 0.5 && al(OC_AL_FD_VALID) > 0.5))) {
                deck = true;
                oc_sas(OC_SAS_DECK);
                lever = 0.5; stick = side = 0;
            }
            if (!deck) h.follow();
            else {
                h.look();
                if (i % 10 == 0) {   // a look, five times a second, at what the display showed a reaction time ago
                    const Cue& c = cues[cues.size() > (size_t)delay ? cues.size() - 1 - delay : 0];
                    ++looked;
                    if (c.valid < 0.5) { ++blind; stick = side = 0; lever = 0.5; if (R.silentFrom < 0) R.silentFrom = t; }
                    else {
                        const double slow = c.along - c.vAlong, climb = clampd(c.vertical, -7, 7), aside = c.across - c.vAcross;
                        stick = slow > 0 ? clampd(0.12 * slow, 0, 0.85) : clampd(0.5 * slow, -1, 0);
                        side = clampd(-0.1 * aside, -0.5, 0.5);
                        lever = std::fabs(climb) < 0.05 ? 0.5 : 0.5 + 0.5 * (std::copysign(0.12, climb) + climb / 8 * 0.88);
                    }
                }
                h.pitch = stick; h.roll = side; h.yaw = 0; h.throttle = lever; h.gear = 1;
                h.give();
                if (al(OC_AL_TO_GO) > 5 && t > R.tFollow + 15) offPath = std::fmax(offPath, std::fabs(al(OC_AL_GS_M)));
            }
        }
        const auto c0 = std::chrono::steady_clock::now();
        oc_step(1);
        const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
        R.costMs += ms; ++R.steps;
        if (ms > R.costMost) { R.costMost = ms; R.costMostT = get(OC_T); R.costMostGuard = guard(OC_GUARD_FLYING) > 0.5 ? 2 : guard(OC_GUARD_SILENT) < 0.5 ? 1 : 0; }
        R.maxG = std::fmax(R.maxG, get(OC_G));
        if (follow && !deck && get(OC_FD_VALID) > 0.5 && get(OC_FD_PHASE) == OC_FD_PH_AL_CAPTURE && R.savesFollowing == 0) pushAsked = std::fmax(pushAsked, get(OC_FD_THROTTLE));
        if (follow && quietAt < 0 && get(OC_FD_VALID) < 0.5 && al(OC_AL_FD_VALID) < 0.5) { quietAt = get(OC_T); quietRange = get(OC_RING_RANGE); quietUp = dk(OC_DECK_HEIGHT); }
        if (guard(OC_GUARD_SAVES) > lastSaves) {
            ++R.saves;
            if (follow && get(OC_T) > R.tFollow + 5) { ++R.savesFollowing; if (R.saveT < 0) { R.saveT = get(OC_T); R.saveAlt = dk(OC_DECK_HEIGHT); } }
            lastSaves = guard(OC_GUARD_SAVES);
        }
        if (trace && i % 50 == 49)
            std::printf("%7.1f %s%s %-10s %s | to go %7.0f m, %6.1f m up, %+6.1f m off the path, %+6.1f m aside | along %6.1f cue %6.1f | sink %5.1f cue %5.1f | across %5.1f cue %5.1f | pitch %6.1f cue %6.1f | "
                        "thr %.3f cue %.3f | stick %+.2f %+.2f %+.2f lever %.3f | pull %.2f g | prop %.0f | the hub %.0f m\n", get(OC_T), follow ? "follow" : "wander", guard(OC_GUARD_FLYING) > 0.5 ? " GUARD" : "",
                        get(OC_FD_VALID) > 0.5 ? FDPH[(int)get(OC_FD_PHASE)] : al(OC_AL_FD_VALID) > 0.5 ? "the path" : "SILENT", deck ? "deck hold" : "         ", al(OC_AL_TO_GO), dk(OC_DECK_HEIGHT), al(OC_AL_GS_M),
                        al(OC_AL_LOC_M), -dk(OC_DECK_ALONG), -al(OC_AL_FD_ALONG), -dk(OC_DECK_VERTICAL), -al(OC_AL_FD_VERTICAL), dk(OC_DECK_ACROSS), al(OC_AL_FD_ACROSS), get(OC_PITCH_DEG), get(OC_FD_PITCH_DEG),
                        get(OC_THROTTLE), get(OC_FD_THROTTLE), h.pitch, h.roll, h.yaw, h.throttle, al(OC_AL_PULL), get(OC_PROP), get(OC_RING_RANGE));
        down = dk(OC_DECK_ON_DECK) > 0.5 ? down + 1 : 0;
        if (get(OC_CRASHED) > 0.5 || down >= 200 || get(OC_T) > tCap) break;
    }
    R.tEnd = get(OC_T); R.prop = get(OC_PROP); R.ringKm = get(OC_RING_RANGE) / 1000;
    R.faithful = h.judged ? 100.0 * h.faithful / h.judged : 0;
    R.silentS = h.silent * OC_DT + blind * 0.2;
    if (R.silentFrom < 0) R.silentFrom = h.silentFrom;
    const bool crashed = get(OC_CRASHED) > 0.5, on = dk(OC_DECK_ON_DECK) > 0.5;
    const int verdict = (int)dk(OC_DECK_TD_VERDICT);
    R.soft = !crashed && on;
    R.arrived = R.atRing = R.soft && verdict == OC_DECK_V_LANDED;
    R.apo = dk(OC_DECK_TD_OFF); R.peri = dk(OC_DECK_TD_SINK); R.inc = offPath;
    char b[200];
    std::snprintf(b, sizeof b, "%s%s; %.0f m to go, %.0f m up, %.1f m/s; the worst off the path after 15 s %.1f m", get(OC_FD_VALID) > 0.5 ? FDPH[(int)get(OC_FD_PHASE)] : al(OC_AL_FD_VALID) > 0.5 ? "the path" : "silent",
                  deck ? " (deck hold)" : "", al(OC_AL_TO_GO), dk(OC_DECK_HEIGHT), al(OC_AL_SPEED), offPath);
    R.where = b;
    static const char* const VERDICT[] = {"none", "landed", "crashed", "firm", "drifting", "tilted", "off the pad"};
    static const char* const HIT[] = {"nothing", "the hull", "the roof", "a rim wall", "a spoke", "the hub", "the port", "the floor", "a bulkhead", "a radiator", "the mast", "a yoke"};
    const bool true_ = deck ? blind * 10 < looked : R.faithful >= 90;
    if (R.arrived) R.mark = 'A';
    else if (R.soft) {
        R.mark = 'b';
        std::snprintf(b, sizeof b, "down on the deck, %s: %.2f m/s, %.1f m from the pad's centre", verdict >= 0 && verdict < 7 ? VERDICT[verdict] : "?", dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_OFF));
        R.cause = b;
    } else if (crashed) {
        const int hit = (int)oc_dock_out()[OC_DOCK_HIT];
        R.mark = true_ && sc.kind == W_NONE ? 'L' : 'x';
        R.cause = std::string(R.mark == 'L' ? "LED WRONG: " : "") + "wrecked on " + (hit >= 0 && hit < 12 ? HIT[hit] : "the Ring");
    } else if (!deck && R.savesFollowing > 0 && sc.from != 2 && sc.ignore != PAD_NO_HOLD) {
        // the capture followed, and the guard had the craft before the fix: what the throttle cue had asked for by then
        R.mark = R.faithful >= 90 && sc.kind == W_NONE ? 'L' : 'g';
        std::snprintf(b, sizeof b, "%sthe push to the fix not asked for (the throttle cue %.2f at the most); the guard took it %.0f m over the floor at %.0f s; nothing said from %.0f s", R.mark == 'L' ? "LED WRONG: " : "",
                      pushAsked, R.saveAlt, R.saveT, quietAt);
        R.cause = b;
    } else if (R.silentS > 5 || quietAt >= 0) {
        R.mark = 's';
        std::snprintf(b, sizeof b, "silence: nothing said from %.0f s, %.0f m from the Ring's centre and %.0f m over its floor", quietAt, quietRange, quietUp);
        R.cause = b;
    } else { R.mark = true_ ? 'L' : '?'; R.cause = true_ ? "LED WRONG: never down" : "never down"; }
    return R;
}

// The autoland's own flight from the coast on, a line every two seconds: what the person's flight is to be held against.
void checkPad() {
    const Moment& m = padMoments[1];
    oc::g = m.g; oc::hands = m.hands;
    long down = 0;
    for (long i = 0; get(OC_CRASHED) < 0.5 && down < 200 && get(OC_T) < 6000; ++i) {
        if (i % 100 == 0)
            std::printf("%7.1f the autoland, phase %.0f | to go %7.0f m, %7.1f m up, along %6.1f m/s, sink %6.1f m/s | pitch %6.1f | thr %.2f | pull %.2f g | prop %.0f | the guard %s\n", get(OC_T), al(OC_AL_PHASE),
                        al(OC_AL_TO_GO), dk(OC_DECK_HEIGHT), -dk(OC_DECK_ALONG), -dk(OC_DECK_VERTICAL), get(OC_PITCH_DEG), get(OC_THROTTLE), al(OC_AL_PULL), get(OC_PROP),
                        guard(OC_GUARD_FLYING) > 0.5 ? "FLYING" : guard(OC_GUARD_SILENT) > 0.5 ? "not watching" : "watching");
        oc_step(1);
        down = dk(OC_DECK_ON_DECK) > 0.5 ? down + 1 : 0;
    }
    std::printf("the autoland's own: down at %.1f s, verdict %.0f, %.2f m/s, %.2f m from the pad's centre, %.0f kg left\n", dk(OC_DECK_TD_T), dk(OC_DECK_TD_VERDICT), dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_OFF), get(OC_PROP));
}

// ---- lines, and the table ----------------------------------------------------------------------------------------------------------------------
std::string lineOf(const Result& r) {
    char b[1024];
    std::snprintf(b, sizeof b, "%d\t%d\t%d\t%s\t%s\t%.1f\t%.1f\t%.1f\t%.3f\t%.0f\t%.1f\t%.1f\t%.2f\t%.1f\t%.1f\t%.0f\t%.0f\t%.1f\t%.1f\t%.1f\t%d\t%d\t%.1f\t%.0f\t%.2f\t%.0f\t%.0f\t%.2f\t%.2f\t%.1f\t%.1f"
                  "\t%.2f\t%.2f\t%.3f\t%.1f\t%.1f\t%.1f\t%.1f\t%.4f\t%.2f\t%ld\t%.1f\t%d\t%c\t%d",
                  r.number, r.arrived, r.atRing, r.cause.c_str(), r.where.c_str(), r.tEnd, r.apo / 1000, r.peri / 1000, r.inc, r.prop, r.ringKm, r.vrel, r.offKm, r.offMs, r.offDeg, r.altAt, r.tasAt,
                  r.pitchAt, r.rollAt, r.tFollow, r.saves, r.savesFollowing, r.saveT, r.saveAlt, r.maxG, r.maxQ, r.faithful, r.meanPitch, r.meanBank, r.silentS, r.silentFrom, r.stepPitch,
                  r.stepBank, r.stepThr, r.ratePitch, r.rateBank, r.stepPitchT, r.stepBankT, r.steps ? r.costMs / r.steps : 0, r.costMost, r.steps, r.costMostT, r.costMostGuard, r.mark == ' ' ? '-' : r.mark, r.soft);
    return b;
}
const char* const HEADER = "number\tarrived\tat_ring\tcause\twhere\tt_end\tapo_km\tperi_km\tinc\tprop\tring_km\tvrel\toff_km\toff_ms\toff_deg\talt_at\ttas_at\tpitch_at\troll_at\tt_follow\tsaves"
                           "\tsaves_following\tsave_t\tsave_alt\tmax_g\tmax_q\tfaithful\tmean_pitch\tmean_bank\tsilent_s\tsilent_from\tstep_pitch\tstep_bank\tstep_thr\trate_pitch\trate_bank"
                           "\tstep_pitch_t\tstep_bank_t\tcost_ms\tcost_most\tsteps\tcost_most_t\tcost_most_guard\tmark\tsoft";

std::vector<std::string> split(const std::string& s) {
    std::vector<std::string> v;
    size_t a = 0;
    for (;;) { const size_t b = s.find('\t', a); v.push_back(s.substr(a, b == std::string::npos ? b : b - a)); if (b == std::string::npos) break; a = b + 1; }
    return v;
}
Result parse(const std::string& line) {
    const std::vector<std::string> f = split(line);
    Result r;
    if (f.size() < 41) return r;
    auto d = [&](int i) { return std::atof(f[i].c_str()); };
    r.number = (int)d(0); r.arrived = (int)d(1); r.atRing = (int)d(2); r.cause = f[3]; r.where = f[4]; r.tEnd = d(5); r.apo = d(6) * 1000; r.peri = d(7) * 1000; r.inc = d(8); r.prop = d(9);
    r.ringKm = d(10); r.vrel = d(11); r.offKm = d(12); r.offMs = d(13); r.offDeg = d(14); r.altAt = d(15); r.tasAt = d(16); r.pitchAt = d(17); r.rollAt = d(18); r.tFollow = d(19);
    r.saves = (int)d(20); r.savesFollowing = (int)d(21); r.saveT = d(22); r.saveAlt = d(23); r.maxG = d(24); r.maxQ = d(25); r.faithful = d(26); r.meanPitch = d(27); r.meanBank = d(28);
    r.silentS = d(29); r.silentFrom = d(30); r.stepPitch = d(31); r.stepBank = d(32); r.stepThr = d(33); r.ratePitch = d(34); r.rateBank = d(35); r.stepPitchT = d(36); r.stepBankT = d(37);
    r.costMs = d(38); r.costMost = d(39); r.steps = (long)d(40); r.costMs *= r.steps;
    if (f.size() > 42) { r.costMostT = d(41); r.costMostGuard = (int)d(42); }
    if (f.size() > 44) { r.mark = f[43].empty() ? ' ' : f[43][0]; r.soft = (int)d(44); }
    else {   // a line of the climb's from before the letters were kept
        r.soft = r.arrived || r.cause.find("said orbit: one") != std::string::npos;
        r.mark = r.atRing ? 'R' : r.arrived ? 'o' : r.cause.find("said orbit: one") != std::string::npos ? (r.cause.rfind("LED WRONG", 0) == 0 ? 'N' : 'n') : r.cause.rfind("LED WRONG", 0) == 0 ? 'L' :
                 r.cause.find("dry") != std::string::npos ? 'd' : r.cause.find("wrecked") != std::string::npos ? 'x' : r.cause.find("it is none") != std::string::npos ? 'w' : r.cause == "silence" ? 's' : '?';
    }
    return r;
}

void tableClimb(const std::vector<Result>& all) {
    const std::vector<Scn> scns = climbScenarios();
    std::map<int, const Result*> by;
    for (const Result& r : all) by[r.number] = &r;
    int arrived = 0, ring = 0, saves = 0;
    double cost = 0, most = 0; long steps = 0, costliest = -1;
    for (const Result& r : all) { arrived += r.arrived; ring += r.atRing; saves += r.savesFollowing > 0; cost += r.costMs; steps += r.steps; if (r.costMost > most) { most = r.costMost; costliest = r.number; } }
    std::printf("THE RUNWAY TO ORBIT: %zu flights; in the Ring's orbit (both ends within 10 km of 500, the plane within 0.3 deg) %d; of those with the Ring within the docking crew's reach "
                "(50 km, 50 m/s) %d\n", all.size(), arrived, ring);
    std::printf("the crew's own: engine off at %.1f s, %.0f kg left\n\n", crewCut, crewProp);

    // the people who follow from the start, take it from the crew, or never follow one cue
    std::printf("%-34s", "");
    for (int p = 0; p < PEOPLE; ++p) std::printf("%s", p % 12 == 0 ? (p ? " | calm: " : " free: ") : p % 3 == 0 ? " " : "");
    std::printf("   (each mark a person: delay 0.3, 0.6, 1.0 s; stick lever, keys lever, stick slam, keys slam;  R the Ring in reach, o the orbit only, else why not)\n");
    auto mark = [](const Result* r) {
        if (!r) return ' ';
        if (r->atRing) return 'R';
        if (r->arrived) return 'o';
        if (r->cause.find("said orbit: one") != std::string::npos) return r->cause.rfind("LED WRONG", 0) == 0 ? 'N' : 'n';
        if (r->cause.rfind("LED WRONG", 0) == 0) return 'L';
        if (r->cause.find("dry") != std::string::npos) return 'd';
        if (r->cause.find("wrecked") != std::string::npos) return 'x';
        if (r->cause.find("it is none") != std::string::npos) return 'w';
        if (r->cause.find("said orbit") != std::string::npos) return 'n';
        if (r->cause == "silence") return 's';
        return '?';
    };
    auto row = [&](int si) {
        std::string m;
        for (int p = 0; p < PEOPLE; ++p) { if (p % 12 == 0) m += p ? " | " : " "; else if (p % 3 == 0) m += ' '; m += mark(by.count(si * PEOPLE + p) ? by[si * PEOPLE + p] : nullptr); }
        return m;
    };
    for (size_t si = 0; si < scns.size(); ++si)
        if (scns[si].kind == W_NONE) std::printf("%-34s%s   #%zu..\n", scnName(scns[si]).c_str(), row((int)si).c_str(), si * PEOPLE);
    std::printf("  n the director said orbit, and it is one (over 150 km), not the Ring's; N the same, the cues followed faithfully  w it said orbit, and it is none  L led wrong otherwise (followed faithfully, and failed)\n"
                "  d the tank dry  x wrecked  s silence  ? could not follow\n\n");

    // the wanderers: for each moment and way of wandering, how many come back from how long a wander, and how far off they then were
    std::printf("THE ENVELOPE. For each moment the wandering begins and each way of it, by the seconds wandered (5 10 20 40 80 160): how many of the 24 people then reach the Ring's orbit,\n"
                "and how many an orbit at all (its lowest point over 150 km). Then the two who follow best, 0.3 s late on a stick with the lever by its keys, with calm hands and with free: the longest\n"
                "wander each comes back from to the Ring's orbit (every shorter one too), how far off the crew's flight that left the craft as the following began, and what broke at the next.\n");
    std::printf("%-10s %-5s %-7s | %-24s | %-24s | %-46s | %s\n", "who had it", "at s", "wander", "the Ring's orbit, of 24", "an orbit, of 24", "calm: to s; then off by; the next breaks by", "free: the same");
    for (int from = 0; from < 2; ++from) {
        std::map<std::pair<double, int>, std::map<double, std::vector<const Result*>>> cells;
        std::vector<std::pair<double, int>> order;
        for (size_t si = 0; si < scns.size(); ++si) {
            const Scn& s = scns[si];
            if (s.kind == W_NONE || s.from != from) continue;
            const auto key = std::make_pair(s.T, s.kind);
            if (!cells.count(key)) order.push_back(key);
            for (int p = 0; p < PEOPLE; ++p) if (by.count((int)si * PEOPLE + p)) cells[key][s.D].push_back(by[(int)si * PEOPLE + p]);
        }
        for (const auto& key : order) {
            std::string ringN, orbitN, best[2];
            for (const auto& d : cells[key]) {
                int a = 0, o = 0;
                for (const Result* r : d.second) { a += r->arrived; o += r->arrived || r->cause.find("said orbit: one") != std::string::npos; }
                char b[16];
                std::snprintf(b, sizeof b, "%2d ", a); ringN += b;
                std::snprintf(b, sizeof b, "%2d ", o); orbitN += b;
            }
            for (int law = 0; law < 2; ++law) {   // person 12 (calm), person 0 (free)
                const int person = law ? 0 : 12;
                const Result *lastOk = nullptr, *firstBad = nullptr;
                double okTo = 0, badAt = 0;
                for (const auto& d : cells[key]) {
                    const Result* mine = nullptr;
                    for (const Result* r : d.second) if (r->number % PEOPLE == person) mine = r;
                    if (!mine) continue;
                    if (mine->arrived && !firstBad) { lastOk = mine; okTo = d.first; }
                    else if (!firstBad) { firstBad = mine; badAt = d.first; }
                }
                char b[160];
                int o = std::snprintf(b, sizeof b, "%3.0f", okTo);
                if (lastOk) o += std::snprintf(b + o, sizeof b - o, "; %.1f km %.0f m/s %.0f deg", lastOk->offKm, lastOk->offMs, lastOk->offDeg);
                if (firstBad) std::snprintf(b + o, sizeof b - o, "; %.0f: %s #%d", badAt, firstBad->cause.c_str(), firstBad->number);
                best[law] = b;
            }
            std::printf("%-10s %-5.0f %-7s | %-24s | %-24s | %-46s | %s\n", from ? "the crew" : "the person", key.first, KIND[key.second], ringN.c_str(), orbitN.c_str(), best[0].c_str(), best[1].c_str());
        }
    }
    // the grid itself: for each scenario, who arrived
    std::printf("\nEVERY WANDER (the same marks, a person a column):\n");
    for (size_t si = 0; si < scns.size(); ++si)
        if (scns[si].kind != W_NONE) std::printf("%-42s%s   #%zu..\n", scnName(scns[si]).c_str(), row((int)si).c_str(), si * PEOPLE);

    // by the kind of person
    std::printf("\nBY THE PERSON (arrived in the Ring's orbit / flown):\n");
    const char* const dims[] = {"delay 0.3 s", "delay 0.6 s", "delay 1.0 s", "stick", "keys", "lever by keys", "lever slammed", "free hands", "calm hands"};
    for (int k = 0; k < 9; ++k) {
        int a = 0, n = 0;
        for (const Result& r : all) {
            const Who w = whoOf(r.number % PEOPLE);
            const bool is = k < 3 ? w.delay == k : k < 5 ? w.keys == k - 3 : k < 7 ? w.thr == k - 5 : w.calm == k - 7;
            if (is) { ++n; a += r.arrived; }
        }
        std::printf("  %-14s %5d / %d\n", dims[k], a, n);
    }
    // why not
    std::map<std::string, std::vector<int>> why;
    for (const Result& r : all) if (!r.arrived) why[r.cause].push_back(r.number);
    std::printf("\nWHY NOT:\n");
    for (const auto& w : why) {
        std::printf("  %-40s %5zu  e.g.", w.first.c_str(), w.second.size());
        for (size_t i = 0; i < w.second.size() && i < 6; ++i) std::printf(" #%d", w.second[i]);
        std::printf("\n");
    }
    std::printf("\nLED WRONG, every one (the person followed the cues faithfully, 90 %% of the time within 5 deg of pitch and 10 of bank, and did not arrive):\n");
    int led = 0;
    for (const Result& r : all)
        if (r.cause.rfind("LED WRONG", 0) == 0) {
            ++led;
            std::printf("  #%-6d %-44s %-22s %s; ended at %.0f s, %s, %.0f x %.0f km, %.0f kg; following began %.1f km, %.0f m/s, %.0f deg off the crew's\n", r.number,
                        scnName(scns[r.number / PEOPLE]).c_str(), whoName(r.number % PEOPLE).c_str(), r.cause.c_str() + 11, r.tEnd, r.where.c_str(), std::fmin(r.apo, 9.9e9) / 1000, r.peri / 1000, r.prop, r.offKm, r.offMs, r.offDeg);
        }
    if (!led) std::printf("  none\n");
    // the guard
    std::printf("\nTHE GUARD took the craft from a person who was following (5 s and more after the following began) in %d flights:\n", saves);
    int shown = 0;
    for (const Result& r : all)
        if (r.savesFollowing > 0 && shown++ < 40)
            std::printf("  #%-6d %-44s %-22s first at %.1f s, %.0f m up, %d times; %s\n", r.number, scnName(scns[r.number / PEOPLE]).c_str(), whoName(r.number % PEOPLE).c_str(), r.saveT, r.saveAlt, r.savesFollowing,
                        r.arrived ? "arrived" : r.cause.c_str());
    if (shown > 40) std::printf("  ... and %d more (the lines have them)\n", shown - 40);
    // what the cue asked of the hand
    const Result *sp = nullptr, *sb = nullptr, *rp = nullptr, *rb = nullptr;
    double st = 0;
    for (const Result& r : all) {
        if (!sp || r.stepPitch > sp->stepPitch) sp = &r;
        if (!sb || r.stepBank > sb->stepBank) sb = &r;
        if (!rp || r.ratePitch > rp->ratePitch) rp = &r;
        if (!rb || r.rateBank > rb->rateBank) rb = &r;
        st = std::fmax(st, r.stepThr);
    }
    if (sp) {
        std::printf("\nTHE WORST THE CUE ASKED OF THE HAND, while it was followed: a step of %.1f deg in pitch (#%d at %.1f s), of %.1f deg in bank (#%d at %.1f s), of %.2f in the throttle;\n"
                    "in one second %.1f deg of pitch (#%d), %.1f deg of bank (#%d).\n", sp->stepPitch, sp->number, sp->stepPitchT, sb->stepBank, sb->number, sb->stepBankT, st, rp->ratePitch, rp->number,
                    rb->rateBank, rb->number);
        const Result* f = by.count(0) ? by[0] : nullptr;
        if (f) std::printf("On the flight followed from the start by the first person (#0): steps of %.1f deg in pitch (%.1f s) and %.1f in bank (%.1f s), in one second %.1f and %.1f deg.\n", f->stepPitch,
                           f->stepPitchT, f->stepBank, f->stepBankT, f->ratePitch, f->rateBank);
    }
    // propellant
    double least = 1e9, sum = 0; int n = 0, leastN = -1;
    for (const Result& r : all) if (r.arrived) { sum += r.prop; ++n; if (r.prop < least) { least = r.prop; leastN = r.number; } }
    if (n) std::printf("\nPROPELLANT of those who arrived: %.0f kg on the mean, %.0f at the least (#%d); the crew's %.0f.\n", sum / n, least, leastN, crewProp);
    const Result* dear = costliest >= 0 && by.count((int)costliest) ? by[(int)costliest] : nullptr;
    std::printf("\nsteps: %.4f ms on the mean, %.2f at the most (#%ld at %.1f s, %s), natively, the director's shadow and the guard in every one\n", steps ? cost / steps : 0, most, costliest,
                dear ? dear->costMostT : 0, !dear ? "" : dear->costMostGuard == 2 ? "the guard flying" : dear->costMostGuard == 1 ? "the guard watching" : "the guard not watching");
}

// ---- the stretches ---------------------------------------------------------------------------------------------------------------------------
struct Stretch {
    const char *name, *title, *goal, *soft, *legend;
    std::vector<Scn> (*scns)();
    std::string (*scnName)(const Scn&);
    bool (*flies)(int person);
    Result (*fly)(int number, bool trace);
    void (*prepare)();
};
bool everyone(int) { return true; }
const Stretch STRETCHES[] = {
    {"climb", "THE RUNWAY TO ORBIT", "", "", "", climbScenarios, scnName, everyone, flyClimb, flyCrewRef},
    {"home", "THE RING TO RUNWAY 17C", "landed as the flight home's own judge has it (the first 900 m, 3 m of the centreline, under 5 m/s, inside the heat, load and pressure limits)",
     "down and stopped on the runway",
     "A landed inside every limit  b down and stopped on the runway, outside one; B the same, the cues followed faithfully  L led wrong otherwise  x wrecked  d the tank dry  f down, not on the runway  s silence  ? never down",
     homeScenarios, homeScnName, homeFlies, flyHome, prepareHome},
    {"ring", "ORBIT TO THE RING'S HOLD POINT, AND THE HOLD POINT TO DOCKED", "at the hold point (within 30 m, under 1 m/s against the Ring), or docked", "the same",
     "A there  n no way given: the cue is an attitude and the throttle shut  s silence  x wrecked  ? never there", ringScenarios, ringScnName, eight, flyRing, noPrepare},
    {"round", "OFF THE RUNWAY, AND ROUND TO LAND AGAIN", "landed as the flight home's own judge has a landing (the first 900 m, 3 m of the centreline, under 5 m/s)", "down and stopped on the runway",
     "A landed inside every limit  b down and stopped on the runway, outside one; B the same, the cues followed faithfully  L led wrong  c climbed away on the climb's cues, not followed closely  x wrecked  d dry  f down, not on the runway  ? never down",
     roundScenarios, roundScnName, eight, flyRound, noPrepare},
    {"pad", "THE HUB TO A PAD INSIDE THE OPEN RING", "landed on a pad, by the deck's own verdict", "down on the deck, not wrecked",
     "A landed on a pad  b down on the deck outside a tolerance  L led wrong: the cues followed, and wrecked, never down, or the push to the fix never asked for; g the same after a wander  x wrecked  s silence  ? never down",
     padScenarios, padScnName, padFlies, flyPad, preparePad},
};
const Stretch* stretchOf(const std::string& name) { for (const Stretch& s : STRETCHES) if (name == s.name) return &s; return nullptr; }

// The table of a stretch other than the climb: who arrived, by scenario and person; the envelope by the moment and the way of wandering; why not; the
// guard; what the cue asked; a step's cost.
void tableOf(const Stretch& S, const std::vector<Result>& all) {
    const std::vector<Scn> scns = S.scns();
    std::map<int, const Result*> by;
    for (const Result& r : all) by[r.number] = &r;
    int arrived = 0, soft = 0, saves = 0;
    double cost = 0, most = 0; long steps = 0, costliest = -1;
    for (const Result& r : all) { arrived += r.arrived; soft += r.soft; saves += r.savesFollowing > 0; cost += r.costMs; steps += r.steps; if (r.costMost > most) { most = r.costMost; costliest = r.number; } }
    std::printf("%s: %zu flights; %s: %d; %s: %d\n\n", S.title, all.size(), S.goal, arrived, S.soft, soft);
    std::vector<int> people;
    for (int p = 0; p < PEOPLE; ++p) if (S.flies(p)) people.push_back(p);
    std::printf("each mark a person:");
    for (int p : people) std::printf(" %s;", whoName(p).c_str());
    std::printf("\n  %s\n\n", S.legend);
    for (size_t si = 0; si < scns.size(); ++si) {
        std::string m;
        for (size_t k = 0; k < people.size(); ++k) { if (k && k % 3 == 0) m += ' '; const int n = (int)si * PEOPLE + people[k]; m += by.count(n) ? by[n]->mark : ' '; }
        std::printf("%-52s %s   #%zu..\n", S.scnName(scns[si]).c_str(), m.c_str(), si * PEOPLE);
    }
    std::printf("\nTHE ENVELOPE. For each moment and each way of wandering, by the seconds wandered: how many of the %zu people then arrive, and how many meet the lesser goal (%s);\n"
                "and how far off the crew's flight the worst wander that all still arrived from had left the craft as the following began.\n", people.size(), S.soft);
    std::map<std::pair<double, int>, std::map<double, std::vector<const Result*>>> cells;
    std::vector<std::pair<double, int>> order;
    for (size_t si = 0; si < scns.size(); ++si) {
        const Scn& sc = scns[si];
        const auto key = std::make_pair(sc.T, sc.kind);
        if (!cells.count(key)) order.push_back(key);
        for (int p : people) if (by.count((int)si * PEOPLE + p)) cells[key][sc.D].push_back(by[(int)si * PEOPLE + p]);
    }
    for (const auto& key : order) {
        std::string a, o, first = "-";
        double km = 0, ms = 0, deg = 0;
        bool open = true;
        for (const auto& d : cells[key]) {
            int na = 0, no = 0;
            for (const Result* r : d.second) { na += r->arrived; no += r->soft; }
            char b[400];
            std::snprintf(b, sizeof b, "%.0f s: %d  ", d.first, na); a += b;
            std::snprintf(b, sizeof b, "%d ", no); o += b;
            if (open && na == (int)d.second.size()) for (const Result* r : d.second) { km = std::fmax(km, r->offKm); ms = std::fmax(ms, r->offMs); deg = std::fmax(deg, r->offDeg); }
            else if (open) {
                open = false;
                for (const Result* r : d.second) if (!r->arrived) { std::snprintf(b, sizeof b, "at %.0f s: #%d %s", d.first, r->number, r->cause.c_str()); first = b; break; }
            }
        }
        Scn name = scns[0];
        for (const Scn& sc : scns) if (sc.T == key.first && sc.kind == key.second) { name = sc; break; }
        std::string label = S.scnName(name);
        if (key.second != W_NONE) label = label.substr(0, label.find(':')) + ": " + KIND[key.second];
        std::printf("%-44s | %-44s | %-9s | %7.2f km %6.1f m/s %4.0f deg | %s\n", label.c_str(), a.c_str(), o.c_str(), km, ms, deg, first.c_str());
    }
    std::map<std::string, std::vector<int>> why;
    for (const Result& r : all) if (!r.arrived) {
        std::string k = r.cause;   // the kind of thing, without its numbers
        if (k.find(", but") != std::string::npos) k = k.substr(0, k.find(", but") + 5) + " ...";
        else if (k.find(": touched") != std::string::npos) k = k.substr(0, k.find(": touched"));
        else if (k.find("the push to the fix not asked for") != std::string::npos) k = k.substr(0, k.find(" (the throttle cue")) + "; the guard took it; then nothing said";
        else if (k.find("down on the deck, ") != std::string::npos) k = k.substr(0, k.find(":"));
        else if (k.find("silence: nothing said from") != std::string::npos && k.find("over its floor") != std::string::npos) k = "silence";
        else if (k.find("silence: nothing said") != std::string::npos) k = "silence: nothing said from within 5.9 km of the Ring's centre" + std::string(k.find("5.8 km") != std::string::npos ? " (on the way in)" : " (begun there)");
        why[k].push_back(r.number);
    }
    std::printf("\nWHY NOT:\n");
    for (const auto& w : why) {
        std::printf("  %-56s %5zu  e.g.", w.first.c_str(), w.second.size());
        for (size_t i = 0; i < w.second.size() && i < 6; ++i) std::printf(" #%d", w.second[i]);
        std::printf("\n");
    }
    std::printf("\nLED WRONG, every one (the cues followed faithfully, 90 %% of the time within 5 deg of pitch and 10 of bank, and the goal not met):\n");
    int led = 0;
    for (const Result& r : all)
        if (r.cause.rfind("LED WRONG", 0) == 0) {
            ++led;
            std::printf("  #%-6d %-50s %-22s %s; ended at %.0f s, %s; following began %.2f km, %.1f m/s, %.0f deg off the crew's\n", r.number, S.scnName(scns[r.number / PEOPLE]).c_str(),
                        whoName(r.number % PEOPLE).c_str(), r.cause.c_str() + 11, r.tEnd, r.where.c_str(), r.offKm, r.offMs, r.offDeg);
        }
    if (!led) std::printf("  none\n");
    std::printf("\nTHE GUARD took the craft from a person who was following (5 s and more after the following began) in %d flights:\n", saves);
    int shown = 0;
    for (const Result& r : all)
        if (r.savesFollowing > 0 && shown++ < 40)
            std::printf("  #%-6d %-50s %-22s first at %.1f s, %.0f m up, %d times; %s\n", r.number, S.scnName(scns[r.number / PEOPLE]).c_str(), whoName(r.number % PEOPLE).c_str(), r.saveT, r.saveAlt, r.savesFollowing,
                        r.arrived ? "arrived" : r.cause.c_str());
    if (shown > 40) std::printf("  ... and %d more (the lines have them)\n", shown - 40);
    const Result *sp = nullptr, *sb = nullptr, *rp = nullptr, *rb = nullptr;
    double st = 0;
    for (const Result& r : all) {
        if (!sp || r.stepPitch > sp->stepPitch) sp = &r;
        if (!sb || r.stepBank > sb->stepBank) sb = &r;
        if (!rp || r.ratePitch > rp->ratePitch) rp = &r;
        if (!rb || r.rateBank > rb->rateBank) rb = &r;
        st = std::fmax(st, r.stepThr);
    }
    if (sp && sp->stepPitch + sb->stepBank > 0)
        std::printf("\nTHE WORST THE CUE ASKED OF THE HAND, while it was followed: a step of %.1f deg in pitch (#%d at %.1f s), of %.1f deg in bank (#%d at %.1f s), of %.2f in the throttle;\n"
                        "in one second %.1f deg of pitch (#%d), %.1f deg of bank (#%d).\n", sp->stepPitch, sp->number, sp->stepPitchT, sb->stepBank, sb->number, sb->stepBankT, st, rp->ratePitch, rp->number,
                        rb->rateBank, rb->number);
    double least = 1e9, sum = 0; int n = 0, leastN = -1;
    for (const Result& r : all) if (r.arrived) { sum += r.prop; ++n; if (r.prop < least) { least = r.prop; leastN = r.number; } }
    if (n) std::printf("\nPROPELLANT of those who arrived: %.0f kg on the mean, %.0f at the least (#%d).\n", sum / n, least, leastN);
    const Result* dear = costliest >= 0 && by.count((int)costliest) ? by[(int)costliest] : nullptr;
    std::printf("\nsteps: %.4f ms on the mean, %.2f at the most (#%ld at %.1f s, %s), natively, the director's shadow and the guard in every one\n", steps ? cost / steps : 0, most, costliest,
                dear ? dear->costMostT : 0, !dear ? "" : dear->costMostGuard == 2 ? "the guard flying" : dear->costMostGuard == 1 ? "the guard watching" : "the guard not watching");
}

std::vector<Result> readLines(const std::string& file) {
    std::vector<Result> v;
    FILE* f = std::fopen(file.c_str(), "r");
    if (!f) return v;
    char b[2048];
    while (std::fgets(b, sizeof b, f)) {
        std::string s(b);
        while (!s.empty() && (s.back() == '\n' || s.back() == '\r')) s.pop_back();
        if (s.empty() || s[0] < '0' || s[0] > '9') continue;
        v.push_back(parse(s));
    }
    std::fclose(f);
    std::sort(v.begin(), v.end(), [](const Result& a, const Result& b) { return a.number < b.number; });
    return v;
}

// Two lines' flights of a stretch, number by number: who arrives now and did not, who did and does not, and whose letter changed.
void compare(const Stretch& S, const std::string& before, const std::string& after) {
    const std::vector<Scn> scns = S.scns();
    const std::vector<Result> a = readLines(before), b = readLines(after);
    std::map<int, const Result*> was;
    for (const Result& r : a) was[r.number] = &r;
    int both = 0, arrivedWas = 0, arrivedNow = 0, softWas = 0, softNow = 0, ledWas = 0, ledNow = 0, guardWas = 0, guardNow = 0;
    std::vector<const Result*> better, worse, other;
    for (const Result& r : b) {
        if (!was.count(r.number)) continue;
        const Result& o = *was[r.number];
        ++both;
        arrivedWas += o.arrived; arrivedNow += r.arrived; softWas += o.soft; softNow += r.soft;
        ledWas += o.cause.rfind("LED WRONG", 0) == 0; ledNow += r.cause.rfind("LED WRONG", 0) == 0;
        guardWas += o.savesFollowing > 0; guardNow += r.savesFollowing > 0;
        if (r.arrived && !o.arrived) better.push_back(&r);
        else if (!r.arrived && o.arrived) worse.push_back(&r);
        else if (r.mark != o.mark || (r.atRing != o.atRing)) other.push_back(&r);
    }
    std::printf("%s, %d flights flown on both lines (%s, then %s):\n  arrived %d, now %d; the lesser goal %d, now %d; led wrong %d, now %d; the guard took a following person in %d, now %d\n", S.title, both,
                before.c_str(), after.c_str(), arrivedWas, arrivedNow, softWas, softNow, ledWas, ledNow, guardWas, guardNow);
    auto list = [&](const char* what, const std::vector<const Result*>& v) {
        std::printf("\n%s: %zu\n", what, v.size());
        for (size_t i = 0; i < v.size() && i < 60; ++i) {
            const Result& r = *v[i]; const Result& o = *was[r.number];
            std::printf("  #%-6d %-50s %-22s was %c %s | now %c %s\n", r.number, S.scnName(scns[r.number / PEOPLE]).c_str(), whoName(r.number % PEOPLE).c_str(), o.mark, o.arrived ? "arrived" : o.cause.c_str(), r.mark,
                        r.arrived ? "arrived" : r.cause.c_str());
        }
        if (v.size() > 60) std::printf("  ... and %zu more\n", v.size() - 60);
    };
    list("BETTER (arrives now, and did not)", better);
    list("WORSE (arrived, and does not now)", worse);
    list("CHANGED otherwise (another letter, or the Ring in or out of reach)", other);
}

// What the shadow costs: the crew's flight to orbit and a person's, the director on and off.
void costOf() {
    for (int person = 0; person < 2; ++person)
        for (int on = 1; on >= 0; --on) {
            oc_reset(LAT, LON, HDG);
            oc_fd(1);
            Hand h;
            if (person) oc_auto(OC_AUTO_OFF);
            double sum = 0, most = 0; long n = 0;
            for (long i = 0; i < 800 * 50; ++i) {
                if (person) { oc_fd(1); oc_step(0); h.follow(); if (!on) oc_fd(0); }   // the hand needs the cues: read with it on, flown with it as asked
                else oc_fd(on);
                const auto c0 = std::chrono::steady_clock::now();
                oc_step(1);
                const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
                sum += ms; most = std::fmax(most, ms); ++n;
            }
            std::printf("%s, 800 s, the director %s: a step %.4f ms on the mean, %.2f at the most\n", person ? "a person by the cues" : "the crew to orbit", on ? "on " : "off", sum / n, most);
        }
}

// The same for the way in to the open Ring, where the shadow is the autoland's capture, its plan made again as the person flies: a minute from the coast, the
// hands off, the guard off so that the cost is the shadow's; and from the fix, the path by place.
void costOfPad() {
    preparePad();
    for (int m : {1, 4})
        for (int on = 1; on >= 0; --on) {
            oc::g = padMoments[m].g; oc::hands = padMoments[m].hands;
            oc_guard(0);
            oc_auto(OC_AUTO_OFF);
            oc_fd(on);
            oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
            double sum = 0, most = 0, mostAt = 0; long n = 0;
            for (long i = 0; i < 40 * 50 && get(OC_CRASHED) < 0.5; ++i) {
                const auto c0 = std::chrono::steady_clock::now();
                oc_step(1);
                const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
                sum += ms; ++n;
                if (ms > most) { most = ms; mostAt = get(OC_T); }
            }
            std::printf("a person, hands off, %s, 40 s, the guard off, the director %s: a step %.4f ms on the mean, %.2f at the most (at %.1f s)\n", padMoments[m].name, on ? "on " : "off", sum / n, most, mostAt);
        }
}

// And for the flight home, where the shadow is the entry's predictor: two minutes from four of its moments, the hands off, the guard off.
void costOfHome() {
    prepareHome();
    for (int m : {0, 4, 6, 8})
        for (int on = 1; on >= 0; --on) {
            oc::g = moments[m].g; oc::hands = moments[m].hands;
            oc_guard(0);
            oc_auto(OC_AUTO_OFF);
            oc_fd(on);
            oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
            double sum = 0, most = 0, mostAt = 0; long n = 0, over4 = 0;
            for (long i = 0; i < 120 * 50 && get(OC_CRASHED) < 0.5; ++i) {
                const auto c0 = std::chrono::steady_clock::now();
                oc_step(1);
                const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - c0).count();
                sum += ms; ++n; over4 += ms > 4;
                if (ms > most) { most = ms; mostAt = get(OC_T); }
            }
            std::printf("a person, hands off, %s, 120 s, the guard off, the director %s: a step %.4f ms on the mean, %.2f at the most (at %.1f s), %ld over 4 ms\n", moments[m].name, on ? "on " : "off", sum / n, most,
                        mostAt, over4);
        }
}

}   // namespace

int main(int argc, char** argv) {
    if (argc > 2 && !std::strcmp(argv[1], "cost") && !std::strcmp(argv[2], "home")) { costOfHome(); return 0; }
    if (argc > 2 && !std::strcmp(argv[1], "cost") && !std::strcmp(argv[2], "pad")) { costOfPad(); return 0; }
    if (argc > 1 && !std::strcmp(argv[1], "cost")) { costOf(); return 0; }
    if (argc < 3) { std::printf("director <climb|home|ring|round|pad> all [jobs] [every] [from] [to] | table | list | check | <number> [trace];  director cost\n"); return 2; }
    const std::string stretch = argv[1], what = argv[2], file = std::string(getenv("OUT") ? getenv("OUT") : "director-" + stretch) + ".tsv";
    const Stretch* S = stretchOf(stretch);
    if (!S) { std::printf("no stretch named %s\n", stretch.c_str()); return 2; }
    const std::vector<Scn> scns = S->scns();
    const int n = (int)scns.size() * PEOPLE;
    if (what == "list") {
        for (int i = 0; i < n; ++i) if (S->flies(i % PEOPLE)) std::printf("#%d\t%s\t%s\n", i, S->scnName(scns[i / PEOPLE]).c_str(), whoName(i % PEOPLE).c_str());
        return 0;
    }
    if (what == "table" && stretch != "climb") { tableOf(*S, readLines(file)); return 0; }
    if (what == "compare" && argc > 4) { compare(*S, argv[3], argv[4]); return 0; }
    S->prepare();   // the crew's own flight, to begin from and to measure against: before the workers part, so that each has it
    if (what == "check" && stretch == "home") { checkHome(); return 0; }
    if (what == "check" && stretch == "pad") { checkPad(); return 0; }
    if (what == "all") {
        const int jobs = argc > 3 ? std::atoi(argv[3]) : 4, every = argc > 4 ? std::max(1, std::atoi(argv[4])) : 1;
        const int from = argc > 5 ? std::atoi(argv[5]) : 0, to = argc > 6 ? std::min(n, std::atoi(argv[6])) : n;
        std::vector<int> numbers;
        for (int i = from; i < to; i += every) if (S->flies(i % PEOPLE)) numbers.push_back(i);
        std::vector<pid_t> kids;
        for (int k = 0; k < jobs; ++k) {
            const pid_t pid = fork();
            if (pid == 0) {
                FILE* f = std::fopen((file + "." + std::to_string(k)).c_str(), "w");
                int done = 0;
                for (size_t j = k; j < numbers.size(); j += jobs) { std::fprintf(f, "%s\n", lineOf(S->fly(numbers[j], false)).c_str()); if (++done % 10 == 0) std::fflush(f); }
                std::fclose(f);
                _exit(0);
            }
            kids.push_back(pid);
        }
        for (pid_t p : kids) { int st; waitpid(p, &st, 0); }
        FILE* out = std::fopen(file.c_str(), "w");
        std::fprintf(out, "%s\n", HEADER);
        std::vector<Result> all;
        for (int k = 0; k < jobs; ++k) { const std::string part = file + "." + std::to_string(k); for (const Result& r : readLines(part)) all.push_back(r); std::remove(part.c_str()); }
        std::sort(all.begin(), all.end(), [](const Result& a, const Result& b) { return a.number < b.number; });
        for (const Result& r : all) std::fprintf(out, "%s\n", lineOf(r).c_str());
        std::fclose(out);
    }
    if (what == "all" || what == "table") { if (stretch == "climb") tableClimb(readLines(file)); else tableOf(*S, readLines(file)); return 0; }
    const int number = std::atoi(what.c_str());
    if (number < 0 || number >= n || !S->flies(number % PEOPLE)) { std::printf("%s has numbers 0 to %d, and not this one (director %s list)\n", stretch.c_str(), n - 1, stretch.c_str()); return 2; }
    const bool trace = argc > 3 && !std::strcmp(argv[3], "trace");
    std::printf("#%d: %s; %s\n", number, S->scnName(scns[number / PEOPLE]).c_str(), whoName(number % PEOPLE).c_str());
    const Result r = S->fly(number, trace);
    std::printf("%s\n%s\n", HEADER, lineOf(r).c_str());
    if (stretch == "climb")
        std::printf("%s%s: ended at %.1f s, %s; %.1f x %.1f km, inclined %.2f (the crew's %.2f), %.0f kg (the crew's %.0f), the Ring %.1f km off at %.1f m/s; the following began at %.1f s, %.2f km, %.1f m/s, "
                    "%.1f deg off the crew's; followed %.0f %% faithfully; the guard took it %d times (%d while following); %.2f g, %.1f kPa at most\n", r.arrived ? "ARRIVED" : "NOT: ", r.arrived ? (r.atRing ? ", the Ring in reach" : ", the Ring out of reach") : r.cause.c_str(),
                    r.tEnd, r.where.c_str(), std::fmin(r.apo, 9.9e9) / 1000, r.peri / 1000, r.inc, crewInc, r.prop, crewProp, r.ringKm, r.vrel, r.tFollow, r.offKm, r.offMs, r.offDeg, r.faithful, r.saves, r.savesFollowing, r.maxG, r.maxQ / 1000);
    else
        std::printf("%s%s: ended at %.1f s, %s; down %.0f m past the threshold, %.2f m off the centreline, sinking %.2f m/s (the crew's %.0f m, %.2f m, %.2f m/s); %.0f kg left (the crew's %.0f); the following began at "
                    "%.1f s, %.2f km, %.1f m/s, %.1f deg off the crew's; followed %.0f %% faithfully; the guard took it %d times (%d while following); %.2f g, %.1f kPa at most\n", r.arrived ? "ARRIVED" : "NOT: ",
                    r.arrived ? "" : r.cause.c_str(), r.tEnd, r.where.c_str(), r.apo, r.peri, r.inc, homeTd[0], homeTd[1], homeTd[2], r.prop, homeProp, r.tFollow, r.offKm, r.offMs, r.offDeg, r.faithful, r.saves,
                    r.savesFollowing, r.maxG, r.maxQ / 1000);
    return 0;
}
