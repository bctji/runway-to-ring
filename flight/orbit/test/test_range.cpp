// The Range (orbit_range.h): the same land in every build, one surface with no steps or holes in it, the plain round it as it was; the Way through
// it as wide and as deep as it is told to be, and flown by a hand that can, with nobody holding it; and with the guard on nobody ends in it,
// flown at it, thrown about in it, slowly or fast. MIT.
//
// TEST: the_same_land_in_every_build
// TEST: made_between_frames
// TEST: one_surface
// TEST: nothing_stands_untold
// TEST: the_plain_round_it
// TEST: the_way_is_as_told
// TEST: where_a_flight_begins
// TEST: the_way_flown_by_hand
// TEST: it_is_solid
// TEST: not_into_a_mountain
// TEST: thrown_about_in_it
// TEST: no_landing_on_a_mountainside
// TEST: what_is_built
// TEST: under_the_bridge
// TEST: thrown_about_at_the_bridge
// TEST: nerve_at_what_is_built
// TEST: the_wind_among_them
// TEST: a_flight_there_replays

#include "../core/orbit_core.h"
#include "../core/orbit_guard.h"
#include "../core/orbit_nerve.h"
#include "../core/orbit_range.h"
#include "../core/orbit_scene.h"
#include "../core/orbit_tv.h"
#include "../core/orbit_wind.h"
#include "../core/internal.h"
#include "../core/range.h"
#include "../core/range_way.h"

#include <algorithm>
#include <chrono>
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

using oc::D2R;
using oc::State;
using oc::V3;

const double LAT = 32.91569901, LON = -97.02600098, HDG = 180.3;

// Never two draws among one call's arguments, nor either side of one operator: their order there is the compiler's own, and the
// native build and WebAssembly flew different tries. Where there were, they are drawn one at a time (a9 before a1: last argument
// first, as the native build drew them, so that its tries are the ones it always flew).
struct Dice {
    unsigned long long a;
    explicit Dice(unsigned long long n) : a(n * 0x9E3779B97F4A7C15ull + 1) {}
    double u() { a ^= a >> 12; a ^= a << 25; a ^= a >> 27; return (double)((a * 0x2545F4914F6CDD1Dull) >> 11) / 9007199254740992.0; }
    double operator()(double p, double q) { return p + (q - p) * u(); }
    double stop() { const double x = u(); return x < 0.33 ? -1 : x < 0.66 ? 0 : 1; }
};

const double* way(int i) { const int n = oc_range_way_out_len() / OC_WAY_FIELDS; return oc_range_way_out() + ((i % n + n) % n) * OC_WAY_FIELDS; }
int ways() { return oc_range_way_out_len() / OC_WAY_FIELDS; }

unsigned hashOf(const void* p, size_t n, unsigned h = 2166136261u) {
    const unsigned char* b = static_cast<const unsigned char*>(p);
    for (size_t i = 0; i < n; ++i) { h ^= b[i]; h *= 16777619u; }
    return h;
}

// The outermost points of the craft's drawing, as deck.cpp has them.
const V3 HARD[] = {{18, 0, 0}, {15.5, 0, 0.5}, {10.6, 0, -1.7}, {9, 0, 1.25}, {0, 0, 1.25}, {-12, 0, 1.25}, {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05},
                   {-14, -9, 0.6}, {-14, 9, 0.6}, {-2.3, -4.5, 0.6}, {-2.3, 4.5, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}};
V3 fixed(V3 x, double t) { const double c = std::cos(oc::WE * t), n = std::sin(oc::WE * t); return {c * x.x + n * x.y, -n * x.x + c * x.y, x.z}; }
double clear(const State& s) {   // m of the lowest of them over the ground under it
    double least = 1e9;
    for (const V3& h : HARD) { const V3 p = fixed(s.r + oc::rot(s.q, h), oc::timeOf(s)); least = std::fmin(least, oc::norm(p) - oc::RE - oc::rangeHeight(p)); }
    return least;
}

State fresh() {
    static State s;
    static bool have = false;
    if (!have) { oc_reset(LAT, LON, HDG); oc_fd(0); oc_auto(OC_AUTO_OFF); s = oc::g; have = true; }
    return s;
}
// In the air over a place of the Range's map, h m over the sphere, on a course by the map's own north.
void put(double x, double y, double h, double speed, double course, double path, double bank, double prop) {
    oc::g = fresh();
    oc::hands = oc::Controls{};
    State& s = oc::g;
    s.prop = prop;
    s.thr = 0.5;
    s.gear = 0;
    s.onGround = 0;
    s.w = {0, 0, 0};
    const double t = oc::timeOf(s), c0 = std::cos(oc::WE * t), n0 = std::sin(oc::WE * t);
    const auto turned = [&](V3 p) { return V3{c0 * p.x - n0 * p.y, n0 * p.x + c0 * p.y, p.z}; };
    const V3 up = turned(oc::rangePlace(x, y)), to = turned(oc::rangePlace(x + 100 * std::sin(course), y + 100 * std::cos(course)));
    const V3 ahead = oc::unit(to - up * oc::dot(to, up)), dir = ahead * std::cos(path) + up * std::sin(path);
    const V3 lift = oc::rotateAbout(up * std::cos(path) - ahead * std::sin(path), dir, bank), right = oc::cross(dir, lift);
    const double attack = std::fmin(0.2, oc::G0 * (oc::M_DRY + prop) / (0.6 * speed * speed * oc::S_REF * 2.4)), ca = std::cos(attack), sa = std::sin(attack);
    s.r = up * (oc::RE + h);
    s.v = oc::cross(V3{0, 0, oc::WE}, s.r) + dir * speed;
    s.q = oc::fromAxes(dir * ca + lift * sa, right, dir * sa - lift * ca);
}

