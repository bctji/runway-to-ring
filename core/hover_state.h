// hover_state.h — hover.cpp's state, kept in oc::State so a run replays. Owned by hover.cpp. All of it is nil while the hover is
// off, but why it last let go. MIT.
#pragma once

namespace oc {

struct HoverState {
    int on;         // 1 while it has the craft
    int phase;      // OC_HOVER_*
    int why;        // OC_HOVER_NO_*
    int side;       // the way it turns to lose speed: 1 right, -1 left
    int kept;       // 1 while the place it keeps stands still
    int keptAlt;    // 1 while it keeps a height
    int leverSeen;  // 1 once the lever has been through its middle since it took the craft
    int slowed;     // steps for which it still says that something solid holds it back
    int safe;       // 1 once the rest of its way to the hold, flown on a copy, has come there clear of everything
    long long step;    // the last step it flew
    long long since;   // the step this phase began
    V3 spot;        // m, Earth-fixed: the place it keeps, which the stick moves over the ground
    double alt;     // m over the sphere: the height it keeps
    double heading; // rad from north, right: the way its nose points on the level
    double turns;   // rad/s: and how fast the pedals turn that
    double pitch;   // rad: the nose over the horizon it asks for, up to past straight up
    double lean;    // rad: and the lean to the right
    double goE, goN;       // m/s: how that goes, east and north
    double byE, byN;       // m/s2: and how that changes
    double lateE, lateN;   // m/s: how it went a lean's time ago, which is how the craft should go now
    double lever;   // the lever where it stood when it took the craft
    double ground;  // m over the sphere: what was under it at the last step
    double wantE, wantN, wantMost;   // what of what is asked it does until it looks again: the way over the ground, m/s, and how hard, m/s2;
    double wantTurn, wantUp;         // the pedals, and the climb, m/s
    double pushE, pushN, overs, hull;   // and what it saw about it when it last looked: the way off what is too near, m/s; the climb that takes it over what comes, m/s; and
                                        // how high it would have to be for its lowest part to touch, m over the sphere
};

}   // namespace oc
