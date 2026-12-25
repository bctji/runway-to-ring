// The flight director's tests (orbit_fd.h). Each states a promise of the director: that it shows what the
// crew would fly, that it changes nothing, and that a person who flies by its cues alone flies the crew's
// flight. Run one by name (test_fd flown_to_orbit) or all; ctest runs each line below that reads
// "// TEST: <name>". MIT.
//
// TEST: readouts_block
// TEST: shadow_is_the_crew
// TEST: takes_up_where_the_crew_left_off
// TEST: takes_up_the_flight_home
// TEST: leaves_the_flight_alone
// TEST: refused_changes_nothing
// TEST: an_early_roll_is_cued_as_a_roll
// TEST: quiet_where_others_show
// TEST: flown_to_orbit
// TEST: flown_home
// TEST: goal_reads_out
// TEST: goal_leaves_the_flight_alone
// TEST: goal_picks_the_leg
// TEST: goal_changed_in_flight
// TEST: goal_does_not_flicker
// TEST: docked_by_the_cues
// TEST: leaves_the_ring_by_the_cues
// TEST: landed_in_the_ring_by_the_cues
// TEST: says_when_out_of_reach
// TEST: made_for_a_hand

#include "../core/orbit_core.h"
#include "../core/orbit_dock.h"
#include "../core/orbit_autoland.h"
#include "../core/orbit_deck.h"
#include "../core/orbit_fd.h"
#include "../core/orbit_ring_air.h"
#include "../core/orbit_return.h"
#include "../core/internal.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <vector>

namespace {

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
const double D2R = M_PI / 180, R2D = 180 / M_PI;

double get(int i) { return oc_out()[i]; }
double ret(int i) { return oc_return_out()[i]; }
double wrap180(double a) { a = std::fmod(a + 540.0, 360.0); return a < 0 ? a + 180 : a - 180; }

bool finite() {
    for (int i = 0; i < oc_out_len(); ++i)
        if (!std::isfinite(oc_out()[i])) return false;
    return true;
}

// The director's command, as read out.
struct Cmd { double valid, phase, pitch, hdg, bank, thr, alpha, liftBank, gear; };
Cmd readCmd() {
    return {get(OC_FD_VALID), get(OC_FD_PHASE), get(OC_FD_PITCH_DEG), get(OC_FD_HDG_DEG), get(OC_FD_BANK_DEG), get(OC_FD_THROTTLE),
            get(OC_FD_ALPHA_DEG), get(OC_FD_LIFT_BANK_DEG), get(OC_FD_GEAR)};
}
bool sameCmd(const Cmd& a, const Cmd& b) { return std::memcmp(&a, &b, sizeof a) == 0; }
void printCmd(const char* what, const Cmd& c) {
    std::printf("    %s: valid %.0f phase %.0f pitch %.6f hdg %.6f bank %.6f thr %.6f alpha %.4f lift bank %.4f gear %.0f\n", what, c.valid, c.phase,
                c.pitch, c.hdg, c.bank, c.thr, c.alpha, c.liftBank, c.gear);
}

// The attitude a law aimed at over the step just flown (internal.h, Aim), in the frame the step began in,
// and the throttle it asked for, from how the engine answered (the engine follows the throttle with a lag
// of 0.4 s: thr' = thr + (cmd - thr) h / 0.4).
struct Flown { int aimed; double pitch, heading, bank, throttle; };
Flown flown(const oc::State& before, const oc::State& after) {
    const oc::Local L = oc::localOf(before);
    Flown f{oc::aim.set, 0, 0, 0, 0};
    if (oc::aim.set && oc::aim.air) { f.pitch = oc::aim.theta; f.heading = L.heading; f.bank = oc::aim.phi; }
    else if (oc::aim.set) {
        const oc::V3 xb = oc::rot(oc::aim.q, {1, 0, 0}), yb = oc::rot(oc::aim.q, {0, 1, 0}), zb = oc::rot(oc::aim.q, {0, 0, 1});
        f.pitch = std::asin(oc::clampd(oc::dot(xb, L.up), -1, 1));
        f.heading = std::atan2(oc::dot(xb, L.east), oc::dot(xb, L.north));
        f.bank = std::atan2(-oc::dot(yb, L.up), -oc::dot(zb, L.up));
    }
    f.throttle = after.thr == 0 ? 0 : before.thr + (after.thr - before.thr) * (0.4 / OC_DT);
    return f;
}

// ---- the tests ----------------------------------------------------------------------------------

// The block reads out: on at reset, a command after a step, nothing once switched off, the switch read back.
void readoutsBlock() {
    oc_reset(LAT, LON, HDG);
    CHECK(get(OC_FD_ON) == 1, "on at reset: %.0f", get(OC_FD_ON));
    CHECK(get(OC_FD_VALID) == 0, "no command before a step");
    oc_step(1);
    const Cmd c = readCmd();
    printCmd("the crew's hold", c);
    CHECK(c.valid == 1 && c.phase == OC_FD_PH_HOLD, "the hold: valid %.0f, phase %.0f", c.valid, c.phase);
    CHECK(c.thr == 0 && c.gear == 1 && std::fabs(c.bank) < 1e-9, "throttle %.2f, gear %.0f, bank %.4f", c.thr, c.gear, c.bank);
    CHECK(std::fabs(c.pitch - get(OC_PITCH_DEG)) < 0.01 && std::fabs(wrap180(c.hdg - get(OC_HDG_DEG))) < 1e-3, "the pitch held %.3f (%.3f), the heading %.9f",
          c.pitch, get(OC_PITCH_DEG), wrap180(c.hdg - get(OC_HDG_DEG)));
    oc_fd(0);
    CHECK(get(OC_FD_ON) == 0 && get(OC_FD_VALID) == 0 && get(OC_FD_PHASE) == 0, "switched off: on %.0f, valid %.0f", get(OC_FD_ON), get(OC_FD_VALID));
    oc_step(100);
    CHECK(get(OC_FD_VALID) == 0, "off, nothing");
    oc_fd(1);
    CHECK(get(OC_FD_ON) == 1 && get(OC_FD_VALID) == 0, "on again: nothing until a step");
    oc_step(1);
    CHECK(get(OC_FD_VALID) == 1 && get(OC_FD_PHASE) == OC_FD_PH_HOLD, "and a command after one: phase %.0f", get(OC_FD_PHASE));
    oc_fd(7);
    CHECK(get(OC_FD_ON) == 1, "any number but nought is on");
    CHECK(finite(), "finite");
}

// While the crew flies to orbit, the director's shadow runs beside it, from its own memory, and commands
// what the crew commands, step for step and bit for bit: the same phase, the same targets and the same plan,
// the attitude the crew's law aims at, its throttle and its gear. Shown able to fail: the shadow given a
// pitch target a hundredth of a degree off as the climb begins (its ramp holding the hundredth) is told apart.
void shadowIsTheCrew() {
    for (int spoiled = 0; spoiled < 2; ++spoiled) {
        oc_reset(LAT, LON, HDG);
        long steps = 0, compared = 0, apart = 0, firstApart = -1;
        double worstAngle = 0, worstThrottle = 0;
        bool spoilt = false;
        while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 1500 && get(OC_CRASHED) == 0) {
            if (spoiled && !spoilt && oc::g.phase == OC_PH_CLIMB) { oc::g.fd.thetaT += 0.01 * D2R; spoilt = true; }
            const oc::State before = oc::g;
            oc_step(1);
            ++steps;
            const oc::State& after = oc::g;
            const oc::FdState& F = after.fd;
            const Flown f = flown(before, after);
            bool same = F.valid == 1 && F.source == 1 && F.phase == after.phase && F.thetaT == after.thetaT && F.phiT == after.phiT &&
                        F.pegF0 == after.pegF0 && F.pegF1 == after.pegF1 && F.pegT == after.pegT && F.pegAt == after.pegAt &&
                        F.pegValid == after.pegValid && F.gear == after.gear && F.fdPhase == OC_FD_PH_HOLD + after.phase;
            if (f.aimed) {
                const double da = std::fmax(std::fabs(F.pitch - f.pitch), std::fmax(std::fabs(std::remainder(F.heading - f.heading, 2 * M_PI)), std::fabs(F.bank - f.bank)));
                worstAngle = std::fmax(worstAngle, da);
                same = same && da < 1e-12;
                ++compared;
            }
            worstThrottle = std::fmax(worstThrottle, std::fabs(F.throttle - f.throttle));
            same = same && std::fabs(F.throttle - f.throttle) < 1e-12;
            if (!same) { ++apart; if (firstApart < 0) firstApart = steps; }
        }
        if (!spoiled) {
            std::printf("  %ld steps of the crew's flight to orbit (%ld with an attitude to compare): apart at %ld; the attitude within %.1e rad, "
                        "the throttle %.1e\n", steps, compared, apart, worstAngle, worstThrottle);
            CHECK(get(OC_PHASE) == OC_PH_ORBIT, "reached orbit");
            CHECK(apart == 0, "the shadow and the crew apart at %ld steps, first at step %ld", apart, firstApart);
            CHECK(compared > steps - 10, "compared %ld of %ld", compared, steps);
        } else {
            std::printf("  the shadow's pitch target spoiled by 0.01 deg as the climb begins: apart from step %ld on, %ld steps\n", firstApart, apart);
            CHECK(apart > 0, "a spoiled shadow not told apart");
        }
    }
}

// Taking the controls from the crew at any moment, the director's first command is the one the crew would
// have flown next, bit for bit: on the runway, rotating, in the climb, the ascent, the burn to orbit, and
// in orbit. The crew's next step and the pilot's first are flown from the same state, restored (the core's
// state is oc::g, the hands, and what oc_reset fixes).
void takesUpWhereTheCrewLeftOff() {
    oc_reset(LAT, LON, HDG);
    const double at[] = {10, 25, 35.5, 60, 150, 300, 760};
    int k = 0;
    while (k < 7 && get(OC_T) < 1000) {
        oc_step(1);
        if (get(OC_T) + 1e-9 < at[k]) continue;
        const oc::State saved = oc::g;
        const oc::Controls hands = oc::hands;
        oc_step(1);
        const Cmd crew = readCmd();
        oc::g = saved;
        oc::hands = hands;
        oc_auto(OC_AUTO_OFF);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
        oc_step(1);
        const Cmd pilot = readCmd();
        std::printf("  taken at %.2f s (phase %d): %s\n", saved.n * OC_DT, saved.phase, sameCmd(crew, pilot) ? "the same command" : "a different one");
        if (!sameCmd(crew, pilot)) { printCmd("crew ", crew); printCmd("pilot", pilot); }
        CHECK(sameCmd(crew, pilot), "at %.2f s the director's first command is not the crew's", saved.n * OC_DT);
        CHECK(crew.valid == 1 && crew.phase == OC_FD_PH_HOLD + saved.phase, "the crew's phase %d read as %.0f", saved.phase, crew.phase);
        oc::g = saved;
        oc::hands = hands;
        ++k;
    }
    CHECK(k == 7, "%d of 7 handovers", k);
}

