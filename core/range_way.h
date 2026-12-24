// range_way.h — the way through the Range (range_plan.h) as a line: places a step of twenty-five metres apart along a curve through the
// plan's own, each with the water's height there and how wide and how deep the valley is; and what is nearest on it to a place. For the tool
// that makes the mountains (tools/range_make.cpp) and for the core, which must have the same line. Sums, products and roots only, so that
// every build has it to the bit. MIT.
#pragma once

#include "range_plan.h"

#include <cmath>
#include <cstdint>
#include <vector>

namespace oc {

struct WayAt { double x, y, z, floor, rim, run, s, hx, hy, fall; };   // a place on it: m; s from its start; which way it goes there; and 1 on the lip of the falls

// The cubic B-spline of the places, closed on itself or not.
inline std::vector<WayAt> rangeLine(const RangePlace* p, int n, bool closed, double step = 25) {
    std::vector<WayAt> out;
    double s = 0, owed = 0, lx = 0, ly = 0;
    const auto at = [&](int i) -> const RangePlace& { return p[closed ? (i % n + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i]; };
    const int spans = closed ? n : n - 1, FINE = 512;
    for (int i = 0; i < spans; ++i) {
        const RangePlace &a = at(i - 1), &b = at(i), &c = at(i + 1), &d = at(i + 2);
        for (int k = 0; k < FINE; ++k) {
            const double t = (double)k / FINE, t2 = t * t, t3 = t2 * t;
            const auto run = [&](double u, double v, double w, double x) { return (u + 4 * v + w + 3 * (w - u) * t + 3 * (u - 2 * v + w) * t2 + (3 * v - u - 3 * w + x) * t3) / 6; };
            const auto way = [&](double u, double v, double w, double x) { return ((w - u) + 2 * (u - 2 * v + w) * t + (3 * v - u - 3 * w + x) * t2) / 2; };
            const double x = run(a.x, b.x, c.x, d.x), y = run(a.y, b.y, c.y, d.y), gone = i + k > 0 ? std::sqrt((x - lx) * (x - lx) + (y - ly) * (y - ly)) : 0;
            s += gone;
            owed -= gone;
            lx = x;
            ly = y;
            if (owed > 0 && !(i == 0 && k == 0)) continue;
            owed += step;
            const double hx = way(a.x, b.x, c.x, d.x), hy = way(a.y, b.y, c.y, d.y), h = std::sqrt(hx * hx + hy * hy), e = t2 * (3 - 2 * t);
            const auto mix = [&](double u, double v) { return u + (v - u) * e; };
            // the height by Fritsch and Carlson's curve, which never goes over a place it should only pass: water does not run uphill
            const double up = c.z - b.z, before = b.z - a.z, after = d.z - c.z;
            const auto slope = [](double u, double v) { return u * v <= 0 ? 0 : 2 * u * v / (u + v); };
            const double m0 = slope(before, up), m1 = slope(up, after);
            const bool falls = b.fall > 0;
            const double z = falls ? (t < 0.5 ? b.z : c.z) : (2 * t3 - 3 * t2 + 1) * b.z + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c.z + (t3 - t2) * m1;
            const bool lip = falls && t >= 0.5 && !(out.empty() ? false : out.back().z == c.z);
            out.push_back({x, y, z, mix(b.floor, c.floor), mix(b.rim, c.rim), mix(b.run, c.run), s, hx / h, hy / h, lip ? 1.0 : 0.0});
        }
    }
    return out;
}

// The river's bed: how far to the right of the line its middle is, m, and half its width; none where there is no river. on: 0 the Way, 1 the way out.
struct Bed { double aside, half, turn; };   // turn: how fast it draws away from the line, m a metre
inline double bedNoise(double x, uint32_t seed) {   // -1 to 1, smooth
    const auto at = [&](double k) { uint32_t h = seed ^ (uint32_t)(int32_t)k * 0x8da6b343u; h = (h ^ (h >> 13)) * 0x5bd1e995u; h = (h ^ (h >> 15)) * 0x27d4eb2du; h ^= h >> 16; return (double)(h >> 8) * (2.0 / 16777216) - 1; };
    const double f = std::floor(x), t = x - f, e = t * t * (3 - 2 * t), a = at(f), b = at(f + 1);
    return a + (b - a) * e;
}
inline Bed bedAt(double s, double floor, int on) {
    const auto rise = [](double from, double to, double x) { const double t = x <= from ? 0 : x >= to ? 1 : (x - from) / (to - from); return t * t * (3 - 2 * t); };
    const auto aside = [&](double q) {
        const double room = floor * 0.72 - 45, wander = room > 0 ? room * 0.80 * (0.72 * bedNoise(q / 720, 5 + on) + 0.28 * bedNoise(q / 290, 7 + on)) : 0;
        if (on) return wander * rise(0, 900, q);
        return wander * rise(300, 1300, q) * (1 - rise(RANGE_MEET - 1500, RANGE_MEET - 400, q)) + 640 * rise(RANGE_MEET - 1300, RANGE_MEET + 300, q);
    };
    double half = 0;
    if (on) half = 27 + 9 * rise(0, 12000, s);
    else if (s >= 0 && s < RANGE_SNOUT) half = 27 - 13 * rise(5000, 12500, s) - 5 * rise(29500, 31500, s) - 5 * rise(RANGE_SNOUT - 2300, RANGE_SNOUT, s);
    else if (s > RANGE_SPRING && s < RANGE_MEET + 700) half = 3.5 + 9 * rise(RANGE_SPRING, 52000, s);
    if (half > 0) half *= 1 + 0.22 * bedNoise(s / 310, 9 + on);
    return {aside(s), half, (aside(s + 8) - aside(s - 8)) / 16};
}

inline std::vector<WayAt> rangeWay() { return rangeLine(RANGE_WAY, RANGE_WAY_PLACES, true); }
inline std::vector<WayAt> rangeOutlet() {   // and it comes down to the plain before the Range ends
    std::vector<WayAt> line = rangeLine(RANGE_OUTLET, RANGE_OUTLET_PLACES, false);
    for (WayAt& w : line) {
        const double r = std::sqrt(w.x * w.x + w.y * w.y), t = r <= 24500 ? 0 : r >= 30300 ? 1 : (r - 24500) / 5800;
        w.z *= 1 - t * t * (3 - 2 * t);
    }
    return line;
}

}   // namespace oc
