// The open Ring's air and the world it is in (orbit_ring_air.h, handoff/RING_AIR_SPEC.md), each test stated as physics
// or as a promise of the core; RA1 to RA4 are the specification's own. Run one by name (test_ring_air the_values) or
// all; ctest runs each line below that reads "// TEST: <name>". MIT.
//
// TEST: the_floor
// TEST: the_shape
// TEST: the_values
// TEST: the_column
// TEST: held_by_the_spin
// TEST: at_rest_in_the_ring
// TEST: the_open_world_far_away
// TEST: the_walls_stay_under_a_craft
// TEST: the_open_band_stands_where_it_is_drawn
// TEST: no_roof_and_no_bulkheads
// TEST: a_yoke_is_solid
// TEST: nothing_flies_through_the_floor
// TEST: the_floor_takes_the_gear_all_the_way_round
// TEST: the_deck_crew_flies_the_open_ring
// TEST: the_crew_takes_off_from_anywhere

#include "../core/orbit_core.h"
#include "../core/orbit_deck.h"
#include "../core/orbit_dock.h"
#include "../core/orbit_ring_air.h"
#include "../core/internal.h"

#include <cmath>
#include <cstdio>
#include <cstring>
#include <limits>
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

using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;   // KDFW 17C, docs/provenance.md 1f

double get(int i) { return oc_out()[i]; }

double ra(int i) { return oc_ring_air_out()[i]; }

struct Air { double a[OC_AIR_FIELDS]; };
Air air(double h, double y = 0) { Air q; oc_ring_air(h, y, q.a); return q; }
double sigma(double h, double y = 0) { return air(h, y).a[OC_AIR_SIGMA]; }

const double R = OC_RING_FLOOR_M, W = OC_RING_SPIN;

// RA1: at the floor the air is sea level's, exactly.
void theFloor() {
    const Air q = air(0);
    CHECK(q.a[OC_AIR_RHO] == 1.225 && q.a[OC_AIR_PRESSURE] == 101325.0 && q.a[OC_AIR_SIGMA] == 1.0, "%.17g kg/m3, %.17g Pa", q.a[OC_AIR_RHO], q.a[OC_AIR_PRESSURE]);
    // one gas throughout: the pressure is the density's, by the gas law, to the two parts in 10^8 the standard's own numbers leave
    CHECK(std::fabs(q.a[OC_AIR_PRESSURE] / (q.a[OC_AIR_RHO] * OC_AIR_GAS * OC_AIR_TEMP_K) - 1) < 3e-8, "p is not rho R T");
    CHECK(std::fabs(q.a[OC_AIR_SOUND] - 340.294) < 1e-3, "sound at %.4f m/s", q.a[OC_AIR_SOUND]);
}

// RA2: the density never rises with height and never steps; from the layer's top up, outside the band and outside the
// hull there is no air at all, to the last bit, and none where the question is not a number.
void theShape() {
    double last = sigma(-10), step = 0;
    int rose = 0, left = 0;
    for (int mm = -10000; mm <= 1000000; ++mm) {
        const double h = mm / 1000.0, s = sigma(h);
        rose += s > last;
        step = std::fmax(step, last - s);
        left += h >= OC_AIR_TOP_M && s != 0;
        last = s;
    }
    std::printf("  over -10 m to 1 km by the millimetre: the greatest fall in one %.3g of the floor's density\n", step);
    CHECK(rose == 0, "the density rises with height at %d places", rose);
    CHECK(step < 1e-4, "a step of %.3g in a millimetre", step);
    CHECK(left == 0, "air left at %d places over the top", left);
    const double nan = std::numeric_limits<double>::quiet_NaN(), inf = std::numeric_limits<double>::infinity(), half = OC_RING_WIDTH_M / 2;
    const double none[][2] = {{50, 0}, {1e9, 0}, {inf, 0}, {nan, 0}, {10, nan}, {10, half + 1e-6}, {10, -half - 1e-6}, {R - OC_RING_HULL_M - 1e-6, 0}, {-inf, 0}};
    for (const double* p : none) {
        const Air q = air(p[0], p[1]);
        CHECK(q.a[OC_AIR_RHO] == 0 && q.a[OC_AIR_PRESSURE] == 0 && q.a[OC_AIR_SIGMA] == 0, "air at h %g, y %g", p[0], p[1]);
        CHECK(q.a[OC_AIR_SOUND] > 340 && q.a[OC_AIR_TEMP] == OC_AIR_TEMP_K, "no speed of sound to divide by at h %g, y %g", p[0], p[1]);
    }
    CHECK(sigma(10, half) == sigma(10) && sigma(10, -half) == sigma(10) && sigma(-1) == 1, "the air does not reach the walls, or a tyre pressed into the deck");
}

