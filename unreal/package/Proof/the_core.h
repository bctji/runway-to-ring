// the_core.h - the craft that the recorded flights are flown with: Flight/core, behind three functions.
//
// TO TRY A PORT OF YOUR OWN, or a craft you wrote from Ideas/: put it behind these three and leave fly.cpp as it is. MIT.
#pragma once

#include "flight_file.h"

#include "orbit_core.h"
#include "orbit_guard.h"
#include "orbit_scene.h"
#include "orbit_skyline.h"
#include "orbit_tv.h"

#include <cmath>

namespace craft {

inline double groundOf(double lat, double lon, void* who) {
    const double* g = static_cast<const double*>(who);
    return g[0] + g[1] * std::sin(lat * g[2]) * std::sin(lon * g[3]);
}

inline double* itsGround() { static double g[4]; return g; }   // the flight's own, by the file

// Begun as a file says. False: it cannot be.
inline bool begins(const flightfile::Start& s) {
    double* ground = itsGround();
    std::memcpy(ground, s.ground, sizeof s.ground);
    const bool flat = ground[0] == 0 && ground[1] == 0;
    oc_ground_by(flat ? nullptr : groundOf, ground, ground[0] + std::fabs(ground[1]));
    if (!oc_begin(s.lat, s.lon, s.heading, s.height, s.speed, s.propellant)) return false;
    oc_hands(s.hands);
    oc_guard(s.guard);
    oc_tv(s.vectoring);
    return true;
}

// One step of 0.02 s with these hands.
inline void flies(const double* h) {
    oc_controls(h[0], h[1], h[2], h[3], h[4], h[5], h[6], (int)h[7], h[8]);
    oc_step((int)(0.02 / OC_DT + 0.5));
}

// How it is now. (The hands of a row are not the craft's to say.)
inline flightfile::Row is() {
    flightfile::Row r;
    const double *o = oc_out(), *tv = oc_tv_out();
    r.t = o[OC_T];
    for (int i = 0; i < 3; ++i) r.at[i] = o[OC_SITE_E + i];
    r.over = o[OC_ALT] - groundOf(o[OC_LAT_DEG], o[OC_LON_DEG], itsGround());
    for (int i = 0; i < 4; ++i) r.turn[i] = o[OC_QW + i];
    r.rates[0] = tv[OC_TV_ROLL_RATE_DEG]; r.rates[1] = tv[OC_TV_PITCH_RATE_DEG]; r.rates[2] = tv[OC_TV_YAW_RATE_DEG];
    r.speed = o[OC_TAS]; r.mach = o[OC_MACH]; r.attack = o[OC_ALPHA_DEG]; r.slip = o[OC_BETA_DEG]; r.load = o[OC_G];
    r.drive = o[OC_THROTTLE]; r.propellant = o[OC_PROP]; r.wheels = o[OC_ON_GROUND]; r.guard = oc_guard_out()[OC_GUARD_FLYING];
    r.hash = oc_hash();
    return r;
}

}   // namespace craft
