// Standalone C++17 acceptance tests for the Web 12 portable damage provider.
#include "systems12/damage.h"
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>

using namespace ship12;

namespace {
constexpr double dt = .02;
constexpr double full[3] = {1, 1, 1};
constexpr double dry[3] = {0, 0, 0};
constexpr double sonic = 340.294;
constexpr double radians = .017453292519943295;
int checks;
#define CHECK(predicate) do { ++checks; if (!(predicate)) { \
    std::fprintf(stderr, "damage test line %d failed: %s\n", __LINE__, #predicate); \
    std::exit(1); } } while (false)

DamageState fresh(bool down = false) {
    DamageState d{};
    resetDamage(d, down);
    return d;
}
DamageAir stream(double pressure, double speed = sonic, double incidence = 0) {
    DamageAir a{};
    a.rho = 2*pressure/(speed*speed);
    a.velocity = {speed*std::cos(incidence*radians), 0, speed*std::sin(incidence*radians)};
    return a;
}
DamageAir entry(double reference, double alpha) {
    const double speed = 7600;
    DamageAir a = stream(0, speed, alpha);
    const double root = reference/(1.7415e-4*speed*speed*speed);
    a.rho = root*root;
    a.temperature = 212;
    a.sound = 292;
    return a;
}
void tick(DamageState& d, const DamageAir& a, bool down, bool bypass = false,
          const double* power = full, double seconds = dt) {
    const DamageDemand r = damageDemand(d, a, down, bypass, seconds);
    advanceDamage(d, a, r, power, seconds);
}
void run(DamageState& d, DamageAir a, int ticks, bool down = false, bool bypass = false,
         const double* power = full) {
    for (int t = 0; t < ticks; ++t) {
        if (d.pumpLost) a.cooling = 0;
        tick(d, a, down, bypass, power);
    }
}
void survey() {
    for (double q = 12000; q <= 42000; q += 2000) {
        DamageState d = fresh();
        DamageAir a = stream(q);
        run(d, a, 400, true, true);
        std::printf("override q %.0f Pa", q);
        for (const DamageLeg& g : d.leg)
            std::printf(" | %.3f %s damage %.3f door %.2f", g.position,
                        g.lost ? "LOST" : g.jammed ? "JAM" : g.stalled ? "STALL" :
                        g.locked ? "LOCK" : "MOVE", g.strain, g.doorStrain);
        std::printf("\n");
    }
    for (int t = 20; t <= 180; t += 10) {
        DamageState d = fresh();
        run(d, entry(245740, -40), t*50);
        const DamageZone& z = d.zone[Dorsal];
        std::printf("inverted %3d s skin %.0f K back %.0f K box %.0f K damage %.2f faults %d%d%d",
            t, z.skinK, z.backK, z.equipmentK, z.damage, d.sensorLost, d.pumpLost, d.feedLost[0]);
        run(d, DamageAir{}, 12000);
        std::printf(" after soak %.0f K %d%d%d port %.0f K set %.3f\n",
            z.equipmentK, d.sensorLost, d.pumpLost, d.feedLost[0], d.leg[1].braceK, d.leg[1].heatSet);
    }
    DamageState control = fresh();
    run(control, entry(600000, 40), 45000);
    for (int i = 0; i < ZoneCount; ++i) {
        const DamageZone& z = control.zone[i];
        std::printf("protected 900 s zone %d skin %.0f K back %.0f K box %.0f K damage %.2f\n",
                    i, z.skinK, z.backK, z.equipmentK, z.damage);
    }
}

