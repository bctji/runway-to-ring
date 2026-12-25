// rendezvous.cpp — the crew's rendezvous (orbit_rendezvous.h). Its place in the core: the law follows. MIT.

#include "rendezvous.h"

#include <cstring>

namespace oc {

namespace {
double out[OC_RDV_COUNT];
}

void rdvReset(State& s) { s.rdv = RdvState{}; }
void rdvEngage(State& s, int was) { s.autoMode = was; }
void rdvCrew(State& s, const Local& L, double* throttle) { pilot(s, L, throttle); }
void rdvWriteOut(const State&) { std::memset(out, 0, sizeof out); }
void rdvHash(const State&, unsigned&) {}

}   // namespace oc

extern "C" {

const double* oc_rdv_out(void) { return oc::out; }
int oc_rdv_out_len(void) { return OC_RDV_COUNT; }

}   // extern "C"
