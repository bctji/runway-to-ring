# The guard under the crews (lane/guard-under-crews, from d9e5ac50)

Working notes: what was asked, what was measured, what was decided, where it stands. Every number here was run on this lane's machine.

## The job

The guard under the crews too: whatever law has the controls, a step that leads where no recovery remains is not flown, and a crew's
flight that would have been flown without the guard is flown with it to the bit.

## What the reference is flown with

`orbit_run` and `orbit_fingerprint` never switch the guard on (`tools/orbit_run.cpp`, `tools/orbit_fingerprint.cpp`: no `oc_guard`), and
`guardHash` adds nothing to the hash while it is off. So `orbit_run 10 760` ends `7b2cae00` and the fingerprint's 3,985 lines stand
whatever the guard does to a crew when it is on: no reference number in the tree has to change for this job.

## a · Measured before anything was built (2026-12-25)

Tool: `.lane/integration/crews.cpp`. "Watched" here is a scratch core, not in this line: the least change that has the guard look at a
crew's step as it looks at a person's (four lines: `stepOnce` calls `guardPilot` for a crew too, `guardPilot` minds a crew on its own
flight, `ringGuardPilot` is not silent for one, and a crew it takes the craft from waits as one called in trouble does). "Plain" is the
guard on as it is in this line.

### 1 · What a guard under the crews would have to leave alone: 44 of the crews' own flights, each flown plain and watched

| the crew's flight | flown | the same to the bit, watched | taken | what happened |
|---|---|---|---|---|
| to orbit from 17C, still air | 1 | 1 | 0 | |
| to orbit from 17C, wind 1.5 and 3 | 4 | 0 | 10 | at the lift-off, 3.3 m up, 2 or 3 times a flight, 0.1 to 0.7 s each (flare, ease); it goes on to orbit |
| home to 17C from orbit, still air (called at 800, 2,620, 3,700 s) | 3 | 3 | 0 | |
| the same, wind 1.5 and 3 | 6 | 0 | 39 | parts from the plain flight at the lift-off already; taken again in the flare |
| home from the entry's start point, still air | 1 | 1 | 0 | |
| the same, wind 1.5 and 3: the landing alone | 4 | 0 | 25 | all four in the flare, 5 to 8 m up at 100 to 120 m/s, 1 to 14 times, 0.3 to 9 s in all; goes round, lands 40 s to 23 minutes later |
| the approach's crew from orbit | 1 | 1 | 0 | |
| docking from orbit, undocking, home; roofed and open | 2 | 2 | 0 | |
| the deck's landing from orbit, its take-off, home; roofed | 1 | 0 | 2 | in the burn down through the roof's gap (off the hull, the roof), and in the take-off's climb; never home |
| the same, open | 1 | 0 | 1 | in the burn down, for 25 s; set down a kilometre from the pad |
| the autoland from orbit, as an airliner, to each pad, still and in wind 1 and 2; waved off; from its start point in wind 0, 2, 3 | 9 | 9 | 0 | |
| its way out and home, still and wind 3 | 2 | 1 | 1 | in the push out of the wheel (wind 3), to a hover: never home |
| the autoland from orbit, as onto a carrier, to each pad, still and in wind; waved off | 7 | 0 | 26 | every one, in the capture's coast toward the floor (brake; off the floor, off a wall): the landing is lost, 6 end in orbit in nobody's hands, 1 on the floor 3.5 km from its pad |
| the display, from the runway and called in the air, still air | 2 | 2 | 0 | |
| the display from the runway, wind 2 | 1 | 0 | 2 | at the lift-off |
| **all** | **44** | **19** | **105** | no wreck, plain or watched |

Every one of the 105 is a false take: the plain flight lands, docks or reaches orbit. Three kinds: (1) on the Earth in a wind, at the
lift-off and in the flare, where the look keeps more height in hand for gusts than a take-off or a landing has; (2) at the Ring where
the crew is committed: the deck crew's burn through the roof's gap, the carrier's capture, the way out: no recovery of the guard's
clears from there, only the crew's own plan does; (3) what follows from (2): a crew that has lost its plan.

