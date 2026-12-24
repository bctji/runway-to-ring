// prove.cpp - is this the core that was tested? One flight, the same every time: off a runway in Texas and into an orbit, 759 s, 37,951 steps, by the
// core's own crew, and the hash of all of its state at the end. From this folder:
//
//   g++ -O2 -std=c++17 -Icore prove.cpp core/*.cpp -o prove && ./prove
//   cl /O2 /std:c++17 /EHsc /fp:precise /Icore prove.cpp core\*.cpp        (Windows; not tried)
//
// The same hash is the same flight to the last bit. Another compiler, another processor's mathematics or another library's sin() gives another
// hash and the same flight for every purpose but that one; so then the end of it is held against the numbers a person reads. Ends with 0 for
// either, and with 1 if it is another flight. MIT.
#include "orbit_core.h"

#include <cmath>
#include <cstdio>

int main() {
    const unsigned HASH = 0x@HASH@u;
    // and what it has been found to be elsewhere, with every figure the same
    const struct { unsigned hash; const char* by; } elsewhere[] = {@ELSEWHERE@};
    struct { const char* what; double is, was, within; const char* unit; } ends[] = {
        {"the highest point of the orbit", 0, @APO@, 0.05, "km"},
        {"the lowest", 0, @PERI@, 0.05, "km"},
        {"its slope to the equator", 0, @INC@, 0.001, "degrees"},
        {"the propellant left", 0, @PROP@, 2, "kg"},
        {"the most the air pushed on the way", 0, @QBAR@, 5, "Pa"},
        {"the most the crew felt", 0, @G@, 0.01, "g"},
    };
    oc_reset(32.91569901, -97.02600098, 180.3);
    const double* o = oc_out();
    double q = 0, g = 0;
    while (o[OC_T] <= 759 || o[OC_PHASE] != OC_PH_ORBIT) {
        oc_step(1);
        q = std::fmax(q, o[OC_QBAR]);
        if (o[OC_T] > 1) g = std::fmax(g, o[OC_G]);
    }
    for (const auto& e : elsewhere) if (e.hash && oc_hash() == e.hash) { std::printf("%.0f s from the runway to an orbit of %.0f by %.0f km: hash %08x, the same to the last bit as %s\n", o[OC_T], o[OC_APO] / 1000, o[OC_PERI] / 1000, e.hash, e.by); return 0; }
    if (oc_hash() == HASH) { std::printf("%.0f s from the runway to an orbit of %.0f by %.0f km: hash %08x, the same to the last bit\n", o[OC_T], o[OC_APO] / 1000, o[OC_PERI] / 1000, HASH); return 0; }
    const double is[] = {o[OC_APO] / 1000, o[OC_PERI] / 1000, o[OC_INC_DEG], o[OC_PROP], q, g};
    bool near = true;
    std::printf("hash %08x and not %08x: other bits. By the numbers:\n", oc_hash(), HASH);
    for (int i = 0; i < 6; ++i) {
        const bool ok = std::fabs(is[i] - ends[i].was) <= ends[i].within;
        near = near && ok;
        std::printf("  %-36s %12.4f, was %12.4f %-8s %s\n", ends[i].what, is[i], ends[i].was, ends[i].unit, ok ? "" : "<- NOT NEAR");
    }
    std::printf(near ? "the same flight, by another arithmetic\n" : "ANOTHER FLIGHT: a file of the core is not the one that was tested, or the compiler was told to be careless\n");
    return near ? 0 : 1;
}