// The same for the flight home: taken from the crew in the entry, the terminal glide and on final, the
// director's first command is the crew's next (its bank and angle of attack too); while the crew flies
// home, the director reads out its command, the bank and the angle of attack its own readouts give; and the
// shadow, carried on from there, keeps commanding the flight home.
void takesUpTheFlightHome() {
    oc_reset(LAT, LON, HDG);
    while (get(OC_T) < 800) oc_step(50);
    oc_auto(OC_AUTO_RETURN);
    // in the coast, the entry and the terminal glide by the clock; on final 30 s after the approach begins
    // (by the phase, since how soon the crew reaches its final depends on the flight home's guidance)
    double at[] = {4000, 5500, 6900, 1e30};
    int k = 0;
    long mirrored = 0, mirrorApart = 0;
    while (k < 4 && get(OC_T) < 9000 && get(OC_CRASHED) == 0) {
        oc_step(1);
        const int ph = (int)ret(OC_RET_PHASE);
        if (ph == OC_RET_PH_APPROACH && at[3] > 1e29) at[3] = get(OC_T) + 30;
        if (ph >= OC_RET_PH_COAST && ph <= OC_RET_PH_FLARE) {   // the crew's own, read out as the director's
            ++mirrored;
            if (get(OC_FD_VALID) != 1 || get(OC_FD_PHASE) != OC_FD_PH_ORBIT + ph || std::fabs(get(OC_FD_LIFT_BANK_DEG) - ret(OC_RET_BANK_CMD_DEG)) > 1e-9 ||
                std::fabs(get(OC_FD_ALPHA_DEG) - ret(OC_RET_ALPHA_CMD_DEG)) > 1e-9)
                ++mirrorApart;
        }
        if (get(OC_T) + 1e-9 < at[k]) continue;
        const oc::State saved = oc::g;
        const oc::Controls hands = oc::hands;
        oc_step(1);
        const Cmd crew = readCmd();
        oc::g = saved;
        oc::hands = hands;
        oc_auto(OC_AUTO_OFF);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_step(1);
        const Cmd pilot = readCmd();
        std::printf("  taken at %.0f s (the flight home's phase %d): %s; bank %.2f, alpha %.2f deg\n", saved.n * OC_DT, saved.ret.phase,
                    sameCmd(crew, pilot) ? "the same command" : "a different one", crew.liftBank, crew.alpha);
        if (!sameCmd(crew, pilot)) { printCmd("crew ", crew); printCmd("pilot", pilot); }
        CHECK(sameCmd(crew, pilot), "at %.0f s the director's first command is not the crew's", saved.n * OC_DT);
        CHECK(crew.valid == 1 && crew.phase == OC_FD_PH_ORBIT + saved.ret.phase, "the flight home's phase %d read as %.0f", saved.ret.phase, crew.phase);
        // the shadow carries on: 30 s more, the pilot's hands off, it still flies the flight home
        int still = 0;
        for (int i = 0; i < 1500; ++i) { oc_step(1); still += get(OC_FD_VALID) == 1 && get(OC_FD_PHASE) > OC_FD_PH_ORBIT; }
        CHECK(still == 1500, "the shadow kept the flight home for %d of 1500 steps", still);
        CHECK(finite(), "finite");
        oc::g = saved;
        oc::hands = hands;
        ++k;
    }
    std::printf("  %ld steps of the crew flying home from the coast to the flare read out as the director's; %ld apart\n", mirrored, mirrorApart);
    CHECK(k == 4, "%d of 4 handovers", k);
    CHECK(mirrored > 100000 && mirrorApart == 0, "%ld of %ld apart", mirrorApart, mirrored);
}

// The director never changes the flight: the same controls, with it on and with it off, give the same
// flight, the state's hash less the director's own (oc_flight_hash) and the place and velocity equal bit for
// bit at every second. A pilot's take-off and climb (the crew to orbit's guidance in the shadow); the crew's
// flight to orbit (the shadow beside it); the flight home with the pilot taking the entry for a minute (the
// entry's predictor and corrector in the shadow). Shown able to fail: a throttle of 0.999 for a second.
void leavesTheFlightAlone() {
    struct Mark { unsigned hash; double r[3], v[3]; };
    auto mark = []() { Mark m; m.hash = oc_flight_hash(); oc_eci(m.r, m.v); return m; };
    auto same = [](const Mark& a, const Mark& b) { return a.hash == b.hash && std::memcmp(a.r, b.r, sizeof a.r) == 0 && std::memcmp(a.v, b.v, sizeof a.v) == 0; };
    // the pilot's take-off and climb: full power, rotate at 95 m/s to 20 degrees, a turn
    auto pilot = [&](int on, double spoil, std::vector<Mark>& marks) {
        oc_reset(LAT, LON, HDG);
        oc_fd(on);
        oc_auto(OC_AUTO_OFF);
        for (int i = 0; i < 12000; ++i) {
            const double pitch = get(OC_TAS) > 95 ? std::fmax(-1.0, std::fmin(1.0, (20 - get(OC_PITCH_DEG)) / 10)) : 0.0;
            const double roll = get(OC_ALT) > 500 && get(OC_ALT) < 3000 ? std::fmax(-1.0, std::fmin(1.0, (-25 - get(OC_ROLL_DEG)) / 30)) : 0.0;
            oc_controls(pitch, roll, 0, i >= 3000 && i < 3050 ? 1 - spoil : 1, 0, 0, 0, get(OC_ALT) < 60, 0);
            oc_step(1);
            if (i % 50 == 49) marks.push_back(mark());
        }
    };
    auto crew = [&](int on, std::vector<Mark>& marks) {
        oc_reset(LAT, LON, HDG);
        oc_fd(on);
        while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 1500) { oc_step(50); marks.push_back(mark()); }
    };
    auto home = [&](int on, std::vector<Mark>& marks) {
        oc_reset(LAT, LON, HDG);
        oc_fd(on);
        while (get(OC_T) < 800) oc_step(50);
        oc_auto(OC_AUTO_RETURN);
        while (get(OC_T) < 5500) oc_step(50);
        marks.push_back(mark());
        oc_auto(OC_AUTO_OFF);
        oc_controls(0.1, -0.2, 0, 0, 0, 0, 0, 0, 0);
        while (get(OC_T) < 5560) { oc_step(50); marks.push_back(mark()); }
        oc_auto(OC_AUTO_RETURN);
        while (get(OC_T) < 6000) { oc_step(50); marks.push_back(mark()); }
    };
    auto agree = [&](const std::vector<Mark>& a, const std::vector<Mark>& b) {
        if (a.size() != b.size()) return -2;
        for (size_t i = 0; i < a.size(); ++i) if (!same(a[i], b[i])) return (int)i;
        return -1;
    };
    std::vector<Mark> a, b, c;
    pilot(1, 0, a);
    const double shown = get(OC_FD_VALID);
    pilot(0, 0, b);
    pilot(0, 0.001, c);
    std::printf("  the pilot's climb, %zu marks: with the director and without, apart at %d (-1: never); its throttle 0.999 for a second, apart at "
                "mark %d\n", a.size(), agree(a, b), agree(a, c));
    CHECK(shown == 1, "the director was on");
    CHECK(agree(a, b) == -1, "the director changed the pilot's flight at mark %d", agree(a, b));
    CHECK(agree(a, c) == 60, "a throttle of 0.999 for a second (from step 3000) parts the flights at mark %d, not 60", agree(a, c));
    a.clear(); b.clear();
    crew(1, a);
    crew(0, b);
    std::printf("  the crew's flight to orbit, %zu marks: apart at %d\n", a.size(), agree(a, b));
    CHECK(agree(a, b) == -1 && a.size() > 700, "the director changed the crew's flight at mark %d of %zu", agree(a, b), a.size());
    a.clear(); b.clear();
    home(1, a);
    home(0, b);
    std::printf("  the flight home, the pilot's for a minute in the entry, %zu marks: apart at %d\n", a.size(), agree(a, b));
    CHECK(agree(a, b) == -1 && a.size() > 400, "the director changed the flight home at mark %d of %zu", agree(a, b), a.size());
}

// A crew asked for and refused changes nothing but its refusal's readout (the house rule: a refused write is a
// no-op): the pilot flying the climb at 100 s, full power, asks for the deck's landing, its take-off and docking,
// each refused so far from the Ring; the flight, every readout of it, and the director's cue are then what they
// are when nothing was asked, to the bit, a second on. (The audit of 60e2582: the director took up the guidance
// afresh before the refusal, and the pitch cue jumped from 52.675 to 51.814 degrees; the pilot's air law and the
// attitude hold were reset too.)
void refusedChangesNothing() {
    const int asks[] = {-1, OC_AUTO_DECK, OC_AUTO_TAKEOFF, OC_AUTO_DOCK};
    const char* names[] = {"nothing", "the deck's landing", "the take-off", "docking"};
    double first[OC_COUNT];
    double r0[3], v0[3];
    for (int k = 0; k < 4; ++k) {
        oc_reset(LAT, LON, HDG);
        while (get(OC_T) < 100) oc_step(1);
        oc_auto(OC_AUTO_OFF);
        oc_controls(0, 0, 0, 1, 0, 0, 0, 0, 0);
        oc_step(50);
        if (asks[k] >= 0) oc_auto(asks[k]);
        const double who = get(OC_AUTO);
        oc_step(50);
        double r[3], v[3];
        oc_eci(r, v);
        std::printf("  %s asked: flying %.0f after the call; a second on, the pitch cue %.4f deg, the pitch %.4f deg\n", names[k], who, get(OC_FD_PITCH_DEG),
                    get(OC_PITCH_DEG));
        if (k == 0) { std::memcpy(first, oc_out(), sizeof first); std::memcpy(r0, r, sizeof r0); std::memcpy(v0, v, sizeof v0); continue; }
        CHECK(who == OC_AUTO_OFF, "%s was not refused: %.0f flies", names[k], who);
        CHECK(std::memcmp(first, oc_out(), sizeof first) == 0 && std::memcmp(r0, r, sizeof r0) == 0 && std::memcmp(v0, v, sizeof v0) == 0,
              "%s, refused, changed the flight: the pitch cue %.4f deg", names[k], get(OC_FD_PITCH_DEG));
    }
}

// A pilot who lets the brakes go before the crew's window (20 s) and rolls is cued as the crew would fly a rolling
// craft, its roll's power down the runway and the rotation at 95 m/s, not as one waiting at rest with the brakes
// on: the crew, handed a craft already rolling, takes it up rolling. (Found playing the page: the director cued
// HOLD, the thrust at nought, at 96 m/s.) At rest before the window, the cue is still the hold.
void anEarlyRollIsCuedAsARoll() {
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    oc_step(100);
    const double heldPhase = get(OC_FD_PHASE), heldThrottle = get(OC_FD_THROTTLE);
    oc_controls(0, 0, 0, 1, 0, 0, 0, 1, 0);   // the brakes off, full power, at 2 s
    while (get(OC_T) < 5) oc_step(1);
    const double rollTas = get(OC_TAS), rollPhase = get(OC_FD_PHASE), rollThrottle = get(OC_FD_THROTTLE);
    while (get(OC_T) < 12) oc_step(1);
    std::printf("  at rest at 2 s: phase %.0f, throttle %.2f; rolling at 5 s, %.0f m/s: phase %.0f, throttle %.2f; at 12 s, %.0f m/s: phase %.0f\n", heldPhase,
                heldThrottle, rollTas, rollPhase, rollThrottle, get(OC_TAS), get(OC_FD_PHASE));
    CHECK(heldPhase == OC_FD_PH_HOLD && heldThrottle == 0, "at rest before the window: phase %.0f, throttle %.2f", heldPhase, heldThrottle);
    CHECK(rollTas > 10 && rollTas < 95 && rollPhase == OC_FD_PH_ROLL && rollThrottle > 0.5, "rolling at %.0f m/s: phase %.0f, throttle %.2f", rollTas, rollPhase,
          rollThrottle);
    CHECK(get(OC_TAS) > 95 && get(OC_FD_PHASE) == OC_FD_PH_ROTATE, "past 95 m/s at %.0f: phase %.0f", get(OC_TAS), get(OC_FD_PHASE));
}

// Where the craft has a display of its own the director says nothing: near the Ring, holding on the port or
// over the deck, docked; and while the approach, docking or the deck landing fly.
void quietWhereOthersShow() {
    oc_reset(LAT, LON, HDG);
    while (get(OC_PHASE) != OC_PH_ORBIT) oc_step(50);
    oc_step(250);
    oc_auto(OC_AUTO_OFF);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
    oc_step(1);
    CHECK(get(OC_FD_VALID) == 1 && get(OC_FD_PHASE) == OC_FD_PH_ORBIT, "in orbit, by hand, 25 km out: the crew's orbit phase, %.0f", get(OC_FD_PHASE));
    oc_auto(OC_AUTO_APPROACH);
    oc_step(1);
    CHECK(get(OC_FD_VALID) == 0, "the approach flies: quiet");
    while (get(OC_PORT_RANGE) > 5 || get(OC_T) < 1600) oc_step(50);   // held off the hub
    oc_auto(OC_AUTO_OFF);
    oc_step(1);
    CHECK(get(OC_FD_VALID) == 0, "by hand %.0f m from the Ring's centre: quiet", get(OC_RING_RANGE));
    oc_sas(OC_SAS_PORT);
    oc_step(1);
    CHECK(get(OC_FD_VALID) == 0, "on the port hold: quiet");
    oc_auto(OC_AUTO_DOCK);
    while (oc_dock_out()[OC_DOCK_DOCKED] < 0.5 && get(OC_T) < 5000) oc_step(50);
    CHECK(get(OC_FD_VALID) == 0, "docking, then docked: quiet");
    CHECK(oc_dock_out()[OC_DOCK_DOCKED] > 0.5, "docked");
    oc_undock();
    oc_auto(OC_AUTO_OFF);
    oc_sas(OC_SAS_HOLD);
    oc_step(1);
    CHECK(get(OC_FD_VALID) == 0, "let go at the hub: quiet");
    CHECK(finite(), "finite");
}