bool near(double x, double y, double tolerance = 1.e-10) { return std::fabs(x-y) <= tolerance; }
void travelAndContact() {
    DamageState d = fresh();
    const DamageAir a{};
    const auto before = damageHash(d);
    double joules = 0;
    for (int n = 0; n < 140; ++n) {
        const auto stamp = damageHash(d);
        const DamageDemand r = damageDemand(d, a, true, false);
        const DamageLoads loads = damageLoads(d, a);
        CHECK(loads.force.x == 0 && loads.moment.z == 0 && loads.lostKg == 0);
        CHECK(damageHash(d) == stamp);
        for (int i = 0; i < 3; ++i) {
            CHECK(near(r.watts[i], 4000, 1.e-7));
            CHECK(gearSupport(d, i) == 0);
            joules += r.watts[i]*dt;
        }
        advanceDamage(d, a, r, full);
        if (n == 12) CHECK(d.leg[1].door > 0 && d.leg[1].inner > 0 && gearPoint(d, 1).z < 1.1);
    }
    CHECK(before != damageHash(d) && near(joules, 33600, 1.e-7));
    CHECK(near(gearPoint(d, 0).x, 10) && near(gearPoint(d, 1).x, -3));
    CHECK(near(gearPoint(d, 1).y, -3.5) && near(gearPoint(d, 2).y, 3.5));
    for (int i = 0; i < 3; ++i) {
        CHECK(d.leg[i].position == 1 && d.leg[i].locked && gearSupport(d, i) == 1);
        CHECK(near(gearPoint(d, i).z, 3));
        CHECK(d.leg[i].door == 1 && d.leg[i].inner == 0);
        CHECK(damageDemand(d, a, true, false).watts[i] == 0);
        CHECK(contactLimit(d, i) == (i ? 2350000 : 1450000));
        CHECK(!loadGear(d, i, i ? 280000 : 130000));
    }
    DamageState overloaded = d;
    CHECK(loadGear(overloaded, 2, 2350001));
    CHECK(overloaded.leg[2].reason == ContactLoad && overloaded.leg[2].contactN == 2350001);
    CHECK(!loadGear(overloaded, 2, 0) && overloaded.leg[2].contactN == 0);
    CHECK(!loadGear(overloaded, 2, 2350001));
    CHECK(!overloaded.leg[2].lost && overloaded.leg[2].collapsed && !overloaded.leg[2].locked);
    CHECK(gearSupport(overloaded, 2) == 0 && contactLimit(overloaded, 2) == 0);
    CHECK(gearSupport(overloaded, 1) == 1 && damageLoads(overloaded, a).lostKg == 0);
    run(d, a, 140);
    for (int i = 0; i < 3; ++i)
        CHECK(d.leg[i].position == 0 && !d.leg[i].locked && contactLimit(d, i) == 0);

    // Contact at 7000 us. Only a lock strictly before impact can carry the load.
    d = fresh();
    run(d, a, 139, true);
    for (int lockUs = 6999; lockUs <= 7001; ++lockUs) {
        DamageState sample = d;
        tick(sample, a, true, false, full, (20000 - lockUs)*1.e-6);
        const auto last = damageDemand(sample, a, true, false);
        CHECK(near(last.watts[0]*dt, 4000*lockUs*1.e-6, 1.e-8));
        tick(sample, a, true, false, full, .006999);
        const bool prior = sample.leg[1].locked;
        CHECK(prior == (lockUs < 7000));
        tick(sample, a, true, false, full, .000001);
        CHECK(sample.leg[1].locked == (lockUs <= 7000));
        CHECK(contactLimit(sample, 1, prior) == (prior ? 2350000 : 58750));
        CHECK(loadGear(sample, 1, 180000, prior) == !prior);
        CHECK((gearSupport(sample, 1) > 0) == prior);
        tick(sample, a, true, false, full, .013);
        CHECK(sample.leg[1].locked == prior && sample.leg[1].collapsed == !prior);
    }

    d = fresh();
    run(d, a, 200, true, false, dry);
    CHECK(d.leg[1].position == 0 && d.leg[1].watts == 0 && !d.leg[1].stalled);
    const double split[3] = {1, 0, .5};
    run(d, a, 140, true, false, split);
    CHECK(d.leg[0].locked && d.leg[1].position == 0 && near(d.leg[2].position, .5));
    CHECK(!d.leg[1].stalled && !d.leg[2].locked);
    run(d, a, 140, true);
    CHECK(d.leg[1].locked && d.leg[2].locked);
    run(d, a, 20, false, false, dry);
    CHECK(d.leg[1].locked && gearSupport(d, 1) == 1);
    std::printf("140 tick stroke %.3f J. Lock boundary 6999/7000/7001 us passed.\n", joules);
}