// A hand that can: it looks along the Way as far as it goes in a few seconds, banks for the bend there and holds a height over the water.
struct Pilot {
    int at = 0;
    double over = 130, speed = 170, off = 0;
    void begin(double x, double y) { double best = 1e30; for (int i = 0; i < ways(); ++i) { const double d = std::hypot(way(i)[OC_WAY_X] - x, way(i)[OC_WAY_Y] - y); if (d < best) { best = d; at = i; } } }
    void flies() {
        const State& s = oc::g;
        const oc::Local L = oc::localOf(s);
        const double t = oc::timeOf(s);
        const V3 p = fixed(s.r, t);
        const oc::RangeMap m = oc::rangeMap(p);
        const auto away = [&](int i) { return std::hypot(way(i)[OC_WAY_X] - m.x, way(i)[OC_WAY_Y] - m.y); };
        for (int k = 0; k < 60 && away(at + 1) < away(at); ++k) at = (at + 1) % ways();
        off = away(at);
        const V3 vg = s.v - oc::cross(V3{0, 0, oc::WE}, s.r);
        const oc::RangeMap then = oc::rangeMap(p + fixed(vg, t) * 0.1);
        const double vx = (then.x - m.x) * 10, vy = (then.y - m.y) * 10, fast = std::fmax(60, std::hypot(vx, vy));
        // the line's own bend a moment on, for the craft takes that long to roll into it; and what brings it back to the line
        const double *a = way(at), *b = way(at + (int)(1.1 * fast / 25) - 3), *d = way(at + (int)(1.1 * fast / 25) + 3);
        const double bend = (b[OC_WAY_HX] * d[OC_WAY_HY] - b[OC_WAY_HY] * d[OC_WAY_HX]) / std::fmax(50, std::hypot(d[0] - b[0], d[1] - b[1]));
        const double left = -(m.x - a[0]) * a[OC_WAY_HY] + (m.y - a[1]) * a[OC_WAY_HX], drift = -vx * a[OC_WAY_HY] + vy * a[OC_WAY_HX];
        double turn = fast * fast * bend - oc::clampd(0.16 * left, -12, 12) - oc::clampd(0.62 * drift, -22, 22);   // m/s2 to the left
        if (off > 400) {   // on its way to the line yet: at a place of it well ahead
            const double* to = way(at + 60);
            const double tx = to[0] - m.x, ty = to[1] - m.y;
            turn = 2 * fast * (vx * ty - vy * tx) / (tx * tx + ty * ty);
        }
        const double bank = oc::clampd(-std::atan2(turn, oc::G0), -75 * D2R, 75 * D2R);
        oc::hands.roll = oc::clampd(4 * oc::wrap(bank - L.roll), -1, 1);
        // so high over the water, and over what it will be in the next seconds, climbing or sinking with it
        double rises = -1e9;
        for (double ahead : {0.0, 1.5, 3.0, 5.0}) { const double z = way(at + (int)(ahead * fast / 25))[OC_WAY_Z]; rises = std::fmax(rises, (z + over - L.alt) / (ahead + 1.6)); }
        rises = oc::clampd(rises, -0.2 * fast, 0.35 * fast);
        const double lift = (oc::G0 + oc::clampd(1.0 * (rises - L.vs), -7, 16)) / std::fmax(0.25, std::cos(L.roll)), qS = L.qbar * oc::S_REF, need = (oc::M_DRY + s.prop) * oc::clampd(lift, 0, 72);
        double lo = -4 * D2R, hi = 28 * D2R, cl, cd;
        for (int i = 0; i < 22; ++i) { const double x = (lo + hi) / 2; oc::liftDrag(x, L.mach, &cl, &cd); (qS * cl < need ? lo : hi) = x; }
        const double nose = std::asin(oc::clampd(L.vs / std::fmax(L.tas, 1), -1, 1)) + (lo + hi) / 2 * std::cos(L.roll);
        oc::hands.pitch = oc::clampd(5 * (nose - L.pitch), -1, 1);
        oc::hands.throttle = oc::clampd(0.35 + 0.05 * (speed - L.tas) + 1.2 * rises / fast, 0, 1);
    }
};

// A child at the keys: something else every so often.
struct Child {
    double next = 0;
    void plays(Dice& d, double t) {
        if (t < next) return;
        next = t + d(0.1, 2.5);
        oc::Controls& h = oc::hands;
        h.pitch = d.u() < 0.35 ? -1 : d.stop();
        h.roll = d.u() < 0.5 ? 0 : d.stop();
        h.yaw = d.u() < 0.8 ? 0 : d.stop();
        if (d.u() < 0.5) h.throttle = d.u();
        if (d.u() < 0.03) oc_tv(!oc::g.tv.on);
    }
};

struct Tally {
    int flights = 0, crashed = 0, taken = 0;
    double ground = 1e9, minutes = 0, held = 0, longest = 0, cost = 0, dearest = 0;
    long long steps = 0;
};
template <class Hand>
void fly(Tally& f, double secs, Hand hand) {
    State& s = oc::g;
    double held = 0;
    const int before = s.guard.saves;
    for (int k = 0; k < secs * 50 && !s.crashed; ++k) {
        hand(k * OC_DT);
        const auto a = std::chrono::steady_clock::now();
        oc::stepOnce(s);
        const double ms = 1e3 * std::chrono::duration<double>(std::chrono::steady_clock::now() - a).count();
        f.cost += ms;
        f.dearest = std::fmax(f.dearest, ms);
        ++f.steps;
        f.ground = std::fmin(f.ground, clear(s));
        held = s.guard.flying ? held + OC_DT : 0;
        f.longest = std::fmax(f.longest, held);
        f.held += s.guard.flying ? OC_DT / 60 : 0;
        f.minutes += OC_DT / 60;
    }
    ++f.flights;
    f.crashed += s.crashed != 0;
    f.taken += s.guard.saves > before;
}
void say(const char* what, const Tally& f) {
    std::printf("  %s: %d flights, %.0f minutes: %d crashed, %.2f m over the ground at the least; taken in %d, held %.0f %% of the time, %.1f s at the longest; a step %.2f ms on the mean, %.1f at the most\n", what,
                f.flights, f.minutes, f.crashed, f.ground, f.taken, 100 * f.held / std::fmax(1e-9, f.minutes), f.longest, f.cost / std::fmax(1.0, (double)f.steps), f.dearest);
}
bool canBeSaved() {   // whether there was a way out where a flight was begun
    if (clear(oc::g) < 12) return false;
    State s = oc::g;
    s.guard.on = 1;
    return oc::guardLook(s) > 6;
}

// ---- the land ------------------------------------------------------------------------------------------------------

const unsigned LAND = 0xb6bfe2fdu, NET = 0x71b6610cu;   // the table's hash and the net's: written down from this build, and every other must have them

