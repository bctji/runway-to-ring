// sea.cpp — see orbit_sea.h: the Gulf's waves, as a height over the sphere at a place and a time of the flight. MIT.
//
// The surface is a sum of deep-water waves (Airy's: each turns at the root of g k tanh(k h) for its wavenumber k in water h deep, so
// that the long ones outrun the short), with what Stokes's second order adds where they stand on one another: for waves that go much
// the same way, half the real part of (the sum of a e^i0)(the sum of k a e^i0), which sharpens the crests and flattens the troughs
// and costs no further sine. The lengths, ways and heights are chosen: a swell of some eleven seconds from the south-east, and on it the
// waves a fresh wind from the south-south-east has raised, down to thirty metres long. Together they stand 3.6 m from trough to
// crest as sailors reckon it (the mean of the highest third).

#include "orbit_sea.h"
#include "sea.h"
#include "skyline.h"

#include <cmath>
#include <cstring>

namespace oc {

namespace {

double out[OC_SEA_COUNT];

struct Raised { double length, way, tall, phase; };   // m; degrees from north, clockwise, the way it goes; m; turns
const Raised RAISED[OC_SEA_WAVES] = {
    // the swell
    {214, 322, 0.50, 0.137}, {189, 313, 0.62, 0.713}, {171, 331, 0.46, 0.402}, {152, 318, 0.42, 0.926}, {134, 304, 0.30, 0.268},
    // the wind's own
    {103, 341, 0.34, 0.581}, {88, 322, 0.32, 0.049}, {76, 357, 0.29, 0.834}, {66, 336, 0.27, 0.345}, {57, 309, 0.22, 0.690},
    {49, 351, 0.19, 0.198}, {42, 12, 0.155, 0.477}, {36, 328, 0.135, 0.971}, {31, 345, 0.11, 0.619},
};
const double FULL_TO = 300000, GONE_AT = 450000;       // m from the platform: the waves whole, and no more of them
const double SHOAL = 40000, SHORE = 59500;             // m on the way to the shore: they begin to die away, and are gone
const double WEST = -270000, WEST_FULL = -215000;      // m east of the platform: Mexico's coast, and clear of it
const double NORTH = 75000, NORTH_FULL = 40000;        // m north of it: Louisiana's
const double KEPT = 2.5;                               // m: the level the guard takes the sea for. With the 3 m it keeps of its own over that, the highest crest there can be stays under the craft
const double DIP = 0.5;                                // m of the craft that may cut a crest, in spray, before it counts

struct Wave { double kx, ky, a, w, p, k; };
struct Gulf {
    V3 e, n, u;                  // the Gulf's level, Earth-fixed
    double toShoreX, toShoreY;
    double nearest;              // the least cosine from the platform at which any of it may be
    double most;                 // m: no crest stands higher
    Wave wave[OC_SEA_WAVES];
    double table[OC_SEA_WAVES * OC_WAVE_FIELDS];
    Gulf() {
        const double la = OC_GULF_LAT * D2R, lo = OC_GULF_LON * D2R, way = OC_GULF_SHORE_DEG * D2R;
        u = {std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)};
        e = {-std::sin(lo), std::cos(lo), 0};
        n = cross(u, e);
        toShoreX = std::sin(way);
        toShoreY = std::cos(way);
        nearest = std::cos(GONE_AT / RE);
        double tall = 0, steep = 0;
        for (int i = 0; i < OC_SEA_WAVES; ++i) {
            const Raised& r = RAISED[i];
            const double k = 2 * PI / r.length, a = r.way * D2R;
            wave[i] = {k * std::sin(a), k * std::cos(a), r.tall, std::sqrt(G0 * k * std::tanh(k * OC_GULF_DEPTH_M)), 2 * PI * r.phase, k};
            const double told[OC_WAVE_FIELDS] = {wave[i].kx, wave[i].ky, wave[i].a, wave[i].w, wave[i].p};
            for (int j = 0; j < OC_WAVE_FIELDS; ++j) table[i * OC_WAVE_FIELDS + j] = told[j];
            tall += r.tall;
            steep += k * r.tall;
        }
        most = tall + 0.5 * tall * steep;
    }
};
const Gulf GULF;

double smooth(double from, double to, double x) {
    const double t = clampd((x - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
}

// How much of the waves there is at a place on the Gulf's level, 0 to 1.
double share(double x, double y) {
    const double off2 = x * x + y * y;
    if (off2 >= GONE_AT * GONE_AT || x <= WEST || y >= NORTH) return 0;
    const double in = x * GULF.toShoreX + y * GULF.toShoreY;
    if (in >= SHORE) return 0;
    double s = 1;
    if (off2 > FULL_TO * FULL_TO) s = 1 - smooth(FULL_TO, GONE_AT, std::sqrt(off2));
    if (in > SHOAL) s *= 1 - smooth(SHOAL, SHORE, in);
    if (x < WEST_FULL) s *= smooth(WEST, WEST_FULL, x);
    if (y > NORTH_FULL) s *= 1 - smooth(NORTH_FULL, NORTH, y);
    return s;
}

double level(double x, double y, double t) {
    const double much = share(x, y);
    if (much <= 0) return 0;
    double c = 0, s = 0, ck = 0, sk = 0;
    for (const Wave& w : GULF.wave) {
        const double at = w.kx * x + w.ky * y - w.w * t + w.p, ac = w.a * std::cos(at), as = w.a * std::sin(at);
        c += ac;
        s += as;
        ck += w.k * ac;
        sk += w.k * as;
    }
    return much * (c + 0.5 * much * (c * ck - s * sk));
}

bool here = true;

// Whether a place, Earth-fixed, lies over the Gulf or within so many m of it; and where on its level.
bool over(V3 place, double within) {
    if (!here) return false;
    const double up = dot(place, GULF.u);
    if (up <= 0) return false;
    const double r = norm(place);
    return up > r * (within > 0 ? std::cos((GONE_AT + within) / RE) : GULF.nearest);
}
void onLevel(V3 place, double* x, double* y) {
    const double k = RE / norm(place);
    *x = dot(place, GULF.e) * k;
    *y = dot(place, GULF.n) * k;
}

// The craft's outline, for the water to meet: skyline.cpp's for the walls, but only the points that can be the lowest or the furthest out.
const V3 HULL[] = {{18, 0, 0}, {15.5, 0, 0.5}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1},
                   {-14.6, 3.9, -5.1}, {10.6, 0, -1.7}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}};
const double HULL_OUT = 18.1;

}   // namespace

