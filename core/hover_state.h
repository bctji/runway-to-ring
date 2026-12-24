// hover_state.h — hover.cpp's state, kept in oc::State so a run replays. Owned by hover.cpp. All of it is nil while the hover is
// off, but why it last let go. MIT.
#pragma once

namespace oc {

struct HoverState {
    int on;         // 1 while it has the craft
    int phase;      // OC_HOVER_*
    int why;        // OC_HOVER_NO_*
    int side;       // the way it turns to lose speed: 1 right, -1 left
    int kept;       // 1 while it keeps a place
    int keptAlt;    // 1 while it keeps a height
    int leverSeen;  // 1 once the lever has been moved, or stood in its middle, since it took the craft
    int slowed;     // 1 while something solid holds it back
    long long step;    // the last step it flew
    long long since;   // the step this phase began
    V3 spot;        // m, Earth-fixed: the place it keeps
    double alt;     // m over the sphere: the height it keeps
    double heading; // rad from north, right: the way its nose points on the level
    double pitch;   // rad: the nose over the horizon it asks for, up to past straight up
    double lean;    // rad: and the lean to the right
    double windE, windN;   // m/s: the way over the ground a stick held at its stop has wound up
    double lever;   // the lever where it stood when it took the craft
};

}   // namespace oc
