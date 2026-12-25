// range_rock.h — what is finer on the Range than its table's thirty-two metres: gullies that run down the slope and branch, beds of rock that stand
// out as ledges, blocks fallen from the walls and the river in its bed. A function of a place, of the table's height and slope there and of nothing
// else; sums, products and roots only, so that every build has it to the bit. For range.cpp. MIT.
//
// The gullies are stripes laid along the fall line, one patch blended into the next, and each finer lot along the slope the coarser ones have
// left, which is what makes them branch: the idea is Rune Skovbo Johansen's and Clay John's erosion noise, the sums are ours.
#pragma once

#include <cmath>
#include <cstdint>

namespace oc {
namespace rock {

inline uint32_t dice(int x, int y, uint32_t seed) {
    uint32_t h = seed ^ (uint32_t)x * 0x8da6b343u ^ (uint32_t)y * 0xd8163841u;
    h = (h ^ (h >> 13)) * 0x5bd1e995u;
    h = (h ^ (h >> 15)) * 0x27d4eb2du;
    return h ^ (h >> 16);
}
inline double step(double from, double to, double x) {
    const double t = x <= from ? 0 : x >= to ? 1 : (x - from) / (to - from);
    return t * t * (3 - 2 * t);
}
inline double whole(double x) { const double f = (double)(long long)x; return f > x ? f - 1 : f; }   // the floor, quicker than the library's

// Value noise, -1 to 1, smooth: for what changes slowly.
inline double swell(double x, double y, uint32_t seed) {
    const double fx = whole(x), fy = whole(y), u = x - fx, v = y - fy, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    const int i = (int)fx, j = (int)fy;
    const auto at = [&](int p, int q) { return (double)(dice(i + p, j + q, seed) >> 8) * (2.0 / 16777216) - 1; };
    const double p = at(0, 0), q = at(0, 1);
    return p + (at(1, 0) - p) * a + (q + (at(1, 1) - q) * a - p - (at(1, 0) - p) * a) * b;
}

// One lot of gullies, `wide` m from rib to rib: into `run` how the stripes lie there, -1 in a gully's bottom to 1 on a rib, and into `lean` how fast that
// changes across them, for the next lot to run down. (ax, ay): a unit vector across the slope.
inline void gullies(double x, double y, double wide, double ax, double ay, uint32_t seed, double* run, double* lean) {
    const double CELL = 1.45, u = x / (wide * CELL), v = y / (wide * CELL), fx = whole(u), fy = whole(v), FAR = 1.44;   // a patch, in ribs; and its reach, squared
    const int i = (int)fx, j = (int)fy;
    double sum = 0, slant = 0, all = 0;
    for (int q = -1; q <= 1; ++q)
        for (int p = -1; p <= 1; ++p) {
            const uint32_t h = dice(i + p, j + q, seed);
            const double dx = u - fx - p - 0.2 - (h & 0xffff) * (0.6 / 65535), dy = v - fy - q - 0.2 - (h >> 16) * (0.6 / 65535), d2 = dx * dx + dy * dy;
            if (d2 >= FAR) continue;
            double w = 1 - d2 / FAR;
            w = w * w * w;
            double t = (dx * ax + dy * ay) * CELL;
            t -= whole(t + 0.5);
            const double z = 2 * std::fabs(t);
            sum += w * (1 - 2 * z * z * (3 - 2 * z));
            slant += w * (t < 0 ? 3.82 : -3.82) * z * (1 - z);
            all += w;
        }
    *run = sum / all;
    *lean = slant / all;
}

struct Place { double x, y, h, gx, gy; };   // on the map, m; the table's height there and its slope

// m to add to the table's height: all of it, or no more than a net of places `apart` m from each other can carry.
inline double detail(const Place& p, double apart = 4) {
    const double s = std::sqrt(p.gx * p.gx + p.gy * p.gy), worn = step(0.18, 0.66, s);
    double add = 0;
    if (worn > 0) {
        // stones lie smooth at their own slope, and grass slopes too; the bare rock over and under it is cut. On a wall a gully has to run back into it as far as
        // on a slope it runs down, which in height is so many times more
        const double stones = step(0.52, 0.60, s) * (1 - step(0.68, 0.80, s)), cut = worn * (1 - 0.70 * stones) * (0.85 + 0.45 * swell(p.x / 610, p.y / 610, 11)) * (s > 1 ? s : 1);
        double gx = p.gx, gy = p.gy, wide = 236, tall = 11 * cut;
        for (int k = 0; k < 5 && wide > 3.4 * apart; ++k) {
            const double g = std::sqrt(gx * gx + gy * gy) + 1e-9, ax = -gy / g, ay = gx / g;
            double run, lean;
            gullies(p.x, p.y, wide, ax, ay, 71 + 13 * k, &run, &lean);
            add += tall * run;
            const double l = lean * tall * 6.2832 / wide;
            gx += ax * l;
            gy += ay * l;
            wide *= k == 0 ? 0.47 : 0.44;
            tall *= k == 0 ? 0.62 : 0.46;
        }
    }
    // beds of harder rock, a little tilted, each as thick as it came, stand out of steep ground as ledges with a wall under each; not all the way along
    const double bare = step(0.96, 1.7, s);
    if (bare > 0) {
        const double z = p.h + add + 0.055 * p.x - 0.030 * p.y + 22 * swell(p.x / 430, p.y / 430, 21) + 6 * swell(p.x / 83, p.y / 83, 22), bed = z / 67 + 0.60 * swell(z / 130, 0.5, 24) + 0.16 * swell(p.x / 260, p.y / 260, 26);
        const double kind = step(-0.45, 0.35, swell(p.x / 2700, p.y / 2700, 23)), broken = step(-0.30, 0.60, swell(p.x / 210 + z / 90, p.y / 210, 25) + 0.35 * swell(p.x / 60, p.y / 60 + z / 50, 27));   // some massifs are of beds, and some of one piece
        const auto ledge = [](double t) { t -= whole(t) + 0.5; return t * (4 * t * t - 1); };   // -0.19 to 0.19, nought at each bed's edge, where the ground is steepest
        add += bare * (0.25 + 0.75 * kind) * broken * (67 * 0.72 * ledge(bed) + (apart > 6 ? 0 : 67 * 0.22 * ledge(3.0 * bed + 0.3)));
    }
    return add;
}

}   // namespace rock
}   // namespace oc