void seaHere(bool is) { here = is; }
bool seaThere(V3 place) { return over(place, 0); }
bool seaNear(V3 place, double within) { return over(place, within) && norm(place) - RE < within + GULF.most; }

double seaHeight(V3 place, double t) {
    if (!over(place, 0)) return 0;
    double x, y;
    onLevel(place, &x, &y);
    return level(x, y, t);
}

V3 seaPlace(double x, double y) { return (GULF.u * std::sqrt(RE * RE - x * x - y * y) + GULF.e * x + GULF.n * y) * (1 / RE); }

double seaMost() { return GULF.most; }
double seaKept(V3 place, double within) { return over(place, within) ? KEPT : 0; }

bool seaTakes(const State& s) {
    const double t = timeOf(s), high = norm(s.r) - RE;
    if (high > GULF.most + HULL_OUT) return false;
    const V3 place = earthFixed(s.r, t);
    if (!over(place, 0)) return false;
    double x, y;
    onLevel(place, &x, &y);
    if (share(x, y) <= 0) return false;
    const auto under = [&](V3 p, double by) {
        const V3 at = earthFixed(s.r + rot(s.q, p), t);
        return norm(at) - RE < seaHeight(at, t) - by;
    };
    if (s.gear) for (const V3& w : GEAR) if (under(w, 0)) return true;
    for (const V3& h : HULL) if (under(h, DIP)) return true;
    return false;
}

void seaWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    const double t = timeOf(s);
    const V3 place = earthFixed(s.r, t);
    out[OC_SEA_MOST] = GULF.most;
    out[OC_SEA_OVER] = norm(place) - RE;
    if (!over(place, 0)) return;
    onLevel(place, &out[OC_SEA_X], &out[OC_SEA_Y]);
    out[OC_SEA_NEAR] = share(out[OC_SEA_X], out[OC_SEA_Y]);
    out[OC_SEA_HEIGHT] = level(out[OC_SEA_X], out[OC_SEA_Y], t);
    out[OC_SEA_OVER] -= out[OC_SEA_HEIGHT];
}

}   // namespace oc

extern "C" {

const double* oc_sea_waves_out(void) { return oc::GULF.table; }
int oc_sea_waves_out_len(void) { return OC_SEA_WAVES * OC_WAVE_FIELDS; }
const double* oc_sea_out(void) { return oc::out; }
int oc_sea_out_len(void) { return OC_SEA_COUNT; }
double oc_sea_at(double lat_deg, double lon_deg) {
    const double la = lat_deg * oc::D2R, lo = lon_deg * oc::D2R;
    return oc::seaHeight(oc::V3{std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)} * oc::RE, oc::timeOf(oc::g));
}
double oc_sea_level_at(double x, double y, double t) { return oc::level(x, y, t); }

}