// ---- a person who flies by the director alone --------------------------------------------------------

// They see the cues and the craft's attitude a reaction time late, 0.3 s, and move the stick in proportion
// to each cue's error, to its stops: in the air the stick moves the pitch and bank the law holds, and a
// pitch error of 10 degrees (or a bank error of 60) is full stick; above the air it moves the rates, and 10
// degrees off in pitch or heading (20 in bank) is full stick. The throttle they move toward its cue at the
// keys' rate, 0.6 a second, or slam it full (Z) and shut (X) when the cue is full or nothing; the gear when
// its cue changes; the brakes off once the crew's hold is over, and on once down on the runway again.
// Nothing else: no runway, no horizon, no orbit's numbers. A person may also lead the cue, moving the stick
// for where its error is going as well as where it is (McRuer's pilot does where the craft lags): lead s.
struct Pilot {
    static const int DELAY = 15;   // steps: 0.3 s
    double fullBank = 60;          // degrees of bank error that is full stick in the air
    bool taper = true;             // false: the throttle full until the cue says shut, its taper ignored
    double lead = 0;               // s: the error's rate counted in, times this
    struct Seen { double valid, phase, pitch, hdg, bank, thr, gear, aPitch, aHdg, aRoll, airLaw, t; };
    Seen seen[DELAY + 1], last{};
    long n = 0, steady = 0, after = 0;
    double throttle = 0, brake = 1, was[3] = {0, 0, 0};
    double worstPitch = 0, worstBank = 0, sumPitch = 0, sumBank = 0, worstAt = 0, worstPitchAt = 0;
    int gear = 1;

    void look() {
        seen[n % (DELAY + 1)] = {get(OC_FD_VALID), get(OC_FD_PHASE), get(OC_FD_PITCH_DEG), get(OC_FD_HDG_DEG), get(OC_FD_BANK_DEG), get(OC_FD_THROTTLE),
                                 get(OC_FD_GEAR), get(OC_PITCH_DEG), get(OC_HDG_DEG), get(OC_ROLL_DEG), get(OC_AIR_LAW), get(OC_T)};
        ++n;
    }
    // What they see now: the oldest look still in mind.
    const Seen& now() const { return seen[n <= DELAY ? 0 : n % (DELAY + 1)]; }

    void fly() {
        look();
        const Seen& s = now();
        double pitch = 0, roll = 0, yaw = 0;
        if (s.valid > 0.5) {
            const double ePitch = s.pitch - s.aPitch, eBank = wrap180(s.bank - s.aRoll), eHdg = wrap180(s.hdg - s.aHdg);
            const double k = n > 1 ? lead / OC_DT : 0;   // the lead: the error's change over the step, as a rate
            const double lPitch = ePitch + k * (ePitch - was[0]), lBank = eBank + k * wrap180(eBank - was[1]), lHdg = eHdg + k * wrap180(eHdg - was[2]);
            was[0] = ePitch; was[1] = eBank; was[2] = eHdg;
            pitch = std::fmax(-1.0, std::fmin(1.0, lPitch / 10));
            if (s.airLaw > 0.5) roll = std::fmax(-1.0, std::fmin(1.0, lBank / fullBank));
            else {
                roll = std::fmax(-1.0, std::fmin(1.0, lBank / 20));
                yaw = std::fmax(-1.0, std::fmin(1.0, lHdg / 10));
            }
            // How closely the cues are flown, from the climb to the cut, where they move smoothly: not in the 5 s
            // after a step in a cue (a new phase, the turn's bank, the insertion's first pitch).
            if (std::fabs(s.pitch - last.pitch) > 0.5 || std::fabs(wrap180(s.bank - last.bank)) > 0.5 || s.phase != last.phase) after = n + 250;
            if (n > after && s.phase >= OC_FD_PH_CLIMB && s.phase <= OC_FD_PH_INSERT) {
                ++steady;
                sumPitch += std::fabs(ePitch);
                sumBank += std::fabs(eBank);
                if (std::fabs(ePitch) > worstPitch) { worstPitch = std::fabs(ePitch); worstPitchAt = s.t; }
                if (std::fabs(eBank) > worstBank) { worstBank = std::fabs(eBank); worstAt = s.t; }
            }
            last = s;
            if (s.thr <= 0.0 && throttle > 0) throttle = 0;                             // X
            else if ((s.thr >= 1.0 || !taper) && throttle < 0.9) throttle = 1;          // Z
            else if (taper) throttle += std::fmax(-0.6, std::fmin(0.6, 3 * (s.thr - throttle))) * OC_DT;   // Shift, Ctrl
            throttle = std::fmax(0.0, std::fmin(1.0, throttle));
            gear = s.gear > 0.5;
            const bool down = s.phase == OC_FD_PH_ROLLOUT || s.phase == OC_FD_PH_STOPPED;
            brake = s.phase == OC_FD_PH_HOLD || s.phase == OC_FD_PH_STOPPED ? 1 : down && s.aPitch < 1 ? 0.8 : 0;   // the nose wheel down first
        }
        oc_controls(pitch, roll, yaw, throttle, 0, 0, 0, gear, brake);
    }
};

struct End { double t, apo, peri, inc, prop, ring; bool ok; };

// Ten seconds after the burn ends, its engine's last thrust and all.
End settle(double tEnd) {
    while (get(OC_T) < tEnd + 10) oc_step(1);
    return End{tEnd, get(OC_APO), get(OC_PERI), get(OC_INC_DEG), get(OC_PROP), get(OC_RING_RANGE), get(OC_CRASHED) == 0};
}

// The person flies from the brakes on at 17C until the director says the orbit is made and they have shut
// the throttle; then ten seconds on.
struct Flight { End end; double liftoff, cut, maxQ, maxG; bool made; };
Flight flyByCues(Pilot& p) {
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    Flight f{{}, -1, -1, 0, 0, false};
    while (get(OC_T) < 1500 && get(OC_CRASHED) == 0) {
        p.fly();
        oc_step(1);
        if (f.liftoff < 0 && get(OC_ON_GROUND) == 0 && get(OC_ALT) > 10) f.liftoff = get(OC_T);
        f.maxQ = std::fmax(f.maxQ, get(OC_QBAR));
        if (get(OC_T) > 1) f.maxG = std::fmax(f.maxG, get(OC_G));
        if (f.cut < 0 && get(OC_FD_PHASE) == OC_FD_PH_ORBIT) f.cut = get(OC_T);
        if (f.cut > 0 && p.throttle == 0 && get(OC_T) > f.cut + 1) break;
        if (!finite()) break;
    }
    f.made = f.cut > 0 && get(OC_CRASHED) == 0 && finite();
    if (f.made) f.end = settle(get(OC_T));
    return f;
}

// A person flying by the director's cues alone, as above, takes off from 17C and reaches a round orbit at
// the Ring's height: both ends of the orbit within 10 km of 500 km, inclined within 0.3 degrees of the
// crew's, the cues flown within 5 degrees where they move smoothly (half a degree on the mean). Measured ten
// seconds after the burn ends, and the crew's own flight the same way, beside it. Shown able to fail: the
// same person ignoring the throttle cue's taper, full until it says shut, overshoots by more than the 10 km.
// And what a person who grabs for the bank, full stick at 30 degrees, meets: a roll oscillation at the
// insertion's start, where the cue steps 15 degrees up and the hand law is still the air's in air too thin
// for its roll (to 200 Pa).
void flownToOrbit() {
    oc_reset(LAT, LON, HDG);
    while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 1500 && get(OC_CRASHED) == 0) oc_step(1);
    const End crew = settle(get(OC_T));
    std::printf("  the crew: engine off at %.1f s, 10 s later %.1f x %.1f km, inclined %.2f deg, %.0f kg left, the Ring %.1f km off\n", crew.t,
                crew.apo / 1000, crew.peri / 1000, crew.inc, crew.prop, crew.ring / 1000);
    CHECK(crew.ok && std::fabs(crew.apo - 500000) < 5000 && std::fabs(crew.peri - 500000) < 5000, "the crew's %.1f x %.1f km", crew.apo / 1000, crew.peri / 1000);

    Pilot p;
    const Flight f = flyByCues(p);
    CHECK(f.made, "the director never said orbit: %.0f s, crashed %.0f", get(OC_T), get(OC_CRASHED));
    if (!f.made) return;
    const End& e = f.end;
    std::printf("  by the cues: off the ground at %.1f s, the cue to shut at %.1f s, shut at %.1f s, 10 s later %.1f x %.1f km, inclined %.2f deg, "
                "%.0f kg left, the Ring %.1f km off; max q %.1f kPa, %.2f g\n", f.liftoff, f.cut, e.t, e.apo / 1000, e.peri / 1000, e.inc, e.prop,
                e.ring / 1000, f.maxQ / 1000, f.maxG);
    std::printf("  the cues flown, from the climb to the cut where they move smoothly (%.0f s): pitch within %.2f deg at worst (%.0f s; mean %.3f), bank %.2f (%.0f s; mean %.3f)\n",
                p.steady * OC_DT, p.worstPitch, p.worstPitchAt, p.sumPitch / std::fmax(1.0, (double)p.steady), p.worstBank, p.worstAt, p.sumBank / std::fmax(1.0, (double)p.steady));
    CHECK(std::fabs(e.apo - 500000) < 10000 && std::fabs(e.peri - 500000) < 10000, "by the cues %.1f x %.1f km", e.apo / 1000, e.peri / 1000);
    CHECK(std::fabs(e.inc - crew.inc) < 0.3, "inclined %.2f deg, the crew %.2f", e.inc, crew.inc);
    CHECK(f.maxQ < 40000 && f.maxG < 3.0, "max q %.0f Pa, %.2f g", f.maxQ, f.maxG);
    CHECK(p.worstPitch < 5 && p.worstBank < 5 && p.sumPitch < 0.5 * p.steady && p.sumBank < 0.5 * p.steady && p.steady * OC_DT > 400,
          "the cues flown within %.1f deg in pitch, %.1f in bank, over %.0f s", p.worstPitch,
          p.worstBank, p.steady * OC_DT);

    Pilot full;
    full.taper = false;
    const Flight g = flyByCues(full);
    std::printf("  the throttle full until the cue says shut: %.1f x %.1f km\n", g.end.apo / 1000, g.end.peri / 1000);
    CHECK(g.made && std::fabs(g.end.apo - 500000) > 10000, "the taper ignored, still within 10 km: %.1f km", g.end.apo / 1000);

    Pilot eager;
    eager.fullBank = 30;
    const Flight h = flyByCues(eager);
    std::printf("  full stick at 30 deg of bank error: the bank %.0f deg off its cue at %.0f s; %s %.1f x %.1f km\n", eager.worstBank, eager.worstAt,
                h.made ? "on to" : "no orbit,", h.end.apo / 1000, h.end.peri / 1000);
}