// RA3: the specification's table (2.2).
void theValues() {
    const double want[][2] = {{0, 1}, {1.7, 0.99980}, {10, 0.99882}, {20, 0.99763}, {30, 0.99646}, {35, 0.76824}, {40, 0.34823}, {45, 0.08493}, {48, 0.02005}, {49, 0.00836}, {50, 0}};
    for (const double* w : want) CHECK(std::fabs(sigma(w[0]) - w[1]) <= 1e-5, "at %g m, %.6f against %.5f", w[0], sigma(w[0]), w[1]);
}

// RA4: the column over a square metre of floor, by quadrature, against the closed form of its two parts and the
// specification's 47.11 kg.
void theColumn() {
    double column = 0;
    const int n = 200000;
    for (int i = 0; i < n; ++i) column += air((i + 0.5) * OC_AIR_TOP_M / n).a[OC_AIR_RHO] * OC_AIR_TOP_M / n;
    // the plateau: to the fifth decimal its fall is a straight line, e^-x less x's square; the skin: a Gaussian's half, by erf
    const double H = OC_AIR_GAS * OC_AIR_TEMP_K / (W * W * R), P = OC_AIR_PLATEAU_M, D = OC_AIR_TOP_M - P, d = OC_AIR_SKIN_M;
    const double flat = H * (1 - std::exp(-P / H)) + P * P * P / (6 * R * H);
    const double tail = std::exp(-D * D / (2 * d * d));
    const double skin = std::exp(-(P / H) * (1 - P / (2 * R))) * (d * std::sqrt(M_PI / 2) * std::erf(D / (d * std::sqrt(2.0))) - D * tail) / (1 - tail);
    const double want = 1.225 * (flat + skin);
    std::printf("  %.4f kg over each square metre; in closed form %.4f\n", column, want);
    CHECK(std::fabs(column / want - 1) < 1e-6, "%.6f against %.6f", column, want);
    CHECK(std::fabs(column - 47.11) < 0.005, "%.4f against the specification's 47.11", column);
}

// The plateau is held by the spin and by nothing else: its pressure falls with height as the weight of the air above
// it does, dp/dh = -rho w^2 r, all the way up; in the skin the field holds more, so there it falls faster.
void heldByTheSpin() {
    double worst = 0, least = 1e30;
    const double e = 1e-3;
    for (double h = 0.5; h < OC_AIR_PLATEAU_M - 0.01; h += 0.5) {
        const double slope = (air(h + e).a[OC_AIR_PRESSURE] - air(h - e).a[OC_AIR_PRESSURE]) / (2 * e), weight = air(h).a[OC_AIR_RHO] * W * W * (R - h);
        worst = std::fmax(worst, std::fabs(slope / -weight - 1));
    }
    for (double h = OC_AIR_PLATEAU_M + 1; h < OC_AIR_TOP_M - 0.01; h += 0.5) {
        const double slope = (air(h + e).a[OC_AIR_PRESSURE] - air(h - e).a[OC_AIR_PRESSURE]) / (2 * e), weight = air(h).a[OC_AIR_RHO] * W * W * (R - h);
        least = std::fmin(least, -slope / weight);
    }
    std::printf("  the plateau's pressure falls as its weight to %.1e; in the skin the field holds at least %.0f times the pull\n", worst, least);
    CHECK(worst < 1e-6, "the plateau is not in balance: %.3g off", worst);
    CHECK(least > 100, "the skin holds only %.1f times the pull", least);
}

// The craft at rest in the Ring's frame, h m over the floor and y along the axis, a third of the way round.
void putInTheRing(double h, double y) {
    oc::State& s = oc::g;
    const double t = oc::timeOf(s);
    const V3 x = oc::ringRef(t), z = oc::cross(x, oc::ring.axis);
    const V3 d = (x * std::sin(2.0) + z * std::cos(2.0)) * (R - h) + oc::ring.axis * y;
    s.r = oc::ringPos(t) + d;
    s.v = oc::ringVel(t) + oc::cross(oc::ring.axis * oc::RING_SPIN, d);
    oc::writeOut();
}