void theSameLand() {
    const auto began = std::chrono::steady_clock::now();
    const short* t = oc_range_table();
    const double ms = 1e3 * std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count();
    int top = 0;
    size_t at = 0;
    const size_t all = (size_t)OC_RANGE_TABLE * OC_RANGE_TABLE;
    for (size_t k = 0; k < all; ++k) if (t[k] > top) { top = t[k]; at = k; }
    const unsigned land = hashOf(t, all * sizeof(short));
    unsigned net = 2166136261u;
    for (int k = 0; k < 400; ++k) { Dice d(9000 + k); const int i = (int)d(110, 400), j = (int)d(110, 400); net = hashOf(oc_range_tile(i, j), sizeof(float) * OC_RANGE_TOLD * (OC_RANGE_TILE + 1) * (OC_RANGE_TILE + 1), net); }
    std::printf("  unpacked in %.0f ms; its top %.0f m, at %.0f, %.0f; the table %08x, the net %08x\n", ms, top / (double)OC_RANGE_UNITS, ((double)(at % OC_RANGE_TABLE) - OC_RANGE_TABLE / 2) * 32, ((double)(at / OC_RANGE_TABLE) - OC_RANGE_TABLE / 2) * 32, land, net);
    CHECK(top > 2900 * OC_RANGE_UNITS && top < OC_RANGE_TOP_M * OC_RANGE_UNITS, "%.0f m", top / (double)OC_RANGE_UNITS);
    CHECK(land == LAND && net == NET, "another land than was written down: %08x %08x", land, net);
    // the middle's axes are written out; they are the latitude's and the longitude's
    const V3 p = oc::rangePlace(0, 0);
    CHECK(std::fabs(std::asin(p.z) / D2R - OC_RANGE_LAT) < 1e-12 && std::fabs(std::atan2(p.y, p.x) / D2R - OC_RANGE_LON) < 1e-12, "the middle is not where the header has it");
    Dice d(5);
    for (int k = 0; k < 2000; ++k) {
        const double x = d(-30000, 30000), y = d(-30000, 30000);
        const V3 q = oc::rangePlace(x, y);
        const oc::RangeMap m = oc::rangeMap(q * d(6.3e6, 6.4e6));
        CHECK(std::fabs(m.x - x) < 1e-5 && std::fabs(m.y - y) < 1e-5 && std::fabs(oc::norm(q) - 1) < 1e-12, "%.6f, %.6f there and back is %.6f, %.6f", x, y, m.x, m.y);
    }
}

// Made in lots, as a picture has them made between its frames, it is the same land; and no lot is a long one.
void madeBetweenFrames() {
    int lots = 0;
    double longest = 0, all = 0;
    for (bool done = false; !done; ++lots) {
        const auto began = std::chrono::steady_clock::now();
        done = oc_range_ready() != 0;
        const double ms = 1e3 * std::chrono::duration<double>(std::chrono::steady_clock::now() - began).count();
        longest = std::fmax(longest, ms);
        all += ms;
    }
    std::printf("  %d lots, the longest %.1f ms, all of them %.0f\n", lots, longest, all);
    CHECK(lots == 1 || (lots > 60 && longest < 40), "%d lots, the longest %.1f ms", lots, longest);   // (one, if another test has made it before)
    CHECK(hashOf(oc_range_table(), (size_t)OC_RANGE_TABLE * OC_RANGE_TABLE * sizeof(short)) == LAND, "another land than all at once");
}

void oneSurface() {
    Dice d(77);
    // the ground is the net's own triangles, whether its piece is kept or not
    double off = 0;
    for (int k = 0; k < 60000; ++k) {
        const double x = d(-29000, 29000), y = d(-29000, 29000), u = (x + OC_RANGE_OUT_M) / OC_RANGE_NET_M, v = (y + OC_RANGE_OUT_M) / OC_RANGE_NET_M;
        if (std::hypot(x, y) > 30900) continue;
        const double had = oc::rangeGround(x, y);
        const int i = (int)u, j = (int)v;
        const int T = OC_RANGE_TOLD;
        const float* h = oc_range_tile(i / OC_RANGE_TILE, j / OC_RANGE_TILE) + T * ((j % OC_RANGE_TILE) * (OC_RANGE_TILE + 1) + i % OC_RANGE_TILE);
        const double s = u - i, t = v - j, sw = h[0], se = h[T], nw = h[T * (OC_RANGE_TILE + 1)], ne = h[T * (OC_RANGE_TILE + 1) + T];
        const double is = s >= t ? sw + (se - sw) * s + (ne - se) * t : sw + (nw - sw) * t + (ne - nw) * s;
        off = std::fmax(off, std::fabs(is - had));
        CHECK(oc::rangeGround(x, y) == had, "the piece kept has another ground than the place alone: %.6f, %.6f", oc::rangeGround(x, y), had);
        const V3 p = oc::rangePlace(x, y) * (oc::RE + d(0, 5000));
        CHECK(std::fabs(oc::rangeHeight(p) - had) < 1e-3, "%.4f by the place and %.4f by the map", oc::rangeHeight(p), had);
        const double la = std::asin(p.z / oc::norm(p)) / D2R, lo = std::atan2(p.y, p.x) / D2R;
        CHECK(std::fabs(oc_range_height(la, lo) - had) < 1e-3, "%.4f by latitude and longitude, %.4f", oc_range_height(la, lo), had);
    }
    CHECK(off < 1e-9, "%.2e m off the triangles", off);
    // and has no steps: along a hundred straight lines, a decimetre at a time
    double steepest = 0, high = 0;
    for (int k = 0; k < 100; ++k) {
        const double x = d(-20000, 20000), y = d(-20000, 20000), a = d(0, 6.2832);
        double was = oc::rangeGround(x, y);
        for (int n = 1; n < 6000; ++n) {
            const double h = oc::rangeGround(x + 0.1 * n * std::cos(a), y + 0.1 * n * std::sin(a));
            steepest = std::fmax(steepest, std::fabs(h - was) / 0.1);
            high = std::fmax(high, h);
            was = h;
        }
    }
    // and none where it ends in the plain: all round it, and thick about the mouth of the valley, whose floor is the widest thing there
    double last = 0;
    for (int k = 0; k < 160; ++k) {
        const double a = k < 60 ? 6.2832 * k / 60 : -0.7785 + (k - 110) * 0.0025, c = std::cos(a), s = std::sin(a);
        double was = oc::rangeGround(29000 * c, 29000 * s);
        for (double r = 29000.5; r < 31400; r += 0.5) { const double h = oc::rangeGround(r * c, r * s); last = std::fmax(last, std::fabs(h - was) / 0.5); was = h; }
    }
    std::printf("  60 km of it walked in decimetres: never steeper than %.1f to 1, up to %.0f m high; and out over its edge, %.2f to 1\n", steepest, high, last);
    CHECK(last < 1.5, "a step where it ends: %.1f to 1", last);
    CHECK(steepest < 25, "a step in it: %.1f to 1", steepest);
}