// The flight home, flown by a person by the cues alone: the crew flies it from the insertion orbit (engaged
// at 800 s, as test_return's lands_from_insertion) until they take the controls; then the person, as above
// and leading the cue by 0.4 s, flies it to a stop. From the wait for the pass (the burn theirs as well),
// from the fall to the air, and on final. Each lands as the flight home's own landings are judged
// (orbit_return.h, and the Monte Carlo's): down in the touchdown zone, its first 900 m, within 3 m of the
// centreline, stopped on the runway, the heat, the load and the dynamic pressure inside their limits; and the
// sink at the touch under 5 m/s, firm where the crew's is 0.74: the flare is 2 s long, quick for a hand 0.3 s
// late. Beside it, from the fall to the air, the person without the lead, who lags the pitch cue in the
// entry's bank reversals (at 70 degrees of bank the air law's pitch target turns the nose mostly in yaw) and
// passes 2.5 g.
void flownHome() {
    struct Home { int phase; double tdAlong, tdOff, tdSink, tdSpeed, stopAlong, stopOff, heat, load, qbar; bool crashed, touched, stopped; };
    auto fly = [](double from, double lead) {
        oc_reset(LAT, LON, HDG);
        while (get(OC_T) < 800) oc_step(50);
        oc_auto(OC_AUTO_RETURN);
        while (get(OC_T) < from) oc_step(10);
        Home h{};
        h.phase = (int)ret(OC_RET_PHASE);
        oc_auto(OC_AUTO_OFF);
        Pilot p;
        p.lead = lead;
        p.gear = get(OC_GEAR) > 0.5;
        p.throttle = 0;
        p.brake = 0;
        const double t0 = get(OC_T);
        while (get(OC_T) < t0 + 8000 && get(OC_CRASHED) == 0 && ret(OC_RET_STOPPED) == 0) {
            p.fly();
            oc_step(1);
        }
        h.crashed = get(OC_CRASHED) > 0;
        h.touched = ret(OC_RET_TOUCHED) > 0;
        h.stopped = ret(OC_RET_STOPPED) > 0;
        h.tdAlong = ret(OC_RET_TD_ALONG); h.tdOff = ret(OC_RET_TD_OFF); h.tdSink = ret(OC_RET_TD_SINK); h.tdSpeed = ret(OC_RET_TD_SPEED);
        h.stopAlong = ret(OC_RET_STOP_ALONG); h.stopOff = ret(OC_RET_STOP_OFF);
        h.heat = ret(OC_RET_HEAT_PEAK); h.load = ret(OC_RET_LOAD_PEAK); h.qbar = ret(OC_RET_QBAR_PEAK);
        return h;
    };
    auto print = [](const char* who, const Home& h) {
        std::printf("  %s: %s; down %.0f m past the threshold, %.2f m off the centreline, sinking %.2f m/s at %.1f m/s; stopped %.0f m down, %.2f m off; "
                    "heat %.0f kW/m2, load %.2f g, q %.1f kPa at most\n", who, h.crashed ? "CRASHED" : h.stopped ? "stopped" : "not stopped", h.tdAlong, h.tdOff,
                    h.tdSink, h.tdSpeed, h.stopAlong, h.stopOff, h.heat / 1000, h.load, h.qbar / 1000);
    };
    struct Leg { double from; const char* where; };
    const Leg legs[] = {{2600, "taken waiting for the pass"}, {4000, "taken falling to the air"}, {7500, "taken on final"}};
    for (const Leg& l : legs) {
        const Home h = fly(l.from, 0.4);
        char who[96];
        std::snprintf(who, sizeof who, "%s (%.0f s, phase %d)", l.where, l.from, h.phase);
        print(who, h);
        CHECK(!h.crashed && h.touched && h.stopped, "%s: crashed %d, touched %d, stopped %d", l.where, h.crashed, h.touched, h.stopped);
        CHECK(h.tdAlong > 0 && h.tdAlong < OC_RET_ZONE_M && std::fabs(h.tdOff) < 3, "%s: down %.0f m in, %.2f m off", l.where, h.tdAlong, h.tdOff);
        CHECK(h.stopAlong < OC_RET_RUNWAY_M && std::fabs(h.stopOff) < OC_RET_RUNWAY_HALF_M, "%s: stopped %.0f m down, %.2f m off", l.where, h.stopAlong, h.stopOff);
        CHECK(h.heat < OC_RET_HEAT_LIMIT && h.load < OC_RET_LOAD_LIMIT && h.qbar < OC_RET_QBAR_LIMIT, "%s: %.0f W/m2, %.2f g, %.0f Pa", l.where, h.heat, h.load, h.qbar);
        CHECK(h.tdSink < 5, "%s: down at %.2f m/s", l.where, h.tdSink);
    }
    print("taken falling to the air, the person without the lead", fly(4000, 0));
}


// ---- the goal ---------------------------------------------------------------------------------------------

double fdo(int i) { return oc_fd_out()[i]; }
const char* legName(int leg) {
    static const char* const names[] = {"none", "climb", "rendezvous", "dock", "way in", "deck", "let go", "lift", "home", "arrived"};
    return leg >= 0 && leg <= OC_FD_LEG_ARRIVED ? names[leg] : "?";
}

// The crew to orbit, and 5 s more with the hands on and off everything.
void crewToOrbitThenHands() {
    oc_reset(LAT, LON, HDG);
    while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 1500) oc_step(50);
    oc_auto(OC_AUTO_OFF);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
    oc_step(250);
}

// The goal is said, read back and kept: none said at a reset; a number that is no goal is refused and changes nothing;
// its block reads out; and with none said the state's hash is what it was before there were goals, while a goal said is
// in it.
void goalReadsOut() {
    oc_reset(LAT, LON, HDG);
    CHECK(oc_fd_out_len() == OC_FDO_COUNT, "the block is %d long", oc_fd_out_len());
    CHECK(fdo(OC_FDO_GOAL) == OC_FD_GOAL_CREW && fdo(OC_FDO_LEG) == 0 && fdo(OC_FDO_NO) == 0, "none said at a reset: %.0f", fdo(OC_FDO_GOAL));
    oc_step(100);
    const unsigned none = oc_hash();
    CHECK(oc_fd_goal(OC_FD_GOAL_DOCK) == OC_FD_GOAL_DOCK && fdo(OC_FDO_GOAL) == OC_FD_GOAL_DOCK, "the dock said: %.0f", fdo(OC_FDO_GOAL));
    CHECK(oc_hash() != none, "a goal said is in the hash");
    CHECK(oc_fd_goal(-1) == OC_FD_GOAL_DOCK && oc_fd_goal(OC_FD_GOAL_COUNT) == OC_FD_GOAL_DOCK && fdo(OC_FDO_GOAL) == OC_FD_GOAL_DOCK, "no goal is refused");
    CHECK(oc_fd_goal(OC_FD_GOAL_CREW) == OC_FD_GOAL_CREW && oc_hash() == none, "unsaid, the hash is what it was: %08x, %08x", oc_hash(), none);
    oc_fd_goal(OC_FD_GOAL_HOME);
    oc_reset(LAT, LON, HDG);
    CHECK(fdo(OC_FDO_GOAL) == OC_FD_GOAL_CREW, "a reset unsays it");
    CHECK(finite(), "finite");
}

// Whatever the goal, the same controls give the same flight: a person's take-off and climb by the cues to the dock, their
// controls kept, and flown again under each goal and with the director off, the flight's hash and the place the same at
// every step. And the cues toward orbit are the cues there were before there were goals: the person flying by them
// flies the same flight to the bit. Shown able to fail as leaves_the_flight_alone is: a throttle a thousandth off for a second.
void goalLeavesTheFlightAlone() {
    struct C { double p, r, y, thr; int gear; double brake; };
    std::vector<C> flownBy;
    std::vector<unsigned> hashes;
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    oc_fd_goal(OC_FD_GOAL_DOCK);
    Pilot p;
    for (int i = 0; i < 9000; ++i) {
        p.fly();
        flownBy.push_back({oc::hands.pitch, oc::hands.roll, oc::hands.yaw, oc::hands.throttle, oc::hands.gearDown, oc::hands.brake});
        oc_step(1);
        hashes.push_back(oc_flight_hash());
    }
    std::printf("  the person by the dock's cues: 180 s, %.1f km up at %.0f m/s\n", get(OC_ALT) / 1000, get(OC_TAS));
    CHECK(get(OC_ALT) > 20000 && get(OC_CRASHED) == 0, "the climb: %.0f m", get(OC_ALT));
    for (int goal = -1; goal < OC_FD_GOAL_COUNT + 1; ++goal) {   // -1: the director off; one past the last: the throttle spoiled
        oc_reset(LAT, LON, HDG);
        oc_auto(OC_AUTO_OFF);
        const bool spoiled = goal == OC_FD_GOAL_COUNT;
        if (goal < 0) oc_fd(0);
        else oc_fd_goal(spoiled ? OC_FD_GOAL_HOME : goal);
        long apart = 0;
        for (size_t i = 0; i < flownBy.size(); ++i) {
            const C& c = flownBy[i];
            oc_controls(c.p, c.r, c.y, spoiled && i >= 3000 && i < 3050 ? c.thr * 0.999 : c.thr, 0, 0, 0, c.gear, c.brake);
            oc_step(1);
            apart += oc_flight_hash() != hashes[i];
        }
        if (spoiled) { std::printf("  the throttle a thousandth off for a second: %ld steps apart\n", apart); CHECK(apart > 1000, "not told apart"); }
        else CHECK(apart == 0, "goal %d: %ld steps apart", goal, apart);
    }
    // What the law asks toward orbit (OC_FDO_TO_*) is the cue there was before there were goals: a person's 400 s by the old
    // cues, their controls kept, flown again with orbit said, and at every step the two the same to the bit. (The cue itself
    // is another now: with a goal said it is not let step. made_for_a_hand.)
    struct Asked { double valid, pitch, hdg, bank, thr; };
    std::vector<Asked> asked;
    flownBy.clear();
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    Pilot q;
    for (int i = 0; i < 20000; ++i) {
        q.fly();
        flownBy.push_back({oc::hands.pitch, oc::hands.roll, oc::hands.yaw, oc::hands.throttle, oc::hands.gearDown, oc::hands.brake});
        oc_step(1);
        asked.push_back({get(OC_FD_VALID), get(OC_FD_PITCH_DEG), get(OC_FD_HDG_DEG), get(OC_FD_BANK_DEG), get(OC_FD_THROTTLE)});
    }
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    oc_fd_goal(OC_FD_GOAL_ORBIT);
    long other = 0, moved = 0;
    for (size_t i = 0; i < flownBy.size(); ++i) {
        const C& c = flownBy[i];
        oc_controls(c.p, c.r, c.y, c.thr, 0, 0, 0, c.gear, c.brake);
        oc_step(1);
        const Asked& a = asked[i];
        other += get(OC_FD_VALID) != a.valid || fdo(OC_FDO_TO_PITCH_DEG) != a.pitch || fdo(OC_FDO_TO_HDG_DEG) != a.hdg || fdo(OC_FDO_TO_BANK_DEG) != a.bank || fdo(OC_FDO_TO_THROTTLE) != a.thr;
        moved += get(OC_FD_PITCH_DEG) != a.pitch;
    }
    std::printf("  400 s by the old cues, flown again with orbit said: what the law asks is another at %ld steps of 20000; the cue shown at %ld\n", other, moved);
    CHECK(other == 0, "the law toward orbit is not the one before goals: %ld steps", other);
    CHECK(moved > 100, "the cue shown never differed from the law's: %ld", moved);
}

