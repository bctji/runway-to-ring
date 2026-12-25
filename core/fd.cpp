// fd.cpp — the flight director (orbit_fd.h): the crew's guidance, run in the shadow while a person flies.
//
// Each step, before the step's law, the guidance for the phase the craft is in is asked what it would
// command, on a copy of the state that carries the guidance's own memory (fd.cpp keeps it in s.fd): the
// crew to orbit's crew() or the flight home's returnCrew(), the very functions the crews fly by. What the
// guidance aimed at (internal.h, Aim) is the director's attitude; the throttle and the gear are what it set.
// Nothing of the flight is written, only s.fd: a law run on a copy changes the copy.
//
// While the crew to orbit flies, the same shadow runs beside it, and its command is the crew's own; while
// the crew flies home, its command is read after its law (the flight home's guidance is dear to run twice:
// its predictor flies the rest of the entry every two seconds). Taking the controls from either, the shadow
// carries on from the crew's memory as it stands; from anyone else, or with the director switched on, it
// starts as the crew would if handed the craft (oc_auto, returnEngage).
//
// The way in to the open Ring is the autoland's: its capture is flown on from its memory, and the path from the fix to
// the pad is guided by place (autoland.cpp, autolandByHand), with no memory at all.
//
// MIT.

#include "autoland_internal.h"
#include "internal.h"

#include <cmath>

