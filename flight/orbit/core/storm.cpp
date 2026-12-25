// storm.cpp — the storm (orbit_storm.h; handoff/STORM.md says what a hurricane is and whose numbers these are): the
// air's own motion in a hurricane, a function of the place on the Earth and the time of the flight. Worked out in the
// storm's own level: x east and y north of its middle, m, as seen from straight over the middle (which within 260 km is
// the distance over the sea to a part in three thousand), and h over the sphere.
//
//   round the middle   V = VMAX prof(r) byHeight(h) : prof is Willoughby, Darling and Rahn's (2006): (r / Rm)^N inside,
//                      (1 - A) exp(-(r - Rm) / X1) + A exp(-(r - Rm) / X2) outside, and across Rm - BLEND_IN to
//                      Rm + BLEND_OUT their ramp between the two; Rm = RMAX0 + LEAN h, for the wall leans outward (Stern
//                      and Nolan 2009). byHeight after Franklin, Black and Valde (2003): 0.9 of the wind at 3 km at 10 m
//                      in the wall (0.8 outside it), 1.2 at 500 m (1.1), then less with height (chosen) to nothing at
//                      OC_STORM_TOP_M. Turned inward by INFLOW at the sea (Zhang and Uhlhorn 2012), not at all from
//                      INFLOW_TOP up nor in the eye. Half the storm's own motion is added. Whole to OC_STORM_FULL_M, none
//                      from OC_STORM_END_M (chosen, and not nature's: so the platform keeps its own air).
//   up and down        in the wall a ring of rising air, LIFT in the mean at its most 9 km up, and cores carried round with
//                      the wind, to LIFT_CORE more (Jorgensen, Zipser and LeMone 1985; Black, Burpee and Marks 1996);
//                      sinking under the rain on its outer side and in a sheath on the eye's; cells in the bands.
//   the gusts          MODES random Fourier modes (Kraichnan 1970), 80 m to 8 km long, with von Karman's spectrum for a
//                      length of GUST_L, each turning slowly; their standard deviation a share of the wind there, more in a
//                      band and most in the wall.
// Every number not named for a source is this sketch's. MIT.

#include "internal.h"
#include "orbit_storm.h"
#include "sea.h"

#include <cmath>
#include <cstdint>
#include <cstring>
#include <initializer_list>