// What the guard asks (skyline.h, groundHighest): whether anything between two places stands over a height. It is told from the coarse table where that
// is enough: so no ground may stand higher over the table than that allows for.
void nothingStandsUntold() {
    Dice d(21);
    int asked = 0, untold = 0;
    double most = 0, over = -1e9;
    const short* t = oc_range_table();
    for (int k = 0; k < 24000; ++k) {
        const double x = d(-24000, 24000), y = d(-24000, 24000), a = d(0, 6.2832), far = d(20, 120), x1 = x + far * std::cos(a), y1 = y + far * std::sin(a);
        const int n = 1 + (int)(far / 14);
        double high = 0;   // at the very places the core's own look has, so that only what it takes from the table can differ
        for (int i = 0; i <= n; ++i) high = std::fmax(high, oc::rangeGround(x + (x1 - x) * i / n, y + (y1 - y) * i / n));
        if (high < 60) continue;
        ++asked;
        const double told = oc::rangeHighest(oc::rangePlace(x, y), oc::rangePlace(x1, y1), high - 0.05);
        untold += told <= high - 0.05;
        most = std::fmax(most, high);
        // and how far a piece of the net stands over the highest of the table's places about it
        const int i = (int)((x + OC_RANGE_OUT_M) / 128), j = (int)((y + OC_RANGE_OUT_M) / 128);
        int tall = 0;
        for (int q = -1; q <= 5; ++q) for (int p = -1; p <= 5; ++p) tall = std::max(tall, (int)t[(j * 4 + q) * OC_RANGE_TABLE + i * 4 + p]);
        const float* h = oc_range_tile(i, j);
        for (int c = 0; c < (OC_RANGE_TILE + 1) * (OC_RANGE_TILE + 1); ++c) over = std::fmax(over, h[c * OC_RANGE_TOLD] - tall / (double)OC_RANGE_UNITS);
    }
    std::printf("  asked %d times whether something stands there, up to %.0f m: told of nothing %d times; the ground is up to %.1f m over the table's highest about it\n", asked, most, untold, over);
    CHECK(asked > 10000 && untold == 0, "%d of %d", untold, asked);
    CHECK(over < 25, "%.1f m", over);
}

void thePlainRoundIt() {
    CHECK(!oc::rangeNear(oc::rangePlace(0, 0) * -oc::RE, 1000), "the other side of the Earth is near it");
    const V3 dallas = oc::unit(V3{std::cos(LAT * D2R) * std::cos(LON * D2R), std::cos(LAT * D2R) * std::sin(LON * D2R), std::sin(LAT * D2R)});
    std::printf("  17C is %.0f km from its middle\n", oc::RE * std::acos(oc::dot(dallas, oc::rangePlace(0, 0))) / 1000);
    CHECK(!oc::rangeNear(dallas * oc::RE, 800000) && oc::rangeNear(dallas * oc::RE, 930000), "17C is not where it was");
    Dice d(3);
    for (int k = 0; k < 4000; ++k) {
        const double a = d(0, 6.2832), r = d(31000, 200000), x = r * std::cos(a), y = r * std::sin(a), h = d(0, 12000);
        const V3 p = oc::rangePlace(x, y) * (oc::RE + h);
        CHECK(oc::rangeHeight(p) == 0, "%.2f m high %.0f m from the middle", oc::rangeHeight(p), r);
        CHECK(oc::rangeNear(p, r - 30900) && !oc::rangeNear(p, r / 1.02 - 32500), "near or not near, %.0f m from the middle", r);
    }
    double most = 0;   // it comes down to the plain, and is not cut off
    for (int k = 0; k < 2000; ++k) { const double a = 6.2832 * k / 2000; most = std::fmax(most, oc::rangeGround(30900 * std::cos(a), 30900 * std::sin(a))); }
    CHECK(most < 3, "%.1f m high at its edge", most);
}

void theWayIsAsTold() {
    const int n = ways();
    double narrowest = 1e9, deepest = 0, high = 0, low = 1e9, steep = 0, gorge = 0, lip = 0, drop = 0;
    int falls = 0;
    for (int i = 0; i < n; ++i) { const double *a = way(i), *b = way(i + 1); if (b[2] - a[2] > 40) { ++falls; lip = b[OC_WAY_ALONG]; drop = b[2] - a[2]; } }
    CHECK(falls == 1 && lip > 22000 && lip < 25000 && drop > 70 && drop < 90, "%d falls, the last of %.0f m at %.1f km", falls, drop, lip / 1000);
    for (int i = 0; i < n; ++i) {
        const double *a = way(i), *b = way(i + 1), hx = a[OC_WAY_HX], hy = a[OC_WAY_HY], gap = std::hypot(b[0] - a[0], b[1] - a[1]);
        CHECK(gap > (i == n - 1 ? 0 : 5) && gap < 40, "place %d is %.1f m from the next", i, gap);
        CHECK(std::fabs(std::hypot(hx, hy) - 1) < 1e-9, "its way there is no unit");
        if (b[2] - a[2] < 40) steep = std::fmax(steep, std::fabs(b[2] - a[2]) / gap);
        high = std::fmax(high, a[2]);
        low = std::fmin(low, a[2]);
        const oc::Bed bed = oc::bedAt(a[OC_WAY_ALONG], a[OC_WAY_FLOOR], 0);
        const bool dry = bed.half <= 0 || std::fabs(bed.aside) > bed.half + 6;   // there is no river, or it has wandered off
        CHECK(std::fabs(oc::rangeGround(a[0], a[1]) - a[OC_WAY_Z]) < (dry ? 9 : 3), "place %d: %.1f m where the %s is at %.1f", i, oc::rangeGround(a[0], a[1]), dry ? "ground" : "water", a[OC_WAY_Z]);
        // to either side: open for as far as it says, 30 m over the water; and in the gorge, walls
        double open = 1e9, walls = 1e9;
        for (int side : {-1, 1}) {
            double far = 0, tall = 0;
            for (; far < 3000 && oc::rangeGround(a[0] - side * hy * far, a[1] + side * hx * far) < a[OC_WAY_Z] + 30; far += 4) {}
            for (double d = far; d < 700; d += 8) tall = std::fmax(tall, oc::rangeGround(a[0] - side * hy * d, a[1] + side * hx * d) - a[OC_WAY_Z]);
            open = std::fmin(open, far);
            walls = std::fmin(walls, tall);
        }
        // (under the falls between the arms of their horseshoe, which is a parabola: core/range.cpp)
        const double arms = lip - a[OC_WAY_ALONG], told = 0.72 * a[OC_WAY_FLOOR], asks = arms > 0 && arms < 400 ? std::fmin(told, std::sqrt(190 * arms) - 12) : told;
        CHECK(open > asks, "%.1f km along, open %.0f m to the side and not %.0f", a[OC_WAY_ALONG] / 1000, open, asks);
        if (a[OC_WAY_RIM] > 550) { narrowest = std::fmin(narrowest, open); deepest = std::fmax(deepest, walls); gorge += gap; CHECK(walls > 380, "%.1f km along the gorge is %.0f m deep", a[OC_WAY_ALONG] / 1000, walls); }
    }
    std::printf("  %.1f km round, from %.0f to %.0f m, %.2f to 1 at the steepest, but for falls of %.0f m %.1f km along; %.1f km of gorge, open %.0f m to either side at the least, %.0f m deep at the most\n", way(n - 1)[OC_WAY_ALONG] / 1000, low, high, steep, drop, lip / 1000, gorge / 1000, narrowest, deepest);
    CHECK(way(n - 1)[OC_WAY_ALONG] > 45000 && way(n - 1)[OC_WAY_ALONG] < 65000, "%.0f m round", way(n - 1)[OC_WAY_ALONG]);
    CHECK(gorge > 5000 && narrowest < 170 && deepest > 550, "%.0f m of gorge, %.0f m, %.0f m", gorge, narrowest, deepest);
    CHECK(high > 2000 && steep < 0.6, "%.0f m high, %.2f to 1", high, steep);
}

