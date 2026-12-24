// range.cpp — see orbit_range.h: the Range's ground. A coarse table of heights, made once by tools/range_make.cpp and packed into range_data.inc, read
// smoothly between its places; over it the floors of the Way's valleys, laid exactly; and what is finer. That is worked out at the corners of
// a net of triangles, and the ground is the net: so it costs a look-up, for the corners near by are kept once made. MIT.

#include "range.h"
#include "orbit_range.h"
#include "range_pack.h"
#include "range_rock.h"
#include "range_way.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>

namespace oc {

namespace {

#include "range_data.inc"   // RANGE_BYTES, RANGE_TEXT

const int CELLS = RANGE_CELLS, NET = (int)(RANGE_CELL / OC_RANGE_NET_M), SIDE = CELLS * NET;   // the net's squares to a table's cell, and in all
const int TILE = OC_RANGE_TILE, TILES = SIDE / TILE, KEPT = 32;                                // KEPT squared pieces are kept
static_assert(CELLS == OC_RANGE_TABLE && RANGE_UNITS == OC_RANGE_UNITS && RANGE_LAT == OC_RANGE_LAT && RANGE_LON == OC_RANGE_LON && RANGE_HALF == OC_RANGE_OUT_M, "the plan and the header tell of two places");

int16_t table[CELLS * CELLS];
bool ready = false;
std::vector<WayAt> way, outlet;
std::vector<double> told;                  // the Way, as oc_range_way_out has it
const int ROUGH = 256;                     // squares to a side of the index of what of the Way is near
int16_t nearWay[ROUGH * ROUGH], nearOut[ROUGH * ROUGH];
bool watered[ROUGH * ROUGH];               // whether a floor or water may be there

const int BLOCK = 4, BLOCKS = CELLS / BLOCK;   // cells to a side of the squares whose highest is known, and how many of those there are
const double MORE = 30;                    // m: what the ground may be over the table's highest there: the curve between its places, and what is finer (16.5 m at the most, of 49,000 of these squares looked at)
int16_t highest[BLOCKS * BLOCKS];
const int LEAN = CELLS / 2;                // and how steep the ground is, rise over run, LEANS to one, the steepest of it in every square of 64 m, of 128 and of 256
uint8_t leans[LEAN * LEAN + LEAN * LEAN / 4 + LEAN * LEAN / 16];
const double LEANS = 24, ROUGHER = 1.8;    // chosen: the net against the table's own steepest there. Of 64,000 squares the net is 1.7 times as steep in the middle, 3.2 times in one of a hundred

const int BROAD = 256, WIDER = 64;          // the mountains as the wind feels them, m: their mean height in every square of 256 m, and in every one of 1,024
float broad[BROAD * BROAD], wider[WIDER * WIDER];

const int TOLD = OC_RANGE_TOLD;            // numbers to a corner
int8_t wetted[CELLS * CELLS];              // how far within water each place of the table is, m, or under nought how far from it
const float UNMADE = -1;                   // a corner nobody has asked for yet: each is made when somebody does, for a look far ahead comes by a piece once
struct Piece { int i = -1, j = -1; float h[(TILE + 1) * (TILE + 1)]; };
Piece kept[KEPT * KEPT];

struct Axes { V3 e, n, u; };
Axes axesAt(double lat, double lon) {
    const double la = lat * D2R, lo = lon * D2R;
    const V3 u{std::cos(la) * std::cos(lo), std::cos(la) * std::sin(lo), std::sin(la)}, e{-std::sin(lo), std::cos(lo), 0};
    return {e, cross(u, e), u};
}
// The middle's own axes, written out, so that every build has them to the bit: the sine and the cosine are each library's own.
const Axes HERE{{0.963630453208623, -0.26723837607825685, 0}, {0.16268441570736955, 0.5866210517316024, 0.7933533402912352}, {-0.21201445831569038, -0.7644994388594178, 0.6087614290087207}};

double smooth(double from, double to, double x) {
    const double t = clampd((x - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
}

const double ABOUT = 3000;                 // m: how far from a line it is known to be near
void indexOf(const std::vector<WayAt>& line, int16_t* near) {   // the nearest place of a line to the middle of every rough square about it, else -1
    const double wide = 2 * RANGE_HALF / ROUGH;
    std::vector<float> best(ROUGH * ROUGH, (float)(ABOUT * ABOUT));
    for (int k = 0; k < ROUGH * ROUGH; ++k) near[k] = -1;
    const int reach = (int)(ABOUT / wide) + 1;
    for (size_t k = 0; k < line.size(); k += 4) {
        const int a = (int)((line[k].x + RANGE_HALF) / wide), b = (int)((line[k].y + RANGE_HALF) / wide);
        for (int j = b - reach < 0 ? 0 : b - reach; j <= b + reach && j < ROUGH; ++j)
            for (int i = a - reach < 0 ? 0 : a - reach; i <= a + reach && i < ROUGH; ++i) {
                const double dx = (i + 0.5) * wide - RANGE_HALF - line[k].x, dy = (j + 0.5) * wide - RANGE_HALF - line[k].y, d = dx * dx + dy * dy;
                if (d < best[(size_t)j * ROUGH + i]) { best[(size_t)j * ROUGH + i] = (float)d; near[j * ROUGH + i] = (int16_t)k; }
            }
    }
}

double cell(int i, int j) { return i < 0 || j < 0 || i >= CELLS || j >= CELLS ? 0 : table[(size_t)j * CELLS + i] * (1.0 / RANGE_UNITS); }

// The table between its places, by Catmull and Rom's curve each way: u, v in cells; and into gx and gy its slope there.
double coarse(double u, double v, double* gx, double* gy) {
    const int i = (int)std::floor(u), j = (int)std::floor(v);
    const double s = u - i, t = v - j;
    const auto weigh = [](double x, double* w, double* d) {
        const double x2 = x * x, x3 = x2 * x;
        w[0] = 0.5 * (-x3 + 2 * x2 - x); w[1] = 0.5 * (3 * x3 - 5 * x2 + 2); w[2] = 0.5 * (-3 * x3 + 4 * x2 + x); w[3] = 0.5 * (x3 - x2);
        d[0] = 0.5 * (-3 * x2 + 4 * x - 1); d[1] = 0.5 * (9 * x2 - 10 * x); d[2] = 0.5 * (-9 * x2 + 8 * x + 1); d[3] = 0.5 * (3 * x2 - 2 * x);
    };
    double a[4], da[4], b[4], db[4], h = 0, hx = 0, hy = 0;
    weigh(s, a, da);
    weigh(t, b, db);
    for (int q = 0; q < 4; ++q) {
        double row = 0, slope = 0;
        for (int p = 0; p < 4; ++p) { const double c = cell(i - 1 + p, j - 1 + q); row += a[p] * c; slope += da[p] * c; }
        h += b[q] * row;
        hx += b[q] * slope;
        hy += db[q] * row;
    }
    *gx = hx * (1 / RANGE_CELL);
    *gy = hy * (1 / RANGE_CELL);
    return h;
}

struct Beside { double off, side, z, floor, s, fall; bool any, lake; int k; };   // m from a line; the same with a sign, right of it over nought; and what the line has there. fall: m along it past the lip of the falls
double lip = -1e9, under = 0, ends = 0;    // m along the Way: where the falls are; the pool's height under them; and where the lake over them begins
Beside beside(const std::vector<WayAt>& line, const int16_t* near, double x, double y, bool closed) {
    const double wide = 2 * RANGE_HALF / ROUGH;
    const int i = (int)clampd(std::floor((x + RANGE_HALF) / wide), 0, ROUGH - 1), j = (int)clampd(std::floor((y + RANGE_HALF) / wide), 0, ROUGH - 1), n = (int)line.size();
    int k = near[j * ROUGH + i];
    if (k < 0) return {1e9, 0, 0, 0, 0, 1e9, false, false, -1};
    const auto far = [&](int a) { const double dx = line[(size_t)a].x - x, dy = line[(size_t)a].y - y; return dx * dx + dy * dy; };
    const auto next = [&](int a, int by) { return closed ? (a + by + n) % n : a + by < 0 ? 0 : a + by >= n ? n - 1 : a + by; };
    double best = far(k);
    for (int by : {8, 4, 2, 1})   // down to the nearest of its places
        for (int way_ : {-by, by})
            for (int o = next(k, way_); far(o) < best; o = next(o, way_)) { best = far(o); k = o; }
    // and between it and the next
    const WayAt& a = line[(size_t)k];
    const double along = (x - a.x) * a.hx + (y - a.y) * a.hy;
    const WayAt& b = line[(size_t)next(k, along > 0 ? 1 : -1)];
    const double gap = std::sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)), t = gap > 1 ? clampd(std::fabs(along) / gap, 0, 1) : 0;
    const double px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t, off = std::sqrt((x - px) * (x - px) + (y - py) * (y - py)), across = (x - px) * a.hy - (y - py) * a.hx;
    const bool seam = std::fabs(b.s - a.s) > 200;   // of the loop
    Beside o{off, across >= 0 ? off : -off, a.z + (b.z - a.z) * t, a.floor + (b.floor - a.floor) * t, seam ? a.s : a.s + (b.s - a.s) * t, 1e9, true, false, k};
    o.lake = closed && a.s > lip - 1 && a.s < ends;
    if (closed && std::fabs(o.s - lip) < 500) {   // the falls stand in a horseshoe, further up in the middle than at the sides
        o.fall = o.s - lip + off * off / 190;
        o.z = under + (RANGE_LAKE - under) * smooth(-11, 0, o.fall);
        o.lake = o.fall > 0;
    }
    return o;
}

// The ground with the valleys' floors laid level into it across, for the packing is off by a metre or two; and how far within water a place is, m.
struct Laid { double h, wet; bool lake; };   // lake: its shore is near, which the table has by its bed
const double FAR = -100, ICE = 27;         // wet, where no water is near; and that much under it where the ground is ice
Laid laid(double h, double x, double y, bool fine) {
    double wet = FAR;
    bool lake = false;
    const Beside o = beside(outlet, nearOut, x, y, false), w = beside(way, nearWay, x, y, true);
    const auto river = [&](const Beside& b, int on) {   // cut into whatever is there; its banks a man's height or two over the water, lower on one side than the other
        const Bed bed = bedAt(b.s, b.floor, on);
        if (bed.half <= 0) return;
        const double d = std::fabs(b.side - bed.aside) / std::sqrt(1 + bed.turn * bed.turn) - bed.half;
        wet = std::fmax(wet, -d);
        const double low = (b.side - bed.aside) * bed.aside > 0 ? 0 : 1, bank = b.z + (1.0 + 1.5 * (1 - low)) * smooth(0, 9 + 26 * low, d);
        if (d < 0) h = b.z;
        else if (fine || d < 24) h = b.z + (std::fmax(h, bank) - b.z) * smooth(0, 10 + 24 * low, d);
    };
    if (o.any) { const double k = smooth(1.1 * o.floor, 0.86 * o.floor, o.off), z = o.z; if (h > z + 12 || h < z) h += (clampd(h, z, z + 12) - h) * k; }
    if (o.any && o.off < o.floor) river(o, 1);
    if (w.any && w.s > 0) {
        if (w.fall < 400) {   // about the falls the floor is what they make it
            h += (w.z - h) * smooth(1.12 * w.floor, 0.90 * w.floor, w.off);
            if (w.fall > -1) { if (w.off < w.floor) wet = std::fmax(wet, 30.0); }
            else {   // the pool they have dug, round at its lower end
                const double a = (w.fall + 270) / 270, b = w.off / (0.88 * w.floor), d = a > 0 ? (1 - std::sqrt((1 - a) * (1 - a) + b * b)) * 110 : FAR;
                if (d > -40) { wet = std::fmax(wet, d); h = d > 0 ? w.z : w.z + (std::fmax(h, w.z + 1.5) - w.z) * smooth(0, 14, -d); }
            }
        } else if (!w.lake && w.off < 1.1 * w.floor) {
            const bool dry = w.s > RANGE_SNOUT && w.s < RANGE_SPRING;   // heaps of stones, and ice, which are the table's own
            h += (clampd(h, w.z - (dry ? 16 : 0), w.z + (dry || w.floor > 380 ? 40 : 14)) - h) * smooth(1.1 * w.floor, 0.86 * w.floor, w.off);
            if (dry) h += (clampd(h, w.z - 3, w.z + 5) - h) * smooth(0.40 * w.floor, 0.10 * w.floor, w.off);   // and under the line itself as high as that is told
        }
        if (w.lake && w.off < 1.7 * w.floor + 60 && h < RANGE_LAKE + 60) { lake = w.fall > 40; wet = std::fmax(wet, clampd((RANGE_LAKE - h) * 1.5, FAR, 127)); if (h < RANGE_LAKE) h = RANGE_LAKE; }
        else if (w.off < w.floor) river(w, 0);
        if (wet <= FAR && w.s > RANGE_SNOUT && w.s < RANGE_ICE && w.off < 0.9 * w.floor) {   // more of it the nearer the middle, so that a picture knows where it is on the ice
            const double q = w.off / (0.9 * w.floor);
            wet = FAR - ICE * smooth(RANGE_SNOUT, RANGE_SNOUT + 60, w.s) * smooth(RANGE_ICE, RANGE_ICE - 500, w.s) * (0.12 * smooth(1, 0.95, q) + 0.88 * (1 - q * q));
        }
    }
    return {h, wet, lake};
}
void layFloors(int from, int to) {   // the rough squares' rows from one to another
    const double wide = 2 * RANGE_HALF / ROUGH;
    const int per = CELLS / ROUGH;
    for (int b = from; b < to; ++b)
        for (int a = 0; a < ROUGH; ++a) {
            const double mx = (a + 0.5) * wide - RANGE_HALF, my = (b + 0.5) * wide - RANGE_HALF, corner = 0.7072 * wide;
            bool any = false;
            const auto within = [&](const std::vector<WayAt>& line, int k) { if (k >= 0) { const WayAt& l = line[(size_t)k]; const double dx = l.x - mx, dy = l.y - my, far = 1.7 * l.floor + corner + 120; any = any || dx * dx + dy * dy < far * far; } };
            within(way, nearWay[b * ROUGH + a]);
            within(outlet, nearOut[b * ROUGH + a]);
            watered[b * ROUGH + a] = any;
            if (!any) continue;
            for (int j = b * per; j < (b + 1) * per; ++j)
                for (int i = a * per; i < (a + 1) * per; ++i) {
                    int16_t& c = table[j * CELLS + i];
                    const Laid f = laid(c * (1.0 / RANGE_UNITS), i * RANGE_CELL - RANGE_HALF, j * RANGE_CELL - RANGE_HALF, false);
                    c = (int16_t)std::floor(clampd(f.h, 0, OC_RANGE_TOP_M) * RANGE_UNITS + 0.5);
                    wetted[j * CELLS + i] = (int8_t)std::floor(clampd(f.wet, -127, 127) + 0.5);
                }
        }
}

// The ground at a corner of the net: OC_RANGE_TOLD numbers (orbit_range.h).
float corner(int i, int j, float* told_ = nullptr, double apart = OC_RANGE_NET_M) {
    float none[TOLD], *t = told_ ? told_ : none;
    t[0] = t[1] = 0;
    t[2] = (float)FAR;
    if (i <= 0 || j <= 0 || i >= SIDE || j >= SIDE) return 0;
    rock::Place p{i * OC_RANGE_NET_M - RANGE_HALF, j * OC_RANGE_NET_M - RANGE_HALF, 0, 0, 0};
    p.h = clampd(coarse((double)i / NET, (double)j / NET, &p.gx, &p.gy), 0, OC_RANGE_TOP_M);
    if (p.h <= 0) return 0;
    double h = p.h;
    const double own = rock::detail(p, apart), wider = told_ ? (apart < OC_RANGE_WIDE_M ? rock::detail(p, OC_RANGE_WIDE_M) : own) : 0;
    t[1] = (float)clampd(p.h + wider, 0, OC_RANGE_TOP_M);
    const double wide = 2 * RANGE_HALF / ROUGH;
    if (watered[(int)((p.y + RANGE_HALF) / wide) * ROUGH + (int)((p.x + RANGE_HALF) / wide)]) {
        const Laid f = laid(h, p.x, p.y, true);
        t[2] = (float)f.wet;
        // the lake's shore as the table has it, where its bed is; between its places, by a straight line
        const int a = i / NET, b = j / NET;
        const double u = (double)(i % NET) / NET, v = (double)(j % NET) / NET;
        const auto w = [&](int q, int r) { return (double)wetted[(size_t)(b + r) * CELLS + a + q]; };
        const double lake = (w(0, 0) * (1 - u) + w(1, 0) * u) * (1 - v) + (w(0, 1) * (1 - u) + w(1, 1) * u) * v;
        if (f.lake) t[2] = (float)lake;
        const double dry = smooth(0, 30, -(double)t[2]);
        double land = f.h;
        if (f.lake && t[2] <= 0) land = RANGE_LAKE + (std::fmax(land, RANGE_LAKE + 0.4) - RANGE_LAKE) * smooth(0, 36, -(double)t[2]);   // a shore, and no cut bank
        h = t[2] > 0 ? (f.lake ? RANGE_LAKE : f.h) : land + own * dry;
        t[1] = (float)clampd(t[2] > 0 ? h : land + wider * dry, 0, OC_RANGE_TOP_M);
    } else h += own;
    return t[0] = (float)clampd(h, 0, OC_RANGE_TOP_M);
}

// The land made from what is packed, once: in lots of a few milliseconds, for a picture that has the time between two of its frames, or all at once
// for whoever wants it now. Nothing of it depends on which.
struct Making { int step = 0, row = 0; std::vector<uint8_t> packed; RangeUnpacker land; };
Making* making = nullptr;
int leanAt(int i, int j) {   // the square of what a place of the table has over or under the next ones east and north
    if (i < 0 || j < 0 || i >= CELLS - 1 || j >= CELLS - 1) return 0;
    const int16_t* c = &table[j * CELLS + i];
    const int e = c[1] - c[0], n = c[CELLS] - c[0];
    return e * e + n * n;
}
void makeSome() {
    if (!making) making = new Making;
    Making& m = *making;
    const auto rows = [&](int all, int lot, auto each) {   // so many of all the rows, and then the next step
        for (int k = 0; k < lot && m.row < all; ++k) each(m.row++);
        if (m.row >= all) { m.row = 0; ++m.step; }
    };
    switch (m.step) {
    case 0: {
        m.packed.assign((size_t)RANGE_BYTES + 2, 0);
        size_t at = 0;
        for (const char* piece : RANGE_TEXT)
            for (const char* c = piece; c[0] && at < (size_t)RANGE_BYTES; c += 4, at += 3) {
                const uint32_t v = (uint32_t)rangeSix(c[0]) | (uint32_t)rangeSix(c[1]) << 6 | (uint32_t)rangeSix(c[2]) << 12 | (uint32_t)rangeSix(c[3]) << 18;
                m.packed[at] = (uint8_t)v;
                m.packed[at + 1] = (uint8_t)(v >> 8);
                m.packed[at + 2] = (uint8_t)(v >> 16);
            }
        m.step = m.land.begin(m.packed.data(), RANGE_BYTES, table, CELLS) ? 1 : 2;
        break;
    }
    case 1:
        if (!m.land.some(60000)) break;
        if (!m.land.whole) std::memset(table, 0, sizeof table);   // a plain where the mountains were: a test sees it
        ++m.step;
        break;
    case 2:
        way = rangeWay();
        outlet = rangeOutlet();
        told.clear();
        for (const WayAt& w : way) for (double v : {w.x, w.y, w.z, w.floor, w.rim, w.s, w.hx, w.hy}) told.push_back(v);
        for (size_t k = 1; k < way.size(); ++k) if (way[k].fall > 0) { lip = ends = way[k].s; under = way[k - 1].z; }
        for (const WayAt& w : way) if (w.s > lip && w.z < RANGE_LAKE + 0.6 && w.s < ends + 60) ends = w.s;
        ++m.step;
        break;
    case 3:
        indexOf(way, nearWay);
        indexOf(outlet, nearOut);
        std::memset(wetted, (int)FAR, sizeof wetted);
        ++m.step;
        break;
    case 4: rows(ROUGH, 8, [](int b) { layFloors(b, b + 1); }); break;
    case 5:   // and it runs out to nothing before its edge
        rows(CELLS, 256, [](int j) {
            const double edge = RANGE_OUT - 1500;
            for (int i = 0; i < CELLS; ++i) {
                const double x = i * RANGE_CELL - RANGE_HALF, y = j * RANGE_CELL - RANGE_HALF, q = x * x + y * y;
                if (q > edge * edge) table[j * CELLS + i] = (int16_t)(table[j * CELLS + i] * (1 - smooth(edge, RANGE_OUT - 200, std::sqrt(q))));
            }
        });
        break;
    case 6:
        rows(BLOCKS, 64, [](int b) {
            for (int a = 0; a < BLOCKS; ++a) {
                int high = 0;
                for (int j = b * BLOCK - 1; j <= (b + 1) * BLOCK + 1; ++j) for (int i = a * BLOCK - 1; i <= (a + 1) * BLOCK + 1; ++i) if (i >= 0 && j >= 0 && i < CELLS && j < CELLS && table[j * CELLS + i] > high) high = table[j * CELLS + i];
                highest[b * BLOCKS + a] = (int16_t)high;
            }
        });
        break;
    case 7:
        rows(LEAN, 96, [](int b) { for (int a = 0; a < LEAN; ++a) leans[b * LEAN + a] = (uint8_t)std::fmin(255.0, std::sqrt((double)std::max(std::max(leanAt(2 * a, 2 * b), leanAt(2 * a + 1, 2 * b)), std::max(leanAt(2 * a, 2 * b + 1), leanAt(2 * a + 1, 2 * b + 1)))) * (ROUGHER * LEANS / (RANGE_CELL * RANGE_UNITS)) + 0.5); });
        break;
    case 8:
        rows(BROAD, 64, [](int b) {
            const int per = CELLS / BROAD, over = BROAD / WIDER;
            if (b == 0) std::memset(wider, 0, sizeof wider);
            for (int a = 0; a < BROAD; ++a) {
                int sum = 0;
                for (int j = b * per; j < (b + 1) * per; ++j) for (int i = a * per; i < (a + 1) * per; ++i) sum += table[j * CELLS + i];
                broad[b * BROAD + a] = (float)(sum * (1.0 / (RANGE_UNITS * per * per)));
                wider[(b / over) * WIDER + a / over] += broad[b * BROAD + a] * (1.0f / (over * over));
            }
        });
        break;
    default:
        for (int n = LEAN / 2, k = 0; n >= LEAN / 4; k = 1, n /= 2) {
            const uint8_t* from = leans + (k ? LEAN * LEAN : 0);
            uint8_t* to = leans + LEAN * LEAN + (k ? LEAN * LEAN / 4 : 0);
            for (int b = 0; b < n; ++b) for (int a = 0; a < n; ++a) to[b * n + a] = std::max(std::max(from[2 * b * 2 * n + 2 * a], from[2 * b * 2 * n + 2 * a + 1]), std::max(from[(2 * b + 1) * 2 * n + 2 * a], from[(2 * b + 1) * 2 * n + 2 * a + 1]));
        }
        delete making;
        making = nullptr;
        ready = true;
    }
}
void prepare() { while (!ready) makeSome(); }

Piece& piece(int a, int b) {   // of the net: the corners of it that have been made
    Piece& p = kept[(b & (KEPT - 1)) * KEPT + (a & (KEPT - 1))];
    if (p.i == a && p.j == b) return p;
    p.i = a;
    p.j = b;
    for (float& h : p.h) h = UNMADE;
    return p;
}

}   // namespace

bool rangeNear(V3 place, double within) {
    const double up = dot(place, HERE.u), out = (RANGE_OUT + within) * 1.01;
    return up > 0 && dot(place, place) - up * up < out * out * (dot(place, place) / (RE * RE));
}

RangeMap rangeMap(V3 place) {
    const double k = RE / norm(place);
    return {dot(place, HERE.e) * k, dot(place, HERE.n) * k};
}
V3 rangePlace(double x, double y) { return (HERE.e * x + HERE.n * y + HERE.u * std::sqrt(RE * RE - x * x - y * y)) * (1 / RE); }

double rangeGround(double x, double y) {
    if (x * x + y * y >= RANGE_OUT * RANGE_OUT) return 0;
    prepare();
    const double u = (x + RANGE_HALF) * (1 / OC_RANGE_NET_M), v = (y + RANGE_HALF) * (1 / OC_RANGE_NET_M);
    const int i = (int)u, j = (int)v;
    const double s = u - i, t = v - j;
    float* h = piece(i / TILE, j / TILE).h + (j % TILE) * (TILE + 1) + i % TILE;
    const auto at = [&](int p, int q) { float& c = h[q * (TILE + 1) + p]; if (c == UNMADE) c = corner(i + p, j + q); return (double)c; };
    const double sw = at(0, 0), ne = at(1, 1);
    if (s >= t) { const double se = at(1, 0); return sw + (se - sw) * s + (ne - se) * t; }
    const double nw = at(0, 1);
    return sw + (nw - sw) * t + (ne - nw) * s;
}

namespace {
double steepAbout(const RangeMap& m, double within) {   // in squares small enough that what is further off does not come into it
    const int level = within <= 40 ? 0 : within <= 170 ? 1 : within <= 220 ? 2 : 3, n = CELLS >> level;
    const double wide = RANGE_CELL * (1 << level);
    const auto at = [&](double v) { return (int)clampd(std::floor((v + RANGE_HALF) / wide), 0, n - 1); };
    const uint8_t* told_ = leans + (level == 1 ? 0 : level == 2 ? LEAN * LEAN : LEAN * LEAN + LEAN * LEAN / 4);
    int most = 0;
    for (int j = at(m.y - within); j <= at(m.y + within); ++j) for (int i = at(m.x - within); i <= at(m.x + within); ++i) most = std::max(most, level ? (int)told_[j * n + i] : leanAt(i, j));
    return level ? most * (1 / LEANS) : std::sqrt((double)most) * (ROUGHER / (RANGE_CELL * RANGE_UNITS));
}
}   // namespace
double rangeSteep(V3 place, double within) {
    if (!rangeNear(place, 0)) return 0;
    prepare();
    return steepAbout(rangeMap(place), std::fmin(within, 256));
}
// What lies in a ring about the place is at least as far as the ring's inner edge; and it stands no higher than the steepest ground within its outer edge can
// have risen by there.
double rangeOff(V3 place, double clear) {
    if (!rangeNear(place, 0)) return clear;
    prepare();
    const RangeMap m = rangeMap(place);
    double off = clear, inner = 0;
    for (double outer : {32.0, 64.0, 128.0, 256.0}) {
        if (inner >= off) break;
        off = std::fmin(off, std::fmax(inner, clear - outer * steepAbout(m, outer)));
        inner = outer;
    }
    return off;
}

double rangeHighest(V3 from, V3 to, double over) {
    if (!rangeNear(from, 1000)) return 0;
    prepare();
    const RangeMap a = rangeMap(from), b = rangeMap(to);
    const double wide = BLOCK * RANGE_CELL;
    const auto at = [&](double v) { return (int)clampd(std::floor((v + RANGE_HALF) / wide), 0, BLOCKS - 1); };
    int most = 0;
    for (int j = at(std::fmin(a.y, b.y)); j <= at(std::fmax(a.y, b.y)); ++j) for (int i = at(std::fmin(a.x, b.x)); i <= at(std::fmax(a.x, b.x)); ++i) if (highest[j * BLOCKS + i] > most) most = highest[j * BLOCKS + i];
    if (most == 0 || most * (1.0 / RANGE_UNITS) + MORE <= over) return std::fmin(over, most * (1.0 / RANGE_UNITS) + MORE);
    const int n = 1 + (int)(std::sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)) / 14);
    double found = 0;
    for (int k = 0; k <= n; ++k) found = std::fmax(found, rangeGround(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n));
    return found;
}
double rangeHeight(V3 place) {
    if (!rangeNear(place, 0)) return 0;
    const RangeMap m = rangeMap(place);
    return rangeGround(m.x, m.y);
}
double rangeMost() { return OC_RANGE_TOP_M; }

