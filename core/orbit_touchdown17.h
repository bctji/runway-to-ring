// Web 17. SI except where stated. The previous model remains the default. MIT.
#pragma once
#ifdef __cplusplus
extern "C" {
#endif

// Select after a successful reset, scene or custom start. A new flight clears
// the selection and all totals. Repeating an enabled selection preserves them.
int oc_touchdown17_enable(int on);

enum {
    OC_TD17_ENABLED, OC_TD17_REGION, OC_TD17_HEIGHT, OC_TD17_RHO,
    OC_TD17_LIFT_N, OC_TD17_DRAG_SAVED_N, OC_TD17_SUCTION_N, OC_TD17_FOUNTAIN_N,
    OC_TD17_WASH_MS, OC_TD17_SLIP_J, OC_TD17_TOTAL_SLIP_J, OC_TD17_TOTAL_BRAKE_J,
    OC_TD17_SERVICE, OC_TD17_ROOM_KG, OC_TD17_NET_KG, OC_TD17_WASH_NS,
    OC_TD17_WHEELS = 16, // nose, port, starboard. Each group has eight fields
    // tick mean load N, loaded forward speed, rim speed, slip (ground minus
    // rim) m/s, slip J this tick, lifetime slip J, brake J this tick, angle rad.
    OC_TD17_JETS = 40, // lift jet, port bell, starboard bell
    // Strike flag, impact x/y/z in body metres (forward/right/down), peak
    // pressure Pa, wall jet speed m/s, radius m, actual mouth clearance m.
    OC_TD17_COUNT = 64
};
enum { OC_TD17_NONE, OC_TD17_EARTH, OC_TD17_RING };
enum {
    OC_SERVICE17_READY, OC_SERVICE17_DISABLED, OC_SERVICE17_POSITION,
    OC_SERVICE17_DAMAGED, OC_SERVICE17_MOVING, OC_SERVICE17_BRAKE,
    OC_SERVICE17_DRIVE, OC_SERVICE17_GEAR
};
// Instantaneous air readings, wheel work over the last accepted 20 ms only,
// flight totals since selection. Reads do not advance or consume anything.
const double* oc_touchdown17_out(void);
int oc_touchdown17_out_len(void);

// The host owns the pump, elapsed time and stock. It offers a signed amount
// (positive into the vehicle), then debits ONLY this signed accepted quantity.
// Invalid, interlocked and saturated requests transfer exactly zero.
double oc_service17(double kg);

#ifdef __cplusplus
}
#endif