// The open Ring's readouts: at rest in the turning frame the craft has no airspeed, whatever its speed among the
// stars, and the air it reads is the function's; over the layer it reads none. Roofed, only the height is read.
void atRestInTheRing() {
    oc_reset(LAT, LON, HDG);
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_OPEN, "the world did not open");
    for (double h : {3.0, 20.0, 41.5, 49.9, 50.0, 200.0}) {
        putInTheRing(h, 120);
        CHECK(std::fabs(ra(OC_RA_HEIGHT) - h) < 1e-6, "at %g m it reads %.9f", h, ra(OC_RA_HEIGHT));
        CHECK(std::fabs(ra(OC_RA_SIGMA) - sigma(h)) < 1e-6 && std::fabs(ra(OC_RA_PRESSURE) - air(h).a[OC_AIR_PRESSURE]) < 0.1, "the air at %g m", h);
        CHECK(ra(OC_RA_INSIDE) == (h < OC_AIR_TOP_M ? 1 : 0), "inside at %g m reads %g", h, ra(OC_RA_INSIDE));
        CHECK(ra(OC_RA_AIRSPEED) < 1e-6 && ra(OC_RA_QBAR) < 1e-9, "at rest at %g m, an airspeed of %g m/s", h, ra(OC_RA_AIRSPEED));
    }
    std::printf("  at rest 200 m over the floor: %.1f m/s against the Ring's centre, %.1e through its air\n", oc::norm(oc::g.v - oc::ringVel(oc::timeOf(oc::g))), ra(OC_RA_AIRSPEED));
    putInTheRing(20, 0);
    oc::g.v = oc::g.v + oc::ring.axis * 7.0;
    oc::writeOut();
    CHECK(std::fabs(ra(OC_RA_AIRSPEED) - 7) < 1e-6 && std::fabs(ra(OC_RA_QBAR) - 0.5 * 1.225 * sigma(20) * 49) < 1e-5, "7 m/s along the axis reads %g", ra(OC_RA_AIRSPEED));
    oc::g.ringAir.open = OC_WORLD_ROOFED;   // behind oc_world's back, which refuses this near
    oc::writeOut();
    for (int i = 0; i < OC_RA_COUNT; ++i) CHECK(i == OC_RA_HEIGHT ? std::fabs(ra(i) - 20) < 1e-6 : ra(i) == 0, "roofed, readout %d is %g", i, ra(i));
}

// RA6, its second half: a flight that never comes near the band is the same flight in either world, bit for bit; the
// hash says which world it was flown in, and in the roofed one is what it was before there were two.
void theOpenWorldFarAway() {
    double marks[2][14][OC_COUNT];
    unsigned hash[2];
    for (int world : {OC_WORLD_OPEN, OC_WORLD_ROOFED}) {
        oc_reset(LAT, LON, HDG);
        CHECK(oc_world(world) == world, "world %d refused on the runway", world);
        for (int k = 0; k < 14; ++k) {   // the crew to orbit and on, 840 s
            oc_step(3000);
            std::memcpy(marks[world][k], oc_out(), sizeof marks[world][k]);
        }
        hash[world] = oc_hash();
    }
    CHECK(get(OC_PHASE) == OC_PH_ORBIT, "not in orbit");
    CHECK(std::memcmp(marks[0], marks[1], sizeof marks[0]) == 0, "the climb is another in the open world");
    CHECK(hash[0] != hash[1], "the hash does not say which world");
    // a new flight is flown in the world there is
    oc_world(OC_WORLD_OPEN);
    oc_reset(LAT, LON, HDG);
    CHECK(ra(OC_RA_OPEN) == 1, "a reset closed the Ring");
    oc_world(OC_WORLD_ROOFED);
}

// The world does not change under a craft: near the Ring, docked or on its deck, oc_world is refused and nothing
// changes; nor is there a third world.
void theWallsStayUnderACraft() {
    oc_reset(LAT, LON, HDG);
    CHECK(oc_world(2) == OC_WORLD_ROOFED && oc_world(-1) == OC_WORLD_ROOFED, "a world there is not was taken");
    putInTheRing(200, 0);
    const unsigned h0 = oc_hash();
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_ROOFED && oc_hash() == h0, "the roof went with the craft under it");
    const double t = oc::timeOf(oc::g);
    oc::g.r = oc::ringPos(t) + oc::ring.normal * (OC_WORLD_CLEAR_M - 1);
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_ROOFED, "taken a metre inside %g m", OC_WORLD_CLEAR_M);
    oc::g.r = oc::ringPos(t) + oc::ring.normal * (OC_WORLD_CLEAR_M + 1);
    oc::g.dock.held = 1;
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_ROOFED, "taken docked");
    oc::g.dock.held = 0;
    oc::g.deck.onDeck = 1;
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_ROOFED, "taken on the deck");
    oc::g.deck.onDeck = 0;
    CHECK(oc_world(OC_WORLD_OPEN) == OC_WORLD_OPEN, "refused a metre outside %g m", OC_WORLD_CLEAR_M);
}

// ---- the open world's solid shape (RING_AIR_SPEC.md, D1) --------------------------------------------------------

double dk(int i) { return oc_deck_out()[i]; }
int hit() { return (int)oc_dock_out()[OC_DOCK_HIT]; }
const char* hitName(int h) {
    static const char* names[] = {"nothing", "the hull", "the roof", "a rim wall", "a spoke", "the hub", "the port", "the deck", "a bulkhead", "a radiator", "the mast", "a yoke"};
    return h >= 0 && h <= OC_DOCK_HIT_YOKE ? names[h] : "?";
}
const double DEG = oc::D2R;

