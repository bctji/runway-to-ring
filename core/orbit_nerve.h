// orbit_nerve.h — nerve: what flying near and fast is worth, in a craft that will not let its pilot die.
//
// With the guard on (orbit_guard.h) nothing here can kill anybody, so what is at stake is not life but nerve: how near, how fast, how
// long, by the pilot's own hand. The core sees all of it at every step, and keeps the score: a pure function of the flight, in whole
// points, so that the same hands earn the same score whenever they are played again.
//
//   it runs    while the craft goes near something solid and fast past it: more the nearer, from OC_NERVE_NEAR_M, more the faster, from
//              OC_NERVE_SLOW, more on a wing's edge, more on its back. One gets used to anything: with nothing done for a few seconds it
//              runs dry, and an act wakes it again.
//   acts       have names (OC_ACT_*): between two walls, over a roof, at a thing and away at the last moment, a loop with its foot near the ground.
//   the chain  is acts one after another. What it is worth is all its points times the number of DIFFERENT acts in it. Another wall is another wall,
//              and worth as much as the first; the same one again is worth half, and then a third, and so is a second loop or a second roll. It melts OC_NERVE_MELT_S after the last act,
//              three times as slowly near something solid or in a hard pull low down, and is banked when it has.
//   the guard  breaks it. Taken by the guard the craft lives and the chain is gone: what was banked stays.
//   without it everything earned counts double, and the ground is real.
//
// It only looks: nothing here changes any flight. Off, which is how the core starts, nothing of it is in the flight's hash; the page switches
// it on. It counts for a person's own hands, in the air, and not in a crew's flight, nor about the Ring unless it is asked to (OC_NERVE_RING).
// README.md, "Nerve", has what it was tried against. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_NERVE_NEAR_M 40.0     /* m from the craft's outline to what it goes past: further off than this nothing runs */
#define OC_NERVE_SLOW 60.0       /* m/s past it: slower than this neither */
#define OC_NERVE_MELT_S 6.0      /* s after its last act a chain melts */

enum { OC_NERVE_OFF = 0, OC_NERVE_EARTH = 1, OC_NERVE_RING = 2 };   /* RING: over the Earth, and about the Ring too */
void oc_nerve(int where);        /* the switch; off at oc_reset */

/* the acts */
enum {
    OC_ACT_NONE = 0,
    OC_ACT_THREAD,    /* between two walls. Its size: m from the one to the other */
    OC_ACT_EDGE,      /* between two walls on a wing's edge; m, the same */
    OC_ACT_SHAVE,     /* past a wall by less than OC_ACT_SHAVE_M; m from it */
    OC_ACT_ROOF,      /* over a roof by less than that; m over it */
    OC_ACT_BRINK,     /* straight at something, and away from it by hand; s that were left */
    OC_ACT_SHADOW,    /* lower over the ground than the craft is wide, for two seconds; m, the lowest */
    OC_ACT_BACK,      /* on its back for a second, near something; m from it */
    OC_ACT_ROLL,      /* right round its nose, low; m, the lowest */
    OC_ACT_LOOP,      /* right round, nose over tail, its foot low; m, the lowest */
    OC_ACT_ROUND,     /* the way turned about, low and hard; g at the most */
    OC_ACT_BANG,      /* up through Mach 1, low; m */
    OC_ACT_TOWN,      /* from one side of a downtown to the other under its roofs; s it took */
    OC_ACT_SLIDE,     /* back down on its own tail, low; m/s */
    OC_ACT_STILL,     /* standing still in the air beside something for four seconds; m from it */
    OC_ACT_UNDER,     /* under something that stands on legs, and out again; m of air over its back, the least */
    OC_ACT_COUNT
};
#define OC_ACT_SHAVE_M 20.0      /* m */
#define OC_ACT_LOW_M 300.0       /* m: lower than this a loop, a turn or a tail slide is near the ground */
#define OC_ACT_BANG_M 300.0      /* m: and Mach 1 under this */

/* why it does not count, while it is on */
enum {
    OC_NERVE_NO_NONE = 0,
    OC_NERVE_NO_CREW = 1,    /* a crew flies */
    OC_NERVE_NO_GROUND = 2,  /* on the ground, or the wheels down and it is a landing's to be near */
    OC_NERVE_NO_RING = 3,    /* about the Ring, and not asked to count there */
    OC_NERVE_NO_WRECK = 4,
    OC_NERVE_NO_HIGH = 5     /* nothing near, nor could there be */
};

/* how the last chain ended */
enum { OC_NERVE_END_NONE = 0, OC_NERVE_BANKED = 1, OC_NERVE_SAVED = 2, OC_NERVE_WRECKED = 3 };

/* indices into oc_nerve_out() */
enum {
    OC_NERVE_ON = 0,      /* OC_NERVE_*: as it was set */
    OC_NERVE_WHY,         /* OC_NERVE_NO_* */
    OC_NERVE_GAP,         /* m from the craft's outline to the nearest solid thing, as the crow flies; 999 with none within 60 m */
    OC_NERVE_WAY_E,       /* the way there, a unit vector, site axes */
    OC_NERVE_WAY_N,
    OC_NERVE_WAY_U,
    OC_NERVE_PAST,        /* m/s past it */
    OC_NERVE_RUNS,        /* points a second now */
    OC_NERVE_HOT,         /* 0 to 1: how near and fast that is, whether one has got used to it or not */
    OC_NERVE_SUM,         /* the chain's points, */
    OC_NERVE_LINKS,       /* the different acts in it, */
    OC_NERVE_WORTH,       /* and what it would be banked at: the one times the other */
    OC_NERVE_LEFT,        /* 1 to 0 as it melts */
    OC_NERVE_BANK,        /* what this flight has banked */
    OC_NERVE_BEST,        /* its best chain */
    OC_NERVE_ACTS,        /* acts called so far: oc_nerve_calls_out has the last */
    OC_NERVE_ENDS,        /* chains ended so far: one has just ended when it changes, and then */
    OC_NERVE_END,         /* how, */
    OC_NERVE_END_WORTH,   /* what it was worth, */
    OC_NERVE_END_LINKS,
    OC_NERVE_END_T,       /* and when, s */
    OC_NERVE_TIMES,       /* what everything counts: 1, or 2 without the guard */
    OC_NERVE_OUT_COUNT
};
const double* oc_nerve_out(void);
int oc_nerve_out_len(void);

/* The last OC_NERVE_CALLS acts called, the newest first, for two or three can end in one step: OC_CALL_FIELDS numbers each, nought where there was none */
#define OC_NERVE_CALLS 4
enum {
    OC_CALL_ACT = 0,      /* OC_ACT_* */
    OC_CALL_SIZE,         /* by the act: m, s, g or m/s */
    OC_CALL_WORTH,        /* its points */
    OC_CALL_NTH,          /* the how-manyth of its kind in its chain */
    OC_CALL_T,            /* when, s */
    OC_CALL_FIELDS
};
const double* oc_nerve_calls_out(void);
int oc_nerve_calls_out_len(void);

/* and of each act, OC_ACT_NONE's first and nought: how often it was done in this flight, and its best size (the least, but of a turn's g, a tail
   slide's speed); two numbers each */
const double* oc_nerve_acts_out(void);
int oc_nerve_acts_out_len(void);

#ifdef __cplusplus
}
#endif
