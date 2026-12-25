// orbit_rendezvous.h — the crew's rendezvous: from any orbit about the Earth that keeps clear of the air, with the
// Ring anywhere on its own, to the approach's hold point (OC_AUTO_RENDEZVOUS). rendezvous.cpp flies it.
//
// It keeps no path. What it keeps is an appointment: when to leave the orbit it is in, and when to be abeam the
// Ring. Each step it works out from where the craft is what that appointment asks of it now (the velocity still
// to gain, by Lambert's problem), and all the while it looks for a better one from where the craft is, and takes
// it when it is better by more than a margin. A craft flown off the way, or left to drift for a while, is led
// from where it has got to: nothing has to be rejoined.
//
// The way: a wait in the orbit it has (COAST), a burn (BURN), a transfer of none or several whole turns about
// the Earth, the small thrusters taking up what the burn left (TRANSFER), and a burn that stops it
// OC_RDV_ABEAM_M abeam the Ring (BRAKE): beside the Ring's place, never at it, so that a drive that does not
// light passes the Ring by. Within the approach's reach and slow (orbit_dock.h's OC_DOCK_ENGAGE_M and
// OC_DOCK_ENGAGE_SPEED) the craft is handed to the approach that was there (OC_AUTO_APPROACH), which goes round
// the Ring to the hold point. Asked for where the approach can be, it is the approach at once.
//
// What it will not plan: a transfer whose lowest point is under OC_RDV_FLOOR_M; one that costs more propellant
// than there is. A plan that leaves less than OC_RDV_HOME_KG for the flight home is taken only when there is
// none that keeps it, and OC_RDV_REACH says so. Every number here is chosen for the sketch. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_RDV_ABEAM_M 8000.0    /* where it stops, from the Ring's centre, square to the way it comes */
#define OC_RDV_FLOOR_M 170000.0  /* no transfer goes lower */
#define OC_RDV_HOME_KG 600.0     /* propellant kept for the flight home: its dearest in the README's table is 562 */
#define OC_RDV_LONGEST_S 57600.0 /* no plan arrives later than this from now: sixteen hours */
#define OC_RDV_PRICE 30.0        /* m/s an hour: what an hour's wait is worth in propellant, when plans are weighed */

/* where it is */
enum {
    OC_RDV_PH_NONE = 0,     /* not flying */
    OC_RDV_PH_SEARCH = 1,   /* looking for its first plan: the nose along the way it goes */
    OC_RDV_PH_COAST = 2,    /* waiting for the burn, the nose where the burn will want it */
    OC_RDV_PH_BURN = 3,     /* the drive, along the velocity still to gain */
    OC_RDV_PH_TRANSFER = 4, /* on the way: the small thrusters keep the appointment */
    OC_RDV_PH_BRAKE = 5,    /* the drive, against the speed past the Ring */
    OC_RDV_PH_ARRIVED = 6,  /* handed to the approach (OC_AUTO_APPROACH) */
    OC_RDV_PH_NO_WAY = 7    /* out of reach: it holds the craft as it is, and looks on */
};

/* whether the Ring is within reach */
enum {
    OC_RDV_REACH_UNKNOWN = 0, /* no plan yet */
    OC_RDV_REACH_YES = 1,     /* and the flight home's propellant is kept */
    OC_RDV_REACH_NO_HOME = 2, /* only by spending what the flight home needs */
    OC_RDV_REACH_NO = 3       /* the best plan found costs more than there is */
};

/* why oc_auto(OC_AUTO_RENDEZVOUS) was refused; whoever was flying flies on */
enum {
    OC_RDV_NO_NONE = 0,
    OC_RDV_NO_CRASHED = 1,
    OC_RDV_NO_HELD = 2,  /* docked, or on the Ring's deck */
    OC_RDV_NO_LOW = 3    /* not in orbit: the path's lowest point is under 150 km, or it has none */
};

/* indices into oc_rdv_out() */
enum {
    OC_RDV_PHASE = 0,    /* OC_RDV_PH_* */
    OC_RDV_REACH,        /* OC_RDV_REACH_* */
    OC_RDV_REFUSED,      /* OC_RDV_NO_* */
    OC_RDV_SEARCHING,    /* 1 until it has looked through every plan once since it was asked */
    OC_RDV_NEXT_BURN,    /* 0 none, 1 the burn out of this orbit, 2 the burn that stops it by the Ring */
    OC_RDV_T_BURN,       /* s until that burn begins; 0 while it burns */
    OC_RDV_BURN_S,       /* s it lasts at full thrust */
    OC_RDV_DV1,          /* m/s: the burn out of this orbit, or what is left of it */
    OC_RDV_DV2,          /* m/s: the burn by the Ring */
    OC_RDV_T_ARRIVE,     /* s until it is abeam the Ring */
    OC_RDV_REVS,         /* whole turns about the Earth on the way */
    OC_RDV_PROP_COST,    /* kg the plan costs from here */
    OC_RDV_PROP_AFTER,   /* kg left after it */
    OC_RDV_DV_HAVE,      /* m/s there is for it, the flight home's propellant kept */
    OC_RDV_VGO,          /* m/s: the velocity still to gain now (BURN and TRANSFER) */
    OC_RDV_NOSE_E,       /* where it wants the nose, a unit vector in the site frame */
    OC_RDV_NOSE_N,
    OC_RDV_NOSE_U,
    OC_RDV_THROTTLE,     /* 0..1 */
    OC_RDV_PLANS,        /* times it has looked through every plan since it was asked */
    OC_RDV_CHANGES,      /* times it has changed its appointment for a better one */
    /* On the ground, before the climb: what letting the brakes go now would leave to do in orbit, and when it would
       be less. An estimate, by the crew's own flight turned with the Earth and the classical burns: see below. */
    OC_RDV_GO,           /* 1 while these are given: on the ground, on the Earth */
    OC_RDV_GO_LATE,      /* s after the crew's moment that now is; 0 until it */
    OC_RDV_GO_AHEAD,     /* m along its orbit that the Ring would be ahead of the craft as its engine shuts; negative behind */
    OC_RDV_GO_PLANE_DEG, /* degrees between the orbit it would reach and the Ring's */
    OC_RDV_GO_DV,        /* m/s the rendezvous would then cost */
    OC_RDV_GO_HOURS,     /* and the hours it would take */
    OC_RDV_GO_REACH,     /* OC_RDV_REACH_*: whether that is within reach, with the propellant the crew's climb leaves */
    OC_RDV_GO_PROP_AFTER,/* kg left at the Ring */
    OC_RDV_WAIT_S,       /* s to wait until the Ring is within reach, the flight home's propellant kept; 0 if it is now */
    OC_RDV_BEST_S,       /* s until the cheapest moment of the next turn of the Earth */
    OC_RDV_BEST_DV,      /* m/s the rendezvous would cost from it */
    OC_RDV_BEST_HOURS,   /* and its hours */
    OC_RDV_PRICE_NOW,    /* m/s an hour: the price of time in force (oc_rdv_price) */
    OC_RDV_COUNT
};

/* What an hour is worth in propellant when plans are weighed, m/s: OC_RDV_PRICE until it is set. Nought is the
   cheapest way however long (within OC_RDV_LONGEST_S); a thousand, about the soonest there is propellant for. Kept
   in the state; it takes hold at the next look through the plans. Refused if it is not a number or is under nought. */
void oc_rdv_price(double m_s_an_hour);

const double* oc_rdv_out(void);
int oc_rdv_out_len(void);

#ifdef __cplusplus
}
#endif
