// rig_dump - the craft's moving parts as the bridge has them (Bridge/Rig.h), at every tenth of a second of flights that use
// each of them, with the readouts they were worked out from, for test/rig.test.mjs to put the page's beside. MIT.

#include "Bridge/Desk.h"
#include "Bridge/Cameras.h"
#include "Bridge/Rig.h"

#include <cstdio>
#include <random>

using namespace rtr;

namespace {

void numbers(const char* key, const double* v, int n) {
    std::printf(",\"%s\":[", key);
    for (int i = 0; i < n; ++i) std::printf("%s%.17g", i ? "," : "", v[i]);
    std::printf("]");
}

Motion motion;
unsigned flights = 0;

void say(const char* flight) {
    static Snapshot s;
    read(&s);
    s.flight = flights;
    const Actuators& a = motion.step(s);
    const double state[] = {a.gear, a.compress[0], a.compress[1], a.compress[2], a.spin[0], a.spin[1], a.spin[2], a.steer, a.elevon[0], a.elevon[1], a.elevon[2], a.elevon[3], a.rudder[0], a.rudder[1], a.swivel, a.gimbalPitch, a.gimbalYaw, a.jet, a.probe, motion.brakeHeat(0), motion.brakeHeat(1), a.gimbalRoll, a.stick[0], a.stick[1], a.lever};
    const Floor f = floorUnder(s);
    std::printf("{\"flight\":\"%s\"", flight);
    numbers("out", s.out, OC_COUNT);
    numbers("deck", s.deck, OC_DECK_COUNT);
    numbers("ringAir", s.ringAir, OC_RA_COUNT);
    numbers("tv", s.tv, OC_TV_COUNT);
    numbers("craft", s.parts, OC_CRAFT_COUNT);
    numbers("state", state, sizeof state / sizeof state[0]);
    const double floor[] = {f.there ? 1.0 : 0.0, f.deck ? 1.0 : 0.0, f.up.x, f.up.y, f.up.z, f.height, f.speed};
    numbers("floor", floor, 7);
    Pose p[BONES];
    pose(a, p);
    double b[BONES * 7];
    for (int k = 0; k < BONES; ++k) { const double v[] = {p[k].at.x, p[k].at.y, p[k].at.z, p[k].turn.w, p[k].turn.x, p[k].turn.y, p[k].turn.z}; for (int i = 0; i < 7; ++i) b[7 * k + i] = v[i]; }
    numbers("bones", b, BONES * 7);
    double m[14];
    for (int k = 0; k < 2; ++k) { const Pose q = ductMouth(k ? 1 : -1, a); const Vec3 d = rotate(q.turn, {-1, 0, 0}); const double v[] = {q.at.x, q.at.y, q.at.z, d.x, d.y, d.z, 0}; for (int i = 0; i < 7; ++i) m[7 * k + i] = v[i]; }
    numbers("mouths", m, 14);
    std::printf("}\n");
}

void fly(const char* name, int tenths) { for (int i = 0; i < tenths && oc_out()[OC_CRASHED] == 0; ++i) { oc_step(5); say(name); } }
void begin(int scene) { oc_reset(32.91569901, -97.02600098, 180.3); oc_world(OC_WORLD_ROOFED); if (scene) oc_scene(scene); ++flights; }

// The eye that follows free hands, over a loop, a roll, half a loop with a roll out of it, and level flight, at uneven frames; and the
// buffet. What it was given and what it made of it, for the page's own to be given the same.
void eyes() {
    std::mt19937 r(9);
    std::uniform_real_distribution<double> frame(0.004, 0.05);
    Follow f;
    const Vec3 up = unit(Vec3{0.02, -0.03, 1}), ahead = unit(cross(cross(up, Vec3{0.6, -0.8, 0}), up)), side = cross(ahead, up);
    double t = 0, pitch = 0, roll = 0;
    const auto three = [](const char* n, Vec3 v) { std::printf("\"%s\":[%.17g,%.17g,%.17g],", n, v.x, v.y, v.z); };
    while (t < 60) {
        const double dt = frame(r);
        t += dt;
        const double bends = t < 5 ? 0 : t < 17 ? 0.55 : t < 25 ? 0 : t < 31 ? 0.5236 : t < 40 ? 0 : t < 52 ? -0.4 : 0, rolls = t > 18 && t < 21 ? 2.1 : t > 31 && t < 33 ? 1.57 : 0;
        pitch += bends * dt;
        roll += rolls * dt;
        const Vec3 to = unit(ahead * std::cos(pitch) + up * std::sin(pitch)), over = up * std::cos(pitch) - ahead * std::sin(pitch), skin = unit(over * std::cos(roll) + side * std::sin(roll));
        const bool fresh = !f.going();
        f.step(to, skin, up, dt, ahead);
        double across, lift;
        buffet(t, 0.5 + 0.5 * std::sin(t), &across, &lift);
        std::printf("{\"eye\":{");
        three("to", to); three("skin", skin); three("up", up); three("heading", ahead); three("dir", f.dir()); three("top", f.up());
        std::printf("\"dt\":%.17g,\"t\":%.17g,\"fresh\":%d,\"level\":%d,\"buffet\":[%.17g,%.17g]}}\n", dt, t, fresh ? 1 : 0, f.level(ahead, up) ? 1 : 0, across, lift);
    }
}

}   // namespace

int main() {
    std::printf("{\"names\":[");
    for (int k = 0; k < BONES; ++k) std::printf("%s\"%s\"", k ? "," : "", boneName(k));
    std::printf("]}\n");
    begin(OC_SCENE_RUNWAY);   // the roll, the rotation, the gear away
    fly("take-off", 700);
    begin(OC_SCENE_AEROBATICS);   // by hand, on the thrust vectoring for a part of it, the gear down and up again
    std::mt19937 r(4);
    std::uniform_real_distribution<double> u(-1, 1);
    for (int i = 0; i < 60; ++i) {
        if (i == 20 || i == 40) oc_tv(i == 20);
        oc_controls(u(r), u(r), u(r), 0.6 + 0.4 * u(r), 0, 0, 0, i > 8 && i < 14, 0);
        fly("by hand", 10);
    }
    begin(OC_SCENE_HOVER);   // jet-borne, and down onto the deck
    oc_auto(OC_AUTO_DECK);
    fly("the deck", 500);
    oc_auto(OC_AUTO_TAKEOFF);
    fly("the deck", 300);
    begin(OC_SCENE_ORBIT);   // the probe out
    fly("orbit", 60);
    begin(OC_SCENE_FINAL);   // down on the runway, braked and steered
    oc_auto(OC_AUTO_RETURN);
    fly("the landing", 2200);
    eyes();
    return 0;
}
