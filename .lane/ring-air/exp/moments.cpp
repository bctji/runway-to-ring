// The guard's last moments near the Ring, and what a landing leaves in the tank: the same program on either air.
#define main test_main
#include "../quicke/test/test_ring_guard.cpp"
#undef main
int main() {
    for (double v : {80.0, 95.0, 110.0}) for (double h : {20.0, 40.0}) {   // on the wings, the nose pushed down
        fresh(OC_WORLD_OPEN, 4000); placeOver(200, 0, h, -v, 0, 0, oc::PI, 3, 0); oc_guard(1); oc::g.thr = 0.03; oc_sas(OC_SAS_HOLD); double low = 1e9, had = 0; int taken = 0;
        for (int i = 0; i < 50 * 15 && get(OC_CRASHED) == 0; ++i) { oc_controls(gd(OC_GUARD_SAVES) > 0 ? 0 : -1, 0, 0, 0.03, 0, 0, 0, 0, 0); oc_step(1); low = std::fmin(low, dk(OC_DECK_HEIGHT)); had += gd(OC_GUARD_FLYING) * OC_DT; if (gd(OC_GUARD_SAVES) > 0 && !taken) { taken = 1; std::printf("wings %3.0f m/s from %2.0f m: taken at %.1f m, sinking %.1f", v, h, dk(OC_DECK_HEIGHT), -dk(OC_DECK_VERTICAL)); } }
        std::printf("; lowest %.1f m, had %.1f s, crashed %.0f\n", low, had, get(OC_CRASHED));
    }
    for (double h : {15.0, 25.0, 60.0, 150.0, 280.0}) {   // the drive shut in a hover
        fresh(OC_WORLD_OPEN, 4000); placeOver(200, 0, h, 0, 0, 0, oc::PI, 0, 90); oc_guard(1); oc_sas(OC_SAS_HOLD); double low = 1e9; int taken = 0;
        for (int i = 0; i < 50 * 30 && get(OC_CRASHED) == 0; ++i) { oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0); oc_step(1); low = std::fmin(low, dk(OC_DECK_HEIGHT)); if (gd(OC_GUARD_SAVES) > 0 && !taken) { taken = 1; std::printf("hover shut at %3.0f m: taken at %.1f m, falling %.1f", h, dk(OC_DECK_HEIGHT), -dk(OC_DECK_VERTICAL)); } }
        std::printf("; lowest %.1f m, crashed %.0f\n", low, get(OC_CRASHED));
    }
    for (double v : {20.0, 40.0, 60.0}) {   // sideways at a wall in the hold
        fresh(OC_WORLD_OPEN, 4000); placeOver(200, 100, 60, 0, 0, v, oc::PI, 0, 90); oc_guard(1); oc_sas(OC_SAS_DECK); double most = 0; int taken = 0;
        for (int i = 0; i < 50 * 40 && get(OC_CRASHED) == 0; ++i) { oc_controls(0, dk(OC_DECK_ACROSS) < v ? -1 : 0, 0, 0.5, 0, 0, 0, 1, 0); oc_step(1); most = std::fmax(most, dk(OC_DECK_C)); if (gd(OC_GUARD_SAVES) > 0 && !taken) { taken = 1; std::printf("at a wall at %2.0f m/s: taken %.0f m from the terraces at %.0f m/s", v, 434 - dk(OC_DECK_C), dk(OC_DECK_ACROSS)); } }
        std::printf("; came within %.0f m, crashed %.0f\n", 434 - most, get(OC_CRASHED));
    }
    for (double h : {30.0, 100.0, 220.0, 290.0}) {   // left hovering until the tank says down
        fresh(OC_WORLD_OPEN, 1000 + 2.2 * h); placeOver(200, 0, h, 0, 0, 0, oc::PI, 0, 90); oc_guard(1); oc_sas(OC_SAS_DECK); double at = -1; int i = 0;
        for (; i < 50 * 600 && get(OC_CRASHED) == 0 && !(at > 0 && dk(OC_DECK_ON_DECK) > 0); ++i) { oc_controls(0, 0, 0, 0.5, 0, 0, 0, 1, 0); oc_step(1); if (gd(OC_GUARD_SAVES) > 0 && at < 0) at = get(OC_PROP); }
        std::printf("hovering at %3.0f m until dry: taken with %.0f kg, on the floor with %.0f, used %.0f, crashed %.0f\n", h, at, get(OC_PROP), at - get(OC_PROP), get(OC_CRASHED));
    }
}
