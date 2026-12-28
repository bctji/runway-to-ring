// guard_crew.cpp — the guard (orbit_guard.h) under a crew: what a crew's step is asked that a person's cannot be.
//
// A person's step stands if the guard's recovery, flown from where it leads, keeps clear: nobody knows what the hands will do next,
// so nothing else can be counted on. A crew's law is known, and its flight is the same every time. So under a crew there are two
// proofs that a state is safe: the recovery flown from it keeps clear; or the crew's own flight from it, flown on a copy by the core
// itself with its own contacts, comes without a wreck to its end, or to a state from which the recovery keeps clear. A landing, a
// docking, a burn down through the roof's gap and a lift-off in a wind are the second: no recovery clears from the last metres over
// a runway, and nothing is wrong there.
//
// The argument is guard.cpp's with "safe" read so. From a state safe by the second proof the crew's step leads to one that is safe
// by it too, for it is a step along the flight that was looked at; from one safe only by the first, the crew's step is taken if it
// leads to a safe state, and if not the recovery's is, along a path found clear. So a safe state is followed by a safe one, and the
// guard takes a crew's craft only where its own flight ends in a wreck, at the last step from which the recovery still clears.
//
// It is asked only when the first proof fails (guard.cpp, ring_guard.cpp), and what it finds stands for as many steps as it flew
// ahead: the flight that is then flown is the flight that was looked at, to the bit, unless somebody calls another crew, takes the
// craft, or changes the wind, and each of those is looked at again within the seconds the guard sleeps for at the most. MIT.
#include "internal.h"

namespace oc {
namespace {

// chosen
const int EARTH_STEPS = 1500;   // steps a crew's flight is followed for at the most over the Earth: half a minute, which a flare, a touch and a lift-off are well within
const int ROLLOUT_STEPS = 2750; // 55 s from first runway contact, including three seconds at rest
const int RING_STEPS = 6000;    // and at the Ring: two minutes, for the deck crew's way down from its burn and the carrier's from its capture take a minute and a half
const int REST = 150;           // steps on the ground or the deck, unwrecked, after which it is down: three seconds
const int EARTH_EVERY = 10, EARTH_LATER = 25;   // steps between the moments it asks whether the recovery clears again over the Earth, where that is a quick look: so often for the first two seconds
// At the Ring that look is the core flown ahead on every way out there is, and where a crew is committed none serves: there it asks after
// GUARD_CREW_EVERY steps and then after twice as many each time. (Asked every second all the way down, the deck crew's burn through the gap
// cost one step of a quarter of a second.)
bool asksAt(bool ring, int j) {
    if (!ring) return j % (j <= 100 ? EARTH_EVERY : EARTH_LATER) == 0;
    if (j % GUARD_CREW_EVERY) return false;
    const int k = j / GUARD_CREW_EVERY;
    return (k & (k - 1)) == 0;
}

bool safeAt(const State& s) { return ringGuardHas(s) ? ringGuardLook(s, nullptr, nullptr, nullptr) != 0 : guardSafe(s); }

// A return may roll on just the mains for three seconds and still wreck.
// The return recorder latches its first stop. Require current support,
// speed relative to the runway and position throughout the rest as well.
bool stoppedOnRunway(const State& s) {
    if (!s.ret.stopped || !supportedGear(s) || s.thr != 0 || s.brake < .5) return false;
    for (const auto& leg : s.sys.skin.leg) if (!(leg.contactN > 0)) return false;
    if (!(norm(s.v - cross({0, 0, WE}, s.r)) < .3)) return false;
    const V3 p = sitePos(s.r, timeOf(s));
    const double sn = std::sin(site.hdg), cs = std::cos(site.hdg);
    const double along = p.x * sn + p.y * cs, off = p.x * cs - p.y * sn;
    return along >= 0 && along <= OC_RET_RUNWAY_M && std::fabs(off) <= OC_RET_RUNWAY_HALF_M;
}

}   // namespace

int guardCrewThrough(State c, int most) {
    c.guard.on = 0;   // the crew's own flight, as it flies it with nobody under it
    c.fd.on = 0;      // and nobody to show it to
    const bool automatic = most <= 0;
    if (automatic) most = ringGuardHas(c) ? RING_STEPS : EARTH_STEPS;
    int rests = 0, firstContact = 0;
    for (int j = 1; j <= most; ++j) {
        stepOnce(c);
        if (c.crashed) return 0;
        if (c.dock.held) return j;
        const bool down = c.onGround || c.deck.onDeck;
        const bool runway = c.onGround && c.sys.enabled && c.autoMode == OC_AUTO_RETURN;
        if (runway && !firstContact) {
            // A normal 17C rollout alone takes longer than EARTH_STEPS.
            // Extend once. A bounce cannot reset the deadline or the guard's wakeup.
            firstContact = j;
            if (automatic) most = j + ROLLOUT_STEPS;
        }
        rests = down && (!runway || stoppedOnRunway(c)) ? rests + 1 : 0;
        if (rests >= REST) return runway ? firstContact : j - REST + 1;
        if (down) continue;
        if (c.autoMode == OC_AUTO_OFF) return safeAt(c) ? j : 0;   // it gives the craft to a person there, who is watched from there
        if (asksAt(ringGuardHas(c), j) && safeAt(c)) return j;
    }
    return 0;
}

}   // namespace oc
