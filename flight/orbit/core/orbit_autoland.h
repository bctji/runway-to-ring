// orbit_autoland.h — the autoland (OC_AUTO_AUTOLAND): into the open Ring as an airliner flies an approach.
//
// handoff/RING_AIR_SPEC.md, section 4, is the design. The craft comes in along the band against the spin, nose
// first, to a fix 200 m over the floor, where the air is a twentieth of the floor's; seen from the stars it is in one
// long turn about the Ring's axis, and the pull it feels grows from 0.30 g to 1 g as it slows. From the fix it flies a
// way down that it solves as it goes, five times a second, from where it is and in the air and the wind it has
// (autoland_way.h): the wings take its weight as the air thickens and their drag brakes it, the nose comes up as the
// speed goes, and over the pad it stands on its jets and sits down. A person is given a glide path that stands still
// in the Ring's turning frame instead (OC_AL_FD_*). It needs the open Ring (orbit_ring_air.h). MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

/* The path, over the pad: heights of the centre of mass over the floor, and speeds along the path (chosen;
   RING_AIR_SPEC.md, 4.3). It is aimed at the hover's height over the pad's centre, OC_DECK_HOVER_M, so it is
   OC_DECK_HOVER_M + s tan(OC_AL_GLIDE_DEG) up at s metres of the floor's arc from the pad: the fix is 3,435 m out,
   the decision point 763 m. The autoland comes to the fix at OC_AL_FIX_FAST and flies from there as it has solved it
   (oc_autoland_way), no more than near this line. A person flies the line (OC_AL_FD_*), and the way out follows it, by a schedule
   (autoland.cpp) of which these are the speeds: slowed by a push that leans back at a constant angle, it eases faster as the weight
   comes on. */
#define OC_AL_GLIDE_DEG 3.0        /* the glide path's angle to the floor, an airliner's */
#define OC_AL_FIX_M 200.0          /* m: the final approach fix's height */
#define OC_AL_DECIDE_M 60.0        /* m: the decision point's */
#define OC_AL_FIX_FAST 94.2        /* m/s at the fix, the autoland's; as onto a carrier, 100 */
#define OC_AL_FIX_SPEED 80.0       /* m/s at the fix, the schedule's */
#define OC_AL_DECIDE_SPEED 47.6    /* m/s at the decision point, the schedule's; nought over the pad */
#define OC_AL_RESERVE_KG 1500.0    /* kg: the crew refuses if it would land with less: enough to lift off and fly home */

/* The pad it is to land on: 0, 1 or 2, as OC_DECK_PAD, or -1 for the crew's choice, the nearest. Kept for the next
   time it is asked for, until oc_reset. Flying already it takes another pad while it coasts, if there is a plan to it that
   leaves OC_AL_PAD_LATE_S before the push to the fix; if not it keeps the one it has. Returns the pad it is flying to, or
   would by choice; -1 when that is still the crew's to choose. */
#define OC_AL_PAD_LATE_S 12.0
int oc_autoland_pad(int pad);

/* How it is flown: as an airliner, for passengers, which is what every number above is of; or as onto a carrier: down the same
   path and by the same rules, but tighter and faster, for a crew strapped in: it comes to the fix faster than OC_AL_FIX_SPEED
   and slows harder, nose higher, is pushed harder and turned quicker on the way there, and goes down as soon as it is over
   the pad. OC_AL_SPEED_REF is its own. Kept for the next time, until oc_reset; not changed once it has begun its way out into
   the wheel. Returns the one it has. The way out (oc_autoland_depart) and the cues for a person are always the airliner's. */
enum { OC_AL_AIRLINER = 0, OC_AL_CARRIER = 1 };
int oc_autoland_manner(int manner);