// A flight begun over the Ring's floor in the world asked for, the craft light, as it is after the climb, and the pilot's.
bool overTheRing(int world) {
    oc_reset(LAT, LON, HDG);   // back on the runway first: the world does not change near the Ring, where the last flight ended
    if (oc_world(world) != world) { CHECK(false, "not in world %d", world); return false; }
    oc_auto(OC_AUTO_OFF);
    oc_sas(OC_SAS_HOLD);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
    oc::g.prop = 4000;
    oc::g.onGround = 0;
    return true;
}

// The craft level h m over the floor at `deg` round the Ring (the spokes' convention) and y along the axis, its nose
// `heading` from spinward toward +axis; moving at along (spinward), up and across against the floor, and turning with
// it; the drive swivelled down and giving what holds the craft up there.
void placeOver(double deg, double y, double h, double along = 0, double up = 0, double across = 0, double heading = 0) {
    oc::State& s = oc::g;
    const double t = oc::timeOf(s), a = deg * DEG;
    const V3 ax = oc::ring.axis, x = oc::ringRef(t), z = oc::cross(x, ax);
    const V3 out = x * std::sin(a) + z * std::cos(a), spin = x * std::cos(a) - z * std::sin(a);
    const V3 d = out * (R - h) + ax * y, nose = spin * std::cos(heading) + ax * std::sin(heading);
    s.r = oc::ringPos(t) + d;
    s.v = oc::ringVel(t) + oc::cross(ax * W, d) + spin * along - out * up + ax * across;
    s.q = oc::fromAxes(nose, oc::cross(out, nose), out);
    s.w = oc::irot(s.q, ax * (W + along / (R - h)));
    s.nozzle = s.nozzleCmd = oc::NOZZLE_MAX;
    s.thr = (oc::M_DRY + s.prop) * W * W * (R - h) / oc::T_MAX;
    s.gear = 1;
    s.deck.armed = 0;
    oc::writeOut();
}

// The open band's structure and the spokes into it, written here from the header's numbers and no other code of the
// core's: how far p, in the Ring's frame, is from the nearest of them. The floor's slab counts only where the core's
// sweep has it: from outside the band, or past half way through it.
double farFromTheOpenBand(V3 p, int* what) {
    const double rho = std::hypot(p.x, p.z), y = std::fabs(p.y), half = OC_RING_WIDTH_M / 2;
    auto past = [](double v, double lo, double hi) { return std::fmax(std::fmax(lo - v, v - hi), 0.0); };   // how far v is outside [lo, hi]
    double best = std::hypot(past(rho, OC_RING_RIM_M, OC_RING_HULL_M), y - half);
    *what = OC_DOCK_HIT_RIM;
    auto take = [&](double d, int w) { if (d < best) { best = d; *what = w; } };
    if (y >= half || rho >= (OC_RING_FLOOR_M + OC_RING_HULL_M) / 2) take(std::hypot(past(rho, OC_RING_FLOOR_M, OC_RING_HULL_M), past(y, 0, half)), OC_DOCK_HIT_HULL);
    for (int k = 0; k < OC_RING_SPOKES; ++k) {
        const double a = 2 * oc::PI * k / OC_RING_SPOKES, along = p.x * std::sin(a) + p.z * std::cos(a), across = std::fabs(p.x * std::cos(a) - p.z * std::sin(a));
        take(std::hypot(std::hypot(past(along, OC_YOKE_R0_M, OC_YOKE_R1_M), past(across, 0, OC_YOKE_HALF_M)), past(y, 0, half)), OC_DOCK_HIT_YOKE);
        take(std::hypot(std::hypot(past(along, OC_HUB_RADIUS_M, OC_RING_ROOF_M), past(across, 0, OC_RING_SPOKE_M / 2)), past(y, 0, OC_RING_SPOKE_M / 2)), OC_DOCK_HIT_SPOKE);
    }
    return best;
}

