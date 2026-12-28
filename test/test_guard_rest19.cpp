// A copied return must not treat a roll on two mains as a completed landing. MIT.
// TEST: missing_nose
// TEST: normal_return
#include "internal.h"
#include <cstdio>
#include <cstring>
#include <vector>

extern "C" int oc_systems_enable(int);

namespace {
using namespace oc;
int errors = 0;
#define CHECK(expr) do { if (!(expr)) { std::printf("FAIL line %d: %s\n", __LINE__, #expr); ++errors; } } while (false)

double groundSpeed(const State& s) { return norm(s.v - cross({0, 0, WE}, s.r)); }

void start(bool equipment, bool missing, bool guard) {
    oc_reset(32.91569901, -97.02600098, 180.3);
    CHECK(oc_scene(OC_SCENE_FINAL));
    if (equipment) {
        CHECK(oc_touchdown17_enable(1));
        CHECK(oc_systems_enable(1));
    }
    if (missing) {
        // Seed only the detached nose assembly from a separate damage bench.
        // All flight motion, strut loads, brake application and outcomes are live.
        ship12::DamageState rig{};
        ship12::resetDamage(rig, true);
        ship12::DamageAir gust{};
        gust.legRho[0] = 1.225;
        gust.legWind[0].x = -500;
        const double fraction[3] = {};
        ship12::advanceDamage(rig, gust, ship12::damageDemand(rig, gust, true, false), fraction);
        CHECK(rig.leg[0].lost && rig.leg[0].doorLost && !rig.leg[0].locked);
        g.sys.skin.leg[0] = rig.leg[0];
        g.sys.loads = ship12::damageLoads(g.sys.skin, {});
        CHECK(g.sys.loads.lostKg == 195.);
    }
    oc_auto(OC_AUTO_RETURN);
    oc_guard(guard);
    CHECK(g.autoMode == OC_AUTO_RETURN && !g.onGround && !g.crashed);
}

int look(const State& branch, int most = 0) {
    const unsigned h = oc_hash();
    const int through = guardCrewThrough(branch, most);
    CHECK(oc_hash() == h);
    return through;
}

void missingNose() {
    start(true, true, false);
    CHECK(look(g, 10) == 10);   // A clear airborne recovery is still a valid proof.
    State before{};
    for (int i = 0; i < 13000 && !g.crashed && !g.onGround; ++i) {
        before = g;
        oc_step(1);
    }
    CHECK(g.onGround && !g.crashed && g.ret.touched && !before.onGround);
    const long long contact = g.n;
    const int firstProof = look(before);
    int moving = 0, shortProof = -1, proof = -1;
    long long startOfRun = 0;
    State prior = before;
    double speed = 0;
    for (int i = 0; i < 2500 && !g.crashed && !g.ret.stopped; ++i) {
        if (moving < 150) {
            const auto& leg = g.sys.skin.leg;
            const bool mains = g.onGround && leg[0].lost && !leg[0].contactN &&
                               leg[1].contactN > 0 && leg[2].contactN > 0;
            if (!moving) before = prior;
            moving = mains && groundSpeed(g) > 50. ? moving + 1 : 0;
            if (moving == 150) {
                startOfRun = before.n + 1;
                speed = groundSpeed(g);
                CHECK(look(before, 149) == 0);
                shortProof = look(before, 150);
                proof = look(before);
            }
            prior = g;
        }
        oc_step(1);
    }
    std::printf("Nose lost: initial support T%lld (proof %d), sustained mains T%lld, proof 150 %d, default %d, moving %d, speed at sample 150 %.3f m/s, crash %d stop %d at T%lld\n",
                contact, firstProof, startOfRun, shortProof, proof, moving, speed, g.crashed, g.ret.stopped, g.n);
    CHECK(moving == 150 && speed > 50.);
    CHECK(!firstProof && !shortProof && !proof);
    CHECK(g.crashed && !g.ret.stopped && g.n > startOfRun + 149);
    const long long wreck = g.n;
    start(true, true, true);
    for (int i = 0; i < 13000 && !g.crashed && !g.guard.saves; ++i) oc_step(1);
    std::printf("Guard on: first action T%lld, takes %d, on ground %d, speed %.3f m/s, altitude %.3f m\n",
                g.n, g.guard.saves, g.onGround, groundSpeed(g), localOf(g).alt);
    CHECK(g.guard.saves && !g.onGround && !g.crashed && g.n < contact);
    const long long action = g.n;
    double lowest = localOf(g).alt;
    for (int i = 0; i < 500 && !g.crashed; ++i) {
        oc_step(1);
        lowest = std::fmin(lowest, localOf(g).alt);
    }
    std::printf("After %lld ticks T%lld: alt %.3f low %.3f vs %.3f, crash %d, takes %d, on ground %d\n",
                g.n - action, g.n, localOf(g).alt, lowest, localOf(g).vs, g.crashed, g.guard.saves, g.onGround);
    CHECK(g.n > wreck && !g.crashed && !g.onGround && localOf(g).alt > 100 && localOf(g).vs > 0);
}

unsigned flightHash() {
    const int on = g.guard.on;
    g.guard.on = 0;
    const unsigned h = oc_flight_hash();
    g.guard.on = on;
    return h;
}

void normalReturn() {
    for (const bool equipped : {false, true}) {
        std::vector<unsigned> reference;
        for (const bool guard : {false, true}) {
            start(equipped, false, guard);
            int tick = 0, mismatches = 0;
            long long contact = 0, allLoaded = 0;
            State touchdown{};
            for (; tick < 14000 && !g.crashed && !g.ret.stopped; ++tick) {
                oc_step(1);
                if (!guard) reference.push_back(flightHash());
                else if (tick >= int(reference.size()) || reference[tick] != flightHash()) ++mismatches;
                if (g.onGround && !contact) {
                    contact = g.n;
                    touchdown = g;
                    std::printf("Healthy equipment %d guard %d: touch T%lld, speed %.2f\n",
                                equipped, guard, contact, groundSpeed(g));
                }
                const auto& leg = g.sys.skin.leg;
                if (equipped && !allLoaded && leg[0].contactN > 0 && leg[1].contactN > 0 && leg[2].contactN > 0) {
                    allLoaded = g.n;
                    std::printf("All three first loaded %lld ticks after touch, speed %.2f\n",
                                allLoaded - contact, groundSpeed(g));
                    CHECK(groundSpeed(g) > 50. && look(g, 150) == 0);
                }
            }
            std::printf("Healthy: stop after %lld ticks, %.2f m along, %.3f m off, takes %d, mismatches %d of %d\n",
                        g.n-contact, g.ret.stopAlong, g.ret.stopOff, g.guard.saves, mismatches, tick);
            CHECK(contact && !g.crashed && g.ret.stopped && supportedGear(g));
            CHECK(g.ret.stopAlong > 0 && g.ret.stopAlong < OC_RET_RUNWAY_M && std::fabs(g.ret.stopOff) < OC_RET_RUNWAY_HALF_M);
            CHECK(!g.guard.saves && !mismatches && int(reference.size()) == tick);
            CHECK(look(g, 149) == 0 && look(g, 150) == 1);
            if (equipped && !guard) {
                // Touch, bounce, rollout and actual stop. The forecast may need
                // longer than 30 s, but its grant ends at first contact.
                const int stop = int(g.n - contact);
                CHECK(allLoaded && stop > 1500);
                CHECK(look(touchdown, stop + 148) == 0);
                CHECK(look(touchdown, stop + 149) == 1);
                CHECK(look(touchdown) == 1);
                // Same historical stop record and relative speed, now beside the strip.
                State outside = g;
                const V3 offset = rotateAbout(site.e, {0, 0, 1}, WE * timeOf(g)) * (2 * OC_RET_RUNWAY_HALF_M);
                outside.r = outside.r + offset;
                outside.v = outside.v + cross({0, 0, WE}, offset);
                CHECK(outside.ret.stopped && groundSpeed(outside) < .3 && look(outside, 150) == 0);
            }
        }
    }
}
} // namespace

int main(int argc, char** argv) {
    const bool missing = argc == 1 || !std::strcmp(argv[1], "missing_nose");
    const bool normal = argc == 1 || !std::strcmp(argv[1], "normal_return");
    if (missing) missingNose();
    if (normal) normalReturn();
    return errors || (!missing && !normal);
}