// From wherever the craft is, the leg that leads to the goal: on the runway, in the climb, in orbit within the approach's
// reach of the Ring and far out of it, docked. Where no law flies the stretch, or none is shadowed yet, there is no cue
// and the reason is read out: never silence without one.
void goalPicksTheLeg() {
    struct Want { int goal, leg, no; bool cue; };
    auto check = [](const char* where, const Want* wants, int n) {
        for (int i = 0; i < n; ++i) {
            const Want& w = wants[i];
            oc_fd_goal(w.goal);
            oc_step(2);
            std::printf("  %s, goal %d: leg %s, cue %.0f, why not %.0f, arrived %.0f, phase %.0f\n", where, w.goal, legName((int)fdo(OC_FDO_LEG)), get(OC_FD_VALID),
                        fdo(OC_FDO_NO), fdo(OC_FDO_ARRIVED), get(OC_FD_PHASE));
            CHECK(fdo(OC_FDO_LEG) == w.leg && fdo(OC_FDO_NO) == w.no && (get(OC_FD_VALID) > 0.5) == w.cue, "%s, goal %d: leg %.0f, no %.0f, valid %.0f", where,
                  w.goal, fdo(OC_FDO_LEG), fdo(OC_FDO_NO), get(OC_FD_VALID));
            CHECK(get(OC_FD_VALID) > 0.5 || fdo(OC_FDO_NO) != 0 || fdo(OC_FDO_LEG) == OC_FD_LEG_ARRIVED || fdo(OC_FDO_ARRIVED) == 1 || w.goal == OC_FD_GOAL_NONE,
                  "%s, goal %d: silence, and no reason", where, w.goal);
        }
    };
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    const Want runway[] = {{OC_FD_GOAL_NONE, OC_FD_LEG_NONE, 0, false}, {OC_FD_GOAL_ORBIT, OC_FD_LEG_CLIMB, 0, true}, {OC_FD_GOAL_DOCK, OC_FD_LEG_CLIMB, 0, true},
                           {OC_FD_GOAL_PAD, OC_FD_LEG_CLIMB, 0, true}, {OC_FD_GOAL_HOME, OC_FD_LEG_HOME, 0, true}};
    check("on the runway", runway, 5);
    CHECK(get(OC_FD_PHASE) == OC_FD_PH_ROLLOUT || get(OC_FD_PHASE) == OC_FD_PH_STOPPED, "home, on the runway: the flight home's last, %.0f", get(OC_FD_PHASE));
    oc_step(200);
    CHECK(fdo(OC_FDO_ARRIVED) == 1, "home, stopped on 17C: arrived");

    oc_reset(LAT, LON, HDG);
    while (get(OC_T) < 150) oc_step(50);
    oc_auto(OC_AUTO_OFF);
    const Want climb[] = {{OC_FD_GOAL_DOCK, OC_FD_LEG_CLIMB, 0, true}, {OC_FD_GOAL_HOME, OC_FD_LEG_HOME, 0, true}, {OC_FD_GOAL_PAD, OC_FD_LEG_CLIMB, 0, true}};
    check("150 s into the climb", climb, 3);

    crewToOrbitThenHands();
    std::printf("  in orbit, %.1f km from the Ring\n", get(OC_RING_RANGE) / 1000);
    const Want near[] = {{OC_FD_GOAL_ORBIT, OC_FD_LEG_CLIMB, 0, true}, {OC_FD_GOAL_DOCK, OC_FD_LEG_DOCK, 0, true},
                         {OC_FD_GOAL_PAD, OC_FD_LEG_DECK, 0, true}, {OC_FD_GOAL_HOME, OC_FD_LEG_HOME, 0, true}, {OC_FD_GOAL_NONE, OC_FD_LEG_NONE, 0, false}};
    check("in orbit, within reach", near, 5);
    oc_fd_goal(OC_FD_GOAL_ORBIT);
    oc_step(2);
    CHECK(fdo(OC_FDO_ARRIVED) == 1 && get(OC_FD_PHASE) == OC_FD_PH_ORBIT && get(OC_FD_THROTTLE) == 0, "to orbit, in orbit: arrived, the engine off");

    // the same orbit, a tenth of a radian on round it: 690 km from the Ring
    const double turn = 0.1;
    oc::g.r = oc::rotateAbout(oc::g.r, oc::ring.normal, turn);
    oc::g.v = oc::rotateAbout(oc::g.v, oc::ring.normal, turn);
    oc_step(1);
    std::printf("  and %.0f km from it\n", get(OC_RING_RANGE) / 1000);
    const Want far[] = {{OC_FD_GOAL_ORBIT, OC_FD_LEG_CLIMB, 0, true}, {OC_FD_GOAL_DOCK, OC_FD_LEG_RENDEZVOUS, OC_FD_NO_WAY_YET, false},
                        {OC_FD_GOAL_PAD, OC_FD_LEG_RENDEZVOUS, OC_FD_NO_WAY_YET, false}, {OC_FD_GOAL_HOME, OC_FD_LEG_HOME, 0, true}};
    check("in orbit, out of reach", far, 4);

    crewToOrbitThenHands();
    oc_auto(OC_AUTO_DOCK);
    while (oc_dock_out()[OC_DOCK_DOCKED] < 0.5 && get(OC_T) < 5000) oc_step(50);
    oc_auto(OC_AUTO_OFF);
    const Want docked[] = {{OC_FD_GOAL_DOCK, OC_FD_LEG_ARRIVED, 0, false}, {OC_FD_GOAL_HOME, OC_FD_LEG_LET_GO, OC_FD_NO_ACT, false},
                           {OC_FD_GOAL_PAD, OC_FD_LEG_LET_GO, OC_FD_NO_ACT, false}};
    check("docked", docked, 3);
    CHECK(fdo(OC_FDO_ACT) == OC_FD_ACT_LET_GO, "docked, a pad said: the act is %.0f", fdo(OC_FDO_ACT));

    // at the hold point of the roofed Ring, at rest: the deck's landing is the crew's; and down on a pad
    crewToOrbitThenHands();
    oc_auto(OC_AUTO_APPROACH);
    while (get(OC_PORT_RANGE) > 5 && get(OC_T) < 5000) oc_step(50);
    oc_step(500);
    oc_auto(OC_AUTO_OFF);
    const Want hold[] = {{OC_FD_GOAL_PAD, OC_FD_LEG_DECK, OC_FD_NO_ACT, false}, {OC_FD_GOAL_DOCK, OC_FD_LEG_DOCK, 0, true}};
    check("at the hold point", hold, 2);
    oc_fd_goal(OC_FD_GOAL_PAD);
    oc_step(1);
    CHECK(fdo(OC_FDO_ACT) == OC_FD_ACT_CALL_DECK, "at the hold point, a pad said: the act is %.0f", fdo(OC_FDO_ACT));
    oc_auto(OC_AUTO_DECK);
    while (!oc::g.deck.onDeck && get(OC_T) < 8000 && get(OC_CRASHED) == 0) { oc_step(50); CHECK(fdo(OC_FDO_HAND) == 0, "the deck's landing, and a hand could fly on"); }
    oc_step(1000);
    oc_auto(OC_AUTO_OFF);
    const Want pad[] = {{OC_FD_GOAL_PAD, OC_FD_LEG_ARRIVED, 0, false}, {OC_FD_GOAL_HOME, OC_FD_LEG_LIFT, OC_FD_NO_ACT, false}, {OC_FD_GOAL_DOCK, OC_FD_LEG_LIFT, OC_FD_NO_ACT, false}};
    check("on a pad", pad, 3);
    CHECK(fdo(OC_FDO_ACT) == OC_FD_ACT_CALL_TAKEOFF, "on a pad of the roofed Ring, the dock said: the act is %.0f", fdo(OC_FDO_ACT));
    CHECK(finite(), "finite");
}

// Changing the goal in mid-flight is the same thing, from here to there: a person 300 s into the climb says home, and
// the cues are the flight home's from where the craft is; says the dock again, and they are the climb's, and the very
// cues a director that was never told anything else gives from that state. Nothing of the goal before is carried over.
void goalChangedInFlight() {
    oc_reset(LAT, LON, HDG);
    while (get(OC_T) < 300) oc_step(50);
    oc_auto(OC_AUTO_OFF);
    oc_fd_goal(OC_FD_GOAL_DOCK);
    oc_controls(0, 0, 0, 1, 0, 0, 0, 0, 0);
    oc_step(50);
    const oc::State kept = oc::g;
    oc_step(1);
    const Cmd first = readCmd();
    CHECK(first.valid == 1 && first.phase == OC_FD_PH_INSERT, "to the dock at 301 s: the insertion, %.0f", first.phase);
    oc::g = kept;
    oc_fd_goal(OC_FD_GOAL_HOME);
    oc_step(1);
    const Cmd home = readCmd();
    printCmd("home said at 301 s", home);
    CHECK(home.valid == 1 && home.phase >= OC_FD_PH_COAST && home.phase <= OC_FD_PH_TERMINAL && fdo(OC_FDO_LEG) == OC_FD_LEG_HOME, "home: phase %.0f", home.phase);
    oc::g.r = kept.r; oc::g.v = kept.v; oc::g.q = kept.q; oc::g.w = kept.w; oc::g.n = kept.n; oc::g.prop = kept.prop; oc::g.thr = kept.thr;
    oc::g.torque = kept.torque; oc::g.thetaT = kept.thetaT; oc::g.phiT = kept.phiT; oc::g.atmoLaw = kept.atmoLaw; oc::g.hold = kept.hold; oc::g.holdValid = kept.holdValid;
    oc::g.ret = kept.ret;
    oc_fd_goal(OC_FD_GOAL_DOCK);
    oc_step(1);
    const Cmd again = readCmd();
    printCmd("the dock said again", again);
    CHECK(again.valid == 1 && again.phase == OC_FD_PH_INSERT && fdo(OC_FDO_LEG) == OC_FD_LEG_CLIMB, "the dock again: phase %.0f", again.phase);
    // a director told nothing else, begun in that state: the same first cue but for the insertion's plan, which it too makes afresh
    oc::g = kept;
    oc::g.fd.source = 0;
    oc_step(1);
    const Cmd fresh = readCmd();
    CHECK(sameCmd(again, fresh), "the dock said again is not the way from here");
    if (!sameCmd(again, fresh)) printCmd("from here", fresh);
}

// A person flying by the cues to the dock, from the runway to orbit: the leg changes once, from the climb to what
// follows it, and never back; each cue's phase only goes forward; and the climb's leg lasts until its burn is done and the
// orbit round, within the approach's reach of the Ring. (As first written the leg changed as the periapsis passed 150 km,
// 8 s before the cut: the cue went, and the person was left on 507 x 176 km, 71 km from the Ring.)
void goalDoesNotFlicker() {
    oc_reset(LAT, LON, HDG);
    oc_auto(OC_AUTO_OFF);
    oc_fd_goal(OC_FD_GOAL_DOCK);
    Pilot p;
    int legs = 0, last = -1, back = 0;
    double lastPhase = 0, at = 0, periAt = 0;
    while (get(OC_T) < 1100 && get(OC_CRASHED) == 0) {
        p.fly();
        if (fdo(OC_FDO_LEG) != OC_FD_LEG_CLIMB) oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_step(1);
        const int leg = (int)fdo(OC_FDO_LEG);
        if (leg != last) {
            ++legs;
            std::printf("  %.1f s: leg %s, %.1f x %.1f km\n", get(OC_T), legName(leg), get(OC_APO) / 1000, get(OC_PERI) / 1000);
            if (legs == 2) { at = get(OC_T); periAt = get(OC_PERI); }
        }
        last = leg;
        if (get(OC_FD_VALID) > 0.5) { back += get(OC_FD_PHASE) < lastPhase; lastPhase = get(OC_FD_PHASE); }
    }
    std::printf("  %d legs, the cue's phase back %d times; %.1f x %.1f km, the Ring %.1f km off\n", legs, back, get(OC_APO) / 1000, get(OC_PERI) / 1000, get(OC_RING_RANGE) / 1000);
    CHECK(legs == 2 && last != OC_FD_LEG_CLIMB && back == 0 && get(OC_CRASHED) == 0, "%d legs, the last %s, back %d", legs, legName(last), back);
    CHECK(at > 600 && periAt > 480000, "the climb's leg ended at %.0f s, the orbit's low end at %.1f km: the burn was not done", at, periAt / 1000);
    CHECK(std::fabs(get(OC_APO) - 500000) < 10000 && std::fabs(get(OC_PERI) - 500000) < 10000 && get(OC_RING_RANGE) < OC_DOCK_ENGAGE_M && last == OC_FD_LEG_DOCK,
          "to the dock by the cues: %.1f x %.1f km, the Ring %.1f km off, leg %s", get(OC_APO) / 1000, get(OC_PERI) / 1000, get(OC_RING_RANGE) / 1000, legName(last));
}


// ---- a person on the small thrusters, by the cues alone -----------------------------------------------------

// Near the Ring the craft is flown by its small thrusters, and the cue is which hold to set and which way to push. This
// person sees the cue `late` seconds late. The hold the cue names they set (a key). On a stick they push each axis in
// proportion to the velocity the cue says is wanting, full at half a metre a second; on the keys a thruster is full on or
// off, and they tap: a tap as long as makes up what they saw wanting (a fiftieth of a second at least, two seconds at
// most), then hands off until they have seen what it did. Nothing else: no range, no reticle.
struct ThrusterHand {
    double late = 0.3;
    bool keys = true;
    bool crossed = false;   // pushes the other way along the craft's own axis: for the test's own test
    double playFrom = -1, playFor = 0;   // s on their watch: from then, for so long, they play instead: full thrust to the right and up
    std::vector<double> seen[4];   // the three velocities wanting, and the hold, as they were
    long n = 0;
    int sas = -1;
    double tap[3] = {0, 0, 0}, dir[3] = {0, 0, 0}, wait[3] = {0, 0, 0};
    double used = 0;   // m/s of the thrusters