// What the core has the craft strike in the open world is what stands there, no more and no less: a sphere touches at
// a point exactly when it is nearer to the structure than its radius, for the craft's smallest sphere and its largest,
// at two million points in and round the band; and the roof and the bulkheads are gone.
void theOpenBandStandsWhereItIsDrawn() {
    if (!overTheRing(OC_WORLD_OPEN)) return;
    unsigned long long seed = 7;
    auto u = [&](double lo, double hi) {   // splitmix64
        unsigned long long z = (seed += 0x9e3779b97f4a7c15ULL);
        z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
        z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
        return lo + (hi - lo) * ((z ^ (z >> 31)) >> 11) / 9007199254740992.0;
    };
    long n = 0, wrong = 0, near = 0, met[OC_DOCK_HIT_YOKE + 1] = {0};
    for (int i = 0; i < 2000000; ++i) {
        const double r = i % 2 ? 0.15 : 5.0;
        double a = u(0, 2 * oc::PI), rho = u(4500, 5070), y = u(-530, 530);
        if (i % 4 == 0) { a = std::floor(u(0, 6)) * oc::PI / 3 + u(-60, 60) / 4680; rho = u(4600, 4760); }              // round a yoke
        if (i % 4 == 1) y = std::copysign(500 + u(-3, 3), y);                                                          // round a wall
        const V3 p{rho * std::sin(a), y, rho * std::cos(a)};
        int what;
        const double d = farFromTheOpenBand(p, &what);
        if (std::fabs(d - r) < 1e-6) { ++near; continue; }   // on the edge, to rounding
        const int got = oc::dockTouches(oc::g, p, r);
        ++n;
        if ((got != 0) != (d < r) || got == OC_DOCK_HIT_ROOF || got == OC_DOCK_HIT_BULKHEAD) {
            if (++wrong < 5) std::printf("  %.2f m from the axis, %.2f along it, %.3f deg: the core says %s, and it is %.3f m from %s (r %.2f)\n", rho, y, a / DEG, hitName(got), d, hitName(what), r);
        }
        ++met[got];
    }
    std::printf("  %ld points: %ld wrong; touching a wall %ld, the hull %ld, a yoke %ld, a spoke %ld\n", n, wrong, met[OC_DOCK_HIT_RIM], met[OC_DOCK_HIT_HULL], met[OC_DOCK_HIT_YOKE], met[OC_DOCK_HIT_SPOKE]);
    CHECK(wrong == 0, "%ld points of %ld", wrong, n);
    CHECK(met[OC_DOCK_HIT_RIM] > 1000 && met[OC_DOCK_HIT_HULL] > 1000 && met[OC_DOCK_HIT_YOKE] > 1000 && met[OC_DOCK_HIT_SPOKE] > 1000, "the points did not find every part");
}

// Hands off but for the hold's way, until the craft touches something or `limit` s pass: 1 if it is wrecked.
int flyOn(double limit) {
    for (const double t0 = get(OC_T); get(OC_T) - t0 < limit && get(OC_CRASHED) == 0;) oc_step(1);
    return (int)get(OC_CRASHED);
}

// Where the roof was there is nothing, and where a bulkhead stood the band goes on. Half way between two spokes and
// away from the deck, let go 340 m over the floor and moving toward it, the roofed Ring stops the craft at its roof,
// the open one at its floor; and moving along the band from over the deck, the roofed one stops it at the sector's
// end, the open one not at all.
void noRoofAndNoBulkheads() {
    for (int world : {OC_WORLD_ROOFED, OC_WORLD_OPEN}) {
        if (!overTheRing(world)) return;
        placeOver(90, 0, 340, 0, -30);
        oc::g.thr = 0;
        const int down = flyOn(20);
        const double h = dk(OC_DECK_HEIGHT);
        std::printf("  %s, sinking from 340 m: %s at %.1f m over the floor\n", world ? "open" : "roofed", down ? hitName(hit()) : "nothing", h);
        CHECK(down == 1 && hit() == (world ? OC_DOCK_HIT_DECK : OC_DOCK_HIT_ROOF), "struck %s", hitName(hit()));
        CHECK(world ? h < 5 : h > 300 && h < 320, "%.1f m over the floor", h);
        if (!overTheRing(world)) return;
        placeOver(OC_DECK_ANGLE_DEG, 0, 150, 60);
        oc_sas(OC_SAS_DECK);
        oc_controls(-1, 0, 0, 0.5, 0, 0, 0, 1, 0);   // spinward at the stick's stop
        const int along = flyOn(20);
        std::printf("  %s, along the band at %.0f m/s from over the deck: %s, %.0f m on\n", world ? "open" : "roofed", dk(OC_DECK_ALONG), along ? hitName(hit()) : "nothing", dk(OC_DECK_SECTOR_S));
        if (world) CHECK(along == 0 && dk(OC_DECK_SECTOR_S) > OC_DECK_ARC_M / 2 + 500, "struck %s %.0f m on", hitName(hit()), dk(OC_DECK_SECTOR_S));
        else CHECK(along == 1 && hit() == OC_DOCK_HIT_BULKHEAD, "struck %s", hitName(hit()));
    }
}