// ---- flown ---------------------------------------------------------------------------------------------------------

void whereAFlightBegins() {
    oc_reset(LAT, LON, HDG);
    CHECK(oc_scene(OC_SCENE_RANGE) == 1, "not there");
    const double* o = oc_out();
    const State& s = oc::g;
    const oc::RangeMap m = oc::rangeMap(fixed(s.r, oc::timeOf(s)));
    const double over = o[OC_ALT] - oc::rangeGround(m.x, m.y);
    std::printf("  at %.0f, %.0f on its map, %.1f m over the ground, %.1f m/s, heading %.0f\n", m.x, m.y, over, o[OC_TAS], o[OC_HDG_DEG]);
    CHECK(std::fabs(over - 200) < 1 && std::fabs(o[OC_TAS] - 200) < 0.1 && std::fabs(o[OC_VS]) < 0.1 && std::fabs(o[OC_ROLL_DEG]) < 0.2, "%.1f m, %.1f m/s, %.2f m/s up", over, o[OC_TAS], o[OC_VS]);
    CHECK(o[OC_AUTO] == OC_AUTO_OFF && o[OC_GEAR] == 0 && !s.crashed && o[OC_FD_ON] == 0, "not the player's to fly");
    const double alt = o[OC_ALT];
    oc_step(500);
    CHECK(!s.crashed && std::fabs(o[OC_ALT] - alt) < 1 && std::fabs(o[OC_TAS] - 200) < 1, "hands off for ten seconds: %.1f m, %.1f m/s", o[OC_ALT] - alt, o[OC_TAS]);
}

void theWayFlownByHand() {
    for (int on = 0; on < 2; ++on)
        for (double speed : {150.0, 165.0}) {
            Tally f;
            oc_reset(LAT, LON, HDG);
            oc_scene(OC_SCENE_RANGE);
            oc_guard(on);
            Pilot p;
            p.speed = speed;
            p.begin(way(0)[0], way(0)[1]);
            double widest = 0, round = 0;
            int was = p.at;
            fly(f, 58900 / speed + 60, [&](double) {
                p.flies();
                if (p.at != was) { round += ((p.at - was + ways()) % ways()) * 25.0; was = p.at; }
                if (way(p.at)[OC_WAY_RIM] > 550) widest = std::fmax(widest, p.off);
            });
            std::printf("  at %.0f m/s, the guard %s: ", speed, on ? "on" : "off");
            say("round the Way", f);
            std::printf("    %.1f km of it, %.0f m off its line in the gorge at the most, the guard had it %d times\n", round / 1000, widest, oc::g.guard.saves);
            CHECK(f.crashed == 0 && round > 58000, "crashed %d after %.1f km", f.crashed, round / 1000);
            if (on) CHECK(oc::g.guard.saves <= 3, "a hand that flies it well is taken %d times", oc::g.guard.saves);
        }
}

void itIsSolid() {
    Dice d(11);
    int in = 0, over = 0, n = 0;
    for (int k = 0; k < 60; ++k) {
        const double x = d(-15000, 15000), y = d(-15000, 15000), h = oc::rangeGround(x, y), course = d(0, 6.28);
        if (h < 100) continue;
        ++n;
        put(x, y, h - 6, 100, course, 0, 0, 9000);
        oc_step(1);
        in += oc::g.crashed != 0;
        double top = 0;   // as high as the ground within a wing's length
        for (int a = 0; a < 40; ++a) for (int r = 0; r <= 24; r += 4) top = std::fmax(top, oc::rangeGround(x + r * std::cos(a * 0.157), y + r * std::sin(a * 0.157)));
        put(x, y, top + 9, 100, course, 0, 0, 9000);
        oc_step(1);
        over += !oc::g.crashed;
    }
    std::printf("  of %d places: six metres under the ground a wreck %d, over it none %d\n", n, in, over);
    CHECK(n > 40 && in == n && over == n, "%d and %d of %d", in, over, n);
}

void notIntoAMountain() {
    for (int on = 0; on < 2; ++on) {
        Tally f;
        for (int i = 0; f.flights < (on ? 40 : 24) && i < 200; ++i) {   // straight and level at whatever is ahead
            Dice d(300 + i);
            const double x = d(-14000, 14000), y = d(-14000, 14000), speed = d(80, 420);
            const double over = d(100, 500), course = d(0, 6.2832);   // one after another: which argument of a call is worked out first is each compiler's own
            put(x, y, oc::rangeGround(x, y) + over, speed, course, 0, 0, d(3000, 30000));
            if (!canBeSaved()) continue;
            oc_guard(on);
            const int was = f.crashed;
            fly(f, 20, [&](double) { const oc::Local L = oc::localOf(oc::g); oc::hands.roll = oc::clampd(-L.roll * 3, -1, 1); oc::hands.pitch = i % 3 ? 0 : -0.3; oc::hands.throttle = 0.6; });
            if (on && f.crashed > was) std::printf("  flight %d crashed at %.1f s, hopeless %d\n", i, oc::timeOf(oc::g), oc::g.guard.hopeless);
        }
        say(on ? "flown at the mountains, with the guard" : "flown at the mountains, without", f);
        if (on) CHECK(f.crashed == 0 && f.ground > 0, "%d crashed, %.2f m", f.crashed, f.ground);
        else CHECK(f.crashed >= 12, "only %d of %d hit one: the test asks nothing", f.crashed, f.flights);
    }
}

