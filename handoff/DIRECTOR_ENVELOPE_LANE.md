# The director's envelope: a lane's notes

**The brief.** The owner asked for a flight director one can always come back to: play about, and when it is time to be serious,
follow the director and it brings the craft to the goal, "no matter where I am or how off track I got, within reason". Nobody had
measured that. This lane measures it: made-up people who wander and then follow the cues, over every stretch of the mission, and a
table that says from how far off the director still brings them there, where it does not, and why. It changes nothing in the core
or the page.

**The program.** `.lane/integration/director.cpp`, built against the core's library like its neighbours there (the command is at
its head). `director <stretch> all` flies a stretch and prints its table; `director <stretch> <number> trace` flies one flight
again, a line a second. The tables of a line are kept beside it: `.lane/integration/director/<stretch>-<commit>.txt`.

## What was decided, and why

- **Flown as a player has it:** the guard on, free hands (half of the people; the other half calm hands). The core starts with
  both off, and `test_fd.cpp`'s person flies that; the page does not.
- **The people** are `test_fd.cpp`'s person made late (0.3, 0.6, 1.0 s), given keys in place of a stick (every half second a key
  goes down for as much of it as the error is of a full stick's), and a lever that is slammed in place of moved. With free hands
  the same stick turns the craft about 2.5 times as fast in pitch and 4 times in roll, up to 60 km, so those people move it that
  much less, and never leave the bank index more than 2 degrees off without a push. A free stick moved as far as a calm one is a
  row of its own in the table: it is a roll at the first turn.
- **Arrived, on the climb,** is `test_fd.cpp`'s judge: both ends of the orbit within 10 km of 500, the plane within 0.3 degrees
  of the crew's. Beside it the table says whether the Ring is then within the docking crew's reach (`orbit_dock.h`: 50 km and
  50 m/s), and for those that did not arrive whether it is an orbit at all (the lowest point over 150 km, the docking crew's own
  word for one).
- **Led wrong** is a flight whose person was within 5 degrees of the pitch cue and 10 of the bank cue for nine tenths of the time
  they followed (the 5 s after a cue steps left out, as the test leaves them) and did not arrive.
- **The wanders** on the climb are the person's own, in a flight they have followed from the brakes. Taken from the crew and
  wandering at once is all but the same flight and is not flown twice.
- **The flight home begins from the crew's own**, kept whole at twelve moments (`director home check` flies the crew on from each:
  the same landing to the bit), because a flight from the orbit to the runway is 250,000 steps.

## What the line at d9e5ac50 does (the runway to orbit; 3,408 flights)

The table is `.lane/integration/director/climb-d9e5ac50.txt`. In short:

- **Who gets there at all.** Of 24 kinds of person following from the brakes, three reach the Ring's orbit: 0.3 s late with the
  lever moved by its keys, on a stick (calm or free) or on keys with calm hands. The shut-off is what the rest miss: 0.6 s late
  ends 515 x 500 km, 1.0 s late 543 x 500, the lever slammed 547 x 499. Each is an orbit, and the director then says ORBIT and
  nothing more. 20 to 23 of the 24 reach some orbit from almost anywhere.
- **The Ring is not in the guidance.** The insertion keeps the plane it finds the craft in and flies no phase. Lifting off late
  leaves the Ring about 7 km further ahead for each second (10 s late: 98 km off; 150 s late: 1,103 km), and the cue to roll is
  the same.
  A hand that never follows the heading cue above the air ends in the right orbit with the Ring 60 km off at 215 m/s.