// At each spoke's end a yoke crosses the open band 300 m over its floor, and is as solid as the rest: flown up under
// one the craft strikes it, and flown along the band at its height; under 280 m the way is clear, all the way past.
void aYokeIsSolid() {
    const struct { const char* what; double deg, y, h, along, up; int want; double lo, hi; } legs[] = {
        {"up under one, 200 m off the spoke", 60, 200, 270, 0, 8, OC_DOCK_HIT_YOKE, 290, 301},
        {"along the band at its height, 300 m off the spoke", 178.5, -300, 320, 60, 0, OC_DOCK_HIT_YOKE, 315, 325},
        {"down on top of one", 240, 350, 360, 0, -8, OC_DOCK_HIT_YOKE, 339, 356},
        {"along the band 280 m up", 298, -300, 280, 60, 0, OC_DOCK_HIT_NONE, 275, 285},
    };
    for (const auto& l : legs) {
        if (!overTheRing(OC_WORLD_OPEN)) return;
        placeOver(l.deg, l.y, l.h, l.along, l.up);
        oc_sas(l.up < 0 ? OC_SAS_HOLD : OC_SAS_DECK);   // the hold eases a sink onto a yoke to a stop over it: this one is let fall
        if (l.up < 0) oc::g.thr = 0;
        oc_controls(l.along != 0 ? -1 : 0, 0, 0, l.up > 0 ? 1 : l.up < 0 ? 0 : 0.5, 0, 0, 0, 1, 0);
        const int down = flyOn(l.want ? 20 : 8);
        std::printf("  %s: %s, %.1f m over the floor, %.0f m from the yoke's middle\n", l.what, down ? hitName(hit()) : "nothing", dk(OC_DECK_HEIGHT),
                    (R - dk(OC_DECK_HEIGHT)) * oc::wrap(dk(OC_DECK_SECTOR_S) / R + (OC_DECK_ANGLE_DEG - std::round(l.deg / 60) * 60) * DEG));
        CHECK(hit() == l.want && down == (l.want != 0), "struck %s", hitName(hit()));
        CHECK(dk(OC_DECK_HEIGHT) > l.lo && dk(OC_DECK_HEIGHT) < l.hi, "at %.1f m", dk(OC_DECK_HEIGHT));
    }
    // and in the hold a sink onto a yoke is eased to a stop over it, as onto the roof
    if (!overTheRing(OC_WORLD_OPEN)) return;
    placeOver(120, 200, 420);
    oc_sas(OC_SAS_DECK);
    oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 0);
    CHECK(flyOn(90) == 0 && dk(OC_DECK_HEIGHT) > R - OC_YOKE_R0_M + 10 && dk(OC_DECK_HEIGHT) < R - OC_YOKE_R0_M + 20, "let down over a yoke: %s, %.1f m up", hitName(hit()), dk(OC_DECK_HEIGHT));
}

// Nothing goes through the open floor, or a wall, however fast: driven at either at 50 m/s to 7 km/s, 140 m in a step,
// the craft is wrecked at its face.
void nothingFliesThroughTheFloor() {
    for (double v : {50.0, 400.0, 1500.0, 4000.0, 7000.0}) {
        for (int way = 0; way < 2; ++way) {   // down onto the floor; across at a wall
            if (!overTheRing(OC_WORLD_OPEN)) return;
            placeOver(200, way ? 440 : 0, way ? 120 : 370, 0, way ? 0 : -v, way ? v : 0);
            oc::g.thr = 0;
            const int down = flyOn(12);
            const double at = way ? std::fabs(dk(OC_DECK_C)) - OC_RING_WIDTH_M / 2 : -dk(OC_DECK_HEIGHT);   // past the floor's or the wall's face
            CHECK(down == 1 && hit() == (way ? OC_DOCK_HIT_RIM : v < 4000 ? OC_DOCK_HIT_DECK : hit()), "%s at %g m/s: struck %s", way ? "across" : "down", v, hitName(hit()));
            CHECK(at > -25 && at < 20, "%s at %g m/s: wrecked %.1f m past the face", way ? "across" : "down", v, at);
        }
    }
}

// The open floor is landable everywhere: let down by hand in the deck's hold at eleven places round it, in the town,
// under yokes and close by the walls, the craft comes down on its gear inside the touchdown's limits, and stays put.
void theFloorTakesTheGear() {
    const double at[][3] = {{30, 0, 0}, {75, 0, 0}, {90, 100, 1}, {120, 0, 0}, {120.6, -250, 2}, {150, 0, 3}, {200, 440, 0}, {270, -460, 0}, {300.3, 0, 0}, {359, 60, -1}, {45, 0, 0}};
    double worstSink = 0, worstMove = 0;
    int down = 0;
    for (const double* p : at) {
        if (!overTheRing(OC_WORLD_OPEN)) return;
        placeOver(p[0], p[1], 15, 0, 0, 0, p[2]);
        oc_sas(OC_SAS_DECK);
        oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1);
        for (int i = 0; i < 2000 && get(OC_CRASHED) == 0 && dk(OC_DECK_PHASE) != OC_DECK_PH_LANDED; ++i) oc_step(1);
        const bool pad = p[0] == 30 && p[1] == 0;
        CHECK(get(OC_CRASHED) == 0 && dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED && dk(OC_DECK_ON_DECK) == 1, "at %.1f deg, %.0f m across: phase %.0f, struck %s", p[0], p[1], dk(OC_DECK_PHASE), hitName(hit()));
        CHECK(dk(OC_DECK_TD_VERDICT) == (pad ? OC_DECK_V_LANDED : OC_DECK_V_OFF_PAD), "at %.1f deg: verdict %.0f", p[0], dk(OC_DECK_TD_VERDICT));
        CHECK(dk(OC_DECK_TD_SINK) < OC_DECK_TOL_SINK && dk(OC_DECK_TD_DRIFT) < OC_DECK_TOL_DRIFT, "at %.1f deg: %.2f m/s down, %.2f across", p[0], dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_DRIFT));
        const double s0 = dk(OC_DECK_SECTOR_S), c0 = dk(OC_DECK_C);
        oc_step(3000);   // a minute's sitting
        worstMove = std::fmax(worstMove, std::hypot(dk(OC_DECK_SECTOR_S) - s0, dk(OC_DECK_C) - c0));
        worstSink = std::fmax(worstSink, dk(OC_DECK_TD_SINK));
        down += dk(OC_DECK_ON_DECK) == 1;
    }
    std::printf("  %d places: down at %.3f m/s at most, and in a minute moved %.1e m at most\n", down, worstSink, worstMove);
    CHECK(down == 11 && worstMove < 1e-3, "%d down, moved %.3g m", down, worstMove);
}

