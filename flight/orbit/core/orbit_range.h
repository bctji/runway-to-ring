// orbit_range.h — the Range: a range of mountains to be flown through, 930 km north-west of 17C, between the Rio Grande and the plains.
//
// It stands on the core's sphere, whose plain it rises from, and is solid: the wheels, the wreck and the guard go by one function of a place, and
// a page that draws it asks the same one. That surface is a net of triangles OC_RANGE_NET_M apart, so that what is drawn with those very
// corners is what is met, everywhere and to the last bit in every build. A loop runs through it, the Way: up the broad valley from its
// mouth, through the gorge, over the lake, up past the glacier to the pass between two peaks, and down the long valley to where it began.
//
// Places are told on the Range's own level map, m east and north of its middle (OC_RANGE_LAT, OC_RANGE_LON), a place's by the plumb line
// onto the plane that touches the sphere there: X = RE dot(p, e), Y = RE dot(p, n), for the unit direction p of the place from the Earth's
// centre and the middle's own east and north e and n. Heights are m over the sphere. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_RANGE_LAT 37.5
#define OC_RANGE_LON -105.5
#define OC_RANGE_OUT_M 32768.0     /* m: beyond so far from its middle, east or west, north or south, there is none of it */
#define OC_RANGE_NET_M 4.0         /* m between the corners of the ground's triangles, each square cut from its south-west corner to its north-east */
#define OC_RANGE_TILE 32           /* squares to a side of the pieces oc_range_tile gives */
#define OC_RANGE_TABLE 2048        /* places to a side of the coarse table, 32 m apart from the south-west corner */
#define OC_RANGE_TOP_M 3600.0      /* m: no part of it is higher */

/* The ground's height at a latitude and a longitude, degrees, m; nought outside it. */
double oc_range_height(double lat_deg, double lon_deg);

#define OC_RANGE_UNITS 8           /* the coarse table's heights to a metre */
/* The coarse table: OC_RANGE_TABLE squared heights, OC_RANGE_UNITS to a metre, row by row from the south-west, 32 m apart: what the mountains are
   without what is finer than that. The first call here that needs the mountains makes them from what is packed, a few hundred milliseconds. */
const short* oc_range_table(void);
/* A lot of that making, some three milliseconds of it: 1 once all of it is done. For whoever draws, to have it done between frames before anybody comes
   there. Who never calls it has the same mountains. */
int oc_range_ready(void);

/* And for the same places how far each is within water, m to the shore (or in the lake something like it), or under nought how far from it; -100 for
   far, and from there down to -127 where the ground is ice, the lower the nearer the middle of it. */
const signed char* oc_range_wet(void);

/* The corners of one piece of the net, OC_RANGE_TILE + 1 to a side, row by row from the south-west, for the piece i east and j north of the
   south-west corner of all: OC_RANGE_TOLD floats each: the ground's height, m, where there is water the water's; the same with no more than
   corners OC_RANGE_WIDE_M apart can carry; and how far within water it is, as oc_range_wet has it. Good until the next call. */
#define OC_RANGE_TOLD 3
const float* oc_range_tile(int i, int j);
/* The same for a net with its corners OC_RANGE_WIDE_M apart, for what is seen from further off; its pieces are so many times as wide. */
#define OC_RANGE_WIDE_M 16.0
const float* oc_range_wide(int i, int j);

/* The Way, places some 25 m apart in the order it is flown, OC_WAY_FIELDS numbers each; it closes on itself. */
enum {
    OC_WAY_X = 0,        /* m on the Range's map */
    OC_WAY_Y,
    OC_WAY_Z,            /* m over the sphere: the water's height there, or over the pass the ground's */
    OC_WAY_FLOOR,        /* m: half the width of the level ground */
    OC_WAY_RIM,          /* m over the water: how high the walls stand that close it in, before the mountain leans back; 0 in an open valley */
    OC_WAY_ALONG,        /* m from its start, in the broad valley */
    OC_WAY_HX,           /* which way it goes there, a unit vector on the map */
    OC_WAY_HY,
    OC_WAY_FIELDS
};
const double* oc_range_way_out(void);
int oc_range_way_out_len(void);

/* What is built there, as boxes that stand upright, solid as the ground is, and kept off by the guard: a bridge over the gorge, high enough to be flown under;
   a village at the head of the lake, with its church, its landing stage and its boats; a hut at the pass; and a refuge on a ledge of the gorge's wall, to
   hover beside. What stands on them that is not told here can be flown through: roofs lean in from the box's top, and a train is not there. */
enum { OC_BUILT_DECK = 0, OC_BUILT_ARCH, OC_BUILT_COLUMN, OC_BUILT_HOUSE, OC_BUILT_BARN, OC_BUILT_CHURCH, OC_BUILT_TOWER, OC_BUILT_SPIRE, OC_BUILT_STAGE, OC_BUILT_BOAT, OC_BUILT_HUT, OC_BUILT_REFUGE };
/* the boxes, OC_BUILT_FIELDS numbers each */
enum {
    OC_BUILT_X = 0,      /* m on the Range's map: its middle */
    OC_BUILT_Y,
    OC_BUILT_HX,         /* which way its long side goes, a unit vector there */
    OC_BUILT_HY,
    OC_BUILT_LONG,       /* m: its sides */
    OC_BUILT_WIDE,
    OC_BUILT_LOW,        /* m over the sphere: its underside, in the ground where it stands on it, */
    OC_BUILT_TOP,        /* and its top */
    OC_BUILT_KIND,       /* one of those above */
    OC_BUILT_FIELDS
};
const double* oc_range_built_out(void);
int oc_range_built_out_len(void);

#ifdef __cplusplus
}
#endif
