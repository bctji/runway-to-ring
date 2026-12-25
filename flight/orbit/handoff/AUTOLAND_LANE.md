# The autoland lane: where it stands, and how to pick it up

Working notes of the lane that builds the autoland (branch `lane/autoland`), kept up to date at each
milestone so that whoever takes it up, on a new machine or with none of the talk that went before,
can carry on from here. Read this first, then the files in §2, then `git log origin/lane/autoland`.
Everything a player or a developer needs lives in the README, INVARIANTS.md and the spec; this file is
only for the work in progress, and goes when the lane is merged for good.

**To resume:** read §1 to §4; run `date; git fetch origin; git status; git log --oneline -5`; look at §6
for what is next; do it; bring §4 to §7 up to date in the same commit as the work.

## 1. The brief, in its own words

> "Nobody is watching you: decide, don't ask. Aim for work the owner will be delighted to fly, not for a
> minimum."
>
> Lane: autoland (C++ core). Branch `lane/autoland`.
>
> Build the autoland, OC_AUTO_AUTOLAND = 7: the craft flies into the open Ring as an airliner flies an
> approach, on a glide path fixed in the turning frame that follows the wheel's turn and curve, then
> converts like a jump jet to a hover and a vertical landing. `flight/orbit/handoff/RING_AIR_SPEC.md` is
> the design: you build section 4 and its steps A5 to A8, with tests RA8 to RA13 and RA15.
>
> 1. The law from a state set at the final approach fix: FINAL, CONVERT, the hand-over to the deck crew's
>    hover, descent and touchdown, and WAVE-OFF. Start here at once. deck.cpp's helpers (overOf, navOf,
>    forceFor, vectored, hover, crewDescent, padOf ...) sit in an anonymous namespace: move what you need
>    into core/deck_internal.h without changing behaviour. The deck crew's flights must not move by a bit.
> 2. The open world's shape (no roof, no bulkheads) comes from the ring-air lane, on origin/lane/ring-air,
>    within about an hour. Merge it as soon as it is there; until then test the law where the roofed shape
>    does not get in the way, or on a local switch of your own.
> 3. CAPTURE from the hold point: deck_plan's end made a parameter (the gate now, the fix for the
>    autoland), planned among the spokes and the yokes. Engage from anywhere the deck crew can be engaged,
>    the hub's port included.
> 4. The refusals, the reserve, the readouts of orbit_autoland.h all filled in, and the flight director's
>    shadow (fd.cpp) so a person can fly it on the cues.
> 5. Monte Carlo pools as the deck's (drive, mass, swivel, navigation wrong): a development pool, and a
>    held-out one run once at the end; report both honestly, crashes and all. Record the propellant and the
>    time; the spec estimates 1.28 t and 200 s.
>
> The spec's numbers are an estimate by a point mass: improve them where flying the real craft says so, and
> write in the spec what changed and why. It must look and feel like an airliner coming down an approach,
> smooth, wings level to the floor, no jerks at a phase change: hold the jerk and the attitude rates to
> what a passenger would accept, and test that.
>
> Stretch, in this order: a departure to match (up off the pad and out along the curve, in the open world);
> any pad by choice; the autoland engaged by a pilot part way down the approach; a tighter, faster "carrier"
> profile as an option.

The owner has since asked, twice, for the highest quality rather than the quickest finish, and for these
notes to be kept current.

**Contracts.** A commit titled "contracts: ..." lands on origin/orbit-sketch: headers, state, hooks,
readouts, exports, test files, page modules and keys, wired empty for every lane. Rebase onto it before the
first change to any shared file. Its headers are the contract between the lanes; to change one, change it and
tell the integrating session.