    void fly() {
        for (int i = 0; i < 3; ++i) seen[i].push_back(get(OC_FD_VALID) > 0.5 ? fdo(OC_FDO_DV_X + i) : 0);
        seen[3].push_back(get(OC_FD_VALID) > 0.5 ? fdo(OC_FDO_HOLD) : -1);
        const long d = (long)std::lround(late / OC_DT), at = n > d ? n - d : 0;
        ++n;
        const int hold = (int)seen[3][at];
        if (hold > 0 && hold != sas) { oc_sas(hold); sas = hold; }
        double t[3];
        for (int i = 0; i < 3; ++i) {
            const double e = seen[i][at];
            if (!keys) { t[i] = std::fmax(-1.0, std::fmin(1.0, 2 * e)); continue; }
            if (tap[i] > 0) { t[i] = dir[i]; tap[i] -= OC_DT; if (tap[i] <= 0) wait[i] = late + OC_DT; continue; }
            t[i] = 0;
            if (wait[i] > 0) { wait[i] -= OC_DT; continue; }
            if (std::fabs(e) > 0.015) { dir[i] = e > 0 ? 1 : -1; tap[i] = std::fmax(OC_DT, std::fmin(2.0, std::fabs(e) / 0.5)) - OC_DT; t[i] = dir[i]; if (tap[i] <= 0) wait[i] = late + OC_DT; }
        }
        if (crossed) t[0] = -t[0];
        if (playFrom >= 0 && n * OC_DT >= playFrom && n * OC_DT < playFrom + playFor) { t[0] = 0; t[1] = 1; t[2] = -1; tap[0] = tap[1] = tap[2] = 0; }
        used += (std::fabs(t[0]) + std::fabs(t[1]) + std::fabs(t[2])) * 0.5 * OC_DT;
        oc_controls(0, 0, 0, 0, t[0], t[1], t[2], 0, 0);
    }
};

struct Docking { bool docked, crashed; double took, speed, offset, slide, angle, roll, used; int verdict; };
Docking dockByCues(ThrusterHand& h, double limit, double* furthest = nullptr) {
    oc_auto(OC_AUTO_OFF);
    oc_sas(OC_SAS_HOLD);
    oc_fd_goal(OC_FD_GOAL_DOCK);
    const double t0 = get(OC_T);
    while (get(OC_T) - t0 < limit && get(OC_CRASHED) == 0 && oc_dock_out()[OC_DOCK_DOCKED] < 0.5) {
        h.fly();
        oc_step(1);
        if (furthest && h.playFrom >= 0 && h.n * OC_DT > h.playFrom) *furthest = std::fmax(*furthest, oc_dock_out()[OC_DOCK_RADIAL]);
    }
    const double* k = oc_dock_out();
    return {k[OC_DOCK_DOCKED] > 0.5, get(OC_CRASHED) > 0, get(OC_T) - t0, k[OC_DOCK_C_SPEED], k[OC_DOCK_C_OFFSET], k[OC_DOCK_C_SLIDE], k[OC_DOCK_C_ANGLE_DEG],
            k[OC_DOCK_C_ROLL_DEG], h.used, (int)k[OC_DOCK_VERDICT]};
}

// A person docks by the cues alone: from where the crew to orbit leaves the craft, 25 km from the Ring, with no hold
// set, the dock said as the goal. The cue names the hold (the nose on the Ring, then the port's), and which way to push;
// they follow it on the keys or a stick, 0.3, 0.6 and 1.0 s late, to the hold point, onto the axis, into phase with the
// key, and in, and are caught by the port as the crew is, inside every one of the catch's tolerances (orbit_dock.h).
// Beside it the crew's own docking from the same place. Shown able to fail: the same person pushing the other way along
// the craft's own axis (the cue's sign crossed) never arrives.
void dockedByTheCues() {
    crewToOrbitThenHands();
    const oc::State start = oc::g;
    const oc::Controls startHands = oc::hands;
    {
        const double t0 = get(OC_T);
        oc_auto(OC_AUTO_DOCK);
        while (oc_dock_out()[OC_DOCK_DOCKED] < 0.5 && get(OC_CRASHED) == 0 && get(OC_T) - t0 < 3000) oc_step(10);
        const double* k = oc_dock_out();
        std::printf("  the crew: docked in %.0f s at %.3f m/s, %.3f m off the centre\n", get(OC_T) - t0, k[OC_DOCK_C_SPEED], k[OC_DOCK_C_OFFSET]);
    }
    struct Who { double late; bool keys; };
    const Who who[] = {{0.3, true}, {0.6, true}, {1.0, true}, {0.3, false}, {0.6, false}, {1.0, false}};
    for (const Who& w : who) {
        oc::g = start;
        oc::hands = startHands;
        ThrusterHand h;
        h.late = w.late;
        h.keys = w.keys;
        const Docking d = dockByCues(h, 4000);
        std::printf("  by the cues, %.1f s late, on %s: %s in %.0f s; the touch at %.3f m/s, %.3f m off the centre, %.3f m/s across, %.2f deg off the axis, the key %.2f deg; "
                    "%.1f m/s of the thrusters\n", w.late, w.keys ? "the keys" : "a stick", d.crashed ? "CRASHED" : d.docked ? "docked" : "not docked", d.took, d.speed,
                    d.offset, d.slide, d.angle, d.roll, d.used);
        CHECK(d.docked && !d.crashed && d.verdict == OC_DOCK_V_CAPTURED, "%.1f s late, %s: docked %d, crashed %d, verdict %d", w.late, w.keys ? "keys" : "stick", d.docked,
              d.crashed, d.verdict);
        CHECK(d.speed >= OC_DOCK_V_MIN && d.speed <= OC_DOCK_V_MAX && d.offset < OC_DOCK_TOL_OFFSET_M && d.slide < OC_DOCK_TOL_SLIDE &&
              d.angle < OC_DOCK_TOL_ANGLE_DEG && std::fabs(d.roll) < OC_DOCK_TOL_ROLL_DEG, "%.1f s late: the touch", w.late);
        oc_step(400);
        CHECK(fdo(OC_FDO_ARRIVED) == 1 && fdo(OC_FDO_LEG) == OC_FD_LEG_ARRIVED, "docked, and the director does not say arrived");
    }
    // Playing, and then serious: twice on the way the person leaves the cues, 900 s in (lining up at the hold point) for
    // 40 s and 1,000 s in (closing on the port, 60 m from it) for 8 s, at full thrust to the right and up; then follows them
    // again from wherever that has left the craft. The director takes the way up from there. (25 s of it at 1,000 s is
    // into the hub at 14.6 m/s, 22 s in, with the hands still playing: that is the guard's to stop, not a cue's.)
    for (int k = 0; k < 2; ++k) {
        oc::g = start;
        oc::hands = startHands;
        ThrusterHand h;
        h.late = 0.3;
        h.playFrom = k ? 1000 : 900;
        h.playFor = k ? 8 : 40;
        double furthest = 0;
        const Docking d = dockByCues(h, 5000, &furthest);
        std::printf("  playing from %.0f s for %.0f s, to %.0f m off the axis: %s in %.0f s; the touch at %.3f m/s, %.3f m off, %.3f m/s across\n", h.playFrom, h.playFor,
                    furthest, d.crashed ? "CRASHED" : d.docked ? "docked" : "not docked", d.took, d.speed, d.offset, d.slide);
        CHECK(d.docked && !d.crashed && furthest > 20, "playing from %.0f s: docked %d, crashed %d, %.0f m off the axis", h.playFrom, d.docked, d.crashed, furthest);
    }
    oc::g = start;
    oc::hands = startHands;
    ThrusterHand wrong;
    wrong.crossed = true;
    const Docking w = dockByCues(wrong, 2000);
    std::printf("  pushing the other way along the craft: %s after %.0f s, the Ring %.1f km off\n", w.docked ? "docked" : "not docked", w.took, get(OC_RING_RANGE) / 1000);
    CHECK(!w.docked, "the cue's sign crossed, and docked all the same");
}


// Home said while docked: the director says let go (an act, not a cue); let go, it cues the flight home's way out on the
// small thrusters, the nose on the Ring, and the person follows it out along the axis until the flight home's wait
// begins, clear of the Ring, having touched nothing. On the keys and a stick, 0.3, 0.6 and 1.0 s late.
void leavesTheRingByTheCues() {
    crewToOrbitThenHands();
    oc_auto(OC_AUTO_DOCK);
    while (oc_dock_out()[OC_DOCK_DOCKED] < 0.5 && get(OC_T) < 5000) oc_step(50);
    oc_step(400);
    oc_auto(OC_AUTO_OFF);
    const oc::State start = oc::g;
    struct Who { double late; bool keys; };
    const Who who[] = {{0.3, true}, {0.6, true}, {1.0, true}, {0.3, false}, {1.0, false}};
    for (const Who& w : who) {
        oc::g = start;
        oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_fd_goal(OC_FD_GOAL_HOME);
        CHECK(fdo(OC_FDO_LEG) == OC_FD_LEG_LET_GO && fdo(OC_FDO_NO) == OC_FD_NO_ACT, "docked, home said: leg %.0f, no %.0f", fdo(OC_FDO_LEG), fdo(OC_FDO_NO));
        oc_undock();
        ThrusterHand h;
        h.late = w.late;
        h.keys = w.keys;
        const double t0 = get(OC_T);
        double fastest = 0;
        bool cued = true;
        while (get(OC_T) - t0 < 3000 && get(OC_CRASHED) == 0 && get(OC_FD_PHASE) != OC_FD_PH_WAIT) {
            h.fly();
            oc_step(1);
            fastest = std::fmax(fastest, fdo(OC_FDO_CLOSING));
            cued = cued && get(OC_FD_VALID) > 0.5 && fdo(OC_FDO_LEG) == OC_FD_LEG_HOME && (get(OC_FD_PHASE) == OC_FD_PH_DEPART || get(OC_FD_PHASE) == OC_FD_PH_WAIT);
        }
        std::printf("  %.1f s late, on %s: %s after %.0f s, %.0f m from the Ring's centre, at most %.1f m/s away; %.1f m/s of the thrusters\n", w.late,
                    w.keys ? "the keys" : "a stick", get(OC_CRASHED) > 0 ? "CRASHED" : get(OC_FD_PHASE) == OC_FD_PH_WAIT ? "clear, the wait begun" : "not clear",
                    get(OC_T) - t0, get(OC_RING_RANGE), fastest, h.used);
        CHECK(get(OC_CRASHED) == 0 && get(OC_FD_PHASE) == OC_FD_PH_WAIT && get(OC_RING_RANGE) > OC_RET_NEAR_RING_M - 1, "%.1f s late: crashed %.0f, phase %.0f, %.0f m",
              w.late, get(OC_CRASHED), get(OC_FD_PHASE), get(OC_RING_RANGE));
        CHECK(cued, "%.1f s late: a step of the way out with no cue", w.late);
    }
}


