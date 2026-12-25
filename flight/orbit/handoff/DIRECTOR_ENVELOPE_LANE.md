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

## Where it stands, and what is next

Flown: the runway to orbit; the flight home is being flown. Next: orbit to the Ring's hold point and the hold point to docked
(the director is silent there: say exactly where the silence begins), the hub to a pad in the open Ring, off the runway and round
again; then the same numbers on the two lanes' hand-backs (`director`, `rendezvous`), and "within reason" in plain words.