// To the hold point, 300 m off the hub's port, by the crew's flight to orbit and its approach.
bool toTheHoldPoint(int world) {
    oc_reset(LAT, LON, HDG);
    if (oc_world(world) != world) { CHECK(false, "not in world %d", world); return false; }
    while (get(OC_PHASE) != OC_PH_ORBIT && get(OC_T) < 1500) oc_step(1);
    oc_step(250);
    oc_auto(OC_AUTO_APPROACH);
    double last = 1e30;
    for (const double t0 = get(OC_T); get(OC_T) - t0 < 3600 && get(OC_CRASHED) == 0;) {
        oc_step(50);
        if (get(OC_PORT_RANGE) < 5 && std::fabs(get(OC_PORT_RANGE) - last) < 0.2) return true;
        last = get(OC_PORT_RANGE);
    }
    CHECK(false, "no hold point: %.0f m off it", get(OC_PORT_RANGE));
    return false;
}

// Whether anything standing over the open floor (a yoke, a spoke, a wall) is within `room` of a sphere round the whole
// craft: 22 m, its furthest point from its centre of mass however it is turned.
bool brushes(double room) {
    const double t = oc::timeOf(oc::g);
    const V3 d = oc::g.r - oc::ringPos(t), x = oc::ringRef(t), y = oc::ring.axis, z = oc::cross(x, y);
    const int what = oc::dockTouches(oc::g, V3{oc::dot(d, x), oc::dot(d, y), oc::dot(d, z)}, 22 + room);
    return what == OC_DOCK_HIT_YOKE || what == OC_DOCK_HIT_SPOKE || what == OC_DOCK_HIT_RIM;
}

// The deck's crew flies the open Ring as it flies the roofed one: from the hold point down onto a pad inside every
// tolerance, and off it again to the hold point, clear of the yokes and the spokes by 30 m and more all the way.
void theDeckCrewFliesTheOpenRing() {
    if (!toTheHoldPoint(OC_WORLD_OPEN)) return;
    int brushed = 0;
    const double p0 = get(OC_PROP), t0 = get(OC_T);
    oc_auto(OC_AUTO_DECK);
    while (get(OC_T) - t0 < 900 && get(OC_CRASHED) == 0 && !(dk(OC_DECK_PHASE) == OC_DECK_PH_LANDED && get(OC_AUTO) == OC_AUTO_OFF)) { oc_step(1); brushed += brushes(30); }
    const double p1 = get(OC_PROP), t1 = get(OC_T);
    std::printf("  down in %.0f s for %.0f kg: %.3f m/s, %.2f m from the pad's centre, verdict %.0f\n", t1 - t0, p0 - p1, dk(OC_DECK_TD_SINK), dk(OC_DECK_TD_OFF), dk(OC_DECK_TD_VERDICT));
    CHECK(get(OC_CRASHED) == 0 && dk(OC_DECK_TD_VERDICT) == OC_DECK_V_LANDED, "struck %s; verdict %.0f", hitName(hit()), dk(OC_DECK_TD_VERDICT));
    CHECK(p0 - p1 < 850, "%.0f kg", p0 - p1);
    oc_auto(OC_AUTO_TAKEOFF);
    while (get(OC_T) - t1 < 900 && get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_TAKEOFF) { oc_step(1); brushed += brushes(30); }
    std::printf("  off again and at the hold point in %.0f s for %.0f kg, %.1f m from it\n", get(OC_T) - t1, p1 - get(OC_PROP), get(OC_PORT_RANGE));
    CHECK(get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 30, "struck %s; %.0f m from the hold point", hitName(hit()), get(OC_PORT_RANGE));
    CHECK(brushed == 0, "within 30 m of a yoke, a spoke or a wall for %d steps", brushed);
}

