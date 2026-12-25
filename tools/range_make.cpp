// range_make.cpp — makes the Range's mountains, once, on somebody's own machine: the plan's valleys (core/range_plan.h) are held at their heights
// while the land between them is raised and worn down by its own rivers until every slope has one; then ice widens the high valleys, rock falls from
// the walls and lies at their feet, the gorge and the lake's bed are cut and the streams spread their fans on the valley floors; and what comes of it is
// packed small into core/range_data.inc, which the core unpacks (core/range_pack.h). Not part of the build of anything. MIT.
//
//   g++ -O3 -march=native -std=c++17 -Icore tools/range_make.cpp -o build/range_make -lpthread && build/range_make core/range_data.inc [folder] [stage]
//
// With a folder it leaves there what it made on the way (raw heights), and with a stage it takes the land up from there: "worn" after the rivers.
//
// The wearing down is the stream power law, a river cutting as the root of the land it drains times its slope, solved one step at a time from
// the mouth upward (Braun and Willett 2013), with water led out of every hollow over its lowest sill (Barnes and others 2014), and no
// slope left steeper than its rock can stand. It goes from a coarse net of places to a fine one, each net turned another way and its places strewn
// about, or the water would learn the net's eight directions.

#include "range_pack.h"
#include "range_plan.h"
#include "range_way.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <string>
#include <thread>
#include <vector>

using namespace oc;

