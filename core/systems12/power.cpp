#include "power.h"

#include <cmath>
#include <cstring>
#include <limits>

namespace ship12 {
namespace {
using U = std::uint32_t;
constexpr U TransferUs = 120000, PumpUs = 1000000;
constexpr U BootUs = 300000, SampleUs = 100000;
constexpr double TripK = 378.15, ResetK = 343.15;
constexpr double GearReset = 0.18;
constexpr double NominalV = 280, Droop = 0.060, SourceA = 150;
constexpr double SourceW = 40000, TieW = 30000, ControlW = 1200;
constexpr double ChargeEfficiency = 0.90, DischargeEfficiency = 0.92;
constexpr double Seconds = 1.0 / 1000000.0;

inline double lower(double a, double b) noexcept { return a < b ? a : b; }
inline double upper(double a, double b) noexcept { return a > b ? a : b; }
inline U countDown(U us, U by) noexcept { return us > by ? us - by : 0; }
inline bool between(double x, double a, double b) noexcept { return x >= a && x <= b; }

bool valid(const PowerState& p) noexcept {
    if (!between(p.batteryJ, 0, BatteryCapacityJ) || p.tieUs > TransferUs ||
        p.pumpUs > PumpUs || p.gearTripMask > 7 ||
        (p.isolateMask | p.tripMask | p.shortMask | p.sourceMask | p.busMask |
         p.sensorMask | p.displayMask) > 3 || (p.pendingEvents >> 19)) return false;
    if (p.tieClosed != (p.tieUs == TransferUs)) return false;
    if (p.tieUs && p.sourceMask != 1 && p.sourceMask != 2) return false;
    if (p.ground && p.sourceMask) return false;
    if ((p.sensorMask | p.displayMask) & ~p.busMask) return false;
    if ((p.tripMask & p.shortMask) != p.shortMask) return false;
    for (int k=0; k<2; ++k) {
        if (!between(p.sourceJ[k], 0, SourceCapacityJ) || !between(p.tempK[k], 0, 1.e6) ||
            p.bootUs[k] > BootUs || p.sampleUs[k] > SampleUs) return false;
        if (bool(p.bootUs[k]) == bool(p.displayMask & (1u << k)) ||
            bool(p.sampleUs[k]) == bool(p.sensorMask & (1u << k))) return false;
    }
    for (double heat : p.gearHeat) if (!between(heat, 0, 1)) return false;
    return true;
}

bool valid(const PowerInput& i) noexcept {
    if (!between(i.coolantW, 0, 1.e6) || (i.shortMask | i.sensorFaultMask) > 3 ||
        i.stallMask > 7) return false;
    for (int k=0; k<2; ++k)
        if (!between(i.zoneK[k], 0, 1.e6) || !between(i.sourceScale[k], 0, 1)) return false;
    for (double watts : i.legW) if (!between(watts, 0, 1.e6)) return false;
    return true;
}

// Independently current-limited DC feeds. There is at most one donor. The
// protected tie cannot parallel sources and cannot charge a faulted bus.
struct Distribution {
    double left[2]{}, used[2]{}, tieW = 0;
    int recipient = -1;
    double spare(int side) const noexcept {
        return side == recipient ? lower(left[1-side], TieW - std::abs(tieW)) : left[side];
    }
    double supply(int side, double request) noexcept {
        const double watts = lower(spare(side), request);
        const int donor = side == recipient ? 1-side : side;
        left[donor] -= watts;
        used[donor] += watts;
        if (side == recipient) tieW += side ? -watts : watts;
        return watts;
    }
};

struct Rates {
    double legW[3]{}, heatRate[3]{}, limitW[2]{}, busV[2]{}, sourceW[2]{};
    double sourceA[2]{}, drawW[2]{}, tempRate[2]{};
    double tieW=0, groundW=0, batteryW=0, batteryRate=0, baseW=0, coolantW=0;
    double coolantRequest=0, control=0, lossW=0;
    U sourceMask=0, busMask=0, displayFeed=0, sensorFeed=0, tieUs=0;
    bool ground=false, tieEligible=false, tieClosed=false, shed=false;
};

// An accepted segment cannot straddle these changes of electrical authority.
enum Crossing : U {
    X_DRY_L=1, X_DRY_R=2, X_HOT_L=4, X_HOT_R=8, X_TRANSFER=16,
    X_PUMP=32, X_EMPTY=64, X_FULL=128, X_LEG_0=256, X_LEG_1=512, X_LEG_2=1024
};

// Keep the remaining sub-microsecond energy on the safe side of a disconnect.
// It is accounted as bleed heat in resolve(). Threshold trips round up.
void threshold(PowerBoundary& b, double remaining, double perSecond, U event, bool floorUs=false) noexcept {
    if (perSecond <= 0 || remaining > perSecond * (b.us * Seconds) + 1.e-12) return;
    const double us = upper(0, remaining) * 1.e6 / perSecond;
    if (us <= double(b.us) + 1.e-7) {
        const U n = floorUs ? U(us + 1.e-8) : U(std::ceil(upper(0, us - 1.e-8)));
        b.offer(n, event);
    }
}

struct FlightPower {
    PowerState p;
    const PowerInput& i;
    PowerOutput o{};
    double coolantRequestJ = 0;

