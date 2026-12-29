// Web 25. Optional Pad 2 exercise, attached to the existing flight. MIT.
#pragma once
#ifdef __cplusplus
extern "C" {
#endif
// Scenarios 0 intact, 1 loose lead, 2 open seam, 3 both. Supply the actual
// external hose state on every call. Only a new aircraft can begin again.
int oc_hull25_begin(int scenario, int transfer);
// op 0 cancel, 1 scan, 2 probe, 3 seal, 4 calibrate. Actors 1 camera, 2 human
// with kit. Eye in aircraft FRD metres, cosine to target, visible light [0,1].
// Call immediately after each paid 20..100 ms of physical flight stepping.
// Returns 1 accepted, 2 complete, 0 cancelled, or negative hull25::Result.
int oc_hull25_work(int op, int actor, double x, double y, double z,
                   double aim, double light, int paidMs, int transfer);
enum {
    OC_H25_VERSION, OC_H25_TICK, OC_H25_ENABLED, OC_H25_ELIGIBLE, OC_H25_ALERT,
    OC_H25_OP, OC_H25_ACTOR, OC_H25_ELAPSED_MS, OC_H25_TARGET_MS,
    OC_H25_SEALS, OC_H25_PACKS,
    OC_H25_TILE_REPORT, OC_H25_TILE_TICK, OC_H25_TILE_ACTOR,
    OC_H25_SENSOR_REPORT, OC_H25_SENSOR_TICK, OC_H25_SEAL_TICK, OC_H25_CAL_TICK,
    OC_H25_STARTED, OC_H25_LAST_OP, OC_H25_LAST_TICK, OC_H25_SPENT_MS,
    OC_H25_COUNT
};
const double* oc_hull25_read(void); // flight observations only
int oc_hull25_count(void);
int oc_hull25_art(void); // renderer only, never part of the instrument feed
#ifdef __cplusplus
}
#endif
