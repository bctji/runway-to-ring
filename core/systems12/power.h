#pragma once

// Portable DC equipment. All state belongs to the aircraft being stepped.
// SI units except for explicit microsecond offsets. L/R masks use bits 0/1.
#include <cstddef>
#include <cstdint>
#include <type_traits>

namespace ship12 {

constexpr std::uint32_t PowerRevision = 0x000c0001u;
constexpr std::uint32_t PowerTickUs = 20000;
constexpr double SourceCapacityJ = 288000000.0;
constexpr double BatteryCapacityJ = 3600000.0;

enum PowerAction : std::uint32_t {
    P_ISOLATE_L=1, P_ISOLATE_R=2, P_RESET_L=4, P_RESET_R=8,
    P_FAULT_L=16, P_FAULT_R=32, P_SHORT_L=64, P_SHORT_R=128,
    P_SHED=256, P_RESTORE=512, P_GROUND_ON=1024, P_GROUND_OFF=2048,
    P_RESET_GEAR=4096, P_PUMP=8192, P_TIE_OPEN=16384, P_TIE_AUTO=32768
};

enum PowerEvent : std::uint32_t {
    PE_SOURCE_L=1, PE_SOURCE_R=2, PE_SHORT_L=4, PE_SHORT_R=8,
    PE_TIE_CLOSE=16, PE_TIE_OPEN=32, PE_SHED=64, PE_RESTORE=128,
    PE_GEAR_0=256, PE_GEAR_1=512, PE_GEAR_2=1024, PE_BATTERY_EMPTY=2048,
    PE_GROUND_ON=4096, PE_GROUND_OFF=8192, PE_REJECT=16384, PE_PROTECTION=32768,
    PE_PUMP_END=65536, PE_DATA_LOSS=131072, PE_DATA_RETURN=262144
};

// No resources, pointers or shared data. Use initialPower() for a fresh aircraft.
// The host owns the tick and submits ordered actions once per accepted tick.
struct PowerState {
    std::uint64_t tick;
    double sourceJ[2], batteryJ, tempK[2], gearHeat[3];
    std::uint32_t tieUs, pumpUs, bootUs[2], sampleUs[2];
    std::uint32_t isolateMask, tripMask, shortMask, gearTripMask;
    std::uint32_t sourceMask, busMask, sensorMask, displayMask;
    std::uint32_t pendingEvents, pendingDenied;
    bool tieOpen, tieClosed, groundRequested, ground, heaterSwitch, shed;
};
static_assert(std::is_trivially_copyable<PowerState>::value, "copy the complete electrical branch");

struct PowerInput {
    std::uint64_t tick = 0;
    double legW[3]{};                         // normal demand, nominal 4000 per leg
    double zoneK[2]{293.15,293.15};           // local equipment bay temperatures
    double sourceScale[2]{1,1};               // independent available fractions
    double coolantW = 0;                      // extra priority load on R
    std::uint32_t action = 0;
    std::uint32_t stallMask = 0;              // stalled and commanded draws locked-rotor current
    std::uint32_t shortMask = 0;              // latches a physical distribution fault
    std::uint32_t sensorFaultMask = 0;        // data unavailable even on a lit display
    bool groundAvailable = false;             // physical service and motion interlock
    bool coolantOff = false;                  // pump or its supply disconnected
};

struct PowerOutput {
    // Fractions, work and W/A readings integrate the accepted interval.
    // Voltage, contacts, validity and capacity are at the end of the interval.
    double legFraction[3]{}, legJ[3]{};
    double busV[2]{}, sourceW[2]{}, sourceA[2]{}, limitW[2]{}, sourceFraction[2]{};
    double tieW = 0;                          // positive R to L, negative L to R
    double batteryW = 0;                      // positive DC discharge, negative DC charge
    double batteryFraction = 0, groundW = 0;
    double coolantFraction = 0, controlFraction = 0;
    double baseJ = 0, coolantJ = 0, lossJ = 0;
    std::uint32_t sourceMask = 0, busMask = 0, sensorMask = 0, displayMask = 0;
    std::uint32_t gearTripMask = 0, shortMask = 0, events = 0, denied = 0;
    bool tieClosed = false, shed = false, ground = false;
    bool tieAuto = false, groundRequested = false, heaterSwitch = false;
    bool accepted = false;
};

PowerState initialPower() noexcept;
std::uint32_t commandPower(PowerState& p, std::uint32_t actions) noexcept;
PowerOutput advancePower(PowerState& p, const PowerInput& input) noexcept;
PowerOutput previewPower(const PowerState& p, const PowerInput& input) noexcept;
std::uint32_t powerHash(const PowerState& p) noexcept;

// Little-endian archive of future-affecting fields, with revision and checksum.
// Restore validates into a private copy before touching the destination.
constexpr std::size_t PowerSnapshotBytes = 150;
bool savePower(const PowerState& p, std::uint8_t* bytes, std::size_t size) noexcept;
bool restorePower(PowerState& p, const std::uint8_t* bytes, std::size_t size) noexcept;

// Earliest-event coordinator shared by the physical provider and portable probes.
// Each trial is read-only. An endpoint is consumed by the interval ending there.
struct PowerBoundary {
    std::uint32_t us, events = 0;
    void offer(std::uint32_t offset, std::uint32_t event) noexcept {
        if (offset < us) { us = offset; events = event; }
        else if (offset == us) events |= event;
    }
};

template<class Model>
bool solveInterval(Model& branch, std::uint32_t durationUs) noexcept {
    std::uint32_t elapsed = 0;
    for (unsigned retry = 0; retry < 48; ++retry) {
        const auto trial = branch.evaluate();
        PowerBoundary boundary{durationUs - elapsed};
        branch.locate(trial, boundary);
        if (boundary.us) branch.charge(trial, boundary.us);
        elapsed += boundary.us;
        if (boundary.events) branch.resolve(trial, boundary.events, elapsed);
        if (elapsed == durationUs) return true;
    }
    return false;   // caller discards the *entire* private trial
}

} // namespace ship12
