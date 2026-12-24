// orbit_sea.h — the Gulf: a sea that moves and is solid, off Texas's coast some 450 km south-south-east of 17C (handoff/OCEAN.md).
//
// The surface is a function of the place and of the flight's time, and of nothing else: no state but when the great wave was let go.
// What is solid is the swell and the longer of the wind's own waves, OC_SEA_WAVES of them, each a deep-water wave of its own length, going
// its own way at the speed its length gives it, and their crests sharpened as Stokes's second order has them. The page draws the same
// ones from the same numbers (oc_sea_waves_out), and lays the small ones, which are paint, on them. They are full for some 300 km round the
// platform, die away before the shore and out to 450 km, and everywhere else the sea lies still, as it always has here.
//
// A craft that goes into the water is a wreck, on its wheels or off them: water bears no wheels. The guard (orbit_guard.h) keeps a craft
// it watches off it, over the highest crests it may meet, not over each.
//
// The Gulf's own level: metres east and north of the platform on the plane that touches the Earth there, a place carried straight down
// onto it (so 100 km out it is a hundredth of a per cent short). Everything here is chosen, but the waves' speeds, which are water's. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_GULF_LAT 28.79          /* degrees: the platform, and the middle of the Gulf's own level */
#define OC_GULF_LON (-94.53)
#define OC_GULF_SHORE_DEG 320.0    /* from it, the way to the shore and the way the great wave goes: from north, clockwise */
#define OC_GULF_SHORE_M 60000.0    /* m: and how far off the beach is */
#define OC_GULF_DEPTH_M 150.0      /* m of water under the platform and out from it */

/* the waves that are solid, the longest first: OC_WAVE_FIELDS numbers each. A crest stands where
   EAST x + NORTH y - TURNS t + PHASE is a whole number of turns, x and y m on the Gulf's level, t the flight's time, s */
#define OC_SEA_WAVES 14
enum {
    OC_WAVE_EAST = 0,              /* rad/m */
    OC_WAVE_NORTH,
    OC_WAVE_TALL,                  /* m, from the still level to the crest */
    OC_WAVE_TURNS,                 /* rad/s */
    OC_WAVE_PHASE,                 /* rad */
    OC_WAVE_FIELDS
};
const double* oc_sea_waves_out(void);
int oc_sea_waves_out_len(void);

/* indices into oc_sea_out() */
enum {
    OC_SEA_NEAR = 0,               /* 0 to 1: how much of the waves there is where the craft is; 0 where the sea lies still, or there is none */
    OC_SEA_HEIGHT,                 /* m: the water under the craft, over the core's sphere */
    OC_SEA_OVER,                   /* m: the craft's centre of mass over it */
    OC_SEA_X,                      /* m: the craft on the Gulf's level, east of the platform */
    OC_SEA_Y,                      /* and north */
    OC_SEA_MOST,                   /* m: no crest of these waves stands higher */
    OC_SEA_COUNT
};
const double* oc_sea_out(void);
int oc_sea_out_len(void);

/* The water's height at a place now, m over the core's sphere: for the page's eye, its spray, its boats, and for tests. */
double oc_sea_at(double lat_deg, double lon_deg);
/* The same on the Gulf's level, at any time. */
double oc_sea_level_at(double x, double y, double t);

#ifdef __cplusplus
}
#endif
