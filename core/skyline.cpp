// skyline.cpp — see orbit_skyline.h: what stands on the Earth about the start point, and whether a craft is in it. MIT.

#include "skyline.h"
#include "orbit_rig.h"
#include "range.h"
#include "range_built.h"
#include "rig.h"
#include "sea.h"
#include "shore.h"
#include "orbit_skyline.h"

#include <cmath>
#include <cstdint>
#include <initializer_list>

namespace oc {

namespace {

struct Downtown { double lat, lon, tall, wide; int count; };
const Downtown DOWNTOWNS[] = {
    {32.7815, -96.7995, 250, 900, 74},   // Dallas
    {32.7535, -97.332, 165, 620, 36},    // Fort Worth
    {32.8735, -96.942, 105, 780, 26},    // Las Colinas
};
const int TOWNS = 3, TOWERS_MOST = 136;
const double SIGHT = 72000;              // m: further than this from the start point they are left out
const double K = 111195;                 // m to a degree
const double BLOCK = 95;                 // m from street to street

struct Tower { double x, y, halfW, halfD, top, c, s, out, low = -1e9; };   // out: m from its middle to its corner; low: its underside, for one that stands on legs
enum { ALWAYS, WHOLE, BROKEN, AFAR };           // when a town stands: always, among the start point's own; the platform's boxes, until the great wave has been over it and after; or always, on ground of its own
struct Town { double x, y, out, top; int from, to; V3 e, n, u; int when = ALWAYS; double c = 1, s = 0; int afloat = 0; double still = 0, high = 0; };   // e, n, u: the ways its towers are measured along, Earth-fixed; c, s: how a downtown's streets are turned in them; afloat: how many of its last ones are the ship's, which moves; still, high: out and top without it

const int SOLID_MOST = TOWERS_MOST + 80 + 100 + 12;
Tower towers[SOLID_MOST];
Town towns[TOWNS + 2 + 4 + 1];
double allTall = 0;                      // m: the highest top of any of them
int townCount = 0, towerCount = 0;
double table[TOWERS_MOST * OC_TOWER_FIELDS];
V3 east{1, 0, 0}, north{0, 1, 0}, up{0, 0, 1};
double (*hostHeight)(double, double, void*) = nullptr;   // the ground by the host, if it has hills
void* hostWho = nullptr;
double hostMost = 0;
bool ownEarth = true;                    // whether what lies on the Earth is this one's: the towers, the trees, the mountains, the Gulf; not a host's (oc_begin)
bool field = false;                      // whether the start point is 17C, whose own ground treetops() knows

// The page's rand3 (web/src/earth-noise.js): a hash of whole numbers to 0..1.
double chance(uint32_t seed, int x, int y, int z) {
    uint32_t h = seed ^ (uint32_t)x * 0x8da6b343u ^ (uint32_t)y * 0xd8163841u ^ (uint32_t)z * 0xcb1ab31fu;
    h = (h ^ (h >> 13)) * 0x5bd1e995u;
    h = (h ^ (h >> 15)) * 0x27d4eb2du;
    return (double)(h ^ (h >> 16)) / 4294967296.0;
}
double nearest(double x) { return std::floor(x + 0.5); }

// The craft's outline, for a wall or a roof's edge to meet: its hard points (deck.cpp), the bells' mouths, and three along each
// wing's leading edge, for a corner between two of those would go unseen.
const V3 HULL[] = {{18, 0, 0}, {15.5, 0, 0.5}, {9, 0, 1.25}, {-12, 0, 1.25}, {-14, -9, 0.6}, {-14, 9, 0.6}, {-14.6, -3.9, -5.1}, {-14.6, 3.9, -5.1}, {10.6, 0, -1.7},
                   {-2, 0, -2.1}, {-17.8, -1.3, 1.05}, {-17.8, 1.3, 1.05}, {8, -2.2, 0.3}, {8, 2.2, 0.3}, {0.5, -4.5, 0.4}, {0.5, 4.5, 0.4}, {-7, -7, 0.5}, {-7, 7, 0.5}};
const double HULL_OUT = 18.1;            // m: none of them further from the centre of mass

double smooth(double from, double to, double x) {
    const double t = clampd((x - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
}

}   // namespace

V3 fromStart(V3 place) { return {dot(place, east), dot(place, north), dot(place, up) - RE}; }
V3 alongStart(V3 way) { return {dot(way, east), dot(way, north), dot(way, up)}; }
V3 earthFixed(V3 x, double t) {
    const double th = WE * t, c = std::cos(th), n = std::sin(th);
    return {c * x.x + n * x.y, -n * x.x + c * x.y, x.z};
}

// What is built on the island (shore.cpp), as a town of its own along the island's ways: from the tower `to` on; the next free one.
static int shoreTown(int to) {
    const RigBox* box;
    const int n = shoreBoxes(&box);
    V3 along, aside, over;
    seaWays(&along, &aside, &over);
    const double sx = std::sin(OC_GULF_SHORE_DEG * D2R), sy = std::cos(OC_GULF_SHORE_DEG * D2R);
    const auto place = [&](double a, double b) { return seaPlace((OC_GULF_SHORE_M + a) * sx + b * sy, (OC_GULF_SHORE_M + a) * sy - b * sx); };
    const V3 u = place(0, 0), e = unit(place(1, 0) - place(-1, 0)), left = cross(u, e);
    Town& town = towns[townCount++];
    town = {0, 0, 0, 0, to, to, e, left, u, AFAR};
    for (int i = 0; i < n && to < SOLID_MOST; ++i) {
        const RigBox& b = box[i];
        const V3 p = place(b.along, b.aside) * RE;
        towers[to++] = {dot(p, e), dot(p, left), b.long_ / 2, b.wide / 2, b.top, 1, 0, std::hypot(b.long_, b.wide) / 2, b.low};
        town.to = to;
        town.top = std::fmax(town.top, b.top);
        town.out = std::fmax(town.out, std::hypot(dot(p, e), dot(p, left)) + std::hypot(b.long_, b.wide) / 2);
    }
    return to;
}

void skylineReset(const Site& at) {
    ownEarth = true;
    allTall = 400;   // over any downtown's
    seaHere(!hostHeight);
    east = at.e;
    north = at.n;
    up = at.u;
    townCount = towerCount = 0;
    const double lat0 = at.lat / D2R, lon0 = at.lon / D2R;
    field = std::fabs(lat0 - 32.91569901) < 1e-4 && std::fabs(lon0 + 97.02600098) < 1e-4;
    for (const Downtown& d : DOWNTOWNS) {
        const double X = (d.lon - lon0) * K * std::cos(lat0 * D2R), Y = (d.lat - lat0) * K;
        if (std::hypot(X, Y) > SIGHT) continue;
        const uint32_t seed = 1974u + (uint32_t)nearest(d.lat * 1000);
        const double turn = 0.3 * (chance(seed, 1, 2, 3) - 0.3), c = std::cos(turn), s = std::sin(turn);
        Town& town = towns[townCount++];
        town = {X, Y, 0, 0, towerCount, towerCount, east, north, up, ALWAYS, c, s};
        int taken[TOWERS_MOST][2];
        for (int i = 0, n = 0; n < d.count && i < d.count * 9; ++i) {
            const double a = 6.2832 * chance(seed, i, 0, 1), far = d.wide * std::pow(chance(seed, i, 0, 2), 0.75);
            const int gx = (int)nearest(std::cos(a) * far / BLOCK), gy = (int)nearest(std::sin(a) * far / BLOCK);
            bool had = false;
            for (int j = 0; j < n; ++j) had = had || (taken[j][0] == gx && taken[j][1] == gy);
            if (had) continue;
            taken[n][0] = gx;
            taken[n++][1] = gy;
            // Reserve four Dallas landmark plots. Move only the final position
            // of these existing towers. Their identity, height and the seeded
            // list of other blocks stay unchanged (earth-lights.js).
            int bx = gx, by = gy;
            if (&d == &DOWNTOWNS[0]) {
                if (gx == -1 && (gy == -1 || gy == 7)) bx = -2;
                if (gx == 1 && gy == -1) { bx = 2; by = 0; }
                if (gx == 0 && gy == -1) { bx = -1; by = 0; }
            }
            const double u = bx * BLOCK, v = by * BLOCK, off = std::hypot((double)gx, (double)gy) * BLOCK / d.wide;
            const double tall = std::fmax(22, d.tall * (1 - 0.72 * off) * (0.24 + 0.76 * std::pow(chance(seed, i, 0, 3), 1.6)));
            const double x = X + u * c - v * s, y = Y + u * s + v * c, w = 26 + 30 * chance(seed, i, 0, 4), deep = 26 + 30 * chance(seed, i, 0, 5);
            const double told[OC_TOWER_FIELDS] = {x, y, w, deep, tall, turn, chance(seed, i, 0, 6)};
            for (int k = 0; k < OC_TOWER_FIELDS; ++k) table[towerCount * OC_TOWER_FIELDS + k] = told[k];
            towers[towerCount++] = {x, y, w / 2, deep / 2, tall - (x * x + y * y) / (2 * RE), c, s, std::hypot(w, deep) / 2};   // the ground falls away from the start point's level
            town.to = towerCount;
            town.top = town.to == town.from + 1 ? towers[towerCount - 1].top : std::fmax(town.top, towers[towerCount - 1].top);
            town.out = std::fmax(town.out, std::hypot(x - X, y - Y) + std::hypot(w, deep) / 2);
        }
    }
    if (hostHeight) return;
    // the platform, as it is and as the great wave leaves it: x along the way to the shore, y to the left of that
    const RigBox* box;
    const int n = rigBoxes(&box);
    V3 along, aside, over;
    seaWays(&along, &aside, &over);
    int to = towerCount;
    for (int when : {(int)WHOLE, (int)BROKEN}) {
        Town& rig = towns[townCount++];
        rig = {0, 0, 0, 0, to, to, along, aside * -1.0, over, when};
        for (int i = 0; i < n && to < SOLID_MOST; ++i) {
            const RigBox& b = box[i];
            if (b.kind != OC_RIG_LEG && (b.kind == OC_RIG_LEFT) != (when == BROKEN)) continue;
            towers[to++] = {b.along, -b.aside, b.long_ / 2, b.wide / 2, b.top, 1, 0, std::hypot(b.long_, b.wide) / 2, b.low};
            rig.to = to;
            rig.top = std::fmax(rig.top, b.top);
            rig.out = std::fmax(rig.out, std::hypot(b.along, b.aside) + std::hypot(b.long_, b.wide) / 2);
        }
        // and the supply ship, which lies beside it: put where it is whenever somebody asks who is near (townAbout)
        const RigBox* ship;
        rig.still = rig.out;
        rig.high = rig.top;
        rig.afloat = shipBoxes(&ship);
        to = rig.to += rig.afloat;
    }
    // and what is built in the mountains, each place of it along the Range's own east and north
    const RangeBuilt* built;
    const RangeSite* site;
    int sites = 0;
    rangeBuilt(&built, &site, &sites);
    for (int k = 0; k < sites; ++k) {
        const V3 u = rangePlace(site[k].x, site[k].y), e = unit(rangePlace(site[k].x + 1, site[k].y) - rangePlace(site[k].x - 1, site[k].y)), n = cross(u, e);
        Town& town = towns[townCount++];
        town = {0, 0, 0, 0, to, to, e, n, u, AFAR};
        for (int i = site[k].from; i < site[k].to && to < SOLID_MOST; ++i) {
            const RangeBuilt& b = built[i];
            const V3 p = rangePlace(b.x, b.y) * RE;
            towers[to++] = {dot(p, e), dot(p, n), b.long_ / 2, b.wide / 2, b.top, b.hx, b.hy, std::hypot(b.long_, b.wide) / 2, b.low};
            town.to = to;
            town.top = std::fmax(town.top, b.top);
            town.out = std::fmax(town.out, std::hypot(dot(p, e), dot(p, n)) + std::hypot(b.long_, b.wide) / 2);
        }
    }
    to = shoreTown(to);   // and what is built on the island
    for (int i = 0; i < townCount; ++i) allTall = std::fmax(allTall, towns[i].top);
}

void skylineNone() { townCount = towerCount = 0; field = false; ownEarth = false; seaHere(false); }
bool skylineOwn() { return ownEarth; }

V3 inTown(int town, V3 place) {
    if (town < 0) return fromStart(place);
    const Town& t = towns[town];
    return {dot(place, t.e), dot(place, t.n), dot(place, t.u) - RE};
}
V3 alongTown(int town, V3 way) {
    if (town < 0) return alongStart(way);
    const Town& t = towns[town];
    return {dot(way, t.e), dot(way, t.n), dot(way, t.u)};
}
V3 outOfTown(int town, V3 way) { return town < 0 ? way : alongStart(towns[town].e * way.x + towns[town].n * way.y + towns[town].u * way.z); }
bool townHome(int town) { return town < 0 || towns[town].when == ALWAYS; }

// The ship's boxes put where it is at a time.
static void floats(Town& town, double t) {
    const RigBox* ship;
    shipBoxes(&ship);
    const ShipAt at = shipAt(t);
    town.out = std::fmax(town.still, std::hypot(at.along, at.aside) + 48);
    town.top = town.high;
    for (int i = 0; i < town.afloat; ++i) {
        const RigBox b = shipBoxNow(ship[i], at);
        towers[town.to - town.afloat + i] = {b.along, -b.aside, b.long_ / 2, b.wide / 2, b.top, 1, 0, std::hypot(b.long_, b.wide) / 2, b.low};
        town.top = std::fmax(town.top, b.top);
    }
}

int townAbout(V3 place, double within, double t) {
    int found = -1;
    double best = within;
    for (int i = 0; i < townCount; ++i) {
        if (dot(place, towns[i].u) <= 0 || ((towns[i].when == WHOLE || towns[i].when == BROKEN) && rigGone(t) != (towns[i].when == BROKEN))) continue;
        const V3 at = inTown(i, place);
        if (towns[i].afloat && std::hypot(at.x, at.y) < 60000) floats(towns[i], t);
        const double off = std::hypot(at.x - towns[i].x, at.y - towns[i].y) - towns[i].out;
        if (off < best) { best = off; found = i; }
    }
    return found;
}
double townTall(int town) { return towns[town].top; }
double townWide(int town) { return towns[town].out; }
V3 blockAt(int town, double u, double v) {
    const Town& t = towns[town];
    return {t.x + u * t.c - v * t.s, t.y + u * t.s + v * t.c, 0};
}

double clearOfTowers(int town, const Posed& p, double most) {
    double least = most;
    for (int i = towns[town].from; i < towns[town].to && least > -HULL_OUT; ++i) {
        const Tower& t = towers[i];
        const double dx = p.at.x - t.x, dy = p.at.y - t.y, dz = p.at.z - t.top, under = t.low - p.at.z, far = t.out + HULL_OUT + least;
        if (dx * dx + dy * dy > far * far || std::fmax(dz, under) > HULL_OUT + least) continue;
        const double u = t.c * dx + t.s * dy, v = -t.s * dx + t.c * dy;
        if (std::fmax(std::fmax(std::fabs(u) - t.halfW, std::fabs(v) - t.halfD), dz) > HULL_OUT + least) continue;
        for (const V3& h : HULL) {
            const V3 o = p.x * h.x + p.y * h.y + p.z * h.z;
            const double a = std::fabs(u + t.c * o.x + t.s * o.y) - t.halfW, b = std::fabs(v - t.s * o.x + t.c * o.y) - t.halfD;
            least = std::fmin(least, std::fmax(std::fmax(a, b), std::fmax(dz + o.z, under - o.z)));
        }
    }
    return least;
}

double overRoofs(int town, V3 at, V3 v, double within, double side, double over) {
    const double fast = std::hypot(v.x, v.y);
    if (fast < 0.5) return 0;
    const double hx = v.x / fast, hy = v.y / fast;
    double steep = 0;
    for (int i = towns[town].from; i < towns[town].to; ++i) {
        const Tower& t = towers[i];
        const double dx = t.x - at.x, dy = t.y - at.y, along = dx * hx + dy * hy, across = std::fabs(dy * hx - dx * hy), lacks = t.top + over - at.z;
        if (lacks <= 0 || along < -t.out - HULL_OUT || along > within + t.out + HULL_OUT || across > t.out + side) continue;
        const double cu = std::fabs(t.c * hx + t.s * hy), cv = std::fabs(-t.s * hx + t.c * hy);
        const double half = t.halfW * cu + t.halfD * cv + HULL_OUT, wide = t.halfW * cv + t.halfD * cu;
        if (across > wide + side || along + half < 0 || along - half > within) continue;
        steep = std::fmax(steep, lacks / std::fmax(along - half, 0.1 * lacks));
    }
    return steep;
}

bool roofAhead(int town, V3 at, V3 v, double within, double side, double* low, double* until) {
    const double fast = std::hypot(v.x, v.y);
    if (fast < 0.5) return false;
    const double hx = v.x / fast, hy = v.y / fast;
    bool any = false;
    for (int i = towns[town].from; i < towns[town].to; ++i) {
        const Tower& t = towers[i];
        if (t.low < at.z + 8) continue;   // that is in the way, or under it
        const double dx = t.x - at.x, dy = t.y - at.y, along = dx * hx + dy * hy, across = std::fabs(dy * hx - dx * hy), cu = std::fabs(t.c * hx + t.s * hy), cv = std::fabs(-t.s * hx + t.c * hy);
        const double half = t.halfW * cu + t.halfD * cv + HULL_OUT;
        if (across > t.halfW * cv + t.halfD * cu + side || along + half < 0 || along - half > within) continue;
        *low = any ? std::fmin(*low, t.low) : t.low;
        *until = any ? std::fmax(*until, along + half) : along + half;
        any = true;
    }
    return any;
}

bool amongTowers(int town, V3 at, double within, double over) {
    for (int i = towns[town].from; i < towns[town].to; ++i) {
        const Tower& t = towers[i];
        if (t.top + over > at.z && std::hypot(t.x - at.x, t.y - at.y) < t.out + within) return true;
    }
    return false;
}

bool hitsTower(const State& s) {
    if (!townCount || norm(s.r) - RE > allTall + HULL_OUT) return false;
    const double t = timeOf(s);
    Posed p;
    const V3 place = earthFixed(s.r, t);
    const int town = townAbout(place, HULL_OUT, t);
    if (town < 0) return false;
    p.at = inTown(town, place);
    p.x = alongTown(town, earthFixed(rot(s.q, {1, 0, 0}), t));
    p.y = alongTown(town, earthFixed(rot(s.q, {0, 1, 0}), t));
    p.z = alongTown(town, earthFixed(rot(s.q, {0, 0, 1}), t));
    return clearOfTowers(town, p, 1) < 0;
}

double reaches(V3 way) {
    double most = 0;
    for (const V3& h : HULL) most = std::fmax(most, dot(h, way));
    return most;
}

Passing passing(int town, const Posed& p, V3 v, double most, double far) {
    Passing w{most, {0, 0, 0}, -1, -1, -1, -1, most, most, 0, most, most, far};
    double fast = std::hypot(v.x, v.y);
    const V3 h = fast > 1 ? V3{v.x / fast, v.y / fast, 0} : unit(V3{p.x.x, p.x.y, 1e-9}), side{h.y, -h.x, 0};   // the way it goes over the ground, and square to that, to its right
    const auto own = [&](V3 d) { return V3{dot(d, p.x), dot(d, p.y), dot(d, p.z)}; };
    const double right = reaches(own(side)), left = reaches(own(side * -1.0)), low = p.at.z - reaches(own({0, 0, -1})), high = p.at.z + reaches(own({0, 0, 1})), speed = norm(v);
    double wallRight = most, wallLeft = most;
    for (int i = towns[town].from; i < towns[town].to; ++i) {
        const Tower& t = towers[i];
        const double dx = p.at.x - t.x, dy = p.at.y - t.y, off = std::hypot(dx, dy) - t.out;
        if (speed > 1) {   // into it, along the way it goes: the box, by its three pairs of faces, a craft's half height and a little wider
            const double at[3] = {t.c * dx + t.s * dy, -t.s * dx + t.c * dy, p.at.z}, go[3] = {(t.c * v.x + t.s * v.y) / speed, (-t.s * v.x + t.c * v.y) / speed, v.z / speed};
            const double lo[3] = {-t.halfW - 5, -t.halfD - 5, t.low - 2}, hi[3] = {t.halfW + 5, t.halfD + 5, t.top + 2};
            double in = 0, last = w.ahead;
            for (int k = 0; k < 3 && in <= last; ++k) {
                if (std::fabs(go[k]) < 1e-9) { if (at[k] < lo[k] || at[k] > hi[k]) in = 1e9; continue; }
                const double a = (lo[k] - at[k]) / go[k], b = (hi[k] - at[k]) / go[k];
                in = std::fmax(in, std::fmin(a, b));
                last = std::fmin(last, std::fmax(a, b));
            }
            if (in <= last) w.ahead = std::fmin(w.ahead, std::fmax(0.0, in - HULL_OUT));
        }
        if (off > most + HULL_OUT) continue;
        const double u = t.c * dx + t.s * dy, n = -t.s * dx + t.c * dy;
        if (off < w.gap + HULL_OUT && p.at.z - t.top < w.gap + HULL_OUT && t.low - p.at.z < w.gap + HULL_OUT) {
            for (const V3& q : HULL) {
                const V3 o = p.x * q.x + p.y * q.y + p.z * q.z;
                const double a = u + t.c * o.x + t.s * o.y, b = n - t.s * o.x + t.c * o.y, z = p.at.z + o.z;
                const double fa = std::fmax(0.0, std::fabs(a) - t.halfW), fb = std::fmax(0.0, std::fabs(b) - t.halfD), fc = z > t.top ? t.top - z : z < t.low ? t.low - z : 0;
                const double clear = std::sqrt(fa * fa + fb * fb + fc * fc);
                if (clear >= w.gap) continue;
                w.gap = clear;
                const double wa = a > 0 ? -fa : fa, wb = b > 0 ? -fb : fb;
                w.way = clear > 1e-6 ? V3{t.c * wa - t.s * wb, t.s * wa + t.c * wb, fc} * (1 / clear) : V3{0, 0, -1};
            }
        }
        if (std::fabs(u) < t.halfW && std::fabs(n) < t.halfD) {
            if (low >= t.top && low - t.top < w.over) { w.over = low - t.top; w.below = i; }
            if (high <= t.low && t.low - high < w.under) { w.under = t.low - high; w.above = i; }
            continue;
        }
        if (low >= t.top || high <= t.low) continue;
        // the nearest of its walls to the middle of the craft: beside its way if it is more to a side than ahead or behind
        const double cu = clampd(u, -t.halfW, t.halfW) - u, cn = clampd(n, -t.halfD, t.halfD) - n;
        const V3 to{t.c * cu - t.s * cn, t.s * cu + t.c * cn, 0};
        const double along = dot(to, h), across = dot(to, side);
        if (std::fabs(across) < std::fabs(along)) continue;
        if (across > 0 && across < wallRight) { wallRight = across; w.right = i; w.toRight = across - right; }
        if (across < 0 && -across < wallLeft) { wallLeft = -across; w.left = i; w.toLeft = -across - left; }
    }
    if (w.left >= 0 && w.right >= 0) w.apart = wallLeft + wallRight;
    return w;
}

// The same against ground that is not flat, where a wing can be in a wall that the middle of the craft is well clear of. The bells may dip as far
// as on a runway (stepOnce, orbit_core.cpp), and the rest as far as its lowest does in a hard touch.
bool hitsHill(const State& s) {
    if (norm(s.r) > RE + 12000) return false;
    const double t = timeOf(s);
    if (!groundUneven(earthFixed(s.r, t), HULL_OUT)) return false;
    for (const V3& h : HULL) {
        const V3 p = earthFixed(s.r + rot(s.q, h), t);
        if (norm(p) - RE - groundHeight(p, t) < (h.x < -17 ? -3.0 : -1.05)) return true;
    }
    return false;
}
double clearOfHills(V3 place, double high, V3 x, V3 y, V3 z, double t, double bells, double most) {
    const V3 plumb = unit(place);
    double least = most;
    for (const V3& h : {V3{18, 0, 0}, V3{-14, -9, 0.6}, V3{-14, 9, 0.6}, V3{-14.6, -3.9, -5.1}, V3{-14.6, 3.9, -5.1}, V3{-2, 0, -2.1}, V3{0.5, -4.5, 0.4}, V3{0.5, 4.5, 0.4}}) {
        const V3 o = x * h.x + y * h.y + z * h.z;
        least = std::fmin(least, high + dot(o, plumb) - groundHeight(place + o, t));
    }
    const V3 tail = x * -17.8 + z * 1.05;
    return std::fmin(least, high + dot(tail, plumb) - groundHeight(place + tail, t) + bells);
}

// On a host's Earth with no hills told of, all is flat: neither these mountains nor this sea is there.
double groundHeight(V3 place, double t) {
    if (!hostHeight && !ownEarth) return 0;
    if (!hostHeight) return !seaThere(place) ? rangeHeight(place) : rigDeck(place, t) ? OC_RIG_DECK_M : std::fmax(seaHeight(place, t), shoreHeight(place));   // a trough lies under the sphere, and there are no mountains in the sea; but an island, where it stands out of the water (shore.cpp)
    return hostHeight(std::asin(clampd(place.z / std::fmax(norm(place), 1.0), -1, 1)) / D2R, std::atan2(place.y, place.x) / D2R, hostWho);
}
bool valleyAlong(V3 place, V3 v, double* turn, double* rise, double* sure) { return groundRocky(place, 0) && rangeAlong(place, v, turn, rise, sure); }
bool groundRocky(V3 place, double within) { return !hostHeight && ownEarth && rangeNear(place, within); }
bool groundUneven(V3 place, double within) { return hostHeight != nullptr || (ownEarth && (rangeNear(place, within) || seaNear(place, within) || shoreNear(place, within))); }
double groundMost(V3 place, double within) {
    if (hostHeight || !ownEarth) return hostMost;
    return std::fmax(rangeNear(place, within) ? rangeMost() : 0, std::fmax(seaNear(place, within) ? std::fmax(seaMost(), OC_RIG_DECK_M) : 0, shoreNear(place, within) ? shoreMost() : 0));
}
double groundOff(V3 place, double clear) { return groundRocky(place, 0) ? rangeOff(place, clear) : clear; }
double groundSteep(V3 place, double within) { return groundRocky(place, 0) ? rangeSteep(place, within) : 0; }
bool groundHilly(V3 place, double within, double t) { return hostHeight != nullptr || (ownEarth && (rangeNear(place, within) || seaRises(place, within, t) || rigNear(place, within, t) || shoreNear(place, within))); }
double groundLevel(V3 place, double within) { return hostHeight ? 0 : seaKept(place, within); }
double groundKept(V3 place, double t) { return !hostHeight && seaThere(place) && !rigDeck(place, t) ? std::fmax(seaKeptAt(place, t), shoreHeight(place)) : groundHeight(place, t); }
bool groundWater(V3 place, double t) { return !hostHeight && seaThere(place) && !rigDeck(place, t) && !shoreDry(place, t); }

double groundHighest(V3 from, V3 to, double t, double over) {
    if (hostHeight) return std::fmax(groundHeight((from + to) * 0.5, t), groundHeight(to, t));   // asked no oftener than it must be: a host's is a grid of its own
    if (!ownEarth) return 0;
    const auto water = [&](V3 p) { return seaThere(p) ? std::fmax(seaKeptAt(p, t), shoreHeight(p)) : 0.0; };   // the great wave as the guard has it (groundKept), for it is what stands in the way
    return std::fmax(rangeHighest(from, to, over), std::fmax(water((from + to) * 0.5), water(to)));
}

// Round the field for as far as the page stands things up; on the field's own ground nothing stands (web/src/earth-standing.js, tractAt).
double treetops(V3 at) {
    if (!field) return 0;
    const double off = std::fmax(std::fabs(at.x + 900) - 3500, std::fabs(at.y + 1150) - 4300), far = std::fmax(std::fabs(at.x), std::fabs(at.y));
    return OC_TREETOPS_M * smooth(0, 1500, off) * (1 - smooth(38000, 42000, far));
}

}   // namespace oc

extern "C" {

int oc_towers(double* out, int most) {
    for (int i = 0; i < oc::towerCount && i < most; ++i)
        for (int k = 0; k < OC_TOWER_FIELDS; ++k) out[i * OC_TOWER_FIELDS + k] = oc::table[i * OC_TOWER_FIELDS + k];
    return oc::towerCount;
}
const double* oc_towers_out(void) { return oc::table; }
int oc_towers_out_len(void) { return oc::towerCount * OC_TOWER_FIELDS; }
void oc_ground_by(double (*height)(double, double, void*), void* who, double highest) {
    oc::hostHeight = height;
    oc::hostWho = who;
    oc::hostMost = height && highest > 0 ? highest : 0;
    oc::seaHere(oc::ownEarth && !height);   // who gives the ground gives the sea
}

}
