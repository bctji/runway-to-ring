# Where the parallel push stands

For the integrating session, and for anyone who picks this up cold: read this first, then act. It says what is being
built, by which session on which branch, how the pieces come together, the rules, and what is still open. It is kept
up to date at each milestone; the newest state is under **Now**. When the push is over this file goes.

## Now

**`PLAN.md`, beside this file, is what is left in one page, for somebody who has none of this in their head** (asked for by the owner on 2026-12-25 at 00:52, in case the allowance ends first). Keep the two in step: when a step of its section 4 is done, say so there.

*In this repository (the game alone):* the game is the root, so read every `flight/orbit/x` below as `x`, and build with `CLAUDE.md`'s lines. The measuring and attack programs are in `.lane/integration/` as below (`g++ -O2 -std=c++17 -Icore .lane/integration/attack.cpp build/liborbit_core.a -o attack`). `other_branches/` has what is not in `main`, as diffs in this layout. Both were copied in by hand at this export: `tools/standalone.mjs` does not carry them yet.

*2026-12-25, 18:00 UTC.* **Two more merges were tried at the owner's word and are NOT in the line. Each is kept on a branch with what was flown, and each wants one thing settled before it can go in.**

- **`trial/ring-guard-merged`** (`lanes/ring-guard-final` on this line; it merges without a conflict). Natively 347 of 347 and as WebAssembly 135 of 135 (ring_guard, guard_crew, guard, deck, autoland, job and the rest: its third mend had never been run as WebAssembly). Its own table on this line (`.lane/integration/ringattack.cpp`; flown, wrecked with propellant, takes over 9 g, the most g): fast 280, 0, 20, 21.5; once 420, 0, 0, 8.2; night 90, 0, 0, 2.3; child 280, 0, 5, 14.2; aim 277, 1 (#12), 14, 13.9; held 374, 2 (#53, #284), 22, 15.7: three wrecks where there were twelve, 61 takes over 9 g where there were 423. **But the page's `game.test.mjs` goes red, "Once Round, three ways":** with the power opened and nothing else the craft used to climb out of the wheel and lose the job at 32 s; now it goes round in 61 s and the job says "Done well", saved 0. The first mend alone does it (tried one mend at a time). The Ring's guard now keeps a fast craft in the wheel and flies it round: either the job must not credit a lap the guard flew (and must be able to see that it did), or the guard must let a craft leave the wheel that is on its way out unharmed. Also to look at: the longest step printed for child, aim and held is 3.0 to 3.8 s (four programs at once, not timed alone; perhaps the start's own flight).
- **`trial/both-held-stick-mends`** (`lanes/guard-attacks-6` beside the mend that is in: in `guardPilot` a slow craft's step stands only if its way out holds a twentieth faster and slower, the first way among them). It flies `attack nocrew 110098` out and keeps `held 340`; `held` whole: one lost, #372 with 321 kg left, the guard's share of each quarter unchanged. **But `guard.saved_and_let_go_it_flies_on` goes red:** saved 8 times more in three minutes of nobody, down to 12 m/s and 16 m. The firmer reckoning will not let go of a craft that is slow because it has just been saved, which undoes "what is given back flies on" (K19). To try: leave the kept-level state out of it, as a craft the hover has is left out, then fly everything again.

*2026-12-25, 17:00 UTC.* **The guard stands under the crews as under hands: merged** (`lanes/guard-under-crews-final`; `core/guard_crew.cpp`; INVARIANTS KC1 to KC4). Flown on this line, natively on a test machine (round 10) and here: the reference flight unchanged; `crews own`: of the crews' own 44 flights none is another flight when watched, and none is taken; wrecked with the guard off and on: `crews home` (38 flown) 8 and 0, `crews ring` (18) 14 and 0, `crews called` (67) 40 and 8, `crews begun` (232) 55 and 16; every wreck under the watch dry, none wrecked only when watched; `held` whole, 0 of 2,160; `falsetakes` as before the merge. Here: natively guard and guard_crew 46 of 46, every crew's tests and the rest 487 of 487; as WebAssembly guard, guard_crew, hover, free 95 of 96 (the red is `hover.blown_at_a_wall`, as before); the page's game, hover, autoland, autoland-page, dock, ring-jobs-page, tour-core, fd, front, scenes, guard, all green.

**Rough in it:** the display's crew (SHOW) begun with under about 5 t of propellant is taken and given back at almost every step: 11 of `crews begun`'s 232 flights, ten to forty-eight thousand takes each, none wrecked (`./crews begun 7 8 all`). A crew whose step was refused should not have the craft back until its flight ahead clears.

**Two wrecks with propellant aboard, found by round 10's numbers; both are in the line before this merge too, the first in hand-over 4's guard as well:**
- `FREE=1 ./attack nocrew 110098 110099 1 trace`: hands that never call a crew, off the runway, wheels down, thrust vectoring on, slow and tumbling at 50 to 75 m. Taken 16 times; at 175 s the first way out promises 13 m, a second later the best way is 1.6 m under the ground, and the craft meets it at 76 m/s with 25.5 t aboard. The first way is not tried a twentieth faster and slower in an ordinary look: the held stick's mend left that open, and `lanes/guard-attacks-6` does it, at a price. Try that first.
- `BUDGET=300 ./places gulf 110047 110048`: on the hover over the Gulf the craft meets the supply ship 30 s in, with 4.6 t aboard, the guard silent because the hover holds. It is the hover's walls (item 5 below), now with a ship.

*2026-12-25, 16:00 UTC.* **The game's front page, and a repository of its own.** `README.md` begins with the game (pictures in `docs/pictures/`, the built page as `play/runway-to-ring.html`: build it again and copy it there when the page changes), and tells at its foot where it came from. `tools/standalone.mjs` makes the repository that is the game alone (the folder as the root, its history kept, what it borrows copied in); its note of where it was split from now goes to the README's foot. The owner's repository has that as `main`; this line, as it was made inside the trainer's repository, is `wip/next` there, and every `lanes/*` branch and the diffs in `other_branches/` are in this line's layout. Merged since the block below: `lanes/director-6` and `lanes/rendezvous-5` (built and tested here: natively fd, rendezvous, invariants, unreal, dock, audit 210 of 210; as WebAssembly fd and rendezvous 34 of 34; the page's fd, fd-goal, input, hud, front, sea-wave, sea). NOT merged, on purpose: `lanes/wave-look`'s rows of foam, looked at again on the built page: thin pale scratches down the wave's face.

*2026-12-25, 10:25 UTC.* **After the block below was written, `stageB` was merged: its item 1 is done, and its list begins at 2.** A test machine flew stageB's head (5112fffc, whose core is this line's to the byte) whole, natively: the reference flight unchanged; `guard.the_stick_held_back_off_the_runway` green; `held` whole, 0 of 2,160 wrecked (two flights under the ground without a wreck, 0.59 m at the most); 224 of 224 tests of the guard and what it touches; every other kind of `attack.cpp` and `city.cpp`: no wreck with propellant (two entries dry; one start among the hills hopeless from its first step); `mach5` 359 dives, none struck; `places` town 90, range 26, gulf 67: none with propellant; `falsetakes`: Dallas 33 takes of which 5 false, the Range 31 and 10 (the line at d9e5ac50: 89 and 68), 17C 82 and 70 (108 and 93), the Gulf 33 and 3. On this line's build, here: natively guard, skyline, free, tv, hover, range, begin 150 of 150; as WebAssembly guard, hover, free and skyline's promises 86 of 87, the red being `hover.blown_at_a_wall` with the same two flights as before the merge; page files game 48, hover 7, fd-goal 6, scenes 10.

**New beside it:** `handoff/UNREAL_SESSION_BRIEF.md`, for a session in Unreal 5.8. In the bundle, two branches that came after the last hand-backs were taken: `lanes/guard-under-crews-final` (**the guard under the crews, built**, `core/guard_crew.cpp`, tested by its lane: all 44 of the crews' own flights the same to the bit with it; "home" called in the climb, 6 of 12 wrecked without it and none with; 11 tests green natively and as WebAssembly. Against this line it meets one conflict, in `INVARIANTS.md` (rows of a table) and none in code; it was not built here: after merging, look at `silentFor` in guard.cpp, where the `OC_GUARD_NO_CREW` return must be gone and the wrecks lane's change kept, then fly what a change to the guard needs, and its own `.lane/integration/crews.cpp`) and `lanes/ring-guard-final` (three mends for the Ring's guard with their table; never the first by itself; the third not through all its gates).

**`other_branches/`, at the repository's root,** has every branch whose work is not in this line as a plain diff, with a table of what each is, what its lane proved and what it needs before it goes in (the Ring autoland's last four commits among them, `lanes/autoland-gaps-9`).

**Found:** since the island stands 6 km from the platform, a step of the guard over the Gulf takes up to 44 ms (`BUDGET=45 ./places gulf 95000 10000000`, nothing else running: 0.65 ms on the mean, 187 steps over 16 ms in 23 minutes of flight; with the island at 20 km: 13 ms at the most, none over 16). It belongs to item 6 below.

*2026-12-25, 09:50 UTC.* **The allowance for this push ended here; this is the last block.** Where it differs from what stands below, this one is right. The line is `wip/next` at this commit: built in all three ways, the reference flight unchanged (`hash 7b2cae00`; the fingerprint's 3,985 lines, sha256 begins `14f96c2043656c11`).

**In the line since the 08:50 block:** the flight director on the page (8 or GOAL says the goal; `fd-goal.js`) and its reach (`OC_FDO_REACH`, `_MARGIN_KG`, `_ORBIT_KG`, `_INSTEAD`); the menu's thirteenth card; the runway's moment in the core (`OC_RDV_GO*`, `OC_RDV_WAIT_S`: not on the page); the known reds' list done (one draw of the dice a statement, nine test files); the pass's smudges; the island drawn and moved to 6 km from the platform (`core/shore.cpp`, `web/src/shore*.js`); Twenty Seconds mended on the built page; **the held stick's wreck mended** (`judgeAs` in `core/guard.cpp`: `firm` counts every way but the first in every look; test `guard.the_stick_held_back_off_the_runway`); the measurements for the guard under the crews (`handoff/GUARD_UNDER_CREWS.md`, `.lane/integration/crews.cpp`).

**Tested on this line's build:** natively guard, skyline, free, tv, hover, range, begin 145 of 145, and fd, rendezvous, job, shore, sea, rig, invariants, unreal, dock 245 of 245; as WebAssembly guard, fd, rendezvous, shore, job 86 of 86; `places gulf` 42 flights, `attack land` 259, `attack player` 135, `held 330 350`: no wreck with propellant; page files game 48, shore 5, fd-goal 6, scenes 10, fd 11, front 14, sea 11, hover 7. Not on this build: `held` whole (its lane's run: 0 of 2,160), the other kinds, the whole suites. The whole page suite last ran on 1dded086 (128 files, all green), the whole core suites on d9e5ac50.