/* where the autoland stands */
enum {
    OC_AL_PH_NONE = 0,      /* not flying it */
    OC_AL_PH_TRANSFER = 1,  /* to the approach's hold point, round the Ring if it must */
    OC_AL_PH_DEPART = 2,    /* the burn out into the wheel */
    OC_AL_PH_CAPTURE = 3,   /* coasting, weightless, then the burn that brings it to the fix, as the way down begins */
    OC_AL_PH_FINAL = 4,     /* from the fix, down the way it has solved: on its wings as the air thickens */
    OC_AL_PH_CONVERT = 5,   /* the same way, from 763 m out, where a person's path has its decision point: slowing, the nose up, onto the jets */
    OC_AL_PH_HOVER = 6,     /* over the pad, 60 m up: only after a wave-off */
    OC_AL_PH_DESCEND = 7,   /* over the pad and under 20 m: down onto it, the last metre on the velocity alone */
    OC_AL_PH_LANDED = 8,    /* on the deck, the drive idle, the brakes on */
    OC_AL_PH_WAVEOFF = 9,   /* called off: another way, to a hover 60 m over the pad, then down from the hover */
    /* the way out (oc_autoland_depart) */
    OC_AL_PH_LIFT = 10,     /* straight up off the deck, the nose turned the way it will go */
    OC_AL_PH_CLIMB = 11,    /* up the path and along the curve, the swivel coming aft as the speed comes */
    OC_AL_PH_AWAY = 12      /* the push on out into the wheel, a coast, weightless, and a stop at the approach's hold point */
};

/* why oc_auto(OC_AUTO_AUTOLAND) was refused; a refusal leaves whoever was flying in charge. 1 to 11 are the
   deck's (OC_DECK_NO_*, orbit_deck.h), for the same reasons. Asked for over the deck or on the way in, whatever the craft is
   doing, it looks first, on a copy: the craft is brought to hand there by the steps that would fly it, a way down is sought from
   there and gone over until it gets no better, and that way is looked at whole, for room to every part of the Ring and for what
   it leaves in the tank. It is refused if any of that fails: OC_DECK_NO_STOP over the deck (on its side, or going too fast, for
   the height and the room there is), OC_DECK_NO_PLAN on the way in, and OC_AL_NO_RESERVE for what would be left. The call takes as long as those steps take, a tenth of a second or two. (With the
   guard on, a craft out of order is taken, brought to order by the guard, and looked at then: refused, the pilot has it.) And why it
   gave the craft back after it had taken it: its plans are made in the third of a second after it is asked, and if there is none (OC_DECK_NO_PLAN), or none that is clear of
   every part of the Ring, the pilot has the craft again there and then, unmoved, or the approach's crew if it is at the
   hold point; the approach's crew, too, if the Ring is roofed again while the craft is still far off (OC_AL_NO_ROOFED) */
enum {
    OC_AL_NO_NONE = 0,
    OC_AL_NO_ROOFED = 12,   /* the Ring is roofed: the way in runs along the open band (oc_world) */
    OC_AL_NO_RESERVE = 13,  /* it would land with less than OC_AL_RESERVE_KG */
    OC_AL_NO_BUILT = 14     /* not built yet */
};

/* why it last waved off. Only OC_AL_WO_PAD is given now: off its way, the autoland has another from where it is, and does not wave
   itself off. 1 to 3 were the reasons of the path flown by a schedule, and keep their numbers */
enum {
    OC_AL_WO_NONE = 0,
    OC_AL_WO_PATH = 1,      /* (never given) too far above or below the glide path */
    OC_AL_WO_LINE = 2,      /* (never given) too far to a side of the pad's line */
    OC_AL_WO_SPEED = 3,     /* (never given) too fast or too slow for the place */
    OC_AL_WO_PAD = 4        /* the pad is not clear: oc_autoland_waveoff, there being no other craft here to see */
};
/* Call the wave-off: from the fix until it is over the pad (OC_AL_PH_FINAL, CONVERT) it is given another way there and then, to a
   hover 60 m over the pad, from which it goes down. 1 if it has; 0, and nothing changed, at any other time. */