namespace oc {

namespace {

enum { SRC_NONE = 0, SRC_CREW = 1, SRC_HOME = 2, SRC_LAND = 3, SRC_DOCK = 4 };

// Near the Ring the docking reticle and the deck's display say what to fly (orbit_dock.h, orbit_deck.h):
// within the deck's reach of its centre, the director says nothing.
const double NEAR_RING = std::hypot(OC_RING_FLOOR_M + 500.0, OC_RING_WIDTH_M / 2 + 1500.0);

struct Att { double pitch, heading, bank; };
void noThrusters(FdState& F);
void thrusters(FdState& F, const State& s, const State& c, int hold);
void noCue(FdState& F, int leg, int why);

// An attitude's pitch, heading and bank where the craft is, reckoned as localOf reckons the craft's own.
Att eulerOf(Q q, const Local& L) {
    const V3 xb = rot(q, {1, 0, 0}), yb = rot(q, {0, 1, 0}), zb = rot(q, {0, 0, 1});
    return {std::asin(clampd(dot(xb, L.up), -1, 1)), std::atan2(dot(xb, L.east), dot(xb, L.north)), std::atan2(-dot(yb, L.up), -dot(zb, L.up))};
}

bool nearRing(const State& s) { return ring.valid && norm(s.r - ringPos(timeOf(s))) < NEAR_RING; }

// The step's command, from what the guidance's law aimed at: an attitude, or the air law's pitch and bank
// with the heading the craft's own (in the air the law turns the craft by its bank). A law that aimed at
// nothing this step (the crew's last step of the burn, which only cuts the engine) leaves the last attitude.
void command(FdState& F, const Local& L, double throttle, int phase) {
    if (aim.set && aim.air) { F.pitch = aim.theta; F.heading = L.heading; F.bank = aim.phi; }
    else if (aim.set) {
        const Att a = eulerOf(aim.q, L);
        F.pitch = a.pitch; F.heading = a.heading; F.bank = a.bank;
    }
    F.throttle = clampd(throttle, 0, 1);
    F.fdPhase = phase;
    F.alpha = F.liftBank = 0;
    F.valid = 1;
}

// ---- the crew to orbit --------------------------------------------------------------------------------

// Its memory as it stands in the state: as the crew starts, or as the pilot takes over from it.
void takeCrew(FdState& F, const State& s) {
    F.source = SRC_CREW;
    F.phase = s.phase;
    F.thetaT = s.thetaT;
    F.phiT = s.phiT;
    F.pegF0 = s.pegF0; F.pegF1 = s.pegF1; F.pegT = s.pegT; F.pegAt = s.pegAt;
    F.pegValid = s.pegValid;
    F.gear = s.gear;
}

// As the crew would start if handed the craft (oc_auto): its phase from where the craft is, its targets the
// craft's attitude, no plan yet.
void startCrew(FdState& F, const State& s, const Local& L) {
    F.source = SRC_CREW;
    F.phase = crewPhaseFor(s, L);
    F.thetaT = L.pitch;
    F.phiT = L.roll;
    F.pegF0 = F.pegF1 = F.pegT = F.pegAt = 0;
    F.pegValid = 0;
    F.gear = !s.onGround && L.alt > 40 ? 0 : s.gear;
}

// Whether the craft has gone back past the phase the shadow is in (the crew's phases only go forward), so
// that the crew, handed it now, would take it up from an earlier one: with a margin past crewPhaseFor's
// bounds, so that a craft flown along one does not flicker between two phases.
bool goneBack(const State& s, const Local& L, int phase) {
    if (crewPhaseFor(s, L) >= phase) return false;
    if (s.onGround) return true;
    if (phase == OC_PH_ORBIT) return orbitOf(s).peri < 120000;
    if (phase == OC_PH_INSERT) return L.alt < 25000 || L.qbar > 2000;
    if (phase == OC_PH_ASCENT) return L.alt < 1500;
    return true;
}

// The rudder toward the nose wheel the law steers with, as pilot() turns the hands' yaw into it: a quarter of it. (All of it, through a
// hand 0.3 s late, swung the craft 3 m off the centre line on the take-off roll, and 28 m through one a second late.)
double rudderFor(const State& c, const Local& L) { return clampd(0.25 * c.steer * (1 + L.tas / 15) / (30 * D2R), -1, 1); }

void shadowCrew(State& s, const Local& L) {
    FdState& F = s.fd;
    State c = s;   // the craft as it is, the crew's memory the shadow's
    c.autoMode = OC_AUTO_CREW;
    c.phase = F.phase;
    c.thetaT = F.thetaT;
    c.phiT = F.phiT;
    c.pegF0 = F.pegF0; c.pegF1 = F.pegF1; c.pegT = F.pegT; c.pegAt = F.pegAt;
    c.pegValid = F.pegValid;
    c.gear = F.gear;
    c.rcs = {0, 0, 0};
    c.nozzleCmd = 0;
    double throttle = 0;
    aim.set = 0;
    crew(c, L, &throttle);
    F.phase = c.phase;
    F.thetaT = c.thetaT;
    F.phiT = c.phiT;
    F.pegF0 = c.pegF0; F.pegF1 = c.pegF1; F.pegT = c.pegT; F.pegAt = c.pegAt;
    F.pegValid = c.pegValid;
    F.gear = c.gear;
    command(F, L, throttle, OC_FD_PH_HOLD + c.phase);
    F.yaw = s.onGround ? rudderFor(c, L) : 0;
}

// ---- the flight home ----------------------------------------------------------------------------------

// Its command: an attitude, the throttle, and in the air its angle of attack and its bank about the air.
void homeCommand(FdState& F, const State& c, const Local& L, double throttle) {
    const int ph = c.ret.phase;
    command(F, L, throttle, OC_FD_PH_ORBIT + ph);
    if (ph >= OC_RET_PH_COAST && ph <= OC_RET_PH_FLARE) {
        F.alpha = c.ret.alphaCmd;
        F.liftBank = c.ret.bankCmd;
    }
}

// Its memory as it stands, taken over from the crew flying it.
void takeHome(FdState& F, const State& s) {
    F.source = SRC_HOME;
    F.ret = s.ret;
    F.thetaT = s.thetaT;
    F.phiT = s.phiT;
    F.gear = s.gear;
}

// Picked up from where the craft is, as the crew picks it up when handed the craft (returnEngage).
void startHome(FdState& F, const State& s) {
    State c = s;
    returnEngage(c);
    takeHome(F, c);
}

void shadowHome(State& s, const Local& Lnow) {
    FdState& F = s.fd;
    State c = s;
    Local L = Lnow;
    // With a goal said, in the last of the approach: the guidance is shown the craft as low as it will be a moment on, so
    // that what it asks for the flare comes that much sooner (orbit_fd.h).
    if (F.goal != OC_FD_GOAL_CREW && (F.ret.phase == OC_RET_PH_APPROACH || F.ret.phase == OC_RET_PH_FLARE) && !s.onGround && Lnow.alt < 60 && Lnow.vs < 0) {
        c.r = s.r + Lnow.up * (Lnow.vs * OC_FD_HAND_LEAD_S);
        L = localOf(c);
    }
    c.autoMode = OC_AUTO_RETURN;
    c.ret = F.ret;
    c.thetaT = F.thetaT;
    c.phiT = F.phiT;
    c.gear = F.gear;
    c.rcs = {0, 0, 0};
    c.nozzleCmd = 0;
    double throttle = 0;
    aim.set = 0;
    drift.set = 0;
    returnCrew(c, L, &throttle);
    F.ret = c.ret;
    F.thetaT = c.thetaT;
    F.phiT = c.phiT;
    F.gear = c.gear;
    if (c.ret.phase == OC_RET_PH_NONE) { F.valid = 0; return; }
    homeCommand(F, c, L, throttle);
    // with a goal said, its way out from the Ring too, which is the small thrusters': the nose on the Ring, watching it go
    if (F.goal != OC_FD_GOAL_CREW) { if (drift.set) thrusters(F, s, c, OC_SAS_TARGET); else noThrusters(F); }
    F.yaw = s.onGround ? rudderFor(c, Lnow) : 0;
    drift.set = 0;
}

// ---- the way in to the open Ring ------------------------------------------------------------------------

// The autoland's guidance, with a person flying: the capture it had begun flown on, its plan made again from wherever the
// person has the craft, until the fix; and from there by the craft's place alone. False where there is none to give.
bool shadowLand(State& s, const Local& L) {
    FdState& F = s.fd;
    double throttle = 0;
    aim.set = 0;
    if (F.land.phase == OC_AL_PH_DEPART || F.land.phase == OC_AL_PH_CAPTURE) {
        State c = s;
        c.autoMode = OC_AUTO_AUTOLAND;
        c.autoland = F.land;
        c.rcs = {0, 0, 0};
        c.nozzleCmd = 0;
        autolandCrew(c, L, &throttle);
        F.land = c.autoland;
        if (F.land.phase == OC_AL_PH_DEPART || F.land.phase == OC_AL_PH_CAPTURE) {
            F.gear = c.gear;
            command(F, L, throttle, OC_FD_PH_AL_CAPTURE);
            return true;
        }
        F.land = AutolandState{};   // at the fix, or its crew gave it up
        throttle = 0;
        aim.set = 0;
    }
    State c = s;
    c.rcs = {0, 0, 0};
    c.nozzleCmd = 0;
    const int ph = autolandByHand(c, L, &throttle);
    if (ph == OC_AL_PH_NONE) return false;
    F.gear = c.gear;
    command(F, L, throttle, ph == OC_AL_PH_FINAL ? OC_FD_PH_AL_FINAL : ph == OC_AL_PH_CONVERT ? OC_FD_PH_AL_CONVERT : OC_FD_PH_AL_DESCEND);
    return true;
}


// ---- the docking ------------------------------------------------------------------------------------------

void noThrusters(FdState& F) {
    F.hold = 0;
    F.push[0] = F.push[1] = F.push[2] = F.dv[0] = F.dv[1] = F.dv[2] = 0;
    F.closeWant = F.closing = F.toGo = 0;
    F.att[0] = F.att[1] = F.att[2] = 0;
}

// The attitude the law aimed at as a turn from the craft's own, about the craft's axes.
void turnAsked(FdState& F, const State& s) {
    F.att[0] = F.att[1] = F.att[2] = 0;
    if (!aim.set || aim.air) return;
    Q e = qmul(qconj(s.q), aim.q);
    if (e.w < 0) e = {-e.w, -e.x, -e.y, -e.z};
    const double n = std::sqrt(e.x * e.x + e.y * e.y + e.z * e.z), angle = 2 * std::atan2(n, e.w), k = n > 1e-12 ? angle / n : 2;
    F.att[0] = e.x * k; F.att[1] = e.y * k; F.att[2] = e.z * k;
}

// The small thrusters' part of a command, from what the law on the copy c set and wanted (internal.h, Drift), and the
// attitude it aimed at as a turn from the craft's own.
void thrusters(FdState& F, const State& s, const State& c, int hold) {
    F.hold = hold;
    const V3 push = c.rcs * (1.0 / RCS_ACC);
    F.push[0] = clampd(push.x, -1, 1); F.push[1] = clampd(push.y, -1, 1); F.push[2] = clampd(push.z, -1, 1);
    F.dv[0] = F.dv[1] = F.dv[2] = F.closeWant = F.closing = F.toGo = 0;
    if (drift.set) {
        const V3 dv = irot(s.q, drift.want - drift.has), to = drift.to - s.r;
        F.dv[0] = dv.x; F.dv[1] = dv.y; F.dv[2] = dv.z;
        F.toGo = norm(to);
        if (F.toGo > 1e-6) { F.closeWant = dot(drift.want, to) / F.toGo; F.closing = dot(drift.has, to) / F.toGo; }
    }
    turnAsked(F, s);
}

// Where the probe's head stands from the port: in front of its face along the axis, and off the axis, m.
void portGap(const State& s, double* gap, double* off) {
    const V3 a = ring.axis, vh = s.r + a * OC_DOCK_PROBE_M - (ringPos(timeOf(s)) - a * OC_HUB_PORT_M);
    *gap = -dot(vh, a);
    *off = norm(vh + a * *gap);
}

// As the docking crew starts, handed the craft where it is (dockEngage): lining up if it is in front of the port and near
// the axis already, else to the hold point first.
void startDock(FdState& F, const State& s) {
    State c = s;
    c.autoMode = OC_AUTO_DOCK;
    c.dock.autoBefore = OC_AUTO_DOCK;
    c.dock.phase = OC_DOCK_PH_TRANSFER;
    dockEngage(c);   // refused out at the edge of its reach, the way is still to the hold point
    F.dPhase = c.dock.refused ? OC_DOCK_PH_TRANSFER : c.dock.phase;
    F.dGHold = c.dock.gHold;
}

// The docking crew's law on a copy, with the shadow's memory of it. A person who has left the axis again (twice as far off
// it as the crew would line up from, behind the face, or half as far again out as the hold point) is taken up afresh.
void shadowDock(State& s, const Local& L) {
    FdState& F = s.fd;
    double gap, off;
    portGap(s, &gap, &off);
    if (F.dPhase >= OC_DOCK_PH_ALIGN && (gap < -1 || gap > 1.5 * OC_STANDOFF_M || off > 2 * (5 + 0.05 * std::fmax(gap, 0.0)) + 20)) startDock(F, s);
    State c = s;
    c.autoMode = OC_AUTO_DOCK;
    c.dock.phase = F.dPhase;
    c.dock.gHold = F.dGHold;
    c.rcs = {0, 0, 0};
    c.nozzleCmd = 0;
    double throttle = 0;
    aim.set = 0;
    drift.set = 0;
    dockCrew(c, L, &throttle);
    F.dPhase = c.dock.phase;
    F.dGHold = c.dock.gHold;
    F.gear = 0;
    command(F, L, 0, F.dPhase == OC_DOCK_PH_TRANSFER ? OC_FD_PH_DK_TRANSFER : F.dPhase == OC_DOCK_PH_ALIGN ? OC_FD_PH_DK_ALIGN : OC_FD_PH_DK_CLOSE);
    // the nose on the Ring until the turn in to the port's attitude, a kilometre from the hold point; from there the port's hold
    thrusters(F, s, c, F.dPhase == OC_DOCK_PH_TRANSFER && norm(s.r - holdPoint(timeOf(s))) > 1000.0 ? OC_SAS_TARGET : OC_SAS_PORT);
    drift.set = 0;
}

// ---- to a pad in the open Ring ----------------------------------------------------------------------------

// The approach's law on a copy: to the hold point on the small thrusters, round the Ring if it must, the nose on the Ring.
void shadowApproach(State& s, const Local& L) {
    FdState& F = s.fd;
    State c = s;
    c.autoMode = OC_AUTO_APPROACH;
    c.rcs = {0, 0, 0};
    c.nozzleCmd = 0;
    double throttle = 0;
    aim.set = 0;
    drift.set = 0;
    approachCrew(c, L, &throttle);
    F.gear = 0;
    command(F, L, 0, OC_FD_PH_AL_TRANSFER);
    thrusters(F, s, c, OC_SAS_TARGET);
    drift.set = 0;
}

// The whole way in, from wherever the craft is. From the fix to the pad it is the autoland's path by the craft's place
// alone (shadowLand), flown in the deck's hold. To the hold point it is the approach's law. Between the two is a stretch no
// hand can fly: out from the hub into the wheel and to the fix the autoland pushes along a plan with the drive swivelled
// through the seats. There the director does not show a cue nobody could follow: it says to call the autoland, and takes
// the person up again at the fix. At the hold point, at rest, it first asks the autoland on a copy whether it would take
// the craft, once a second (it is dear to ask), and says so if the propellant would not do.
void wayIn(State& s, const Local& L) {
    FdState& F = s.fd;
    const double t = timeOf(s);
    const bool capture = F.land.phase == OC_AL_PH_DEPART || F.land.phase == OC_AL_PH_CAPTURE;   // taken from the autoland on that stretch
    if (!capture && nearRing(s) && shadowLand(s, L)) {
        F.source = SRC_LAND;
        noThrusters(F);
        F.hold = OC_SAS_DECK;   // the deck's hold flies the velocity asked for (OC_AL_FD_*)
        turnAsked(F, s);
        return;
    }
    const bool atHold = norm(s.r - holdPoint(t)) < 30 && norm(s.v - ringVel(t)) < 1.0;
    if (capture || atHold || L.inRing) {   // (in the Ring's air and off the path the small thrusters do not carry the craft: the autoland takes it from anywhere)
        if (atHold && t >= F.tryAt) {
            State c = s;
            c.autoMode = OC_AUTO_AUTOLAND;
            const AutolandState was = s.autoland;
            c.autoland = AutolandState{};
            c.autoland.chosen = was.chosen;
            c.autoland.manner = was.manner;
            c.guard.on = 0;   // looked at now, as with no guard to bring it to order first
            autolandEngage(c, OC_AUTO_OFF);
            F.tryAt = t + 1;
            F.dPhase = c.autoMode != OC_AUTO_AUTOLAND && c.autoland.refused == OC_AL_NO_RESERVE;   // kept until it is asked again
            aim.set = 0;
        }
        const int short_ = atHold && F.dPhase;
        noCue(F, OC_FD_LEG_WAY_IN, short_ ? OC_FD_NO_PROPELLANT : OC_FD_NO_ACT);
        F.dPhase = short_;
        F.tryAt = atHold ? std::fmax(F.tryAt, t) : 0;
        F.act = short_ ? OC_FD_ACT_NONE : OC_FD_ACT_CALL_AUTOLAND;
        return;
    }
    F.source = SRC_LAND;
    F.dPhase = 0;
    shadowApproach(s, L);
}

// ---- the goal ---------------------------------------------------------------------------------------------

double fdOut[OC_FDO_COUNT];

// Nothing to chase: why, and on which leg.
void noCue(FdState& F, int leg, int why) {
    F.leg = leg;
    F.no = why;
    F.land = AutolandState{};
    F.source = SRC_NONE;
    F.valid = 0;
    F.dPhase = 0;
    F.tryAt = 0;
    F.act = OC_FD_ACT_NONE;
    noThrusters(F);
}

// Where the craft stands, each with a margin between going in and coming out, so that one flown along a bound does not
// flicker between two legs: in orbit as the crew counts it (crewPhaseFor's 150 km of periapsis; out again under goneBack's
// 120), and within the approach's reach of the Ring as oc_auto and docking count it (OC_DOCK_ENGAGE_M, OC_DOCK_ENGAGE_SPEED;
// out again a tenth further or a fifth faster).
// Within the deck's reach of the Ring the craft is at the Ring, whatever its path among the stars: riding with the wheel
// at a hundred metres a second its periapsis is under the ground, and it is neither climbing nor out of reach.
void whereItStands(FdState& F, const State& s) {
    if (nearRing(s)) { F.orbit = F.reach = 1; return; }
    const double peri = orbitOf(s).peri;
    if (peri > 150000) F.orbit = 1;
    else if (peri < 120000) F.orbit = 0;
    if (!ring.valid) { F.reach = 0; return; }
    const V3 d = s.r - ringPos(timeOf(s));
    const double far = norm(d), past = norm(s.v - ringVel(timeOf(s)) - cross(ring.normal * ring.rate, d));
    if (far < OC_DOCK_ENGAGE_M && past < OC_DOCK_ENGAGE_SPEED) F.reach = 1;
    else if (far > 1.1 * OC_DOCK_ENGAGE_M || past > 1.2 * OC_DOCK_ENGAGE_SPEED) F.reach = 0;
}

// ---- within reach, or not ---------------------------------------------------------------------------------

// What the climb to orbit still takes beyond the speed the orbit asks for, m/s, by the craft's height: the crew's own
// climb from 17C, read off it (from the runway it spends 10,918 m/s for an orbit of 7,617, of which the craft has 390 from
// the turning Earth). A craft flown another way loses otherwise; this is the measure there is until its plan is made.
const double LOSS_ALT[] = {   // m, every ten seconds of that climb
    3, 6, 309, 1192, 2321, 3720, 5524, 7716, 10208, 12936, 15840, 18958, 22319, 25904, 29690, 33653, 37753, 42014, 46577, 51427, 56552, 61950, 67624,
    73579, 79823, 86369, 93227, 100411, 107934, 115811, 124055, 132674, 141653, 150968, 160599, 170524, 180720, 191166, 201837, 212712, 223767,
    234979, 246323, 257776, 269311, 280904, 292528, 304158, 315766, 327323, 338802, 350173, 361406, 372468, 383329, 393955, 404311, 414362, 424072,
    433401, 442311, 450760, 458707, 466106, 472913, 479079, 484556, 489291, 493233, 496326, 498515, 499742, 500019};
const double LOSS_DV[] = {    // m/s
    3691, 3568, 3485, 3443, 3398, 3331, 3230, 3113, 2979, 2861, 2752, 2646, 2546, 2460, 2382, 2313, 2254, 2168, 2078, 1992, 1911, 1831, 1752, 1673,
    1594, 1516, 1436, 1356, 1275, 1193, 1111, 1032, 958, 890, 827, 768, 714, 663, 615, 572, 531, 493, 458, 426, 397, 370, 345, 322, 302, 283, 266,
    251, 237, 225, 214, 204, 195, 186, 179, 172, 164, 157, 150, 142, 133, 123, 112, 99, 83, 65, 44, 20, 1};
double climbLoss(double alt) {
    const int n = sizeof LOSS_ALT / sizeof LOSS_ALT[0];
    if (alt <= LOSS_ALT[0]) return LOSS_DV[0];
    for (int i = 1; i < n; ++i)
        if (alt < LOSS_ALT[i]) return LOSS_DV[i - 1] + (LOSS_DV[i] - LOSS_DV[i - 1]) * (alt - LOSS_ALT[i - 1]) / (LOSS_ALT[i] - LOSS_ALT[i - 1]);
    return 0;
}

// What the craft will have in orbit, kg: what it has, there; climbing, what the rocket equation leaves of it after the
// speed the orbit still asks for and the climb's losses from this height. (The insertion's own plan was tried for its
// last stretch and is no better: its burn time is all the propellant there is when there is too little, so a tank
// 4,000 kg short read as just enough.)
double propInOrbit(const FdState& F, const State& s, const Local& L) {
    if (F.orbit && !(s.autoMode == OC_AUTO_CREW && s.phase < OC_PH_ORBIT) && !(F.leg == OC_FD_LEG_CLIMB && F.source == SRC_CREW && F.phase < OC_PH_ORBIT)) return s.prop;
    const double ve = ISP * G0, vc = std::sqrt(MU / (RE + H_TARGET)), vh = dot(s.v, alongTrack(s, L));
    const double dv = std::fmax(0.0, vc - vh) + climbLoss(L.alt);
    return (M_DRY + s.prop) * std::exp(-dv / ve) - M_DRY;   // negative: it runs dry so far short of it
}

// Whether the goal is within reach, and what is if it is not. Home from orbit can always be promised while its propellant
// is there; from the air it is not reckoned (the entry's own predictor says where it ends: OC_RET_MISS).
void withinReach(FdState& F, const State& s, const Local& L) {
    F.atOrbit = propInOrbit(F, s, L);
    F.instead = 0;
    const bool there = F.leg == OC_FD_LEG_ARRIVED || s.dock.held == 1 || s.deck.onDeck;
    double takes = 0;
    switch (F.goal) {
    case OC_FD_GOAL_PAD: takes = s.deck.onDeck ? 0 : nearRing(s) && F.source == SRC_LAND && F.valid && F.fdPhase != OC_FD_PH_AL_TRANSFER ? OC_AL_RESERVE_KG : OC_FD_PAD_KG; break;
    case OC_FD_GOAL_HOME:
        if (!F.orbit && !s.dock.held && !s.deck.onDeck) { F.can = -1; F.margin = 0; return; }
        takes = OC_FD_HOME_KG;
        break;
    default: break;   // orbit, and the dock: the small thrusters use none
    }
    F.margin = (there && F.goal != OC_FD_GOAL_HOME ? s.prop : F.atOrbit) - takes;
    F.can = F.margin >= 0 || (there && F.goal != OC_FD_GOAL_HOME);
    if (!F.can && F.goal != OC_FD_GOAL_HOME && F.orbit && s.prop >= OC_FD_HOME_KG) F.instead = OC_FD_GOAL_HOME;
}

// The leg that leads to the goal from where the craft stands. Nothing here remembers a way: it is asked at every step.
// (climbing: the climb's own guidance has not finished its burn. The periapsis passes 150 km some seconds before the orbit
// is round, and a leg that changed there would take the cue away with the far side of the orbit still 300 km low.)
int legFor(const FdState& F, const State& s, bool climbing) {
    const int goal = F.goal;
    if (s.dock.held == 1) return goal == OC_FD_GOAL_DOCK ? OC_FD_LEG_ARRIVED : OC_FD_LEG_LET_GO;
    if (s.deck.onDeck) return goal == OC_FD_GOAL_PAD ? OC_FD_LEG_ARRIVED : OC_FD_LEG_LIFT;
    if (goal == OC_FD_GOAL_HOME) return OC_FD_LEG_HOME;
    if (!F.orbit || climbing || goal == OC_FD_GOAL_ORBIT) return OC_FD_LEG_CLIMB;   // in orbit the crew to orbit's last phase is the goal's own: the engine off
    if (!F.reach) return OC_FD_LEG_RENDEZVOUS;
    if (goal == OC_FD_GOAL_DOCK) return OC_FD_LEG_DOCK;
    return ringOpen(s) ? OC_FD_LEG_WAY_IN : OC_FD_LEG_DECK;
}

void cuesToward(State& s, const Local& L, bool handover, int from);

// Made for a hand: the cue does not step. From the cue of the step before it moves toward what the law now asks, no
// faster than a hand can follow (orbit_fd.h, OC_FD_HAND_*); what the law asks is kept beside it, for the page to show
// where the cue is going. Not where the law changes hands (a new source or none before: it starts where it is asked),
// nor in the flare and on the runway, where the law's own quickness is the point, nor on a leg flown by the small
// thrusters. The throttle shuts at once.
struct Cue { int valid, source, phase; double pitch, heading, bank, throttle; };
void shapeForAHand(FdState& F, const Cue& was) {
    F.toPitch = F.pitch; F.toHeading = F.heading; F.toBank = F.bank; F.toThrottle = F.throttle;
    if (!F.valid || F.hold || !was.valid || was.source != F.source) return;
    const bool quick = F.fdPhase == OC_FD_PH_FLARE || F.fdPhase == OC_FD_PH_ROLLOUT || F.fdPhase == OC_FD_PH_STOPPED || F.fdPhase == OC_FD_PH_HOLD || F.fdPhase == OC_FD_PH_ROLL ||
                       F.fdPhase >= OC_FD_PH_AL_CAPTURE;
    if (!quick) {
        const auto toward = [](double had, double want, double rate) { return had + clampd(wrap(want - had), -rate * D2R * OC_DT, rate * D2R * OC_DT); };
        F.pitch = toward(was.pitch, F.pitch, OC_FD_HAND_PITCH_DPS);
        F.heading = wrap(toward(was.heading, F.heading, OC_FD_HAND_HDG_DPS));
        F.bank = wrap(toward(was.bank, F.bank, OC_FD_HAND_BANK_DPS));
    }
    if (F.throttle > 0) F.throttle = was.throttle + clampd(F.throttle - was.throttle, -OC_FD_HAND_THROTTLE_PS * OC_DT, OC_FD_HAND_THROTTLE_PS * OC_DT);
}

// A person flying, and a goal said: the cues of the law that leads there from here, and whether there is within reach.
void towardTheGoal(State& s, const Local& L, bool handover, int from) {
    FdState& F = s.fd;
    const Cue was{F.valid, F.source, F.fdPhase, F.pitch, F.heading, F.bank, F.throttle};
    F.yaw = 0;
    cuesToward(s, L, handover, from);
    shapeForAHand(F, was);
    if (!F.on || F.goal == OC_FD_GOAL_NONE || s.crashed) { F.can = -1; F.margin = F.atOrbit = 0; F.instead = 0; return; }
    withinReach(F, s, L);
}

void cuesToward(State& s, const Local& L, bool handover, int from) {
    FdState& F = s.fd;
    F.arrived = 0;
    F.act = OC_FD_ACT_NONE;
    F.hand = 0;
    if (!F.on || F.goal == OC_FD_GOAL_NONE) { noCue(F, OC_FD_LEG_NONE, OC_FD_NO_NONE); return; }
    if (s.crashed) { noCue(F, OC_FD_LEG_NONE, OC_FD_NO_CRASHED); return; }
    whereItStands(F, s);
    const bool climbing = handover ? from == OC_AUTO_CREW && s.phase < OC_PH_ORBIT : F.leg == OC_FD_LEG_CLIMB && F.source == SRC_CREW && F.phase < OC_PH_ORBIT;
    const int leg = legFor(F, s, climbing);
    F.no = OC_FD_NO_NONE;
    switch (leg) {
    case OC_FD_LEG_ARRIVED:
        noCue(F, leg, OC_FD_NO_NONE);
        F.arrived = 1;
        return;
    case OC_FD_LEG_LET_GO:
        noCue(F, leg, OC_FD_NO_ACT);
        F.act = OC_FD_ACT_LET_GO;
        return;
    case OC_FD_LEG_RENDEZVOUS:
        noCue(F, leg, OC_FD_NO_WAY_YET);
        return;
    case OC_FD_LEG_WAY_IN:
        // the autoland's: its capture flown on from its memory, or from the fix by the craft's place alone
        if (handover || F.leg != leg) { F.land = handover && from == OC_AUTO_AUTOLAND ? s.autoland : AutolandState{}; F.tryAt = 0; }
        F.leg = leg;
        wayIn(s, L);
        return;
    case OC_FD_LEG_DOCK:
        if (handover || F.leg != leg || F.source != SRC_DOCK || !F.dPhase) {
            if (handover && from == OC_AUTO_DOCK && s.dock.phase >= OC_DOCK_PH_TRANSFER && s.dock.phase <= OC_DOCK_PH_CLOSE) { F.dPhase = s.dock.phase; F.dGHold = s.dock.gHold; }
            else startDock(F, s);
        }
        F.source = SRC_DOCK;
        F.leg = leg;
        F.land = AutolandState{};
        shadowDock(s, L);
        return;
    case OC_FD_LEG_DECK:
        // The roofed Ring's deck: to the hold point by the approach's law; from there its landing is the crew's.
        if (norm(s.r - holdPoint(timeOf(s))) < 30 && norm(s.v - ringVel(timeOf(s))) < 1.0) { noCue(F, leg, OC_FD_NO_ACT); F.act = OC_FD_ACT_CALL_DECK; return; }
        if (nearRing(s) && norm(s.r - holdPoint(timeOf(s))) > 1000) { noCue(F, leg, OC_FD_NO_ACT); F.act = OC_FD_ACT_CALL_DECK; return; }   // over the deck, or among the spokes
        F.leg = leg;
        F.source = SRC_LAND;
        F.land = AutolandState{};
        F.dPhase = 0;
        shadowApproach(s, L);
        return;
    case OC_FD_LEG_LIFT:
        noCue(F, leg, OC_FD_NO_ACT);
        F.act = ringOpen(s) ? OC_FD_ACT_CALL_WAY_OUT : OC_FD_ACT_CALL_TAKEOFF;
        return;
    case OC_FD_LEG_CLIMB:
        if (nearRing(s)) { noCue(F, leg, OC_FD_NO_NONE); F.arrived = F.goal == OC_FD_GOAL_ORBIT; return; }   // in orbit beside the Ring: nothing to point at
        if (handover && from == OC_AUTO_CREW) takeCrew(F, s);
        else if (handover || F.source != SRC_CREW || goneBack(s, L, F.phase)) startCrew(F, s, L);
        F.leg = leg;
        F.dPhase = 0;
        noThrusters(F);
        shadowCrew(s, L);
        F.arrived = F.goal == OC_FD_GOAL_ORBIT && F.phase == OC_PH_ORBIT;
        return;
    default:   // OC_FD_LEG_HOME
        if (handover && from == OC_AUTO_RETURN && s.ret.phase != OC_RET_PH_NONE) takeHome(F, s);
        else if (handover || F.source != SRC_HOME) startHome(F, s);
        else if (F.ret.phase >= OC_RET_PH_ROLLOUT && !s.onGround && L.alt > 20) startHome(F, s);   // off the runway again: home from here
        F.leg = leg;
        F.dPhase = 0;
        F.land = AutolandState{};
        shadowHome(s, L);
        if (!F.valid) F.no = OC_FD_NO_CUE_YET;
        F.arrived = F.ret.phase == OC_RET_PH_STOPPED;
        return;
    }
}

}   // namespace

// ---- the hooks ----------------------------------------------------------------------------------------

void fdReset(State& s) {
    s.fd = FdState{};
    s.fd.on = 1;
    s.fd.last = -1;
}

void fdHanded(State& s, int from) {
    s.fd.handed = 1;
    s.fd.from = from;
}

void fdBefore(State& s, const Local& L) {
    FdState& F = s.fd;
    const int who = s.autoMode;
    const bool handover = F.handed || who != F.last;
    const int from = F.handed ? F.from : F.last;
    F.handed = 0;
    F.last = who;
    if (who == OC_AUTO_RETURN) F.home = 1;       // a flight home is under way
    else if (who == OC_AUTO_CREW) F.home = 0;    // the crew is flying to orbit instead
    if (F.goal != OC_FD_GOAL_CREW) {
        // A goal has been said. While a crew flies, what is shown is that crew's command as ever (below); a person is shown
        // the way to the goal from here.
        if (who == OC_AUTO_OFF) { towardTheGoal(s, L, handover, from); aim.set = 0; return; }
        whereItStands(F, s);
        F.leg = legFor(F, s, who == OC_AUTO_CREW && s.phase < OC_PH_ORBIT);
        F.no = OC_FD_NO_NONE;
        F.act = OC_FD_ACT_NONE;
        F.arrived = F.leg == OC_FD_LEG_ARRIVED;
        // the autoland's capture and its way out, and the deck's landing and take-off, are the crews' alone
        withinReach(F, s, L);
        F.hand = who == OC_AUTO_AUTOLAND ? !s.autoland.out && s.autoland.phase >= OC_AL_PH_FINAL && s.autoland.phase <= OC_AL_PH_DESCEND
                                         : who != OC_AUTO_DECK && who != OC_AUTO_TAKEOFF && who != OC_AUTO_SHOW;
    }
    // the way in to the open Ring, a person flying it: the autoland's guidance, near the Ring though it is
    if (F.on && !s.crashed && !s.dock.held && who == OC_AUTO_OFF && ringOpen(s) && nearRing(s)) {
        if (handover) F.land = from == OC_AUTO_AUTOLAND ? s.autoland : AutolandState{};
        if (shadowLand(s, L)) { F.source = SRC_LAND; aim.set = 0; return; }
    }
    const bool quiet = nearRing(s) || (who == OC_AUTO_OFF && (s.sas == OC_SAS_PORT || s.sas == OC_SAS_DECK));
    if (!F.on || s.crashed || quiet) {
        F.land = AutolandState{};
        F.source = SRC_NONE;
        F.valid = 0;
        aim.set = 0;
        return;
    }
    switch (who) {
    case OC_AUTO_CREW:
        if (handover || F.source != SRC_CREW) takeCrew(F, s);
        shadowCrew(s, L);   // beside the crew: its command is the crew's own
        break;
    case OC_AUTO_RETURN:
        F.source = SRC_HOME;   // its own command, read after its law (fdAfter)
        break;
    case OC_AUTO_OFF:
        if (handover || F.source == SRC_NONE) {
            if (from == OC_AUTO_CREW) takeCrew(F, s);
            else if (from == OC_AUTO_RETURN && s.ret.phase != OC_RET_PH_NONE) takeHome(F, s);
            else if (F.home) startHome(F, s);
            else startCrew(F, s, L);
        }
        // Off the runway again after a flight home, the flight home is over: the crew to orbit's guidance.
        if (F.source == SRC_HOME && F.ret.phase >= OC_RET_PH_ROLLOUT && !s.onGround && L.alt > 20) {
            F.home = 0;
            startCrew(F, s, L);
        }
        if (F.source == SRC_CREW && goneBack(s, L, F.phase)) startCrew(F, s, L);
        if (F.source == SRC_CREW) shadowCrew(s, L);
        else shadowHome(s, L);
        break;
    default:   // the approach, docking, the deck landing: displays of their own
        F.source = SRC_NONE;
        F.valid = 0;
    }
    aim.set = 0;   // the step's own law aims afresh
}

void fdAfter(State& s, const Local& L, double throttle) {
    FdState& F = s.fd;
    if (F.last != OC_AUTO_RETURN || F.source != SRC_HOME) return;
    if (s.ret.phase == OC_RET_PH_NONE) { F.valid = 0; return; }
    F.gear = s.gear;
    homeCommand(F, s, L, throttle);
}

void fdGoalWriteOut(const State& s);

void fdWriteOut(const State& s, double* out) {
    const FdState& F = s.fd;
    out[OC_FD_ON] = F.on;
    fdGoalWriteOut(s);
    if (!(F.on && F.valid && !s.crashed && !s.dock.held)) return;   // writeOut has zeroed the rest
    out[OC_FD_VALID] = 1;
    out[OC_FD_PHASE] = F.fdPhase;
    out[OC_FD_PITCH_DEG] = F.pitch * R2D;
    out[OC_FD_HDG_DEG] = std::fmod(F.heading * R2D + 360, 360);
    out[OC_FD_BANK_DEG] = F.bank * R2D;
    out[OC_FD_THROTTLE] = F.throttle;
    out[OC_FD_ALPHA_DEG] = F.alpha * R2D;
    out[OC_FD_LIFT_BANK_DEG] = F.liftBank * R2D;
    out[OC_FD_GEAR] = F.gear;
}

void fdHash(const State& s, unsigned& h) {
    const FdState& F = s.fd;
    const double v[] = {(double)F.on, (double)F.last, (double)F.handed, (double)F.from, (double)F.home, (double)F.source, (double)F.phase,
                        F.thetaT, F.phiT, F.pegF0, F.pegF1, F.pegT, F.pegAt, (double)F.pegValid, (double)F.gear,
                        (double)F.valid, (double)F.fdPhase, F.pitch, F.heading, F.bank, F.throttle, F.alpha, F.liftBank};
    hashDoubles(h, v, sizeof v / sizeof v[0]);
    State carrier;   // returnHash reads a state's ret: the shadow's own, carried in one
    carrier.ret = F.ret;
    returnHash(carrier, h);
    if (F.land.flown) { carrier.autoland = F.land; autolandHash(carrier, h); }
    if (F.goal != OC_FD_GOAL_CREW) {   // nothing while no goal has been said
        const double w[] = {(double)F.goal, (double)F.leg, (double)F.no, (double)F.arrived, (double)F.act, (double)F.hand, (double)F.orbit, (double)F.reach,
                            (double)F.can, (double)F.instead, F.margin, F.atOrbit, F.toPitch, F.toHeading, F.toBank, F.toThrottle, F.yaw, (double)F.dPhase, F.dGHold, F.tryAt, (double)F.hold, F.push[0], F.push[1], F.push[2], F.dv[0], F.dv[1], F.dv[2],
                            F.closeWant, F.closing, F.toGo, F.att[0], F.att[1], F.att[2]};
        hashDoubles(h, w, sizeof w / sizeof w[0]);
    }
}

void fdGoalWriteOut(const State& s) {
    const FdState& F = s.fd;
    fdOut[OC_FDO_GOAL] = F.goal;
    fdOut[OC_FDO_LEG] = F.leg;
    fdOut[OC_FDO_NO] = F.no;
    fdOut[OC_FDO_ARRIVED] = F.arrived;
    fdOut[OC_FDO_ACT] = F.act;
    fdOut[OC_FDO_HAND] = F.hand;
    fdOut[OC_FDO_REACH] = F.goal > OC_FD_GOAL_NONE ? F.can : -1;
    fdOut[OC_FDO_MARGIN_KG] = F.margin;
    fdOut[OC_FDO_ORBIT_KG] = F.atOrbit;
    fdOut[OC_FDO_INSTEAD] = F.instead;
    const bool cue = F.on && F.valid && !s.crashed && !s.dock.held && F.goal > OC_FD_GOAL_NONE;
    fdOut[OC_FDO_TO_PITCH_DEG] = cue ? F.toPitch * R2D : 0;
    fdOut[OC_FDO_TO_HDG_DEG] = cue ? std::fmod(F.toHeading * R2D + 360, 360) : 0;
    fdOut[OC_FDO_TO_BANK_DEG] = cue ? F.toBank * R2D : 0;
    fdOut[OC_FDO_TO_THROTTLE] = cue ? F.toThrottle : 0;
    fdOut[OC_FDO_YAW] = cue ? F.yaw : 0;
    for (int i = OC_FDO_HOLD; i < OC_FDO_COUNT; ++i) fdOut[i] = 0;
    if (F.on && F.valid && !s.crashed && !s.dock.held) {
        fdOut[OC_FDO_HOLD] = F.hold;
        for (int i = 0; i < 3; ++i) {
            fdOut[OC_FDO_PUSH_X + i] = F.push[i];
            fdOut[OC_FDO_DV_X + i] = F.dv[i];
            fdOut[OC_FDO_ATT_ROLL_DEG + i] = F.att[i] * R2D;
        }
        fdOut[OC_FDO_CLOSE_WANT] = F.closeWant;
        fdOut[OC_FDO_CLOSING] = F.closing;
        fdOut[OC_FDO_TO_GO] = F.toGo;
    }
    // Held by the port, or a wreck, the craft is not stepped by a law and the director is not asked: said from the state.
    if (F.goal <= OC_FD_GOAL_NONE || !F.on || !(s.crashed || s.dock.held)) return;
    const int leg = s.crashed || s.dock.held != 1 ? OC_FD_LEG_NONE : legFor(F, s, false);
    fdOut[OC_FDO_LEG] = leg;
    fdOut[OC_FDO_NO] = leg == OC_FD_LEG_NONE ? OC_FD_NO_CRASHED : leg == OC_FD_LEG_LET_GO ? OC_FD_NO_ACT : OC_FD_NO_NONE;
    fdOut[OC_FDO_ARRIVED] = leg == OC_FD_LEG_ARRIVED;
    fdOut[OC_FDO_ACT] = leg == OC_FD_LEG_LET_GO ? OC_FD_ACT_LET_GO : OC_FD_ACT_NONE;
}

}   // namespace oc

