// shore.cpp — see orbit_shore.h: the island, as a height over the sphere at a place. MIT.
//
// Across the island, from the sea: the floor rises from the Gulf's depth over three and a half kilometres, slowly and then, from some twenty metres, as a
// beach's foreshore does; three hundred metres off the beach lies a bar, the shoal, with a trough behind it; the beach rises a metre in twenty to a
// berm three metres up; behind it the dunes, in ridges that wander, up to some twenty metres; then flats two metres over the water and the lee
// shore, which goes down gently into a lagoon. Along the island that is whole in its middle and sinks toward either end, the dunes last, so that
// the ends are spits, islets and shallows. All of it stands on a table fourteen metres under the sea that falls away to either side and behind.
//
// What is asked is never that smooth shape itself but the flat piece of it between three corners of a lattice (orbit_shore.h says why).

#include "orbit_shore.h"
#include "shore.h"
#include "orbit_sea.h"
#include "orbit_rig.h"
#include "rig.h"
#include "sea.h"
#include "skyline.h"

#include <cmath>
#include <cstdint>
#include <cstring>

namespace oc {

namespace {

double out[OC_SHORE_COUNT];

const double DEEP = OC_GULF_DEPTH_M;
const double KNOLL = 15.5, KNOLL_FLAT = 20, KNOLL_OUT = 75;   // m: the lighthouse's knoll: its height, and from its middle to where its top ends and where its foot does
const double APRON = 2.4, BASIN = 4.5;          // m: the harbour's apron over the still water, and the basin's depth under it
const double TABLE = 14;                         // m under the sea: what the island stands on
const double FALLS = 1.6e-5;                     // 1/m: how the floor's fall grows, from FALLS_FROM out, to be at the Gulf's depth at OC_SHORE_FROM_M
const double FALLS_FROM = 800;
const double BAR_AT = -330, BAR_WIDE = 85, BAR = 5.2;   // m: the shoal's crest from the waterline, its half width, its height over the foreshore
const double BERM = 2.6, BERM_IN = 60;           // m: the beach's own rise, and the length it rises in
const double DUNES_FROM = 120, DUNES_FULL = 230, DUNES_FALL = 330, DUNES_TO = 470;   // m in from the waterline
const double QUAY = 2.6;                         // m over the still water: the mole's top
const double TIP = 1400;                         // m: from either end, the island sinks

// What is built on it, as boxes (orbit_shore.h): m shoreward of the island's foot, m to the right, long and wide, from and to m over the sphere.
const double LH = OC_SHORE_LIGHT_IN_M, LV = OC_SHORE_LIGHT_ASIDE_M, HI = OC_SHORE_HARBOUR_IN_M, HV = OC_SHORE_HARBOUR_ASIDE_M, HL = OC_SHORE_HARBOUR_LONG_M, HW = OC_SHORE_HARBOUR_WIDE_M;
const RigBox BOXES[] = {
    // what stands when the great wave has been over it (STAYS of them): the lighthouse; the mole, an arm out from the apron at the harbour's left end, the long arm
    // before the basin, a gap at its right end for the boats, and a short arm there; the light on the mole's end
    {LH, LV, 9, 9, 8, KNOLL + OC_SHORE_LIGHT_TALL_M, OC_SHORE_LIGHTHOUSE},
    {HI + (HW + 10) / 2 - 2, HV - 6, HW + 14, 8, -8, QUAY, OC_SHORE_MOLE},
    {HI + HW + 6, HV - 10 + (HL - 60) / 2, 8, HL - 60, -8, QUAY, OC_SHORE_MOLE},
    {HI + 60, HV + HL + 6, 124, 8, -8, QUAY, OC_SHORE_MOLE},
    {HI + HW + 6, HV + HL - 72, 2.4, 2.4, QUAY, QUAY + 7, OC_SHORE_BEACON},
    // and what does not: the keeper's house, and the sheds on the apron
    {LH + 2, LV - 16, 8, 10, 8, KNOLL + 6, OC_SHORE_HOUSE},
    {HI - 52, HV + 60, 12, 30, 1, APRON + 6, OC_SHORE_SHED},
    {HI - 50, HV + 170, 10, 18, 1, APRON + 5, OC_SHORE_SHED},
};
const int COUNT = (int)(sizeof BOXES / sizeof BOXES[0]), STAYS = 5;
double told[COUNT * OC_BOX_FIELDS];
const struct Tells { Tells() { for (int i = 0; i < COUNT; ++i) { const RigBox& b = BOXES[i]; const double t[OC_BOX_FIELDS] = {b.along, b.aside, b.long_, b.wide, b.low, b.top, (double)b.kind}; for (int k = 0; k < OC_BOX_FIELDS; ++k) told[i * OC_BOX_FIELDS + k] = t[k]; } } } TELLS;

double smooth(double from, double to, double x) {
    const double t = clampd((x - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
}

// A hash of two whole numbers to 0..1, and from it a surface that is smooth and never the same twice: the dunes' ridges and the bar's gaps.
double chance(uint32_t seed, int x, int y) {
    uint32_t h = seed ^ (uint32_t)x * 0x8da6b343u ^ (uint32_t)y * 0xd8163841u;
    h = (h ^ (h >> 13)) * 0x5bd1e995u;
    h = (h ^ (h >> 15)) * 0x27d4eb2du;
    return (double)(h ^ (h >> 16)) / 4294967296.0;
}
double rolling(uint32_t seed, double x, double y) {
    const double fx = std::floor(x), fy = std::floor(y);
    const int ix = (int)fx, iy = (int)fy;
    double u = x - fx, v = y - fy;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const double a = chance(seed, ix, iy), b = chance(seed, ix + 1, iy), c = chance(seed, ix, iy + 1), d = chance(seed, ix + 1, iy + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// m shoreward of the island's own waterline, which is bowed.
double inFrom(double along, double aside) { return along - OC_GULF_SHORE_M - aside * aside / (2 * OC_SHORE_BOW_M); }

// The smooth shape: m over the sphere, by m shoreward of the waterline and m to the right of the island's middle; back: m shoreward of OC_GULF_SHORE_M.
double shape(double s, double v, double back) {
    const double off = std::fabs(v);
    // the table it stands on, and the Gulf's floor rising to that
    const double under = TABLE + (DEEP - TABLE) * std::fmax(smooth(OC_SHORE_HALF_M + 300, OC_SHORE_HALF_M + 4000, off), smooth(2500, 8000, back));
    const double out_ = std::fmax(0.0, -s - FALLS_FROM), sea = std::fmin(s, 0.0);
    const double fore = sea / 110 - 3.2 * (1 - std::exp(sea / 70)) - FALLS * out_ * out_;   // the foreshore and the floor beyond it, were there no island behind
    const double lacks = (-fore - under) / 2;
    const double floor = std::fmax(-DEEP, -under - 2 * (lacks > 30 ? lacks : std::log1p(std::exp(lacks))));   // the lower of the two, without a corner
    const double whole = smooth(0, TIP, OC_SHORE_HALF_M - off);
    if (whole <= 0 || s < -FALLS_FROM - 700) return floor;
    double land;
    if (s < 0) {
        const double gaps = 0.6 + 0.5 * rolling(11u, v / 420, 0.5), x = (s - BAR_AT - 40 * (rolling(12u, v / 650, 0.5) - 0.5)) / BAR_WIDE;
        land = fore + BAR * gaps * std::exp(-x * x);
    } else {
        const double wide = 380 + 240 * whole + 60 * std::sin(v / 700);   // m: to the lee shore
        const double beach = BERM * (1 - std::exp(-s / BERM_IN)) + std::fmin(s, 150.0) / 250;
        const double field = smooth(DUNES_FROM, DUNES_FULL, s) * (1 - smooth(DUNES_FALL, DUNES_TO, s));
        const double wander = 60 * (rolling(13u, v / 900, 0.5) - 0.5);
        // ridges that wander along the island, their crests where a rolling surface passes its middle: sharp on top, hollows between
        const double crest = 1 - std::fabs(2 * rolling(14u, v / 310, (s + wander) / 120) - 1), tall = 0.55 + 0.9 * rolling(16u, v / 800, 0.5);
        const double ridges = 3.5 + tall * 13.5 * crest * std::sqrt(crest) + 2.6 * rolling(15u, v / 70, s / 44);
        const double up = (beach + field * ridges) * (1 - smooth(wide - 150, wide + 60, s));
        land = up - 6 * smooth(wide - 100, wide + 260, s) - (under - 6) * smooth(wide + 260, wide + 1500, s);
        // the knoll the lighthouse stands on, among the dunes; and in the lee the harbour: a level apron, and a basin dug before it
        const double knoll = 1 - smooth(KNOLL_FLAT, KNOLL_OUT, std::hypot(back - OC_SHORE_LIGHT_IN_M, v - OC_SHORE_LIGHT_ASIDE_M));
        land += (KNOLL - land) * knoll;
        const auto over = [&](double s0, double s1, double v0, double v1, double soft) { return smooth(s0 - soft, s0, back) * (1 - smooth(s1, s1 + soft, back)) * smooth(v0 - soft, v0, v) * (1 - smooth(v1, v1 + soft, v)); };
        land += (APRON - land) * over(OC_SHORE_HARBOUR_IN_M - 110, OC_SHORE_HARBOUR_IN_M + 10, OC_SHORE_HARBOUR_ASIDE_M - 50, OC_SHORE_HARBOUR_ASIDE_M + OC_SHORE_HARBOUR_LONG_M + 50, 40);
        land += (-BASIN - land) * over(OC_SHORE_HARBOUR_IN_M + 12, OC_SHORE_HARBOUR_IN_M + OC_SHORE_HARBOUR_WIDE_M, OC_SHORE_HARBOUR_ASIDE_M, OC_SHORE_HARBOUR_ASIDE_M + OC_SHORE_HARBOUR_LONG_M, 12);
    }
    return floor + (land - floor) * whole;
}

bool within(double along, double aside, double by) {
    return along > OC_GULF_SHORE_M + OC_SHORE_FROM_M - by && along < OC_GULF_SHORE_M + OC_SHORE_TO_M + by && std::fabs(aside) < OC_SHORE_WIDE_M + by;
}

}   // namespace

double shoreBed(double along, double aside) {
    if (!within(along, aside, 0)) return -DEEP;
    // the flat piece between three corners of the lattice
    const double x = (along - OC_GULF_SHORE_M) / OC_SHORE_GRID_M, y = aside / OC_SHORE_GRID_M, fx = std::floor(x), fy = std::floor(y), p = x - fx, q = y - fy;
    const auto corner = [&](int i, int j) { const double a = OC_GULF_SHORE_M + (fx + i) * OC_SHORE_GRID_M, b = (fy + j) * OC_SHORE_GRID_M; return within(a, b, 0) ? shape(inFrom(a, b), b, a - OC_GULF_SHORE_M) : -DEEP; };
    const double b = corner(1, 0), c = corner(0, 1);
    if (p + q < 1) { const double a = corner(0, 0); return a + (b - a) * p + (c - a) * q; }
    const double d = corner(1, 1);
    return d + (c - d) * (1 - p) + (b - d) * (1 - q);
}

double shoreCalm(double along, double aside) {
    const double s = inFrom(along, aside);
    if (s <= OC_SHORE_CALM_FAR_M || s >= OC_SHORE_CALM_BACK_M) return 1;
    const double beside = 1 - smooth(OC_SHORE_HALF_M - OC_SHORE_CALM_IN_M, OC_SHORE_HALF_M + OC_SHORE_CALM_OUT_M, std::fabs(aside));
    if (beside <= 0) return 1;
    const double taken = OC_SHORE_CALM_BAR * smooth(OC_SHORE_CALM_FAR_M, OC_SHORE_CALM_NEAR_M, s) + (OC_SHORE_CALM_EDGE - OC_SHORE_CALM_BAR) * smooth(OC_SHORE_CALM_NEAR_M, 0, s) +
                         (1 - OC_SHORE_CALM_EDGE) * smooth(0, OC_SHORE_CALM_UP_M, s);
    return 1 - beside * taken * (1 - smooth(OC_SHORE_CALM_LEE_M, OC_SHORE_CALM_BACK_M, s));
}

bool shoreNear(V3 place, double by) {
    if (!seaThere(place) || norm(place) - RE > by + OC_SHORE_MOST_M) return false;
    double along, aside;
    seaAlong(place, &along, &aside);
    return within(along, aside, by);
}
double shoreHeight(V3 place) {
    if (!seaThere(place)) return -DEEP;
    double along, aside;
    seaAlong(place, &along, &aside);
    return shoreBed(along, aside);
}
bool shoreDry(V3 place, double t) {
    if (!seaThere(place)) return false;
    double along, aside;
    seaAlong(place, &along, &aside);
    if (!within(along, aside, 0)) return false;
    return shoreBed(along, aside) > seaLevelBy(along, aside, t);
}
double shoreMost() { return OC_SHORE_MOST_M; }
int shoreBoxes(const RigBox** boxes) { *boxes = BOXES; return COUNT; }
int shoreStays() { return STAYS; }

// The hollows: for each corner of the lattice among the dunes, the height water would have to stand at there to find a way down to the sea, which is the
// lowest brim on the best way out (the highest ground on the way that has the lowest highest ground). Found from the sea inward, the lowest brim first.
namespace {
const int KA = (int)(OC_SHORE_KEEPS_TO_M / OC_SHORE_GRID_M) + 1, KB = 2 * (int)(OC_SHORE_KEEPS_WIDE_M / OC_SHORE_GRID_M) + 1, KN = KA * KB;
float brim[KN], ground_[KN];
int heap[KN], heaped = 0;
bool reckoned = false;
void sift(int i) {   // down
    for (;;) { int k = 2 * i + 1; if (k >= heaped) return; if (k + 1 < heaped && brim[heap[k + 1]] < brim[heap[k]]) ++k; if (brim[heap[i]] <= brim[heap[k]]) return; const int t = heap[i]; heap[i] = heap[k]; heap[k] = t; i = k; }
}
void push(int c) { int i = heaped++; heap[i] = c; while (i > 0 && brim[heap[(i - 1) / 2]] > brim[heap[i]]) { const int p = (i - 1) / 2, t = heap[i]; heap[i] = heap[p]; heap[p] = t; i = p; } }
void reckon() {
    static unsigned char seen[KN];
    for (int i = 0; i < KA; ++i) for (int j = 0; j < KB; ++j) {
        const double a = i * OC_SHORE_GRID_M, b = (j - KB / 2) * OC_SHORE_GRID_M;
        const int c = i * KB + j;
        ground_[c] = (float)shape(inFrom(OC_GULF_SHORE_M + a, b), b, a);
        seen[c] = 0;
        if (i == 0 || j == 0 || i == KA - 1 || j == KB - 1 || ground_[c] <= 0) { brim[c] = ground_[c] > 0 ? ground_[c] : 0; seen[c] = 1; push(c); }   // the sea, and the edge of what is looked at
    }
    while (heaped > 0) {
        const int c = heap[0];
        heap[0] = heap[--heaped];
        sift(0);
        const int i = c / KB, j = c % KB, next[4] = {i > 0 ? c - KB : -1, i < KA - 1 ? c + KB : -1, j > 0 ? c - 1 : -1, j < KB - 1 ? c + 1 : -1};
        for (int n : next) if (n >= 0 && !seen[n]) { seen[n] = 1; brim[n] = ground_[n] > brim[c] ? ground_[n] : brim[c]; push(n); }
    }
    reckoned = true;
}
}   // namespace
double shoreKeeps(double along, double aside) {
    if (!reckoned) reckon();
    const int i = (int)std::floor((along - OC_GULF_SHORE_M) / OC_SHORE_GRID_M + 0.5), j = (int)std::floor(aside / OC_SHORE_GRID_M + 0.5) + KB / 2;
    if (i < 0 || j < 0 || i >= KA || j >= KB) return -1e9;
    const int c = i * KB + j;
    return brim[c] > ground_[c] + 0.02 && ground_[c] > 0 ? brim[c] : -1e9;
}

void shoreWriteOut(const State& s) {
    std::memset(out, 0, sizeof out);
    const double t = timeOf(s);
    const V3 place = earthFixed(s.r, t);
    if (s.sea.wave) {
        const double since = seaSinceBeach(t);
        out[OC_SHORE_STRUCK] = since > 0 ? since : 0;
        out[OC_SHORE_LEFT] = since > 0 ? since / 600 : 0;
    }
    if (!seaThere(place)) return;
    double along, aside;
    seaAlong(place, &along, &aside);
    if (!within(along, aside, 0)) return;
    out[OC_SHORE_NEAR] = 1;
    out[OC_SHORE_GROUND] = shoreBed(along, aside);
    out[OC_SHORE_DRY] = out[OC_SHORE_GROUND] > seaLevelBy(along, aside, t);
    out[OC_SHORE_IN] = inFrom(along, aside);
    out[OC_SHORE_ASIDE] = aside;
}

}   // namespace oc

extern "C" {

double oc_shore_by(double along, double aside) { return oc::shoreBed(along, aside); }
double oc_shore_at(double x, double y) {
    const double way = OC_GULF_SHORE_DEG * oc::D2R, c = std::cos(way), s = std::sin(way);
    return oc::shoreBed(x * s + y * c, x * c - y * s);
}
double oc_shore_calm(double along, double aside) { return oc::shoreCalm(along, aside); }
double oc_shore_keeps(double along, double aside) { return oc::shoreKeeps(along, aside); }
const double* oc_shore_out(void) { return oc::out; }
int oc_shore_out_len(void) { return OC_SHORE_COUNT; }
const double* oc_shore_boxes_out(void) { return oc::told; }
int oc_shore_boxes_out_len(void) { return oc::COUNT * OC_BOX_FIELDS; }

}
