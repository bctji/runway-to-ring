# The director's envelope on the line at d9e5ac50: table 1

What was asked: one can play about, and then follow the flight director and it brings the craft to the goal, "no matter where I
am or how off track I got, within reason". This is how far that holds on this line, from 4,656 flights of made-up people who
wander and then follow the cues and nothing else, with the guard on. Each stretch has its own table beside this file
(`<stretch>-d9e5ac50.txt`), and every flight flies again by its number: `director <stretch> <number> trace`.

The person in the right-hand columns is the one who follows best: 0.3 s late, a stick, the lever moved by its keys.

| stretch | flights | arrive | from how far off the director still brings the best person there | the first thing that breaks beyond |
|---|---|---|---|---|
| the runway to the Ring's orbit (both ends within 10 km of 500, the plane within 0.3 degrees) | 3,408 | 349 | on the runway, any wait (160 s flown); just airborne, 20 s let go (0.8 km, 107 m/s and 30 degrees off the crew's flight); in the turn, 80 s (8.6 km, 186 m/s); on the pitch schedule and in the insertion, 160 s (46.6 km, 854 m/s and 37 degrees off at 560 s); late in the insertion, 40 s (7.3 km, 82 m/s); a child at the controls, 10 s (more at some moments) | it says ORBIT in an orbit that is not the Ring's, and after 80 s let go at 600 s over a path that still meets the ground (#2940) |
| the same, with the Ring within the docking crew's reach (50 km, 50 m/s) | | 129 | lift off no more than 10 s late | the Ring is about 7 km further ahead for each second late, and nothing says so |
| orbit to the hold point | 32 | 0 | nowhere | from the engine's cut the cue is the nose on the Ring and the throttle shut; 5.85 km from the Ring's centre it stops |
| the hold point to docked | 16 | 0 | nowhere | nothing is said |
| the hub to a pad in the open Ring | 144 | 35 | from the fix on: taken 2 to 50 s past it. A lapse there is a gamble: 5 s let go still lands from 14, 26 and 50 s past the fix, and not from 2 or 38 s past | before the fix the push is never asked for (the throttle cue 0.04 for two seconds); a lapse of 5 s just past the fix overshoots the pad, and past the pad nothing is said (#600) |
| the Ring to runway 17C (the flight home's judge of a landing) | 960 | 147 | calm hands: from every one of twelve moments; a lapse of 90 s waiting for the pass, in the entry or in the terminal glide, 30 s on the approach, 10 s as the burn begins, falling to the air or before the flare | free hands pass 33.6 kPa in the entry where the limit is 20 (#0); 10 s let go half way through the burn, or 30 s at its beginning, comes down far from the runway (#540: 2,757 km short) |
| off the runway and round to land again | 96 | 27 | only by calling the crew home and taking the craft back; then from the long final, also after a child's 30 s; from over Dallas to a firm landing, 5.5 m/s (#156) | after a take-off the cues are the climb's: 30 km up at 172 s (#12); the rollout has no cue for the centreline (#87: at rest 30.6 m off it) |

## Who can follow it at all

- **On the climb, three kinds of person of twenty-four.** The shut-off decides it: 0.3 s late on the lever ends 504 x 500 km,
  0.6 s late 515 x 500, 1.0 s late 543 x 500 or worse, the lever slammed 547 x 499. 20 to 23 of the 24 reach some orbit from almost
  anywhere, and the director then says ORBIT and no more.
- **Coming home, one kind of eight from every moment:** 0.3 s late, a stick, calm hands. From half down the approach, all eight.
- **Into the Ring from the fix,** 0.3 and 0.6 s late always, 1.0 s late from 26 s past the fix.

## Where it is silent, exactly

- Within 5.85 km of the Ring's centre (`fd.cpp`, NEAR_RING), but on the autoland's way in with the Ring open.
- On the port's hold and the deck's hold, and while the approach, the docking or the deck landing fly.
- On the way in to a pad: after the guard has taken the craft in the capture; past the pad; from the hold point if the
  autoland was never asked for.
- It is never silent after a take-off, where it would be better so: it gives the climb to orbit to a person who means to land.

## Led wrong: the cues followed faithfully, and the goal not met (the tables list every flight)

| stretch | flights | of which |
|---|---|---|
| the climb | 569 | 548 "said ORBIT: an orbit, not the Ring's" (the late shut-off: #6, #18, #21, #40); 21 "said ORBIT: it is none" (#2940, #2928, #1812, #2676, #2364) |
| the pad | 7 | the push to the fix never asked for, the guard, then silence (#0, #1, #24, #25, #48, #49, #72) |
| the flight home | 308 | 140 down and stopped on the runway outside a limit (#0: 33.6 kPa); 142 down and not on the runway (#540: 2,757 km short; #2292: touched 2,554 m in and overran); 26 never down (#480) |
| round the field | 35 | 6 climbed away on the climb's cues (#12); 22 down and stopped on the runway outside the judge's landing (#36: 5.5 m/s); 7 down and not on the runway (#87, #122) |

## The guard, with a person following the director

| stretch | took the craft in | read as |
|---|---|---|
| the climb | 56 of 3,408 | 34 of them flights that ended dry; the first a child's wander on the runway (#565): neither the director's doing nor early |
| the pad | 88 of 144 | in the capture, right: the push had not been flown, because it had not been asked for |
| the flight home | 357 of 960, 192 under 40 m up | the flare: the cue leaves a hand to fall, and the guard flares it |
| round the field | 50 of 96, 40 under 40 m up | the same |

## What the cue asked of the hand at the worst, followed from the brakes to orbit (#0)

The bank cue steps 30 degrees at 51.5 s and the pitch cue 30 degrees at 748.7 s, where it jumps from the insertion's attitude to
the nose on the Ring. Anywhere on the climb: a step of 139 degrees in pitch (#2225), and the throttle from nought to full in a
step. Coming home: a step of 180 degrees in the bank cue (#1572).

## A step's cost, natively, the shadow's own (`director cost`, `cost pad`, `cost home`; the machine idle)

| where | the director on | off | the dearest step with it on |
|---|---|---|---|
| a person by the cues, the runway to orbit | 0.010 ms | 0.006 ms | 0.17 ms |
| the entry, hands off | 0.024 ms | 0.005 ms | 3.1 ms |
| the capture into the open Ring, hands off | 0.063 ms | 0.009 ms | **12.3 ms**: over the 4 ms that was asked about |
| from the fix to the pad | 0.016 ms | 0.014 ms | 0.05 ms |

## "Within reason", in plain words: only what the flights show

For someone who follows the director closely once they do follow it (a third of a second behind it, a stick, the lever moved and
not slammed):

- **Taking off for orbit.** Sit on the runway as long as you like and you still reach the Ring's orbit, with 4,380 kg left. But
  the Ring will not be there: lift off more than about ten seconds late and it is out of the docking crew's reach, seven
  kilometres further for each second.
- **On the way up.** Ignore it for 20 seconds just after lift-off, 80 seconds in the turn, two and a half minutes anywhere from
  the steep climb to two thirds of the way up, 40 seconds near the end, and you still reach the Ring's orbit. Let a child have
  it for more than ten to forty seconds and you may not.
- **The engine's cut is the one moment that cannot be late.** Six tenths of a second late and the orbit is 15 km too high at
  one end.
- **From orbit to the Ring, and docking.** Nothing. The director points the nose at the Ring and says no more; a crew must fly
  it, or you must without help.
- **Into the Ring to a pad.** Let the autoland bring the craft to the fix. From there you can take it at any time and follow
  the path down onto the pad. Do not look away on it: five seconds is sometimes enough to miss the pad, and past the pad the
  director has nothing to say. Before the fix you cannot fly it by the director at all.
- **Coming home, with calm hands.** Take it from the crew anywhere from the wait in orbit to the last seconds and you land on
  17C inside every limit. You can look away for a minute and a half while waiting, in the entry or in the glide; for half a
  minute on the approach; for ten seconds as the burn begins, on the fall to the air, or just before the flare; not at all in
  the middle of the burn.
- **Coming home, with free hands** (as the game starts): you are down and stopped on the runway, but faster through the thick
  air than the craft is allowed, unless you take it only from the glide on.
- **After a take-off, to land again.** The director will not take you back. Call the crew home and take the craft from it, and
  it will, to a landing that is often firm; keep the runway's middle yourself once the wheels are down.
- **And if you are slower than that, or on the keys:** you reach an orbit, not the Ring's; you land from the last minute of the
  approach.