int oc_autoland_waveoff(void);

/* The way out that matches the way in: from the deck, standing on it or hovering low over it, straight up, and out along the
   curve on the approach's own path seen in a mirror, against the spin, to 200 m and 80 m/s; and from there by a plan, as
   gentle as the capture's, to the approach's hold point, whose crew then holds the craft. 1 if the autoland has the craft
   (OC_AUTO_AUTOLAND, OC_AL_PH_LIFT); 0, and nothing changed but OC_AL_REFUSED, if not: the Ring roofed (OC_AL_NO_ROOFED), not
   down on the deck nor low over it (OC_DECK_NO_NOT_DOWN), docked or crashed, or if it would come to the hold point with less
   than OC_AL_HOME_KG (OC_AL_NO_RESERVE). On the way OC_AL_TO_GO is minus how far along the path the craft has come. */
#define OC_AL_HOME_KG 500.0        /* kg: what the flight home from the hold point takes (the crew's: 413), and a little */
int oc_autoland_depart(void);

/* m: with the drive, the mass, the swivel and the navigation all wrong none of the Monte Carlo's touches in still air was further than this from where it
   had been foreseen, from the fix on (test_autoland). In a wind it is so of every look less than a minute before the touch; a minute ahead, the wind to come not
   known, one of a hundred was 2.55 m off (monte_carlo_in_a_wind) */
#define OC_AL_TOUCH_BOUND_M 2.5

/* indices into oc_autoland_out() */
enum {
    OC_AL_PHASE = 0,     /* OC_AL_PH_* */
    OC_AL_PAD,           /* the pad it is for, as OC_DECK_PAD; -1 none */
    OC_AL_TO_GO,         /* m of the floor's arc to the pad's centre, the way the craft is going: + short of it */
    OC_AL_TIME,          /* s to the touchdown: the plan's and the way down's own, once that is settled; 0 when not known */
    OC_AL_GS_M,          /* m above the glide path */
    OC_AL_LOC_M,         /* m off the pad's line, + toward +axis */
    OC_AL_SPEED,         /* m/s against the floor, along the path */
    OC_AL_SPEED_REF,     /* m/s: what the schedule wants there */
    OC_AL_HEIGHT,        /* m, the centre of mass over the floor */
    OC_AL_SINK,          /* m/s toward the floor */
    OC_AL_PULL,          /* g: the weight the turning frame gives the craft's motion */
    OC_AL_PROP_USED,     /* kg since it was asked for */
    OC_AL_PROP_NEED,     /* kg the crew reckons it still needs to the touchdown */
    OC_AL_REFUSED,       /* OC_AL_NO_*, or the deck's OC_DECK_NO_* */
    OC_AL_WAVED,         /* OC_AL_WO_* */
    OC_AL_FD_VALID,      /* 1 while the velocity below is the guidance's: what a person flying the path by hand follows */
    OC_AL_FD_ALONG,      /* m/s against the deck, as OC_DECK_ALONG, ACROSS, VERTICAL */
    OC_AL_FD_ACROSS,
    OC_AL_FD_VERTICAL,
    /* who holds the craft up and who slows it, m/s2, of the step just flown, whoever flies, on the way in: the air on its wings and its
       body and under its jets; the drive; the small thrusters. UP toward the Ring's axis: what the craft weighs there, but for what it
       is speeding up by; BACK against its way over the floor */
    OC_AL_UP_AIR,
    OC_AL_UP_DRIVE,
    OC_AL_UP_RCS,
    OC_AL_BACK_AIR,
    OC_AL_BACK_DRIVE,
    OC_AL_BACK_RCS,
    OC_AL_TURN_AIR,      /* 0 to 1: of the turning moment asked for, how much the surfaces give; the rest the thrusters and the swivel */
    /* the way down, solved as it is flown (oc_autoland_way) */
    OC_AL_SOLVE_N,       /* ways solved and taken up since it was asked for */
    OC_AL_SOLVE_AGE,     /* s since the one it has was solved */
    OC_AL_SOLVE_STATE,   /* OC_AL_SV_* */
    OC_AL_SOLVE_MOVED,   /* m: the most it then changed, up or across, from the one before at the same time to go */
    OC_AL_TOUCH_T,       /* s from now to the touch it foresees; 0: none */
    OC_AL_TOUCH_S,       /* m from the pad's centre, + spinward, + toward the +axis */
    OC_AL_TOUCH_C,
    OC_AL_TOUCH_SINK,    /* m/s */
    OC_AL_TOUCH_SPREAD,  /* m: OC_AL_TOUCH_BOUND_M, a bound and no sigma */
    /* For a craft that turns with the Ring and is not the autoland's: which rule of place or speed would refuse a call now (OC_AL_HOW_*; 0: none of them, it
       would be looked at further), and by how much it is past what that rule lets by, m or m/s. It is so now, whether or not it has been asked */
    OC_AL_NO_HOW,
    OC_AL_NO_BY,
    OC_AL_COUNT
};
/* A call from in the Ring's air is taken on the way in to a pad or over the deck, if the look ahead then finds a landing from there. On the way in: from 40 m to
   4,435 m of the floor's arc short of a pad, within 380 m of its line, from 200 m under the glide path to 250 m over it and over 25 m up, no slower than the path's
   speed there less 60 m/s and no faster than the carrier's and 30, nor than a craft that turns with the Ring goes (half the floor's own speed). Over the deck: slower
   than 25 m/s. The first of those that it does not meet: */