namespace {
// A square net of heights between its middles, by the cubic B-spline, which rounds what it passes; and its slope.
double rounded(const float* h, int n, double x, double y, double* gx, double* gy) {
    const double cell = 2 * RANGE_HALF / n, u = (x + RANGE_HALF) / cell - 0.5, v = (y + RANGE_HALF) / cell - 0.5, fu = std::floor(u), fv = std::floor(v);
    double a[4], da[4], b[4], db[4], sum = 0;
    const auto weigh = [](double t, double* w, double* d) {
        const double q = 1 - t;
        w[0] = q * q * q / 6; w[1] = (3 * t * t * t - 6 * t * t + 4) / 6; w[2] = (3 * q * q * q - 6 * q * q + 4) / 6; w[3] = t * t * t / 6;
        d[0] = -q * q / 2; d[1] = (3 * t * t - 4 * t) / 2; d[2] = -(3 * q * q - 4 * q) / 2; d[3] = t * t / 2;
    };
    weigh(u - fu, a, da);
    weigh(v - fv, b, db);
    *gx = *gy = 0;
    for (int q = 0; q < 4; ++q) for (int p = 0; p < 4; ++p) {
        const int i = (int)fu - 1 + p, j = (int)fv - 1 + q;
        const double z = i < 0 || j < 0 || i >= n || j >= n ? 0 : h[j * n + i];
        sum += a[p] * b[q] * z;
        *gx += da[p] * b[q] * z / cell;
        *gy += a[p] * db[q] * z / cell;
    }
    return sum;
}
}   // namespace
bool rangeWind(V3 place, double* east, double* north, double* up, double* rough) {
    const double high = norm(place) - RE;
    if (high > 9000 || !rangeNear(place, 0)) return false;
    prepare();
    const RangeMap m = rangeMap(place);
    double gx, gy, none;
    const double ground = rounded(broad, BROAD, m.x, m.y, &gx, &gy), about = rounded(wider, WIDER, m.x, m.y, &none, &none);
    const double over = std::fmax(0.0, high - ground), near = std::exp(-over / 550), fast = std::sqrt(*east * *east + *north * *north), climbs = *east * gx + *north * gy;   // m/s: what the wind would have to climb at to follow the ground
    // chosen: a crest three hundred metres over the land about it has half as much wind again, a valley as far under it a half; and near the ground there is less of it
    const double f = clampd(1 + 0.5 * (ground - about) / 300 * near, 0.3, 1.7) * (0.45 + 0.55 * smooth(0, 160, over));
    const double lee = fast > 0.1 ? smooth(0.12, 0.55, -climbs / fast) * near : 0;
    *up = clampd(climbs, -0.8 * fast, 0.8 * fast) * near;
    *east *= f;
    *north *= f;
    *rough = 1 + 1.6 * lee;
    return true;
}