extern "C" {

void oc_fd(int on) {
    oc::g.fd.on = on ? 1 : 0;
    if (!oc::g.fd.on) { oc::g.fd.source = 0; oc::g.fd.valid = 0; }
    oc::writeOut();
}

int oc_fd_goal(int goal) {
    oc::FdState& F = oc::g.fd;
    if (goal < 0 || goal >= OC_FD_GOAL_COUNT || goal == F.goal) return F.goal;   // refused, or as it is
    F.goal = goal;
    F.can = -1;
    F.instead = 0;
    F.margin = F.atOrbit = F.toPitch = F.toHeading = F.toBank = F.toThrottle = F.yaw = 0;
    F.leg = F.no = F.arrived = F.act = F.hand = F.orbit = F.reach = F.dPhase = 0;
    F.dGHold = F.tryAt = 0;
    oc::noThrusters(F);
    // The way is taken up afresh at the next step, from where the craft is: nothing of the goal before is carried over.
    if (oc::g.autoMode == OC_AUTO_OFF) { F.source = 0; F.valid = 0; F.land = oc::AutolandState{}; }
    oc::writeOut();
    return F.goal;
}

const double* oc_fd_out(void) { return oc::fdOut; }
int oc_fd_out_len(void) { return OC_FDO_COUNT; }

}   // extern "C"