namespace oc {

namespace {

double out[OC_STORM_COUNT];
double shape[OC_STORM_SHAPE_COUNT];

// ---- the numbers --------------------------------------------------------------------------------

const double LEAN = 0.8;                                  // m outward for each m up
const double RMAX0 = OC_STORM_RMAX_M - LEAN * 3000;       // m: the radius of the strongest wind at the sea
const double VMAX = OC_STORM_VMAX_MS;
const double N_IN = 1.1, A_OUT = 0.24, X1 = 230000, X2 = 25000;   // Willoughby's n, A, X1, X2
const double BLEND_IN = 4000, BLEND_OUT = 8000;           // m inside and outside Rm: where the two profiles are blended
const double INFLOW = 22 * D2R, INFLOW_TOP = 1500;
const double SEA_Z0 = 0.003;                              // m: the roughness of a sea in a gale (chosen within Powell, Vickery and Reinhold's 2003 range)
const double CARRIED = 0.5;                               // of the storm's own motion, added to the wind
const double TOP = 15000;                                 // m: the wall cloud's top
const double WALL_IN = 3600, WALL_WIDE = 16000, WALL_FLARE = 0.6;   // m: the cloud's inner edge inside Rm; its thickness at the sea; wider by so much for each m up
const double LIFT = 4.0, LIFT_CORE = 16, LIFT_HIGH = 16000, LIFT_WIDE = 3000;   // m/s round the ring; a core's most on top of it; m: no lift from here up; the ring's half width
const double SINK = 4, SINK_CORE = 6, SINK_OUT = 6000, SINK_TOP = 5500;         // m/s under the rain; a core's more; m outside the ring; m: none from here up
const double SHEATH = 2, SHEATH_IN = 5000, SHEATH_WIDE = 1000;                  // m/s down; m inside Rm; its half width
const int BANDS = 3;
const double BAND_TAN = 0.3057;                           // tan 17 degrees: how a band crosses the circles
const double BAND_WIDE = 7000, BAND_FROM = 30000, BAND_TO = 200000;   // m: half width; outside Rm from here; to here from the middle
const double MOAT_IN = 10000, MOAT_OUT = 20000;             // m outside the wall's cloud: between the wall and the first of the bands the air is clear from the sea to the canopy, to here and from here
const double BAND_RATE = 2 * PI / 10800;                  // rad/s: the bands go round in three hours
const double CANOPY_WHOLE = 70000, CANOPY_ARM = 2.2;       // m: the canopy is whole to here from the middle; beyond, it lies along the bands, so many times as wide as they
const double BAND_WIND = 0.08, BAND_LIFT = 3;             // more wind in a band; m/s: its cells
const double CORE_RATE = 0.7 * VMAX / OC_STORM_RMAX_M;    // rad/s: the cores go round with most of the wind
const double GUST = 0.04, GUST_BAND = 0.04, GUST_WALL = 0.08;   // of the wind there: anywhere, more in a band, more in the wall
const double GUST_L = 700;                                // m: von Karman's length for them
const int SHELLS = 12, PER = 3, MODES = SHELLS * PER, CORES = 5;
const double KMIN = 2 * PI / 8000.0, KMAX = 2 * PI / 80.0;
const double A_VK = 1.339;
const int PEAKS = 16;
const double PEAK_STEP = 1000;
const double P_MID = 925, P_FAR = 1010, P_B = 1.5;        // hPa at the middle and far off; Holland's (1980) B for how it rises between

double smooth(double a, double b, double x) {
    const double s = clampd((x - a) / (b - a), 0, 1);
    return s * s * (3 - 2 * s);
}

// ---- what the seed makes, once for each seed ------------------------------------------------------

uint64_t mix(uint64_t z) {   // SplitMix64 (Steele, Lea and Flood 2014)
    z += 0x9e3779b97f4a7c15ULL;
    z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
    z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
    return z ^ (z >> 31);
}

struct Draws {
    uint64_t z;
    double u() { z = mix(z); return (z >> 11) * (1.0 / 9007199254740992.0); }
    double in(double a, double b) { return a + (b - a) * u(); }
};

struct Mode { V3 k, e; double phase, nu, amp; };   // rad/m and unit, in the storm's east, north and up; rad; rad/s; its share of a deviation of 1
struct Core { double m, phase, tilt; };            // how many round the ring; rad; rad for each m up

struct Made {
    bool valid;
    unsigned seed;
    Mode modes[MODES];
    Core wall[CORES], sink[CORES], cell[CORES];
    double bandTurn;   // rad: where the first band begins at nought
    double peak[PEAKS];   // the blended profile's most for a radius of the strongest wind, from RMAX0 by PEAK_STEP: it is divided by this, so that the most is VMAX at every height
} made;

double vonKarman(double k, double L) {
    const double x = A_VK * L * k, x2 = x * x;
    return x2 * x2 / std::pow(1 + x2, 17.0 / 6.0);
}

double ramp(double xi) {   // Willoughby's: 0 to 1, its first four slopes nought at both ends
    if (xi <= 0) return 0;
    if (xi >= 1) return 1;
    const double x2 = xi * xi, x5 = x2 * x2 * xi;
    return x5 * (126 + xi * (-420 + xi * (540 + xi * (-315 + 70 * xi))));
}

// The wind's shape against the distance from the middle, for a radius of the strongest wind rm: 1 at its most before the
// division by the peak.
double profRaw(double r, double rm) {
    const double in = std::pow(r / rm, N_IN), away = r - rm;
    const double outer = (1 - A_OUT) * std::exp(-away / X1) + A_OUT * std::exp(-away / X2);
    const double w = ramp((r - (rm - BLEND_IN)) / (BLEND_IN + BLEND_OUT));
    return w <= 0 ? in : w >= 1 ? outer : in * (1 - w) + outer * w;
}

void make(unsigned seed) {
    Draws d{mix(0x57012a5eedULL ^ ((uint64_t)seed << 20))};
    made.seed = seed;
    const double ratio = KMAX / KMIN;
    double share[SHELLS], sum = 0;
    for (int j = 0; j < SHELLS; ++j) {
        const double lo = KMIN * std::pow(ratio, (double)j / SHELLS), hi = KMIN * std::pow(ratio, (double)(j + 1) / SHELLS);
        share[j] = vonKarman(std::sqrt(lo * hi), GUST_L) * (hi - lo);
        sum += share[j];
    }
    for (int n = 0; n < MODES; ++n) {
        const int j = n / PER;
        Mode& m = made.modes[n];
        const double kn = KMIN * std::pow(ratio, (j + d.u()) / SHELLS);
        const double cz = d.in(-1.0, 1.0), az = d.in(0.0, 2 * PI), sz = std::sqrt(1 - cz * cz);
        const V3 dir{sz * std::cos(az), sz * std::sin(az), cz};
        const V3 a = std::fabs(dir.z) < 0.9 ? V3{0, 0, 1} : V3{1, 0, 0};
        const V3 e1 = unit(cross(dir, a)), e2 = cross(dir, e1);
        const double turn = d.in(0.0, 2 * PI);
        m.k = dir * kn;
        m.e = e1 * std::cos(turn) + e2 * std::sin(turn);
        m.phase = d.in(0.0, 2 * PI);
        m.nu = (d.u() < 0.5 ? -1 : 1) * d.in(0.5, 1.5) * 5.0 * std::pow(kn * GUST_L, 2.0 / 3.0) / GUST_L;   // an eddy of GUST_L in gusts of 5 m/s turns over in some two minutes
        // each component's variance, the sum over the modes of amp^2 <(e . axis)^2> <cos^2> = sum amp^2 / 6, is 1
        m.amp = std::sqrt(6.0 / PER * share[j] / sum);
    }
    for (Core* set : {made.wall, made.sink, made.cell})
        for (int k = 0; k < CORES; ++k) {
            set[k].m = std::floor(d.in(4.0, 19.0));
            set[k].phase = d.in(0.0, 2 * PI);
            set[k].tilt = d.in(-1.0, 1.0) * 2 * PI / 20000.0;
        }
    made.bandTurn = d.in(0.0, 2 * PI);
    for (int i = 0; i < PEAKS; ++i) {
        const double rm = RMAX0 + i * PEAK_STEP;
        made.peak[i] = 0;
        for (double r = rm - BLEND_IN; r <= rm + BLEND_OUT; r += 25) made.peak[i] = std::fmax(made.peak[i], profRaw(r, rm));
    }
    made.valid = true;
}

const Made& madeOf(unsigned seed) {
    if (!made.valid || made.seed != seed) make(seed);
    return made;
}

// A sum of a set's waves round the ring, of variance 1: where it is high there is a core.
double cores(const Core* set, double th, double h) {
    double s = 0;
    for (int k = 0; k < CORES; ++k) s += std::cos(set[k].m * th + set[k].phase + set[k].tilt * h);
    return s * 0.6324555320336759;   // 1 / sqrt(CORES / 2)
}

// The wind's shape, its most 1 whatever the radius of the strongest wind.
double prof(const Made& M, double r, double rm) {
    const double at = clampd((rm - RMAX0) / PEAK_STEP, 0, PEAKS - 1.001);
    const int i = (int)at;
    return profRaw(r, rm) / (M.peak[i] + (M.peak[i + 1] - M.peak[i]) * (at - i));
}

// ---- the storm in its own level --------------------------------------------------------------------

double rmAt(double h) { return RMAX0 + LEAN * clampd(h, 0, OC_STORM_TOP_M); }
double fades(double r) { return 1 - smooth(OC_STORM_FULL_M, OC_STORM_END_M, r); }

double between(double a, double b, double fa, double fb, double x) { return fa + (fb - fa) * smooth(a, b, x); }

// The factor on the wind at 3 km for a height, in the wall (inner 1) or outside it (0).
double byHeight(double h, double inner) {
    const double f10 = 0.8 + 0.1 * inner, f500 = 1.1 + 0.1 * inner;
    if (h <= 10) return f10 * std::log(std::fmax(h, 1.0) / SEA_Z0) / std::log(10 / SEA_Z0);
    if (h <= 500) return f10 + (f500 - f10) * std::log(h / 10) / std::log(50.0);
    if (h <= 3000) return between(500, 3000, f500, 1, h);
    if (h <= 8000) return between(3000, 8000, 1, 0.85, h);
    if (h <= 12000) return between(8000, 12000, 0.85, 0.5, h);
    if (h < OC_STORM_TOP_M) return between(12000, OC_STORM_TOP_M, 0.5, 0, h);
    return 0;
}

// How far inside a band of rain a place is, 0..1: the bands are spirals that come in anticlockwise, r = r0 exp(-BAND_TAN (th - th0)).
double bandAt(const Made& M, double r, double th, double t, double wide = BAND_WIDE) {
    const double rm = OC_STORM_RMAX_M;
    const double reach = smooth(rm + BAND_FROM, rm + BAND_FROM + 10000, r) * (1 - smooth(BAND_TO - 30000, BAND_TO, r));
    if (reach <= 0) return 0;
    const double on = th + std::log(r / rm) / BAND_TAN - M.bandTurn - BAND_RATE * t;   // nought on the first band
    const double turn = 2 * PI / BANDS, off = on - turn * std::floor(on / turn + 0.5);  // rad from the nearest
    const double across = r * off * BAND_TAN / std::sqrt(1 + BAND_TAN * BAND_TAN);      // m square to it
    const double q = across / wide;
    return reach * std::exp(-q * q);
}

struct At {
    double e, n, u;      // m/s: the mean motion, in the storm's east, north and up
    V3 gust;             // m/s, likewise
    double lift, rough, rain, cloud, band, pressure;
    int part;
};

At field(const StormState& st, double x, double y, double h, double t) {
    At o{};
    const Made& M = madeOf(st.seed);
    const double r = std::fmax(std::hypot(x, y), 1.0), th = std::atan2(y, x), rm = rmAt(h);
    const double ri = rm - WALL_IN, ro = ri + WALL_WIDE + WALL_FLARE * clampd(h, 0, TOP);
    o.part = r >= OC_STORM_END_M ? OC_STORM_IN_NONE : r < ri ? OC_STORM_IN_EYE : r < ro ? OC_STORM_IN_WALL : OC_STORM_IN_BANDS;
    o.pressure = P_MID + (P_FAR - P_MID) * std::exp(-std::pow(RMAX0 / r, P_B));
    if (r >= OC_STORM_END_M) { o.pressure = P_FAR; return o; }
    const double fade = fades(r), band = bandAt(M, r, th, t);
    o.band = band;

    // round the middle
    const double inner = 1 - smooth(rm + 5000, rm + 20000, r);
    const double V = VMAX * prof(M, r, rm) * byHeight(h, inner) * fade * (1 + BAND_WIND * band);
    const double beta = INFLOW * (1 - smooth(0, INFLOW_TOP, h)) * smooth(0.5 * rm, rm, r);
    const double cx = x / r, cy = y / r, cb = std::cos(beta), sb = std::sin(beta);
    const double carried = CARRIED * st.speed * fade * (1 - smooth(12000, OC_STORM_TOP_M, h));
    o.e = V * (-cy * cb - cx * sb) + carried * std::sin(st.course);
    o.n = V * (cx * cb - cy * sb) + carried * std::cos(st.course);

    // up and down: nothing through the sea, nothing over the top
    const double off = h < OC_STORM_TOP_M ? smooth(0, 400, h) * fade : 0;
    const double wallness = std::exp(-((r - (rm - 1000)) / 5000) * ((r - (rm - 1000)) / 5000));
    if (off > 0) {
        const double round = th - CORE_RATE * t;
        const double q = (r - (rm - 1000)) / LIFT_WIDE, ring = std::exp(-q * q);
        const double s = clampd(h / LIFT_HIGH, 0, 1), tall = std::sin(PI * std::pow(s, 1.2));
        double w = 0;
        if (ring > 1e-4) w += ring * tall * (LIFT + LIFT_CORE * smooth(1.0, 2.0, cores(M.wall, round, h)));
        const double q2 = (r - (rm - 1000 + SINK_OUT)) / LIFT_WIDE, under = std::exp(-q2 * q2) * (1 - smooth(SINK_TOP - 2500, SINK_TOP, h));
        if (under > 1e-4) w -= under * (SINK + SINK_CORE * smooth(0.7, 1.6, cores(M.sink, round, h)));
        const double q3 = (r - (rm - SHEATH_IN)) / SHEATH_WIDE;
        w -= SHEATH * std::exp(-q3 * q3) * (1 - smooth(TOP - 3000, TOP, h));
        if (band > 1e-4) w += BAND_LIFT * band * cores(M.cell, th + 9 * std::log(r / OC_STORM_RMAX_M) - CORE_RATE * 0.3 * t, h) * std::sin(PI * clampd(h / 11000, 0, 1));
        o.lift = o.u = w * off;
    }

    // the gusts
    o.rough = std::hypot(o.e, o.n) * (GUST + GUST_BAND * band + GUST_WALL * wallness) * (1 - smooth(12000, OC_STORM_TOP_M, h));
    if (o.rough > 1e-6) {
        V3 gsum{0, 0, 0};
        for (int k = 0; k < MODES; ++k) {
            const Mode& m = M.modes[k];
            gsum = gsum + m.e * (m.amp * std::cos(m.k.x * x + m.k.y * y + m.k.z * h + m.phase + m.nu * t));
        }
        o.gust = gsum * o.rough;
        if (h < 60) o.gust.z *= h > 0 ? h / 60 : 0;   // the sea lets none through
    }

    // what falls and what hides
    const double wet = 1 - smooth(4500, 6000, h), dry = smooth(ri, ri + 2000, r);
    const double qr = (r - (rm + 3000)) / 5000;
    const double past = smooth(ro + MOAT_IN, ro + MOAT_OUT, r);   // past the moat
    o.rain = wet * dry * fade * (60 * std::exp(-qr * qr) + 25 * band + 3 * past * (1 - smooth(120000, 180000, r)));
    const double wall = smooth(ri - 600, ri + 600, r) * (1 - smooth(ro - 2500, ro + 2500, r)) * (1 - smooth(TOP - 1500, TOP, h)) * smooth(150, 500, h);
    const double banded = band * smooth(400, 900, h) * (1 - smooth(9000, 11000, h));
    // the grey between the bands near the middle; and over it all the canopy, whole to CANOPY_WHOLE and along the bands from there out
    const double deck = 0.3 * past * (1 - smooth(90000, 130000, r)) * smooth(1500, 2200, h) * (1 - smooth(6000, 7500, h));
    const double arms = std::fmax(1 - smooth(CANOPY_WHOLE, CANOPY_WHOLE + 40000, r), bandAt(M, r, th, t, CANOPY_ARM * BAND_WIDE));
    const double canopy = smooth(ri, ri + 3000, r) * (1 - smooth(220000, 255000, r)) * smooth(11000, 12000, h) * (1 - smooth(14000, 15000, h)) * arms;
    o.cloud = std::fmax(std::fmax(wall, banded), std::fmax(deck, canopy));
    return o;
}

// ---- where it is on the Earth -----------------------------------------------------------------------

V3 toEarth(V3 x, double t) { const double th = WE * t, c = std::cos(th), s = std::sin(th); return {c * x.x + s * x.y, -s * x.x + c * x.y, x.z}; }
V3 fromEarth(V3 x, double t) { const double th = WE * t, c = std::cos(th), s = std::sin(th); return {c * x.x - s * x.y, s * x.x + c * x.y, x.z}; }

struct Level { V3 e, n, u; };   // the storm's own: east and north at its middle, and up there, Earth-fixed

Level levelOf(const StormState& st, double t) {
    const double cl = std::cos(st.lat), sl = std::sin(st.lat), co = std::cos(st.lon), so = std::sin(st.lon);
    const V3 u0{cl * co, cl * so, sl}, e0{-so, co, 0}, n0 = cross(u0, e0);
    const V3 way = n0 * std::cos(st.course) + e0 * std::sin(st.course);
    const double d = st.speed * t / RE, cd = std::cos(d), sd = std::sin(d);
    Level L;
    L.u = u0 * cd + way * sd;
    const V3 e = cross(V3{0, 0, 1}, L.u);
    L.e = unit(e);
    L.n = cross(L.u, L.e);
    return L;
}

// Whether there is a Gulf on this Earth at all: a host's own has none (skyline.cpp tells the sea).
bool thisEarth() { return seaThere(seaPlace(0, 0)); }

// A place, Earth-fixed, in the storm's level; false further off than the storm reaches.
bool placed(const StormState& st, V3 p, double t, Level* L, double* x, double* y, double* h) {
    const double pm = norm(p);
    *L = levelOf(st, t);
    if (dot(p, L->u) < pm * std::cos(OC_STORM_END_M / RE)) return false;
    const double k = RE / pm;
    *x = dot(p, L->e) * k;
    *y = dot(p, L->n) * k;
    *h = pm - RE;
    return true;
}

}   // namespace

bool stormNear(const StormState& st, V3 r, double t) {
    if (!st.on) return false;
    const double rm = norm(r);
    if (rm - RE >= OC_STORM_TOP_M) return false;
    // by its latitude first, which the Earth's turning does not change: so a flight anywhere else pays a sine for it
    if (std::fabs(r.z - rm * std::sin(st.lat)) > rm * (OC_STORM_END_M + st.speed * std::fabs(t) + 1000) / RE) return false;
    if (st.stays) return true;
    const V3 p = toEarth(r, t);
    if (dot(p, levelOf(st, t).u) < rm * std::cos(OC_STORM_END_M / RE)) return false;
    return thisEarth();
}

V3 stormAt(const StormState& st, V3 r, double t) {
    if (st.stays) return st.is;
    const V3 p = toEarth(r, t);
    Level L;
    double x, y, h;
    if (!placed(st, p, t, &L, &x, &y, &h)) return {0, 0, 0};
    const At a = field(st, x, y, h, t);
    // level where the craft is, not where the middle is: the storm's level tilts by two degrees to its edge
    const V3 up = p * (1.0 / norm(p));
    V3 flat = L.e * a.e + L.n * a.n;
    const double was = norm(flat);
    flat = flat - up * dot(flat, up);
    const double is = norm(flat);
    if (is > 0) flat = flat * (was / is);
    return fromEarth(flat + up * a.u + L.e * a.gust.x + L.n * a.gust.y + L.u * a.gust.z, t);
}

V3 stormPlace(const StormState& st, double t, double bearing, double range) {
    const Level L = levelOf(st, t);
    return unit(L.u * std::cos(range / RE) + (L.n * std::cos(bearing) + L.e * std::sin(bearing)) * std::sin(range / RE));
}

bool airMoves(const State& s, V3 r, double t) { return s.wind.strength > 0 || stormNear(s.storm, r, t); }

V3 airAt(const State& s, V3 r, double t) {
    V3 a{0, 0, 0};
    if (s.wind.strength > 0) a = windAt(s.wind, r, t);
    if (stormNear(s.storm, r, t)) a = a + stormAt(s.storm, r, t);
    return a;
}

void airStays(State& c) {
    const double t = timeOf(c);
    if (c.wind.strength > 0) { c.wind.is = windAt(c.wind, c.r, t); c.wind.stays = 1; }
    if (stormNear(c.storm, c.r, t)) { c.storm.is = stormAt(c.storm, c.r, t); c.storm.stays = 1; }
    else c.storm.on = 0;   // and where there is none there is none on the copy's short way
}

void stormReset(State& s) {
    s.storm = StormState{};
    s.storm.on = 1;
    s.storm.seed = OC_STORM_SEED;
    s.storm.lat = OC_STORM_LAT * D2R;
    s.storm.lon = OC_STORM_LON * D2R;
    s.storm.course = OC_STORM_COURSE_DEG * D2R;
    s.storm.speed = OC_STORM_SPEED_MS;
}

namespace {
bool itsOwn(const StormState& st) {
    return st.on == 1 && st.seed == OC_STORM_SEED && st.lat == OC_STORM_LAT * D2R && st.lon == OC_STORM_LON * D2R && st.course == OC_STORM_COURSE_DEG * D2R && st.speed == OC_STORM_SPEED_MS;
}
}   // namespace

void stormHash(const State& s, unsigned& h) {
    if (itsOwn(s.storm)) return;   // the Gulf's own: the hash is what it was before there was a storm
    const double v[] = {(double)s.storm.on, (double)s.storm.seed, s.storm.lat, s.storm.lon, s.storm.course, s.storm.speed};
    hashDoubles(h, v, 6);
}

void stormWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    const StormState& st = s.storm;
    const double t = timeOf(s);
    const Made& M = madeOf(st.seed);
    const double sh[OC_STORM_SHAPE_COUNT] = {RMAX0, LEAN, VMAX, N_IN, A_OUT, X1, X2, OC_STORM_FULL_M, OC_STORM_END_M, TOP, WALL_IN, WALL_WIDE, WALL_FLARE, (double)BANDS, BAND_TAN, BAND_WIDE,
                                             OC_STORM_RMAX_M + BAND_FROM, BAND_TO, M.bandTurn + BAND_RATE * t, BAND_RATE, (double)st.seed, CANOPY_WHOLE, CANOPY_ARM, MOAT_IN, MOAT_OUT};
    std::memcpy(shape, sh, sizeof shape);
    if (!st.on || !thisEarth()) return;
    out[OC_STORM_ON] = 1;
    const V3 p = toEarth(s.r, t);
    const Level L = levelOf(st, t);
    const double pm = norm(p), k = RE / pm, x = dot(p, L.e) * k, y = dot(p, L.n) * k;
    out[OC_STORM_DIST] = RE * std::acos(clampd(dot(p, L.u) / pm, -1, 1));
    out[OC_STORM_BEARING_DEG] = std::fmod(std::atan2(x, y) * R2D + 360.0, 360.0);
    out[OC_STORM_MID_LAT] = std::asin(clampd(L.u.z, -1, 1)) * R2D;
    out[OC_STORM_MID_LON] = std::atan2(L.u.y, L.u.x) * R2D;
    out[OC_STORM_PRESSURE] = P_FAR;
    if (!stormNear(st, s.r, t)) return;
    out[OC_STORM_NEAR] = 1;
    const At a = field(st, x, y, pm - RE, t);
    const double e = a.e + a.gust.x, n = a.n + a.gust.y;
    out[OC_STORM_E] = e;
    out[OC_STORM_N] = n;
    out[OC_STORM_U] = a.u + a.gust.z;
    out[OC_STORM_SPEED] = std::hypot(e, n);
    out[OC_STORM_FROM_DEG] = std::hypot(e, n) > 0 ? std::fmod(std::atan2(-e, -n) * R2D + 360.0, 360.0) : 0;
    out[OC_STORM_GUST_E] = a.gust.x;
    out[OC_STORM_GUST_N] = a.gust.y;
    out[OC_STORM_GUST_U] = a.gust.z;
    out[OC_STORM_LIFT] = a.lift;
    out[OC_STORM_ROUGH] = a.rough;
    out[OC_STORM_RAIN] = a.rain;
    out[OC_STORM_CLOUD] = a.cloud;
    out[OC_STORM_PART] = a.part;
    out[OC_STORM_BAND] = a.band;
    out[OC_STORM_PRESSURE] = a.pressure;
}

}   // namespace oc