A step's cost (µs, native, one flight at a time, with the timer's own cost in it): to orbit 16 → 22 within 3 km of the ground; home from
the entry 12 → 20; the display 12 → 28; the autoland in still air 60 → 129 near the Ring, in wind 3 from its start point 187 → 510.

### 2 · What it would save: crews' flights that end in a wreck today, the guard on as it is

| | flown | wrecked, plain | of them with propellant | who flew, and the guard | wrecked, watched |
|---|---|---|---|---|---|
| a crew called once after 1 to 40 s of a child's hands, at ten start points over the Earth, and left to fly | 67 | 15 | 2 (the flight home, called 2 s after the lift-off, 29 t aboard; and from the edge of space, 20 t) | CREW 8, RETURN 7; silent "a crew flies" in all 15 | 8, all dry |
| a crew that begins on a runway: any heading, any field, wind to 3, 300 kg to full, the lever up or down | 232 | 55 | 0 | CREW 33, the display 22, all with the tank run dry; silent in all | 27 (CREW 26 on the ground roll, the display 1) |
| the flight home from odd orbits: called in the climb, or from an orbit pushed by up to 170 m/s, little in the tank, tumbling, a wind at home | 38 | 8 | 7 | RETURN 7: **6 called in the climb before orbit, each flown into the ground with 13 to 22 t aboard**, 1 dry; CREW 1, coasting into the Ring after the push | 0 |
| the crews at the Ring called after a child's hands, five start points, both worlds | 18 | 0 | | | 0 |

In every wreck under a crew over the Earth the guard was silent because a crew flew (`OC_GUARD_NO_CREW`). No flight was a wreck only
when watched. The numbers are small (the flights home are 700,000 steps each); the kinds are not in doubt: each is reproducible,
`crews <kind> <n> <n+1>`.

### What follows

A watch that asks a crew's step only what it asks a person's cannot be built in: it breaks 25 of 44 of the crews' own flights. And the
crews do wreck with propellant: the flight home called in the climb is one press of a key.

So the crew's intent has to be in the question. A crew's law is known and its flight is the same every time, so there are two proofs
that a state is safe under a crew, where a person has one: the guard's recovery flown from it keeps clear (as for a person); or the
crew's own flight from it, flown on a copy by the core itself, comes without a wreck to its end (stopped, docked, landed) or to a state
from which the guard's recovery keeps clear. A crew's step stands if either holds from where it leads; if neither, the recovery is flown
from here, where it was last found clear, and the crew waits as one called in trouble does. The second proof is what a landing, a
docking, a burn through the gap and a lift-off in a wind are; and once found it stands for as many steps as were flown ahead, so it is
asked seldom.

## b · The design (built in c)

**Who is watched.** Whoever has the controls. `stepOnce` calls `guardPilot` whenever the guard is on; `GuardState::minds` is 1 for a
person, and for a crew just called that still waits for the craft to be brought to order; 2 for a crew that has the craft, on a flight
it began itself as on one it was called to. It is never 0 again after the first step, and `OC_GUARD_NO_CREW` is never given.

**What a crew's step is asked.** First what a person's is: the step is flown on a copy, the recovery from where it leads is looked
at, and the step stands if that keeps clear. If it does not, a person's step is refused. A crew's is asked a second question
(`core/guard_crew.cpp`, `guardCrewThrough`): the crew's own flight from here, flown on a copy by the core itself, guard off, contacts
and all: does it come, without a wreck, to its end (on the ground or the deck for three seconds, docked) or to a state from which the
recovery keeps clear again? If so the step stands, and the guard does not look again before the step that flight was seen through to.
If not, the recovery is flown from here, where it was last found clear, and the crew waits as one called in trouble does: over the
Earth until the craft climbs, upright, and is given back (`takesUpAfresh`: the flight home plans its way anew from there); at the
Ring until the craft is in order and the crew's flight from there is seen clear (`crewClears`, as for a crew a person calls).