    Rates evaluate() const noexcept {
        Rates r;
        Distribution net;
        r.ground = p.groundRequested && i.groundAvailable && p.shortMask != 3;
        for (int k=0; k<2; ++k) {
            const U bit = 1u << k;
            if (p.shortMask & bit) continue;
            if (r.ground) { net.left[k] = SourceW; continue; }
            if (((p.isolateMask | p.tripMask) & bit) || p.sourceJ[k] <= 0) continue;
            const double derate = 1 - lower(0.60, upper(0, p.tempK[k] - ResetK) * (0.60 / (TripK - ResetK)));
            const double amps = SourceA * derate * i.sourceScale[k];
            r.limitW[k] = lower(SourceW, amps * (NominalV - Droop * amps));
            // Reject a start that cannot sustain even the essential controller.
            if (r.limitW[k] < ControlW) continue;
            net.left[k] = r.limitW[k];
            r.sourceMask |= bit;
        }
        r.tieEligible = !p.tieOpen && !p.shortMask && !r.ground &&
                        (r.sourceMask == 1 || r.sourceMask == 2) &&
                        net.left[0]+net.left[1] >= 2*ControlW;
        if (r.tieEligible && r.sourceMask == p.sourceMask) r.tieUs = p.tieUs;
        r.tieClosed = r.tieUs == TransferUs;
        if (r.tieClosed) net.recipient = r.sourceMask == 2 ? 0 : 1;

        // Source-side control comes first. A transfer may not brown out its donor.
        const int first = net.recipient == 0 ? 1 : 0;
        for (int n=0; n<2; ++n) {
            const int k = first ^ n;
            if (net.spare(k) < ControlW) continue;
            r.baseW += net.supply(k, ControlW);
            r.busMask |= 1u << k;
        }
        // Two redundant control lanes, either sufficient. Standby is diode
        // isolated and can never contribute to motors, a main bus or a short.
        if (r.busMask) r.control = 1;
        else if (p.batteryJ > 0) {
            r.control = 1;
            r.baseW += ControlW;
            r.batteryW = ControlW;
            r.batteryRate = -ControlW / DischargeEfficiency;
            r.lossW += -r.batteryRate - ControlW;
        }
        r.sensorFeed = r.busMask & ~i.sensorFaultMask;
        for (int k=0; k<2; ++k) if (r.busMask & (1u << k)) {
            if (net.spare(k) >= 800) {
                r.baseW += net.supply(k, 800);
                r.displayFeed |= 1u << k;
            }
        }
        r.coolantRequest = 3000 + i.coolantW + (p.pumpUs ? 6000 : 0);
        if (!i.coolantOff && (r.busMask & 2u)) r.coolantW = net.supply(1, r.coolantRequest);
        if (r.busMask & 1u) r.baseW += net.supply(0, 8000);
        if (r.busMask & 2u) r.baseW += net.supply(1, 11000);

        double gear = 0;
        for (int j=0; j<3; ++j) if (!(p.gearTripMask & (1u << j)))
            gear += lower(9000, i.legW[j]);
        r.shed = !p.heaterSwitch || (p.shed && gear > 0) ||
                 ((r.busMask & 1u) && net.spare(0) < 4000 + gear);
        if (!r.shed && (r.busMask & 1u)) r.baseW += net.supply(0, 4000);
        const double share = gear > 0 && (r.busMask & 1u) ? net.supply(0, gear) / gear : 0;
        for (int j=0; j<3; ++j) {
            const U bit = 1u << j;
            if (!(p.gearTripMask & bit)) r.legW[j] = lower(9000, i.legW[j]) * share;
            const bool stalled = (i.stallMask & bit) || i.legW[j] >= 9000;
            const double ratio = r.legW[j] / 9000;
            r.heatRate[j] = stalled && ratio > 0 ? ratio * ratio / 0.42 : -0.20;
        }

        // Charge only out of remaining capacity, never ahead of a moving leg.
        if (r.busMask && p.batteryJ < BatteryCapacityJ) {
            const int side = net.spare(1) > net.spare(0) ? 1 : 0;
            if (r.busMask & (1u << side)) {
                r.batteryW = -net.supply(side, 1600);
                r.batteryRate = -r.batteryW * ChargeEfficiency;
                r.lossW += -r.batteryW - r.batteryRate;
            }
        }

        r.tieW = net.tieW;
        for (int k=0; k<2; ++k) {
            const U bit = 1u << k;
            double loss = 0;
            if (r.ground) {
                r.groundW += net.used[k];
                r.busV[k] = (r.busMask & bit) ? NominalV : 0;
            } else if (r.sourceMask & bit) {
                const double w = net.used[k];
                // Stable low-current root of W = I (V_open - R I).
                const double a = 2*w / (NominalV + std::sqrt(NominalV*NominalV - 4*Droop*w));
                r.sourceW[k] = w;
                r.sourceA[k] = a;
                r.busV[k] = NominalV - Droop*a;
                r.drawW[k] = 300 + NominalV*a / 0.94;
                loss = r.drawW[k] - w;
                r.lossW += loss;
            }
            r.tempRate[k] = (loss + 90 * (i.zoneK[k] - p.tempK[k])) / 8600;
        }
        if (r.tieClosed) r.busV[net.recipient] = r.busV[1-net.recipient];
        return r;
    }

