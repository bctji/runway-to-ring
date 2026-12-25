// Fingers.cpp - see Bridge/Fingers.h. MIT.

#include "Bridge/Fingers.h"

#include "Bridge/Keys.h"

#include <algorithm>

#include "../Quiet.h"

namespace rtr {

bool Fingers::held(const char* name) const { return std::find(down_.begin(), down_.end(), name) != down_.end(); }

Press Fingers::key(const std::string& name, bool down) {
    const auto at = std::find(down_.begin(), down_.end(), name);
    if (!down) {
        if (at != down_.end()) down_.erase(at);
        return Press::Count;
    }
    if (at != down_.end()) return Press::Count;
    down_.push_back(name);
    int n;
    const PressKey* rows = pressKeys(&n);
    const bool shift = held("LeftShift") || held("RightShift");
    for (int i = 0; i < n; ++i) if (!rows[i].shift && name == rows[i].key) return shift ? withShift(rows[i].what) : rows[i].what;
    return Press::Count;
}

void Fingers::stick(const std::string& name, double value) {
    for (Stood& s : sticks_) if (s.name == name) { s.value = value; return; }
    sticks_.push_back({name, value});
}
void Fingers::mouse(double right, double down) { right_ += right; under_ += down; }
void Fingers::wheel(double up) { wheel_ += up; }

Sticks Fingers::read(double turn) {
    Sticks out;
    int n;
    const AxisKey* rows = axisKeys(&n);
    for (int i = 0; i < n; ++i) {
        const AxisKey& row = rows[i];
        double v = held(row.key) ? 1 : 0;
        for (const Stood& s : sticks_) if (s.name == row.key) {
            const double off = std::fabs(s.value);   // the middle of its travel says nothing, and the rest is all of it
            v = off <= row.dead ? 0 : std::copysign(std::fmin(1, (off - row.dead) / (1 - row.dead)), s.value);
        }
        out[row.what] += v * row.scale;
    }
    for (Axis a : {Axis::Pitch, Axis::Roll, Axis::Yaw, Axis::ThrustX, Axis::ThrustY, Axis::ThrustZ}) out[a] = clamp(out[a], -1, 1);
    out[Axis::LookX] += right_ * turn;
    out[Axis::LookY] -= under_ * turn;   // the mouse's way up is the desk's up
    out[Axis::Zoom] += wheel_;
    right_ = under_ = wheel_ = 0;
    return out;
}

void Fingers::letGo() {
    down_.clear();
    sticks_.clear();
    right_ = under_ = wheel_ = 0;
}

}   // namespace rtr
