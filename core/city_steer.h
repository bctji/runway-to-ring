#pragma once
// City avoidance, sampled at the 50 Hz flight tick. The caller owns mode selection and guard
// priority. o starts with the pilot's pitch, roll, yaw, throttle, forward, right and down.
// This law writes ordinary control requests only. The host provides cityExp. MIT.
namespace city_steer {
inline double bound(double x, double lo, double hi) { return x < lo ? lo : x > hi ? hi : x; }
inline double axis(double x) { return bound(x, -1., 1.); }
}

inline void citySteer(double* o, double c, double height, double along, double across,
                      double vertical, double airspeed, double airPitch, double airBank,
                      double directionYaw, bool hold, bool low, bool towardsLower) {
    using city_steer::axis;
    using city_steer::bound;
    if (hold) {
        // Centred sticks let the deck hold bleed off the velocity it captured. Leave gear and
        // brakes with the host. A small obstacle below permits a climb while speed runs down.
        o[0] = o[1] = o[2] = o[4] = o[5] = o[6] = 0.;
        o[3] = low && height < 60. ? .88 : .5;
        return;
    }

    // Wing-borne. Motion along the floor determines apparent weight, while speed through the
    // air determines lift. These are the same bounded corrections as the JS tower fallback.
    const double speed = __builtin_fabs(along) < 60. ? 60. : __builtin_fabs(along);
    const double wind = airspeed < 60. ? 60. : airspeed;
    const double weight = (221. - speed) / 101.;
    const double lift = 120. / wind;
    const double nose = 2.45 * weight * weight * lift * lift * cityExp((height - 45.) / 75.);
    const double target = low ? 65. : 55.;
    const double pitch = bound(nose + (.13 * (target - height) - .8 * vertical) * 57.29577951308232 / speed, -6., 9.);
    const double sign = along < 0. ? 1. : -1.;
    const bool centre = !low || towardsLower;
    const double bank = centre ? bound(sign * (.85 * c + 3.5 * across), -42., 42.) : 0.;
    o[0] = axis((pitch - airPitch) / 8.);
    o[1] = axis((bank - airBank) / 17.);
    o[2] = centre ? axis(sign * (.028 * c + .24 * across)) : 0.;
    o[3] = bound(o[3], 0., 1.);
    o[4] = axis(o[4]);
    // Right points towards -c when the nose faces against the spin. A sliding or reversing
    // craft can be travelling the other way. Use the actual heading for the side jets.
    const double right = __builtin_fabs(directionYaw) > 90. ? 1. : -1.;
    o[5] = centre ? axis(right * (.15 * c + .9 * across)) : 0.;
    o[6] = low && height < 55. && __builtin_fabs(airBank) < 50. ? -1. : axis(o[6]);
}
