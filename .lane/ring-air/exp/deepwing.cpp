#define main test_main
#include "../quickd/test/test_ring_air.cpp"
#undef main
int main() {
    for (double pitch : {3.0, 5.0}) for (double h0 : {15.0, 40.0, 80.0, 120.0}) {
        overTheRing(OC_WORLD_OPEN); placeOver(200, 0, h0, -100, 0, 0, oc::PI); oc::g.gear = 0; oc::g.nozzle = 0; oc::g.thr = 0.03;
        oc_controls(1, 0, 0, 0.03, 0, 0, 0, 0, 0); oc_step((int)(pitch / 12 * 50)); oc_controls(0, 0, 0, 0.03, 0, 0, 0, 0, 0);
        std::printf("pitch %.0f from %3.0f m:", pitch, h0);
        for (int k = 0; k < 10 && get(OC_CRASHED) == 0; ++k) { double lo = 1e9, hi = 0; for (int i = 0; i < 1000 && get(OC_CRASHED) == 0; ++i) { oc_step(1); lo = std::fmin(lo, dk(OC_DECK_HEIGHT)); hi = std::fmax(hi, dk(OC_DECK_HEIGHT)); } std::printf(" %.0f-%.0f@%.0f", lo, hi, -dk(OC_DECK_ALONG)); }
        std::printf("%s\n", get(OC_CRASHED) ? " CRASHED" : "");
    }
    for (double h : {15.0, 40.0, 100.0}) for (double fast : {80.0, 95.0}) {
        overTheRing(OC_WORLD_OPEN); placeOver(150, 0, h, 0, 0, 0, oc::PI); oc_sas(OC_SAS_DECK);
        for (int i = 0; i < 50 * 90 && -dk(OC_DECK_ALONG) < fast; ++i) { oc_controls(-1, 0, 0, 0.5, 0, 0, 0, 1, 0); oc_step(1); }
        const double lever = std::fmin(get(OC_THROTTLE), 0.05); oc_sas(OC_SAS_HOLD); oc_controls(0, 0, 0, lever, 0, 0, 0, 0, 0);
        std::printf("off the hold at %.0f m, %.0f m/s, lever %.3f (air law %.0f):", h, fast, lever, get(OC_AIR_LAW));
        for (int k = 0; k < 15 && get(OC_CRASHED) == 0; ++k) { double lo = 1e9, hi = 0; for (int i = 0; i < 1000 && get(OC_CRASHED) == 0; ++i) { oc_step(1); lo = std::fmin(lo, dk(OC_DECK_HEIGHT)); hi = std::fmax(hi, dk(OC_DECK_HEIGHT)); } std::printf(" %.0f-%.0f@%.0f", lo, hi, -dk(OC_DECK_ALONG)); }
        std::printf("%s\n", get(OC_CRASHED) ? " CRASHED" : "");
    }
}
