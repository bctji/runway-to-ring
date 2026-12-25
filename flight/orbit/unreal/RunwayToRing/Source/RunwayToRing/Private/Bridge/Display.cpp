// Display.cpp - see Bridge/Display.h. MIT.

#include "Bridge/Display.h"

#include <cstdio>

#include "../Quiet.h"

namespace rtr {

namespace {

constexpr unsigned INK = 0xecf2f8f2u, DIM = 0xa8b8c8e6u, GREEN = 0x6fe08affu, AMBER = 0xffb84dffu, RED = 0xff4a33ffu, SHADE = 0x000000b0u;
unsigned faded(unsigned rgba, double by) { return (rgba & 0xffffff00u) | (unsigned)(clamp(by, 0, 1) * (rgba & 0xffu)); }

struct Pen {
    Display* d;
    void line(double x0, double y0, double x1, double y1, unsigned rgba, double thick = 1.5) const {
        d->strokes.push_back({x0, y0, x1, y1, thick + 2, faded(SHADE, (rgba & 0xffu) / 255.0)});   // on white cloud and black space alike
        d->strokes.push_back({x0, y0, x1, y1, thick, rgba});
    }
    void arc(double x, double y, double r, double from, double to, unsigned rgba, double thick) const {
        const int n = 14;
        for (int i = 0; i < n; ++i) {
            const double a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n;
            line(x + r * std::cos(a), y + r * std::sin(a), x + r * std::cos(b), y + r * std::sin(b), rgba, thick);
        }
    }
    void words(double x, double y, int size, int lean, unsigned rgba, const std::string& text) const {
        if (text.empty()) return;
        d->letters.push_back({x + 1, y + 1, size, lean, faded(SHADE, (rgba & 0xffu) / 255.0), text});
        d->letters.push_back({x, y, size, lean, rgba, text});
    }
};

// The horizon and a rung every ten degrees over and under it, about the way the eye looks. Under it they are broken.
void ladder(const Picture& p, const Screen& s, const Pen& pen) {
    const Vec3 up = rotate(p.level.turn, {0, 0, 1}), ahead = rotate(p.camera.turn, {1, 0, 0});
    Vec3 flat = ahead - up * dot(ahead, up);
    if (length(flat) < 0.05) flat = rotate(p.camera.turn, {0, 0, ahead.z > 0 ? -1.0 : 1.0});   // straight up or down: whichever way the head's top points
    flat = unit(flat - up * dot(flat, up));
    const Vec3 side = cross(up, flat);
    const auto at = [&](double pitch, double aside, double* x, double* y) {
        const Vec3 way = (flat * std::cos(aside) + side * std::sin(aside)) * std::cos(pitch) + up * std::sin(pitch);
        return onScreen(p.camera, p.camera.at + way * 1e7, s, x, y);
    };
    for (int rung = -8; rung <= 8; ++rung) {
        const double pitch = rung * 10 * RAD, half = (rung ? 5.5 : 11) * RAD / std::fmax(0.2, std::cos(pitch)), gap = (rung ? 1.8 : 1.4) * RAD / std::fmax(0.2, std::cos(pitch));
        for (int hand = -1; hand <= 1; hand += 2) {
            const int pieces = rung < 0 ? 3 : 1;
            for (int k = 0; k < pieces; ++k) {
                const double a = gap + (half - gap) * k / pieces, b = gap + (half - gap) * (k + (pieces > 1 ? 0.6 : 1)) / pieces;
                double x0, y0, x1, y1;
                if (at(pitch, hand * a, &x0, &y0) && at(pitch, hand * b, &x1, &y1)) pen.line(x0, y0, x1, y1, faded(GREEN, rung ? 0.75 : 0.95), rung ? 1.2 : 1.6);
            }
            double x, y;
            if (rung && at(pitch, hand * (half + 0.9 * RAD), &x, &y)) {
                char n[8];
                std::snprintf(n, sizeof n, "%d", rung * 10);
                pen.words(x, y - 7, 9, 0, faded(GREEN, 0.75), n);
            }
        }
    }
}

// Two hands about the mark that close as the seconds run out, meet, and hold (Desk.h, GuardSign).
void guard(const GuardSign& g, double x, double y, const Screen& s, const Pen& pen) {
    if (g.seen < 0.02) return;
    const double R = 54;
    const unsigned colour = faded(g.hopeless ? RED : g.holds ? GREEN : AMBER, g.seen);
    for (int k = 0; k < 2; ++k) pen.arc(x, y, R, g.from[k], g.to[k], colour, g.holds ? 4 : 3);
    if (!g.holds) return;
    const double c = std::cos(g.way), n = std::sin(g.way);
    for (int i = 0; i < 3; ++i) {   // the way it takes the craft
        const double out = R * (0.62 + 0.34 * i), wide = R * 0.26, back = R * 0.16;
        pen.line(x + c * (out - back) - n * wide, y + n * (out - back) + c * wide, x + c * out, y + n * out, colour, 3);
        pen.line(x + c * out, y + n * out, x + c * (out - back) + n * wide, y + n * (out - back) - c * wide, colour, 3);
    }
    const bool right = x + R + 200 < s.wide;
    const double tx = right ? x + R + 22 : x - R - 22;
    pen.words(tx, y - 18, 13, right ? -1 : 1, colour, "GUARD");
    pen.words(tx, y + 2, 10, right ? -1 : 1, INK, g.doing);
}

}   // namespace

bool onScreen(const Pose& eye, Vec3 at, const Screen& s, double* x, double* y) {
    const Vec3 v = rotate(conj(eye.turn), at - eye.at);
    if (!(v.x > 1e-6 * length(v)) || length(v) == 0) return false;
    const double f = s.wide / 2 / std::tan(clamp(s.across, 5, 170) * RAD / 2);
    *x = s.wide / 2 + v.y / v.x * f;
    *y = s.tall / 2 - v.z / v.x * f;
    return *x >= 0 && *x <= s.wide && *y >= 0 && *y <= s.tall;
}

void layOut(const Picture& p, const Screen& s, Display* out) {
    out->strokes.clear();
    out->letters.clear();
    if (!p.ready) return;
    const Pen pen{out};
    const bool inside = p.view == View::Cockpit;
    if (inside) {
        ladder(p, s, pen);
        double x, y;
        if (p.nose.shown && onScreen(p.camera, p.nose.at, s, &x, &y)) {   // the nose: a wide W
            const double at[][2] = {{-26, 0}, {-12, 0}, {-6, 9}, {0, 0}, {6, 9}, {12, 0}, {26, 0}};
            for (int i = 0; i + 1 < 7; ++i) pen.line(x + at[i][0], y + at[i][1], x + at[i + 1][0], y + at[i + 1][1], INK, 1.5);
        }
    }
    // the way it goes; the guard's sign is about it, or about the picture's middle where it is out of the picture
    double x = s.wide / 2, y = s.tall * 0.46, wx, wy;
    if (p.way.shown && onScreen(p.camera, p.way.at, s, &wx, &wy)) {
        pen.arc(wx, wy, 7, 0, 2 * PI_D, GREEN, 1.6);
        pen.line(wx - 19, wy, wx - 7, wy, GREEN);
        pen.line(wx + 7, wy, wx + 19, wy, GREEN);
        pen.line(wx, wy - 7, wx, wy - 14, GREEN);
        if (std::fabs(wx - s.wide / 2) < 0.4 * s.wide && std::fabs(wy - s.tall / 2) < 0.36 * s.tall) { x = wx; y = wy; }
    }
    guard(p.guard, x, y, s, pen);

    pen.words(s.wide / 2, 22, 13, 0, INK, p.status.line);
    pen.words(s.wide / 2, 46, 10, 0, DIM, p.status.hint);
    pen.words(s.wide / 2, s.tall * 0.80, 12, 0, INK, p.say);
    // the numbers, from the bottom up; the first line is the time and the view, which a guest's host has its own of
    const int n = (int)p.lines.size();
    for (int i = 1; i < n; ++i) pen.words(24, s.tall - 24 - 19 * (n - i), 11, -1, INK, p.lines[(size_t)i]);
    const int rows = (int)p.help.size();
    for (int i = 0; i < rows; ++i) pen.words(24, 84 + 19 * i, 10, -1, INK, p.help[(size_t)i]);
}

}   // namespace rtr