void pressureAndFlow() {
    const DamageAir thin = stream(678), dense = stream(38886);
    DamageState d = fresh();
    run(d, dense, 400, true);
    CHECK(d.inhibit == GearPressure && d.handle && !d.target);
    for (const DamageLeg& g : d.leg)
        CHECK(g.door == 0 && g.watts == 0 && g.strain == 0 && !g.lost);
    CHECK(damageLoads(d, dense).force.x == 0);
    run(d, thin, 200, true);
    CHECK(d.inhibit == GearPressure && d.leg[0].position == 0);
    tick(d, thin, false);
    run(d, thin, 140, true);
    CHECK(d.leg[0].locked && !d.inhibit);
    DamageAir noData = thin;
    noData.valid = false;
    d = fresh();
    tick(d, noData, true);
    CHECK(d.inhibit == GearNoData && !d.target);
    tick(d, noData, true, true);
    CHECK(!d.inhibit && d.target && d.leg[1].position > 0);
    run(d, noData, 139, true);
    CHECK(d.leg[1].locked);
    tick(d, thin, true);
    CHECK(near(d.leg[1].q, 678, .0001));
    const DamageLoads forward = damageLoads(d, thin);
    DamageAir tail = thin;
    tail.velocity.x *= -1;
    const DamageLoads reverse = damageLoads(d, tail);
    CHECK(forward.force.x < 0 && near(reverse.force.x, -forward.force.x));
    CHECK(near(forward.moment.z, 0) && forward.moment.y < 0);
    const double hinge = d.leg[1].hinge;
    tick(d, tail, true);
    CHECK(hinge > 0 && near(d.leg[1].hinge, -hinge));
    CHECK(d.zone[Nose].flux < d.zone[Belly].flux*1.01);
    DamageAir co = dense;
    co.velocity = {};
    tick(d, co, true);
    CHECK(d.leg[0].q == 0 && d.leg[1].q == 0 && d.leg[2].q == 0);
    CHECK(damageLoads(d, co).force.x == 0 && d.zone[Belly].flux == 0);
    co.legWind[1].x = -80;
    tick(d, co, true);
    CHECK(near(d.leg[1].q, .5*co.rho*80*80) && d.leg[2].q == 0);
    CHECK(damageLoads(d, co).moment.z < 0);
    DamageAir spin = thin;
    spin.rates.z = .2;
    tick(d, spin, true);
    CHECK(d.leg[1].q > d.leg[2].q && damageLoads(d, spin).moment.z < 0);
    DamageAir slip = thin;
    slip.velocity.y = 65;
    const DamageLoads right = damageLoads(d, slip);
    slip.velocity.y *= -1;
    const DamageLoads left = damageLoads(d, slip);
    CHECK(right.force.y < 0 && left.force.y > 0 && near(right.moment.x, -left.moment.x));
    CHECK(near(right.moment.z, -left.moment.z));
    DamageAir slow = stream(678, 180);
    CHECK(damageLoads(d, slow).force.x > forward.force.x);
    tick(d, slow, true);
    const double heat = d.zone[Nose].flux;
    tick(d, thin, true);
    CHECK(d.zone[Nose].flux > heat && near(d.leg[1].q, 678));
    DamageAir vacuum = dense;
    vacuum.rho = 0;
    vacuum.velocity.x = 9000;
    tick(d, vacuum, true);
    CHECK(damageLoads(d, vacuum).force.x == 0 && d.leg[2].q == 0 && d.zone[Nose].flux == 0);
    DamageState moving = fresh();
    co.legWind[1] = {};
    run(moving, co, 70, true);
    CHECK(moving.leg[1].q > 0);  // the trunnion is still but the tyre is moving
    std::printf("Mach 1 interlock and moving-point air samples passed.\n");
}
void structuralDamage() {
    DamageState d = fresh();
    const DamageAir dense = stream(38886);
    DamageAir sector = dense;
    sector.legRho[0] = sector.legRho[2] = stream(678).rho;
    CHECK(damageDemand(d, sector, true, false).inhibit == GearPressure);
    bool bent = false, jammed = false, separated = false;
    DamageState jam{}, saved{};
    for (int n = 0; n < 300; ++n) {
        tick(d, sector, true, true);
        const DamageLeg& g = d.leg[1];
        if (g.bent && !bent) { saved = d; bent = true; }
        if (g.jammed && !g.lost && !jammed) { jam = d; jammed = true; }
        if (g.lost && !separated) {
            separated = true;
            CHECK(gearSupport(d, 1) == 0 && contactLimit(d, 1) == 0);
            CHECK(!loadGear(d, 1, 1.e6) && !d.leg[1].collapsed);
            CHECK(damageDemand(d, sector, true, true).watts[1] == 0);
        }
    }
    CHECK(bent && jammed && separated);
    CHECK(d.leg[1].doorLost && d.leg[1].watts == 0 && d.leg[1].reason == AirLoad);
    CHECK(d.leg[0].locked && d.leg[2].locked && !d.leg[2].bent);
    const DamageAir approach = stream(5500, 100);
    const DamageLoads drag = damageLoads(d, approach);
    CHECK(drag.lostKg == 301 && drag.lostFirst.y < 0 && drag.lostInertia.z > 0);
    CHECK(drag.force.x < 0 && drag.moment.z > 0);
    DamageState detached = d;
    run(detached, approach, 300);
    run(detached, approach, 300, true);
    CHECK(damageLoads(detached, approach).lostKg == drag.lostKg);
    CHECK(detached.leg[1].lost && gearSupport(detached, 1) == 0);
    CHECK(detached.leg[0].locked && detached.leg[2].locked);
    const double atJam = jam.leg[1].position;
    const double initialK = jam.leg[1].motorK;
    CHECK(damageDemand(jam, approach, true, false).watts[1] == 9000);
    run(jam, approach, 200, false);
    CHECK(jam.leg[1].stalled && jam.leg[1].position == atJam && jam.leg[1].motorK > initialK);
    run(jam, DamageAir{}, 7000, true);
    CHECK(jam.leg[1].motorOpen && jam.leg[1].watts == 0 && jam.leg[1].position == atJam);
    CHECK(damageDemand(jam, approach, false, false).watts[1] == 0);
    CHECK(gearSupport(jam, 1) == 0);
    CHECK(saved.leg[1].bent && !saved.leg[1].jammed);
    run(saved, DamageAir{}, 200, true);
    CHECK(saved.leg[1].locked && gearSupport(saved, 1) < 1 && gearSupport(saved, 1) > 0);
    CHECK(loadGear(saved, 1, .5*(contactLimit(saved, 1) + 2350000.)));

    // Open leaves can fail while an unpowered leg remains folded.
    d = fresh();
    run(d, DamageAir{}, 23, true);
    run(d, dense, 500, true, true, dry);
    CHECK(d.leg[1].doorLost && !d.leg[1].lost && !d.leg[1].jammed);
    CHECK(damageLoads(d, dense).lostKg == 57);
    run(d, approach, 160, true);
    CHECK(d.leg[1].locked && d.leg[1].doorLost && d.leg[1].door == 0);
    // A straight, torque-limited mechanism can restart after the load drops.
    d = fresh();
    run(d, DamageAir{}, 85, true);
    const double voltage[3] = {1, .1, 1};
    const double old = d.leg[1].position;
    tick(d, stream(13000), true, false, voltage);
    CHECK(d.leg[1].stalled && d.leg[1].position == old && !d.leg[1].bent);
    CHECK(damageDemand(d, stream(13000), true, false).watts[1] == 9000);
    run(d, DamageAir{}, 75, true);
    CHECK(d.leg[1].locked && !d.leg[1].stalled);
    std::printf("Aerodynamic stall, bend, jam, stalled heating, tear and collapse passed.\n");
}

