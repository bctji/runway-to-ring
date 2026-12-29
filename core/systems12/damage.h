#pragma once
// Web 12. Body axes forward, right, down. SI. No host, renderer or global state.
#include <cstdint>
#include <type_traits>

namespace ship12 {

constexpr std::uint32_t DamageRevision = 0x000c0001u;
constexpr double GearInhibitPa = 16000.0;
constexpr double GearStrokeSeconds = 2.8;
enum DamageZoneId { Nose, Belly, Dorsal, Port, Starboard, NoseBay, PortBay, StarboardBay, ZoneCount };
enum GearInhibit { GearClear, GearPressure, GearNoData };
enum DamageReason { CauseUnknown, AirLoad, ContactLoad, HeatOnly };

struct DamageVec { double x, y, z; };
struct DamageAir {
    DamageVec velocity{};   // reference point minus gas velocity, including wind
    DamageVec rates{};      // body angular velocity minus local gas rotation, rad/s
    double rho = 0, sound = 340.294, temperature = 288.15;
    double cooling = 1;     // delivered pump fraction, including any alternate
    bool valid = true;      // usable indicated pressure, independent of physical air
    double legRho[3] = {-1, -1, -1};  // negative selects reference density
    DamageVec legWind[3]{}; // optional extra wind at each bay relative to the reference
    bool openSeam25 = false; // optional local starboard opening, independent of accumulated damage
};
struct DamageLeg {
    double position, door, inner;         // gearTravel(e), small and large openings
    double strain, doorStrain, heatSet;   // retained fractions. One means exhausted.
    double q, hinge, motorK;              // wheel pressure Pa, signed resisting N m, kelvin
    double braceK;                        // attachment temperature beneath the bay skin
    double rate, contactN, watts;         // stroke/s, last applied compression, motor input
    int reason;                          // dominant injury, see DamageReason
    bool locked, bent, jammed, lost, doorLost, stalled, collapsed, motorOpen;
};
struct DamageZone {
    double skinK, backK, equipmentK;
    double damage, flux;                  // persistent barrier damage, incident W/m²
};
struct DamageState {
    DamageLeg leg[3];                     // nose, left, right
    DamageZone zone[ZoneCount];
    double authority[2];                  // left and right local actuator thermal limits
    double maxSkinK, maxDamage;
    bool sensorLost, pumpLost, feedLost[2];
    bool handle, target;                  // last input vs accepted target
    int inhibit;
};
static_assert(std::is_trivial<DamageState>::value && std::is_trivially_copyable<DamageState>::value,
              "Flight branches and archives own independent damage state");
struct DamageDemand {
    double watts[3];                      // requested motor input for the interval
    bool handle, target;
    int inhibit;
};
struct DamageLoads {
    DamageVec force, moment;              // N and N m, about the original body reference
    double lostKg;                        // cumulative detached mass, not a per-tick debit
    DamageVec lostFirst, lostInertia;     // removed first moment and diagonal inertia
};

// Only at creation of a systems airframe. Restores and restarts retain the saved state.
void resetDamage(DamageState& d, bool down);
DamageDemand damageDemand(const DamageState& d, const DamageAir& a, bool down, bool overrideGear,
                          double dt = 0.02);
void advanceDamage(DamageState& d, const DamageAir& a, const DamageDemand& demand,
                   const double delivered[3], double dt = 0.02);
DamageLoads damageLoads(const DamageState& d, const DamageAir& a);
DamageVec gearPoint(const DamageState& d, int i);   // uncompressed tyre bottom in body axes
double gearSupport(const DamageState& d, int i);    // usable strength, zero until locked
// Pass the pre-impact latch when an advancing lock and contact can coincide.
// A simultaneous latch cannot carry the initial load. Stable reads use the current lock.
double contactLimit(const DamageState& d, int i, bool priorLock = true); // N before the brace folds
bool loadGear(DamageState& d, int i, double compressiveN, bool priorLock = true); // true on collapse
std::uint32_t damageHash(const DamageState& d);     // fieldwise, no padding bytes

}  // namespace ship12
