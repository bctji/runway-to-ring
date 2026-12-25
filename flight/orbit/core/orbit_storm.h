// orbit_storm.h — the storm: a hurricane over the Gulf, a place of this Earth as the platform is (handoff/STORM.md says
// what it is and whose numbers it stands on). storm.cpp makes it: the air's own motion there, east, north and up, as a
// function of the place on the Earth and the time of the flight and of nothing else. orbit_core.cpp takes it off the
// craft's velocity where the air's push is reckoned, with the wind oc_wind sets if one is set (wind.cpp), and nowhere
// else; further than OC_STORM_END_M from its middle nothing of it is worked out and no flight is changed by a bit.
//
//   the wind round it   Willoughby, Darling and Rahn's (2006) profile: (r / Rmax)^n inside the wall, two exponential decays
//                       outside it, a smooth blend between; Rmax leans outward with height; by height as Franklin, Black and
//                       Valde (2003) found it from dropsondes (most 500 m up); turned inward near the sea (Zhang and Uhlhorn
//                       2012); half the storm's own motion added.
//   up and down         a ring of rising air in the wall with cores made from the seed, sinking air under the rain outside
//                       it and in a sheath on the eye's side, cells in the bands (sizes after Jorgensen, Zipser and LeMone
//                       1985 and Black, Burpee and Marks 1996).
//   the gusts           a sum of random Fourier modes (Kraichnan 1970) with von Karman's spectrum, a share of the wind there.
// A host's own Earth has no Gulf and no storm. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_STORM_LAT 26.72          /* degrees: the Gulf's storm, its middle at nought of the flight's clock: 300 km from the platform along 140 true */
#define OC_STORM_LON (-92.57)
#define OC_STORM_COURSE_DEG 50.0    /* where it moves to, true: along the coast, never nearer the platform */
#define OC_STORM_SPEED_MS 5.0
#define OC_STORM_SEED 5u
#define OC_STORM_RMAX_M 24000.0     /* the radius of the strongest wind, 3 km up */
#define OC_STORM_VMAX_MS 60.0       /* that wind, 3 km up, before the storm's own motion */
#define OC_STORM_FULL_M 200000.0    /* whole to here from the middle */
#define OC_STORM_END_M 260000.0     /* and nothing of it from here */
#define OC_STORM_TOP_M 17000.0      /* nor over this */

/* indices into oc_storm_out(): the storm where the craft is */
enum {
    OC_STORM_ON = 0,       /* 1 while there is a storm on this Earth */
    OC_STORM_NEAR,         /* 1 within OC_STORM_END_M of its middle: what follows is nought otherwise, but the four after this */
    OC_STORM_DIST,         /* m over the sea from its middle to the craft */
    OC_STORM_BEARING_DEG,  /* where the craft is as seen from the middle, true, 0..360 */
    OC_STORM_MID_LAT,      /* degrees: where its middle is now */
    OC_STORM_MID_LON,
    OC_STORM_E,            /* m/s: the storm's air over the sea here, east, north and up, gusts and all */
    OC_STORM_N,
    OC_STORM_U,
    OC_STORM_SPEED,        /* m/s: its horizontal part */
    OC_STORM_FROM_DEG,     /* where it blows from, true */
    OC_STORM_GUST_E,       /* m/s: the gusts' part of it */
    OC_STORM_GUST_N,
    OC_STORM_GUST_U,
    OC_STORM_LIFT,         /* m/s: the rising and sinking without the gusts */
    OC_STORM_ROUGH,        /* m/s: the gusts' standard deviation here */
    OC_STORM_RAIN,         /* mm/h */
    OC_STORM_CLOUD,        /* 0..1: how deep in cloud */
    OC_STORM_PART,         /* OC_STORM_IN_* */
    OC_STORM_BAND,         /* 0..1: how far inside a band of rain */
    OC_STORM_PRESSURE,     /* hPa at the sea under the craft */
    OC_STORM_COUNT
};
enum { OC_STORM_IN_NONE = 0, OC_STORM_IN_BANDS = 1, OC_STORM_IN_WALL = 2, OC_STORM_IN_EYE = 3 };

/* indices into oc_storm_shape_out(): every number the storm is made of, for whoever draws it */
enum {
    OC_STORM_SHAPE_RMAX0 = 0,   /* m: the radius of the strongest wind at the sea */
    OC_STORM_SHAPE_LEAN,        /* m outward for each m of height */
    OC_STORM_SHAPE_VMAX,
    OC_STORM_SHAPE_N,           /* Willoughby's n, A, X1, X2 */
    OC_STORM_SHAPE_A,
    OC_STORM_SHAPE_X1,
    OC_STORM_SHAPE_X2,
    OC_STORM_SHAPE_FULL,
    OC_STORM_SHAPE_END,
    OC_STORM_SHAPE_TOP,         /* m: the wall cloud's top */
    OC_STORM_SHAPE_WALL_IN,     /* m: the wall cloud's inner edge is Rmax at that height less this */
    OC_STORM_SHAPE_WALL_WIDE,   /* m: how thick the wall's cloud is at the sea */
    OC_STORM_SHAPE_WALL_FLARE,  /* m wider for each m of height */
    OC_STORM_SHAPE_BANDS,       /* how many */
    OC_STORM_SHAPE_BAND_TAN,    /* the tangent of the angle at which a band crosses the circles */
    OC_STORM_SHAPE_BAND_WIDE,   /* m: a band's half width */
    OC_STORM_SHAPE_BAND_FROM,   /* m: the bands from here */
    OC_STORM_SHAPE_BAND_TO,     /* to here */
    OC_STORM_SHAPE_BAND_TURN,   /* rad: how far round the bands are now, anticlockwise from east */
    OC_STORM_SHAPE_BAND_RATE,   /* rad/s */
    OC_STORM_SHAPE_SEED,
    OC_STORM_SHAPE_CANOPY_WHOLE, /* m: the canopy is whole to here from the middle */
    OC_STORM_SHAPE_CANOPY_ARM,   /* and beyond lies along the bands, so many times as wide as they */
    OC_STORM_SHAPE_MOAT_IN,      /* m outside the wall's cloud: clear air from the sea to the canopy to here */
    OC_STORM_SHAPE_MOAT_OUT,     /* and the grey and its rain whole from here */
    OC_STORM_SHAPE_COUNT
};

/* Put the storm somewhere (on 1), or take it away (on 0; the rest is not read): its middle at nought of the flight's
   clock, where it moves to and how fast, its seed. Refused, changing nothing, if a number is not one, the latitude is
   past 60 degrees either way or the speed is under 0 or over 30. oc_reset puts the Gulf's own back. */
void oc_storm(int on, double lat_deg, double lon_deg, double course_deg, double speed_ms, unsigned seed);

const double* oc_storm_out(void);
int oc_storm_out_len(void);
const double* oc_storm_shape_out(void);
int oc_storm_shape_out_len(void);

/* For tests and for whoever draws it: the storm at a place and time, as it is set. out8: the air's mean motion east,
   north and up (m/s), the gusts' part east, north and up, the rain (mm/h), the cloud (0..1). Returns the part of it the
   place is in (OC_STORM_IN_*). */
int oc_storm_at(double lat_deg, double lon_deg, double alt_m, double t, double* out8);

#ifdef __cplusplus
}
#endif
