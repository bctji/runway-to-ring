// Ground.cpp - see Bridge/Ground.h. MIT.

#include "Bridge/Ground.h"

#include "Bridge/Maths.h"

#include <algorithm>

#include "../Quiet.h"

namespace rtr {

// 38 m apart to 1.2 km off, and 305 m apart to 19 km: at Mach 1, near the ground, the best part of a minute ahead. A whole power of
// two of them goes round the Earth, so that the last meets the first however far apart they are taken toward the poles.
const Ground::Kind Ground::KINDS[SHEETS] = {{65, 360.0 / 1048576, 8, 1}, {MOST, 360.0 / 131072, 16, 5}};

namespace {
// a whole number of steps round the world: longitude 180 and -180 are one line
long long roundTheWorld(double step, int widen) { return (long long)std::floor(360 / (step * widen) + 0.5); }
long long wrap(long long column, long long all) { return ((column % all) + all) % all; }
}

Ground::Ground() {
    for (int k = 0; k < SHEETS; ++k) {
        middle_[k] = 1;
        back_[k] = 2;
        front_[k] = 0;
    }
}

int Ground::widenAt(double lat) {
    const double c = std::cos(clamp(std::fabs(lat), 0, 89.99) * RAD);
    int w = 1;
    while (w < 4096 && w * c < 0.72) w *= 2;   // a whole power of two, so that the points of one band are among those of the next
    return w;
}

void Ground::begin(int k, double lat, double lon) {
    const Kind& kind = KINDS[k];
    Sheet& s = made_[k];
    s.widen = widenAt(lat);
    s.row = (long long)std::floor(lat / kind.step + 0.5) - kind.points / 2;
    s.column = (long long)std::floor(lon / (kind.step * s.widen) + 0.5) - kind.points / 2;
    s.h.assign((size_t)(kind.points * kind.points), -1e9f);   // lower than any ground: whatever is told is higher
    missing_[k].clear();
    next_[k] = place_[k] = owed_[k] = 0;
    const Sheet& was = kept_[k];
    const bool some = whole_[k] && was.widen == s.widen;
    const long long all = roundTheWorld(kind.step, s.widen);
    for (int j = 0; j < kind.points; ++j) for (int i = 0; i < kind.points; ++i) {
        const long long dj = s.row + j - was.row, di = some ? wrap(s.column + i - was.column, all) : 0;
        if (some && dj >= 0 && dj < kind.points && di < kind.points) s.h[(size_t)(j * kind.points + i)] = was.h[(size_t)(dj * kind.points + di)];
        else missing_[k].push_back(j * kind.points + i);
    }
    // the nearest to the craft first
    const int mid = kind.points / 2;
    std::stable_sort(missing_[k].begin(), missing_[k].end(), [&](int a, int b) {
        const auto off = [&](int p) { return std::max(std::abs(p / kind.points - mid), std::abs(p % kind.points - mid)); };
        return off(a) < off(b);
    });
    making_[k] = true;
}

void Ground::about(double lat, double lon, double height) {
    if (!(height < OVER_ALL) && ready()) return;
    for (int k = 0; k < SHEETS; ++k) {
        if (making_[k]) continue;   // one at a time: the next is about where the craft is by then
        const Kind& kind = KINDS[k];
        const Sheet& s = kept_[k];
        const int mid = kind.points / 2;
        const long long all = roundTheWorld(kind.step, s.widen);
        const long long off = std::llabs((long long)std::floor(lat / kind.step + 0.5) - s.row - mid);
        const long long round = wrap((long long)std::floor(lon / (kind.step * s.widen) + 0.5) - s.column - mid, all), aside = std::min(round, all - round);
        if (!whole_[k] || off > kind.shift || aside > kind.shift || s.widen != widenAt(lat)) begin(k, lat, lon);
    }
}

int Ground::wanted(Spot* out, int most) {
    asked_.clear();
    for (int k = 0; k < SHEETS; ++k) {
        const Kind& kind = KINDS[k];
        const Sheet& s = made_[k];
        while (making_[k] && next_[k] < missing_[k].size() && (int)asked_.size() < most) {
            const int p = missing_[k][next_[k]];
            // the point itself, and with five the middles of the four quarters of its cell
            static const double WHERE[5][2] = {{0, 0}, {-0.25, -0.25}, {-0.25, 0.25}, {0.25, -0.25}, {0.25, 0.25}};
            const double* at = WHERE[place_[k]];
            Spot spot;
            spot.lat = clamp((double)(s.row + p / kind.points) * kind.step + at[0] * kind.step, -90, 90);
            spot.lon = std::remainder((double)(s.column + p % kind.points) * kind.step * s.widen + at[1] * kind.step * s.widen, 360);
            out[asked_.size()] = spot;
            asked_.push_back({k, p});
            ++owed_[k];
            if ((int)++place_[k] == kind.each) { place_[k] = 0; ++next_[k]; }
        }
    }
    return (int)asked_.size();
}

void Ground::told(const double* metres, int count) {
    for (int i = 0; i < count && i < (int)asked_.size(); ++i) {
        const Asked& a = asked_[(size_t)i];
        const float h = (float)(std::isfinite(metres[i]) ? clamp(metres[i], -1000, HIGHEST) : 0);
        float& keep = made_[a.sheet].h[(size_t)a.point];
        keep = std::max(keep, h);
        --owed_[a.sheet];
    }
    asked_.clear();
    for (int k = 0; k < SHEETS; ++k) {
        if (!making_[k] || next_[k] < missing_[k].size() || owed_[k] > 0) continue;
        making_[k] = false;
        whole_[k] = true;
        kept_[k] = made_[k];
        slot_[k][back_[k]] = made_[k];
        back_[k] = middle_[k].exchange(back_[k] | FRESH, std::memory_order_acq_rel) & ~FRESH;
    }
}

double Ground::height(double lat, double lon, void* ground) { return static_cast<Ground*>(ground)->at(lat, lon); }

double Ground::at(double lat, double lon) {
    for (int k = 0; k < SHEETS; ++k) {
        if (middle_[k].load(std::memory_order_acquire) & FRESH) {
            front_[k] = middle_[k].exchange(front_[k], std::memory_order_acq_rel) & ~FRESH;
            any_[k] = true;
        }
        if (!any_[k]) continue;
        const Kind& kind = KINDS[k];
        const Sheet& s = slot_[k][front_[k]];
        const double wide = kind.step * s.widen, y = lat / kind.step - (double)s.row, all = (double)roundTheWorld(kind.step, s.widen);
        double x = lon / wide - (double)s.column;
        x -= all * std::floor(x / all);
        const int n = kind.points;
        double v = y;
        if (!(y >= 0) || !(y < n - 1) || !(x >= 0) || !(x < n - 1)) {
            if (k + 1 < SHEETS) continue;   // outside: the coarser one has it
            // and outside that one too: as high as at its edge, which is likelier than the sea
            if (x > (n - 1 + all) / 2) x = 0;
            x = clamp(x, 0, n - 1.001);
            v = y >= 0 ? std::fmin(y, n - 1.001) : 0;
        }
        const int i = (int)x, j = (int)v;
        const double a = x - i, b = v - j;
        const float* p = &s.h[(size_t)(j * n + i)];
        return (p[0] * (1 - a) + p[1] * a) * (1 - b) + (p[n] * (1 - a) + p[n + 1] * a) * b;
    }
    return 0;   // before the first of them is there
}

}   // namespace rtr