// And from anywhere on the open floor, not a pad only: under a yoke, beside a spoke on either side, by each wall, the
// crew lifts the craft off and has it at the hold point, never so near what stands over the floor that any part of the
// craft could touch it, however it were turned.
void takesOffFromAnywhere() {
    const double at[][2] = {{30, 300}, {75, 0}, {90, -200}, {117, 200}, {120, 0}, {120, 440}, {121.5, -430}, {122, -200}, {122, 200}, {124, 0}, {128, 200}, {150, 440}, {239, 0}, {300.5, 0}, {5, -440}};
    double most = 0, sum = 0;
    int n = 0;
    for (const auto& p : at) {
        if (!overTheRing(OC_WORLD_OPEN)) return;
        placeOver(p[0], p[1], 2.95, 0, 0, 0, 0.7);
        oc::g.thr = 0;
        oc_sas(OC_SAS_DECK);
        oc_step(100);
        if (dk(OC_DECK_ON_DECK) != 1) { CHECK(false, "not on the floor at %.1f deg", p[0]); continue; }
        const double p0 = get(OC_PROP), t0 = get(OC_T);
        int brushed = 0;
        oc_auto(OC_AUTO_TAKEOFF);
        while (get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_TAKEOFF) { oc_step(1); brushed += brushes(0); }
        CHECK(brushed == 0, "from %.1f deg, %.0f m across: near enough to touch a yoke, a spoke or a wall for %d steps", p[0], p[1], brushed);
        const double used = p0 - get(OC_PROP);
        std::printf("  %5.1f deg, %4.0f m across: %4.0f kg in %3.0f s\n", p[0], p[1], used, get(OC_T) - t0);
        CHECK(get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PORT_RANGE) < 60, "from %.1f deg, %.0f m across: struck %s, refused %.0f, %.0f m from the hold point",
              p[0], p[1], hitName(hit()), dk(OC_DECK_REFUSED), get(OC_PORT_RANGE));
        most = std::fmax(most, used);
        sum += used;
        ++n;
    }
    std::printf("  from %d places, most of them the hard ones: %.0f kg on the mean, %.0f at most\n", n, sum / n, most);
    CHECK(n == 15, "%d places flown from", n);
    // with too little for the climb it is refused, says why, and nothing changes; with what it asks for, it gets there:
    // from beside a spoke, and from under a yoke, where it asks for the way out from under it too
    for (const double deg : {121.9, 120.0}) {
        for (const double prop : {OC_DECK_SPOT_PROP_MIN - 1, OC_DECK_SPOT_PROP_MIN + 1, 1750.0}) {
            if (!overTheRing(OC_WORLD_OPEN)) return;
            placeOver(deg, -300, 2.95);
            oc::g.thr = 0;
            oc_sas(OC_SAS_DECK);
            oc_step(100);
            oc::g.prop = prop;
            oc_auto(OC_AUTO_TAKEOFF);
            const bool enough = prop > (deg == 120 ? 1700 : OC_DECK_SPOT_PROP_MIN);
            CHECK((get(OC_AUTO) == OC_AUTO_TAKEOFF) == enough && dk(OC_DECK_REFUSED) == (enough ? OC_DECK_NO_NONE : OC_DECK_NO_PROP), "%.1f deg with %.0f kg: refused %.0f", deg, prop, dk(OC_DECK_REFUSED));
            if (!enough) continue;
            for (const double t0 = get(OC_T); get(OC_T) - t0 < 600 && get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_TAKEOFF;) oc_step(1);
            std::printf("  %5.1f deg with %.0f kg: %.0f left at the hold point\n", deg, prop, get(OC_PROP));
            CHECK(get(OC_CRASHED) == 0 && get(OC_AUTO) == OC_AUTO_APPROACH && get(OC_PROP) > 0, "%.1f deg with %.0f kg: struck %s, %.0f kg left", deg, prop, hitName(hit()), get(OC_PROP));
        }
    }
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"the_floor", theFloor},
    {"the_shape", theShape},
    {"the_values", theValues},
    {"the_column", theColumn},
    {"held_by_the_spin", heldByTheSpin},
    {"at_rest_in_the_ring", atRestInTheRing},
    {"the_open_world_far_away", theOpenWorldFarAway},
    {"the_walls_stay_under_a_craft", theWallsStayUnderACraft},
    {"the_open_band_stands_where_it_is_drawn", theOpenBandStandsWhereItIsDrawn},
    {"no_roof_and_no_bulkheads", noRoofAndNoBulkheads},
    {"a_yoke_is_solid", aYokeIsSolid},
    {"nothing_flies_through_the_floor", nothingFliesThroughTheFloor},
    {"the_floor_takes_the_gear_all_the_way_round", theFloorTakesTheGear},
    {"the_deck_crew_flies_the_open_ring", theDeckCrewFliesTheOpenRing},
    {"the_crew_takes_off_from_anywhere", takesOffFromAnywhere},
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