    void locate(const Rates& r, PowerBoundary& b) const noexcept {
        if (r.tieEligible && !r.tieClosed) b.offer(TransferUs - r.tieUs, X_TRANSFER);
        if (p.pumpUs) b.offer(p.pumpUs, X_PUMP);
        if (r.batteryRate < 0) threshold(b, p.batteryJ, -r.batteryRate, X_EMPTY, true);
        if (r.batteryRate > 0) threshold(b, BatteryCapacityJ-p.batteryJ, r.batteryRate, X_FULL);
        for (int k=0; k<2; ++k) {
            threshold(b, p.sourceJ[k], r.drawW[k], X_DRY_L << k, true);
            if (!(p.tripMask & (1u << k)))
                threshold(b, TripK - p.tempK[k], r.tempRate[k], X_HOT_L << k);
        }
        for (int j=0; j<3; ++j)
            threshold(b, 1-p.gearHeat[j], r.heatRate[j], X_LEG_0 << j);
    }

    void contacts(const Rates& r, U us) noexcept {
        if (r.ground != p.ground) o.events |= r.ground ? PE_GROUND_ON : PE_GROUND_OFF;
        if (r.tieClosed != p.tieClosed) o.events |= r.tieClosed ? PE_TIE_CLOSE : PE_TIE_OPEN;
        if (r.shed != p.shed) o.events |= r.shed ? PE_SHED : PE_RESTORE;
        o.events |= p.sourceMask ^ r.sourceMask;
        p.ground = r.ground;
        p.tieClosed = r.tieClosed;
        p.shed = r.shed;
        p.sourceMask = r.sourceMask;
        p.busMask = r.busMask;
        p.tieUs = r.tieEligible ? TransferUs-countDown(TransferUs-r.tieUs,us) : 0;
        const U oldData = p.sensorMask;
        p.sensorMask = p.displayMask = 0;
        for (int k=0; k<2; ++k) {
            const U bit = 1u << k;
            p.bootUs[k] = (r.displayFeed & bit) ? countDown(p.bootUs[k],us) : BootUs;
            p.sampleUs[k] = (r.sensorFeed & bit) ? countDown(p.sampleUs[k],us) : SampleUs;
            if (!p.bootUs[k]) p.displayMask |= bit;
            if (!p.sampleUs[k]) p.sensorMask |= bit;
        }
        if (oldData & ~p.sensorMask) o.events |= PE_DATA_LOSS;
        if (~oldData & p.sensorMask) o.events |= PE_DATA_RETURN;
    }