extern "C" {

void oc_storm(int on, double lat_deg, double lon_deg, double course_deg, double speed_ms, unsigned seed) {
    using namespace oc;
    if (!on) { g.storm = StormState{}; stormWriteOut(g); return; }
    if (!std::isfinite(lat_deg) || !std::isfinite(lon_deg) || !std::isfinite(course_deg) || !std::isfinite(speed_ms)) return;
    if (std::fabs(lat_deg) > 60 || std::fabs(lon_deg) > 360 || speed_ms < 0 || speed_ms > 30) return;
    g.storm = StormState{};
    g.storm.on = 1;
    g.storm.seed = seed;
    g.storm.lat = lat_deg * D2R;
    g.storm.lon = lon_deg * D2R;
    g.storm.course = course_deg * D2R;
    g.storm.speed = speed_ms;
    stormWriteOut(g);
}

const double* oc_storm_out(void) { return oc::out; }
int oc_storm_out_len(void) { return OC_STORM_COUNT; }
const double* oc_storm_shape_out(void) { return oc::shape; }
int oc_storm_shape_out_len(void) { return OC_STORM_SHAPE_COUNT; }

int oc_storm_at(double lat_deg, double lon_deg, double alt_m, double t, double* out8) {
    using namespace oc;
    for (int i = 0; i < 8; ++i) out8[i] = 0;
    const StormState& st = g.storm;
    if (!st.on || !thisEarth() || !std::isfinite(lat_deg) || !std::isfinite(lon_deg) || !std::isfinite(alt_m) || !std::isfinite(t)) return OC_STORM_IN_NONE;
    const double la = lat_deg * D2R, lo = lon_deg * D2R, rr = RE + alt_m;
    const V3 p{rr * std::cos(la) * std::cos(lo), rr * std::cos(la) * std::sin(lo), rr * std::sin(la)};
    Level L;
    double x, y, h;
    if (!placed(st, p, t, &L, &x, &y, &h)) return OC_STORM_IN_NONE;
    const At a = field(st, x, y, h, t);
    if (h >= OC_STORM_TOP_M) { out8[7] = 0; return a.part; }
    out8[0] = a.e; out8[1] = a.n; out8[2] = a.u;
    out8[3] = a.gust.x; out8[4] = a.gust.y; out8[5] = a.gust.z;
    out8[6] = a.rain; out8[7] = a.cloud;
    return a.part;
}

}   // extern "C"
