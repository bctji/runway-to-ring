// orbit_stones.h — stones on their way to the hub, and the only broom there is against them: what comes out of the drive (handoff/THE_GAME.md, the job of that name).
//
// Up to OC_STONES lumps of old snow and gravel, some five metres in radius, which fall round the Earth beside the Ring and drift at a walk toward the port. They go
// as anything goes there, and nothing pushes them but this: in nothing, the exhaust spreads out into a wide cone, half as strong OC_STONE_CONE_DEG off its middle, and a stone that is in it is
// pushed away from the bells by as much of it as it stops: by its size, and by the square of how near it is. So who flies at a stone, turns the craft about and brakes before it has blown it
// off by braking; the nearer the stop, the more. What pushes the stone has pushed the craft the other way, as ever.
//
// A stone is solid. A craft that touches one at more than OC_STONE_BUMP_MPS is a wreck, and at less is pushed off it, and it off the craft. The guard knows nothing of them.
//
// While there are any, the holds that point the craft point it by the next of them to see to: OC_SAS_TARGET its nose at the stone, OC_SAS_RETROGRADE its bells, which is how one
// brakes there, and OC_SAS_PROGRADE its nose again. OC_SAS_TARGET holds the nose the way the drive has to push for the craft to come at the stone at OC_STONES_COME and slide past it by nothing: at the stone, from rest beside it. Chosen: the stones, their snow, and the cone. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_STONES 4
#define OC_STONE_CONE_DEG 20.0
#define OC_STONE_BUMP_MPS 3.0

/* Lets n of them come, 1 to OC_STONES, the first to be at the port soon s from now and each of the others apart s after the one before it; seed picks from where, all of them from
   the side the port looks to. 0 takes them away. 1 if so; 0, and nothing changed, for what it will not take: soon from 60 to 1800, apart from 0 to 600. A new flight, and a start point, begin without. */
int oc_stones(int n, double soon, double apart, unsigned seed);

/* indices into oc_stones_out(): four, and then OC_STONE_FIELDS for each */
enum {
    OC_STONES_N = 0,       /* how many there are */
    OC_STONES_STRUCK,      /* how many have hit the hub */
    OC_STONES_NEXT,        /* the one to see to, counted from 1: of those that will strike or all but strike, the nearest to the hub, and that one until it is done with; 0 with none left */
    OC_STONES_TOUCHED,     /* how often the craft has touched one */
    OC_STONES_NOSE_OFF,    /* degrees from the nose to where OC_SAS_TARGET holds it by the next stone: small, and that hold has come round */
    OC_STONES_BELLS_OFF,   /* the same for OC_SAS_RETROGRADE, which turns the bells the way the craft comes at it */
    OC_STONES_COME,        /* m/s: how fast to come at the next stone from here, so that there is time to turn about and to stop */
    OC_STONES_LACKS,       /* m/s: what the craft's way lacks to be the way in to it at that speed, which is what the drive has to give with OC_SAS_TARGET holding the nose */
    OC_STONES_HEAD
};
enum {
    OC_STONE_E = 0,        /* m: its middle, in the site's axes */
    OC_STONE_N,
    OC_STONE_U,
    OC_STONE_RADIUS,       /* m */
    OC_STONE_MISS,         /* m: how far it will pass from the hub's skin, as it goes now; 0: it strikes */
    OC_STONE_ETA,          /* s until it is as near the hub as it will be, 0 if it goes away */
    OC_STONE_RANGE,        /* m from the craft's middle to its skin */
    OC_STONE_CLOSING,      /* m/s at which that grows less */
    OC_STONE_PUSH,         /* 0 to 1: the share of the drive's push it stops now */
    OC_STONE_GONE,         /* 1: it has struck, and is there no more */
    OC_STONE_FIELDS
};
const double* oc_stones_out(void);
int oc_stones_out_len(void);

#ifdef __cplusplus
}
#endif