void thrownAboutInIt() {
    for (int on = 0; on < 2; ++on) {
        Tally f;
        for (int i = 0; f.flights < (on ? 40 : 20) && i < 200; ++i) {   // in the gorge and the valleys, and everywhere
            Dice d(700 + i);
            const double* w = way((int)(d.u() * ways()));
            const bool within = i % 2;
            const double x = within ? w[0] : d(-15000, 15000), y = within ? w[1] : d(-15000, 15000);
            const double over = d(60, 500), speed = d(80, 330), course = d(0, 6.2832);
            put(x, y, oc::rangeGround(x, y) + over, speed, course, 0, 0, d(2000, 30000));
            if (i % 5 == 0) oc_tv(1);
            if (!canBeSaved()) continue;
            oc_guard(on);
            Child child;
            const int was = f.crashed;
            fly(f, 25, [&](double at) { child.plays(d, at); });
            if (on && f.crashed > was) std::printf("  flight %d crashed at %.1f s, hopeless %d\n", i, oc::timeOf(oc::g), oc::g.guard.hopeless);
        }
        say(on ? "a child at the keys, with the guard" : "a child at the keys, without", f);
        if (on) CHECK(f.crashed == 0 && f.ground > 0, "%d crashed, %.2f m", f.crashed, f.ground);
        else CHECK(f.crashed >= 8, "only %d of %d crashed: the test asks nothing", f.crashed, f.flights);
    }
}

// With the wheels down and slow, a craft is landing, and the guard lets it down: onto ground that is fit for it. Among mountains hardly any is, and what
// it let the craft down onto was a slope, a wall or a roof (13 of 431 flights of an attack with the wheels down in one in five, 2026-12-25). Here every
// one has them down, comes in at a landing's speed, and is held down or thrown about.
void noLandingOnAMountainside() {
    Tally f;
    for (int i = 0; f.flights < 60 && i < 400; ++i) {
        Dice d(4100 + i);
        const double* w = way((int)(d.u() * ways()));
        const bool within = i % 2;
        const double x = within ? w[0] : d(-15000, 15000), y = within ? w[1] : d(-15000, 15000);
        const double over = d(40, 300), speed = d(60, 140), course = d(0, 6.2832);
        put(x, y, oc::rangeGround(x, y) + over, speed, course, -0.05, 0, d(2000, 30000));
        oc::g.gear = 1;
        if (!canBeSaved()) continue;
        oc_guard(1);
        Child child;
        const int was = f.crashed;
        fly(f, 30, [&](double at) {
            if (i % 3) child.plays(d, at); else { oc::hands.pitch = -1; oc::hands.roll = 0; oc::hands.throttle = 0.2; }
            oc::hands.gearDown = 1;
        });
        if (f.crashed > was) std::printf("  flight %d crashed at %.1f s, hopeless %d\n", i, oc::timeOf(oc::g), oc::g.guard.hopeless);
    }
    say("wheels down among the mountains, with the guard", f);
    CHECK(f.flights >= 40 && f.crashed == 0, "%d of %d crashed", f.crashed, f.flights);
}

// ---- what is built there -------------------------------------------------------------------------------------------

const double* box(int i) { return oc_range_built_out() + i * OC_BUILT_FIELDS; }
int boxes() { return oc_range_built_out_len() / OC_BUILT_FIELDS; }

void whatIsBuilt() {
    int count[OC_BUILT_REFUGE + 1] = {}, in = 0, over = 0, asks[2] = {};
    for (int i = 0; i < boxes(); ++i) {
        const double *b = box(i), hx = b[OC_BUILT_HX], hy = b[OC_BUILT_HY];
        const int kind = (int)b[OC_BUILT_KIND];
        ++count[kind];
        CHECK(std::fabs(std::hypot(hx, hy) - 1) < 1e-3 && b[OC_BUILT_TOP] > b[OC_BUILT_LOW] + 1, "box %d is none", i);
        double low = 1e9, high = -1e9;
        for (double p = -0.5; p < 0.51; p += 0.25) for (double q = -0.5; q < 0.51; q += 0.25) { const double h = oc::rangeGround(b[0] + hx * p * b[OC_BUILT_LONG] + hy * q * b[OC_BUILT_WIDE], b[1] + hy * p * b[OC_BUILT_LONG] - hx * q * b[OC_BUILT_WIDE]); low = std::fmin(low, h); high = std::fmax(high, h); }
        if ((kind >= OC_BUILT_HOUSE && kind <= OC_BUILT_SPIRE) || kind >= OC_BUILT_HUT) CHECK(b[OC_BUILT_LOW] < low - 0.4 && b[OC_BUILT_TOP] > high + 5, "box %d, kind %d, from %.1f to %.1f on ground from %.1f to %.1f", i, kind, b[OC_BUILT_LOW], b[OC_BUILT_TOP], low, high);
        if (kind == OC_BUILT_BOAT || kind == OC_BUILT_STAGE) CHECK(low >= 699.9 && low < 700.1, "box %d is not at the lake: %.1f m", i, low);
        if (kind == OC_BUILT_DECK) for (int end : {-1, 1}) CHECK(oc::rangeGround(b[0] + end * hx * b[OC_BUILT_LONG] / 2, b[1] + end * hy * b[OC_BUILT_LONG] / 2) > b[OC_BUILT_TOP] + 6, "the bridge ends in the air");
        // flown into it is a wreck, and close over it none
        for (int k = 0; k < (kind == OC_BUILT_ARCH || kind == OC_BUILT_COLUMN || kind == OC_BUILT_TOWER ? 1 : 2); ++k) {   // (over a piece of the arch stands the next)
            put(b[0], b[1], k ? b[OC_BUILT_TOP] + 9 : (b[OC_BUILT_LOW] + b[OC_BUILT_TOP]) / 2 + (kind == OC_BUILT_BOAT ? 1 : 0), 90, std::atan2(hx, hy), 0, 0, 9000);
            oc_step(1);
            (k ? over : in) += k ? !oc::g.crashed : oc::g.crashed != 0;
            asks[k] += 1;
        }
    }
    std::printf("  %d boxes: a bridge of %d pieces, %d houses, %d barns; in one a wreck %d of %d, close over it none %d of %d\n", boxes(), count[OC_BUILT_DECK] + count[OC_BUILT_ARCH] + count[OC_BUILT_COLUMN], count[OC_BUILT_HOUSE], count[OC_BUILT_BARN], in, asks[0], over, asks[1]);
    CHECK(count[OC_BUILT_DECK] == 1 && count[OC_BUILT_ARCH] > 20 && count[OC_BUILT_HOUSE] > 18 && count[OC_BUILT_CHURCH] == 1 && count[OC_BUILT_HUT] == 1 && count[OC_BUILT_REFUGE] == 1, "something is missing");
    CHECK(in == asks[0] && over >= asks[1] - 3 && asks[1] > 40, "%d of %d, %d of %d", in, asks[0], over, asks[1]);   // (a neighbour's roof or the spire may be in the way)
    // and there is room under the bridge
    double least = 1e9;
    for (int i = 0; i < boxes(); ++i) if (box(i)[OC_BUILT_KIND] == OC_BUILT_DECK || box(i)[OC_BUILT_KIND] == OC_BUILT_ARCH) { double off = 1e9, z = 0; for (int k = 0; k < ways(); ++k) { const double d = std::hypot(way(k)[0] - box(i)[0], way(k)[1] - box(i)[1]); if (d < off) { off = d; z = way(k)[2]; } } if (off < 60) least = std::fmin(least, box(i)[OC_BUILT_LOW] - z); }
    std::printf("  the arch hangs %.0f m over the water at the least within 60 m of the Way\n", least);
    CHECK(least > 170, "%.0f m", least);
}

