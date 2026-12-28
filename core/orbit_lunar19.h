// Web 19. One aircraft, one paid transfer, then a projected arrival using
// the existing native return controller. SI, angles in radians. MIT.
#pragma once
#ifdef __cplusplus
extern "C" {
#endif

enum {
    OC_L19_IDLE, OC_L19_OUTBOUND, OC_L19_TERMINAL, OC_L19_INTERFACE, OC_L19_LOST
};
enum { OC_L19_FROM_PAD=1, OC_L19_FROM_HOLD=2 };
enum {
    OC_L19_STATUS, OC_L19_FROM, OC_L19_START_S, OC_L19_INITIAL_KG,
    OC_L19_ELAPSED_S, OC_L19_EPOCH_S, OC_L19_ROUNDING_S, OC_L19_GATE_KG,
    OC_L19_SPENT_DV, OC_L19_RADIUS_M, OC_L19_VERTICAL_MS, OC_L19_HORIZONTAL_MS,
    OC_L19_LAT_RAD, OC_L19_LON_RAD, OC_L19_COURSE_RAD, OC_L19_TAS_MS,
    OC_L19_PLANAR_INERTIAL_MS, OC_L19_NATIVE_INERTIAL_MS, OC_L19_PATH_M,
    OC_L19_HEAT_J_M2, OC_L19_PEAK_W_M2, OC_L19_PEAK_G, OC_L19_PEAK_PA,
    OC_L19_BANK_RAD, OC_L19_COUNT
};
enum {
    OC_L19_OK=1, OC_L19_NO_MISSION=-1, OC_L19_NO_DATA=-2,
    OC_L19_NO_MASS=-3, OC_L19_NO_GATE=-4, OC_L19_NO_CORRIDOR=-5,
    OC_L19_OVER_LIMIT=-6, OC_L19_NO_EQUIPMENT=-7
};

// Launch only after planning succeeds. Returns a NEGATIVE vehicle tank
// receipt, zero when refused. A hold departure has paid for lifting already.
// No refund on a mission loss. Keep the live core while the JS leg runs.
double oc_lunar19_begin(void);
int oc_lunar19_forfeit(void); // irreversible loss, then a new scene is allowed

// Import the completed, successful braked flight. mode 1: 800 m/s TAS.
// mode 2: descending 120 km, preserving air-relative speed. Mode 3 keeps
// orbital energy and angular momentum magnitude at 120 km, then computes
// local airspeed in the oblique 17C corridor. elapsed = phase wait + simulated
// seconds since injection. x,y,vx,vy are the original planar inertial state.
// dv includes staging. Remaining values from the accepted handoff only,
// never a prediction or extrapolated failure. Invalid calls consume nothing.
int oc_lunar19_return(int mode,double elapsed,double x,double y,double vx,double vy,
                     double prop,double dv,double alpha,double bank,double path,
                     double heatLoad,double peakHeat,double peakLoad,double peakQ);
const double* oc_lunar19_out(void);
int oc_lunar19_out_len(void);

#ifdef __cplusplus
}
#endif
