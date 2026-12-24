#define main test_main
#include "../quicke/test/test_ring_air.cpp"
#undef main
int main() {
    overTheRing(OC_WORLD_OPEN);
    for (double h : {10.0, 100.0, 200.0, 290.0}) { double sum = 0; int n = 0; for (int seed = 0; seed < 200; ++seed) { oc::g.ringAir.windSeed = seed; oc::g.ringAir.wind = 1; for (int k = 0; k < 40; ++k) { const V3 w = oc::ringWindAt(oc::g.ringAir, k * 0.157, -380 + 19.0 * k, h, 1000.0 * k); sum += std::hypot(w.x, w.y); ++n; } } std::printf("wind at %.0f m: %.2f m/s on the mean\n", h, sum / n); }
    oc::g.ringAir.wind = 0;
    for (double h : {200.0, 60.0, 40.0, 20.0, 3.0}) { placeOver(90, 0, h); std::printf("jet from %.0f m: radius %.1f m, %.1f Pa, %.1f m/s, dust %.0f\n", h, ra(OC_RA_JET_RADIUS), ra(OC_RA_JET_PRESSURE), ra(OC_RA_JET_WASH), ra(OC_RA_JET_DUST)); }
}
