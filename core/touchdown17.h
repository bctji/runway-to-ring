// Web 17. Private flight model interface. MIT.
#pragma once
#include "internal.h"

namespace oc::td17 {
struct Jet {
    V3 strike;
    double pressure, wash, radius, clearance, normal;
};
struct Effects {
    V3 force, moment; // extra air loads only, N and N m in forward/right/down
    double lift, saved, suction, fountain, wash, normal;
    Jet jet[3];
};
struct Surface {
    V3 up; // local normal expressed in body axes
    double h; // centre height above surface
    V3 axis; // Ring spin axis in body, zero over Earth
    double across;
    bool ring;
};
struct Plume {
    double thrust, nozzle, bias;
    V3 gimbal; // roll, up and side in radians
};
Plume drive(const State& s, double thrust);
Effects nearSurface(Surface ground, V3 velocity, double density, double sound,
                    Plume p, double suctionScale = 1.);
Effects at(const State& s, double t, V3 r, Q q, V3 through, const Air& air,
           bool inRing, double thrust, bool nominal = false, Surface* surface = nullptr);
Effects now(const State& s, const Local& l, bool nominal = true);

struct Rate {
    double rim, accel, load, speed, slipW, brakeW;
};
struct Stage {
    Rate wheel[3];
    double washN;
};
void beginTick(State& s);
void sample(const State& s, Stage& k, const Stage* from, double dt);
void accept(State& s, const Stage (&k)[4], double dt);
// Returns the ground force opposing forward travel. The lateral force may
// also be limited by the tyre's friction circle. Angular reaction is body Nm.
double tyre(const State& s, Stage* stage, int i, double n, double vf, double vl,
            double& side, double& reaction);
void hash(const Ledger& d, unsigned& value);
// A negative pad accepts any licensed service pad. Indices start at zero.
int serviceReason(const State& s, int requiredPad=-1);
} // namespace oc::td17