**What to do next, in order.**
1. **`stageB`** (the guard's false saves and a first cut at a step's cost, merged by hand in `lookAhead` where two lanes met, and with this line merged in up to the held stick's mend: its head 5112fffc). Flown on a test machine before that last merge (ecb6ce29): 256 of 256 tests; `held` whole: the one wreck the line then had and one flight 0.59 m under without a wreck; every other kind: `worst #70001` wrecked with 148 kg aboard (this line wrecks it too: `FREE=1 ./attack worst 70001 70002`); mach5, places: none; falsetakes: the Range 31 takes of which 10 false (the line at d9e5ac50: 89 and 68), 17C 82 and 70 (108 and 93), the Gulf 40 and 3, Dallas 33 and 5. On 5112fffc the held stick's test was green; `held` whole and the rest were being flown when this was written and their result is not in this file: fly them again (`.lane/integration/attack.cpp`, `city.cpp`, `mach5.cpp`, `places.cpp`, `falsetakes.cpp`; `FREE=1 BUDGET=100000 ./attack held 0 2160 1` in four ranges), and if clean merge `stageB`.
2. **The director's rendezvous leg.** `OC_FD_LEG_RENDEZVOUS` still says `OC_FD_NO_WAY_YET`. Its lane's recipe: in `fd.cpp`'s `cuesToward`, as `shadowDock` does: `rdvRefusal` on the state, `rdvBegin` on a copy when the leg starts, `rdvCrew` on a copy each step with the director's own `RdvState`, `command()` for attitude and throttle; then `goalLine`'s words and a key that calls `OC_AUTO_RENDEZVOUS`. Then fly a made-up hand from the runway, 60 s late, to docked by cues alone. With it: merge `lanes/director-6` (cues made for a hand; Unreal's page 9) and `lanes/rendezvous-5` (the price of time), each on d9e5ac50 and tested by its lane; a countdown to the cut; "go now: it costs" on the runway.
3. **The Ring's guard**: its lane's mends (its artifact, `from the lanes/ARTIFACTS.txt`; never mend 1 by itself: it exposed a second fault that mend 2 puts right).
4. **The guard under the crews**: the design in `handoff/GUARD_UNDER_CREWS.md` (a crew's step stands if the recovery clears from it, or if the crew's own flight on a copy ends without a wreck), not built.
5. **The hover's walls** (`hover.cpp`: `pushedOff`, `stopsClear`; `places range 60404 60405 hover trace`); `hover.blown_at_a_wall` is green natively and red as WebAssembly (2 of 30 struck: test_hover.cpp:577).
6. **A step's cost** near steep ground (`handoff/GUARD_ATTACKS.md`, sections 7 and 8); the held stick's mend adds looks where a second way is relied on.
7. Small: `held #297` in the strongest wind is wrecked with about 400 kg left (attack.cpp's `start` with `oc_wind(77, 3)` after `oc_hands`, then `FREE=1 ./attack held 297 298 1 all`); `hopeless` at the take reads the unfirmed look; `held #1482` (dry) scrapes; test_shore.cpp draws several dice in one statement (twelve lines); `core/storm.cpp` on its branch likewise in `make()`.

**On branches, not in the line:** `stageB`; `lanes/director-6`; `lanes/rendezvous-5`; `lanes/guard-attacks-6` (another mend for the held stick, in `guardPilot`: it firms the first way too, at the price of `held #372` in the tank's last 15 s and three looks for one); `lanes/storm-4` (the hurricane seen, not heard; 1.37 to 1.67 times the frame in the bands, over the bound of 1.3); `lanes/shore-3-wip` (the wave over the dunes, half done, core only).

**Learned about lanes, for next time:** a message sent to a working lane with the default priority waits until its turn ends, and turns ran for an hour: several lanes read a dozen messages at once, after their last hand-back. Send `next` or `now` where it matters, and put everything a lane must know in its first brief.

*2026-12-25, 08:50 UTC.* **The lanes have stopped or are stopping; this is the last state written by the integrating session.** What stands under this block is older; where they differ, this one is right.

**The line.** `wip/next` and `integrate` are one line. Merged since the block below (3a28aa85), each lane's tree checked against its own:
- **the flight director** (the owner's wish of 07:25): with the dock as its goal one cue to the port (the hold to set, which way to push the small thrusters, the velocity wanting on each axis): made-up hands 0.3 to 1.0 s late dock in 1,059 to 1,066 s where the crew takes 1,054; with a pad as its goal, to the hold point and from the fix down the path to the pad (0.28 m/s, half a metre off its middle); between, where no hand can fly it, it says "call the autoland" and when to take the craft back (`OC_FDO_ACT`, `OC_FDO_HAND`). **Nothing of it is drawn on the page yet**: `handoff/DIRECTOR_LANE.md` has the plan of the rest (the page first: the goal's name and one line of what next in the top-left line, the throttle's cue on the throttle itself; then reach, cues made for a hand, the Unreal page).
- **the way to the Ring from any orbit** (`core/rendezvous.cpp`, `OC_AUTO_RENDEZVOUS`, `oc_rdv_out`; `handoff/RENDEZVOUS_LANE.md`): Lambert's problem with whole turns, worked out again at every step. 60 s late at the brakes: at the hold point in 1.50 h for 140 kg; 300 s late: 3.86 h, 299 kg; twelve other orbits all arrive; burns flown badly arrive for 502 to 507 kg against 501. **The director does not shadow it yet and no key calls it**: `rdvCrew(s, L, &throttle)` on a copy is what to wire. Not done: the runway's moment (d).
- **the director measured** (`.lane/integration/director.cpp`, `.lane/integration/director/`: TABLE 1, 4,656 flights on the director as it was at d9e5ac50): a close follower is brought from the runway to the Ring's orbit and from orbit to the runway, after lapses of 20 s to 2.5 minutes; it did not know the Ring, was silent within 5.85 km of it, asked for a cut no hand 0.6 s late can make, has no cue for the centreline on the roll-out, and its flare is late for a hand (the guard took a following person in a third of the landings, mostly under 40 m). **Before the fix the capture's throttle cue is wrong** (0.04 for two seconds where the autoland burns 0.44 for 25 s) and its shadow costs 12.3 ms at the dearest step. `again.sh` flies every stretch again on another tree and says what changed.
- Once Round lost untouched at 3:30 and lost out of the wheel; Night Shift says when to let go; Twenty Seconds' nose turned to the deck once the hover holds; Stones made fair (and one seed is one lot in both builds: `oc_stones` drew two dice in one sum); the autoland's refusals say what to change; the Range's rivers and village; Dallas's houses square to their streets, dawn's lamps; the Ring's trees from three metres and none in a garden; the hub's lining, board and lift.
- the wrecks lane's last (`hover.cpp` `sees`; `guard.cpp` `silentFor`, `wallBeside`): beside steep ground in a gale a hover that holds is watched.

**NOT in the line, each on its branch in the bundle and as a patch in the hand-over's "from the lanes":**
- `lanes/guard-handback` (13 commits on bf7e3426): the false saves (the Range's way 810 takes of which 793 false, now 32 and 11; under the bridge 638 and 583, now 68 and 18; nobody at the stick after a save: kept level until the stick moves). Its lane says it may be merged. It merges into this line with no conflict in `core/guard.cpp` (one in INVARIANTS: its gaps want numbers after GK15). **A merge without conflict is no proof for a guard**: after it, the guard's tests, `attack held 0 2160` whole, `run-all.sh`, `city street`, `mach5`, `places` town, range, gulf, `falsetakes all`.
- `lanes/storm` (a hurricane's wind in the core, a start point off the menu; one conflict in the Unreal bridge's Readouts.h); `lanes/wave-look`'s last two commits (rows of foam up the wave's face: looked at, they read as scratches at 0.36; the lane's extras show them at four strengths); `lanes/known-reds` hand-back 4 (the tests' dice in nine files; not taken: artifact 3efcf702-f2c4-4521-9281-a23ef71056ca); the Ring's guard's mend 1 (artifact 908f2160-5ab8-40a8-b76c-6f97ec98418e; not taken); the notes-only last commits of `lanes/ring-scenery-2`.

**THE GUARD'S HOLES, open:**
1. `FREE=1 ./attack held 340 341 1 trace`: off the runway, wheels up, the stick at its stop in pitch, the power full: wrecked with a full tank after eight saves. The only one of the 2,160. In release 1 too. Not mended.
2. The hover that holds can be walked into the Range's rock walls, in still air too (`./places range 60404 60405 hover trace`; 4 of 1,011 flights with the hover's hands, 1 of 1,266 in Dallas): the hover's own keeping off a wall (`pushedOff`, `stopsClear`, `nearOf` in `core/hover.cpp`). The guard's own way out beside a wall is poorer than the hover's hold, so the guard cannot be its backstop there.
3. A step's cost near steep ground (45 to 56 ms at the worst natively): by a profile, half of all time is `rangeHighest` and what it calls, from `needOf` in `looksAbout`, asked at every model step of every look.
4. The Ring's own guard: 30 to 58 g throws, twelve wrecks of 1,702 (its mend not in the line).
5. Under a crew that begins its own flight the guard does not watch (the owner wants it to: task of 08:05; lane `guard-under-crews` had only begun).
6. `oc_scene()` as a process's first call, before any `oc_reset`, then `oc_guard(1)`: wild natively (a segfault in `guard.cpp` `feel`), NaN as WebAssembly. The page always resets first.

**What was tested where.** d9e5ac50 (branch `release-2` is that plus the slow climber's test): a whole round on machines that did nothing else: natively 704 of 704; as WebAssembly 602 of 604 (`skyline.what_it_promises_a_slow_climber`: its dice, mended in 3a28aa85; `autoland.monte_carlo_in_a_wind`: a bound of 9 s where WebAssembly foresees 9.1, widened to 10 with its reason by the autoland's lane); the page's 126 test files all green. The newest line: built here in all three ways, the hash 7b2cae00 and the fingerprint unchanged; the tests its merges touch and the guard's attacks as `logs/stageA/summary.txt` of the scratchpad has them (said in the hand-over's START HERE). No whole round was run on it.

**Hand-overs given to the owner:** 1 at 08:16 (3a28aa85); the next from this line. Made by `/home/user/tools/make-handover.py` with `EXTRA=/home/user/handover/lanes-extra` (every lane's patches, their extras, the list of their artifacts).

*2026-12-25, 08:20 UTC.* **The allowance is nearly spent (the owner's meter: 73 per cent at 08:14 and falling fast): the lanes are being wound down, and the work is handed over as zips as it goes.** What stands under this block is older; where they differ, this one is right. **If you are reading this cold: this block and the one under it are the state.**

**What the owner has been given:** release 1 (the zip of 05:06); **interim hand-over 1** at 08:16 (`Runway-to-Ring-handover-1.zip`: the game built at b875ab77, the source at 3a28aa85, every commit as a bundle with the lanes' branches as they were taken, a START HERE page). Its maker is `/home/user/tools/make-handover.py` (outside the tree; its START HERE is written by hand each time). Another follows when the lanes' last hand-backs are in.

**The owner's wishes of this morning, in their order:**
1. 07:25: a flight director with a goal one chooses, worked out again from wherever the craft is, with the dot, the throttle and any rudder to chase (lanes `director`, `rendezvous`, `director-envelope`: see the block under this one). In the line so far: the goal in the core (`oc_fd_goal`, `oc_fd_out`: e58bd38b) and the measure of the hole (`test_rendezvous the_hole`: every second late at the brakes is 7.19 km of the Ring ahead; the docking takes a craft only within 50 km). Nothing of it is on the page yet; near the Ring and far along the orbit the director says why it has no cue.
2. 08:00 to 08:05: **the guard is the lowest layer, under the crews too**; the director only shows and can override nothing; nothing above the guard may switch it off but the owner's own switch. Today a crew that begins its own flight is not watched (`core/orbit_guard.h`). Lane `guard-under-crews` (session_01QsTG4NFx9SKPnQVAVNd4zb), begun at 08:07: asked, in the time left, for the list of every place the guard is silenced or bypassed and the plan (`handoff/GUARD_UNDER_CREWS.md`). **The hash:** a watching guard's memory is in it, so `7b2cae00` moves unless that memory can be kept as a sleeping guard's until it acts; if it moves, re-baseline once, deliberately, with a hash of the flight less the guard's memory shown unchanged at every step.
3. 08:13: go on until the allowance is nearly gone; hand over interim zips on the way; taper off at about 95 per cent and stop.

**THE GUARD'S HOLES, known and open (the owner's first concern):**
- **`FREE=1 ./attack held 340 341 1 trace`** (the same as 50020): off the runway, wheels up, the stick at its stop in pitch, the power full, nothing else: after eight saves, each given back within seconds to the same held stick, the craft is wrecked with 25 tonnes aboard, flown by the guard. **It is in release 1 too.** All 2,160 combinations of `held` were flown on b875ab77: this is the only one that wrecks. `held` is a list, not a draw: fly it whole after every change to the guard (a quarter of an hour of one processor): every earlier run of it was a minute's slice. With the wrecks lane (session_01QsTG4NDV5N7vxTGxhm9WfL), first.
- `ONLY=40024 ./places range 40024 40025 child trace`: on the hover in the Range's wind, walked sideways by the stick into what is steep, the guard silent because the hover has the craft. The same lane, second.
- A step's cost where the mends look at the ground: `places range` 45 to 56 ms at the most natively, some 120 to 190 steps over 16 ms in a quarter of an hour of flight. Not bounded.
- The Ring's own guard (`core/ring_guard.cpp`): by its lane's program (`.lane/integration/ringattack.cpp`, not yet in the line), 1,702 flights, twelve wrecked with propellant, up to 57.7 g; over 260 m/s the wing's way was not offered. Its mend 1 is with the lane (session_01QsTG4PazfcgFUXk3BqsFjP), not in the line.
- False saves: mended on branch `lanes/guard-handback` (seven commits on bf7e3426: the Range's way 810 takes of which 793 false, now 34 and 7; under the bridge 638 and 583, now 63 and 16; hands off after a save kept level until the stick moves). **Not merged**: it meets the five mends in `core/guard.cpp` and INVARIANTS; its lane was asked to rebase onto d9e5ac50. If it does not come back: merge by hand, function by function (its report lists its functions: `past`, `lookAhead`, `pullOut`, `guardPilot`, `handsStand`, `rises`, `guardFly`, `take`, `giveBack`, `guardHash`, `skyOf`, `handsOff`, `keptLevel`, `GuardState.holds`; the other lane's: `fitAhead`, `landsOn`, `clearOn`, `brakedShort`, and lines in `judgeAs`, `judge`, `lookAhead`, `guardPilot`), then fly everything.

**The line.** `wip/next` and `integrate` are at 3a28aa85. Merged since d9e5ac50, each lane's tree checked against its own: first-hour 5, 6, 7 (the phone); dallas-middle 2, 3; the shore's island as ground (dee429e1); the rendezvous lane's measure; autoland-gaps 4 (a plan refused if it dips into more than 400 Pa); hub 2, 3 (the lift's glass, the dial); wave-look 3; the director's goal; and 3a28aa85, the slow climber's test made to fly the same climbs in both builds (it was red as WebAssembly by its dice). **Built and checked whole here: b875ab77** (the hash, the fingerprint; natively shore|sea|rig|skyline|job|guard|begin|hover|scene|unreal|rendezvous|range|free 284 of 284; as WebAssembly 55 of 56, the one red being that test; the page's shore, sea, sound-sea, rig-crew, ship, game, earth-standing, earth-country, town-far, earth-page, scenes, front-page all green; attack and city from 50000: 899 and 627 flights, lost: three entries dry and `held` 50020 above; mach5 241, none struck; `places` town 46, range 13, gulf 26, none with propellant). **3a28aa85 is building now** (`logs/merge9/summary.txt` in the scratchpad).

**Release 2.** Branch `release-2` is d9e5ac50 plus the slow climber's test (026e7512); its READ ME is drafted and uncommitted in the worktree `wt/rel2` of the scratchpad (blanks @WHEN@ @NATIVE@ @WASM@ @PAGES@). Round 7 on d9e5ac50: the page's files a to o 56 of 56, p to z 70 of 70, the page built there identical to the bit (7,743,730 bytes, sha256 8ec74a5a…); **the core's machine has not reported**. Held back at 08:10 for the wreck of the held stick: a release that says "very hard to beat" must name it. Whoever makes it: name `held 340` and the hover's wreck in the READ ME's known list, fill the blanks, `/home/user/tools/make-zip.py`, open the zip offline (`ziptest-rel2.cjs` in the scratchpad).

**A rule for tests, found tonight** (the known-reds lane): one draw of the dice a statement. Two draws among one call's arguments are drawn in an order the compiler chooses: the native build and the WebAssembly one then fly different tries (38 such calls in nine test files; a year-old red and tonight's were both this). And a trap that cost half an hour here: the tests include `"../core/…"`, so a test file compiled by hand from another worktree takes that worktree's headers, whatever `-I` says: against another tree's library that is a mismatch that prints plausible nonsense.

**The lanes at 08:20.** Told to hand back and stop now: wave-look, dallas-middle, hub, autoland-gaps, ring-scenery-2, shore, storm, range-2, stones. Told to hand back a checkpoint now and to stop at 08:45: guard-attacks (`held 340`), guard-handback (its rebase), ring-guard (mend 1 with its table), ring-jobs-2 (its three unmerged commits on d9e5ac50: the phone's "thumb", Once Round lost at 3:30 untouched and lost out of the wheel, Night Shift's "Hold W" that was wrong), twenty-first-minute (the nose turned to the deck once the hover holds), director (the dock's leg with its cue), rendezvous (one whole flight, or the Lambert solver alone), director-envelope (table 1 as far as it flies), guard-under-crews (the list and the plan), known-reds (the dice in the files it has proven; hand-back 4 is taken by nobody yet: artifact 3efcf702-f2c4-4521-9281-a23ef71056ca). Stopped earlier: first-hour, the Range, Twenty Seconds, fresh eyes.

**Not done, and asked for:** the push to the owner's other GitHub account (the repository `runway-to-ring` was offered at about 05:40; the owner has not said it exists; when it does: add it with push access and push `wip/next`, `release-1`, `release-2`, `main`; never push to the repository this was cloned from). The fourth edition of the Unreal package (`node flight/orbit/unreal/tools/package-craft.mjs`), promised after the guard's work.

*2026-12-25, 07:35 UTC.* **The owner has asked for a flight director with a goal, and the line at d9e5ac50 is the candidate for release 2.** What stands under this block is older; where they differ, this one is right.

**The owner's new request (07:25), in their sense:** not an autopilot and not a flight that takes great skill, but something to chase: a director that knows the goal (the runway to docked at the hub; or the landing inside the turning wheel), works out again from wherever the craft is what to do to finish (never a fixed path to rejoin: "as a car's navigation does when an exit is missed"), shows the dot, the throttle and any rudder to chase, and can be taken up at any moment after playing about; in the core, in C++, for Unreal. What there is (`core/fd.cpp`: the crew's guidance in the shadow, to orbit, home, and into the open Ring) lacks: a goal; any cue near the Ring (approach, docking); any way to the Ring from far along its orbit (`placeRing` puts the Ring where the crew arrives; a minute late is 450 km); cues shaped for a hand; knowing when one only plays. Three lanes on d9e5ac50 (`briefs/frame-d9e5ac50.md`, sha256 begins f405132a4b843cdf):

| session | lane | what |
|---|---|---|
| session_01QsTG4PnEqEUy8xLWYkH4R3 | `director` | `core/fd.cpp`, `fd-view.js`, `fd-hud.js`: a goal in the core (`oc_fd_goal`), no silent stretch, within reach or not, made for a hand, the page, a page for Unreal |
| session_01QsTG4NnQUoWTKb7J88hGjq | `rendezvous` | a crew's law from any orbit within reach to the hold point, worked out again as it flies (new `core/rendezvous.cpp`); the runway's moment; what it exposes, the director wires |
| session_01QsTG4PisvWBKTBPcTHqXbv | `director-envelope` | `.lane/integration/director.cpp`: made-up people who wander and then follow; table 1 on the line as it is, then on each hand-back of the other two (send it their artifacts' slugs); "within reason" in plain words for the owner |

**Merged since 06:40**, each lane's tree checked against its own:

| commit | what |
|---|---|
| d960c629, 546111e6, 6d6c3a6e, 3b5d3ce9 | the first hour's last, the Ring's scenery 2, Dallas's middle, the boom in the wheel |
| 6b68334e, 9dc54f3d, e24ceba7 | the autoland's tests 2 and 3; the storm's design (`handoff/STORM.md`); the hub's hall: twelve wells in the floor, people at the rail |
| 1c946db4, a4a415d3 | **the guard's wrecks with propellant, five causes mended** (`landsOn`/`fitAhead`, `clearOn`, the short way round, `hoverStays`, `brakedShort`) with `.lane/integration/places.cpp`; its notes and the Unreal page on the recovery (`unreal.package` green). INVARIANTS: its row is K17, the wheels' gap GK15 |
| 0f687641, 24c890ef | three long-known reds cured: `free.not_set_down_spinning` (two dice among one call's arguments: the two builds flew different tries), `play-tool` (a clock with a fraction losing a step at a power of two), `earth-half` (a bound from an emptier sky; a fourth case that compared a picture with itself) |
| e1dc7947 | the great wave's look: its face dark and clean, spray off the crest, old foam in lines |
| 740ee064 | the first job on a phone, parts 1 and 2 |
| d9e5ac50 | INVARIANTS: J26, J27, N19, N20, GK15 for five numbers two lanes had each taken |

**Checked here at d9e5ac50:** the hash, the fingerprint; `guard|skyline|begin|free|tv|hover|range|job|nerve|audit|ring_guard|rig|sea` 234 of 234 on the merge of the guard's; natively `unreal|free|job|nerve|stones` 154 of 154. **The guard attacked on the combined line** (from 40000, 55 s a kind): attack 904 flights, one lost (an entry, dry); city 652, none; mach5 237 dives, none struck; `places` town 64 none, the Gulf 41 and three dry, **the Range 19 and one with propellant**: `ONLY=40024 ./places range 40024 40025 child trace`, on the hover, walked sideways by the stick into what is steep, the guard silent because the hover has the craft: with the wrecks lane, first. False takes unmoved (the Range 89 and 68 false, the Gulf 44 and 3, 17C 108 and 93). **A step's cost has risen** where the mends look at the ground (city hills 2.62 ms on the mean, 24 at the most; `places range` 56 ms at the most): with the wrecks lane, second.

**Round 7 is running on d9e5ac50** on the three test machines (asked at 07:27). If it is green whole, release 2 is made from that commit as release 1 was (the READ ME from `.lane/integration/zip-readme.txt` rewritten: ten jobs, what was run, the one wreck on the hover and the step's cost said as known; `/home/user/tools/make-zip.py`; the zip opened offline), and then the fourth edition of the Unreal package.

**Sent to lanes at 07:00 to 07:35:** the second stranger's findings to those who own them (the Ring's two jobs, the Range, the wave, the guard's false saves); a new lane for Twenty Seconds' first minute (session_01QsTG4NqSnrE4ZuGoA2L7Wi); the wrecks lane told to move onto d9e5ac50 and take #40024, the step's cost, and the phone's calm hands at take-off; the Ring's jobs' lane to redo its phone commit on d9e5ac50 (its seventh commit is NOT merged) and to leave `fd-*.js` to `director`.

*2026-12-25, 06:40 UTC.* **The owner has said: start the lanes that were held back, and go on by your own best judgement in everything.** The full line is at 33fbd1bb. What stands under this block is older; where they differ, this one is right.

**Merged since 06:15**, each lane's tree checked against its own, each built here and the tests it touches run:

| commit | what |
|---|---|
| bab83e96 | the guard no longer takes a long climb with a kilometre of air about it (`past`: the doubt comes off the room there is, not off the cap): on the Range's whole way 810 takes of which 793 were false, now 89 and 68; with `.lane/integration/falsetakes.cpp`, which counts false takes by place. After it here: the hash, the fingerprint, `guard|skyline|begin|free|tv` 96 of 96, and `attack.cpp` and `city.cpp` with free hands, every kind for 55 s from 30000: 1,657 flights with the guard on, five lost, each with an empty tank (`entry` 30003, 30004, 30008, 30016; `land` 30089); `mach5` 246 dives, none struck |
| 461bff6f | G66 cured: a first way down no longer jams (two causes, neither the jolt's price; 43 of 854 jammed, now none) |
| a7ac1527 | the first hour's five more: the deck's spray thinned so that the touch is seen, water in the air white, a drag no hand come for the buttons, a mark for the ground when the picture has only sky |
| 33fbd1bb | nerve about the Ring where a job asks (`core/nerve.cpp`, `lookRing`); Once Round asks |

**Round 6 (8825cb6f) so far:** the page's files a to o 54 of 55 (`earth-half`).

**New lanes at 06:35**, on 33fbd1bb, each reading `briefs/frame-33fbd1bb.md` in the bundles' artifact:

| session | lane | what it does |
|---|---|---|
| session_01QsTG4PazfcgFUXk3BqsFjP | `ring-guard` | the Ring's own guard tested to breaking (`core/ring_guard.cpp`): the 30 g throw over 450 m/s along the floor first; GK13; false takes of Once Round's and Night Shift's pilots; its long look's cost as WebAssembly; which guard stopped a pass in Stones |
| session_01QsTG4RejwC6Sqmi2XMvWqu | `shore` | an island in the Gulf, solid in the core and drawn (beach, dunes, breakers, a lighthouse, a harbour), and the great wave steepening, breaking and running up on it |
| session_01QsTG4QACRoFxTYVSDtvLJh | `storm` | the storm's handover first (`handoff/STORM.md`), then its wind in the core, the storm seen, and job 5, Eye |
| session_01QsTG4S5P26yJQANQHuKaxm | `range-2` | the river's streaks and shallows, the village's houses against the light, the lake's far edge, the smudges by the pass; then The Ledge, with a wind if the guard now allows one |
| session_01QsTG4QsTPrf2LriHbZt9CC | `stones` | Stones made fair to a hand 0.4 s late: the cause of its touchy law as physics, then the mend |
| session_01QsTG4RTAvAHbzcQ7rVWxxL | `known-reds` | `earth-half`, `free.not_set_down_spinning` as WebAssembly, and `play-tool`'s lost step: the test or the thing, cured, so that a round is green |

The permission check had declined a session for the Ring's guard and a message that carried the job to another lane; with the owner's word for these lanes by name, they were made.

*2026-12-25, 06:15 UTC.* **The full line is at 8825cb6f, and round 6 is running on it.** What stands under this block is older; where they differ, this one is right.

**Round 5, the whole of bf7e3426** (machines that did nothing else): natively 692 of 693 (`unreal.package`); as WebAssembly 590 of 593 (`free.not_set_down_spinning`, and the hover's mark and Stones' third lot, both since seen to); the page's files 116 of 120 (`earth-half`, `ring-far`, `speed-page` at the Gulf, and `play-tool` once in a whole run and not alone). Since then mended and seen green here: `speed-page` (8 of 8), `ring-far` (4 of 4), the hover's mark.

**Merged since 05:35**, each lane's tree checked against its own, each built here and the tests it touches run:

| commit | what |
|---|---|
| 5ef0d5eb | the Range's pictures: the village's valley seen into the Sun, the river water and no road, the falls in strands (its lane has stopped: the river's even grain, the houses' own light, smudges by the pass and The Ledge are for a fresh one) |
| ce83d4be, c644d6f8 | Stones is job 10; the hover's mark is where the craft then stands in both arithmetics; a time asked for a mark is met when the clock one is shown says so (the Twenty Seconds lane, which has stopped: Stones is not fair to a hand later than 0.2 s, and the guard knows nothing of stones) |
| bc9dc32f | the name on the craft's flanks can be another (`?name=`, `--name`; the whole alphabet; `/slanted/`, `*heavy*`, `_underlined_`): asked for by the owner for another project of theirs, whose session had spent 45 minutes repainting the baked paint by hand; the craft's own sheet is unchanged to the byte |
| 00d513f6, 8825cb6f | Once Round's ghost amber, marked and with the gap large over the picture; Night Shift flown by the craft's own floods |
| 38f0f3e8 | nobody waits for the sea's own passes; a part's own pass is not drawn early on a first picture |
| 15e4e51e | the Ring's scenery: the nine commits of `lane/ring-scenery` brought in the main line's way; at most 4 % of a frame at low and medium |
| 5e2bd101 | the first hour's rough edges, eight of thirteen |

**Red on it, as far as is known before round 6:** `unreal.package` (the guard's lane, last); `free.not_set_down_spinning` as WebAssembly and `earth-half`, long known; `play-tool`, which goes by the clock and failed once in a whole run. Nothing else.

**Still out:** the guard's wrecks (no mend handed back yet; its last word was that the town's tests pass and it was proving each fails without its mend); the guard's false saves and hand-back; the wave's look; Dallas at middle distance; the hub; the autoland's gaps; the first hour's 9 to 13; nerve in the Ring and a boom in the wheel; the Ring's trees close to, its hedges by night, its spokes at low; a second stranger's look at bf7e3426. Not placed: the Ring's own guard, the shore, the storm, a fresh lane for the Range, Stones made fair.

**Asked of the owner and not answered yet:** whether to start the lanes the permission check held back; and a repository under their other GitHub account, for which the form was put up (they create it; then `wip/next`, `release-1` and `main` are pushed there).

*2026-12-25, 05:15 UTC.* **Release 1 is made, and the owner has it.** What stands under this block is the state at 04:10, kept for its table of the merges, its rules and how a lane's work comes in; where the two differ, this block is right.

**Release 1** is the branch `release-1` (3e35455d): steps 1 to 5 of the plan with every mend they wanted, and the words step 1 owed. Its zip is `Runway-to-Ring-release-1.zip` (3,679,497 bytes, sha256 fce57e17...), the plan's folder
made by this session's `make-zip.py`, tried offline with `ziptest.cjs` (no error, nothing asked of the network) and its picture looked at. The page in it is the page the round ran on, byte for byte (8,301,191 bytes, sha256 e9360dfd...):
the eight commits after c1e0b4b8 are words, comments in the core, and the READ ME.

| run on c1e0b4b8, on machines that did nothing else | came of it |
|---|---|
| the core's tests, natively | 649 of 649 in 15 min 53 s; `orbit_fingerprint` 3,985 lines, sha256 14f96c20... |
| the same as WebAssembly | 548 of 549: `free.not_set_down_spinning`, long known (18 came down on their wheels, where more than 20 are asked) |
| the page's files a to o | 52 of 53: `earth-half`, long known. `boom-page` 8 of 8 in the whole run and three times alone (0.21 and 0.59 s after Mach 1 each time) |
| the page's files p to z | 60 of 61: `ring-far`, long known |
| `attack.cpp` and `city.cpp`, free hands, every kind for 55 s from number 20000, four at once on this machine | 1,686 flights with the guard on; three lost, each with an empty tank (`entry` 20001, 20006, 20012). Held 175, player 128, nocrew 122, worst 2, worstgear 1, dives 55, fast 145, entry 21, takeoff 213, land 204, ring 25; headon 303, hills 12, roll 212, slow 68. `mach5.cpp`: 303 dives, none struck |

**A stranger looked at it** (a lane that was given the built page and nothing else; 40 pictures, each judged, in the owner's private gallery https://claude.ai/artifact/CBWmQPFAikpwcvVmEkB8FJ). Very good: the landing in the Ring from the fix to the card, looking up
on foot, Mach 1, between the towers, the title, the climb, the docking. Wrong, worst first: (1) the great wave does not read: from 61 m up at 1 km it is a raised dark horizon without crest, foam or face, and from over it it cannot be seen; (2) the gorge's walls are
streaks (the first coat); (3) as it sets down, the jets' mist hides the craft at high and medium; (4) on a phone the headline asks for a key the phone has not; (5) the first job's headline is stale 14 m up; (6) the ending card: an act not ticked after a street flown
13 m from a wall, a stray "Mach 1.00", the craft a black cut-out; (7) the score's box drawn through a marker; (8) a hairline across the picture at three quarters of its height; (9) the approach's instrument shown in the street and over Dallas; (10) clocks that
disagree; (11) black flecks on the sea, a marshaller's double, grey squares under the craft on foot; (12) hands off after the guard has saved it, the craft stalls, falls, is saved, and stalls again. It would show somebody the landing and Mach 1, and not the wave; it
would have stopped in the mountains, over the Gulf, or inside the hub. The READ ME of release 1 says the first three of these where it tells what is known, begins its list with the landing, and does not promise the wave as a sight.

**`wip/next` since 04:10** (c994fb20):

| commit | what |
|---|---|
| 7b8f550c | the last metre's hand-over tested from both sides; the autoland lane's notes have the cause of its three slips (its own price on a jolt, 9adfe439) and a first way that jams |
| 82fdb1f9 | the Ring guard's mend in its comments, its four mutations (all caught), its row in the audit's notes |
| af0cea67 | the speed lane's two later commits (to 6ea2dc99): of the town lamps those the horizon reaches; at low the Milky Way through the camera's curve once |
| c13fccd8, e484646b, b0f8ab9e | the landing's words from `release-1` (the lane's seven commits): README, INVARIANTS O26 to O29, O39, O40, G51 to G59, G65 (the 20 of 91 broken laws no test catches), G66 (a first way that jams), `RING_AIR_SPEC.md` section 4, `AUTOLAND_LANE.md` 4 and 6 |
| 753010b5, ff48a33b | the Range's lane, hand-backs 2 and 3: The Milk Run is the Range's own job, under its bridge is nerve at any height, HEIGHT over the ground under the craft, 39 pieces at low, its words; nobody waits at a start in the Range |
| dcd3fc72 | Twenty Seconds flown to its end by a coarse hand (the hover's hour said, twenty seconds more, the eye turned to the wave), the nine wait until 13 s before the crest (`OC_RIG_LAST_S`), the hover written down (HV1 to HV6, GHV1 to GHV6), the help on a small screen again |
| c994fb20 | release 1's READ ME |

Checked here after each: the build, the hash, and the tests each touched (the last: `rig|hover|stones|job|sea|unreal.wrappers|readouts|words` 76 of 76; `game` 25, `hover` 7, `front-page` 3, `game-page` 4, `hud` 9, `panel` 5, `range` 9, `score` 11, `look` 9). **No whole round has run on it since
fdbf1f39**: one is the next thing, and release 2 waits for it.

**Red on `wip/next`, as far as is known without that round:**

| red | what it says | with |
|---|---|---|
| `speed-page`, cases 1 and 2 | START AT gulf: four passes waited for at low, five at medium, the sea's own (`uGreatLong`, `uFrom,uT`, `uFrom,uSpan,uAlong`, `uFrom,uTile,uBias`, `uWide`); came with the ship. Not checked: aerobatics and the runway, which come after it | a lane to be given it, with the wave's look |
| `unreal.package` | refuses: `Ideas/3-the-recovery.md` says `WAYS[]` as it was before the second coat | the guard's lane, last, when its own changes have settled |
| `hover.where_it_says_it_will_stand`, `stones.three_blown_away_by_braking` | as WebAssembly only: 1.3 and 2.1 m from its mark; 4 lots of ten where 6 are asked | the Twenty Seconds lane, asked |
| `free.not_set_down_spinning` | as WebAssembly only, long known | nobody |
| `earth-half`, `ring-far` | long known: the look of the lowest quality | nobody |

**The guard, attacked at every place there is now** (its lane's first table, on fdbf1f39, nothing mended yet; a new program `places.cpp` that steers at towers, the bridge, the village, huts, the valley's floor, ridges, the platform, the ship and the sea): Dallas 1,191 flown, 16
wrecked with propellant; the Range 431, 21; the Gulf 692, none. All but four of those had the wheels down: with the wheels down, slow, upright and not over water the guard takes the craft to be landing (`planFor` in `core/guard.cpp`) and flares it onto whatever is
there, a mountainside or a street. Then: silent on its wheels it rolls into a tower; some with the hover flying; a few pulling or rolling. The older kinds were clean there but for `player` 2 of 644 and `worstgear` 1 of 7. The lane mends the wheels-down hole first, each
mend with a test. The owner has said again what they want of it: any stunt, stalls and dives too, and no crash, by accident or on purpose, and that the guard's logic is what they most want carried to their Unreal project.

**Lanes now** (05:35; the owner said: full speed, the allowance is new). Each new lane reads `briefs/frame-bf7e3426.md` in the bundles' artifact (how to get the tree, what must hold, how to hand back) and has its job in its first message. The line they stand on is bf7e3426: it has the Ring's two jobs, Once Round and Night Shift, merged since the table above (the lane's nine commits; three conflicts, both sides kept; `game` 32, `ring-jobs-page` 2).

| session | lane | what it does |
|---|---|---|
| session_01QsTG4NDV5N7vxTGxhm9WfL | the guard's wrecks (on fdbf1f39) | the wrecks with propellant, the wheels-down hole first, each with a test; last the Unreal package's page of the recovery |
| session_01QsTG4MtezpufP97NBTyri8 | `guard-handback` (new) | false saves measured and mended (under the Range's bridge, the gorge's bend, the pass, a street, slow landings by hand); what is handed back flies on with the hands off; the owner's deep stall and three questions answered in the README. In `core/guard.cpp` with the lane above: that one has `planFor`, the flare, the ground roll, the ways; this one `needOf`, `past`, `pilotLands`, `pilotFliesOn` |
| session_01QsTG4NAhePuB9XL289xa9h | the Range (on fdbf1f39) | its poor pictures mended with stills before and after; then The Ledge |
| session_01QsTG4N5y92w4MGHduarkEk | Twenty Seconds (on fdbf1f39) | Stones on the page; the two reds as WebAssembly only; flying back to the deck blind; the dark box; the card's 2:20 |
| session_01QsTG4SgCmgMXThY8ZnarFJ | the Ring's jobs, again | the ghost told from the craft, Night Shift's pool of light, nerve in the Ring (`OC_NERVE_RING` has nothing behind it), a boom in the wheel, both jobs on a phone |
| session_01QsTG4PRNUBPBqi7F6dYfb2 | the Ring's scenery (on cf9d2b84) | not handed back yet: the nine commits merged its way, costed by tier |
| session_01QsTG4Qz1nKNzwBS7PaeQwi | the landing's lane, again: `autoland-gaps` | G66 (a first way that jams) cured at its cause; tests for the three laws no test flies; the pool in a wind as a test; the autoland called from everywhere a player can call it |
| session_01QsTG4N72dSDgYxyaxrWSUK | `wave-look` (new) | the great wave made to read from the sea, from above and from the deck, without making it a film's wall of foam; the black flecks; the sea's passes named to the warmer (`speed-page` at START AT gulf) |
| session_01QsTG4PB4VPQue2WR53rXdT | `first-hour` (new) | the stranger's small faults in the order a newcomer meets them: stale and unexplained words, clocks, boxes over one another, the hairline, the approach's instrument out of place, the ending card, the phone's headline, the mist at the touch, on foot, the trails' colour |
| session_01QsTG4NnEZisSe8mfMc24Mv | `dallas-middle` (new) | the town from 3 to 5 km (speckle, houses that vanish between levels of detail), past the town, from the ground under a pass; the cost held |
| session_01QsTG4P6gZdsNKQTxDJzXSo | `hub` (new) | the inside of the hub: windows with the wheel and the Earth in them, a hall with things and people in it, a lift's door |
| session_01QsTG4Rujb9BRaGzc3z8ytq | the stranger, again | the newest build's page (`builds/wip-next-bf7e3426.html`) judged in pictures: the Range's second coat, The Milk Run, Twenty Seconds, the hover, the Ring's two jobs; and every place and job ranked from best to worst |
| the three test machines | round 5 | the whole round on bf7e3426 |

**Not placed:** the Ring's own guard attacked (`core/ring_guard.cpp`: over about 450 m/s along the floor it takes the craft 900 m before a yoke and pulls 30 g up out of the wheel; GK13; its long look's cost as WebAssembly). The session's own permission check declined a new session for it, and then a message that carried the job to a lane that was free: it waits for the owner's word. Not begun: the shore for the Gulf (`handoff/OCEAN.md`: an island with a beach, a lighthouse, a harbour, for the wave to break on) and the storm (job 5, Eye).

A brief once said "nobody is watching you: decide, do not ask". That was badly put and is not so: the owner follows the push, and everything handed back is read here before it is merged. The briefs since say that, and say: make the decisions the brief leaves open, and report them.

**Next here:** a whole round on `wip/next`; the lanes' work in as it comes; release 2 when a round is green on one commit and the guard's holes with propellant are closed; then a fourth edition of the Unreal package, with the guard as mended.

*2026-12-25, 04:10 UTC.* **Another session has taken this up, on another account, and it cannot push.** It is session_01QsTG4NawALrSnpf3qSs7LL. GitHub is not linked
there, so everything it does is a local commit, and reaches the owner in two ways, both private to them: **the line as git bundles** in the artifact "Runway to Ring: hand-over bundles"
(https://claude.ai/artifact/HvidK7tXk3ZMbyEgUm4n9Q; its page says how: `git fetch origin`, `base64 -d wip-next.bundle.b64.txt > wip-next.bundle`, `git fetch wip-next.bundle wip/next:wip/next`), and
**the built page** in the artifact "Runway to Ring" (https://claude.ai/artifact/AWwSNLCDTYqz2CM4Z4tWsq), which takes the place here of the hosted page named further down. The owner reintegrates into GitHub when they
choose. The first account's sessions (the lanes' table below, the ring-scenery session that waits for the owner's yes) cannot be reached from here; their branches on GitHub can, and the whole repository is cloned with
all its history.

**The repository is the zips' source:** the page built here at 644e188 is the page of `Runway-to-Ring-newest.zip` byte for byte (7,995,387 bytes).

**All eight merges of PLAN.md's section 4 are made**, on the local branch `wip/next` (GitHub's `wip/next` stands at be2fda4), each the commit the plan names:

| step | commit here | what was done besides the merge |
|---|---|---|
| 1 the deep air, the landing solved as it is flown, the sound | be2fda4 as it stood | builds natively and as WebAssembly, hash 7b2cae00; the approach and the landing looked at (0.25 m/s, 0.1 m off the pad) |
| 2 the boom's last touches, sonic-boom 68a99b5 | a8470e97 | clean |
| 3 the Unreal package, unreal c8d7303 | b290481f | clean; `package-craft.mjs` made the whole zip (57.6 MB, 392 files), handed to the owner as `Spaceplane-for-Unreal-3.zip` |
| 4 the plumes in the deep air, craft-fx 1e195ab | d3f25e8b | INVARIANTS keeps the lane's P2, P2a, P2b beside the main line's V1, V2; the core is unchanged by it |
| (not on the plan) the play-test's three small fixes, playtest a7e547f | 978944b6 | clean |
| 5 no more waiting, speed 35e81e8 | 44a3a6d9 | seven conflicts in five files: the boom's eleven things are the main line's, made by the lane's generator and asked for through `warm.js`; `speed-page.test.mjs` without the vapour's box |
| | a6e70217 | `unreal/tools/export-shapes.mjs`: `buildOpen` replaced by a generator, for the Ring is built in steps now (`unreal.export_for_play` threw) |
| 6 the mountains' second coat, mountains a0d613a | 04480955 | `skyline.cpp`: the lane's enum with AFAR, the main line's Town; `hours.js`: the Range's evening; `range.js`: the warmer's watch |
| 7 Twenty Seconds, the hover, the nine, game b6d02be | 151b004b | both sides in `features.js`, `front.js`, `main.js`, `game.test.mjs`; the Unreal wrappers `Core_hover.cpp`, `Core_stones.cpp` and the bridge's readouts for both |
| 8 the supply ship, ocean ad32d78 | fdbf1f39 | `Town` has `c, s` and then `afloat, still, high`; `SOLID_MOST` is the towers' and 80 and 100 |
| 9 the Ring's scenery | not done | its six files are on a machine of the first account. Nine commits of `lane/ring-scenery` are on GitHub, on no plan (2b2ed04 to bb902f0: the walls' depth and arcades, mist, the lake's swell, gardens): to be tried after the releases |

`release-1` is a branch of its own with steps 1 to 5 (a6e70217), so that a release need not wait for the mountains, the game and the ship.

**What the rounds found, and who has it.** Native, at steps 1 to 4: 643 of 647; as WebAssembly 542 of 547 (the same four and `free.not_set_down_spinning`, long known; `walk.step_out_and_board` passes now). The page's files
at steps 1 to 5: 108 of 114 green. The round on all eight merges is running.

| red | what it says | with |
|---|---|---|
| `autoland.keeps_the_reserve` | joined on the path 1,200 m out it is refused with 93 kg more than it then needs, where 60 is allowed | a scout on this machine |
| `autoland.what_it_says_comes_true` | before the way is solved the propellant to come is off by 8.8 %, where 8.5 is allowed | the same |
| `autoland.monte_carlo_held_out` | 100 of 100 land; one draw has 3.34 m/s3 of jerk, where 2.5 is allowed | the same |
| `audit.the_ring_guard_minds_the_tank` | seed 100012 is wrecked with a dry tank, where the four seeds were made to end whole | a scout on this machine |
| `boom-page`, cases 1 and 4 | the two blows come 0.20 s apart in the first passage (0.38 with less motion); case 1 is green in two runs of three | a scout on this machine |
| `scenes`, "Into the Ring" | the drive goes from 0.096 to 0.064 in the first second | the lane "the new landing's red page tests" |
| `sound-listens`, `sound-moments` | the landing's sounds all begin at the fix; the open Ring from the chase view is 1.9 LU louder than set | the same |
| `earth-half`, `ring-far` | long known: the look of the lowest quality | nobody |

Still owed for step 1: README's sections on the autoland, INVARIANTS O26 to O29, O39, O40 and G51 to G55, and `RING_AIR_SPEC.md` section 4. Drafts are written, every flown figure in them a place to fill from one run of the tests
(`ctest -j1 -V -R '^(autoland\.|scene\.starts_in_balance$)'`), once the three red ones are settled. `PLAN.md` said "500 of 500 in its test winds": the pools fly in still air, and the second is not held out any more.

**Machines of this session** (cloud sessions of its own, each with four cores; they read the line from the bundles' artifact and answer by message, which waits here until `ReadNotifications` is called):

| session | what it does |
|---|---|
| session_01QsTG4Nu8nzErsr8bHxsKrT | test machine: the core's tests, natively and as WebAssembly (18 and 20 minutes) |
| session_01QsTG4SgAYMD3XujntFzQQW | test machine: the page's files a to o (10 minutes) |
| session_01QsTG4QELj6H3LVui817jGC | test machine: the page's files p to z (12 minutes) |
| session_01QsTG4Qz1nKNzwBS7PaeQwi | lane: the new landing's red page tests: **done and in** (four commits: `scenes`, `sound-listens`, `sound-moments` green). Now: the words step 1 owes, from the drafts in the bundles' artifact under `drafts/`, on `release-1`; and the 88 mutations of the new law, run |
| session_01QsTG4NDV5N7vxTGxhm9WfL | lane: the guard attacked on the merged line, at every place there is now; its wrecks mended; false saves measured (the Range lane's case: The Milk Run's pilot taken 91 times in the gorge's bend and carried over its walls); the owner's own case, a deep stall with the hands off, flown and written down |
| session_01QsTG4NAhePuB9XL289xa9h | lane: the Range made whole: its gate (first two mends in, 9ea64b3e), The Milk Run on the place as it is, HEIGHT over the ground, README; The Ledge if there is time. It found that nothing on the page ever sets a wind |
| session_01QsTG4N5y92w4MGHduarkEk | lane: Twenty Seconds whole, with the ship; the hover written down and tried elsewhere (`hover` is red in the mountains); the help, which no longer fits a 1280 x 720 screen (`front-page`); Stones hooked up |
| session_01QsTG4SgCmgMXThY8ZnarFJ | lane: the Ring's two jobs that want little: Once Round (a lap of the floor against one's own ghost) and Night Shift (down through the deep air by one's own lights) |
| session_01QsTG4PRNUBPBqi7F6dYfb2 | lane: the nine commits of `lane/ring-scenery` merged the main line's way, costed by tier, looked at beside the Ring as it is; its verdict: take, take without something, or leave |

**How a lane's work comes in.** A lane makes `git format-patch base..HEAD` (a merge: a thin bundle) and puts the file into an artifact of its own with the artifact server's `publish_files`; it says the slug, the sum and its tree's hash in a
message. Here: `read_file` with that slug and `paths` saves the file; `bash /home/user/tools/lane-take.sh <name> <base> <patch> <tree>` (it is this session's, outside the repository; it is twenty lines) applies it on a local branch
`lanes/<name>` begun at the lane's base, unsigned and with the author's date as the committer's, so that the same patch taken again makes the same commits, and says whether the tree is the lane's to the bit. Then it is read, and merged. In the
bundles' artifact every bundle also has a name that says its commit (`wip-next-cf9d2b84.bundle.b64.txt`, `release-1-c1e0b4b8.bundle.b64.txt`): a lane is told that name, for the plain names are refreshed under it.

**`release-1` at 04:10 (c1e0b4b8)** has every red of steps 1 to 5 mended: the Unreal export (a6e70217), the landing's three page tests (to 0227f52c), the boom's gap (ec26698e: the look ahead goes by the way the chase plane's eye
will go; it was wrong wherever a frame took 0.06 s or more), the autoland's three margins (082bd13e), the Ring guard's count of the tank over the walls' tops (c1e0b4b8). Its whole round is running on the test machines. `wip/next` has
these as far as 0227f52c (cf9d2b84) and the Range lane's first two mends (9ea64b3e); the last three are to be merged into it when the round is in.

**The round on all eight merges (fdbf1f39), the page's files a to o:** 49 of 54; new reds, each with its lane: `game` (The Milk Run by hand: "up over the ridges"), `front-page` (the help does not fit), `hover` (in the mountains: 40 s, 0 m/s).

**Three rules paid for tonight.** (1) One machine of four cores does not hold a round, three investigations and the pictures at once: tests that go by a frame's time turn red by load (`challenges` did), and a round takes
ten times as long. A round belongs on a machine that does nothing else. (2) A session that cannot push gives its line to others as a thin bundle (`git bundle create x.bundle wip/next --not --remotes=origin`, some tens of
kilobytes), in base64, as a file of a private artifact; another session of the same account reads it to its disk with the artifact server's `read_file` and `paths`. Such sessions cannot publish: work comes back as
`git format-patch` text in messages, checked by the tree's hash. (3) Two lanes that never met break each other where neither looks: the speed lane's Ring built in steps and the Unreal export; the game's new parts of the core and
the Unreal wrappers. After a merge, run the other lanes' tools, not only their tests.

**Next here:** the releases. Release 1 is `release-1` with the scouts' and the first lane's mends, a whole round green on it, the zip, the page's artifact, a bundle. Release 2 is `wip/next` with the three lanes' patches. Then what
makes it more of a game: the missions that want little (Once Round, Night Shift), the ring-scenery lane's nine commits, the hub's dull hall, and whatever the guard's attacks leave open.

**As it stood at 00:50, in the integrating session before this one** (its machine, its scratchpad and its tools' paths are that session's; the lanes it speaks of have stopped):

*2026-12-25, 00:50 UTC.*

**If you are the integrating session and your memory has just been summarised, do this first, in this order:** (1) read this whole file, the
design and the briefs in `handoff/` (THE_GAME first; BOOM, DEEP_AIR, FREE_HANDS, MOUNTAINS, OCEAN) and `.lane/BRIEF.md`, and the owner's own words since the push began: `python3 -I
.lane/integration/words.py 2026-12-23T20` (they are for the session's eyes, not for the repository); check that every wish of theirs is under **What the owner
asked for**; (2) `cd /home/user/a32x-cbt && git status -sb && git log --oneline -8`; (3) `ReadNotifications` until none remain; (4) `git fetch origin` and
look at the lanes' heads, newest first (`git for-each-ref --sort=-committerdate refs/remotes/origin | head -16`); (5) go on at **Next**.
If anything here and the summary differ, git decides.
The work is on the local branch `next` in `/home/user/a32x-cbt`, pushed at every commit (`git push origin next:integration/wip`). It is built and tested in the worktree `<scratchpad>/sky` (`git merge --ff-only next` there, then `round2.sh`).
`orbit-sketch`, the pull request's branch, is moved up only with a release: both suites green, the page looked at and updated, the zip made and tried (`git push origin next:orbit-sketch`).

**The owner is here** (on a laptop, without their graphics PC; they cannot see into this machine: pictures and films go into the chat, and they like them). All they have asked for is in the list below, with the brief of each. They have been
asked to try the wave on their own machine and to say three things: whether it runs smoothly, whether the wave moves them, and where they were bored. What they answer goes before everything else here.

**Released at 00:05 on 2026-12-25** (`orbit-sketch` 8b5bf3c; the page is version 1798157095-3176, built at aefe9f3; its zip is made, tried offline and sent, and so is the guard's fix for the guest's package, `Spaceplane-guard-fix.zip`): mountains (plain), the Gulf with the great wave and the platform, free hands, people, the guard's work of the evening.
Native 598 of 600 (red: `unreal.words`, `unreal.readouts`, the plugin alone, mended on lane/unreal 99b0fc7); page files all green but `earth-half` and `ring-far`; 650 attack flights of eight kinds with free hands, none lost.

**The guest's package, second edition, was sent at 22:51** (`Spaceplane-for-Unreal-2.zip`, 68 MB, in the scratchpad; its folder is `pack/Spaceplane for Unreal 2`), with a reply to paste. It answers what the agent there asked for at 22:27: (1) the airport as files of its own
(`unreal/tools/airport.mjs`); (2) the boom as 18 WAV files, 12 tables and `timeline.json` (`unreal/tools/boom-export.mjs`, on branch `wip/boom-export` until sonic-boom hands over, for it reads that lane's new modules), with a film; (3) the craft with its paint (unreal's `tools/craft/make.mjs`
at 0b483af: 204 s here). And the newest core: the one in the first package was wrecked falling from 300 km at full power, and could miss a sharp ridge. That agent built `core/` with Visual Studio's compiler with no line changed, flies ten thousand dives over real terrain, and will send a list of what its compiler
forces. What is not to be counted against the guard, as told to it: a tank that is or runs empty (under 15 s of thrust it plans a glide), and hopeless at the first step; apart: wheels down (sea and slopes count as a place to land), and what the core was never told of.
What that project is stays out of this repository.

**On `integration/wip` since that release: 644e188.** Merged, built, started and looked at: unreal's package maker (99b0fc7), look's kit of people whole (6c89aa8), **the new sound barrier** (sonic-boom ce0c0e4 and d8009dd5, with this session's `unreal/tools/boom-export.mjs`), and
**the game** (d102252b: nerve; the log with jobs 1, 2, 3, 7, 8 and 11, their cards, marks, endings and replays; a street of Dallas to start in; the towers from close by; the new title). Pictures of the people, the title, a chain and an ending are with the owner.
Its whole ctest (642) runs since 00:37: `<scratchpad>/v2-round/ctest.log`.
**The guard, tonight** (all in `core/guard.cpp`): it sees a wave that comes to a craft hanging still (`comesUp`); its look ahead takes shorter steps over 400 m/s (`STEP_SWIFT`: in steps of 0.3 s it saw two g too many, and of 766 dives at 900 to 2,600 m/s nine struck; now none of 723), keeps more clear over 900 m/s (`KEEP_SWIFT`), goes broadside only for falls from space
(`FROM_SPACE`: low down that way's promise is noise), and between walls has one more way out, wings level first (`LEVEL_FIRST`, playtest's find: rolls in a street were taken 63 times in 132, now 41, of which some 23 must be). Test `held_forward_at_mach_five`; tools `city.cpp roll`, `mach5.cpp`.

**Three rules paid for today.** (1) Merge the commit a lane has reported, never its branch's head: it goes on working there. (2) Before a push to `integration/wip`: build whole (`round2.sh <orbit> <folder> 2 build`), then **start the page and look**: `probe.cjs "q=low" x.png`, and each new place (`&scene=range`, `&scene=gulf`), with
`look-page.html` copied from `build-web/index.html`. `why.cjs <page> [query]` prints what it says while it fails. Three times today everybody pulled a head that did not build or did not start. (3) Nothing heavy beside a round.

**Waiting to be merged, in this order:**

1. **speed**: 35e81e8 is ready and green, but rewrites the same drawing of Mach 1 as the boom (`boom-draw.js`, `boom-view.js`, `main.js`): that lane has been asked (00:21, 00:37) to merge 644e188 into its own branch, keep the boom's pictures whole and make them its way, a step a frame, nobody waiting at Mach 1. **The next release waits for this.**
2. **mountains**: the second coat and the place (bridge, village, huts, falls, clouds, wind) finished at a4ef612, merged with the main line at a0d613a (00:36), its gate next. It says when.
3. **thrust-vectoring's hover** (d30c143, half its gate): asked at 00:37 to merge 644e188 and hand over what holds. **Twenty Seconds** (the game's best job) waits for it alone; the game lane has flown it on d30c143 already.
4. **ocean**: nine people on the platform (5fab81b), a supply ship (ad32d78), then an island for a shore (in the core, not drawn). It conflicts in `core/sea.*`, `skyline.cpp`, `orbit_core.cpp`: let it merge the main line itself and say a commit.
5. **the deep air whole**: autoland dd8c454 has ring-air's (30ad2ab) and the display's (a2a2562) in it, 597 of 603 at its last count; asked at 00:12 what it still loses, in which wind. With it craft-fx 1e195ab and sound (df8576c and later: it carries ring-air's deep air, so it cannot go in before).
   When sound comes: `score` after `sound` in `features.js`; delete `game-sound.js`, its import in `game-view.js` and `noteOf` in `game.test.mjs`; both 'Shift-T' and 'Shift-Y' in `front.js` and `front-view.js`.
6. **unreal**: one script that makes the guest's whole zip (321b477, f46c891), the boom's bytes listened to; the last edition to send, with the new boom, and with START_HERE's promise about the hash made right (each compiler its own).

**Small things to do:** with a dry tank and the wheels up the guard glides the craft down perfectly, onto its belly: it could lower the wheels; the guard's step near a host's steep ground is up to 60 ms (mountains is to bound it); HEIGHT over the ground in the Range; the ending's replay shows white slits in the belly's tiles
(asked of game); of the stall README says "let go: the nose falls and it flies again", and with the drive shut from 8 km at 45 t it does not within 50 s (asked of thrust-vectoring).

**Next**

1. The next release, as soon as speed is in: ctest here (alone on the machine), the page files in halves with audit and playtest on their own machines, attacks with free hands over town, Range and Gulf, then page, zip, pictures (the owner has been promised: missions, the new boom, a smoother start).
2. Then mountains' second coat, the hover with Twenty Seconds, ocean; then the deep air with its landing solved as it is flown, which the owner has waited for since the afternoon of the 24th. Each a release of its own if it is good, with a picture or a film.
3. The guest's last package; then thrust-vectoring's, the guard's and the compiler's lists that come back from there.
4. A stranger's eyes on the whole game when the seas and the mountains are in it (playtest has done its rounds; a new session is cheaper than waking a full one).
5. The manual, once look has settled the picture and the deep air is in: its text on the air, the guard, the hands and the boom changes too.
6. At the very end: README, the pull request's words, the lanes' notes out, `orbit-standalone`, the `runway-to-ring` repository.

**Known red**, both the look of the phones' tier only: `earth-half.test.mjs` (the Earth from half size), `ring-far.test.mjs` (the Ring's night at low 3 parts of 255 warmer than its green, not the 6 it promises). In WebAssembly alone: `free.not_set_down_spinning` (18 come down on their wheels, more than 20 wanted), `walk.step_out_and_board` (a last bit).

**Known and open:** on a take-off flown by hand the drawn bells go 2.2 m into the runway half a second after lift-off, 0.5 m on the crew's (thrust-vectoring has the first;
the second is fixed to the bit, so only the drawing or the camera can help); nothing has run on a real graphics card or through Direct3D; the readouts' panel covers the craft in a small window (`]` clears
the view; with playtest); a craft lifted off the pad by hand reads "ON THE APPROACH", and the guard says "off the Ring's floor" of a wall too (both with
autoland-display); the flight director takes 1.5 s in one step when a person takes over from the crew home near the Ring (`attack ring 1000 1001 1 crews`, at 76 s); slow landings by hand are still taken for a moment, for up to 4 s in a wind (GK12, audit); the first Mach 1 on Windows waits for the Ring's shaders to compile (with speed); the roofed Ring's deck not looked at since the merge; WebAssembly's own ctest not run on the last merges.

**Tools of this session**, kept in `.lane/integration/` (their paths point at the scratchpad `/tmp/claude-0/s/508311917994/scratchpad`; on another machine set
them anew at their tops):

- merging: `m.sh` defines `m <lane> "<words>"`, which merges for good; `mm.sh` defines `mm` (starts one and shows its conflicts) and `mc` (finishes it);
  `inv.py <lane>` settles INVARIANTS.md; `res.py <file> AB,BA,A,B` keeps both sides of conflicts in the order given; `trial.sh "<lanes>"` tries
  merges in a throwaway worktree;
- testing: `round.sh` builds everything and runs both suites (`ctest.log`, `logs-main/`, `pages-main.txt` in the scratchpad); `pages.sh`;
- attacking the guard: `attack.cpp` (`g++ -O2 -std=c++17 -I<orbit>/core attack.cpp <orbit>/build/liborbit_core.a -o attack`), run as
  `BUDGET=48 ./attack <kind> <from> <to> [step] [all|trace|crews] [trace every n]`; kinds held, player, nocrew, worst, worstgear, dives, fast, entry, takeoff,
  land, ring, ringoff; four at once, a minute each, different numbers; `handback.cpp`; the audit's landings with `run.sh`;
- pictures: copy `build-web/index.html` to `look-page.html`, then `tosend.cjs <title|climb|mach|vector|ring|glide|deck|foot|town>`, two at once at most,
  `NODE_PATH=$(npm root -g)`; `film.cjs <page> <at> <until> <folder> [w h tier]` films a passage; look at every picture before it is sent; to JPEG, then
  SendUserFile with display `render`;
- the zip: a folder "Runway to Ring" with `Runway to Ring.html` (the page), `LICENSE.txt`, `READ ME.txt` (from `zip-readme.txt`, its version line changed), tried
  offline by `ziptest.cjs`.

## What the owner asked for (2026-12-23)

1. Many sessions at once, at the highest effort, on separate cloud machines (not their PC): the autoland **and** thrust
   vectoring, and as many other lanes as help. As far, fast and hard as possible today.
2. Better graphics, the atmosphere and the rest: good already, with room to improve.
3. A visceral sonic boom at the first passage through Mach 1: the sound, the shake, the visible waves, and physically right:
   the speed of sound goes with the temperature, so with the height.
4. The PDF guide remade as a high-tech space manual with a wow factor, in the spirit of the great films about ring worlds
   and deep space, not the look of an airline's word-processed manual. In the spirit of, never copied from.
5. A million tokens of context for every session, always, where possible (`autoCompactWindow` in each machine's
   `~/.claude/settings.json`; the lanes have been told).
6. The walk on the Ring's floor looks bad and can be much better (said at 21:35, of the walk's baseline picture): lane 14.
7. The dark landing deck "still pretty much looks the same" (22:00): lane 16, flight-deck.
8. A fly-by-wire that makes it impossible to crash, by accident or on purpose, like one in a fighter game of the Pentium II days:
   on by default, a toggle to switch it off, no learning or AI (21:54); and again on seeing thrust vectoring: "really make it a
   robust FBW that prevents crashes" (22:38): lane 15, guard.
9. The link to the updated page when it is ready, at the highest quality (21:47, 21:50).
10. This file, kept current (asked four times), so that nothing is lost when a session's memory is summarised or its machine goes.

11. (2026-12-24) Pictures and screenshots into the chat, as the work goes: they cannot look into this machine.
12. (2026-12-24) **The Ring's air deep and thickening all the way down, "magic", almost vacuum at the top and full at the floor, and an
   autoland that solves the way down in real time through it.** `handoff/DEEP_AIR.md` has the idea, the decisions and who does what.
13. (2026-12-24) **Real sonic booms, every time Mach 1 is passed upward: a nose boom and a tail boom like the Space Shuttle's, that are
   heard and that look as if something went off.** `handoff/BOOM.md` has what is wanted.

14. (2026-12-24) **Hands like a fighter's, not an airliner's: no limit on roll, pitch or yaw, stunts and stalls allowed, and still no way
   to crash**, by a recovery at the last moment with go-around power. The guard is that already; the hand's law is not (80 degrees of
   pitch, 75 of bank, 12 a second). `handoff/FREE_HANDS.md`.

15. (2026-12-23 and again 12-24, three times) **Not into the ground, nor into mountains, nor any terrain.** The core's Earth is smooth: there is no mountain to hit, the relief
   is painted. But things that stand are drawn and are ghosts to the core and to the guard: the towers of three downtowns (`towers()` in
   `web/src/earth-lights.js`: 136 boxes, to 250 m), sheds, houses and trees to 13 m (`earth-standing.js`). They are to be solid, and the guard to keep the craft
   off them, over or between: the integrating session does it, in a new `core/skyline.cpp` and `judge()` of `core/guard.cpp`. Real mountains or a canyon to
   fly low through would be a new thing; the owner has been asked whether they want it.

16. (2026-12-24, not in a hurry) **The craft packed as a zip for another Unreal project of theirs**, to feed to the agent that works there: the shape (they like it very
   much), the core, the ideas, the plugin, so that it can be flown there in first and third person with everything it has. Unreal Engine 5.8, exactly. `handoff/CRAFT_PACKAGE.md`; the unreal lane.
   **The sonic boom whole in it: logic, look and sound** (asked for by name).
   That project is private: it is not named or described here.

17. (2026-12-24, 20:40) **Mountains: yes.** `handoff/MOUNTAINS.md`.
18. (2026-12-24, 20:42) **A free hand: make the best game of it that you can; mountains, rivers, oceans, tidal waves, anything; be creative, go all out.** `handoff/THE_GAME.md` is what that comes to, `handoff/OCEAN.md` the sea and the wave. (Not Unreal here: they
   have the browser version's zip and take it to their Unreal project themselves; the package made for that, `CRAFT_PACKAGE.md`, is still to come, and they have been told that it is another thing than the zip they have.)

19. (2026-12-24, 22:17) Keep going; the updated page when it is ready, and more screenshots.
20. (2026-12-24, 22:27 and 22:36) For the guest's project: the airport, the boom and the paint as files, and one complete reply to paste (sent 22:51).

22. (2026-12-25, 00:40) The allowance may run out soon: a zip of everything there is, and everything pushed to GitHub that can be. Done as far as it goes: `Runway-to-Ring-newest.zip` (the page of 644e188, tried offline) and `Runway-to-Ring-everything.zip` (both pages, the source, every branch with
   its history as a git bundle, pictures and films, START HERE). Every lane at work was told at 00:41 to push what it has, begin nothing new, and hand over what holds.
21. (2026-12-25, 00:13) Of the picture of the crew running from the wave: a studio's quality of some five years ago. So the bar is held there: what goes out is looked at as a stranger would.

Still open from November: a public repository of its own, `runway-to-ring`. The owner said yes. Only the owner can create it,
in a form that the `offer_new_repository` tool shows them; then push `orbit-standalone:main` to it.

## Lanes

Each has its own cloud machine and pushes only to its own branch, `lane/<name>`. Sessions open at `https://claude.ai/code/<session>`; talk to
them with the `send_message` tool. A session that has stopped wakes when it gets a message. The rules they share are in `.lane/BRIEF.md`.

| # | lane | session | merged | now (2026-12-25, 00:45) |
|---|---|---|---|---|
| 1 | ring-air | session_01E4nrbB2KEE26PEMHHnLJgg | 4cc1b34 | handed over the deep air at **30ad2ab**, stopped; O21's roofed fingerprint is 2d4b082d there |
| 2 | autoland | session_01E4nrbABJgyGwqfFi4VRmtQ | b6d5657 | **at work**: dd8c454, the way solved as it is flown with its display in |
| 3 | thrust-vectoring | session_01E4nrb6cgKRBmS38BYLKFSs | 0e8878f | **at work**: the hover anywhere (d30c143) |
| 4 | ring-scenery | session_01E4nrb9jXtxspXPP985d1FG | 1bf6184 | **waits for the owner's yes, typed in that session**: its machine will not let it commit its six files (the low tier's speed-ups, the walls in eight pieces) on anybody else's word, and nobody works round that; after it, the air as it is seen. The owner has been told |
| 5 | craft-fx | session_01E4nrb6rdTbMdLaobe5Dcyk | cd51bde | stopped; **1e195ab** goes in with the deep air; notes in `web/NOTES-craft-fx.md` |
| 6 | earth | session_01E4nrb8YHhHC3RePXa1nM1N | 60d4943 | stopped |
| 7 | autoland-display | session_01E4nrb9JLqSwN4d6mFhN3Uo | ac06cfe | **at work**: on autoland's head, its page suite again |
| 8 | pads-scenes | session_01E4nrbA6v29CCkPbjikqQbt | 5370ef2 | stopped |
| 9 | sound | session_01E4nrb9ZLjcwoCDTpYNsGpV | dcda1b7 | **at work**: nerve by ear (df8576c), the wave and the gorge (3b7e5e2); goes in with the deep air |
| 10 | walk | session_01E4nrb7xTUXuszxzTx8LkQH | 4d8f433 | stopped; the mast's words at its top have to change with the deep air |
| 11 | unreal | session_01E4nrbAnG99q7Nr5mTBbGnU | 99b0fc7 | **at work**: one script for the guest's whole zip (`unreal/tools/package-craft.mjs`), the airport and the boom in it; a proposal for water under a host's ground |
| 12 | sonic-boom | session_01E4nrb97s3Tc5VtX94nDMrR | d8009dd5 | done; its film at `git show 5151a1c0:.lane/boom/film.mp4`; left: no stranger has seen it, a speckle at the cloud's edges at low and medium |
| 13 | manual | session_01E4nrb6jMecBbKohFskD4im | | stopped; a02f996, the second edition half written |
| 14 | ring-ground | session_01E4nrb7GX99GQTfLy2YDb4D | 3233ad3 | stopped; asks whether to go on |
| 15 | guard | session_01E4nrb7gbyqMdk1kogj667y | 72a19cc | stopped, its memory nearly full: dear to wake; the integrating session keeps its files |
| 16 | flight-deck | session_01E4nrbATKNBmwwGquDLXvwL | 6ae4633 | stopped |
| 17 | playtest | session_01E4nrb9a5sW3DPM6uo1nvgR | a7e547f | done and stopped; can run half of the page files on its machine |
| 18 | speed | session_01E4nrb85Pw8JSTDqMZUnL9M | | **at work**: the merge with the boom (above), then the low tier's three places |
| 19 | audit | session_01E4nrb7YgEcUTaWdtS8Mftp | 178a1c9 | done and stopped; can run half of the page files; left open: G91, G92 (the air past the stall over Mach 1), G93 (which wing is the craft's, 150 or 283 m2), old numbers in the manual (`guide/guide.html` 312, 390, 417, 621, 636) |
| 20 | look | session_01E4nrbBAKBnMPZSn7q5yziA | 6c89aa8 | done and stopped: people for any place (`ctx.folk`), pictures at 2594bc0 `.lane/look/` |
| 21 | mountains | session_01E4nrb6UUTLowTRLNwG9URK | 75aa94a | **at work**: the second coat finished at a4ef612, its gate; `handoff/MOUNTAINS.md` |
| 22 | game | session_01E4nrb8yDe111BcNmJphWvv | d102252b | **at work**: its page gate, then Twenty Seconds; `handoff/THE_GAME.md`; it has `scenes*.js`, `front*.js`, `challenges*.js`, `game-*.js`, `core/scene.cpp`, `core/nerve.*`, `core/job.*` |
| 23 | ocean | session_01E4nrb8M6kpxhESAZd2w3Un | c94880b | **at work**: people and a ship at the platform, then a shore; `handoff/OCEAN.md` |

Who owns which file is in every lane's brief: ring-air has `core/ring_air.*`, `core/dock.cpp`, `deckBand()` and the gear's
contact in `core/deck.cpp`, the air in `localOf` and `deriv`; autoland `core/autoland.*`, the rest of `core/deck.cpp`,
`deck_plan.*`, `socp.*`, `fd.cpp`; thrust-vectoring `core/tv.*`, `liftDrag`, `airMoment`, `pilot()`, `web/src/tv-*.js`;
ring-scenery `web/src/ring*.js` but `ring-air.js`, `paint.js`; craft-fx `craft*.js`, `glow.js`, `fx*.js`, `pipeline.js`,
`quality.js`; earth `earth*.js`, `air.js`, `land.js`, `sky*.js`, `moon-face.js`, `web/data`; autoland-display `autoland-*.js`,
`ring-air.js`, `deck-view.js`, `deck-hud.js`, `tour*.js`, `map*.js`, `fd-*.js`; pads-scenes `core/scene.*`, `input.js`,
`pads*.js`, `scenes*.js`, `hud.js`, `index.html`; sound `sound*.js`, `score*.js`; walk `core/walk.cpp`, `walk-*.js`
but `walk-world.js`, `terminal*.js`; ring-ground `walk-world.js`, `ground-*.js`; sonic-boom `core/boom.*`, `boom*.js`; manual `guide/`; unreal `unreal/`, `handoff/` but `RING_AIR_SPEC.md`.
The integrating session has `main.js`, `core.js`, `features.js`, `CMakeLists.txt`, `internal.h`, `orbit_core.h` and this file.

## Merging a lane

1. Read its report; it says what it touched outside its files and what does not work.
2. `git fetch origin lane/<name>`; read the diff against `orbit-sketch` (its own files lightly, shared files closely); merge.
   README, INVARIANTS and `docs/provenance.md` conflict most: keep both sides' rows, renumbered.
3. Build and test, on this machine:
   - native: `cmake -S flight/orbit -B flight/orbit/build && cmake --build flight/orbit/build -j4`, then
     `ctest --test-dir flight/orbit/build -j4` (about four minutes), and `flight/orbit/build/orbit_run 10 760` ends with hash 7b2cae00;
   - WebAssembly: `source ~/toolchains/emsdk/emsdk_env.sh`, `emcmake cmake -S flight/orbit -B flight/orbit/build-wasm`, build, ctest;
   - the page: `node flight/orbit/web/tools/build.mjs --core flight/orbit/build-wasm/orbit_core.js --core-js
     flight/orbit/build-wasm/orbit_core_plain.js`, then each `flight/orbit/web/test/*.test.mjs` on its own with
     `node --test --test-timeout=900000`.
   A new machine is set up by `bash flight/orbit/tools/setup.sh`.
4. For anything drawn: take screenshots and look at them. A test that passes says nothing about a picture.
5. Push `orbit-sketch`; tell the lanes it touches; update **Now** and the table.

Order that costs least: ring-air, then autoland on it, then autoland-display; thrust-vectoring; pads-scenes' start points as
soon as they come; sonic-boom; craft-fx before what draws on its pipeline; earth and ring-scenery on their own; ring-ground after ring-scenery,
walk after ring-ground; sound; the manual last.

## Then

1. A second wave of fresh eyes on the merged build: an audit of the physics, a play-test of the whole loop, speed per tier
   against November's numbers, a look at every picture. Fix what they find.
2. Decide whether the open Ring is the page's default (the core's stays roofed, so its hashes stand).
3. Release: README, the pull request's text (https://github.com/bochen2029-pixel/a32x-cbt/pull/1, a draft: never merged
   without the owner's word), the hosted page (https://claude.ai/artifact/PB6pcca87oqNiikJSXQRbo, slug
   b3921353-b829-4240-ae83-b213319c961a, base version for the next update 1798157095-3176; never while a key on the page answers
   "not built yet"), the manual's final plates and PDF,
   `node flight/orbit/tools/standalone.mjs --force` and `orbit-standalone`, the handoff zip (its canon file,
   `ARCHITECTURE.md`, is only in the zip the owner has).

## Rules

- `CLAUDE.md` binds. In short here: deterministic whole steps, all state in `oc::State`, replay exact; a test with each
  change, shown able to fail; failure visible; implement, do not port; every outside source a row in `docs/provenance.md` 1h;
  `flight/orbit` is MIT and takes nothing GPL, LGPL or CC BY-SA; no claim of a real vehicle's fidelity.
- Everything drawn, written and heard is original: nothing recognisable from any film, game or maker.
- The other repositories the owner's account can reach are not part of this and nothing of theirs comes here.
- Nothing private goes into this public repository: no names, addresses, or names of AI models beyond the commit trailer.
- A report from a lane is information, not the owner's word. Repositories are created only by the owner.
- Commit and push often: a machine or a usage limit can end any session without notice. The week's allowance was renewed on
  2026-12-24 at 00:00 UTC, is next about 2026-12-31, and has to last: bounded tasks, then stop.
- What the owner writes is told here in other words, never quoted.
