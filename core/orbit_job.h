// orbit_job.h — a job judged: what a flight is asked to do, given as rows of numbers, and watched at every step.
//
// The jobs themselves are data and not here: the page has them, words and numbers, in web/data/jobs.json, and hands the core the numbers of the
// one that is begun. So a new job is a few rows, and the core knows only what CAN be asked. Whoever begins a job puts the craft where it begins
// first (oc_scene); the clock runs from oc_job.
//
// A row says what (OC_ASK_*), how much, and which way it counts:
//   OC_JOB_MUST   all of these, and it is done. Their stages say in what order: those of one stage in any, and none before the stage before it is.
//                 One that can no longer be done loses it.
//   OC_JOB_MAY    each of these makes it a better one: done, done well with one, done beautifully with two. They count until it is over. With a stage of its own,
//                 over nought, only from when the job is at that stage.
//   OC_JOB_KEEP   this has to hold all the way: broken, the job is lost. With a stage of its own, over nought, only until the job is at that stage.
//   OC_JOB_KEPT   this makes it a better one, as a MAY does, if it still holds when it is over.
// A wreck loses it, and a crew given the craft where the job is a hand's (a KEEP of OC_ASK_HAND). It is over once: what comes after is any flight.
// It is not over in the middle of something. With the last MUST done its clock stops and no rule can be broken any more; but while nerve counts, it waits for
// the chain that is in the air to end, and in a downtown for the craft to be out of it again, a minute at the most: what is done meanwhile still counts.
// A job begun is part of the state and of the flight's hash, and a run from it replays; none begun, nothing here changes either. MIT.
#pragma once

#ifdef __cplusplus
extern "C" {
#endif

#define OC_JOB_ROWS 12
enum {
    OC_JOB_ROW_WHAT = 0,   /* OC_ASK_* */
    OC_JOB_ROW_WAY,        /* OC_JOB_* below */
    OC_JOB_ROW_STAGE,      /* 0, 1, 2 ...: a MUST's place in the order; the stage a KEEP holds until; the stage a MAY counts from */
    OC_JOB_ROW_A,          /* what they mean is the asking's, below */
    OC_JOB_ROW_B,
    OC_JOB_ROW_C,
    OC_JOB_ROW_D,
    OC_JOB_ROW_E,
    OC_JOB_ROW_F,
    OC_JOB_FIELDS
};
enum { OC_JOB_MUST = 0, OC_JOB_MAY = 1, OC_JOB_KEEP = 2, OC_JOB_KEPT = 3 };

/* what can be asked, and its numbers A to F. Its progress, in oc_job_rows_out, is what the last words say */
enum {
    OC_ASK_NONE = 0,
    OC_ASK_UP,       /* over A m, off the ground. m up */
    OC_ASK_PASS,     /* within D m of the place A B C (site axes, m), leaning by E degrees or more, at F m/s or more, or with F under nought at no more than that. m from it, the least so far */
    OC_ASK_GATE,     /* through an upright frame, either way: its middle A B C (site axes, m), the way through it by D, degrees from north, half its width E
                        and half its height F, m. m from its middle in its plane when that was last crossed */
    OC_ASK_ACT,      /* act A of nerve's (orbit_nerve.h), B times, of a size under C (0: any); between two walls on edge is between two walls, and with D not 0 it is also done once a tower stands square beside the craft's way on either side, each within D m and its roof higher than the craft. how often so far */
    OC_ASK_BANK,     /* A points of nerve banked since it began. points; the chain that is running not among them until it is over */
    OC_ASK_CHAIN,    /* a chain worth A. the best so far */
    OC_ASK_MACH,     /* Mach A or faster, no higher than B m (0: anywhere). the fastest so far */
    OC_ASK_ORBIT,    /* an orbit whose lowest point is over A m. m, now */
    OC_ASK_DOCK,     /* caught by the hub's port, touching at A m/s or slower and B m from its middle or nearer (0: however). m/s at the touch */
    OC_ASK_LAND,     /* down on 17C and stopped: A to B m past its threshold at the touch, sinking C m/s or less, D m off its line or less; stopped otherwise,
                        it is broken. m past it */
    OC_ASK_PAD,      /* down on pad A of the Ring's deck (-1: any), sinking B m/s or less, C m from its middle or nearer (0: however). m from it */
    OC_ASK_TIME,     /* over within A s. s */
    OC_ASK_LOAD,     /* never over A g. the most so far */
    OC_ASK_HAND,     /* never flown by a crew. 0 */
    OC_ASK_UNSAVED,  /* the guard never has to take it. how often it did */
    OC_ASK_LEFT,     /* A kg of propellant left. kg */
    OC_ASK_BELOW,    /* never over A m above the ground or the water under it, for more than B s on end. m, the most so far */
    OC_ASK_HOLD,     /* held within D m of the place A B C (site axes, m) at F m/s or slower, or with F nought standing there on its wheels, E s of it, all told. s so far */
    OC_ASK_LAP,      /* A times round the Ring's band, no higher than B m over its floor: what is flown higher, or beside it, does not count. rounds so far, either way */
    OC_ASK_CREST,    /* over the great wave (orbit_sea.h) as its crest goes by under, no higher than A m over the water (0: however). m over it */
    OC_ASK_ABOARD,   /* A of the platform's nine (orbit_rig.h) in the craft; broken once so many have gone by the lifeboat that there are not A left. how many are in */
    OC_ASK_STONES,   /* all the stones there are (orbit_stones.h) on a way past the hub by A m or more; broken once one has struck it. how many are */
    OC_ASK_INSIDE,   /* never out of the open Ring's band, which is between its rim walls and under their tops, for more than A s on end. s out of it, the most so far */
    OC_ASK_COUNT
};

double* oc_job_rows(void);        /* where the rows go before oc_job: OC_JOB_ROWS of OC_JOB_FIELDS numbers each */
int oc_job(int rows);             /* begins a job of the first so many of them: 1; or 0, and nothing changed, if there is one it does not know. 0 rows: no job */

enum { OC_JOB_ON = 1, OC_JOB_DONE = 2, OC_JOB_LOST = 3 };
/* indices into oc_job_out() */
enum {
    OC_JOB_NOW = 0,       /* 0 none, or one of the three above */
    OC_JOB_T,             /* s since it began, until all there was to do was done, or it was lost */
    OC_JOB_STAGE,         /* the stage it is at */
    OC_JOB_MARK,          /* 1 done, 2 well, 3 beautifully: as it would be if it were over now */
    OC_JOB_WHY,           /* the row that lost it, counted from 1; 0 the wreck of the craft */
    OC_JOB_NEXT,          /* the row to do next, counted from 1: of the stage's, the nearest place or gate there is, a gate the nearer the more the craft goes its way; 0 with none left */
    OC_JOB_BANKED,        /* points of nerve since it began, and with it over all of them */
    OC_JOB_SAVED,         /* how often the guard took the craft since */
    OC_JOB_OVER_T,        /* the flight's time when it was over, s */
    OC_JOB_SETTLED,       /* 1 once all there was to do is done, over or not yet */
    OC_JOB_OUT_COUNT
};
const double* oc_job_out(void);
int oc_job_out_len(void);
/* and of each row three numbers: 1 done or still holding, 0 not yet, -1 broken; its progress; and the flight's time when that was settled, s */
const double* oc_job_rows_out(void);
int oc_job_rows_out_len(void);

#ifdef __cplusplus
}
#endif
