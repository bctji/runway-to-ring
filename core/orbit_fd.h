// orbit_fd.h — the flight director: while a person flies, the crew's guidance for the phase the craft is in
// runs in the shadow and says what it would command, without commanding it: the attitude (pitch, heading,
// bank), the throttle and the gear; above the air, where the crew's insertion guidance points the nose; on
// the way home, the entry's bank and angle of attack and the approach's. fd.cpp computes it; its readouts
// are the last of orbit_core.h's (OC_FD_*). Angles in the readouts are degrees. MIT.
//
// Whose guidance. While the crew to orbit flies, the same shadow runs beside it, and its command is the
// crew's own. Taking the controls from the crew, or from the crew flying home, the shadow carries on from
// the crew's memory; taking them from anyone else, or switching the director on, it starts as the crew
// would if handed the craft (oc_auto): from where the craft is, and on the way home if a return is under
// way. Near the Ring, docked, landing on its deck or holding on the port, the director says nothing: those
// have displays of their own (orbit_dock.h, orbit_deck.h).
//
// But for the way in to the open Ring (orbit_autoland.h). Taking the controls from the autoland before the fix, the
// shadow flies its capture on, plan and all; and from the fix to the pad, whoever flew there, it is the autoland's
// guidance by the craft's place alone, so that it waits for no one: down the path at the speed for the place, back onto
// it, still over the pad, and down. The velocity it wants against the deck, which is what a person flies in the deck's
// hold (OC_SAS_DECK), is orbit_autoland.h's (OC_AL_FD_*); the attitude and the throttle here are those that would give it
// with the swivel where the autoland would have it.
//
// It never changes the flight: it works on a copy of the state, and with it on or off the same controls
// give the same flight (oc_flight_hash).
#pragma once

#include "orbit_autoland.h"   /* its reserves are the goal's */

