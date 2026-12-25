// orbit_rig.h — the platform in the Gulf (orbit_sea.h): six legs in a hundred and fifty metres of water, decks, a derrick, a crane, a flare, and on its
// seaward side a landing deck, fifty-six metres square, forty over the still sea, on which the craft stands as it does on the ground.
//
// It is made of boxes, as the towers of the downtowns are (orbit_skyline.h), and solid as they are: a craft flown into one is a wreck, and the
// guard keeps a craft it watches off them. There are twenty-one metres of air under its decks. The page draws it round the same boxes
// (web/src/rig*.js). Its own ways: along, the way to the shore and the way the great wave goes; aside, to the right of that; and up, from the still sea.
//
// The great wave goes over it. What it leaves standing is the legs and the lowest deck: OC_RIG_GONE says so, and from then on there is no
// deck to land on. No particular platform: it is made up. MIT.
//
// THE NINE. Nine people work on it. A craft that stands still on the landing deck, its drive all but idle, is one they come to: out of the door at the
// deck's inner edge, across to the ladder under its nose, on the left, and up it one behind the other. From the middle of the deck that takes them
// twenty seconds. A craft that moves, or opens its drive, leaves whoever is not in it standing there. Once in they stay in, until it stands still on firm ground
// anywhere else; there they get out. Whoever is on the platform when the great wave is OC_RIG_BOAT_S away, and no craft stands there for them, goes
// down in the lifeboat, and rides over it in that; at OC_RIG_LAST_S everyone does who is not in the craft. So nobody is there when it goes.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_RIG_DECK_M 40.0             /* m over the still sea: the top of the landing deck */
#define OC_RIG_DECK_SIDE_M 56.0        /* m: its sides */
#define OC_RIG_DECK_ALONG_M (-46.0)    /* m: its middle, from the platform's: on the seaward side */

#define OC_RIG_CREW 9
#define OC_RIG_DOOR_ALONG_M (-19.0)    /* m: the foot of the door they come out of, from the platform's middle */
#define OC_RIG_DOOR_ASIDE_M 6.0
#define OC_RIG_LADDER_AHEAD_M 10.2     /* m: the ladder's foot, ahead of the craft's centre of mass and to its left */
#define OC_RIG_LADDER_LEFT_M 4.6
#define OC_RIG_RUN_MPS 5.2             /* how fast they run */
#define OC_RIG_CLIMB_S 1.4             /* s from one of them at the ladder to the next */
#define OC_RIG_BOAT_S 15.0             /* s before the wave's crest is there: the lifeboat goes, with no craft standing there */
#define OC_RIG_LAST_S 8.0              /* and with one */

/* what each of the boxes is, for the page to build it by */
enum { OC_RIG_LEG = 0, OC_RIG_LANDING, OC_RIG_DECKS, OC_RIG_QUARTERS, OC_RIG_DERRICK, OC_RIG_CRANE, OC_RIG_FLARE, OC_RIG_LEFT /* what is left of the decks when the wave has gone over */ };
/* the boxes, OC_BOX_FIELDS numbers each; those of OC_RIG_LEFT stand only once the rest but the legs is gone */
enum {
    OC_BOX_ALONG = 0,                  /* m: its middle */
    OC_BOX_ASIDE,
    OC_BOX_LONG,                       /* m: its sides, the first along */
    OC_BOX_WIDE,
    OC_BOX_LOW,                        /* m over the still sea: its underside, */
    OC_BOX_TOP,                        /* and its top */
    OC_BOX_KIND,                       /* OC_RIG_* */
    OC_BOX_FIELDS
};
const double* oc_rig_boxes_out(void);
int oc_rig_boxes_out_len(void);

/* indices into oc_rig_out() */
enum {
    OC_RIG_ALONG = 0,                  /* m: the craft from the landing deck's middle, along */
    OC_RIG_ASIDE,                      /* and to the right of that */
    OC_RIG_ABOVE,                      /* m: its wheels over the deck, were they down; over the water beside it they may be under it */
    OC_RIG_ON_DECK,                    /* 1 while the craft stands on it */
    OC_RIG_GONE,                       /* 1 once the great wave has been over the platform */
    OC_RIG_ABOARD,                     /* how many of the nine are in the craft */
    OC_RIG_COMING,                     /* s since they set out for it; 0 while it does not stand there for them */
    OC_RIG_BOAT,                       /* how many went by the lifeboat */
    OC_RIG_WENT,                       /* s since it went; 0 while it hangs there */
    OC_RIG_HOME,                       /* how many the craft has set down on firm ground */
    OC_RIG_COUNT
};
const double* oc_rig_out(void);
int oc_rig_out_len(void);

#ifdef __cplusplus
}
#endif