- **How long a wander** the best two people (0.3 s, stick, lever) come back from to the Ring's orbit: on the runway before the
  window, any (160 s flown); just off the ground (45 s), 20 s let go; in the turn (80 s), 80 s let go; on the pitch schedule
  (150 s) and in the insertion (250 s, 400 s), 160 s let go; late in the insertion (600 s), 40 s, and at 80 s the director says
  ORBIT over a path that still meets the ground (#2940, #2928).
- **With free hands `OC_AIR_LAW` reads 0 in the air**, so anything that goes by it to tell "the stick holds an attitude" from
  "the stick turns the craft" is wrong for the page's default hands.
- **The guard** took the craft from a following person in 56 flights of 3,408. Four of those arrived; 34 ended with the tank
  dry. The first of them are a child's wander on the runway, taken 4 m up as the following begins (#565, #588).
- **A step's cost:** the shadow adds 0.001 to 0.006 ms to a step on the mean and its dearest step was 0.4 ms (`director cost`).
  The dearest step of all the flights, 23.7 ms, was the guard's look near the ground with four flights on four cores.

## Orbit to the hold point, and the hold point to docked (48 flights: none arrives)

`.lane/integration/director/ring-d9e5ac50.txt`. Eight people (0.3 and 1.0 s late, stick and keys, free and calm).

- **In orbit the director gives no way to the Ring.** Its cue from the engine's cut is ORBIT: the nose on the Ring, the throttle
  shut. Followed from the orbit's start point, 25 km behind the Ring, the craft comes no nearer the hold point than 24.3 km and is
  29.8 km off after 3,000 s (#0, #12). After a child has burnt for 40 s the cue is the same, and the craft ends 1,467 km off at
  976 m/s (#36).
- **Silence begins 5.85 km from the Ring's centre** (`fd.cpp`, NEAR_RING), whoever flies and however the craft got there (#24,
  #26, #27, #29, #38), and at the hold point, 650 m from the centre, nothing is said from the first step (16 flights).

## Off the runway and round to land again (96 flights: 27 land inside the judge's landing, 51 are down and stopped on the runway)

`.lane/integration/director/round-d9e5ac50.txt`. A landing here is the flight home's judge of one: the first 900 m, 3 m of the
centreline, under 5 m/s, stopped on the runway. Its heat, load and pressure limits are the flight from orbit's and are left out.

- **After a take-off the cues are the climb's and nothing else.** A person who follows them is 30 km up 172 s after the brakes
  (#12). There is no way to ask the director for the runway but to call the crew home (R) and take the craft back, which leaves
  the flight home's guidance in the shadow; from the start points over Dallas and on the long final it is there unasked.
- **Called home 60 or 120 s into the climb and taken back,** one of eight lands inside the judge's landing; after 200 s three do.
  The craft is heavy then (26.9 t of propellant left at 60 s) and nothing says so. Two faithful followers overran the far end
  (#122 at rest 4,596 m past the threshold, #183 4,514 m; the runway is 4,085 m).
- **The rollout has no cue for the centreline.** Five people who followed faithfully and touched within 2.5 m of it came to rest
  30 to 43 m off it, off the runway's side (#87: touched 260 m in and 2.25 m off, at rest 30.6 m off; #111, #159, #195, #267).
- **The flare is late for a hand.** 22 faithful followers were down and stopped on the runway but outside the judge's landing,
  most by the sink, 5.0 to 6.4 m/s (#36, #72, #132), and the guard took the craft from a following person in 50 of the 96
  flights, 40 of them under 40 m up: it is flaring what the cue left to fall.

## The hub to a pad inside the open Ring (144 flights: 35 land on a pad, 72 are down on the deck)

`.lane/integration/director/pad-d9e5ac50.txt`. The autoland is asked for from orbit with the Ring open, and its flight is kept at
nine moments; a person takes it at one. Three people, a stick, 0.3, 0.6 and 1.0 s late. Until the fix they follow the director,
the stick by the view's cue, since the craft is at any bank there. Once it says the final they do as the page tells a person: the
deck's hold, and the velocity the path wants, moved toward as `test_autoland.cpp`'s hand does, a reaction time late.

- **Before the fix the capture cannot be flown by its cues.** The attitude cue is the autoland's (followed within a degree), but
  the throttle cue for the push to the fix shows 0.04 for two seconds and goes back to nought, where the autoland itself burns at
  up to 0.44 for 25 s from 1,183 m up. The craft falls on at 65 m/s, the guard takes it 530 m over the floor (#24, #48, #72), and
  after that nothing is said. Taken at any of the four moments before the fix, nobody lands (60 flights, the wanders among them).
- **From the fix on it works.** Taken 2 to 50 s past the fix, 0.3 and 0.6 s late, every one lands on the pad; 1.0 s late lands
  from 26 s past and is firm or 5 m off the pad before (#98, #122).
- **A lapse of 5 s just past the fix is too much:** the craft is then 18 m/s faster than the path wants, the cue cannot slow it
  in the way that is left, it passes the pad at 55 m/s, and past the pad nothing is said: it is left hovering 21 m up, 600 m on
  (#600). From 14 s past the fix 15 s of letting go still lands; from 26 s past, 5 s does and 15 s does not (#816).
- **Without the deck's hold** the attitude and throttle cues of the final do not land it (#1104: down firm, 6.8 km from the pad).
- **By hand from the hold point with the Ring open,** the autoland never asked for, nothing is said (#1128).
- **The guard** had the craft in 88 of the 144 flights.
- **A step's cost:** in the capture the shadow makes the autoland's plan again as the person flies: 0.063 ms a step on the mean
  where it is 0.008 with the director off, and its dearest step was 12.3 ms (`director cost pad`, the machine busy with other
  flights). From the fix on it adds 0.002 ms and no dear step.

## The Ring to runway 17C (960 flights: 147 land inside the judge's landing, 323 are down and stopped on the runway)

`.lane/integration/director/home-d9e5ac50.txt`. The crew flies home from the insertion orbit and the person takes it at one of
twelve moments, from the wait for the pass to 20 s before the flare. Eight people. The judge is the flight home's own.

- **One kind of person lands from every moment:** 0.3 s late, a stick, calm hands (71 of its 120 flights, wanders and all). The
  same person with free hands, the page's own, follows within 0.2 degrees of pitch and 0.9 of bank on the mean from the wait
  for the pass and is down and stopped on the runway having passed 33.6 kPa where the limit is 20 (#0; 30.2 kPa taken as the
  entry begins, #96): from the terminal glide on it lands inside every limit. 1.0 s late, or on keys, most never reach the
  runway from before the approach: taken half down the approach all eight land.
- **How long a lapse** that best person comes back from: waiting for the pass, 90 s let go; as the burn begins, 10 s (30 s comes down
  2,757 km short, #540) and half way through it none; falling to the air, 10 s; in the entry and the terminal glide, 90 s; on the approach, 30 s (90 s: at rest
  4.9 km past the threshold, #2292); 20 s before the flare, 10 s. A child's 10 s: it lands from six of the twelve moments.
- **Led wrong: 308 flights.** 140 are down and stopped on the runway outside a limit, 142 down and not on the runway, 26 never
  down: all with the cues followed nine tenths of the time. The table lists each.
- **The guard** took the craft from a following person in 357 of the 960 flights, 192 of them under 40 m up.
- **A step's cost:** in the entry the shadow's predictor adds 0.02 ms a step on the mean and its dearest step is 3.1 ms
  (`director cost home`, the machine idle).

Here "held" is "let go": the person has just taken the craft from the crew and holds a stick at rest.

## Where it stands, and what is next

Flown: the runway to orbit, orbit to the hold point and to docked, round the field, the hub to a pad, the flight home: table 1 is whole
(`.lane/integration/director/TABLE-1-d9e5ac50.md`, with "within reason" in plain words). Next: the same numbers on the two lanes'
hand-backs (`director`, `rendezvous`): `bash .lane/integration/director/again.sh <name> <folder of the base's .tsv>` builds,
flies every stretch and writes what changed, flight by flight. The lines of this base are in the lane's artifact (tables/).