// A pad in the open Ring, by the cues, from where the crew to orbit leaves the craft 25 km out. To the hold point the
// person flies the small thrusters by the cue (ThrusterHand). There the director has nothing to chase and says what to do
// instead: call the autoland, for out into the wheel and to the fix the drive is swivelled and pushed along a plan, which
// no stick does. They call it, and watch; when the director says a hand could fly on (OC_FDO_HAND, at the fix), they take
// the craft, set the hold the cue names (the deck's), and move the stick and the lever toward the velocity asked for
// (OC_AL_FD_*), late, down the path to the hover and onto the pad: landed inside the deck's tolerances. The stick as
// test_autoland's flown_by_hand_on_the_cues has it, but seen late and without its five looks a second.
void landedInTheRingByTheCues() {
    struct Landing { bool down, crashed; int verdict; double sink, off, took, prop; };
    auto start = []() {
        oc_reset(LAT, LON, HDG);
        if (oc_world(OC_WORLD_OPEN) != OC_WORLD_OPEN) return false;
        oc_reset(LAT, LON, HDG);
        while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 1500) oc_step(50);
        oc_auto(OC_AUTO_OFF);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_step(250);
        return true;
    };
    auto al = [](int i) { return oc_autoland_out()[i]; };
    auto dk = [](int i) { return oc_deck_out()[i]; };
    {
        if (!start()) { CHECK(false, "no open world"); return; }
        const double t0 = get(OC_T);
        oc_auto(OC_AUTO_AUTOLAND);
        while (get(OC_T) - t0 < 4000 && get(OC_CRASHED) == 0 && !oc::g.deck.onDeck) oc_step(10);
        oc_step(200);
        std::printf("  the crew: down in %.0f s, sinking %.2f m/s, %.2f m from the pad's centre, %.0f kg left\n", get(OC_T) - t0, dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_OFF), get(OC_PROP));
    }
    struct Who { double late; bool keys; };
    const Who who[] = {{0.3, true}, {0.6, true}, {1.0, true}, {0.3, false}};
    for (const Who& w : who) {
        if (!start()) return;
        oc_sas(OC_SAS_HOLD);
        oc_fd_goal(OC_FD_GOAL_PAD);
        ThrusterHand h;
        h.late = w.late;
        h.keys = w.keys;
        const double t0 = get(OC_T);
        const long d = (long)std::lround(w.late / OC_DT);
        // to the hold point, until the director says call the autoland; seen late
        double said = -1, atHold = -1, called = -1, taken = -1;
        while (get(OC_T) - t0 < 3000 && get(OC_CRASHED) == 0) {
            if (said < 0 && fdo(OC_FDO_ACT) == OC_FD_ACT_CALL_AUTOLAND) { said = get(OC_T); atHold = get(OC_PORT_RANGE); }
            if (said >= 0 && get(OC_T) >= said + w.late) break;
            h.fly();
            oc_step(1);
        }
        CHECK(said >= 0 && atHold < 30, "%.1f s late: never told to call the autoland; %.0f m from the hold point", w.late, get(OC_PORT_RANGE));
        oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_auto(OC_AUTO_AUTOLAND);
        called = get(OC_T);
        CHECK(get(OC_AUTO) == OC_AUTO_AUTOLAND, "%.1f s late: the autoland refused: %.0f", w.late, al(OC_AL_REFUSED));
        double hand = -1;
        while (get(OC_T) - called < 600 && get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_AUTOLAND) {
            if (hand < 0 && fdo(OC_FDO_HAND) > 0.5) hand = get(OC_T);
            if (hand >= 0 && get(OC_T) >= hand + w.late + 2) break;   // two seconds to believe it, and their own lateness
            oc_step(1);
        }
        CHECK(hand >= 0, "%.1f s late: never told a hand could fly on", w.late);
        oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0);
        oc_auto(OC_AUTO_OFF);
        taken = get(OC_T);
        // down the path: the hold the cue names, and the stick and the lever toward the velocity asked for, as they saw it `late` ago
        struct Seen { double valid, hold, slow, climb, aside; };
        std::vector<Seen> seen;
        int sas = -1, blind = 0;
        while (get(OC_T) - taken < 400 && get(OC_CRASHED) == 0 && !oc::g.deck.onDeck) {
            seen.push_back({al(OC_AL_FD_VALID), fdo(OC_FDO_HOLD), al(OC_AL_FD_ALONG) - dk(OC_DECK_ALONG), oc::clampd(al(OC_AL_FD_VERTICAL), -7, 7), al(OC_AL_FD_ACROSS) - dk(OC_DECK_ACROSS)});
            const Seen& s = seen[seen.size() > (size_t)d ? seen.size() - 1 - d : 0];
            if ((int)s.hold > 0 && (int)s.hold != sas) { sas = (int)s.hold; oc_sas(sas); }
            const double stick = s.slow > 0 ? oc::clampd(0.12 * s.slow, 0, 0.85) : oc::clampd(0.5 * s.slow, -1, 0);
            const double lever = std::fabs(s.climb) < 0.05 ? 0.5 : 0.5 + 0.5 * (std::copysign(0.12, s.climb) + s.climb / 8 * 0.88);
            oc_controls(stick, oc::clampd(-0.1 * s.aside, -0.5, 0.5), 0, lever, 0, 0, 0, 1, 0);
            oc_step(1);
            blind += !oc::g.deck.onDeck && (get(OC_FD_VALID) < 0.5 || al(OC_AL_FD_VALID) < 0.5 || fdo(OC_FDO_LEG) != OC_FD_LEG_WAY_IN);
        }
        oc_step(200);
        const Landing l{oc::g.deck.onDeck != 0, get(OC_CRASHED) > 0, (int)dk(OC_DECK_TD_VERDICT), dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_OFF), get(OC_T) - t0, get(OC_PROP)};
        std::printf("  %.1f s late, on %s: at the hold point (%.0f m off it) at %.0f s, the autoland called; a hand could fly on from %.0f s, taken at %.0f s; %s at %.0f s, sinking %.2f m/s, "
                    "%.2f m from the pad's centre, %.0f kg left; %d steps without a cue\n", w.late, w.keys ? "the keys" : "a stick", atHold, said - t0, hand - t0, taken - t0,
                    l.crashed ? "CRASHED" : l.down ? "down" : "not down", l.took - 4, l.sink, l.off, l.prop, blind);
        CHECK(l.down && !l.crashed && l.verdict == OC_DECK_V_LANDED, "%.1f s late: down %d, crashed %d, verdict %d", w.late, l.down, l.crashed, l.verdict);
        CHECK(blind == 0, "%.1f s late: %d steps of the way down without a cue", w.late, blind);
        CHECK(fdo(OC_FDO_ARRIVED) == 1, "%.1f s late: down on a pad, and not arrived", w.late);
    }
}


// Within reach, or not. All the way up, what the director reckons the craft will have in orbit is near what it then has:
// beside the crew, and for a person flying by the cues. A tank too small for the rest of the climb is said to be so at
// once, by about how much; and the crew, handed that craft, does run dry short of orbit, while one said to be enough
// gets there with about the margin said. In orbit, a pad wants the autoland's reserve and its way in, and home what the
// flight home takes: short of the one, home is offered instead while home can still be had, and nothing when it cannot.
void saysWhenOutOfReach() {
    // the estimate, along the crew's climb and a person's
    for (int who = 0; who < 2; ++who) {
        oc_reset(LAT, LON, HDG);
        if (who) oc_auto(OC_AUTO_OFF);
        oc_fd_goal(OC_FD_GOAL_DOCK);
        Pilot p;
        std::vector<double> said;
        bool always = true;
        while (get(OC_T) < 1500 && get(OC_CRASHED) == 0) {
            if (who) p.fly();
            oc_step(1);
            if (who ? fdo(OC_FDO_LEG) != OC_FD_LEG_CLIMB : get(OC_PHASE) == OC_PH_ORBIT) break;
            said.push_back(fdo(OC_FDO_ORBIT_KG));
            always = always && fdo(OC_FDO_REACH) == 1;
        }
        if (who) oc_controls(0, 0, 0, 0, 0, 0, 0, 0, 0);
        oc_step(500);
        const double has = get(OC_PROP);
        double worst = 0, at = 0, late = 0;
        for (size_t i = 0; i < said.size(); ++i) {
            if (std::fabs(said[i] - has) > worst) { worst = std::fabs(said[i] - has); at = i * OC_DT; }
            if (i * OC_DT > 300) late = std::fmax(late, std::fabs(said[i] - has));
        }
        std::printf("  %s: in orbit with %.0f kg; reckoned on the way within %.0f kg (worst at %.0f s), within %.0f kg from 300 s on; within reach said at every step: %s\n",
                    who ? "a person by the cues" : "the crew", has, worst, at, late, always ? "yes" : "NO");
        CHECK(worst < 300 && late < 50 && always, "%s: within %.0f kg, %.0f late, always %d", who ? "person" : "crew", worst, late, always);
    }
    // a tank too small, and one large enough, 300 s into the climb (the crew's own has 20,482 kg there). As first written
    // the estimate took the insertion's own plan once it had one, and 12,000 kg read as just enough, by nought.
    struct Tank { double kg; bool can; };
    for (const Tank& tank : {Tank{12000, false}, Tank{17500, true}}) {
        oc_reset(LAT, LON, HDG);
        while (get(OC_T) < 300) oc_step(50);
        oc::g.prop = tank.kg;
        oc_fd_goal(OC_FD_GOAL_DOCK);
        oc_step(1);
        const double can = fdo(OC_FDO_REACH), margin = fdo(OC_FDO_MARGIN_KG);
        while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 1500 && get(OC_CRASHED) == 0) oc_step(10);
        oc_step(500);
        std::printf("  %.0f kg at 300 s: within reach %.0f, margin %.0f kg; the crew then: %.1f x %.1f km with %.0f kg\n", tank.kg, can, margin, get(OC_APO) / 1000,
                    get(OC_PERI) / 1000, get(OC_PROP));
        CHECK((can == 1) == tank.can, "%.0f kg: said %.0f", tank.kg, can);
        if (tank.can) CHECK(get(OC_PERI) > 490000 && std::fabs(get(OC_PROP) - margin) < 400, "said enough by %.0f kg: %.1f km, %.0f kg", margin, get(OC_PERI) / 1000, get(OC_PROP));
        else CHECK(get(OC_PERI) < 150000 && get(OC_PROP) < 1 && margin < -1000, "said short by %.0f kg: %.1f km, %.0f kg left", -margin, get(OC_PERI) / 1000, get(OC_PROP));
    }
    // in orbit: a pad, and home
    crewToOrbitThenHands();
    struct Case { int goal; double kg; int can, instead; };
    const Case cases[] = {{OC_FD_GOAL_PAD, 4388, 1, 0}, {OC_FD_GOAL_PAD, 2000, 0, OC_FD_GOAL_HOME}, {OC_FD_GOAL_PAD, 400, 0, 0}, {OC_FD_GOAL_HOME, 600, 1, 0},
                          {OC_FD_GOAL_HOME, 300, 0, 0}, {OC_FD_GOAL_DOCK, 10, 1, 0}};
    for (const Case& c : cases) {
        oc::g.prop = c.kg;
        oc_fd_goal(OC_FD_GOAL_NONE);
        oc_fd_goal(c.goal);
        oc_step(2);
        std::printf("  in orbit with %.0f kg, goal %d: within reach %.0f, margin %.0f kg, instead %.0f\n", c.kg, c.goal, fdo(OC_FDO_REACH), fdo(OC_FDO_MARGIN_KG), fdo(OC_FDO_INSTEAD));
        CHECK(fdo(OC_FDO_REACH) == c.can && fdo(OC_FDO_INSTEAD) == c.instead, "goal %d with %.0f kg: reach %.0f, instead %.0f", c.goal, c.kg, fdo(OC_FDO_REACH), fdo(OC_FDO_INSTEAD));
    }
    oc_reset(LAT, LON, HDG);
    while (get(OC_T) < 200) oc_step(50);
    oc_auto(OC_AUTO_OFF);
    oc_fd_goal(OC_FD_GOAL_HOME);
    oc_step(2);
    CHECK(fdo(OC_FDO_REACH) == -1, "home from the climb is not reckoned: %.0f", fdo(OC_FDO_REACH));
    oc_fd_goal(OC_FD_GOAL_NONE);
    oc_step(2);
    CHECK(fdo(OC_FDO_REACH) == -1, "only flying: %.0f", fdo(OC_FDO_REACH));
}


// ---- made for a hand ----------------------------------------------------------------------------------------