bool rangeAlong(V3 place, V3 v, double* turn, double* rise, double* sure) {
    if (!rangeNear(place, 0)) return false;
    prepare();
    const RangeMap m = rangeMap(place);
    const Beside w = beside(way, nearWay, m.x, m.y, true);
    if (!w.any) return false;
    const WayAt& a = way[(size_t)w.k];
    const double vx = dot(v, HERE.e), vy = dot(v, HERE.n), fast = std::fmax(60.0, std::sqrt(vx * vx + vy * vy)), on = (vx * a.hx + vy * a.hy) / fast;
    *sure = std::fmin((std::fabs(on) - 0.60) / 0.28, (w.floor + 100 - w.off) / (0.45 * w.floor + 60));
    if (*sure <= 0) return false;
    const int n = (int)way.size(), sign = on > 0 ? 1 : -1;
    const auto at = [&](int by) -> const WayAt& { return way[(size_t)(((w.k + sign * by) % n + n) % n)]; };
    // the line's own bend a moment on, for it takes that long to roll into it; and what brings it back to the line (test_range.cpp, Pilot, which flies the whole of it so)
    const int ahead = (int)(1.1 * fast / 25);
    const WayAt &p = at(ahead - 3), &q = at(ahead + 3);
    const double bend = (p.hx * q.hy - p.hy * q.hx) / std::fmax(50.0, std::sqrt((q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y)));
    const double left = -sign * w.side, drift = sign * (-vx * a.hy + vy * a.hx);
    *turn = fast * fast * bend - clampd(0.16 * left, -12, 12) - clampd(0.62 * drift, -22, 22);
    // and sixty metres over the water, or the glacier, in the seconds to come
    const double up = norm(place) - RE;
    double most = -1e9;
    for (double t : {0.0, 1.5, 3.0, 5.0}) most = std::fmax(most, (at((int)(t * fast / 25)).z + 60 - up) / (t + 1.6));
    *rise = clampd(most, -0.2 * fast, 0.4 * fast);
    return true;
}

}   // namespace oc