// Under it by hand, as low and as high as one likes, and the guard has no word to say.
void underTheBridge() {
    for (double over : {60.0, 110.0, 150.0}) {
        for (double speed : {140.0, 165.0}) {
            int from = 0;
            while (way(from)[OC_WAY_ALONG] < 9500) ++from;
            const double* w = way(from);
            put(w[0], w[1], w[2] + over, speed, std::atan2(w[OC_WAY_HX], w[OC_WAY_HY]), 0, 0, 9000);
            oc_guard(1);
            Pilot p;
            p.over = over;
            p.speed = speed;
            p.begin(w[0], w[1]);
            Tally f;
            bool under = false;
            fly(f, 3300 / speed, [&](double) { p.flies(); const oc::RangeMap m = oc::rangeMap(fixed(oc::g.r, oc::timeOf(oc::g))); under = under || (std::hypot(m.x - 8063, m.y - 5485) < 60 && oc::localOf(oc::g).alt < 570); });
            std::printf("  %.0f m over the water at %.0f m/s: ", over, speed);
            std::printf("%s, crashed %d, the guard had it %d times\n", under ? "under it" : "not under it", f.crashed, oc::g.guard.saves);
            CHECK(under && f.crashed == 0 && oc::g.guard.saves == 0, "under %d, crashed %d, taken %d", under, f.crashed, oc::g.guard.saves);
        }
    }
}

void thrownAboutAtTheBridge() {
    for (int on = 0; on < 2; ++on) {
        Tally f;
        for (int i = 0; f.flights < (on ? 40 : 16) && i < 200; ++i) {   // begun before it or behind it, over it or under it, toward it
            Dice d(1700 + i);
            const double* w = way((int)((i % 2 ? d(11200, 11800) : d(12250, 12700)) / 25));
            const double x = w[0] + d(-60, 60), y = w[1] + d(-60, 60), high = w[2] + d(50, 320), speed = d(80, 260), course = std::atan2(8063 - x, 5485 - y) + d(-0.4, 0.4);
            { const auto a8 = d(2000, 30000); const auto a7 = d(-1, 1); put(x, y, high, speed, course, 0, a7, a8); }
            if (i % 5 == 0) oc_tv(1);
            if (!canBeSaved()) continue;
            oc_guard(on);
            Child child;
            const int was = f.crashed;
            fly(f, 16, [&](double at) { child.plays(d, at); });
            if (on && f.crashed > was) std::printf("  flight %d crashed at %.1f s, hopeless %d\n", i, oc::timeOf(oc::g), oc::g.guard.hopeless);
        }
        say(on ? "a child at the keys by the bridge, with the guard" : "a child at the keys by the bridge, without", f);
        if (on) CHECK(f.crashed == 0, "%d crashed", f.crashed);
        else CHECK(f.crashed >= 6, "only %d of %d crashed: the test asks nothing", f.crashed, f.flights);
    }
}

// Nerve (orbit_nerve.h) at what is built: under the bridge is an act, called once however many pieces of arch and deck go by overhead, with the air there was
// over the craft's back; over its deck by a little is a roof, and not under anything; and low over the village's roofs each roof is one.
void nerveAtWhatIsBuilt() {
    const auto times = [](int act) { oc::nerveWriteOut(oc::g); return (int)oc_nerve_acts_out()[2 * act]; };   // (flown by stepOnce, which writes no readouts)
    const auto size = [](int act) { oc::nerveWriteOut(oc::g); return oc_nerve_acts_out()[2 * act + 1]; };
    const auto others = [&](int but, int and_) { int n = 0; for (int a = 1; a < OC_ACT_COUNT; ++a) if (a != but && a != and_ && a != OC_ACT_BRINK) n += times(a); return n; };
    for (double over : {60.0, 110.0, 150.0}) {
        int from = 0;
        while (way(from)[OC_WAY_ALONG] < 9500) ++from;
        const double* w = way(from);
        put(w[0], w[1], w[2] + over, 165, std::atan2(w[OC_WAY_HX], w[OC_WAY_HY]), 0, 0, 9000);
        oc_guard(1);
        oc_nerve(OC_NERVE_EARTH);
        Pilot p;
        p.over = over;
        p.speed = 165;
        p.begin(w[0], w[1]);
        Tally f;
        double high = 0;
        fly(f, 20, [&](double) { p.flies(); const oc::RangeMap m = oc::rangeMap(fixed(oc::g.r, oc::timeOf(oc::g))); if (std::hypot(m.x - 8063, m.y - 5485) < 12) high = oc::localOf(oc::g).alt; });
        const double air = 575.2 - high - 1.25;   // from the arch's underside at its crown to the craft's back
        std::printf("  under the bridge %.0f m over the water: UNDER IT %d times, %.0f m of air (%.0f by the arch's own height), nerve so far %.0f; other acts %d; the guard %d times\n", over, times(OC_ACT_UNDER), size(OC_ACT_UNDER), air, oc_nerve_out()[OC_NERVE_SUM] + oc_nerve_out()[OC_NERVE_BANK], others(OC_ACT_UNDER, 0), oc::g.guard.saves);
        CHECK(times(OC_ACT_UNDER) == 1 && std::fabs(size(OC_ACT_UNDER) - air) < 6 && others(OC_ACT_UNDER, 0) == 0 && oc::g.guard.saves == 0, "%d times, %.1f m against %.1f, %d others", times(OC_ACT_UNDER), size(OC_ACT_UNDER), air, others(OC_ACT_UNDER, 0));
    }
    // over its deck by a few metres, straight and level across it where the river goes under
    put(8063.5 - 500 * 0.6130, 5485.0 - 500 * 0.7901, 584.9 + 14, 165, std::atan2(0.6130, 0.7901), 0, 0, 9000);
    oc_nerve(OC_NERVE_EARTH);
    Tally f;
    fly(f, 6, [](double) { const oc::Local L = oc::localOf(oc::g); oc::hands.pitch = oc::clampd(-0.02 * L.vs, -0.3, 0.3); oc::hands.throttle = 0.5; });
    std::printf("  over the bridge: OVER A ROOF %d times, %.0f m over it; under it %d times; other acts %d\n", times(OC_ACT_ROOF), size(OC_ACT_ROOF), times(OC_ACT_UNDER), others(OC_ACT_ROOF, 0));
    CHECK(f.crashed == 0 && times(OC_ACT_ROOF) == 1 && size(OC_ACT_ROOF) > 3 && size(OC_ACT_ROOF) < OC_ACT_SHAVE_M && times(OC_ACT_UNDER) == 0 && others(OC_ACT_ROOF, 0) == 0, "%d roofs, %.1f m, under %d, others %d", times(OC_ACT_ROOF), size(OC_ACT_ROOF), times(OC_ACT_UNDER), others(OC_ACT_ROOF, 0));
    // and down the village's lane over its first row of roofs: a roof each, none twice, and no town gone through under its roofs
    put(-3892.4 + 300 * 0.640, 9145.2 + 300 * 0.768, 716.9 + 13, 120, std::atan2(-0.640, -0.768), 0, 0, 9000);
    oc_nerve(OC_NERVE_EARTH);
    Tally v;
    fly(v, 6, [](double) { const oc::Local L = oc::localOf(oc::g); oc::hands.pitch = oc::clampd(-0.02 * L.vs, -0.3, 0.3); oc::hands.throttle = 0.5; });
    std::printf("  over the village's roofs: OVER A ROOF %d times, %.0f m at the least; under %d, through town %d, other acts %d\n", times(OC_ACT_ROOF), size(OC_ACT_ROOF), times(OC_ACT_UNDER), times(OC_ACT_TOWN), others(OC_ACT_ROOF, OC_ACT_SHADOW));
    CHECK(v.crashed == 0 && times(OC_ACT_ROOF) >= 3 && times(OC_ACT_ROOF) <= 14 && times(OC_ACT_UNDER) == 0 && times(OC_ACT_TOWN) == 0, "%d roofs of the row's 14, under %d, town %d", times(OC_ACT_ROOF), times(OC_ACT_UNDER), times(OC_ACT_TOWN));
}