**Who owns what.** ring-air: core/ring_air.*, core/dock.cpp, deckBand() and the gear's contact in
core/deck.cpp, the air in orbit_core.cpp's localOf and deriv. autoland (this lane): core/autoland.*, the rest
of core/deck.cpp, core/deck_plan.*, core/socp.*, core/fd.cpp. thrust-vectoring: core/tv.*, liftDrag,
airMoment and pilot() in orbit_core.cpp, web/src/tv-*.js. walk: core/walk.cpp, web/src/walk-*.js,
terminal.js. pads-scenes: core/scene.*, web/src/input.js, pads*.js, scenes*.js, hud.js, web/index.html.
ring-scenery: web/src/ring*.js, paint.js. craft-fx: web/src/craft*.js, glow.js, fx*.js, pipeline.js,
quality.js. earth: web/src/earth.js, air.js, land.js, sky*.js, moon-face.js, web/data. autoland-display:
web/src/autoland-*.js, ring-air.js, deck-view.js, deck-hud.js, tour*.js, map*.js. sound: web/src/sound*.js.
unreal: flight/orbit/unreal/, handoff/UNREAL_PORT.md, FIRST_SLICE.md. The integrating session: main.js,
core.js, features.js, CMakeLists.txt, internal.h, orbit_core.h. Touch another's file as little as can be, and
list it in the report.

**Rules that bind.** Whole 0.02 s steps, no clock, no unseeded random number, all state in oc::State and in
the hash, a run stopped and resumed the same as the straight one. With the new features off nothing changes:
`build/orbit_run 10 760` ends with hash 7b2cae00. A test with each change, each shown able to fail. A test
states physics or a promise. Say what is measured and what is chosen; no number that was not run. Implement,
do not port; nothing GPL, LGPL or CC BY-SA; no asset that code did not make; a new outside source gets a row
in docs/provenance.md §1h. A refusal says why in a readout. No name or design from a film or game, no claim of
a real vehicle's fidelity. In files "the owner", "they"; no personal names, addresses or AI model names.
Comments say why, in plain English. Do not read or copy from the account's other repositories.

**Git.** Push after every commit, only to `lane/autoland`; no pull request (the integrating session has one);
no force-push; if a push is refused, fetch and merge the branch, then push. Bring in origin/orbit-sketch when it
moves in a way that touches this lane, and before handing over.

**Handing over.** A solid first version, then the stretch list. The gate, on the head merged with
origin/orbit-sketch: `ctest` native and WebAssembly all green; every page test green one file at a time
(`cd flight/orbit/web; for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f"; done`); a README
section (what it does, its numbers, how they were measured); INVARIANTS.md rows for what it promises and the
gaps. Before calling it done, a fresh agent attacks the work with the brief, and what it finds is fixed. Then a
report to the integrating session (the harness's send_message, to the parent session), under 300 words: branch
and head, what works with its measured numbers, what does not, files touched outside this lane's, what is next.
Report at the first handover, at each later milestone worth merging, and at once if blocked.

## 1b. The second brief: a way solved as it is flown, down through deep air (24 December, 19:48 to 20:22)

**Read `handoff/DEEP_AIR.md`** (on integration/wip and lane/ring-air): the owner's idea and what is decided. The integrating
session's words to this lane, whole:

> on top of my last message and more important than its second and third points: the owner looked at a picture of you on the final
> (1.2 km out, 79.9 m up, "AIR begins 30 m below, 0 %") and has an idea. Read flight/orbit/handoff/DEEP_AIR.md [...]. In short: the
> Ring's air becomes deep, almost vacuum at your fix and thickening all the way to the floor (ring-air pushes the function to
> lane/deep-air within the hour and tells you), and the autoland is to figure the way out and solve it in real time, all the way
> down, visibly: from anywhere, one key; starting on the drive and thrusters in nothing, the wings taking the weight share by share as
> the air comes up, drag doing the braking, then up onto the jets and down; the rest of the way solved again a few times a second from
> where the craft really is, in the air and wind it really has. So: (1) as I wrote, first the refusal-or-stop where it is called from
> the middle of something else (attack ring 7015, 7051 with crews), while the air is being made. (2) Then the way down through the deep
> air: choose the speeds so that the wings really come into it (come in faster if that makes the landing better; clearances, loads,
> comfort and reserve stand), re-solve as you go, and write out for the display what it needs: the solved way ahead (points), the
> foreseen touch (where, when, how fast), how often and how well it was solved, and who carries the craft now: wings, drive,
> thrusters, as shares of its weight in the Ring's frame; agree the readouts with autoland-display. Pools as before, in still air and in
> a wind, held out too. The deck's crew and the departure must still work. The carrier's approach (05cb3c8) is perhaps your start for the
> faster way in. Report when the first landing through the deep air works, with its numbers.