    void charge(const Rates& r, U us) noexcept {
        contacts(r,us);
        const double s = us * Seconds;
        // The output's W and A means use an exact rational tick weight.
        const double weight = double(us) / PowerTickUs;
        p.pumpUs = countDown(p.pumpUs,us);
        for (int k=0; k<2; ++k) {
            p.sourceJ[k] = upper(0, p.sourceJ[k] - r.drawW[k]*s);
            p.tempK[k] += r.tempRate[k]*s;
            o.sourceW[k] += r.sourceW[k]*weight;
            o.sourceA[k] += r.sourceA[k]*weight;
        }
        for (int j=0; j<3; ++j) {
            p.gearHeat[j] = lower(1, upper(0, p.gearHeat[j] + r.heatRate[j]*s));
            o.legJ[j] += r.legW[j]*s;
            if (i.legW[j] > 0) o.legFraction[j] += weight * (r.legW[j]/i.legW[j]);
        }
        p.batteryJ = upper(0, p.batteryJ + r.batteryRate*s);
        o.lossJ += r.lossW*s;
        o.baseJ += r.baseW*s;
        o.coolantJ += r.coolantW*s;
        coolantRequestJ += r.coolantRequest*s;
        o.tieW += r.tieW*weight;
        o.batteryW += r.batteryW*weight;
        o.groundW += r.groundW*weight;
        o.controlFraction += r.control * weight;
    }

    void resolve(const Rates&, U events, U) noexcept {
        // Every crossing was collected before modifying anything. An opened
        // protector has priority over a simultaneous transfer or load release.
        for (int k=0; k<2; ++k) {
            const U bit = 1u << k;
            if (events & (X_DRY_L << k)) {
                o.lossJ += p.sourceJ[k];
                p.sourceJ[k] = 0;
            }
            if (events & ((X_DRY_L | X_HOT_L) << k)) {
                o.events |= PE_PROTECTION | bit;
                p.tripMask |= bit;
            }
        }
        if (events & X_EMPTY) {
            o.lossJ += p.batteryJ;
            p.batteryJ = 0;
            o.events |= PE_BATTERY_EMPTY;
        }
        if (events & X_FULL) {
            o.lossJ += upper(0,p.batteryJ-BatteryCapacityJ);
            p.batteryJ = BatteryCapacityJ;
        }
        if (events & X_PUMP) o.events |= PE_PUMP_END;
        for (int j=0; j<3; ++j) if (events & (X_LEG_0 << j)) {
            p.gearHeat[j] = 1;
            p.gearTripMask |= 1u << j;
            o.events |= (PE_GEAR_0 << j) | PE_PROTECTION;
        }
    }

