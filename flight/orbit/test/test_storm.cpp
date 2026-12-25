// The storm's tests (orbit_storm.h; handoff/STORM.md), each stated as what a hurricane is or as a promise of the core.
// Run one by name (test_storm the_wind_against_the_distance) or all; ctest runs each line below that reads
// "// TEST: <name>". MIT.
//
// TEST: the_wind_against_the_distance
// TEST: the_eye_is_calm
// TEST: by_height
// TEST: inward_at_the_sea
// TEST: the_wall_lifts
// TEST: bands_of_rain
// TEST: its_gusts
// TEST: it_ends
// TEST: it_moves
// TEST: far_from_it_no_flight_is_changed
// TEST: the_same_everywhere_it_is_built
// TEST: refused_and_taken_away
// TEST: not_on_a_hosts_earth
// TEST: the_start_point
// TEST: carried_and_shaken
// TEST: its_replays

#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_skyline.h"
#include "../core/orbit_storm.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <vector>

namespace {

int failures = 0;

#define CHECK(cond, ...)                                                   \
    do {                                                                   \
        if (!(cond)) {                                                     \
            std::printf("  FAIL %s:%d: %s — ", __FILE__, __LINE__, #cond); \
            std::printf(__VA_ARGS__);                                      \
            std::printf("\n");                                             \
            ++failures;                                                    \
        }                                                                  \
    } while (0)

const double PI = 3.14159265358979323846, D2R = PI / 180, R2D = 180 / PI, RE = 6371000.0;
const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C

double get(int i) { return oc_out()[i]; }
double storm(int i) { return oc_storm_out()[i]; }

void fresh() { oc_reset(LAT, LON, HDG); }
// The Gulf's storm standing still, so that what is measured is the storm's own wind.
void still() { fresh(); oc_storm(1, OC_STORM_LAT, OC_STORM_LON, OC_STORM_COURSE_DEG, 0, OC_STORM_SEED); }

struct S { double e, n, u, ge, gn, gu, rain, cloud; int part; };

// The storm so many m east and north of where its middle was at nought, h up, at t.
S at(double x, double y, double h, double t = 0) {
    const double lat = OC_STORM_LAT + y / RE * R2D, lon = OC_STORM_LON + x / (RE * std::cos(lat * D2R)) * R2D;
    double o[8];
    S s;
    s.part = oc_storm_at(lat, lon, h, t, o);
    s.e = o[0]; s.n = o[1]; s.u = o[2]; s.ge = o[3]; s.gn = o[4]; s.gu = o[5]; s.rain = o[6]; s.cloud = o[7];
    return s;
}

// Round a circle about the middle: the mean of the wind along the circle (anticlockwise) and across it (outward), and of the lift, with its least and most.
struct Ring { double along, out, lift, least, most, rain, cloud, speed; };
Ring ring(double r, double h, double t = 0, int n = 720) {
    Ring o{0, 0, 0, 1e9, -1e9, 0, 0, 0};
    for (int i = 0; i < n; ++i) {
        const double th = 2 * PI * i / n, c = std::cos(th), s = std::sin(th);
        const S a = at(r * c, r * s, h, t);
        o.along += (-s * a.e + c * a.n) / n;
        o.out += (c * a.e + s * a.n) / n;
        o.lift += a.u / n;
        o.least = std::fmin(o.least, a.u);
        o.most = std::fmax(o.most, a.u);
        o.rain += a.rain / n;
        o.cloud += a.cloud / n;
        o.speed += std::hypot(a.e, a.n) / n;
    }
    return o;
}

void theWindAgainstTheDistance() {
    still();
    // 3 km up, where the aircraft that measured it fly: the most of it, and where
    double most = 0, where = 0;
    for (double r = 1000; r < 100000; r += 250) { const double v = ring(r, 3000, 0, 90).along; if (v > most) { most = v; where = r; } }
    std::printf("  3 km up: the most %.2f m/s, %.2f km out\n", most, where / 1000);
    CHECK(std::fabs(most - OC_STORM_VMAX_MS * 1.02) < 2.0, "%.2f m/s", most);   // a band's 8 %% is on a part of each circle
    CHECK(std::fabs(where - OC_STORM_RMAX_M) < 3500, "%.1f km", where / 1000);
    // inside, a power of the distance near 1 (Willoughby's n): twice as far out, 2^1.1 the wind
    const double v6 = ring(6000, 3000).along, v12 = ring(12000, 3000).along, n = std::log(v12 / v6) / std::log(2.0);
    std::printf("  %.2f m/s at 6 km, %.2f at 12: as the distance to the power %.3f\n", v6, v12, n);
    CHECK(std::fabs(n - 1.1) < 0.02, "%.3f", n);
    // outside, steep at first and then slow: Willoughby's two lengths
    const double v40 = ring(40000, 3000).along, v60 = ring(60000, 3000).along, v100 = ring(100000, 3000).along, v150 = ring(150000, 3000).along, v190 = ring(190000, 3000).along;
    std::printf("  outside: %.1f at 40 km, %.1f at 60, %.1f at 100, %.1f at 150, %.1f at 190\n", v40, v60, v100, v150, v190);
    const auto outer = [](double r) { return OC_STORM_VMAX_MS * (0.76 * std::exp(-(r - 24000) / 230000) + 0.24 * std::exp(-(r - 24000) / 25000)); };
    for (double r : {40000.0, 60000.0, 100000.0, 150000.0, 190000.0}) {
        const double v = ring(r, 3000).along;
        CHECK(std::fabs(v / outer(r) - 1) < 0.07, "%.0f km: %.2f against %.2f", r / 1000, v, outer(r));
    }
    double last = 1e9;
    for (double r = 34000; r < 259000; r += 2000) { const double v = ring(r, 3000, 0, 180).along; CHECK(v < last + 0.3, "more wind at %.0f km than nearer in: %.2f after %.2f", r / 1000, v, last); last = v; }
    // and it turns the way a storm north of the equator does: east of the middle it blows to the north
    const S e = at(50000, 0, 3000);
    CHECK(e.n > 30 && std::fabs(e.e) < 5, "%.1f east, %.1f north", e.e, e.n);
    CHECK(std::fabs(ring(60000, 3000).out) < 0.5, "%.2f m/s outward at 3 km", ring(60000, 3000).out);
}

void theEyeIsCalm() {
    fresh();   // moving, as it is
    double most = 0;
    for (double h : {10.0, 200.0, 500.0, 1500.0, 3000.0, 9000.0})
        for (double r : {0.0, 2000.0, 4000.0, 6000.0})
            for (int i = 0; i < 12; ++i) {
                const S a = at(r * std::cos(i * PI / 6), r * std::sin(i * PI / 6), h);
                most = std::fmax(most, std::hypot(a.e + a.ge, a.n + a.gn));
                CHECK(a.part == OC_STORM_IN_EYE && a.rain == 0 && a.cloud == 0 && std::fabs(a.u + a.gu) < 1.5, "%.0f km out, %.0f m up: part %d, rain %.1f, cloud %.2f, %.2f m/s up", r / 1000, h, a.part, a.rain, a.cloud, a.u + a.gu);
            }
    const S mid = at(0, 0, 500);
    std::printf("  within 6 km of the middle the wind is at most %.1f m/s, gusts and all; at the middle %.2f (half the storm's own %.0f)\n", most, std::hypot(mid.e, mid.n), OC_STORM_SPEED_MS);
    CHECK(most < 22, "%.1f m/s", most);
    CHECK(std::fabs(std::hypot(mid.e, mid.n) - 0.5 * OC_STORM_SPEED_MS) < 0.05, "%.2f", std::hypot(mid.e, mid.n));
    // and the stadium: the eye is wider higher up
    double low = 0, high = 0;
    for (double r = 10000; r < 40000; r += 100) { if (at(r, 0, 1000).part == OC_STORM_IN_EYE) low = r; if (at(r, 0, 13000).part == OC_STORM_IN_EYE) high = r; }
    std::printf("  the eye's wall is %.1f km from the middle 1 km up and %.1f km at 13 km\n", low / 1000, high / 1000);
    CHECK(low > 17000 && low < 20000 && high - low > 8000 && high - low < 11000, "%.1f and %.1f km", low / 1000, high / 1000);
}

void byHeight() {
    still();
    const auto peak = [](double h, double from, double to) { double m = 0; for (double r = from; r <= to; r += 500) m = std::fmax(m, ring(r, h, 0, 60).speed); return m; };
    const double p10 = peak(10, 15000, 40000), p500 = peak(500, 15000, 40000), p3 = peak(3000, 15000, 40000), p8 = peak(8000, 15000, 45000), p12 = peak(12000, 15000, 50000), p16 = peak(16000, 15000, 50000);
    std::printf("  the wall's most: %.1f m/s at 10 m, %.1f at 500 m, %.1f at 3 km, %.1f at 8, %.1f at 12, %.1f at 16\n", p10, p500, p3, p8, p12, p16);
    CHECK(std::fabs(p500 / p3 - 1.2) < 0.03, "%.3f", p500 / p3);    // Franklin, Black and Valde: most some 500 m up
    CHECK(std::fabs(p10 / p3 - 0.9) < 0.03, "%.3f", p10 / p3);      // and nine tenths at the sea
    CHECK(p8 < p3 && p12 < p8 && p16 < 0.15 * p3, "%.1f %.1f %.1f %.1f", p3, p8, p12, p16);
    const double far10 = ring(120000, 10).speed, far500 = ring(120000, 500).speed, far3 = ring(120000, 3000).speed;
    std::printf("  120 km out: %.3f of the wind at 3 km at 10 m, %.3f at 500 m\n", far10 / far3, far500 / far3);
    CHECK(std::fabs(far10 / far3 - 0.8) < 0.03 && std::fabs(far500 / far3 - 1.1) < 0.06, "%.3f %.3f", far10 / far3, far500 / far3);
    const S top = at(26000, 0, OC_STORM_TOP_M + 1);
    CHECK(top.e == 0 && top.n == 0 && top.u == 0 && top.ge == 0, "wind over its top");
}

void inwardAtTheSea() {
    still();
    for (double r : {30000.0, 60000.0, 120000.0}) {
        const Ring low = ring(r, 10), mid = ring(r, 800), high = ring(r, 2000);
        const double a = std::atan2(-low.out, low.along) * R2D, b = std::atan2(-mid.out, mid.along) * R2D;
        std::printf("  %.0f km out: turned inward by %.1f degrees at 10 m, %.1f at 800 m, %.2f m/s inward at 2 km\n", r / 1000, a, b, -high.out);
        CHECK(a > 20 && a < 23 && b > 5 && b < 15 && std::fabs(high.out) < 0.3, "%.1f %.1f %.2f", a, b, high.out);   // Zhang and Uhlhorn: 23 degrees or so at the sea
    }
    const Ring eye = ring(8000, 10);
    CHECK(std::fabs(eye.out) < 0.2, "%.2f m/s across the circles in the eye", eye.out);
}

void theWallLifts() {
    still();
    // 9 km up the wall's ring stands 21.6 + 0.8 x 9 = 28.8 km out; the lift is a kilometre inside the strongest wind
    const Ring up = ring(27800, 9000, 0, 2880);
    std::printf("  the wall 9 km up: %.2f m/s up round the ring, from %.2f to %.2f\n", up.lift, up.least, up.most);
    CHECK(up.lift > 4 && up.lift < 6, "%.2f", up.lift);            // 3 to 6 m/s round the ring
    CHECK(up.most > 14 && up.most <= 20, "%.2f", up.most);         // and cores that are rare and strong
    CHECK(up.least > 0, "%.2f", up.least);
    int fast = 0;
    for (int i = 0; i < 2880; ++i) { const double th = 2 * PI * i / 2880; if (at(27800 * std::cos(th), 27800 * std::sin(th), 9000).u > 10) ++fast; }
    std::printf("  over 10 m/s on %.1f %% of the ring\n", fast / 28.8);
    CHECK(fast > 0 && fast < 0.15 * 2880, "%d of 2880", fast);     // Jorgensen, Zipser and LeMone: the strongest tenth
    // the same core an hour's turn on: it is carried round, it does not flicker
    double best = -1e9, bestTh = 0, later = -1e9, laterTh = 0;
    for (int i = 0; i < 2880; ++i) {
        const double th = 2 * PI * i / 2880, a = at(27800 * std::cos(th), 27800 * std::sin(th), 9000, 0).u, b = at(27800 * std::cos(th), 27800 * std::sin(th), 9000, 300).u;
        if (a > best) { best = a; bestTh = th; }
        if (b > later) { later = b; laterTh = th; }
    }
    const double went = std::remainder(laterTh - bestTh, 2 * PI);
    std::printf("  the strongest core went %.1f degrees round in five minutes\n", went * R2D);
    CHECK(std::fabs(later - best) < 0.5 && went > 20 * D2R && went < 40 * D2R, "%.2f then %.2f, %.1f degrees", best, later, went * R2D);
    // beside it the air sinks: under the rain outside (below 5 km), and in a sheath on the eye's side
    const Ring under = ring(24000 - 1000 + 6000, 3000, 0, 1440), sheath = ring(24000 - 5000, 3000, 0, 1440), higher = ring(21600 + 0.8 * 8000 - 1000 + 6000, 8000, 0, 360);
    std::printf("  3 km up: %.2f m/s under the rain outside it (to %.2f), %.2f in the sheath inside; 8 km up outside %.2f\n", under.lift, under.least, sheath.lift, higher.lift);
    CHECK(under.lift < -3 && under.lift > -6 && under.least > -11 && under.least < -6, "%.2f, %.2f", under.lift, under.least);
    CHECK(sheath.lift < -1 && sheath.lift > -3, "%.2f", sheath.lift);
    CHECK(higher.lift > -0.5, "%.2f", higher.lift);
    // and nothing goes through the sea
    for (double r = 15000; r < 60000; r += 1500) { const S a = at(r, 500, 0); CHECK(a.u == 0 && a.gu == 0, "%.3f m/s up at the sea, %.0f km out", a.u + a.gu, r / 1000); }
}

void bandsOfRain() {
    still();
    // along a circle 80 km out the rain comes and goes three times; where it rains hard there is cloud and more wind
    int bands = 0;
    bool in = false;
    double most = 0, least = 1e9, windIn = 0, windOut = 0;
    int nIn = 0, nOut = 0;
    for (int i = 0; i <= 3600; ++i) {
        const double th = 2 * PI * i / 3600;
        const S a = at(80000 * std::cos(th), 80000 * std::sin(th), 2000);
        most = std::fmax(most, a.rain);
        least = std::fmin(least, a.rain);
        const double v = std::hypot(a.e, a.n);
        if (a.rain > 20) { if (!in) ++bands; in = true; windIn += v; ++nIn; CHECK(a.cloud > 0.6, "rain of %.0f mm/h out of cloud %.2f", a.rain, a.cloud); }
        else if (a.rain < 6) { in = false; windOut += v; ++nOut; }
    }
    std::printf("  80 km out: %d bands; rain from %.1f to %.1f mm/h; %.1f m/s in them, %.1f between\n", bands, least, most, windIn / nIn, windOut / nOut);
    CHECK(bands == 3 && most > 25 && most < 30 && least < 4, "%d bands, %.1f to %.1f", bands, least, most);
    CHECK(windIn / nIn > 1.04 * windOut / nOut, "%.2f and %.2f", windIn / nIn, windOut / nOut);
    // a band comes in as it goes round anticlockwise: the same band is nearer the middle a quarter turn on
    const auto bandAt = [](double th, double from, double to) { double best = 0, where = 0; for (double r = from; r < to; r += 100) { const S a = at(r * std::cos(th), r * std::sin(th), 2000); if (a.rain > best) { best = a.rain; where = r; } } return where; };
    double th0 = 0, r0 = 0;
    for (th0 = 0; th0 < 2 * PI; th0 += 0.05) { r0 = bandAt(th0, 60000, 150000); if (r0 > 90000 && r0 < 120000) break; }
    const double r1 = bandAt(th0 + 0.4, 0.75 * r0, r0);
    std::printf("  a band %.1f km out is %.1f km out 0.4 rad further round: a crossing angle of %.1f degrees\n", r0 / 1000, r1 / 1000, std::atan(std::log(r0 / r1) / 0.4) * R2D);
    CHECK(std::fabs(std::atan(std::log(r0 / r1) / 0.4) * R2D - 17) < 2.5, "%.1f and %.1f km", r0 / 1000, r1 / 1000);
    // the wall rains hardest, the eye not at all, and over the freezing height it is not rain
    const Ring wall = ring(27000, 1000), eye = ring(10000, 1000), high = ring(27000 + 4000, 7000);
    std::printf("  rain: %.0f mm/h in the wall, %.1f in the eye, %.1f at 7 km\n", wall.rain, eye.rain, high.rain);
    CHECK(wall.rain > 50 && eye.rain == 0 && high.rain == 0, "%.1f %.1f %.1f", wall.rain, eye.rain, high.rain);
    CHECK(wall.cloud > 0.99 && eye.cloud == 0, "%.2f %.2f", wall.cloud, eye.cloud);
}

void itsGusts() {
    still();
    // along a line through the bands between two of them, a wing's breadth at a time: no mean, and the deviation the storm says
    struct Where { double x, y, h, share; const char* what; };
    // the share of the wind that the gusts' deviation is: 4 %, with 4 more in a band and 5 more in the wall
    for (const Where& w : {Where{0, -110000, 3000, 0.04, "between the bands"}, Where{26000, 0, 3000, 0.09, "in the wall"}}) {
        double sum[3] = {0, 0, 0}, sq[3] = {0, 0, 0}, wind = 0;
        const int n = 6000;
        for (int i = 0; i < n; ++i) {
            const double along = (i - n / 2) * 20.0;   // 120 km of it, along the wind
            const double th = std::atan2(w.y, w.x) + along / std::hypot(w.x, w.y), r = std::hypot(w.x, w.y);
            const S a = at(r * std::cos(th), r * std::sin(th), w.h);
            const double gs[3] = {a.ge, a.gn, a.gu};
            for (int k = 0; k < 3; ++k) { sum[k] += gs[k]; sq[k] += gs[k] * gs[k]; }
            wind += std::hypot(a.e, a.n) / n;
        }
        double sd[3];
        for (int k = 0; k < 3; ++k) sd[k] = std::sqrt(sq[k] / n - (sum[k] / n) * (sum[k] / n));
        std::printf("  %s, wind %.1f m/s: gusts of %.2f, %.2f, %.2f m/s east, north and up (means %.2f, %.2f, %.2f)\n", w.what, wind, sd[0], sd[1], sd[2], sum[0] / n, sum[1] / n, sum[2] / n);
        for (int k = 0; k < 3; ++k) {
            CHECK(sd[k] > 0.6 * w.share * wind && sd[k] < 1.6 * w.share * wind, "%s: %.2f m/s against %.2f", w.what, sd[k], w.share * wind);
            CHECK(std::fabs(sum[k] / n) < 0.5 * sd[k], "%s: a mean of %.2f", w.what, sum[k] / n);
        }
    }
    // they are the seed's: the same again, others with another, and the wind round the middle the same with any
    const S a = at(40000, 30000, 2500, 77), again = at(40000, 30000, 2500, 77);
    oc_storm(1, OC_STORM_LAT, OC_STORM_LON, OC_STORM_COURSE_DEG, 0, OC_STORM_SEED + 1);
    const S other = at(40000, 30000, 2500, 77);
    CHECK(a.ge == again.ge && a.gn == again.gn && a.gu == again.gu, "not the same twice");
    CHECK(other.ge != a.ge && other.gu != a.gu, "another seed, the same gusts");
    // and they change in a few seconds where one stands, not in a step
    still();
    const S now = at(40000, 30000, 2500, 100), soon = at(40000, 30000, 2500, 100.02), then = at(40000, 30000, 2500, 160);
    CHECK(std::fabs(now.ge - soon.ge) < 0.05 && std::fabs(now.ge - then.ge) + std::fabs(now.gn - then.gn) + std::fabs(now.gu - then.gu) > 0.3, "%.3f, %.3f, %.3f", now.ge, soon.ge, then.ge);
}

void itEnds() {
    still();
    const Ring whole = ring(199000, 3000), half = ring(230000, 3000), last = ring(259000, 3000);
    std::printf("  %.1f m/s at 199 km, %.1f at 230, %.3f at 259\n", whole.along, half.along, last.along);
    CHECK(whole.along > 17 && half.along > 0.3 * whole.along && half.along < 0.6 * whole.along && last.along < 0.05, "%.2f %.2f %.3f", whole.along, half.along, last.along);
    for (int i = 0; i < 36; ++i) {
        const S a = at(261000 * std::cos(i * PI / 18), 261000 * std::sin(i * PI / 18), 3000);
        CHECK(a.part == OC_STORM_IN_NONE && a.e == 0 && a.n == 0 && a.u == 0 && a.ge == 0 && a.rain == 0 && a.cloud == 0, "something of it 261 km out");
    }
    // the platform is 300 km off, the shore further: there the air is as it was
    double o[8];
    CHECK(oc_storm_at(28.79, -94.53, 50, 0, o) == OC_STORM_IN_NONE && o[0] == 0 && o[1] == 0, "wind at the platform");
    CHECK(oc_storm_at(28.79, -94.53, 50, 7200, o) == OC_STORM_IN_NONE && o[0] == 0 && o[1] == 0, "wind at the platform two hours on");
}

void itMoves() {
    fresh();
    oc_scene(OC_SCENE_STORM);
    const double t0 = get(OC_T), lat0 = storm(OC_STORM_MID_LAT), lon0 = storm(OC_STORM_MID_LON);
    oc_step(50 * 100);
    const double dt = get(OC_T) - t0, north = (storm(OC_STORM_MID_LAT) - lat0) * D2R * RE, east = (storm(OC_STORM_MID_LON) - lon0) * D2R * RE * std::cos(lat0 * D2R);
    std::printf("  in %.0f s its middle went %.1f m east and %.1f m north\n", dt, east, north);
    CHECK(std::fabs(east - OC_STORM_SPEED_MS * dt * std::sin(OC_STORM_COURSE_DEG * D2R)) < 2 && std::fabs(north - OC_STORM_SPEED_MS * dt * std::cos(OC_STORM_COURSE_DEG * D2R)) < 2, "%.1f, %.1f", east, north);
    // and the wind goes with it: what was at the middle is at the middle
    double o[8];
    oc_storm_at(storm(OC_STORM_MID_LAT), storm(OC_STORM_MID_LON), 500, get(OC_T), o);
    CHECK(std::fabs(std::hypot(o[0], o[1]) - 0.5 * OC_STORM_SPEED_MS) < 0.05, "%.2f m/s at its middle", std::hypot(o[0], o[1]));
    // never nearer the platform
    const double la = storm(OC_STORM_MID_LAT) * D2R, lo = storm(OC_STORM_MID_LON) * D2R, pa = 28.79 * D2R, po = -94.53 * D2R;
    const double off = RE * std::acos(std::sin(la) * std::sin(pa) + std::cos(la) * std::cos(pa) * std::cos(lo - po));
    std::printf("  %.1f km from the platform\n", off / 1000);
    CHECK(off > 299000 && off < 303000, "%.1f km", off / 1000);
}

void farFromItNoFlightIsChanged() {
    // the crew's flight from the runway, and one over the platform: with the storm and with none, the same to the bit
    for (int which = 0; which < 2; ++which) {
        std::vector<double> with, without;
        for (int pass = 0; pass < 2; ++pass) {
            fresh();
            if (which) oc_scene(OC_SCENE_GULF);
            if (pass) oc_storm(0, 0, 0, 0, 0, 0);
            oc_step(which ? 3000 : 12000);
            std::vector<double>& into = pass ? without : with;
            into.assign(oc_out(), oc_out() + oc_out_len());
            CHECK(storm(OC_STORM_NEAR) == 0, "the storm is where this flight is");
            CHECK(storm(OC_STORM_ON) == (pass ? 0 : 1), "on %.0f", storm(OC_STORM_ON));
        }
        CHECK(with.size() == without.size() && std::memcmp(with.data(), without.data(), with.size() * sizeof(double)) == 0, "%s differs with the storm there", which ? "the flight over the platform" : "the crew's flight");
    }
    std::printf("  240 s of the crew's climb and 60 s over the platform: the readouts the same to the bit with the storm and with none\n");
}

void theSameEverywhereItIsBuilt() {
    fresh();
    // places all through it, at a time: what every build must give, to what a cosine may differ by
    const double want[][4] = {
        {-16.359534, 59.392748, -5.117238, 52.376624},
        {-7.821155, -36.019698, 2.592212, 27.305220},
        {-33.138799, 1.644305, -0.191674, 3.000402},
        {0.856478, -19.047682, 0.146741, 0.000000},
        {32.251552, 33.533591, 2.379885, 0.000000},
    };
    const double where[][4] = {{27000, 1500, 600, 30}, {-70000, 20000, 2500, 300}, {5000, 90000, 4000, 900}, {-3000, 4000, 1200, 1200}, {20000, -22000, 9000, 60}};
    for (int i = 0; i < 5; ++i) {
        const S a = at(where[i][0], where[i][1], where[i][2], where[i][3]);
        std::printf("  %.0f km east, %.0f north, %.0f m up, at %.0f s: %.6f, %.6f, %.6f m/s east, north and up; rain %.6f mm/h\n", where[i][0] / 1000, where[i][1] / 1000, where[i][2], where[i][3], a.e + a.ge, a.n + a.gn, a.u + a.gu, a.rain);
        CHECK(std::fabs(a.e + a.ge - want[i][0]) < 2e-6 && std::fabs(a.n + a.gn - want[i][1]) < 2e-6 && std::fabs(a.u + a.gu - want[i][2]) < 2e-6 && std::fabs(a.rain - want[i][3]) < 2e-6, "place %d", i);
    }
}

void refusedAndTakenAway() {
    fresh();
    const double nan = std::nan("");
    const unsigned h0 = oc_hash();
    oc_storm(1, nan, -90, 0, 5, 1);
    oc_storm(1, 25, nan, 0, 5, 1);
    oc_storm(1, 25, -90, nan, 5, 1);
    oc_storm(1, 25, -90, 0, nan, 1);
    oc_storm(1, 75, -90, 0, 5, 1);
    oc_storm(1, 25, -90, 0, -1, 1);
    oc_storm(1, 25, -90, 0, 31, 1);
    CHECK(oc_hash() == h0, "a storm that should have been refused was taken");
    CHECK(at(26000, 0, 3000).n > 40, "the Gulf's own is gone");
    oc_storm(1, 20, -60, 90, 3, 9);
    CHECK(oc_hash() != h0, "the hash does not know where the storm is");
    double o[8];
    CHECK(oc_storm_at(20, -60 + 26000 / (RE * std::cos(20 * D2R)) * R2D, 3000, 0, o) == OC_STORM_IN_WALL && o[1] > 40, "it is not where it was put: %.1f", o[1]);
    CHECK(at(26000, 0, 3000).n == 0, "and still in the Gulf");
    oc_storm(0, 0, 0, 0, 0, 0);
    CHECK(oc_storm_at(20, -60, 3000, 0, o) == OC_STORM_IN_NONE && storm(OC_STORM_ON) == 0, "taken away, and there");
    const unsigned off = oc_hash();
    CHECK(off != h0, "the hash does not know that there is none");
    fresh();
    CHECK(oc_hash() == h0 && at(26000, 0, 3000).n > 40, "a new flight has not the Gulf's own");
}

void notOnAHostsEarth() {
    fresh();
    CHECK(at(26000, 0, 3000).n > 40, "no storm on this Earth");
    oc_ground_by([](double, double, void*) { return 0.0; }, nullptr, 0);
    fresh();
    const S a = at(26000, 0, 3000);
    oc_scene(OC_SCENE_STORM);
    const double on = storm(OC_STORM_ON), near = storm(OC_STORM_NEAR), wind = storm(OC_STORM_SPEED);
    // and a flight there is flown in still air: the same to the bit as with the storm taken away
    std::vector<double> with, without;
    for (int pass = 0; pass < 2; ++pass) {
        fresh();
        oc_scene(OC_SCENE_STORM);
        if (pass) oc_storm(0, 0, 0, 0, 0, 0);
        oc_step(500);
        (pass ? without : with).assign(oc_out(), oc_out() + oc_out_len());
    }
    CHECK(std::memcmp(with.data(), without.data(), with.size() * sizeof(double)) == 0, "a flight on a host's Earth is blown about by this Earth's storm");
    oc_ground_by(nullptr, nullptr, 0);
    fresh();
    CHECK(a.n == 0 && a.part == OC_STORM_IN_NONE && on == 0 && near == 0 && wind == 0, "a storm on a host's Earth: %.1f m/s, on %.0f", a.n, on);
    CHECK(at(26000, 0, 3000).n > 40, "and none on this one after");
}

void theStartPoint() {
    fresh();
    CHECK(oc_scene(OC_SCENE_STORM) == 1, "no such start point");
    std::printf("  %.2f km from the middle, seen from it along %.1f; %.0f m up, %.1f m/s through the air, heading %.1f; wind %.1f m/s from %.0f; part %.0f, rain %.1f mm/h, %.0f hPa\n", storm(OC_STORM_DIST) / 1000,
                storm(OC_STORM_BEARING_DEG), get(OC_ALT), get(OC_TAS), get(OC_HDG_DEG), storm(OC_STORM_SPEED), storm(OC_STORM_FROM_DEG), storm(OC_STORM_PART), storm(OC_STORM_RAIN), storm(OC_STORM_PRESSURE));
    CHECK(std::fabs(storm(OC_STORM_DIST) - 60000) < 50 && std::fabs(storm(OC_STORM_BEARING_DEG) - 320) < 0.1, "%.1f km along %.1f", storm(OC_STORM_DIST) / 1000, storm(OC_STORM_BEARING_DEG));
    CHECK(std::fabs(get(OC_ALT) - 3000) < 1 && std::fabs(get(OC_TAS) - 250) < 8, "%.0f m, %.1f m/s", get(OC_ALT), get(OC_TAS));   // through the air it is in, but for the gust of the moment
    CHECK(storm(OC_STORM_ON) == 1 && storm(OC_STORM_NEAR) == 1 && storm(OC_STORM_PART) == OC_STORM_IN_BANDS, "part %.0f", storm(OC_STORM_PART));
    CHECK(storm(OC_STORM_SPEED) > 35 && storm(OC_STORM_SPEED) < 55, "%.1f m/s", storm(OC_STORM_SPEED));
    CHECK(get(OC_CRASHED) == 0, "a wreck");
    // let alone for ten seconds it flies on: no jolt at the start
    double most = 0, least = 9;
    for (int i = 0; i < 500; ++i) { oc_step(1); most = std::fmax(most, get(OC_G)); least = std::fmin(least, get(OC_G)); }
    std::printf("  ten seconds let alone: from %.2f to %.2f g, %.0f m up\n", least, most, get(OC_ALT));
    CHECK(most < 2.2 && least > 0.1 && std::fabs(get(OC_ALT) - 3000) < 250, "%.2f to %.2f g, %.0f m", least, most, get(OC_ALT));
}

void carriedAndShaken() {
    // the same craft let alone from the start point, the guard on: in the storm, and with the storm taken away
    struct Flown { double e, n, u, most, least, dev; int wall, eye; bool wreck; double took; };
    const auto fly = [](bool with, int steps) {
        fresh();
        oc_scene(OC_SCENE_STORM);
        if (!with) oc_storm(0, 0, 0, 0, 0, 0);
        oc_guard(1);
        Flown f{0, 0, 0, 0, 9, 0, 0, 0, false, 0};
        double sum = 0, sq = 0;
        for (int i = 0; i < steps; ++i) {
            oc_step(1);
            const double gNow = get(OC_G);
            f.most = std::fmax(f.most, gNow);
            f.least = std::fmin(f.least, gNow);
            sum += gNow;
            sq += gNow * gNow;
            if (with && storm(OC_STORM_PART) == OC_STORM_IN_WALL) ++f.wall;
            if (with && storm(OC_STORM_PART) == OC_STORM_IN_EYE) ++f.eye;
            if (oc_guard_out()[OC_GUARD_FLYING] != 0) f.took += 0.02;
        }
        f.e = get(OC_SITE_E); f.n = get(OC_SITE_N); f.u = get(OC_SITE_U);
        f.dev = std::sqrt(sq / steps - (sum / steps) * (sum / steps));
        f.wreck = get(OC_CRASHED) != 0;
        return f;
    };
    // a minute in the bands: over the sea it goes where its own way through the air and the wind there take it
    {
        fresh();
        oc_scene(OC_SCENE_STORM);
        const double lat0 = get(OC_LAT_DEG), lon0 = get(OC_LON_DEG);
        double ownE = 0, ownN = 0, windE = 0, windN = 0;
        for (int i = 0; i < 3000; ++i) {
            const double c = std::cos(get(OC_PITCH_DEG) * D2R - get(OC_ALPHA_DEG) * D2R) * get(OC_TAS) * 0.02, hd = (get(OC_HDG_DEG) + get(OC_BETA_DEG)) * D2R;
            ownE += c * std::sin(hd); ownN += c * std::cos(hd);
            windE += storm(OC_STORM_E) * 0.02; windN += storm(OC_STORM_N) * 0.02;
            oc_step(1);
        }
        const double wentN = (get(OC_LAT_DEG) - lat0) * D2R * (RE + 3000), wentE = (get(OC_LON_DEG) - lon0) * D2R * (RE + 3000) * std::cos(lat0 * D2R);
        const double carriedE = wentE - ownE, carriedN = wentN - ownN, wind = std::hypot(windE, windN);
        std::printf("  a minute in the bands: carried %.2f km east and %.2f north of its own way through the air; the wind there over that minute, %.2f and %.2f\n", carriedE / 1000, carriedN / 1000, windE / 1000, windN / 1000);
        CHECK(wind > 60 * 30 && std::hypot(carriedE - windE, carriedN - windN) < 0.06 * wind, "%.0f m off, of %.0f", std::hypot(carriedE - windE, carriedN - windN), wind);
    }
    const Flown in = fly(true, 3000), out = fly(false, 3000);
    std::printf("  and shaken: %.2f to %.2f g, deviation %.3f; with the storm taken away %.2f to %.2f, %.3f\n", in.least, in.most, in.dev, out.least, out.most, out.dev);
    CHECK(in.dev > 3 * out.dev + 0.03 && in.most < 3.5 && in.least > -1.5, "%.3f against %.3f; %.2f to %.2f g", in.dev, out.dev, in.least, in.most);
    CHECK(!in.wreck && !out.wreck, "a wreck");
    // on through the wall into the eye: shaken harder there, and whole
    const Flown through = fly(true, 11000);
    std::printf("  220 s let alone: %.1f s in the wall, %.1f s in the eye; %.2f to %.2f g; the guard had it %.1f s\n", through.wall * 0.02, through.eye * 0.02, through.least, through.most, through.took);
    CHECK(through.wall > 500 && through.eye > 500 && !through.wreck, "%d steps in the wall, %d in the eye, wreck %d", through.wall, through.eye, (int)through.wreck);
    CHECK(through.most > in.most && through.most < 6, "%.2f g", through.most);
}

void itsReplays() {
    unsigned h[2];
    for (int pass = 0; pass < 2; ++pass) {
        fresh();
        oc_scene(OC_SCENE_STORM);
        for (int i = 0; i < 4000; ++i) {
            const double a = std::sin(i * 0.013), b = std::sin(i * 0.007 + 1);
            oc_controls(0.3 * a, 0.5 * b, 0, 0.6, 0, 0, 0, 0, 0);
            oc_step(1);
        }
        h[pass] = oc_hash();
    }
    std::printf("  80 s thrown about in it, twice: %08x and %08x\n", h[0], h[1]);
    CHECK(h[0] == h[1], "%08x and %08x", h[0], h[1]);
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"the_wind_against_the_distance", theWindAgainstTheDistance},
    {"the_eye_is_calm", theEyeIsCalm},
    {"by_height", byHeight},
    {"inward_at_the_sea", inwardAtTheSea},
    {"the_wall_lifts", theWallLifts},
    {"bands_of_rain", bandsOfRain},
    {"its_gusts", itsGusts},
    {"it_ends", itEnds},
    {"it_moves", itMoves},
    {"far_from_it_no_flight_is_changed", farFromItNoFlightIsChanged},
    {"the_same_everywhere_it_is_built", theSameEverywhereItIsBuilt},
    {"refused_and_taken_away", refusedAndTakenAway},
    {"not_on_a_hosts_earth", notOnAHostsEarth},
    {"the_start_point", theStartPoint},
    {"carried_and_shaken", carriedAndShaken},
    {"its_replays", itsReplays},
};

}   // namespace

int main(int argc, char** argv) {
    int ran = 0;
    for (const Test& t : tests) {
        if (argc > 1 && std::strcmp(argv[1], t.name) != 0) continue;
        const int before = failures;
        std::printf("%s\n", t.name);
        t.fn();
        std::printf("  %s\n", failures == before ? "ok" : "FAILED");
        ++ran;
    }
    if (ran == 0) { std::printf("no test named %s\n", argc > 1 ? argv[1] : "?"); return 2; }
    return failures ? 1 : 0;
}
