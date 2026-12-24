// skyline.cpp — see orbit_skyline.h: what stands on the Earth about the start point, and whether a craft is in it. MIT.

#include "skyline.h"
#include "range.h"
#include "sea.h"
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

struct Tower { double x, y, halfW, halfD, top, c, s, out; };   // out: m from its middle to its corner
struct Town { double x, y, out, top; int from, to; double c, s; };

Tower towers[TOWERS_MOST];
Town towns[TOWNS];
int townCount = 0, towerCount = 0;
double table[TOWERS_MOST * OC_TOWER_FIELDS];
V3 east{1, 0, 0}, north{0, 1, 0}, up{0, 0, 1};
double (*hostHeight)(double, double, void*) = nullptr;   // the ground by the host, if it has hills
void* hostWho = nullptr;
double hostMost = 0;
bool ownEarth = true;                    // whether what lies on the Earth is this one's: the towers, the trees, the Gulf; not a host's (oc_begin)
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

void skylineReset(const Site& at) {
    ownEarth = true;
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
        town = {X, Y, 0, 0, towerCount, towerCount, c, s};
        int taken[TOWERS_MOST][2];
        for (int i = 0, n = 0; n < d.count && i < d.count * 9; ++i) {
            const double a = 6.2832 * chance(seed, i, 0, 1), far = d.wide * std::pow(chance(seed, i, 0, 2), 0.75);
            const int gx = (int)nearest(std::cos(a) * far / BLOCK), gy = (int)nearest(std::sin(a) * far / BLOCK);
            bool had = false;
            for (int j = 0; j < n; ++j) had = had || (taken[j][0] == gx && taken[j][1] == gy);
            if (had) continue;
            taken[n][0] = gx;
            taken[n++][1] = gy;
            const double u = gx * BLOCK, v = gy * BLOCK, off = std::hypot((double)gx, (double)gy) * BLOCK / d.wide;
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
}

void skylineNone() { townCount = towerCount = 0; field = false; ownEarth = false; seaHere(false); }

int townAbout(V3 at, double within) {
    int found = -1;
    double best = within;
    for (int i = 0; i < townCount; ++i) {
        const double off = std::hypot(at.x - towns[i].x, at.y - towns[i].y) - towns[i].out;
        if (off < best) { best = off; found = i; }
    }
    return found;
}
double townTall(int town) { return towns[town].top; }
double townWide(int town) { return towns[town].out; }
V3 inTown(int town, double u, double v) {
    const Town& t = towns[town];
    return {t.x + u * t.c - v * t.s, t.y + u * t.s + v * t.c, 0};
}

double clearOfTowers(int town, const Posed& p, double most) {
    double least = most;
    for (int i = towns[town].from; i < towns[town].to && least > -HULL_OUT; ++i) {
        const Tower& t = towers[i];
        const double dx = p.at.x - t.x, dy = p.at.y - t.y, dz = p.at.z - t.top, far = t.out + HULL_OUT + least;
        if (dx * dx + dy * dy > far * far || dz > HULL_OUT + least) continue;
        const double u = t.c * dx + t.s * dy, v = -t.s * dx + t.c * dy;
        if (std::fmax(std::fmax(std::fabs(u) - t.halfW, std::fabs(v) - t.halfD), dz) > HULL_OUT + least) continue;
        for (const V3& h : HULL) {
            const V3 o = p.x * h.x + p.y * h.y + p.z * h.z;
            const double a = std::fabs(u + t.c * o.x + t.s * o.y) - t.halfW, b = std::fabs(v - t.s * o.x + t.c * o.y) - t.halfD;
            least = std::fmin(least, std::fmax(std::fmax(a, b), dz + o.z));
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

bool amongTowers(int town, V3 at, double within, double over) {
    for (int i = towns[town].from; i < towns[town].to; ++i) {
        const Tower& t = towers[i];
        if (t.top + over > at.z && std::hypot(t.x - at.x, t.y - at.y) < t.out + within) return true;
    }
    return false;
}

bool hitsTower(const State& s) {
    if (!townCount || norm(s.r) - RE > 400) return false;
    const double t = timeOf(s);
    Posed p;
    p.at = fromStart(earthFixed(s.r, t));
    const int town = townAbout(p.at, HULL_OUT);
    if (town < 0) return false;
    p.x = alongStart(earthFixed(rot(s.q, {1, 0, 0}), t));
    p.y = alongStart(earthFixed(rot(s.q, {0, 1, 0}), t));
    p.z = alongStart(earthFixed(rot(s.q, {0, 0, 1}), t));
    return clearOfTowers(town, p, 1) < 0;
}

double reaches(V3 way) {
    double most = 0;
    for (const V3& h : HULL) most = std::fmax(most, dot(h, way));
    return most;
}

Passing passing(int town, const Posed& p, V3 v, double most, double far) {
    Passing w{most, {0, 0, 0}, -1, -1, -1, most, most, 0, most, far};
    double fast = std::hypot(v.x, v.y);
    const V3 h = fast > 1 ? V3{v.x / fast, v.y / fast, 0} : unit(V3{p.x.x, p.x.y, 1e-9}), side{h.y, -h.x, 0};   // the way it goes over the ground, and square to that, to its right
    const auto own = [&](V3 d) { return V3{dot(d, p.x), dot(d, p.y), dot(d, p.z)}; };
    const double right = reaches(own(side)), left = reaches(own(side * -1.0)), low = p.at.z - reaches(own({0, 0, -1})), speed = norm(v);
    double wallRight = most, wallLeft = most;
    for (int i = towns[town].from; i < towns[town].to; ++i) {
        const Tower& t = towers[i];
        const double dx = p.at.x - t.x, dy = p.at.y - t.y, off = std::hypot(dx, dy) - t.out;
        if (speed > 1) {   // into it, along the way it goes: the box, by its three pairs of faces, a craft's half height and a little wider
            const double at[3] = {t.c * dx + t.s * dy, -t.s * dx + t.c * dy, p.at.z}, go[3] = {(t.c * v.x + t.s * v.y) / speed, (-t.s * v.x + t.c * v.y) / speed, v.z / speed};
            const double lo[3] = {-t.halfW - 5, -t.halfD - 5, -1e4}, hi[3] = {t.halfW + 5, t.halfD + 5, t.top + 2};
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
        if (off < w.gap + HULL_OUT && p.at.z - t.top < w.gap + HULL_OUT) {
            for (const V3& q : HULL) {
                const V3 o = p.x * q.x + p.y * q.y + p.z * q.z;
                const double a = u + t.c * o.x + t.s * o.y, b = n - t.s * o.x + t.c * o.y, c = p.at.z + o.z - t.top;
                const double ea = std::fabs(a) - t.halfW, eb = std::fabs(b) - t.halfD, fa = std::fmax(0.0, ea), fb = std::fmax(0.0, eb), fc = std::fmax(0.0, c);
                const double clear = std::sqrt(fa * fa + fb * fb + fc * fc);
                if (clear >= w.gap) continue;
                w.gap = clear;
                const double wa = a > 0 ? -fa : fa, wb = b > 0 ? -fb : fb;
                w.way = clear > 1e-6 ? V3{t.c * wa - t.s * wb, t.s * wa + t.c * wb, -fc} * (1 / clear) : V3{0, 0, -1};
            }
        }
        if (std::fabs(u) < t.halfW && std::fabs(n) < t.halfD) {
            if (low >= t.top && low - t.top < w.over) { w.over = low - t.top; w.below = i; }
            continue;
        }
        if (low >= t.top) continue;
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

double groundHeight(V3 place, double t) {
    if (!hostHeight) return seaThere(place) ? seaHeight(place, t) : rangeHeight(place);   // a trough lies under the sphere, and there are no mountains in the sea
    return hostHeight(std::asin(clampd(place.z / std::fmax(norm(place), 1.0), -1, 1)) / D2R, std::atan2(place.y, place.x) / D2R, hostWho);
}
bool groundUneven(V3 place, double within) { return hostHeight != nullptr || rangeNear(place, within) || seaNear(place, within); }
double groundMost(V3 place, double within) {
    if (hostHeight) return hostMost;
    return std::fmax(rangeNear(place, within) ? rangeMost() : 0, seaNear(place, within) ? seaMost() : 0);
}
bool groundHilly(V3 place, double within, double t) { return hostHeight != nullptr || rangeNear(place, within) || seaRises(place, within, t); }
double groundLevel(V3 place, double within) { return hostHeight ? 0 : seaKept(place, within); }
double groundKept(V3 place, double t) { return !hostHeight && seaThere(place) ? seaKeptAt(place, t) : groundHeight(place, t); }

double groundHighest(V3 from, V3 to, double t, double over) {
    if (hostHeight) return std::fmax(groundHeight((from + to) * 0.5, t), groundHeight(to, t));   // asked no oftener than it must be: a host's is a grid of its own
    return std::fmax(rangeHighest(from, to, over), std::fmax(seaHeight((from + to) * 0.5, t), seaHeight(to, t)));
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