    void finish() noexcept {
        // Re-evaluate even an event exactly at 20 ms. Electrical means still
        // describe the preceding interval, switches describe the new boundary.
        const Rates end = evaluate();
        contacts(end,0);
        for (int k=0; k<2; ++k) {
            o.busV[k] = end.busV[k];
            o.limitW[k] = end.limitW[k];
            o.sourceFraction[k] = p.sourceJ[k] / SourceCapacityJ;
        }
        for (double& f : o.legFraction) f = lower(1,f);
        o.controlFraction = lower(1, o.controlFraction);
        o.coolantFraction = lower(1, o.coolantJ/coolantRequestJ);
        o.batteryFraction = p.batteryJ / BatteryCapacityJ;
        o.sourceMask = p.sourceMask;
        o.busMask = p.busMask;
        o.sensorMask = p.sensorMask;
        o.displayMask = p.displayMask;
        o.gearTripMask = p.gearTripMask;
        o.shortMask = p.shortMask;
        o.tieClosed = p.tieClosed;
        o.shed = p.shed;
        o.ground = p.ground;
        o.tieAuto = !p.tieOpen;
        o.groundRequested = p.groundRequested;
        o.heaterSwitch = p.heaterSwitch;
        if (o.denied) o.events |= PE_REJECT;
        p.tick = i.tick;
        o.accepted = true;
    }
};

} // namespace

PowerState initialPower() noexcept {
    PowerState p{};
    p.sourceJ[0] = p.sourceJ[1] = SourceCapacityJ;
    p.batteryJ = BatteryCapacityJ;
    p.tempK[0] = p.tempK[1] = 293.15;
    p.sourceMask = p.busMask = p.sensorMask = p.displayMask = 3;
    p.heaterSwitch = true;
    return p;
}

U commandPower(PowerState& p, U actions) noexcept {
    U denied = actions & ~0xffffu;
    // Edge priority is independent of bit order. Disconnection and faults win.
    const U newShort = (actions >> 6) & 3u;
    p.pendingEvents |= (newShort & ~p.shortMask) << 2;
    p.shortMask |= newShort;
    const U trips = ((actions >> 4) & 3u) | p.shortMask;
    if (trips & ~p.tripMask) p.pendingEvents |= PE_PROTECTION;
    p.tripMask |= trips;
    p.isolateMask |= actions & 3u;
    for (int k=0; k<2; ++k) {
        const U bit = 1u << k;
        if (actions & (P_RESET_L << k)) {
            if (((trips | actions) & bit) || p.tempK[k] > ResetK || !(p.sourceJ[k] > 0))
                denied |= P_RESET_L << k;
            else { p.tripMask &= ~bit; p.isolateMask &= ~bit; }
        }
    }
    if (actions & P_RESET_GEAR) {
        for (int j=0; j<3; ++j) if (p.gearTripMask & (1u << j)) {
            if (p.gearHeat[j] > GearReset) denied |= P_RESET_GEAR;
            else p.gearTripMask &= ~(1u << j);
        }
    }
    if (actions & P_SHED) p.heaterSwitch = false;
    if (actions & P_RESTORE) {
        if (actions & P_SHED) denied |= P_RESTORE;
        else p.heaterSwitch = true;
    }
    if (actions & P_GROUND_OFF) p.groundRequested = false;
    if (actions & P_GROUND_ON) {
        if ((actions & P_GROUND_OFF) || p.shortMask == 3) denied |= P_GROUND_ON;
        else p.groundRequested = true;
    }
    if (actions & P_TIE_OPEN) p.tieOpen = true;
    if (actions & P_TIE_AUTO) {
        if ((actions & P_TIE_OPEN) || p.shortMask) denied |= P_TIE_AUTO;
        else p.tieOpen = false;
    }
    if (actions & P_PUMP) {
        if (p.pumpUs) denied |= P_PUMP;
        else p.pumpUs = PumpUs;
    }
    p.pendingDenied |= denied;
    return denied;
}

PowerOutput advancePower(PowerState& p, const PowerInput& i) noexcept {
    if (!valid(i) || !valid(p)) return {};
    FlightPower branch{p,i};
    PowerState& next = branch.p;
    for (int k=0; k<2; ++k) {
        const U bit = 1u << k;
        if (!(next.tripMask & bit) && (next.tempK[k] >= TripK || next.sourceJ[k] <= 0)) {
            next.tripMask |= bit;
            next.pendingEvents |= PE_PROTECTION | bit;
        }
    }
    for (int j=0; j<3; ++j) {
        const U bit = 1u << j;
        if (!(next.gearTripMask & bit) && next.gearHeat[j] >= 1) {
            next.gearTripMask |= bit;
            next.pendingEvents |= PE_PROTECTION | (PE_GEAR_0 << j);
        }
    }
    commandPower(next, i.action | (i.shortMask << 6));
    if (i.coolantOff && next.pumpUs) {
        if (next.pumpUs == PumpUs || (i.action & P_PUMP)) next.pendingDenied |= P_PUMP;
        next.pumpUs = 0;
        next.pendingEvents |= PE_PUMP_END;
    }
    if (next.groundRequested && (!i.groundAvailable || next.shortMask == 3)) {
        next.groundRequested = false;
        if (!next.ground || (i.action & P_GROUND_ON)) next.pendingDenied |= P_GROUND_ON;
    }
    branch.o.events = next.pendingEvents;
    branch.o.denied = next.pendingDenied;
    next.pendingEvents = next.pendingDenied = 0;
    if (!solveInterval(branch, PowerTickUs)) return {};
    branch.finish();
    if (!valid(next)) return {};
    p = next;
    return branch.o;
}

PowerOutput previewPower(const PowerState& p, const PowerInput& i) noexcept {
    PowerState copy = p;
    return advancePower(copy,i);
}

namespace {
// Wire fields have an explicit order, width and representation. The final
// checksum covers the revision as well as every value, including pending edges.
static_assert(sizeof(double)==8 && std::numeric_limits<double>::is_iec559,
              "binary64 is required for portable electrical saves");

template<class Stream, class State>
void fields(Stream& io, State& p) noexcept {
    io(p.tick);
    for (auto& n : p.sourceJ) io(n);
    io(p.batteryJ);
    for (auto& n : p.tempK) io(n);
    for (auto& n : p.gearHeat) io(n);
    io(p.tieUs); io(p.pumpUs);
    for (auto& n : p.bootUs) io(n);
    for (auto& n : p.sampleUs) io(n);
    io(p.isolateMask); io(p.tripMask); io(p.shortMask); io(p.gearTripMask);
    io(p.sourceMask); io(p.busMask); io(p.sensorMask); io(p.displayMask);
    io(p.pendingEvents); io(p.pendingDenied);
    io(p.tieOpen); io(p.tieClosed); io(p.groundRequested); io(p.ground);
    io(p.heaterSwitch); io(p.shed);
}

struct Writer {
    std::uint8_t* data;
    std::size_t n = 0;
    U hash = 2166136261u;
    void put(std::uint8_t b) noexcept {
        if (data && n < PowerSnapshotBytes) data[n] = b;
        ++n;
        hash = (hash ^ b) * 16777619u;
    }
    void operator()(bool v) noexcept { put(v ? 1 : 0); }
    void operator()(U v) noexcept { for (int j=0; j<4; ++j) put(std::uint8_t(v >> (8*j))); }
    void operator()(std::uint64_t v) noexcept { (*this)(U(v)); (*this)(U(v>>32)); }
    void operator()(double v) noexcept {
        std::uint64_t bits;
        std::memcpy(&bits,&v,sizeof(bits));
        (*this)(bits);
    }
};

struct Reader {
    const std::uint8_t* data;
    std::size_t n = 0;
    bool ok = true;
    std::uint8_t get() noexcept {
        if (n == PowerSnapshotBytes) { ok = false; return 0; }
        return data[n++];
    }
    void operator()(bool& v) noexcept {
        const auto b = get();
        if (b > 1) ok = false;
        v = b == 1;
    }
    void operator()(U& v) noexcept {
        v = 0;
        for (int j=0; j<4; ++j) v |= U(get()) << (8*j);
    }
    void operator()(std::uint64_t& v) noexcept {
        U lo, hi;
        (*this)(lo); (*this)(hi);
        v = lo | (std::uint64_t(hi) << 32);
    }
    void operator()(double& v) noexcept {
        std::uint64_t bits;
        (*this)(bits);
        std::memcpy(&v,&bits,sizeof(v));
    }
};
} // namespace

U powerHash(const PowerState& p) noexcept {
    Writer out{nullptr};
    out(PowerRevision);
    fields(out,p);
    return out.hash;
}

bool savePower(const PowerState& p, std::uint8_t* bytes, std::size_t size) noexcept {
    if (!bytes || size != PowerSnapshotBytes || !valid(p)) return false;
    Writer out{bytes};
    out(PowerRevision);
    fields(out,p);
    out(out.hash);
    return out.n == size;
}

bool restorePower(PowerState& p, const std::uint8_t* bytes, std::size_t size) noexcept {
    if (!bytes || size != PowerSnapshotBytes) return false;
    Reader in{bytes};
    U revision, sum;
    PowerState trial{};
    in(revision);
    fields(in,trial);
    in(sum);
    if (!in.ok || in.n != size || revision != PowerRevision ||
        !valid(trial) || sum != powerHash(trial)) return false;
    p = trial;
    return true;
}

} // namespace ship12
