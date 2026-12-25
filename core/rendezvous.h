// rendezvous.h — what rendezvous.cpp lends: the two problems it stands on, for its tests and for whoever needs
// them, and the law itself for the flight director to run on a copy of the state. Not an API. MIT.
#pragma once

#include "internal.h"

namespace oc {

// Kepler's problem: where a body at r0 moving at v0 about the Earth is dt later, and how it moves. False if the
// iteration did not settle.
bool rdvKepler(V3 r0, V3 v0, double dt, V3* r, V3* v);

// Lambert's problem: the velocities at r1 and r2 of the path from one to the other in tof seconds, round the
// Earth the way `sense` turns (a unit vector along the angular momentum wanted), after k whole turns; with
// whole turns there are two, way 0 the slower and 1 the faster. False where there is none, or none that is an
// ellipse.
bool rdvLambert(V3 r1, V3 r2, double tof, V3 sense, int k, int way, V3* v1, V3* v2);

// The law. rdvRefusal: OC_RDV_NO_*, 0 if it may be asked for here. rdvBegin: its memory cleared, as when it is
// asked for (oc_auto does this; the director for its shadow). rdvCrew: a step's commands; it sets s.rcs, the
// torque and the aim, and when the craft is within the approach's reach it makes s.autoMode OC_AUTO_APPROACH
// and flies that step as the approach. rdvFill: the readouts for a memory, which need not be the state's own.
int rdvRefusal(const State& s);
void rdvBegin(State& s);
void rdvCrew(State& s, const Local& L, double* throttle);
void rdvFill(const State& s, const RdvState& k, double* out);
extern long long rdvSolves;   // Lambert's problems solved so far: for tests, nothing in flight reads it

}   // namespace oc