// A made-up hand of any lateness, on a stick or on whole keys, by the cues alone. On a stick as Pilot above: in proportion
// to each cue's error. On keys a key is full or nothing, and they tap: as long as closes what they saw wanting at the
// rate the law turns the craft at (12 degrees a second of pitch and 45 of bank in the air; 14.3 and 28.6 above it), then
// hands off until they have seen what the tap did. On the ground they give the rudder its cue. The throttle, the gear
// and the brakes as Pilot.
struct Hand {
    double late = 0.3;
    bool keys = false;
    struct Seen { double valid, phase, pitch, hdg, bank, thr, gear, aPitch, aHdg, aRoll, airLaw, yaw; };
    static const int MIND = 64;   // steps kept in mind: more than the latest hand's second
    Seen seen[MIND];
    long n = 0;
    double throttle = 0, brake = 1, tap[3] = {0, 0, 0}, dir[3] = {0, 0, 0}, wait[3] = {0, 0, 0};
    int gear = 1;
    double key(int i, double e, double rate, double dead) {
        if (tap[i] > 0) { tap[i] -= OC_DT; if (tap[i] <= 0) wait[i] = late + OC_DT; return dir[i]; }
        if (wait[i] > 0) { wait[i] -= OC_DT; return 0; }
        if (std::fabs(e) <= dead) return 0;
        dir[i] = e > 0 ? 1 : -1;
        tap[i] = std::fmax(OC_DT, std::fmin(1.5, std::fabs(e) / rate)) - OC_DT;
        if (tap[i] <= 0) wait[i] = late + OC_DT;
        return dir[i];
    }
    void fly() {
        seen[n % MIND] = {get(OC_FD_VALID), get(OC_FD_PHASE), get(OC_FD_PITCH_DEG), get(OC_FD_HDG_DEG), get(OC_FD_BANK_DEG), get(OC_FD_THROTTLE), get(OC_FD_GEAR),
                          get(OC_PITCH_DEG), get(OC_HDG_DEG), get(OC_ROLL_DEG), get(OC_AIR_LAW), fdo(OC_FDO_YAW)};
        const long d = (long)std::lround(late / OC_DT);
        const Seen& s = seen[(n > d ? n - d : 0) % MIND];
        ++n;
        double pitch = 0, roll = 0, yaw = 0;
        if (s.valid > 0.5) {
            const double ePitch = s.pitch - s.aPitch, eBank = wrap180(s.bank - s.aRoll), eHdg = wrap180(s.hdg - s.aHdg);
            const bool air = s.airLaw > 0.5;
            const auto stick = [](double e, double full) { return std::fmax(-1.0, std::fmin(1.0, e / full)); };
            if (keys) {
                pitch = key(0, ePitch, air ? 12 : 14.3, 0.5);
                roll = key(1, eBank, air ? 45 : 28.6, 1.5);
                if (!air) yaw = key(2, eHdg, 14.3, 0.5);
            } else {
                pitch = stick(ePitch, 10);
                roll = stick(eBank, air ? 60 : 20);
                if (!air) yaw = stick(eHdg, 10);
            }
            if (s.yaw != 0) yaw = keys ? (s.yaw > 0.3 ? 1 : s.yaw < -0.3 ? -1 : 0) : s.yaw;
            if (s.thr <= 0.0 && throttle > 0) throttle = 0;
            else if (s.thr >= 1.0 && throttle < 0.9) throttle = 1;
            else throttle += std::fmax(-0.6, std::fmin(0.6, 3 * (s.thr - throttle))) * OC_DT;
            throttle = std::fmax(0.0, std::fmin(1.0, throttle));
            gear = s.gear > 0.5;
            const bool down = s.phase == OC_FD_PH_ROLLOUT || s.phase == OC_FD_PH_STOPPED;
            brake = s.phase == OC_FD_PH_HOLD || s.phase == OC_FD_PH_STOPPED ? 1 : down && s.aPitch < 1 ? 0.8 : 0;
        }
        oc_controls(pitch, roll, yaw, throttle, 0, 0, 0, gear, brake);
    }
};

// With a goal said the cues are a hand's. (1) They do not step: from one step to the next the pitch, heading and bank
// asked for move no faster than OC_FD_HAND_*, through the whole climb and the flight home down to the flare, while what
// the law itself asks (OC_FDO_TO_*) steps as it always did: 15 degrees of pitch at the insertion's start. (2) Flown by
// made-up hands 0.3, 0.6 and 1.0 s late, on a stick and on keys, from the runway to orbit, beside the same hands on the
// cues as they were (no goal said): what each arrives at is printed, and held where it holds. (3) The landing, taken on
// final 7,500 s into the flight home: the flare is asked for 0.8 s sooner, and a stick 0.3 or 0.6 s late sets the craft
// down at under 2 m/s where it was over 4. Not cured, and printed: a hand a full second late, and whole keys in the flare.
void madeForAHand() {
    // (1) no step
    double most[3] = {0, 0, 0}, raw = 0;
    for (int leg = 0; leg < 2; ++leg) {
        oc_reset(LAT, LON, HDG);
        if (leg) { while (get(OC_T) < 800) oc_step(50); oc_auto(OC_AUTO_RETURN); while (get(OC_T) < 4000) oc_step(10); }
        // flown by the crew's own hands (its commands given as the pilot's would be is not possible: so a person on a stick, 0.3 s late)
        oc_auto(OC_AUTO_OFF);
        oc_fd_goal(leg ? OC_FD_GOAL_HOME : OC_FD_GOAL_ORBIT);
        Hand h;
        h.gear = get(OC_GEAR) > 0.5;
        if (leg) h.brake = 0;
        Cmd was = readCmd();
        double toWas = 0;
        int source = oc::g.fd.source;
        const double t0 = get(OC_T);
        while (get(OC_T) - t0 < 5000 && get(OC_CRASHED) == 0 && fdo(OC_FDO_ARRIVED) < 0.5) {
            h.fly();
            oc_step(1);
            const Cmd c = readCmd();
            const bool quick = c.phase == OC_FD_PH_FLARE || c.phase >= OC_FD_PH_ROLLOUT || c.phase <= OC_FD_PH_ROLL;
            if (c.valid > 0.5 && was.valid > 0.5 && oc::g.fd.source == source && !quick) {
                most[0] = std::fmax(most[0], std::fabs(c.pitch - was.pitch) / OC_DT);
                most[1] = std::fmax(most[1], std::fabs(wrap180(c.hdg - was.hdg)) / OC_DT);
                most[2] = std::fmax(most[2], std::fabs(wrap180(c.bank - was.bank)) / OC_DT);
                raw = std::fmax(raw, std::fabs(fdo(OC_FDO_TO_PITCH_DEG) - toWas));
            }
            was = c;
            toWas = fdo(OC_FDO_TO_PITCH_DEG);
            source = oc::g.fd.source;
        }
    }
    std::printf("  the cue's fastest, to orbit and home from the fall to the air: pitch %.2f deg/s, heading %.2f, bank %.2f; what the law asks stepped %.1f deg of pitch at once\n",
                most[0], most[1], most[2], raw);
    CHECK(most[0] <= OC_FD_HAND_PITCH_DPS + 1e-6 && most[1] <= OC_FD_HAND_HDG_DPS + 1e-6 && most[2] <= OC_FD_HAND_BANK_DPS + 1e-6, "a cue stepped: %.2f, %.2f, %.2f deg/s",
          most[0], most[1], most[2]);
    CHECK(raw > 10, "the law's own pitch never stepped: %.1f deg", raw);

    // (2) to orbit, each hand on the cues as they were and as they are
    struct Orbit { double apo, peri, prop, g, bank; bool crashed, cut; };
    auto toOrbit = [](double late, bool keys, bool goal) {
        oc_reset(LAT, LON, HDG);
        oc_auto(OC_AUTO_OFF);
        if (goal) oc_fd_goal(OC_FD_GOAL_ORBIT);
        Hand h;
        h.late = late;
        h.keys = keys;
        Orbit o{};
        while (get(OC_T) < 1500 && get(OC_CRASHED) == 0) {
            h.fly();
            oc_step(1);
            if (get(OC_T) > 1) o.g = std::fmax(o.g, get(OC_G));
            o.bank = std::fmax(o.bank, std::fabs(get(OC_ROLL_DEG)));
            if (get(OC_FD_PHASE) == OC_FD_PH_ORBIT && h.throttle == 0) { o.cut = true; break; }
        }
        oc_step(500);
        o.apo = get(OC_APO); o.peri = get(OC_PERI); o.prop = get(OC_PROP); o.crashed = get(OC_CRASHED) > 0;
        return o;
    };
    for (const bool keys : {false, true}) {
        for (const double late : {0.3, 0.6, 1.0}) {
            const Orbit was = toOrbit(late, keys, false), is = toOrbit(late, keys, true);
            std::printf("  to orbit, %s, %.1f s late: as the cues were %.1f x %.1f km, %.0f kg, %.2f g, banked %.0f deg at most; as they are %.1f x %.1f km, %.0f kg, %.2f g, %.0f deg\n",
                        keys ? "keys " : "stick", late, was.apo / 1000, was.peri / 1000, was.prop, was.g, was.bank, is.apo / 1000, is.peri / 1000, is.prop, is.g, is.bank);
            CHECK(!is.crashed && is.cut && is.peri > 440000 && is.apo < 600000, "%s %.1f s: %.1f x %.1f km", keys ? "keys" : "stick", late, is.apo / 1000, is.peri / 1000);
            if (late < 0.9) CHECK(std::fabs(is.apo - 500000) < 20000 && std::fabs(is.peri - 500000) < 20000 && is.g < 3.5, "%s %.1f s: %.1f x %.1f km, %.2f g", keys ? "keys" : "stick", late,
                                  is.apo / 1000, is.peri / 1000, is.g);
        }
    }

    // (3) the landing, taken on final
    struct Land { double along, off, sink, stopOff; bool crashed, stopped; };
    auto land = [](double late, bool keys, bool goal) {
        oc_reset(LAT, LON, HDG);
        while (get(OC_T) < 800) oc_step(50);
        oc_auto(OC_AUTO_RETURN);
        while (get(OC_T) < 7500) oc_step(10);
        oc_auto(OC_AUTO_OFF);
        if (goal) oc_fd_goal(OC_FD_GOAL_HOME);
        Hand h;
        h.late = late;
        h.keys = keys;
        h.gear = get(OC_GEAR) > 0.5;
        h.brake = 0;
        const double t0 = get(OC_T);
        while (get(OC_T) < t0 + 600 && get(OC_CRASHED) == 0 && ret(OC_RET_STOPPED) == 0) { h.fly(); oc_step(1); }
        return Land{ret(OC_RET_TD_ALONG), ret(OC_RET_TD_OFF), ret(OC_RET_TD_SINK), ret(OC_RET_STOP_OFF), get(OC_CRASHED) > 0, ret(OC_RET_STOPPED) > 0};
    };
    {
        oc_reset(LAT, LON, HDG);
        while (get(OC_T) < 800) oc_step(50);
        oc_auto(OC_AUTO_RETURN);
        while (get(OC_T) < 7500) oc_step(10);
        CHECK(ret(OC_RET_PHASE) == OC_RET_PH_TERMINAL || ret(OC_RET_PHASE) == OC_RET_PH_APPROACH, "7,500 s is not on the way down to 17C: phase %.0f", ret(OC_RET_PHASE));
        std::printf("  taken at 7,500 s: the flight home's phase %.0f, %.0f m up\n", ret(OC_RET_PHASE), get(OC_ALT));
    }
    for (const bool keys : {false, true}) {
        for (const double late : {0.3, 0.6, 1.0}) {
            const Land was = land(late, keys, false), is = land(late, keys, true);
            std::printf("  the landing, %s, %.1f s late: as the cues were %s %.0f m past the threshold, %.2f m off, sinking %.2f m/s; as they are %s %.0f m past, %.2f m off, sinking %.2f m/s, "
                        "stopped %.1f m off the centre line\n", keys ? "keys " : "stick", late, was.crashed ? "CRASHED" : "down", was.along, was.off, was.sink,
                        is.crashed ? "CRASHED" : "down", is.along, is.off, is.sink, is.stopOff);
            if (!keys && late < 0.9) CHECK(!is.crashed && is.stopped && is.sink < 2.0 && was.sink > 4.0 && std::fabs(is.off) < 3 && is.along > 0 && is.along < OC_RET_ZONE_M,
                                           "stick %.1f s: sinking %.2f m/s (it was %.2f), %.0f m past", late, is.sink, was.sink, is.along);
        }
    }
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"readouts_block", readoutsBlock},
    {"shadow_is_the_crew", shadowIsTheCrew},
    {"takes_up_where_the_crew_left_off", takesUpWhereTheCrewLeftOff},
    {"takes_up_the_flight_home", takesUpTheFlightHome},
    {"leaves_the_flight_alone", leavesTheFlightAlone},
    {"refused_changes_nothing", refusedChangesNothing},
    {"an_early_roll_is_cued_as_a_roll", anEarlyRollIsCuedAsARoll},
    {"quiet_where_others_show", quietWhereOthersShow},
    {"flown_to_orbit", flownToOrbit},
    {"flown_home", flownHome},
    {"goal_reads_out", goalReadsOut},
    {"goal_leaves_the_flight_alone", goalLeavesTheFlightAlone},
    {"goal_picks_the_leg", goalPicksTheLeg},
    {"goal_changed_in_flight", goalChangedInFlight},
    {"goal_does_not_flicker", goalDoesNotFlicker},
    {"docked_by_the_cues", dockedByTheCues},
    {"leaves_the_ring_by_the_cues", leavesTheRingByTheCues},
    {"landed_in_the_ring_by_the_cues", landedInTheRingByTheCues},
    {"says_when_out_of_reach", saysWhenOutOfReach},
    {"made_for_a_hand", madeForAHand},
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