enum {
    OC_AL_HOW_NONE = 0,
    OC_AL_HOW_PAST = 1,       /* over the floor but on no pad's way in: beside the deck or past it */
    OC_AL_HOW_FAR_OUT = 2,    /* further out than a way in begins, by so many m */
    OC_AL_HOW_ASIDE = 3,      /* too far to a side of the pad's line, by m */
    OC_AL_HOW_HIGH = 4,       /* too high over the glide path, by m */
    OC_AL_HOW_LOW = 5,        /* too low: under the glide path, or under 25 m, by m */
    OC_AL_HOW_FAST = 6,       /* too fast along the way in, by m/s */
    OC_AL_HOW_SLOW = 7,       /* too slow, by m/s */
    OC_AL_HOW_FAST_OVER = 8   /* over the deck, and faster than a craft is steadied from, by m/s */
};
enum { OC_AL_SV_NONE = 0, OC_AL_SV_SOLVED = 1, OC_AL_SV_HELD = 2 };   /* no way yet; as last solved; the last try found none that can be flown: the one before it is */

/* The way down as it was last solved, the rest of it: OC_AL_WAY_NODES rows, evenly in time, of OC_AL_WAY_FIELDS each, the first where the
   craft is now, the last the touch, or a wave-off's hover. While the craft is still on its way to the fix, the second is the fix. A row that is
   not used has -1 for its time. */
#define OC_AL_WAY_NODES 32
enum {
    OC_AL_WAY_T = 0,     /* s from now */
    OC_AL_WAY_S,         /* m of the floor's arc to the pad, as OC_AL_TO_GO */
    OC_AL_WAY_H,         /* m over the floor, the centre of mass */
    OC_AL_WAY_C,         /* m across */
    OC_AL_WAY_SPEED,     /* m/s over the floor */
    OC_AL_WAY_PITCH,     /* degrees, the nose up from the floor */
    OC_AL_WAY_FIELDS
};
const double* oc_autoland_way(void);
int oc_autoland_way_len(void);   /* OC_AL_WAY_NODES * OC_AL_WAY_FIELDS */
const double* oc_autoland_out(void);
int oc_autoland_out_len(void);

#ifdef __cplusplus
}
#endif
