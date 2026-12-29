#include "damage.h"
#include "hull25.h"
#include <cmath>
#include <cstring>

namespace ship12 {
namespace {
constexpr double Quarter = 1.57079632679489661923, MotorW = 4000, StallW = 9000;
constexpr double CabinK = 294;
constexpr DamageVec Trunnion[] = {{10, 0, .42}, {-3, -3.5, .47}, {-3, 3.5, .47}};
constexpr double Side[] = {0, -1, 1};

double lo(double x, double y) { return x < y ? x : y; }
double hi(double x, double y) { return x > y ? x : y; }
double unit(double x) { return hi(0, lo(1, x)); }
double sq(double x) { return x * x; }
DamageVec add(DamageVec a, DamageVec b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
DamageVec scale(DamageVec a, double k) { return {a.x * k, a.y * k, a.z * k}; }
DamageVec cross(DamageVec a, DamageVec b) {
    return {a.y*b.z - a.z*b.y, a.z*b.x - a.x*b.z, a.x*b.y - a.y*b.x};
}
double norm2(DamageVec a) { return sq(a.x) + sq(a.y) + sq(a.z); }
double density(const DamageAir& a, int i) { return a.legRho[i] < 0 ? a.rho : a.legRho[i]; }
DamageVec velocity(const DamageAir& a, int i, DamageVec point, DamageVec joint = {}) {
    const DamageVec v = i < 0 ? a.velocity : add(a.velocity, scale(a.legWind[i], -1));
    return add(add(v, cross(a.rates, point)), joint);
}

// Match the drawing's smooth door, angular and telescoping schedules, including
// their derivatives. The moving tyre and the door see different gas velocities.
struct Ramp { double x, rate; };
Ramp smooth(double a, double b, double e, double rate) {
    const double x = unit((e - a) / (b - a));
    return {sq(x) * (3 - 2*x), 6*x*(1 - x)*rate / (b - a)};
}
void setTravel(DamageLeg& g, int i, double e) {
    g.position = e;
    g.door = g.doorLost ? 0 : smooth(0, .24, e, 0).x;
    g.inner = (g.doorLost || !i) ? 0 : smooth(0, .22, e, 0).x * (1 - smooth(.8, 1, e, 0).x);
}
struct Geometry {
    DamageVec centre, joint, leaf, leafJoint;
    double exposed;
};
Geometry geometry(const DamageLeg& g, int i) {
    const DamageVec h = Trunnion[i];
    const Ramp out = smooth(.18, .82, g.position, g.rate);
    const Ramp stretch = smooth(.5, .88, g.position, g.rate);
    const double sn = std::sin(Quarter * out.x), cs = std::cos(Quarter * out.x);
    const double length = 3 - h.z - (i ? .55 : .45) - .32 * (1 - stretch.x);
    const double along = length*cs, rate = .32*stretch.rate*cs - length*sn*Quarter*out.rate;
    const double doorAngle = Quarter*g.door;
    const double doorRate = Quarter*smooth(0, .24, g.position, g.rate).rate;
    return {
        {h.x - (i ? 0 : along), h.y - Side[i]*along, h.z + length*sn},
        {i ? 0 : -rate, -Side[i]*rate, .32*stretch.rate*sn + length*cs*Quarter*out.rate},
        {h.x, h.y + Side[i]*.48*(1 - std::cos(doorAngle)), 1 + .48*std::sin(doorAngle)},
        {0, Side[i]*.48*std::sin(doorAngle)*doorRate, .48*std::cos(doorAngle)*doorRate},
        sn
    };
}

struct Flow {
    DamageVec direction;
    double q, factor;  // pressure and bounded compressibility correction
};
Flow sample(const DamageAir& a, int i, DamageVec point, DamageVec joint) {
    const DamageVec v = velocity(a, i, point, joint);
    const double v2 = norm2(v), speed = std::sqrt(v2);
    const double mach = speed / hi(1, a.sound);
    const double factor = 1 + .24*unit((mach - .68) / .32) - .10*unit((mach - 1) / .6);
    return {scale(v, speed > 0 ? 1/speed : 0), .5*hi(0, density(a, i))*v2, factor};
}
void drag(DamageLoads& loads, const Flow& flow, DamageVec at, double cdArea) {
    const DamageVec force = scale(flow.direction, -flow.q*flow.factor*cdArea);
    loads.force = add(loads.force, force);
    loads.moment = add(loads.moment, cross(at, force));
}
void detached(DamageLoads& loads, double kg, DamageVec at) {
    loads.lostKg += kg;
    loads.lostFirst = add(loads.lostFirst, scale(at, kg));
    const DamageVec inertia = {sq(at.y)+sq(at.z), sq(at.x)+sq(at.z), sq(at.x)+sq(at.y)};
    loads.lostInertia = add(loads.lostInertia, scale(inertia, kg));
}

struct GearAir { double q, hinge, brace, leaf; };
// Signs describe resistance to extension. Structural stress includes crossflow
// even where the load is orthogonal to, or aids, the commanded movement.
GearAir airload(const DamageLeg& g, const DamageAir& a, int i, DamageLoads* loads = nullptr) {
    if (g.position == 0 && !g.doorLost && !g.lost) {
        const DamageVec v = velocity(a, i, Trunnion[i]);
        return {.5*hi(0, density(a, i))*norm2(v), 0, 0, 0};
    }
    const Geometry p = geometry(g, i);
    const Flow wheel = sample(a, i, p.centre, p.joint);
    const Flow door = sample(a, i, p.leaf, p.leafJoint);
    const DamageVec u = wheel.direction, v = door.direction;
    const double out = g.lost ? 0 : p.exposed;
    const double open = g.doorLost ? 0 : (.68*g.door + .32*(i ? g.inner : g.door));
    const double brace = wheel.q*wheel.factor*out*(i ? .123 : .09)*
                         (1 + .50*sq(u.y) + .34*Side[i]*u.y + .25*g.strain);
    const double leaf = door.q*door.factor*open*(i ? .036 : .027)*
                        (1 + .75*sq(v.y) + .36*Side[i]*v.y);
    const double hinge = brace*(u.x + .55*Side[i]*u.y + .55*u.z)
                       + leaf*(v.x + .50*Side[i]*v.y + .50*v.z);
    if (loads) {
        if (g.lost) detached(*loads, i ? 280 : 180, add(scale(Trunnion[i], .35), scale(p.centre, .65)));
        else drag(*loads, wheel, p.centre, (i ? .24 : .16)*out*(1 + .55*sq(u.y) + .45*g.strain));
        if (g.doorLost) {
            const DamageVec cavity = {Trunnion[i].x, Trunnion[i].y, 1};
            detached(*loads, i ? 21 : 15, cavity);
            drag(*loads, sample(a, i, cavity, {}), cavity, i ? .056 : .044);
        } else drag(*loads, door, p.leaf, (i ? .081 : .062)*open*(1 + .65*sq(v.y)));
    }
    return {wheel.q, hinge, brace, leaf};
}

double strength(const DamageLeg& g) {
    return hi(.18, 1 - .66*g.heatSet - .55*g.strain - .24*unit((g.braceK - 360)/100));
}
double motion(const DamageLeg& g, double resistance, double fraction) {
    if (g.jammed || g.lost || g.collapsed || g.motorOpen || fraction <= 0) return 0;
    const double torque = 6100*fraction*(1 - .55*unit((g.motorK - 365)/85));
    return fraction * unit((torque - resistance)/(.6*torque)) *
           (1 - .8*g.strain) / GearStrokeSeconds;
}
double remaining(const DamageLeg& g, bool down) { return down ? 1 - g.position : g.position; }
int interlock(const DamageState& d, const DamageAir& a) {
    if (!a.valid) return GearNoData;
    for (int i = 0; i < 3; ++i)
        if (!d.leg[i].lost && airload(d.leg[i], a, i).q > GearInhibitPa) return GearPressure;
    return GearClear;
}

void advanceLeg(DamageLeg& g, int i, const GearAir& air, bool down, double requested,
                double fraction, double dt, double bayK, double cooling) {
    g.contactN = 0;
    g.q = air.q;
    g.hinge = air.hinge;
    g.watts = requested * unit(fraction);
    const double direction = down ? 1. : -1.;
    const double speed = motion(g, direction*air.hinge, unit(fraction));
    const double travel = lo(remaining(g, down), dt*speed*unit(requested/MotorW));
    g.rate = direction*travel/dt;
    g.stalled = g.watts > 0 && travel == 0;
    if (travel > 0) {
        double next = g.position + direction*travel;
        if (next < 1e-12) next = 0;
        if (next > 1 - 1e-12) next = 1;
        setTravel(g, i, next);
        g.locked = next == 1;
    }
    if (g.lost) return;

    // A stopped motor dumps all input into the winding. A following air load
    // can back-drive the brake. Mechanical work is not charged to the bus twice.
    // 6700 J per full stroke leaves room for the rated opposing hinge work
    // (2440 N m through pi/2) within the 11200 J nominal electrical budget.
    const double work = 6700*std::fabs(g.rate) + Quarter*g.rate*air.hinge;
    const double motorHeat = g.watts - work;
    g.motorK += dt*(motorHeat + 6*(bayK - g.motorK) - (3 + 12*cooling)*(g.motorK - CabinK))/2600;
    if (g.motorK >= 455) {
        g.motorOpen = true;
        if (!g.reason) g.reason = HeatOnly;
    }

    // Plastic strain and hinge fatigue are retained through unloaded intervals.
    const double margin = strength(g);
    const double doorRatio = air.leaf / ((i ? 970. : 685.)*(1 - .45*g.heatSet));
    const double braceRatio = air.brace / ((i ? 2700. : 1840.)*margin);
    g.doorStrain = unit(g.doorStrain + dt*sq(hi(0, doorRatio - 1))*2);
    g.strain = unit(g.strain + dt*sq(hi(0, braceRatio - 1))*1.6);
    if (g.strain >= .08) g.bent = true;
    if (g.strain >= .40) g.jammed = true;
    if (g.strain >= 1) {
        g.lost = true;
        g.locked = g.stalled = false;
        g.rate = 0;  // retain the release geometry, never transport a wheel after release
    }
    if (g.doorStrain >= 1 || g.lost) {
        g.doorLost = true;
        g.inner = g.door = 0;
    }
    if (g.lost || (!g.collapsed && (g.bent || g.doorLost))) g.reason = AirLoad;
}

// Each circuit represents one square metre of skin, backing and local equipment.
// Capacities are J/K, conductances W/K, limits kelvin. Adjacent circuits exchange
// equal and opposite heat. The radiator and ambient gas are external sinks.
struct Panel {
    DamageVec point, normal;
    double skinCapacity, backingCapacity, boxCapacity;
    double conduct, link, limit;
};
constexpr Panel panels[ZoneCount] = {
    {{15, 0, 0},   {1, 0, 0},  28600, 23500, 9400, 1.5, 24, 2130},
    {{2, 0, 1},    {0, 0, 1},  24100, 22800, 8800, 1.8, 25, 1940},
    {{1, 0, -2},   {0, 0,-1},  12600, 11500, 5200,  48, 96,  750},
    {{-2, -6, 0},  {0,-1, 0},  15400, 11900, 5300,  42, 87,  850},
    {{-2, 6, 0},   {0, 1, 0},  15400, 11900, 5300,  42, 87,  850},
    {{10, 0, 1},   {0, 0, 1},  10000,  8800, 4200,  31, 85,  690},
    {{-3, -3.5, 1},{0, 0, 1},  11300,  9600, 4600,  35, 85,  690},
    {{-3, 3.5, 1}, {0, 0, 1},  11300,  9600, 4600,  35, 85,  690}
};

void thermal(DamageState& d, const DamageAir& a, const double toMotor[3], double dt) {
    double linkW[ZoneCount]{};
    const auto couple = [&](int i, int j, double k) {
        const double watts = k*(d.zone[i].backK - d.zone[j].backK);
        linkW[i] -= watts;
        linkW[j] += watts;
    };
    couple(Port, PortBay, 27);
    couple(Starboard, StarboardBay, 27);
    couple(Nose, NoseBay, 8);
    // A finite attachment node carries heat along the dorsal equipment rail
    // to the port main. The starboard trunnion has an independent load path.
    for (int i = 0; i < 3; ++i) {
        DamageLeg& g = d.leg[i];
        const int rail = i == 1 ? Dorsal : i == 2 ? Starboard : Nose;
        const int bay = NoseBay + i;
        const double fromRail = 28*(d.zone[rail].backK - g.braceK);
        const double fromBay = 35*(d.zone[bay].backK - g.braceK);
        linkW[rail] -= fromRail;
        linkW[bay] -= fromBay;
        g.braceK += dt*(fromRail + fromBay)/4600;
        g.heatSet = unit(g.heatSet + dt*sq(hi(0, g.braceK - 370)/100)/80);
        if (!g.reason && g.heatSet > 0) g.reason = HeatOnly;
    }
    d.maxSkinK = d.maxDamage = 0;
    const double gasK = lo(330, hi(150, a.temperature));
    for (int j = 0; j < ZoneCount; ++j) {
        DamageZone& z = d.zone[j];
        const Panel& p = panels[j];
        const int bay = j - NoseBay;
        const double rho = hi(0, bay < 0 ? a.rho : density(a, bay));
        const DamageVec v = velocity(a, bay, p.point);
        const double v2 = norm2(v), speed = std::sqrt(v2);
        const double incidence = speed > 0 ? unit((v.x*p.normal.x + v.y*p.normal.y + v.z*p.normal.z)/speed) : 0;
        double exposure = .003 + .997*sq(incidence);
        if (bay >= 0) {
            const DamageLeg& g = d.leg[bay];
            const double opening = g.doorLost ? 1 : bay ? .35*g.door + .65*g.inner : g.door;
            exposure = .0015 + .006*sq(incidence) + opening*(.075 + .86*sq(incidence));
        }
        const double reference = 1.7415e-4*std::sqrt(rho)*speed*v2;
        z.flux = lo(1.e8, exposure*reference);
        const double skyK = 240 + unit(4*rho)*(gasK - 240);
        const double radiation = .86*5.670374419e-8*(sq(sq(z.skinK)) - sq(sq(skyK)));
        const double convection = (3*unit(4*rho) + 1.6*std::sqrt(rho*lo(500, speed)))*(z.skinK - gasK);
        double through = .16*unit((z.damage - .35)/.65)*z.flux;
        if(j==Starboard && a.openSeam25) {
            // Replace an area of the one-square-metre side circuit with the
            // exposed backing along the actual swept edge. The footprint
            // samples its own local motion, including body rates. Gas hitting
            // the opening heats the backing directly, once. Preserve the
            // existing damage path on the remaining skin and cap the sum.
            const DamageVec local=velocity(a,-1,{hull25::X,hull25::Y,hull25::Z});
            const double edgeV2=norm2(local), edgeSpeed=std::sqrt(edgeV2);
            const double cosine=edgeSpeed>0?unit((hull25::Sweep*local.x+local.y)/
                (edgeSpeed*std::sqrt(1+sq(hull25::Sweep)))):0;
            const double edgeFlux=1.7415e-4*std::sqrt(rho)*edgeSpeed*edgeV2*(.003+.997*sq(cosine));
            const double patch=hull25::Area*edgeFlux;
            const double side=(1-hull25::Area)*z.flux;
            const double scale=1.e8/hi(1.e8,side+patch);
            z.flux=(side+patch)*scale;
            through=((1-hull25::Area)*through+patch)*scale;
        }
        const double toBack = p.conduct*(1 + 1.5*z.damage)*(z.skinK - z.backK);
        const double toBox = p.link*(z.backK - z.equipmentK);
        const double cooling = 3*(z.equipmentK - CabinK) + 42*unit(a.cooling)*hi(0, z.equipmentK - CabinK);
        z.skinK += dt*(z.flux - through - radiation - convection - toBack)/p.skinCapacity;
        z.backK += dt*(toBack + through - toBox + linkW[j])/p.backingCapacity;
        z.equipmentK += dt*(toBox - cooling - (bay >= 0 ? toMotor[bay] : 0))/p.boxCapacity;
        z.damage = unit(z.damage + dt*sq(hi(0, z.skinK - p.limit)/165)/25);
        d.maxSkinK = hi(d.maxSkinK, z.skinK);
        d.maxDamage = hi(d.maxDamage, z.damage);
    }

    // Insulation faults latch at the hardware, never from a skin reading alone.
    const double rail = d.zone[Dorsal].equipmentK;
    if (rail >= 348) d.sensorLost = true;
    if (rail >= 374) d.pumpLost = true;
    if (rail >= 410 || d.zone[Port].equipmentK >= 405) d.feedLost[0] = true;
    if (d.zone[Starboard].equipmentK >= 405) d.feedLost[1] = true;
    for (int i = 0; i < 2; ++i) {
        const double box = hi(d.zone[Port + i].equipmentK, i ? 0 : rail);
        d.authority[i] = 1 - .75*unit((box - 353)/65);
    }
}
}  // namespace

void resetDamage(DamageState& d, bool down) {
    d = {};
    for (int i = 0; i < 3; ++i) {
        setTravel(d.leg[i], i, down ? 1. : 0.);
        d.leg[i].locked = down;
        d.leg[i].motorK = d.leg[i].braceK = CabinK;
    }
    for (DamageZone& z : d.zone) z.skinK = z.backK = z.equipmentK = CabinK;
    d.maxSkinK = CabinK;
    d.authority[0] = d.authority[1] = 1;
    d.handle = d.target = down;
}

DamageDemand damageDemand(const DamageState& d, const DamageAir& a, bool down, bool overrideGear, double dt) {
    DamageDemand r{};
    r.handle = down;
    if (down && !d.target && !overrideGear)
        r.inhibit = d.handle && d.inhibit ? d.inhibit : interlock(d, a);
    r.target = down && !r.inhibit;
    if (!(dt > 0)) return r;
    for (int i = 0; i < 3; ++i) {
        const DamageLeg& g = d.leg[i];
        if (g.lost || g.collapsed || g.motorOpen || remaining(g, r.target) <= 0) continue;
        const double hinge = airload(g, a, i).hinge;
        const double resistance = r.target ? hinge : -hinge;
        const double speed = motion(g, resistance, 1);
        r.watts[i] = speed > 0 && !(g.stalled && resistance > 0)
            ? MotorW*unit(remaining(g, r.target)/(dt*speed)) : StallW;
    }
    return r;
}

void advanceDamage(DamageState& d, const DamageAir& a, const DamageDemand& demand,
                   const double delivered[3], double dt) {
    if (!(dt > 0)) return;
    d.handle = demand.handle;
    d.target = demand.target;
    d.inhibit = demand.inhibit;
    double toMotor[3];
    for (int i = 0; i < 3; ++i) {
        DamageLeg& g = d.leg[i];
        const double bayK = d.zone[NoseBay + i].equipmentK;
        toMotor[i] = g.lost ? 0 : 6*(bayK - g.motorK);
        const GearAir air = airload(g, a, i);
        advanceLeg(g, i, air, d.target, demand.watts[i], delivered[i], dt, bayK, unit(a.cooling));
    }
    thermal(d, a, toMotor, dt);
}

DamageLoads damageLoads(const DamageState& d, const DamageAir& a) {
    DamageLoads result{};
    for (int i = 0; i < 3; ++i) {
        const DamageLeg& g = d.leg[i];
        if (g.position > 0 || g.lost || g.doorLost) airload(g, a, i, &result);
    }
    return result;
}
DamageVec gearPoint(const DamageState& d, int i) {
    if (i < 0 || i > 2 || d.leg[i].lost) return {};
    DamageVec p = geometry(d.leg[i], i).centre;
    p.z += i ? .55 : .45;
    return p;
}
double gearSupport(const DamageState& d, int i) {
    if (i < 0 || i > 2) return 0;
    const DamageLeg& g = d.leg[i];
    return g.locked && !g.lost && !g.collapsed ? strength(g) : 0;
}
double contactLimit(const DamageState& d, int i, bool priorLock) {
    if (i < 0 || i > 2) return 0;
    const DamageLeg& g = d.leg[i];
    if (g.lost || g.collapsed || g.position <= .18) return 0;
    return (i ? 2350000. : 1450000.)*strength(g)*(g.locked && priorLock ? 1 : .025);
}
bool loadGear(DamageState& d, int i, double compressiveN, bool priorLock) {
    if (i < 0 || i > 2) return false;
    const double limit = contactLimit(d, i, priorLock);
    DamageLeg& g = d.leg[i];
    g.contactN = limit > 0 ? hi(0, compressiveN) : 0;
    if (g.contactN <= limit) return false;
    g.collapsed = g.jammed = g.bent = true;
    g.reason = ContactLoad;
    g.locked = g.stalled = false;
    g.rate = 0;
    g.strain = hi(g.strain, .6);
    setTravel(g, i, lo(g.position, .26));
    return true;
}

std::uint32_t damageHash(const DamageState& d) {
    std::uint32_t h = 2166136261u;
    const auto word = [&](std::uint32_t x) { h = (h ^ x)*16777619u; };
    const auto number = [&](double x) {
        std::uint64_t bits;
        static_assert(sizeof(x) == sizeof(bits), "64-bit doubles required");
        std::memcpy(&bits, &x, sizeof(bits));
        word(static_cast<std::uint32_t>(bits));
        word(static_cast<std::uint32_t>(bits >> 32));
    };
    for (const DamageLeg& g : d.leg) {
        number(g.position); number(g.door); number(g.inner);
        number(g.strain); number(g.doorStrain); number(g.heatSet);
        number(g.q); number(g.hinge); number(g.motorK); number(g.braceK);
        number(g.rate); number(g.contactN); number(g.watts);
        word(static_cast<std::uint32_t>(g.reason));
        word(g.locked); word(g.bent); word(g.jammed); word(g.lost);
        word(g.doorLost); word(g.stalled); word(g.collapsed); word(g.motorOpen);
    }
    for (const DamageZone& z : d.zone) {
        number(z.skinK); number(z.backK); number(z.equipmentK); number(z.damage); number(z.flux);
    }
    number(d.authority[0]); number(d.authority[1]); number(d.maxSkinK); number(d.maxDamage);
    word(d.sensorLost); word(d.pumpLost); word(d.feedLost[0]); word(d.feedLost[1]);
    word(d.handle); word(d.target); word(static_cast<std::uint32_t>(d.inhibit));
    return h;
}

}  // namespace ship12