void thermalPaths() {
    const DamageAir hot = entry(245740, -40);
    DamageState control = fresh();
    run(control, entry(600000, 40), 45000);
    CHECK(control.zone[Belly].flux > 200000 && control.zone[Dorsal].flux < 2000);
    CHECK(!control.sensorLost && !control.pumpLost && control.maxDamage == 0);
    CHECK(!control.feedLost[0] && !control.feedLost[1] && control.authority[0] == 1);
    CHECK(control.maxSkinK > 1500 && control.maxSkinK < 1800);
    DamageState d = fresh();
    tick(d, hot, false);
    CHECK(d.zone[Belly].flux < 1000 && d.zone[Dorsal].flux > 100000);
    CHECK(d.zone[Dorsal].skinK > 294 && d.zone[Dorsal].equipmentK == 294);
    // Rotation around an unchanged local velocity has no incidence switch.
    DamageState roll = fresh();
    DamageAir unchanged = hot;
    unchanged.rates = {-.07660444, 0, .06427876};
    tick(roll, unchanged, false);
    CHECK(roll.zone[Dorsal].flux > 100000 && roll.zone[Belly].flux < 1000);
    DamageAir cross = hot;
    cross.velocity = {0, 7600, 0};
    tick(roll, cross, false);
    CHECK(roll.zone[Starboard].flux > 200000 && roll.zone[Port].flux < 1000);
    cross.velocity.y *= -1;
    tick(roll, cross, false);
    CHECK(roll.zone[Port].flux > 200000 && roll.zone[Starboard].flux < 1000);
    DamageState shut = fresh(), open = fresh(true);
    const DamageAir belly = entry(245740, 40);
    tick(shut, belly, false);
    tick(open, belly, true);
    CHECK(open.zone[NoseBay].flux > 50*shut.zone[NoseBay].flux);
    CHECK(open.zone[PortBay].flux > 10*shut.zone[PortBay].flux);

    DamageState early = fresh();
    run(early, hot, 1000);
    run(early, DamageAir{}, 12000);
    CHECK(!early.sensorLost && !early.pumpLost && early.maxDamage == 0);
    DamageState soak = fresh();
    run(soak, hot, 2500);
    CHECK(!soak.sensorLost && soak.zone[Dorsal].equipmentK < 310);
    const double skin = soak.zone[Dorsal].skinK, box = soak.zone[Dorsal].equipmentK;
    DamageState noPump = soak;
    DamageAir offline{};
    offline.cooling = 0;
    run(noPump, offline, 12000);
    run(soak, DamageAir{}, 12000);
    CHECK(soak.zone[Dorsal].flux == 0 && soak.zone[Dorsal].skinK < skin);
    CHECK(soak.zone[Dorsal].equipmentK > box && soak.sensorLost && !soak.pumpLost);
    CHECK(noPump.zone[Dorsal].equipmentK > soak.zone[Dorsal].equipmentK);
    const double delayed = soak.zone[Dorsal].equipmentK;
    run(soak, DamageAir{}, 150000);
    CHECK(soak.zone[Dorsal].equipmentK < 320 && soak.sensorLost);
    CHECK(!soak.feedLost[0] && !soak.feedLost[1]);

    DamageState injured = fresh();
    run(injured, hot, 6000);
    CHECK(injured.sensorLost && !injured.pumpLost && !injured.feedLost[0]);
    run(injured, DamageAir{}, 12000);
    CHECK(injured.pumpLost && injured.feedLost[0] && !injured.feedLost[1]);
    CHECK(injured.zone[Dorsal].damage == 1 && injured.zone[Belly].damage == 0);
    CHECK(injured.authority[0] < .5 && injured.authority[1] == 1);
    CHECK(injured.leg[1].heatSet > .1 && injured.leg[2].heatSet == 0);
    CHECK(injured.leg[1].reason == HeatOnly && injured.leg[2].reason == CauseUnknown);
    DamageState cold = fresh();
    const DamageAir margin = stream(15950);
    run(cold, margin, 650, true);
    run(injured, margin, 650, true);
    CHECK(cold.leg[1].locked && !cold.leg[1].bent && !cold.leg[2].bent);
    CHECK(injured.leg[1].lost && injured.leg[2].locked && !injured.leg[2].bent);
    CHECK(injured.leg[1].reason == AirLoad);
    std::printf("Protected peak %.1f K. Dorsal box %.1f K at cutoff, %.1f K after soak. Hot port attachment lost at %.0f Pa.\n",
                control.maxSkinK, box, delayed, .5*margin.rho*sonic*sonic);
}
void branchAndReplay() {
    DamageState live = fresh();
    const DamageAir a = stream(38886);
    run(live, a, 35, true, true);
    const auto stamp = damageHash(live);
    DamageState sample = live, again{};
    std::memcpy(&again, &live, sizeof(live));
    for (int i = 0; i < 250; ++i) {
        for (int j = 0; j < 3; ++j) {
            (void)damageDemand(live, a, true, true);
            (void)damageLoads(live, a);
            (void)gearPoint(live, j);
            (void)gearSupport(live, j);
            (void)contactLimit(live, j);
        }
        tick(sample, a, true, true);
        tick(again, a, true, true);
        CHECK(damageHash(sample) == damageHash(again));
        CHECK(damageHash(live) == stamp);
    }
    CHECK(sample.leg[1].lost && !live.leg[1].lost);
    CHECK(damageHash(sample) != stamp);
    std::printf("Read, prediction, restore and repeated failure trace agreed.\n");
}
void energyAndEnvelope() {
    DamageState moving = fresh(), idle = moving, stalled = moving;
    stalled.leg[0].jammed = true;
    tick(moving, DamageAir{}, true);
    tick(idle, DamageAir{}, true, false, dry);
    tick(stalled, DamageAir{}, true);
    const double heat = 2600*(moving.leg[0].motorK - idle.leg[0].motorK);
    const double stallHeat = 2600*(stalled.leg[0].motorK - idle.leg[0].motorK);
    CHECK(near(heat + 6700*moving.leg[0].position, 80, 1.e-8));
    CHECK(near(stallHeat, 180, 1.e-8));
    CHECK(!idle.leg[0].stalled && idle.leg[0].watts == 0);

    DamageState flight = fresh(true);
    for (int i = 0; i < 140; ++i) {
        const double tas = 130 + 9*i*dt;
        tick(flight, stream(.5*1.225*tas*tas, tas, 10), false);
    }
    for (const DamageLeg& g : flight.leg) CHECK(g.position == 0 && !g.bent && !g.doorLost);
    run(flight, stream(77, 97.7), 140, true);
    for (const DamageLeg& g : flight.leg) CHECK(g.locked && !g.bent && !g.doorLost);
    CHECK(damageDemand(fresh(), stream(15999.99), true, false).inhibit == GearClear);
    CHECK(damageDemand(fresh(), stream(16000.01), true, false).inhibit == GearPressure);

    DamageAir high = stream(678);
    high.legRho[2] = stream(38886).rho;
    CHECK(damageDemand(fresh(), high, true, false).inhibit == GearPressure);
    DamageState leaf = fresh();
    run(leaf, high, 220, true, true);
    CHECK(leaf.leg[0].locked && leaf.leg[1].locked && leaf.leg[2].lost);
    const DamageAir preview = stream(5500, 100);
    CHECK(damageLoads(leaf, preview).moment.z < 0);

    // A high pressure at a stowed bay produces no aerodynamic deployment damage.
    DamageState stowed = fresh();
    run(stowed, stream(80000, 420), 5000);
    for (const DamageLeg& g : stowed.leg)
        CHECK(!g.bent && g.doorStrain == 0 && g.strain == 0 && g.q > 79000);
    CHECK(damageLoads(stowed, high).lostKg == 0);
    // A locked brace can still be torn away by subsequent acceleration.
    DamageState down = fresh(true);
    run(down, stream(38886), 120, true);
    for (int i = 0; i < 3; ++i)
        CHECK(down.leg[i].lost && !down.leg[i].locked && gearSupport(down, i) == 0);
    CHECK(damageLoads(down, high).lostKg == 797);
    std::printf("Motor energy, launch and final envelopes, local density and retained loads passed.\n");
}

