#pragma once
// Independent aircraft equipment. State is value-owned, including pending commands.
// No engine headers, singleton, storage, graphics or wall time.
#include "power.h"
#include "damage.h"
#include "hull25.h"

namespace ship12 {

constexpr unsigned Version = 1;
constexpr unsigned OverrideOn=65536, OverrideOff=131072, DataFail=262144, DataRestore=524288;
constexpr unsigned PumpStop=1048576, PumpStart=2097152;
constexpr unsigned LeftCut=4194304, LeftRun=8388608, RightCut=16777216, RightRun=33554432;

struct Ship {
    PowerState supply;
    DamageState skin;
    PowerOutput power;
    DamageLoads loads;
    double authority, control, cooling, bias;
    unsigned switches, command, denied, fail, started, tick, serial, priorLock;
    bool enabled;
    unsigned profile;
    hull25::State hull;
};
static_assert(std::is_trivially_copyable<Ship>::value, "Each branch owns all future-affecting state");
struct Conditions {
    DamageAir air;
    bool down, service;
    unsigned tick;
};
void commission(Ship& b, bool gearDown, unsigned tick);
bool request(Ship& b, unsigned id, unsigned serial);
void advance(Ship& b, Conditions input);
unsigned faults(const Ship& b);
unsigned fingerprint(const Ship& b);
int legState(const Ship& b, int i);
} // namespace ship12