#ifdef __cplusplus
extern "C" {
#endif

/* what the director is following: the crew to orbit's phases (OC_PH_* + 1), then the flight home's
   (OC_RET_PH_* + OC_FD_PH_ORBIT) */
enum {
    OC_FD_PH_NONE = 0,   /* nothing: the cues are hidden */
    OC_FD_PH_HOLD,       /* the crew to orbit: brakes on, waiting for the window */
    OC_FD_PH_ROLL,       /* the take-off roll */
    OC_FD_PH_ROTATE,
    OC_FD_PH_CLIMB,      /* an aeroplane's climb, turning to the launch azimuth */
    OC_FD_PH_ASCENT,     /* full power through the air, on a pitch schedule */
    OC_FD_PH_INSERT,     /* above the air: the insertion guidance's thrust direction */
    OC_FD_PH_ORBIT,      /* in orbit, the engine off, the nose on the Ring */
    OC_FD_PH_DEPART,     /* the flight home: backing away from the Ring */
    OC_FD_PH_WAIT,       /* waiting for the pass, prograde; tail first before the burn */
    OC_FD_PH_BURN,       /* the de-orbit burn */
    OC_FD_PH_COAST,      /* falling to the air in the entry's attitude */
    OC_FD_PH_ENTRY,      /* nose high and banked */
    OC_FD_PH_TERMINAL,   /* the glide to the turn onto final */
    OC_FD_PH_APPROACH,   /* powered, down the 3 degree path */
    OC_FD_PH_FLARE,
    OC_FD_PH_ROLLOUT,
    OC_FD_PH_STOPPED,
    OC_FD_PH_AL_CAPTURE, /* the way in to the open Ring: out from the hub, the coast and the push to the fix */
    OC_FD_PH_AL_FINAL,   /* down the path */
    OC_FD_PH_AL_CONVERT, /* past the decision point, to the hover */
    OC_FD_PH_AL_DESCEND, /* over the pad, and down */
    OC_FD_PH_DK_TRANSFER, /* to the dock: on the small thrusters to the hold point, round the Ring if it must */
    OC_FD_PH_DK_ALIGN,   /* on the axis: lining up, rolling into phase with the port's key, turning with it */
    OC_FD_PH_DK_CLOSE,   /* closing on the port */
    OC_FD_PH_AL_TRANSFER /* to a pad: on the small thrusters to the hold point, where the autoland's way in begins */
};

/* The goal: what the person flying has said they mean to reach. From then on the director follows whichever of the
   crews' laws leads there from where the craft is, whoever flew it there and however: it is asked afresh at every
   step, from the craft's own state, and is never a path laid down earlier. Changing the goal in mid-flight is the
   same thing: from here, to there. */
enum {
    OC_FD_GOAL_CREW = 0, /* none said: as it has always been, what the crew would do if handed the craft (to orbit,
                            or home if a flight home is under way). At oc_reset */
    OC_FD_GOAL_NONE,     /* only playing: nothing is asked of the pilot, and nothing is shown */
    OC_FD_GOAL_ORBIT,    /* a round orbit at the Ring's height */
    OC_FD_GOAL_DOCK,     /* docked at the hub's port */
    OC_FD_GOAL_PAD,      /* down on a pad inside the Ring */
    OC_FD_GOAL_HOME,     /* stopped on runway 17C */
    OC_FD_GOAL_COUNT
};
/* Say the goal; any other number is refused and changes nothing. Returns the goal there is. Kept in the state like
   oc_fd's switch, until oc_reset. */
int oc_fd_goal(int goal);

/* What the goals take of the drive's propellant, kg (chosen from what the crews use, and their own reserves): a pad, the
   autoland's reserve and what its way in used from the hold point with the tank the crew to orbit arrives with (680,
   test_fd); home from orbit, the autoland's own figure for it (the crew's flight home: 413). */
#define OC_FD_PAD_KG (OC_AL_RESERVE_KG + 700.0)
#define OC_FD_HOME_KG OC_AL_HOME_KG

/* How fast a cue moves, with a goal said (chosen): under half of what the hand-flying law gives a stick at its stop (12
   degrees a second of pitch and 45 of bank in the air, 14 of pitch and heading above it), so that a hand that is late
   can still close on it. The throttle's glides at under the keys' own rate, 0.6 a second, but shuts at once. And on
   final the guidance is shown the craft as low as it will be OC_FD_HAND_LEAD_S on, so that its flare is asked for that
   much sooner: it is 2 s long, and a hand's lateness is a good part of that. */
#define OC_FD_HAND_PITCH_DPS 5.0
#define OC_FD_HAND_BANK_DPS 20.0
#define OC_FD_HAND_HDG_DPS 6.0
#define OC_FD_HAND_THROTTLE_PS 0.5
#define OC_FD_HAND_LEAD_S 0.8

/* the leg: which stretch of the way to the goal the craft is on, and so whose law the cues are */
enum {
    OC_FD_LEG_NONE = 0,   /* no goal said (OC_FD_GOAL_CREW: OC_FD_PHASE says what is followed), or only playing */
    OC_FD_LEG_CLIMB,      /* from a runway or the air to orbit: the crew to orbit's */
    OC_FD_LEG_RENDEZVOUS, /* in orbit, out of the approach's reach of the Ring: to it */
    OC_FD_LEG_DOCK,       /* within reach: to the hold point, onto the axis, into phase with the port, and in */
    OC_FD_LEG_WAY_IN,     /* within reach, the Ring open: out into the wheel, to the fix, down the path to the pad */
    OC_FD_LEG_DECK,       /* within reach, the Ring roofed: to a pad of its flight deck */
    OC_FD_LEG_LET_GO,     /* docked, and the goal is elsewhere: let go of the port */
    OC_FD_LEG_LIFT,       /* on a pad, and the goal is elsewhere: up and out to the hold point */
    OC_FD_LEG_HOME,       /* the flight home: away from the Ring, the wait, the burn, the entry, the approach, the stop */
    OC_FD_LEG_ARRIVED     /* the goal is reached */
};

/* why there is no cue on this leg (OC_FD_VALID 0), so that the page can say so: silence is never the answer */
enum {
    OC_FD_NO_NONE = 0,
    OC_FD_NO_WAY_YET,     /* no law flies this stretch yet: from an orbit out of the approach's reach to the Ring */
    OC_FD_NO_CUE_YET,     /* a crew can fly this stretch, and the director does not shadow it yet */
    OC_FD_NO_CRASHED,
    OC_FD_NO_ACT,         /* nothing to chase: one thing to do, which OC_FDO_ACT names */
    OC_FD_NO_PROPELLANT   /* the law that leads there would not have the propellant for it (the autoland's reserve, OC_AL_RESERVE_KG) */
};

/* the one thing to do where there is nothing to chase (OC_FD_NO_ACT). The last four are stretches only a crew can fly:
   out from the hub into the wheel and to the fix, and back, the drive is swivelled through the seats and pushed along a
   plan, which no stick does; the director says to call that crew, and takes the person up again where a hand can fly */
enum {
    OC_FD_ACT_NONE = 0,
    OC_FD_ACT_LET_GO,        /* let go of the port (oc_undock) */
    OC_FD_ACT_CALL_AUTOLAND, /* call the autoland (oc_auto(OC_AUTO_AUTOLAND)): it flies out to the fix; from the fix the cues are a person's again */
    OC_FD_ACT_CALL_DECK,     /* the Ring roofed: call the deck's landing (oc_auto(OC_AUTO_DECK)) */
    OC_FD_ACT_CALL_WAY_OUT,  /* on a pad of the open Ring: call the way out (oc_autoland_depart), to the hold point */
    OC_FD_ACT_CALL_TAKEOFF   /* on a pad of the roofed Ring: call the take-off (oc_auto(OC_AUTO_TAKEOFF)), to the hold point */
};

/* indices into oc_fd_out(): the goal's readouts (the cues themselves are oc_out's OC_FD_*) */
enum {
    OC_FDO_GOAL = 0,      /* OC_FD_GOAL_* */
    OC_FDO_LEG,           /* OC_FD_LEG_* */
    OC_FDO_NO,            /* OC_FD_NO_* */
    OC_FDO_ARRIVED,       /* 1 once the goal is reached, while it stays so */
    OC_FDO_ACT,           /* OC_FD_ACT_*: the one thing to do, while OC_FDO_NO is OC_FD_NO_ACT */
    OC_FDO_HAND,          /* while a crew flies: 1 where a person taking the craft now would have cues to the goal from here; 0 on a stretch only the crew can fly */
    /* Whether the goal can be reached from here with the propellant aboard, by the laws there are, reckoned at every
       step. The small thrusters use none, so it is the drive's: what the climb to orbit still takes, what the way in to
       a pad takes and must leave, what the flight home takes from orbit. An estimate, and said to be one: the climb's is
       the rocket equation's for the speed the orbit still asks and the crew's own climb's losses from that height (fd.cpp) */
    OC_FDO_REACH,         /* 1 it can; 0 it cannot, and the cues, if there are any, do not lead there; -1 not reckoned for this stretch (home from the air: the glide is the entry's own business) */
    OC_FDO_MARGIN_KG,     /* kg: what would be left beyond what the goal takes; negative, what is wanting */
    OC_FDO_ORBIT_KG,      /* kg: what it reckons the craft will have in orbit, or has */
    OC_FDO_INSTEAD,       /* OC_FD_GOAL_*: while it cannot, a goal that it can reach from here; 0 none it can promise */
    /* Made for a hand. With a goal said the cues above (OC_FD_PITCH_DEG and the rest) do not step: they move toward what
       the law asks no faster than a hand at the keys can follow (OC_FD_HAND_*), and these say where they are going, so
       that a step is seen before the cue has made it: the insertion's first pitch, the entry's reversals. */
    OC_FDO_TO_PITCH_DEG,  /* what the law asks now, where the cue is going */
    OC_FDO_TO_HDG_DEG,
    OC_FDO_TO_BANK_DEG,
    OC_FDO_TO_THROTTLE,
    OC_FDO_YAW,           /* -1..1: on the ground, the rudder that keeps the centre line, as oc_controls' yaw; 0 in the air, where the laws turn in balance */
    /* On a leg flown by the small thrusters, while OC_FD_VALID is 1 (all nought on any other). The nose is no longer the
       whole of the cue there: it is which way to push, and how fast to be closing. */
    OC_FDO_HOLD,          /* OC_SAS_*: the hold that flies the cue's attitude with the hands off (3: the nose on the Ring; 4: on the port, turning with it); 0 none */
    OC_FDO_PUSH_X,        /* -1..1: the thrusters the law would fire now, as oc_controls' tx, ty, tz: forward, */
    OC_FDO_PUSH_Y,        /* toward the right wing, */
    OC_FDO_PUSH_Z,        /* toward the belly */
    OC_FDO_DV_X,          /* m/s: the velocity it wants less the one the craft has, along the same three: what the pushes are to make up */
    OC_FDO_DV_Y,
    OC_FDO_DV_Z,
    OC_FDO_CLOSE_WANT,    /* m/s: how fast it wants to be closing on where it is making for (the hold point, the place on the axis, the port) */
    OC_FDO_CLOSING,       /* m/s: how fast the craft is */
    OC_FDO_TO_GO,         /* m to there */
    OC_FDO_ATT_ROLL_DEG,  /* the attitude it aims at, from the craft's own, about the craft's axes: + right wing down, */
    OC_FDO_ATT_PITCH_DEG, /* + nose up, */
    OC_FDO_ATT_YAW_DEG,   /* + nose right. Under OC_FDO_HOLD the hold flies these */
    OC_FDO_COUNT
};
const double* oc_fd_out(void);
int oc_fd_out_len(void);

/* Switch the director on (1) or off (0); on at oc_reset. Off, nothing runs in the shadow and OC_FD_VALID
   reads 0. Like oc_sas, a choice of the pilot's, kept in the state. */
void oc_fd(int on);

/* For tests: the hash of the state less the director's own memory. With the director on or off, the same
   controls give the same number at every step (oc_hash covers the director too). */
unsigned oc_flight_hash(void);

#ifdef __cplusplus
}
#endif