**Why that may be promised.** The header of `guard_crew.cpp` has it: with "safe" read as either proof, a safe state is followed by a
safe one. What it rests on beyond guard.cpp's own list: the crew's flight is a function of the state alone (no crew reads the hands:
checked by reading every crew's file), so the flight looked at is the flight flown; and somebody who calls another crew, takes the
craft or changes the wind inside a stretch that was seen through is looked at again when that stretch ends, not before: at the most
half a minute over the Earth and two minutes at the Ring, mostly a second or less. That is the one place where this is weaker than
the look at every step.

**The last moment.** Over the Earth it is exact: the craft is taken at the step whose successor has neither proof. At the Ring a crew
near something is looked at by its own flight ahead once a second (`GUARD_CREW_EVERY`) in place of the hands' look at every step,
because that look costs up to a millisecond there; a step that leaves no way out is still refused at that step.

**What the page shows.** Nothing new was needed: while a crew flies there is no guard line and the closing marks stay open (the marks
are for hands, whose way out runs out; `guardWriteOut` keeps `OC_GUARD_LEFT` at its most under a crew). When the guard has the
crew's craft the status line says what it does and "the crew has it as soon as it is clear of the ground", as it did for a crew
called in trouble (`web/src/guard-hud.js`, unchanged).

**The reference.** Not changed, and no number in the tree has to be: see the top of this file. With the guard on a crew's flight has
another `oc_hash` than before, because the guard's memory (`minds`, `next`, its last look) is in the hash and a watching guard has
one; it was not possible to give a watching guard a sleeping one's memory honestly, since what makes the watch cheap is exactly that
it remembers until when it need not look. The flight itself is the same: `test_guard_crew` takes `oc_flight_hash` with the guard's
memory left out (which is the guard-off hash) at every step of fifteen flights.

## d · The owner's switch: every place where the guard is silenced, slept or bypassed

The switch is `oc_guard` (`core/guard.cpp`), which the page calls from Shift-G, the GUARD button and `?guard=off`
(`web/src/guard-view.js`). Nothing else in the core writes `guard.on` in the flight's own state. The list, from a search of every
`core/*.cpp` for the guard's state and its calls:

| where | what | stands or goes |
|---|---|---|
| `orbit_core.cpp` `startFlight` → `guardReset` | a new flight (`oc_reset`, and so every `oc_scene` and `oc_begin`) begins with the guard off | **stands, with a gap** (GKC3): it is how a flight that never asks is what it always was, and the reference depends on it; the page asks again before the next step of every frame (`guard-view.js` `slow`). A host that forgets has no guard. |
| `orbit_core.cpp` `stepOnce`, the first lines | docked, or a wreck: no law flies | stands |
| `orbit_core.cpp` `stepOnce`: a crew (not the display) whose craft thrust vectoring is still bringing back | `tvBack` flies those steps, not the guard, unless the crew was just called (`minds == 1`) or the guard has the craft | **stands**: it is the crew's own flight to the bit; it was `!(guard.on && minds)`, which with a crew always minded would have changed the display's hand-over to the flight home |
| `orbit_core.cpp` `stepOnce`: `else if (s.guard.on) guardPilot` | was `&& (autoMode == OFF \|\| minds)`: a crew on its own flight bypassed the guard altogether | **gone** |
| `guard.cpp` `guardPilot`: `silent \|\| (minds == 1 && out of reach)` → `whoFlies` | on the ground or the deck, in the deck's hold, above the air: the crew's step is not looked at | stands (the ground roll; above 45 km there is nothing to fly into). The second half was "a called crew out of reach is let go for good" (`minds = 0`): **gone**, it now has the craft and stays minded |
| `guard.cpp` `silentFor`: `OC_GUARD_NO_CREW` | silent because a crew flies | **gone** |
| `guard.cpp` `silentFor`: on the ground, the deck's hold or the hover's hold (`hoverKeepsClear`), above `topFor`, wrecked | | stands: a person's switches (the deck hold, the hover) and places with nothing to hit; a crew that is called lets go of the hover (`stepOnce`) |
| `guard.cpp` `k.next` (four places): out of reach for two seconds at the most; `leftAlone`; after a crew's flight was seen through | the sleep | stands. A crew cannot lengthen it: the first two are worked out from height and speed alone and from what hands could use up, the third from the crew's own flight ahead; the hands' lever and mode no longer shorten it under a crew, since a crew does not read them |
| `guard.cpp` `pilotLands`, `landsOn`; `ring_guard.cpp` the port's latches, a touch the legs bear, on the deck and staying | contacts that are not crashes | stand |
| `ring_guard.cpp` `ringGuardPilot`: `called && !waits` → `OC_GUARD_NO_CREW`, `minds = 0` | a crew that had the craft at the Ring was never looked at again | **gone**: only the step it is handed the craft in is flown as before |
| `ring_guard.cpp` `crewClears`, `guard_crew.cpp` `guardCrewThrough`, `autoland.cpp` `landsFrom`: `c.guard.on = 0` | on a **copy**, to fly the crew's own flight ahead | stand: the copy is thrown away, the flight's own switch is not touched |
| `ring_guard.cpp` `flyOn`: a crew waits, and after `CREW_WAITS` in order the craft is the pilot's | not a silence | stands |
| `fd.cpp` | the director flies the crews' guidance on a copy and writes only its own memory; it does not read or write the guard | nothing to change: `nothing_above_it_switches_it_off` flies with it on and off |
| `hover.cpp` `hoverStays`, `hoverKeepsClear` | the hover is the way out where the guard has none; held, it keeps clear itself | stands (guard-attacks' mend); a person's mode, never a crew's |
| `nerve.cpp`, `tv.cpp` | read `guard.on` and `guard.flying` | read only |

So after this lane: a crew cannot switch the guard off, cannot have it say it is not watching, and cannot shorten its look; the
director cannot touch it at all. What is left above the guard is `oc_reset` (a new flight), and the owner's switch.

## c · Where it stands (2026-12-25, the lane stopped at the integrating session's word)

**Whole, in code, and tested.** The last whole commit is this lane's head; nothing is half built.

| where | what |
|---|---|
| `core/orbit_core.cpp` | `stepOnce`: `guardPilot` whenever the guard is on; thrust vectoring's way back flies a crew's steps only when the guard does not have them. `oc_auto`: the guard looks at the next step of whoever is called (`guard.next = 0`) |
| `core/guard.cpp` | who is watched (`minds`), the crew's second question before a step is refused (`guardCrewThrough`), `guardSafe` (the recovery's verdict on a state, for the flight looked at ahead), the lever and the mode not asked of a crew, the marks kept open under a crew, `OC_GUARD_NO_CREW` no longer given |
| `core/guard_crew.cpp` (new) | `guardCrewThrough`: the crew's own flight on a copy, to its end or to where the recovery clears; its header has the argument |
| `core/ring_guard.cpp` (ring-guard's file: a commit of its own, d44d8342) | a crew is minded there too; the second question before the take; near something a crew is looked at once a second by its flight ahead; a crew it takes the craft from waits |
| `core/orbit_guard.h` | the header's last paragraph, and three readouts' words |
| `test/test_guard_crew.cpp` (new, 11 tests), `test/test_guard.cpp` (one expectation), `test/test_ring_guard.cpp` (one expectation: a commit of its own) | |
| `unreal/.../Core/Core_guard_crew.cpp` | made by `unreal/tools/wrap-core.cmake` for the new file |
| `README.md` ("Under the crews"), `INVARIANTS.md` (K1, K6 reworded; KC1 to KC4; gaps GKC1 to GKC4) | |

**What was run on this head.** `orbit_run 10 760` ends `7b2cae00`; `orbit_fingerprint` is the 3,985 lines it was. Native `ctest`: the
whole suite once on the build before the last three small changes (704 tests: 2 red, both old expectations of "silent because a crew
flies", since reworded), then on the head the suites those changes touch, `guard`, `ring_guard`, `guard_crew`, `invariants`, `audit`,
`hover`, `tv`, `nerve`, `job`, `fd`, `show`, `begin`, `scene`, `unreal`: 312 of 313 seen green, the last (`unreal.package`) still
running when the lane was stopped. WebAssembly: `guard_crew` (11) and the nine crew, hash and replay tests of `guard` and
`ring_guard`: 20 of 20. `.lane/integration/crews.cpp own`, guard off against guard on: all 44 the same flight to the bit, never taken.

**Shown able to fail.** The crew's own flight never asked (`guardCrewThrough` returns 0): `to_orbit_in_a_wind`, `home_in_a_wind`,
`the_deck_crew`, `the_carrier`, `the_airliner_and_its_way_out` red; `docking` and `the_display` stay green (the plain look never
refuses those flights: they hold the watch, not the second question). A crew stepped round the guard, as it was:
`home_called_in_the_climb`, `a_crew_that_coasts_into_the_ring`, `nothing_above_it_switches_it_off` red. `asleep_where_nothing_is_near`
was not shown red.

**What a step costs** (µs, native, one flight at a time on this machine, the timer's own cost in it; guard off → guard on, within 3 km
of the ground or near the Ring): to orbit 16 → 22 and home from the entry 12 → 20 (measured on the scratch watch; the look over the
Earth is the same in what was built); docking 10 → 11; the deck crew 18 → 30 to 43; the autoland in still air 34 to 68 → 46 to 108,
in a wind of 1 to 3 45 to 71 → 90 to 122, from its start point in a wind of 2, 189 → 514. Above 45 km and in orbit: nothing (no look
from 90 km to orbit and ten minutes on). The longest single step: 0.21 s, once, where the deck crew commits (GKC2). As WebAssembly
only the tests' times were taken: 1.7 to 2.3 times the native ones for the same tests, the whole of them, not the guard's part.

**Not done.**
- The page's tests were not run on this head (`web/test/guard.test.mjs` first: the page was built, 7.75 MB, and not looked at). The
  page's code is unchanged; `guard-hud.js` already has the line for a crew whose craft the guard has.
- No step's cost was measured as WebAssembly by itself.
- Table 2 was not flown again on what was built, but for the flights home (21 of them: the 5 wrecks with propellant among them all
  saved), the crew that coasts into the Ring, and two calls after a child's hands (#41, #50: saved). `crews called`, `begun` and
  `ring` want a refly, guard off against on: `g++ -O2 -std=c++17 -Iflight/orbit/core .lane/integration/crews.cpp
  flight/orbit/build/liborbit_core.a -o crews && ./crews called 0 300`.
- GKC1: the doors that change a crew's flight inside a stretch seen through (wave-off, pad, manner, the way out, a wind, the world).
- `the_display_to_the_bit` and `docking_to_the_bit` have no change that turns them red.

**First tomorrow.** (1) The page's guard tests and one tour with a crew, looked at. (2) GKC1: one line in each door, with a test that
waves the carrier off inside its capture. (3) Table 2 again on this head, 300 of each kind, and the wrecks that remain read one by one.
(4) GKC2: the way down flown ahead in parts over several steps before the crew commits, so that no step stands for a fifth of a second.
(5) For guard-handback: a watch that asks only the person's question takes every crew's lift-off and flare in a wind of 1.5 and more,
which says a person's are taken there too (GK12 is the same thing in still air): `crews.cpp` built with `-DWATCH` against the scratch
change described under a shows it in a minute.
