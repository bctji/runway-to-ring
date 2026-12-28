// The walker's personal manoeuvring pack, in rotating Ring metres. MIT.
#pragma once
#ifdef __cplusplus
extern "C" {
#endif

// At most one body. The existing walk clock advances an armed pack.
int oc_eva_arm(double heading, int law);
int oc_eva_stow(void);
int oc_eva_block(double fraction); // first outside hit on most recent step, no extra ticks
int oc_eva_solid(double x, double y, double z, double radius); // OC_DOCK_HIT_* at current aircraft epoch

enum EvaIntent16 {
    EVA_FORWARD, EVA_SIDE, EVA_LIFT, EVA_YAW, EVA_PITCH, EVA_ROLL,
    EVA_BRAKE, EVA_LAW, EVA_PROTECT, EVA_ATTACH, EVA_ANCHOR_X, EVA_ANCHOR_Y, EVA_ANCHOR_Z,
    EVA_CUT, EVA_REEL, EVA_ACCEL, EVA_ACCEL_X, EVA_ACCEL_Y, EVA_ACCEL_Z,
    EVA_ALIGN, EVA_ALIGN_X, EVA_ALIGN_Y, EVA_ALIGN_Z, EVA_SNAG, EVA_INPUT_COUNT
};
double* oc_eva_input(void);  // held except ATTACH and CUT, consumed once

enum EvaOut16 {
    EVA_ACTIVE, EVA_GROUND, EVA_FAILED, EVA_POSITION = 3, EVA_VELOCITY = 6,
    EVA_FWD = 9, EVA_UP = 12, EVA_RIGHT = 15, EVA_EYE = 18, EVA_HEIGHT = 21,
    EVA_ARC, EVA_C, EVA_FUEL, EVA_AIR, EVA_CHARGE, EVA_PRESSURE, EVA_LINE, EVA_TENSION,
    EVA_ANCHOR, EVA_THRUST = 33, EVA_HEAT, EVA_GUARD, EVA_DRAG, EVA_WIND = 39,
    EVA_MAX_ACCEL = 42, EVA_SUPPORT_H, EVA_SUPPORTED, EVA_SETTLED, EVA_MASS,
    EVA_OMEGA, EVA_HARNESS = 50, EVA_CAN_ARM = 53, EVA_CAN_STOW, EVA_HIT,
    EVA_HIT_FRACTION, EVA_JETS, EVA_Q = 60, EVA_GAS = 64, EVA_SCRUBBER, EVA_SUIT_PA,
    EVA_WINCH_W, EVA_BROKEN, EVA_SNAGGED, EVA_LIMIT, EVA_IMPACT, EVA_OUT_COUNT
};
const double* oc_eva_out(void);
#ifdef __cplusplus
}
#endif
