// orbit_shore.h — the island the Gulf's great wave comes to (orbit_sea.h; handoff/OCEAN.md): a long low island, OC_GULF_SHORE_M from the platform along the
// way the wave goes, lying across that way: a shoal before it, a beach, dunes behind the beach, flats and a sheltered shore in its lee.
//
// It is ground, part of the one ground there is (orbit_skyline.h): the craft stands on its beach as it does on any ground, a craft flown into a dune is
// a wreck, and where it stands out of the water there is no sea. Its height is a function of the place alone, the same in every flight. Where the
// water is over it, the water is what counts, and what is under the water bears wheels as the floor of any sea would: so a wave that draws the sea
// down lays the shoal bare, and one that comes over the beach is solid there.
//
// The island's own ways: m shoreward of OC_GULF_SHORE_M along the way the great wave goes, and m to the right of that way (orbit_sea.h's along and
// aside, the first less OC_GULF_SHORE_M). Its seaward waterline is bowed, the ends lying further back: OC_SHORE_BOW_M. The ground is flat between the
// corners of a lattice OC_SHORE_GRID_M wide, each square of it cut from its corner (1, 0) to its corner (0, 1): so that what is drawn, with its
// corners on that lattice and cut the same way, stands where what is solid stands, and not merely near it.
//
// Toward the island the sea's waves lose their height, as waves do that feel the ground: OC_SHORE_CALM_* says how much is left of them (sea.cpp
// multiplies by it; web/src/shore-level.js has the same sum for the page's water). Everything here is chosen: no particular island. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_SHORE_HALF_M 4200.0     /* m: from its middle to either end, where the last of it goes under */
#define OC_SHORE_BOW_M 30000.0     /* m: its seaward waterline lies on a parabola so wide, the middle toward the sea */
#define OC_SHORE_GRID_M 10.0       /* m: the lattice its ground is flat between */
#define OC_SHORE_MOST_M 28.0       /* m: no ground of it stands higher */
#define OC_SHORE_FROM_M (-3500.0)  /* m shoreward of the beach: the sea's floor begins to rise, */
#define OC_SHORE_TO_M 8300.0       /* and has gone down again behind the island; */
#define OC_SHORE_WIDE_M 8300.0     /* m to either side of its middle: and here to either side */

/* The lighthouse stands on a knoll among the dunes, so far shoreward of the island's foot (the middle of its seaward waterline) and to the right of its
   middle, and so tall from the knoll's top; the harbour is in the lee: an apron at the water's edge, and before it a basin, its near edge so far shoreward
   of the foot, its left end so far to the right, so long and so wide. */
#define OC_SHORE_LIGHT_IN_M 300.0
#define OC_SHORE_LIGHT_ASIDE_M 350.0
#define OC_SHORE_LIGHT_TALL_M 44.0
#define OC_SHORE_HARBOUR_IN_M 590.0
#define OC_SHORE_HARBOUR_ASIDE_M 730.0
#define OC_SHORE_HARBOUR_LONG_M 300.0
#define OC_SHORE_HARBOUR_WIDE_M 280.0

/* WHAT THE GREAT WAVE LEAVES. It goes over the beach and through the dunes, the highest of which stand out of it, and into the lagoon behind. In every
   hollow of the island that has no way out to the sea it leaves water standing, to the hollow's brim: oc_shore_keeps says how high that is. The water comes up
   with the wave and then seeps away, a metre in ten minutes. It is water as the sea is: solid, and it bears no wheels. */
#define OC_SHORE_KEEPS_TO_M 800.0  /* m shoreward of the foot, and */
#define OC_SHORE_KEEPS_WIDE_M 4400.0   /* m to either side: where hollows are looked for */
double oc_shore_keeps(double along, double aside);   /* m over the sphere; far under nought where there is no hollow */

/* How much of the sea's own waves is left: one less the product of two shares, one by how far a place lies to a side of the island's middle
   (whole to OC_SHORE_CALM_SIDE_M less OC_SHORE_CALM_IN_M, none from that plus OC_SHORE_CALM_OUT_M), one by how far shoreward of the bowed waterline:
   none at _FAR, _BAR of it at _NEAR, _EDGE at the waterline, all of it _UP inland and for _LEE behind; none again at _BACK. */
#define OC_SHORE_CALM_IN_M 800.0
#define OC_SHORE_CALM_OUT_M 1200.0
#define OC_SHORE_CALM_FAR_M (-1000.0)
#define OC_SHORE_CALM_NEAR_M (-300.0)
#define OC_SHORE_CALM_BAR 0.62
#define OC_SHORE_CALM_EDGE 0.90
#define OC_SHORE_CALM_UP_M 60.0
#define OC_SHORE_CALM_LEE_M 3000.0
#define OC_SHORE_CALM_BACK_M 12000.0

/* The ground at a place on the Gulf's level, m east and north of the platform: m over the core's sphere, under nought where it lies under the still
   sea, and OC_GULF_DEPTH_M under it wherever the island is not. */
double oc_shore_at(double x, double y);
/* The same by the sea's along and aside (m from the platform along the way to the shore, and to the right of that). */
double oc_shore_by(double along, double aside);
/* How much of the sea's waves is left at such a place, 0 to 1. */
double oc_shore_calm(double along, double aside);

/* indices into oc_shore_out() */
enum {
    OC_SHORE_NEAR = 0,             /* 1 where the craft is over the island or the floor that rises to it, 0 anywhere else */
    OC_SHORE_GROUND,               /* m over the sphere: the ground under the craft there */
    OC_SHORE_DRY,                  /* 1 if that stands out of the water now */
    OC_SHORE_IN,                   /* m: the craft shoreward of the island's seaward waterline, */
    OC_SHORE_ASIDE,                /* and to the right of its middle */
    OC_SHORE_STRUCK,               /* s since the great wave's crest came to the island's beach; nought until it has, and with no wave */
    OC_SHORE_LEFT,                 /* m: how far the water it left stands down from the brim of each hollow now (it comes with the wave, and then seeps away) */
    OC_SHORE_COUNT
};
const double* oc_shore_out(void);
int oc_shore_out_len(void);

/* What is built on it, as boxes, solid as the platform's are and in the same seven numbers each (orbit_rig.h, OC_BOX_FIELDS), but along is m shoreward
   of the island's foot: the lighthouse, the keeper's house, the three arms of the mole, the light on its end, two sheds. */
enum { OC_SHORE_LIGHTHOUSE = 0, OC_SHORE_HOUSE, OC_SHORE_MOLE, OC_SHORE_BEACON, OC_SHORE_SHED };
#define OC_SHORE_SWEPT_M 250.0     /* m shoreward of the island's foot: when the great wave's crest is here the house and the sheds are gone, and stay gone; the lighthouse and the mole stand */
const double* oc_shore_boxes_out(void);
int oc_shore_boxes_out_len(void);

#ifdef __cplusplus
}
#endif