void hashCoverage() {
    const DamageState base = fresh();
    const auto hash = damageHash(base);
    for (int i = 0; i < 3; ++i) {
#define LEG_NUMBER(name) do { auto d = base; d.leg[i].name += .125; CHECK(damageHash(d) != hash); } while (false)
#define LEG_FLAG(name) do { auto d = base; d.leg[i].name = true; CHECK(damageHash(d) != hash); } while (false)
        LEG_NUMBER(position); LEG_NUMBER(door); LEG_NUMBER(inner); LEG_NUMBER(strain);
        LEG_NUMBER(doorStrain); LEG_NUMBER(heatSet); LEG_NUMBER(q); LEG_NUMBER(hinge);
        LEG_NUMBER(motorK); LEG_NUMBER(braceK); LEG_NUMBER(rate); LEG_NUMBER(contactN); LEG_NUMBER(watts);
        LEG_FLAG(locked); LEG_FLAG(bent); LEG_FLAG(jammed); LEG_FLAG(lost);
        LEG_FLAG(doorLost); LEG_FLAG(stalled); LEG_FLAG(collapsed); LEG_FLAG(motorOpen);
        auto trial = base;
        trial.leg[i].reason = ContactLoad;
        CHECK(damageHash(trial) != hash);
#undef LEG_NUMBER
#undef LEG_FLAG
    }
#define FIELD(name,value) do { auto d = base; d.name = value; CHECK(damageHash(d) != hash); } while (false)
    for (int j = 0; j < ZoneCount; ++j) {
        FIELD(zone[j].skinK, 777); FIELD(zone[j].backK, 333); FIELD(zone[j].equipmentK, 345);
        FIELD(zone[j].damage, .2); FIELD(zone[j].flux, 1);
    }
    FIELD(maxSkinK, 298); FIELD(maxDamage, .1); FIELD(sensorLost, true); FIELD(pumpLost, true);
    FIELD(feedLost[0], true); FIELD(feedLost[1], true); FIELD(authority[0], .5); FIELD(authority[1], .5);
    FIELD(handle, true); FIELD(target, true); FIELD(inhibit, GearPressure);
#undef FIELD
}
}  // namespace

int main(int argc, char** argv) {
    if (argc == 2 && std::strcmp(argv[1], "--survey") == 0) { survey(); return 0; }
    CHECK(sizeof(DamageState) <= 768);
    travelAndContact();
    pressureAndFlow();
    structuralDamage();
    thermalPaths();
    branchAndReplay();
    energyAndEnvelope();
    hashCoverage();
    std::printf("damage-12 passed %d checks, state %zu bytes\n", checks, sizeof(DamageState));
    return 0;
}