// A wind blows over the ridges and drops behind them; far over them, and beside them on the plain, it is the wind it was.
void theWindAmongThem() {
    oc_reset(LAT, LON, HDG);
    oc_wind(5, 1);
    Dice d(31);
    double windward = 0, lee = 0, crest = 0, crests = 0, valley = 0, valleys = 0, high = 0, most = 0;
    int up = 0, down = 0;
    const auto wind = [&](double x, double y, double h, double* mean) { const V3 p = oc::rangePlace(x, y); double gust[3]; oc_wind_at(std::asin(p.z) / D2R, std::atan2(p.y, p.x) / D2R, h, 100, mean, gust); };
    for (int k = 0; k < 6000; ++k) {
        const double x = d(-20000, 20000), y = d(-20000, 20000), g = oc::rangeGround(x, y);
        double m[3], over[3];
        wind(x, y, g + 120, m);
        wind(x, y, 8800, over);
        high = std::fmax(high, std::fabs(over[2]));
        most = std::fmax(most, std::fabs(m[2]));
        const double fast = std::hypot(m[0], m[1]), ex = m[0] / fast, ey = m[1] / fast, climbs = (oc::rangeGround(x + 300 * ex, y + 300 * ey) - oc::rangeGround(x - 300 * ex, y - 300 * ey)) / 600;
        if (climbs > 0.35) { windward += m[2]; ++up; }
        if (climbs < -0.35) { lee += m[2]; ++down; }
        double about = 0;
        for (int a = 0; a < 8; ++a) about += oc::rangeGround(x + 900 * std::cos(a * 0.785), y + 900 * std::sin(a * 0.785)) / 8;
        if (g > about + 250) { crest += fast; ++crests; }
        if (g < about - 250) { valley += fast; ++valleys; }
    }
    windward /= up; lee /= down; crest /= crests; valley /= valleys;
    std::printf("  a light day, 120 m over the ground: %.1f m/s up where it meets a slope, %.1f behind one, %.1f at the most; %.1f m/s over the crests and %.1f in the valleys; %.2f up or down at 8,800 m\n", windward, lee, most, crest, valley, high);
    CHECK(windward > 1.2 && lee < -1.2 && most < 25, "%.2f, %.2f, %.2f", windward, lee, most);
    CHECK(crest > 1.4 * valley && high < 0.05, "%.2f against %.2f, %.3f", crest, valley, high);
    double m[3], gust[3];
    const V3 p = oc::rangePlace(33000, 0);
    oc_wind_at(std::asin(p.z) / D2R, std::atan2(p.y, p.x) / D2R, 500, 100, m, gust);
    CHECK(m[2] == 0, "on the plain beside them it blows %.3f m/s upward", m[2]);
    oc_wind(5, 0);
}

void aFlightThereReplays() {
    unsigned first[2] = {0, 0};
    for (int again = 0; again < 2; ++again) {
        oc_reset(LAT, LON, HDG);
        if (again) { put(100, 200, 3400, 200, 1, -0.4, 0.3, 9000); oc_step(200); oc_scene(OC_SCENE_FINAL); oc_step(77); }   // other ground looked at in between
        oc_scene(OC_SCENE_RANGE);
        oc_guard(1);
        Dice d(4);
        Child child;
        for (int k = 0; k < 50 * 30; ++k) { child.plays(d, k * OC_DT); oc_step(1); }
        first[again] = oc_hash();
    }
    std::printf("  half a minute of it: %08x and %08x\n", first[0], first[1]);
    CHECK(first[0] == first[1], "two flights of the same hands differ");
}

struct Test { const char* name; void (*fn)(); };
const Test tests[] = {
    {"the_same_land_in_every_build", theSameLand},
    {"made_between_frames", madeBetweenFrames},
    {"one_surface", oneSurface},
    {"nothing_stands_untold", nothingStandsUntold},
    {"the_plain_round_it", thePlainRoundIt},
    {"the_way_is_as_told", theWayIsAsTold},
    {"where_a_flight_begins", whereAFlightBegins},
    {"the_way_flown_by_hand", theWayFlownByHand},
    {"it_is_solid", itIsSolid},
    {"not_into_a_mountain", notIntoAMountain},
    {"thrown_about_in_it", thrownAboutInIt},
    {"no_landing_on_a_mountainside", noLandingOnAMountainside},
    {"what_is_built", whatIsBuilt},
    {"under_the_bridge", underTheBridge},
    {"thrown_about_at_the_bridge", thrownAboutAtTheBridge},
    {"nerve_at_what_is_built", nerveAtWhatIsBuilt},
    {"the_wind_among_them", theWindAmongThem},
    {"a_flight_there_replays", aFlightThereReplays},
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