extern "C" {

double oc_range_height(double lat, double lon) {
    if (!std::isfinite(lat) || !std::isfinite(lon)) return 0;
    return oc::rangeHeight(oc::axesAt(lat, lon).u * oc::RE);
}
int oc_range_ready(void) { if (!oc::ready) oc::makeSome(); return oc::ready; }
const short* oc_range_table(void) { oc::prepare(); return oc::table; }
const float* oc_range_wide(int i, int j) {
    static float h[(OC_RANGE_TILE + 1) * (OC_RANGE_TILE + 1) * OC_RANGE_TOLD];
    const int per = (int)(OC_RANGE_WIDE_M / OC_RANGE_NET_M), n = oc::SIDE / per / OC_RANGE_TILE;
    oc::prepare();
    float* t = h;
    for (int q = 0; q <= OC_RANGE_TILE; ++q) for (int p = 0; p <= OC_RANGE_TILE; ++p, t += OC_RANGE_TOLD) {
        t[0] = t[1] = 0;
        t[2] = (float)oc::FAR;
        if (i >= 0 && j >= 0 && i < n && j < n) oc::corner((i * OC_RANGE_TILE + p) * per, (j * OC_RANGE_TILE + q) * per, t, OC_RANGE_WIDE_M);
    }
    return h;
}
const signed char* oc_range_wet(void) { oc::prepare(); return oc::wetted; }
const float* oc_range_tile(int i, int j) {
    static float h[(OC_RANGE_TILE + 1) * (OC_RANGE_TILE + 1) * OC_RANGE_TOLD];
    if (i < 0 || j < 0 || i >= oc::TILES || j >= oc::TILES) { std::memset(h, 0, sizeof h); return h; }
    oc::prepare();
    float *t = h, *keep = oc::piece(i, j).h;   // the craft will want this ground too
    for (int q = 0; q <= OC_RANGE_TILE; ++q) for (int p = 0; p <= OC_RANGE_TILE; ++p, t += OC_RANGE_TOLD) *keep++ = oc::corner(i * OC_RANGE_TILE + p, j * OC_RANGE_TILE + q, t);
    return h;
}
const double* oc_range_way_out(void) { oc::prepare(); return oc::told.data(); }
int oc_range_way_out_len(void) { oc::prepare(); return (int)oc::told.size(); }

}
