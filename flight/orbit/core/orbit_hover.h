/* orbit_hover.h — a hover anywhere on the Earth: one touch takes the craft from flight into a hold over a spot, another and it
   flies away. hover.cpp has it. The Ring's floor has its own (orbit_deck.h, OC_SAS_DECK). MIT.

   From flight it loses its speed in a hard level turn, stands up across the wind and brakes on its whole underside, and lowers its
   nose as the drive's swivel comes down under it, a quarter of a minute from a fighter's speed to a stand. Then the drive carries it:
   1.2 times the full craft, 2.4 times the empty one.
   Held, the stick asks for a way over the ground, in the nose's axes: 10 m/s at its stop, and more the longer it is held there; let
   go, it stops and keeps the place, in any wind the core has. The pedals turn it on the spot. The lever, from its middle, climbs and
   sinks; in the middle it keeps the height. Close over the ground the sink is eased, the wheels come out by themselves, and it sets
   itself down; the lever over its middle lifts it off again. It goes no nearer to a wall or a cliff than a few metres, climbs over ground
   that rises before it, and over water, which bears no wheels, stays up.
   Kept until it is let go, a crew has the craft, or the flight starts again. */
#ifndef ORBIT_HOVER_H
#define ORBIT_HOVER_H
#ifdef __cplusplus
extern "C" {
#endif

/* 1: hold, from here. 0: fly away. Returns 1 if it is done; 0 refused, and OC_HOVER_WHY says why: nothing has changed. */
int oc_hover(int on);

enum {   /* what it is doing */
    OC_HOVER_OFF = 0,
    OC_HOVER_TURN = 1,     /* losing speed in a hard turn */
    OC_HOVER_REAR = 2,     /* stood up across the wind, braking */
    OC_HOVER_SETTLE = 3,   /* coming to a stand, the nose coming down as the swivel goes out */
    OC_HOVER_HOLD = 4,     /* holding, or going where the stick asks */
    OC_HOVER_DOWN = 5,     /* on its wheels, the drive at rest */
    OC_HOVER_AWAY = 6      /* gathering speed, to fly */
};
enum {   /* why it would not, or let go */
    OC_HOVER_NO_NONE = 0,
    OC_HOVER_NO_CREW = 1,    /* a crew has the craft, and nothing else is in the way */
    OC_HOVER_NO_PROP = 2,    /* nothing to burn */
    OC_HOVER_NO_HIGH = 3,    /* over OC_HOVER_TOP_M */
    OC_HOVER_NO_RING = 4,    /* at the Ring: its floor's own hold is there for that */
    OC_HOVER_NO_WRECK = 5,   /* wrecked, or docked */
    OC_HOVER_NO_FAST = 6     /* faster than sound */
};
#define OC_HOVER_TOP_M 15000.0
#define OC_HOVER_V 10.0        /* m/s over the ground at the stick's stop */
#define OC_HOVER_CLIMB 8.0     /* m/s at the lever's stops */

/* indices into oc_hover_out() */
enum {
    OC_HOVER_ON = 0,        /* 1 while it has the craft, the way out of it too */
    OC_HOVER_PHASE,         /* OC_HOVER_*: what it is doing */
    OC_HOVER_WHY,           /* OC_HOVER_NO_*: why it last would not, or let go */
    OC_HOVER_HEIGHT,        /* m: the wheels over what is under them */
    OC_HOVER_VERTICAL,      /* m/s up, against what is under them */
    OC_HOVER_FORWARD,       /* m/s over the ground, along the nose */
    OC_HOVER_RIGHT,         /* and to the right */
    OC_HOVER_OFF_M,         /* m from the place it keeps, level; 0 while it keeps none */
    OC_HOVER_SPOT_E,        /* the place it keeps, or will come to a stand over: site frame, m */
    OC_HOVER_SPOT_N,
    OC_HOVER_SPOT_U,        /* the ground there */
    OC_HOVER_SPARE,         /* the drive's push over the craft's weight, less one: 0.2 full, 1.4 empty */
    OC_HOVER_LASTS,         /* s it can hold with what is in the tank */
    OC_HOVER_NEAR,          /* 1 while something solid has slowed it */
    OC_HOVER_LEVER,         /* m/s of climb the lever asks */
    OC_HOVER_WAITS,         /* 1 while the lever, wherever that stood when the hover took the craft, has not been through its middle yet, and asks nothing; 2 on its wheels, while the swivel is still going down: until then nothing lifts it */
    OC_HOVER_HEADING,       /* degrees from north, right: the way it keeps its nose, on the level */
    OC_HOVER_BEARS,         /* 1 while wheels could stand on what is under it: water does not bear them */
    OC_HOVER_COUNT
};
const double* oc_hover_out(void);
int oc_hover_out_len(void);

#ifdef __cplusplus
}
#endif
#endif