**The air** (ring-air's words): merge c1041a3 from `lane/ring-air` (the function alone); since then 8514014, 53df024 and later have the
rest. Density over the floor's: exp(-h/75) (1 - (h/300)^4)^2: 0.045 at 200 m, 0.257 at 100, 0.448 at 60, 0.67 at 30, 1 on the
floor, exactly 0 from 300 m. One temperature; it turns with the Ring; `oc_ring_air` as before. `OC_AIR_TOP_M` is 300,
`OC_AIR_SCALE_M` 75; `OC_AIR_PLATEAU_M` and `OC_AIR_SKIN_M` are gone. What it turned red of this lane's: `the_air_comes_at_fifty_metres`,
`tracks_the_path`, `comfort`, `waves_off_and_lands`, `from_anywhere`, `from_all_over_the_wheel`, both pools, `scene.starts_in_balance`
(`autolandAtFix` is balanced for no air).

**The readouts, as autoland-display has them** (its page is built on exactly these, `web/src/autoland-way.js`, with a made-up solver;
told if one is renamed). Appended to `oc_autoland_out()` after OC_AL_FD_VERTICAL, in this order, valid whenever the craft is on the
approach, by hand too where possible:

- OC_AL_UP_AIR, UP_DRIVE, UP_RCS: m/s² toward the Ring's axis, what the air on wings and body, the drive and the small thrusters each
  push with, signed, of the step as flown, so that they add up to the weight; OC_AL_BACK_AIR, BACK_DRIVE, BACK_RCS: the same
  against the craft's way over the floor; OC_AL_TURN_AIR: 0 to 1, the surfaces' share of the turning moment asked for;
- OC_AL_SOLVE_N (ways solved and taken up since it was asked for), SOLVE_AGE (s), SOLVE_STATE (OC_AL_SV_NONE 0, SOLVED 1, HELD 2: the
  last try was no better, or failed), SOLVE_MOVED (m: the most the new way differs from the one before at the same place);
- OC_AL_TOUCH_T (s from now, 0 none), TOUCH_S, TOUCH_C (m from the pad's centre, + spinward, + toward +axis), TOUCH_SINK (m/s),
  TOUCH_SPREAD (m, one standard deviation or a bound: say which);
- `const double* oc_autoland_way(void); int oc_autoland_way_len(void);` OC_AL_WAY_NODES 32 rows (unused: T = -1) of
  OC_AL_WAY_FIELDS 6: T s from now, S m of floor to the pad (as TO_GO), H m over the floor (centre of mass), C m across, SPEED m/s
  over the floor, PITCH degrees nose up from the floor. The first row is the craft now, the last the touch;
- if the crew learns them: OC_AL_LEARNT_THRUST (fraction off nominal), OC_AL_LEARNT_WIND (m/s).

What autoland-display saw of the present law in the deep air: from the fix and the hub it lands as before (0.25 m/s, 1,182 kg
against 1,370, at most 0.92 dots off); taken by hand for 5 s at 2.6 km and handed back it pitches to -24 degrees against the wings'
lift, runs 8 m/s fast, waves off and climbs 40 m over the path nose 30 up (its `web/test/autoland-core.test.mjs`).

## 2. What to read, in order

`handoff/RING_AIR_SPEC.md` §4 and §6 (the design and the tests' numbers); `core/deck_internal.h` (the hands the
autoland flies with), `core/deck.cpp` (why each is as it is), `core/deck_plan.h` (the plans), `core/fd.cpp` (the
director's shadow), `core/orbit_core.cpp` from `stepOnce` on (the step and `oc_auto`), `test/test_deck.cpp` to
line 330 and its Monte Carlo (the pattern the pools follow), INVARIANTS.md, the README's deck sections.

## 3. Design decisions, with their numbers

All flown on the core in the open Ring's own shape and air, the deep one. The numbers are `test/test_autoland.cpp`'s as it prints
them; run it before quoting any. What is of the time when the air was 50 m deep, and still flies the way out and a person's cues, is
at the end (3b).

**The way down is solved, not looked up** (`core/autoland_way.h`, `.cpp`; flown by `wayDown` and what it calls in `core/autoland.cpp`):

1. **The model is a point with a nose**, 11 numbers: arc to the pad, height, across; their rates; the nose, its rate, the bank; the drive's
   push through the seats and forward. The turning frame's own equations, the core's own wing (`airForce`) in the core's own air
   (`oc_ring_air`), the wind by the logarithmic law of the height. What is done to it: the nose's rate changed, the bank's rate, the two
   pushes changed, the small thrusters across. So the wings are free, the drive costs what it burns, what is smooth is cheap; the
   wings' share, the drag that brakes and the jets at the end come out of that alone.
2. **Solved by going over it** (iterated linear-quadratic control, all costs squares, free time as one more thing the first interval may
   do): a go is 0.4 ms by itself and about 1 when four run. The grid is fixed by the time to go (0.25 s near the touch to 2.5 s far out, at
   most 64 intervals), so a way is kept as where it began and what is done; nothing else is state. `wayFault` says why a way is
   none to be flown (stall past 36°, over 1.3 g, the drive pulling, bells or legs in the floor, over 270 m where the yokes are, not
   ending on the pad).
3. **From the fix at 94 m/s** (98 along the floor; as onto a carrier 100): of 80 to 118 the way down costs least there. The capture
   ends as the way begins (`fixSpot`, `fixOf`), and the way is solved in the coast, so at the fix there is one.
4. **Gone over again every 0.2 s from where the craft is** (at most 4 goes), in the wind as it has been over the last 6 s, not the gust of the
   moment, for the mass it is believed to have. Taken up if it can be flown, else the one before is flown on; twice running none, and a
   new guess is worked on beside it.
5. **Between solves it is tracked** (`flyWay`): the way's own push there less what the air is giving now, the cabin at the way's own rates, 0.3
   and 0.9 back toward it, and no change of the push over 1.5 m/s³ whatever asks for it.
6. **Thrown off it, another at once** (`seekNow`: up to 100 goes in the one step, three kinds of guess): 15 m or 4 m/s off. Only turned
   or tilted too far (15°/s, 15°) is it steadied first (`steady`), as a hand's leavings are. Falling over the deck, steady uses all the drive it takes to stop.
   On its wings it rights at up to 34°/s and turns into the airflow at once.
7. **Called** (`landsFrom`): on a copy of everything, by the core's own steps, until it is in hand and has a way, which is looked at whole (room to every part of
   the Ring, the reserve); refused if there is none after three guesses. 50 to 290 ms, natively, four at a time.
8. **Waved off** by the call only (`waveOff`): another way at once, to a hover at 60 m, no lower than its sink takes it; a second there, and down. It no
   longer waves itself off for being off a path: there is another way from there.
9. **The last 1.1 m** is flown on the velocity alone (`settle`); drifting over 0.8 m/s it climbs and comes again.
10. **What it says** is the way's: time, propellant, the touch, the rows (`wayRows`), in the last metre too.

Traps fallen into with it: a price that is steep in a sum (sliding over the deck, by the square of the height) stalls the solver far from the best way, with
nothing to show for it but a cost that stays: compare with what a flight's own re-solving comes to; a guess whose end conditions are
met one after another and never together goes on through the floor for ever; taking the gust for the wind throws the whole way about;
learning a bias learnt the navigation's noise; holding the touch to 0.1 m made the last metres chase that noise and come down
sliding; reading what is done at a moment off the interval after it; the hover after a wave-off entered still pulling down;
taking one go that betters a way by next to nothing for the way being as good as it gets, when the go took a hundredth of its
step or gave up a jolt for as much of the drive's push: with the price of a jolt (JOLT) in, a way joined 1,200 m out was reckoned
at 273 m/s that came to 209, and the reserve asked 93 kg too high (`LULL`), and the first way in the coast said 8.8 % too much
propellant (`leftOf`, `SETTLED`); asking the navigation's height alone, at every step, whether the last metre has begun: the
craft went to `settle` four times in five seconds, each time from where its feedback had last stood, 3.3 m/s³ (`KEPT`).

**3b. Kept from before: the schedule**, for the way out (`wayOut`) and for a person by hand (`cueAt`): 3° down to 20 m over the pad, the thrust leaning 13° back all
the way, eased over the last 8 s, the cabin 15° nose up: 80 m/s at 200 m, 47.6 at 60. The reference is a clock (`tick`, `takeUp`), its
offsets eased with bounded speed, pull and jerk; near the ground, sinking, comfort gives way (`hardness`). By place there is no clock
and no memory, so a hand flight is never chasing a reference; the deck hold sinks faster from higher in the open world, or the path
could not be flown by hand.

**The capture** is one convex plan (`planRamped`, deck_plan.h: the force runs straight from node to node) solved by `core/socp.*`,
ending as the way down begins, force and all; at most 9 m/s², 1 m/s³ (0.6 in its last 18 s), and a push that turns no faster than
4°/s, because the cabin turns with it. That last is a cone about the ways of the plan before, so a plan is chosen with its turn free and
made again three times about its own ways. 17 plans in the choice, one a step (0.34 s). **Every plan is looked at whole before it
is flown** (`planClear`, `transferClear`): 30 m clear of every part of the Ring by the core's own contact, the solar arrays as the drum they sweep.
Not clear: the hold point first; that way not clear either: refused (OC_DECK_NO_PLAN), or given back to the pilot within a second.

Traps of that: a force node left free at the end of a long interval is a push all along that interval; a cone on a node where nothing
pushes stalls the solver (status 5, sigma far over |u|, hence `lossless < 0.1`); quiet and way depend on each other, so the time to
turn never shrinks between the goes; a replan inside 8 s of the push turns the cabin at 10°/s; a State is 23 kB now and WebAssembly's
stack 64 (see CMakeLists.txt).

## 4. Where it stands

As of 25 December, on the release line (c1e0b4b8 and the words' commits on it), where the lane's branch, the ring-air's, the
display's and the sound's are merged, and the law has three mends of that day (`landsFrom` goes over a way until five goes together
better it by next to nothing; `leftOf` reckons by the way's own figures only once it is settled; the last metre is settle's from when
it first has the craft until the navigation has it a metre higher again).

| | state |
|---|---|
| the way down through the deep air, solved as it is flown: from the hold point, orbit, the port, inside the wheel, over the deck, part way down, out of hand | done |
| the readouts and `oc_autoland_way()`, by the names autoland-display has them; LEARNT_* left out (nothing is learnt) | done; the page is built on them and its tests are green |
| wave-off by call, the way out, a person's cues, the director's shadow, the carrier's manner, in the deep air | done |
| `test/test_autoland.cpp`, 46 tests | green natively, run whole on 25 December |
| mutations: `.lane/autoland/mut_autoland.py`, 100 | run whole on 25 December on the line with the wider join: 79 caught, 20 not, one whose text is gone (a person given the carrier's cues: write it again); three of those caught since by bounds drawn in, each run alone (`INVARIANTS.md` G65). Next: run the list whole again, run `the_wings_carry_it`, `thrown_about_it_is_steadied` and `flies_the_way_it_solved` as WebAssembly, then the 17 left, in G65's order |
| README ("The autoland into the open Ring", "The autoland on the page"), INVARIANTS.md (O26 to O29, O39, O40, G51 to G59, G65), RING_AIR_SPEC.md section 4, the header's words, the provenance row | written anew on 25 December from that run |
| the WebAssembly build | built; the page's `autoland*`, `tour*`, `scenes`, `challenges` and `sound-listens` test files green on it; the autoland's own 40 tests and `scene.starts_in_balance` as WebAssembly (`ctest --test-dir build-wasm -R`), green on 25 December, 209 s four at a time |

Flown on 25 December (`build/test_autoland`, all of it): from the hold point, to each pad, 189 to 191 s and 670 to 673 kg (with the old
law, in the shallow air, 213 s and 1,364 kg); the fix at 123 s and 337 kg, so from the fix 66 s and 335 kg; sink 0.25 m/s, 0.08 m off;
at most 1.01 m/s³, 6.1°/s, 1.05 g, the push within 3.7° of the seats. The wings have 40 % of the weight at the fix, nine tenths of the
push from 2,990 m out to 313, and none over the pad; of the speed they take 71 m/s and the drive 10. What it says at the fix comes
true to 2.0 m and half a second over the whole minute. The time and the propellant it says are left: 0.8 s and 3.7 % before the way is
settled, 0.5 s and 5.2 % after. Taken with as little as it will take, 2,154 kg at the hold point, it lands with 1,522. As onto a
carrier 147 s, 661 kg, 1.29 g. Draws 1 to 100 and 40,001 to 40,100: 200 of 200; the touch 0.43 m/s at the hardest, 761 kg and 230 s
at the most. By how the wheel stands when it is asked for, 172 to 212 s and 650 to 711 kg (seven stands).
A go at the way from the fix costs 0.76 ms natively and 0.87 as WebAssembly; a call joined part way down 21 to 83 and 25 to 94 ms.
(Of 4,210 calls taken from states of every kind all land, and thrown at up to 12 m/s and set spinning at 20°/s it is lost only in the
last few metres: the lane's own sweeps of 24 December, kept in no test and not flown again.)

**The mutations.** Each breaks the law one way and names the test that must see it; the runner works on four copies and takes a
quarter of an hour. Of the 88 the lane listed two no longer stood in the code (their texts are mended); three were
added for the mends of the morning, two for G66's cure and one more for the frame, all caught; and the yoke forgotten, the way solved
in a frame that does not turn and the wind left out of the way, not caught at first, have tests of their own now
(`no_way_over_the_yokes_limit`, `the_way_is_a_motion_among_the_stars`). Not caught, 19, and what each would take:

| not caught | named test | what it would take |
|---|---|---|
| the drive's share reckoned with the swivel straight down | `the_wings_carry_it` | the bound drawn in: the shares come to the acceleration to 0.23 m/s², flown 0.05, held 0.35 |
| what the wind does left out of the wings' share | `the_wings_carry_it` | the test's numbers do not move at all: a look at whether the line still does anything |
| spun, and flown as if it were not | `thrown_about_it_is_steadied` | the bound drawn in: 48 m up and 51 aside, flown 7 and 24, held 60 |
| falling, and stopped no harder than on any day | `thrown_about_it_is_steadied` | a throw downward, low: none is flown (G55) |
| a way for a hover that ends still pulling down | `called_off_it_lands_from_the_hover` | the bound drawn in: a jolt of 3.48 m/s³, held 3.5 |
| at the fix with the cabin still | `scene.starts_in_balance` | a bound on the cabin's turn at the start from below, or on its attitude a second on |
| yawed at speed, and the nose left where it is | `called_in_the_middle_of_something` | a call with the craft yawed, on its wings: none is made |
| its way run out above the deck, and no other looked for | `sliding_it_does_not_sit_down` | a craft thrown up in the last second: the pushes of the test are sideways |
| the way drawn from where it was solved, not from where the craft is | `flies_the_way_it_solved` | the first row of `oc_autoland_way` against the craft's place (the page's test holds it) |
| nothing beyond the way held to a rate | `comfort` | a jolt's bound on a shove or a windy day; the nominal flight asks for nothing beyond its way |
| changes of the push for nothing (the way's price) | `comfort` | what a way costs, or a harder day; nominal is as gentle without it |
| the plan's changes of the push for nothing | `from_all_over_the_wheel` | the same, of the plan |
| the time to the touch not its own to choose | `a_way_from_wherever_it_is` | what a way costs: all 150 are still found |
| nothing done about being off the way, but solving again | `monte_carlo_development` | a day on which solving again is not enough: the pool is not one |
| the last of it held to the pad's very middle | `monte_carlo_development` | the sliding touch it once gave: the pool's drift is 0.10 m/s with it and without |
| the guess on through the floor | `a_way_from_wherever_it_is` | nothing: the going over mends it (149 of 150) |
| a guess's gaps taken for closed | `a_way_from_wherever_it_is` | nothing: the same (150 of 150) |
| the price of sliding as steep high up as over the deck | `flies_the_way_it_solved` | nothing now: it stalled the solver until a go was tried by smaller shares (G66), and was caught until then |
| the start point at the fix with the roof on | `scene.each_is_where_it_says` | nothing: the line taken out does nothing the start before it has not done |

**Contracts changed, to tell the integrating session:** OC_AL_FIX_FAST 94.2 (OC_AL_FIX_SPEED and DECIDE_SPEED are now the schedule's, for a person and the way
out); OC_AL_WO_PATH, LINE and SPEED are given no more; the readouts from OC_AL_UP_AIR on, OC_AL_SV_*, OC_AL_WAY_*, `oc_autoland_way`, `oc_autoland_way_len`,
OC_AL_TOUCH_BOUND_M; OC_AL_PH_HOVER only after a wave-off. Told before: GLIDE 3, `oc_autoland_pad(pad)`, `oc_autoland_waveoff()`, OC_AL_PAD_LATE_S, the
OC_FD_PH_AL_* phases; and with the last handover `oc_autoland_depart()`, OC_AL_PH_LIFT, CLIMB, AWAY, OC_AL_HOME_KG, `oc_autoland_manner(manner)`.

**Files touched outside this lane's:** `core/scene.cpp`, `test/test_scene.cpp` (the start point at the fix),
`core/dock.cpp` and `core/internal.h` (dockSafeAim from a place and a time), `core/ring_guard.cpp` (`ringGuardHolds`), `CMakeLists.txt` (WebAssembly's stack),
`web/src/autoland-hud.js`, `web/src/fd-hud.js`, `web/test/fd.test.mjs` (the director's phases), `web/src/scenes-cards.js` (the approach's
card), `test/test_invariants.cpp` (FdState's size).

## 5. How to build, test and compare

From `flight/orbit`: `bash tools/setup.sh` on a new machine; `cmake -S . -B build && cmake --build build -j4` (sources and
tests are found by themselves, so configure again after adding one); `ctest --test-dir build -j4` (about 4 minutes; 319
tests); one test by name: `build/test_autoland comfort`. For WebAssembly `source ~/toolchains/emsdk/emsdk_env.sh`, then the
same in `build-wasm` (6 minutes); then the page, `node web/tools/build.mjs --core build-wasm/orbit_core.js --core-js
build-wasm/orbit_core_plain.js`, and its tests: `cd web; for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f";
done` (7 minutes). Two things must never move: `build/orbit_run 10 760` ends with hash 7b2cae00, and `build/orbit_fingerprint`
prints what it does at febed09 (20 s): the deck crew's flights to the bit. The mutations: `python3 .lane/ring-air/mutate.py
.lane/autoland/mut_autoland.py <a scratch folder>` (10 minutes); a mutation's old text must stand in its file exactly once.

## 6. Next, in order

The deep air's flight is done, merged, and written up. What is left:

1. The pool nobody had flown (50001 to 50100) is flown, once, in still air and in a wind, 100 of 100 each way (README's table; G57),
   and is spent. The first way that jammed far out on the path is cured (G66; section 7).
2. What a player can do to it that it does not answer (G67). Since 25 December a call from in the Ring's air is taken wherever the look
   ahead finds a landing (529 of 1,339 with the propellant for it; `JOIN_*` are wide), and a refusal names the rule in the way
   (`OC_AL_NO_HOW`); 338 refusals of 1,453 still name none (no way or plan found, or not steadied). Given back by a hand on the way to
   the fix it gives the craft back again within a second in 31 takes of 163: that wants a plan that may push harder than passengers
   like, or the steadying law over the whole wheel. The sweeps: `build/test_autoland sweep_calls` and the three beside it.
3. Tests for the mutations that still want one (section 4's table): four are bounds to draw in, five are cases no test flies.
4. The solving's time on a slow machine, in a browser (G59): a call from part way down is one step of up to 94 ms here.

Tools of this lane, in the container's scratch folder only: a flier (`fly`), sweeps of calls from states of every kind (`mid`), throws (`kick1`), the solver from drawn
places (`rob`). What they found is in the tests; they are not worth keeping.

Seeds the deck's pools have used: 1 to 100, 9001 to 9100, 20001 to 20100, 30001 to 30100. The autoland's tests use 1 to 100 and 40001 to 40100, and it was tuned on 1 to 540
(and 1 to 40 of them with winds of the same number, for the way out and the carrier's).

`web/test/earth-half.test.mjs` fails on origin/orbit-sketch at a2eb90a by itself, with its own core: not this lane's.

## 7. Found on the way

- `deckAfterStep` counts the autoland as the crew: the drive learnt, the delta-v summed, the craft handed to the pilot on
  the pad, unless it is on its way out.
- The deck hover's descent term (0.45 m/s² of easing) is on whenever the sink is over 0.3 m/s, so its steady 2 m/s
  is flown at 1.63. Left as it is for the deck crew; the autoland eases only while the profile does.
- The deck's own crew, asked for from beside the hub or among the radiators, plans with no knowledge of them: it struck
  something in 19 of 123 starts there (G50). Its flights must not move by a bit with the open world off, so that is left.
- `oc_auto(mode)` returns at once when that mode already flies: whatever is to be asked of the autoland while it has the
  craft needs a call of its own.
- A first way jams now and then since the price of a jolt came in (9adfe43): joined on the path 2.6 km out and further, at
  some masses (19 of 295 tried at seven places, 1,850 to 2,300 kg: 9 of 46 at 3,400 m, 5 at 2,600; none of 379 at ten places
  from 2.5 km in), no share of any go betters it though it gives 258 to 322 m/s where its neighbours give 205: the drive's
  pulling is priced by more than the rest falls, the stiffness runs to its cap, and `seekOn` calls that settled. The craft
  is then refused with up to 88 kg more than it needs (`keeps_the_reserve` asks 1,200 and 2,200 m out). Flown, such a way is
  another within a second. With the price off none of the 46 at 3,400 m jams, but `joined_part_way` then jolts at
  2.96 m/s³. **Cured, 25 December** (G66): it was neither the price's shape
  nor only the seek's last word. The jammed way stood in a corner of two other prices (the drive's pulling, and sliding over the deck:
  it had come over the pad 20 s early and hovered), where a hundredth of a go's change cost more and a 500th less: `wayImprove` now
  tries down to a 2,500th. And four of the 43 were the seek taking the first way that could be flown when the next go could not
  and was under a tenth cheaper: now under a 200th, after `SEEK_LEAST` goes. 0 of 854 after; the jolt's price is as it was.

## 8. The review of 16a0413, and what became of it

Its own programs, and one that sweeps all of them over four processes (`mid.cpp`), are not kept; the tests are.

1. Taken while turning or being pushed it crashed (36 of 39 calls while banking over the pad). **Cured**: 7b, and
   `called_in_the_middle_of_something`. Swept: the stick held over at four heights on either hold, 640 calls, 554 taken, all land;
   given back by a hand that had been following the cues, 504 of 504; after any stick for up to 8 s on the way in, 522 taken of
   692, all land; a thousand craft tilted up to 60° and turning up to 40°/s anywhere on the way in or over the deck, 899 taken of
   985, all land.
2. Thrown upward to a kilometre and more by the same. **Cured**: at most 78 m, for a craft already going up at 24 m/s.
3. The hover had no way out of a large error. **Cured** for throws (`thrown_about_it_is_steadied`); G54 and G55 are what is left.
4. The way to the hold point not looked at from outside the wheel: 50 of 240 struck. **Cured**: 53 refused, none strikes
   (`looked_at_to_the_hold_point`).
5. Joining the final under a yoke not looked at. **Cured** by 7a: 1,279 joins taken from up to 115 m above the path, none strikes.
6. Taken over the deck too fast to stop. **Cured**: 672 calls at 3 to 24 m/s, 640 taken, all land.
7. The reserve not kept for a landing joined on the way. **Cured** by 7a, to 2 kg (`keeps_the_reserve`).
8. The time and the propellant left wrong off the usual way in (63 s and a tonne). **Cured** to 8 s and 17 %, and said so.
9. A craft thrown at 3 m/s in the coast flown into the floor: not since 9105b34 (30 throws, none strikes; 12 given back).
10. Words that claimed more than was so: put right in the README, INVARIANTS.md and here.