namespace {

const auto BEGAN = std::chrono::steady_clock::now();
double secs() { return std::chrono::duration<double>(std::chrono::steady_clock::now() - BEGAN).count(); }

double clamp(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
double smooth(double a, double b, double v) { const double t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

void rows(int n, const std::function<void(int)>& row) {   // every row of a square, shared out among four hands; none may lean on another's
    std::vector<std::thread> all;
    for (int k = 0; k < 4; ++k) all.emplace_back([&, k] { for (int j = k; j < n; j += 4) row(j); });
    for (std::thread& t : all) t.join();
}

// ---- noise: gradients from a hash of whole numbers ----------------------------------------------------------------

uint32_t mix(uint32_t x, uint32_t y, uint32_t seed) {
    uint32_t h = seed ^ x * 0x8da6b343u ^ y * 0xd8163841u;
    h = (h ^ (h >> 13)) * 0x5bd1e995u;
    h = (h ^ (h >> 15)) * 0x27d4eb2du;
    return h ^ (h >> 16);
}
double noise(double x, double y, uint32_t seed) {   // -1 to 1, nought at whole places
    static const std::vector<std::pair<float, float>> WAYS = [] { std::vector<std::pair<float, float>> w; for (int i = 0; i < 256; ++i) w.emplace_back((float)std::cos(i * 0.02454369), (float)std::sin(i * 0.02454369)); return w; }();
    const double fx = std::floor(x), fy = std::floor(y), u = x - fx, v = y - fy;
    const int ix = (int)fx, iy = (int)fy;
    const auto g = [&](int a, int b) { const auto& w = WAYS[mix((uint32_t)(ix + a), (uint32_t)(iy + b), seed) & 255]; return w.first * (u - a) + w.second * (v - b); };
    const double su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
    const double p = g(0, 0), q = g(1, 0), r = g(0, 1), s = g(1, 1);
    return 1.5 * (p + (q - p) * su + (r - p + (s - r - q + p) * su) * sv);
}
double fbm(double x, double y, int octaves, uint32_t seed, double gain = 0.5) {
    double sum = 0, a = 1, all = 0;
    for (int i = 0; i < octaves; ++i) { sum += a * noise(x, y, seed + 101 * i); all += a; a *= gain; const double t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t; }
    return sum / all;
}

// ---- the lines of the plan ------------------------------------------------------------------------------------

struct Line {   // with an index, so that what is nearest on it to a place is found at once
    std::vector<WayAt> at;
    bool closed;
    static constexpr int N = 512;
    std::vector<int> near;
    Line(std::vector<WayAt> l, bool c) : at(std::move(l)), closed(c), near((size_t)N * N, -1) {
        const double wide = 2 * RANGE_HALF / N;
        rows(N, [&](int j) { for (int i = 0; i < N; ++i) { const double x = (i + 0.5) * wide - RANGE_HALF, y = (j + 0.5) * wide - RANGE_HALF; double best = 1e30; for (size_t k = 0; k < at.size(); k += 6) { const double d = (at[k].x - x) * (at[k].x - x) + (at[k].y - y) * (at[k].y - y); if (d < best) { best = d; near[(size_t)j * N + i] = (int)k; } } } });
    }
    struct Beside { double off, side; int k; };   // m from it; +1 right of it, -1 left; and the place on it
    Beside beside(double x, double y) const {
        const double wide = 2 * RANGE_HALF / N;
        const int n = (int)at.size(), i = (int)clamp((x + RANGE_HALF) / wide, 0, N - 1), j = (int)clamp((y + RANGE_HALF) / wide, 0, N - 1);
        int k = near[(size_t)j * N + i];
        const auto far = [&](int a) { const double dx = at[(size_t)a].x - x, dy = at[(size_t)a].y - y; return dx * dx + dy * dy; };
        const auto next = [&](int a, int by) { return closed ? (a + by + n) % n : a + by < 0 ? 0 : a + by >= n ? n - 1 : a + by; };
        double best = far(k);
        for (int by : {16, 8, 4, 2, 1}) for (int way : {-by, by}) for (int o = next(k, way); far(o) < best; o = next(o, way)) { best = far(o); k = o; }
        const WayAt& w = at[(size_t)k];
        const double across = (x - w.x) * w.hy - (y - w.y) * w.hx, along = (x - w.x) * w.hx + (y - w.y) * w.hy;
        return {std::fabs(along) < 16 ? std::fabs(across) : std::sqrt(best), across >= 0 ? 1.0 : -1.0, k};
    }
};

// ---- the land -------------------------------------------------------------------------------------------------

struct Land {
    int n;                       // places a side
    double cell, c = 1, s = 0;   // m between them, and the net's turn
    std::vector<float> h, held;  // the height, and where it is held, that height (else a large number under nought)
    std::vector<float> lift, hard, steep;   // how fast it rises, m a step; how much its rock resists the rivers; and the steepest it stands
    std::vector<float> ox, oy;   // where in its cell each place really is, in cells
    size_t all() const { return (size_t)n * n; }
    void place(int i, int j, double* x, double* y) const {
        const size_t k = (size_t)j * n + i;
        const double u = (i + (ox.empty() ? 0 : ox[k])) * cell - RANGE_HALF, v = (j + (oy.empty() ? 0 : oy[k])) * cell - RANGE_HALF;
        *x = c * u - s * v;
        *y = s * u + c * v;
    }
    double far(int k, int o) const { const double a = o % n - k % n + (ox.empty() ? 0 : ox[(size_t)o] - ox[(size_t)k]), b = o / n - k / n + (oy.empty() ? 0 : oy[(size_t)o] - oy[(size_t)k]); return cell * std::sqrt(a * a + b * b); }
    double read(const std::vector<float>& f, double u, double v) const {
        u = clamp(u, 0, n - 1.001);
        v = clamp(v, 0, n - 1.001);
        const int i = (int)u, j = (int)v;
        const double p = u - i, q = v - j;
        const size_t k = (size_t)j * n + i;
        return (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + n] * (1 - p) + f[k + n + 1] * p) * q;
    }
    double at(double x, double y) const {   // the height there, from places that are not where a net's are: first which they are
        const double u0 = (c * x + s * y + RANGE_HALF) / cell, v0 = (-s * x + c * y + RANGE_HALF) / cell;
        double u = u0, v = v0;
        if (!ox.empty()) for (int k = 0; k < 7; ++k) { const double a = read(ox, u, v), b = read(oy, u, v); u = u0 - a; v = v0 - b; }
        return read(h, u, v);
    }
};
const float FREE = -1e9f;

// ---- rivers ----------------------------------------------------------------------------------------------------

struct Rivers { std::vector<int> order, to; std::vector<float> drains, level; };

const int DX[8] = {1, -1, 0, 0, 1, 1, -1, -1}, DY[8] = {0, 0, 1, -1, 1, -1, 1, -1};

// Every place's way down and the land it drains, m2: from the held places upward, the lowest first, water in a hollow leaving over its lowest sill.
void route(const Land& L, Rivers& R) {
    const int n = L.n;
    const size_t all = L.all();
    const double PER = 10;   // steps of the queue to a metre
    static std::vector<std::vector<int>> open(60000);
    for (auto& b : open) b.clear();
    std::vector<uint8_t> seen(all, 0);
    R.level.assign(all, 1e9f);
    R.order.clear();
    R.order.reserve(all);
    R.to.assign(all, -1);
    const auto bin = [&](float z) { return (int)clamp(z * PER, 0, 59999); };
    for (size_t k = 0; k < all; ++k) if (L.held[k] > FREE) { R.level[k] = L.h[k]; seen[k] = 1; open[(size_t)bin(L.h[k])].push_back((int)k); }
    for (size_t b = 0; b < open.size(); ++b)
        for (size_t q = 0; q < open[b].size(); ++q) {
            const int k = open[b][q], i = k % n, j = k / n;
            R.order.push_back(k);
            for (int d = 0; d < 8; ++d) {
                const int p = i + DX[d], r = j + DY[d];
                if (p < 0 || r < 0 || p >= n || r >= n) continue;
                const int o = r * n + p;
                if (seen[(size_t)o]) continue;
                seen[(size_t)o] = 1;
                R.to[(size_t)o] = k;
                R.level[(size_t)o] = std::max(L.h[(size_t)o], R.level[(size_t)k] + 1e-3f);
                open[std::max(b, (size_t)bin(R.level[(size_t)o]))].push_back(o);
            }
        }
    // down the steepest way there is, where there is one steeper than the one the water was let in by; a place taken up earlier is never higher
    std::vector<int> when(all, 0);
    for (size_t o = 0; o < R.order.size(); ++o) when[(size_t)R.order[o]] = (int)o;
    rows(n, [&](int j) {
        for (int i = 0; i < n; ++i) {
            const int k = j * n + i;
            if (R.to[(size_t)k] < 0) continue;
            double best = (R.level[(size_t)k] - R.level[(size_t)R.to[(size_t)k]]) / L.far(k, R.to[(size_t)k]);
            int to = R.to[(size_t)k];
            for (int d = 0; d < 8; ++d) {
                const int p = i + DX[d], q = j + DY[d];
                if (p < 0 || q < 0 || p >= n || q >= n) continue;
                const int o = q * n + p;
                if (R.level[(size_t)o] >= R.level[(size_t)k] || when[(size_t)o] >= when[(size_t)k]) continue;
                const double s = (R.level[(size_t)k] - R.level[(size_t)o]) / L.far(k, o);
                if (s > best) { best = s; to = o; }
            }
            R.to[(size_t)k] = to;
        }
    });
    R.drains.assign(all, (float)(L.cell * L.cell));
    for (size_t o = R.order.size(); o-- > 0;) { const int k = R.order[o], t = R.to[(size_t)k]; if (t >= 0) R.drains[(size_t)t] += R.drains[(size_t)k]; }
}

void wear(Land& L, Rivers& R, double cuts) {
    route(L, R);
    for (int k : R.order) {
        const size_t c = (size_t)k;
        if (L.held[c] > FREE) { L.h[c] = L.held[c]; continue; }
        const int t = R.to[c];
        const double far = L.far(k, t), low = L.h[(size_t)t];
        const double F = cuts / L.hard[c] * std::sqrt((double)R.drains[c]) / far;
        double h = (L.h[c] + L.lift[c] + F * low) / (1 + F);
        h = std::min(h, low + L.steep[c] * far);
        L.h[c] = (float)std::max(h, low + 0.002 * far);
    }
}

// Soil creeps: each place toward its neighbours' mean, by a share of its own.
void creep(Land& L, const std::vector<float>& share, int times) {
    std::vector<float> to(L.h.size());
    for (int t = 0; t < times; ++t) {
        rows(L.n, [&](int j) {
            for (int i = 0; i < L.n; ++i) {
                const size_t k = (size_t)j * L.n + i;
                if (i == 0 || j == 0 || i == L.n - 1 || j == L.n - 1 || share[k] <= 0 || (!L.held.empty() && L.held[k] > FREE)) { to[k] = L.h[k]; continue; }
                const float mean = 0.25f * (L.h[k - 1] + L.h[k + 1] + L.h[k - L.n] + L.h[k + L.n]);
                to[k] = L.h[k] + share[k] * (mean - L.h[k]);
            }
        });
        L.h.swap(to);
    }
}

void save(const std::string& raw, const char* name, const std::vector<float>& f) {
    if (raw.empty()) return;
    if (FILE* o = std::fopen((raw + "/" + name).c_str(), "wb")) { std::fwrite(f.data(), 4, f.size(), o); std::fclose(o); }
}
bool load(const std::string& raw, const char* name, std::vector<float>& f, size_t n) {
    f.resize(n);
    FILE* o = std::fopen((raw + "/" + name).c_str(), "rb");
    const bool whole = o && std::fread(f.data(), 4, n, o) == n;
    if (o) std::fclose(o);
    return whole;
}

// What rises: the high middle, and round the Way the peaks one steers by.
struct Peak { double x, y, wide, more, horn; };   // horn: how much steeper it stands
const Peak PEAKS[] = {
    {500, 2200, 2900, 0.43, 0.85},                                         // the one ahead as one comes in
    {-3900, 900, 1500, 0.50, 0.7}, {-8200, -900, 1700, 0.32, 0.6},        // the two at the pass
    {-3200, 4600, 1700, 0.25, 0.2}, {3300, -1800, 1900, 0.25, 0.3},       // the middle's shoulders
    {-1500, 14300, 3000, 0.48, 0.3}, {12600, 4200, 3000, 0.42, 0.3}, {-12800, 6400, 3400, 0.40, 0.2},   // and round about
    {-900, -10600, 3000, 0.18, 0.1}, {13200, -3600, 2200, 0.30, 0.2}, {7200, 13900, 3000, 0.30, 0.2}, {-11500, -8200, 3400, 0.30, 0.1},
};

struct Grown { double lift, hard, steep; };
Grown grownAt(double x, double y) {
    const double wx = x + 1500 * fbm(x / 5200, y / 5200, 3, 7), wy = y + 1500 * fbm(x / 5200, y / 5200, 3, 8);
    const double r = std::hypot(wx, wy) + 3000 * fbm(x / 9000, y / 9000, 2, 21);
    double lift = 0.90 * (1 - smooth(12500, 26500, r)) + 0.12 * (1 - smooth(22000, 30000, r)), horn = 0;
    for (const Peak& p : PEAKS) {
        const double q = ((wx - p.x) * (wx - p.x) + (wy - p.y) * (wy - p.y)) / (p.wide * p.wide), e = std::exp(-q);
        lift += p.more * e * (1 - smooth(20000, 28000, r));
        horn += p.horn * std::exp(-2.2 * q);
    }
    lift *= 1 + 0.42 * fbm(x / 3600, y / 3600, 4, 33);
    // whole massifs of hard rock that rivers hardly cut, and belts of soft that they open wide
    const double belt = fbm(x / 6400 + 3, y / 6400, 3, 44), grain = fbm(x / 1900, y / 1900, 5, 55, 0.6);
    const double hard = std::exp(0.9 * belt + 0.55 * grain + 0.95 * horn);
    const double steep = clamp(0.86 + 0.42 * fbm(x / 1500, y / 1500, 5, 77, 0.6) + 0.42 * belt + 0.22 * lift + 0.55 * horn, 0.42, 2.4) * (0.62 + 0.38 * smooth(0.12, 0.7, lift));
    return {std::max(0.0, lift), hard, steep};
}

}   // namespace

int main(int argc, char** argv) {
    const std::string out = argc > 1 ? argv[1] : "core/range_data.inc", raw = argc > 2 ? argv[2] : "", from = argc > 3 ? argv[3] : "";
    const Line way(rangeWay(), true), outlet(rangeOutlet(), false);
    std::printf("the way through: %.1f km round, %d places; the river's way out %.1f km\n", way.at.back().s / 1000, (int)way.at.size(), outlet.at.back().s / 1000);
    std::fflush(stdout);
    const int N = RANGE_CELLS;
    Land G;   // the land on the table's own places
    G.n = N;
    G.cell = RANGE_CELL;
    if (from == "worn") {
        if (!load(raw, "worn.f32", G.h, G.all())) { std::printf("no worn land in %s\n", raw.c_str()); return 1; }
    } else {
        Land L;
        Rivers R;
        const double TURN[] = {0.35, -0.62, 1.05, 0.21};
        int level = 0;
        for (int n = 256; n <= N; n *= 2, ++level) {
            Land M;
            M.n = n;
            M.cell = 2 * RANGE_HALF / n;
            M.c = std::cos(TURN[level]);
            M.s = std::sin(TURN[level]);
            const size_t all = M.all();
            for (auto* f : {&M.h, &M.lift, &M.hard, &M.steep, &M.ox, &M.oy}) f->assign(all, 0);
            M.held.assign(all, FREE);
            for (size_t k = 0; k < all; ++k) { const uint32_t r = mix((uint32_t)(k % n), (uint32_t)(k / n), 5000u + n); M.ox[k] = (float)(0.8 * ((r & 0xffff) / 65535.0 - 0.5)); M.oy[k] = (float)(0.8 * ((r >> 16) / 65535.0 - 0.5)); }
            rows(n, [&](int j) {
                for (int i = 0; i < n; ++i) {
                    const size_t k = (size_t)j * n + i;
                    double x, y;
                    M.place(i, j, &x, &y);
                    const Grown g = grownAt(x, y);
                    M.lift[k] = (float)(60 * g.lift);
                    M.hard[k] = (float)g.hard;
                    M.steep[k] = (float)g.steep;
                    if (n == 256) M.h[k] = (float)(20 * g.lift + 30 * (1 + fbm(x / 2500, y / 2500, 5, 91)) * smooth(0, 0.2, g.lift));
                    else { const double h = L.at(x, y); M.h[k] = (float)(h + smooth(0, 60, h) * M.cell * 0.10 * noise(x / M.cell / 1.7, y / M.cell / 1.7, 400 + n)); }
                    // held: the plain, and the valleys of the plan at the height of their old floors, over whatever gorge is cut in them after
                    const Line::Beside w = way.beside(x, y), o = outlet.beside(x, y);
                    const WayAt &p = way.at[(size_t)w.k], &q = outlet.at[(size_t)o.k];
                    const double r = std::hypot(x, y);
                    if (r > RANGE_OUT || i == 0 || j == 0 || i == n - 1 || j == n - 1) M.held[k] = 0;
                    else if (w.off < std::max(p.floor + p.run * smooth(0, 60, p.rim), 0.75 * M.cell)) M.held[k] = (float)(p.z + p.rim);
                    else if (o.off < q.floor) M.held[k] = (float)q.z;
                    if (M.held[k] > FREE) M.h[k] = M.held[k];
                }
            });
            const int steps = n == 256 ? 300 : n == 512 ? 110 : n == 1024 ? 40 : 14;
            for (int s = 0; s < steps; ++s) wear(M, R, 60.0 / 360);
            L = std::move(M);
            std::printf("%d a side: %d steps, its top %.0f m, %.1f s\n", n, steps, *std::max_element(L.h.begin(), L.h.end()), secs());
            std::fflush(stdout);
        }
        G.h.resize(G.all());
        rows(N, [&](int j) { for (int i = 0; i < N; ++i) G.h[(size_t)j * N + i] = (float)L.at(i * G.cell - RANGE_HALF, j * G.cell - RANGE_HALF); });
        save(raw, "worn.f32", G.h);
    }

    // ---- what is done to it on the table's own net ----
    const size_t all = G.all();
    const auto X = [&](int i) { return i * G.cell - RANGE_HALF; };
    std::vector<float> held(all, FREE), lift(all);
    std::vector<Line::Beside> near(all);
    rows(N, [&](int j) {
        for (int i = 0; i < N; ++i) {
            const size_t k = (size_t)j * N + i;
            const double x = X(i), y = X(j), r = std::hypot(x, y);
            near[k] = way.beside(x, y);
            const WayAt& p = way.at[(size_t)near[k].k];
            const Line::Beside o = outlet.beside(x, y);
            lift[k] = (float)grownAt(x, y).lift;
            if (r > RANGE_OUT || i == 0 || j == 0 || i == N - 1 || j == N - 1) held[k] = 0;
            else if (near[k].off < p.floor + p.run * smooth(0, 60, p.rim)) held[k] = (float)(p.z + p.rim);
            else if (o.off < outlet.at[(size_t)o.k].floor) held[k] = (float)outlet.at[(size_t)o.k].z;
        }
    });
    G.held = held;
    Rivers R;
    // soft hills round about: soil creeps on them and rounds them; on the rock of the heights it does not
    {
        std::vector<float> share(all);
        for (size_t k = 0; k < all; ++k) share[k] = (float)(0.55 * (1 - smooth(0.25, 0.85, lift[k])) + 0.10 * (1 - smooth(900, 1700, G.h[k])));
        creep(G, share, 14);
    }
    // ice: where it lay the valleys are troughs, their floors rounded and their sides cut steep, the wider the more ground fed it
    {
        route(G, R);
        std::vector<float> to = G.h;
        for (size_t k = 0; k < all; ++k) {
            const double A = R.drains[k], z = R.level[k];
            if (A < 7e5 || held[k] > FREE || z < 700) continue;
            const double ice = smooth(700, 1300, z), R0 = ice * 72 * std::sqrt(A / 1e6);
            if (R0 < 20) continue;
            const int i = (int)(k % N), j = (int)(k / N), reach = (int)(std::min(1100.0, 2.4 * R0) / G.cell) + 1;
            for (int q = std::max(0, j - reach); q <= std::min(N - 1, j + reach); ++q) for (int p = std::max(0, i - reach); p <= std::min(N - 1, i + reach); ++p) {
                const double d2 = ((p - i) * (p - i) + (q - j) * (q - j)) * G.cell * G.cell, t = z + d2 / (2 * R0);
                float& c = to[(size_t)q * N + p];
                if (t < c && held[(size_t)q * N + p] <= FREE) c = (float)t;
            }
        }
        G.h.swap(to);
        std::vector<float> share(all, 0.25f);
        creep(G, share, 1);
    }
    std::printf("ice: %.1f s\n", secs());
    // the walls cut under the old floors: the gorge, the lake's sides, the glacier's trough
    rows(N, [&](int j) {
        for (int i = 0; i < N; ++i) {
            const size_t k = (size_t)j * N + i;
            const double x = X(i), y = X(j), d = near[k].off;
            const WayAt& p = way.at[(size_t)near[k].k];
            if (d > p.floor + p.run + 1500 || p.rim <= 0) continue;
            // buttresses stand out of the walls and gullies run back into them; in the gorge fallen stone lies at their feet, and halfway up, higher here and
            // lower there and gone in places, a bench parts a lower cliff from an upper
            const double big = fbm(x / 640, y / 640, 3, 301), jut = p.run * (0.55 * big + 0.16 * fbm(x / 170, y / 170, 3, 302)), t = (d - p.floor - std::max(-0.5 * p.run, jut)) / std::max(1.0, p.run);
            if (t >= 1) continue;
            const double canyon = smooth(330, 520, p.rim), shelf = 0.46 + 0.16 * fbm(x / 900, y / 900, 2, 303), deep = smooth(-0.45, 0.15, fbm(x / 1100, y / 1100, 2, 304));
            const double foot = 0.085 * smooth(-0.40, 0.10, t);
            const double low = foot + (shelf - 0.085) * smooth(0.06, 0.34, t), tier = low + 0.10 * smooth(0.34, 0.62, t) * deep, upper = tier + (0.985 - shelf - 0.10 * deep) * smooth(0.50 + 0.06 * deep, 0.92, t) + 0.015 * smooth(0.9, 1, t);
            const double plain_ = clamp(t, 0, 1), at_ = plain_ + (std::min(1.0, upper) - plain_) * canyon;
            G.h[k] = (float)std::min((double)G.h[k], p.z + p.rim * at_);
        }
    });
    // rock falls: from what stands steeper than it can for long, loose stones that lie down at the foot of it at their own slope
    {
        std::vector<float> loose(all, 0), give(all);
        const double REST = 0.66;   // 33 degrees
        for (int t = 0; t < 260; ++t) {
            rows(N, [&](int j) {
                for (int i = 0; i < N; ++i) {
                    const size_t k = (size_t)j * N + i;
                    give[k] = 0;
                    if (i == 0 || j == 0 || i == N - 1 || j == N - 1 || held[k] > FREE) continue;
                    double worst = 0;
                    for (int d = 0; d < 8; ++d) worst = std::max(worst, (G.h[k] - G.h[(size_t)(j + DY[d]) * N + i + DX[d]]) / (d < 4 ? 1 : 1.41421356) / G.cell);
                    double g = 0;
                    if (worst > 1.15 && t < 120 && G.h[k] > 500) g += 0.16 * std::min(1.5, worst - 1.15);       // weather breaks it
                    if (loose[k] > 0 && worst > REST) g += std::min((double)loose[k], 0.30 * (worst - REST) * G.cell);   // and what is loose slides
                    give[k] = (float)g;
                }
            });
            std::vector<float> to(all, 0);
            for (int j = 1; j < N - 1; ++j) for (int i = 1; i < N - 1; ++i) {
                const size_t k = (size_t)j * N + i;
                if (give[k] <= 0) continue;
                double s[8], sum = 0;
                for (int d = 0; d < 8; ++d) { const double e = (G.h[k] - G.h[(size_t)(j + DY[d]) * N + i + DX[d]]) / (d < 4 ? 1 : 1.41421356) / G.cell; s[d] = e > REST * 0.8 ? e * e : 0; sum += s[d]; }
                if (sum <= 0) { give[k] = 0; continue; }
                for (int d = 0; d < 8; ++d) if (s[d] > 0) to[(size_t)(j + DY[d]) * N + i + DX[d]] += (float)(give[k] * s[d] / sum);
            }
            for (size_t k = 0; k < all; ++k) {
                G.h[k] += to[k] - give[k];
                loose[k] = std::max(0.f, loose[k] + to[k] - give[k]);
                if (held[k] > FREE && near[k].off < way.at[(size_t)near[k].k].floor * 0.9) { G.h[k] = std::min(G.h[k], held[k]); loose[k] = 0; }
            }
        }
        save(raw, "loose.f32", loose);
    }
    std::printf("stones: %.1f s\n", secs());
    // the valleys' floors: level, but that the streams from the sides have spread fans on them
    {
        G.held = held;
        route(G, R);
        struct Fan { double x, y, z, slope; };
        std::vector<Fan> fans;
        for (size_t k = 0; k < all; ++k) {
            const int t = R.to[k];
            if (t < 0 || held[k] > FREE || held[(size_t)t] <= FREE || R.drains[k] < 6e5) continue;
            const WayAt& p = way.at[(size_t)near[k].k];
            const double floor = near[k].off < p.floor * 1.6 ? p.floor : 0;
            if (floor < 380 || p.rim > 60) continue;
            fans.push_back({X((int)(k % N)), X((int)(k / N)), p.z + clamp(9 * std::sqrt(R.drains[k] / 1e6), 9, 38), clamp(0.075 / std::pow(R.drains[k] / 1e6, 0.25), 0.03, 0.10)});
        }
        std::printf("%d fans\n", (int)fans.size());
        rows(N, [&](int j) {
            for (int i = 0; i < N; ++i) {
                const size_t k = (size_t)j * N + i;
                const double x = X(i), y = X(j);
                const WayAt& p = way.at[(size_t)near[k].k];
                if (near[k].off > p.floor * 1.25 || p.floor < 380 || p.rim > 60) continue;
                const double open = near[k].off / p.floor;
                double h = near[k].off < p.floor ? p.z + 7 * smooth(0.35, 1.0, open) * smooth(300, 700, p.floor) : G.h[k];
                for (const Fan& f : fans) { const double d = std::hypot(x - f.x, y - f.y); if (d < 1500) h = std::max(h, f.z - f.slope * d * (1 + 0.15 * noise(x / 300, y / 300, 610))); }
                if (near[k].off < p.floor) G.h[k] = (float)(h * smooth(0.10, 0.24, open) + p.z * (1 - smooth(0.10, 0.24, open)));
            }
        });
    }
    // the floors laid level, but for the lake's bed; and where no river runs, over the pass, stones lie on them in heaps and they rise to the sides as a saddle
    // does, and the glacier lies in its valley highest in its middle, with what it has brought down heaped along its edges
    rows(N, [&](int j) {
        for (int i = 0; i < N; ++i) {
            const size_t k = (size_t)j * N + i;
            const WayAt& p = way.at[(size_t)near[k].k];
            const double q = near[k].off / p.floor, x = X(i), y = X(j);
            if (p.z > RANGE_LAKE - 1 && p.z < RANGE_LAKE + 0.6 && p.fall == 0 && p.s < RANGE_SNOUT) {
                if (q < 1.02) G.h[k] = (float)(p.z + 5 - 45 * (1 - q * q));
            } else if (p.s > RANGE_SNOUT && p.s < RANGE_SPRING) {
                if (q > 1.1) continue;
                const double ice = smooth(RANGE_SNOUT, RANGE_SNOUT + 250, p.s) * (1 - smooth(RANGE_ICE - 500, RANGE_ICE, p.s)), end = smooth(RANGE_SNOUT, RANGE_SNOUT + 400, p.s) * (1 - smooth(RANGE_SPRING - 400, RANGE_SPRING, p.s));
                const double saddle = 20 * q * q + (3.0 * noise(x / 150, y / 150, 620) + 2.2 * noise(x / 70, y / 70, 621)) * smooth(0, 0.4, q), glacier = 3 - 15 * q * q + 26 * std::exp(-(q - 0.93) * (q - 0.93) / 0.006);
                G.h[k] = (float)(G.h[k] + (p.z + (saddle + (glacier - saddle) * ice) * end - G.h[k]) * smooth(1.1, 0.88, q));
            } else if (p.rim > 0 && q < (p.rim > 330 ? 0.72 : 0.86)) G.h[k] = (float)p.z;
        }
    });

    double top = 0;
    size_t at = 0;
    for (size_t k = 0; k < all; ++k) if (G.h[k] > top) { top = G.h[k]; at = k; }
    std::printf("the top: %.0f m, at %.0f, %.0f; %.1f s\n", top, X((int)(at % N)), X((int)(at / N)), secs());
    save(raw, "land.f32", G.h);

    // packed, unpacked and held against what it was
    std::vector<int16_t> whole(all);
    for (size_t k = 0; k < all; ++k) whole[k] = (int16_t)std::lround(clamp(G.h[k], 0, 4000) * RANGE_UNITS);
    // told exactly where one flies, and roughly where one only sees it
    const int blocks = N / RANGE_COARSE;
    std::vector<uint8_t> loose((size_t)blocks * blocks, 6);
    for (int b = 0; b < blocks * blocks; ++b) {
        const double x = (b % blocks + 0.5) * RANGE_COARSE * G.cell - RANGE_HALF, y = (b / blocks + 0.5) * RANGE_COARSE * G.cell - RANGE_HALF;
        double off = 1e9;
        for (const WayAt& w : way.at) off = std::min(off, std::hypot(w.x - x, w.y - y));
        loose[(size_t)b] = off < 2400 ? 1 : off < 4200 ? 2 : off < 7500 ? 4 : 6;
    }
    const std::vector<uint8_t> packed = rangePack(whole.data(), loose, N);
    std::vector<int16_t> back(all);
    if (!rangeUnpack(packed.data(), (int)packed.size(), back.data(), N)) { std::printf("it does not unpack\n"); return 1; }
    double worst = 0, sum = 0;
    for (size_t k = 0; k < all; ++k) { const double e = std::fabs((whole[k] - back[k]) / (double)RANGE_UNITS); worst = std::max(worst, e); sum += e * e; }
    std::printf("packed: %d bytes, %.2f bits a place; off by %.2f m at the most, %.2f m on the root of the mean square; %.1f s\n", (int)packed.size(), 8.0 * packed.size() / all, worst, std::sqrt(sum / all), secs());
    if (FILE* f = std::fopen(out.c_str(), "wb")) {
        std::fprintf(f, "// made by tools/range_make.cpp from range_plan.h: the Range's heights, packed (range_pack.h). Not to be changed by hand.\n");
        rangeWrite(f, packed);
        std::fclose(f);
    }
    if (!raw.empty()) if (FILE* f = std::fopen((raw + "/range.i16").c_str(), "wb")) { std::fwrite(back.data(), 2, back.size(), f); std::fclose(f); }
    return 0;
}
