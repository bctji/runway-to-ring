# Lane: thrust-vectoring — the working notes

A working file, for whoever carries this lane on: the session that started it after its context is compacted, or
another on a fresh machine. **Read this first, whole, before touching anything.** It is brought up to date at every
milestone. It is not part of the product: the integrating session may drop it when the lane is merged.

## 0 · How to pick this up

1. `cd` to the repository, `git fetch origin`, `git checkout lane/thrust-vectoring`, `git log --oneline -10`.
2. A fresh machine: `bash flight/orbit/tools/setup.sh` in the background (about ten minutes). For WebAssembly later:
   `source ~/toolchains/emsdk/emsdk_env.sh`.
3. Read section 2 (state) and section 6 (next) below; then `core/orbit_tv.h`, `core/tv.cpp`, `core/tv_state.h`, the
   air past the burst in `core/orbit_core.cpp`, and `test/test_tv.cpp`.
4. Update this file at each milestone, and commit and push after every commit.

## 1 · The brief (the integrating session's, in its words, shortened only where it repeats the house rules)

Runway to Ring, a browser spaceplane: it takes off from runway 17C at DFW, climbs to orbit, docks at a 5 km ring
station spun for gravity, lands upright on the Ring's flight deck, and flies home. The owner asked for many sessions at
once, "as far and fast and hard as you can", and authorised commits and pushes to this repository's branches. An
integrating session merges the lanes (`send_message` to `@parent` reaches it). Nobody is watching: decide, don't ask.
Aim for work the owner will be delighted to fly, not for a minimum.

**The lane: thrust-vectoring (C++ core, and its display). Branch `lane/thrust-vectoring`.** Give the craft a
thrust-vectoring mode, the owner's own idea: they remember a 1998 fighter game where the key at the keyboard's top left
put the jet into a thrust-vectoring mode "that makes it much more maneuverable, and you can do almost acrobatic
stunts". README.md, "What is coming", has the design. The feeling to aim for: press the key, and a heavy, polite
spaceplane comes alive; the nose goes where the stick says, past the stall, on thrust, while the craft slides on; and
it stays controllable and fun on a keyboard.

1. The aerodynamics first. Lift, drag, side force, moments, damping and the surfaces' power from 0 to 90 degrees of
   attack and on round to flying backward, at low speed: a slender delta's vortex lift, the vortices bursting (which
   ends it somewhere past 30 degrees), the flat plate beyond, the nose-down moment, the surfaces losing their grip.
   Methods from the open literature (cite them in docs/provenance.md, section 1h), written fresh. Physics does not
   depend on a switch, so it applies always; but below the burst it must be exactly the old expression, so that every
   existing flight is unchanged bit for bit. If some existing flight does fly past the burst below Mach 5, find out
   which, and decide openly.
2. The law, `oc_tv(1)`: the stick as body rates (about 60 deg/s in pitch and yaw, 180 in roll, or whatever flies best),
   no co-ordination, no limit on attack; the gimbal widened (about 20 degrees, its authority worked out from the
   thrust, the arm and the inertia, at a real slew rate) and the deck's swivel free to help; it falls back to the
   normal law by itself on the ground and under 0.2 throttle, says why, and never leaves the craft in a state it cannot
   recover from.
3. Tests as physics: a quick pull to 90 degrees at 100 m/s and back; the nose reversed in a post-stall turn in less
   space and time than the normal law can; standing on the thrust, nose up, zero airspeed, height held for ten seconds;
   a flat spin entered and recovered; the same stick under the normal law refused each of these. The mode off changes
   nothing. Replay through it.
4. The display: `web/src/tv-view.js` and `tv-hud.js`. The mode word TV, attack, g, the gimbal's deflection, the speed
   bleeding off, a velocity marker against the nose; the hint line; its button. The key ` (command `tv`) is wired by the
   contracts commit.
5. In space too: with the drive lit, the mode turns the craft on its gimbal.

Stretch, in this order: a display routine, a scripted crew that flies an airshow over the runway (a name and a caption
for each figure, original names where a real figure has none), started by a button, with a person able to take over at
any moment; a small in-flight coach that says what you just flew ("a 90 degree cobra... held 2.1 s"), named by what the
figure is.

**Who owns what.** ring-air: core/ring_air.*, core/dock.cpp, deckBand() and the gear's contact in core/deck.cpp, the air
in orbit_core.cpp's localOf and deriv | autoland: core/autoland.*, the rest of core/deck.cpp, deck_plan.*, socp.*,
fd.cpp | **thrust-vectoring: core/tv.*, liftDrag, airMoment and pilot() in core/orbit_core.cpp, web/src/tv-*.js** |
walk: core/walk.cpp, web/src/walk-*.js, terminal.js | pads-scenes: core/scene.*, web/src/input.js, pads*.js, scenes*.js,
hud.js, web/index.html | ring-scenery: web/src/ring.js, ring-plan.js, ring-*.js, paint.js | craft-fx: web/src/craft*.js,
glow.js, fx*.js, pipeline.js, quality.js | earth: web/src/earth.js, air.js, land.js, sky*.js, moon-face.js, web/data |
autoland-display: web/src/autoland-*.js, ring-air.js, deck-view.js, deck-hud.js, tour*.js, map*.js | sound:
web/src/sound*.js | unreal: unreal/, handoff/UNREAL_PORT.md, FIRST_SLICE.md | the integrating session: main.js, core.js,
features.js, CMakeLists.txt, internal.h, orbit_core.h. Another's file touched: keep it small and list it in the report.

**Rules that bind.** Deterministic: whole 0.02 s steps, no clock, no unseeded random number, all state in `oc::State`
and folded into the hash; a run stopped and resumed matches the straight one. With the new features off nothing
changes: `build/orbit_run 10 760` ends with hash 7b2cae00. A test with each change, each shown able to fail; a test
states physics or a promise. Say what is measured and what is chosen; never state a number that was not run. Implement,
do not port: no third-party source, image, model, sound or font. A new outside source gets a row in docs/provenance.md
§1h. flight/orbit is MIT: nothing under the GPL, LGPL or CC BY-SA. No new runtime dependency; the page is one file that
opens from file://. Failure is visible: a refusal says why. Original design: no name, place, character or design from a
film or game, in the code or on the screen. Never claim a real vehicle's fidelity. In files, "the owner" or "they"; no
personal names, e-mail addresses or AI model names (the commit trailer is fine). Comments say why, in plain English.
Do not read or copy from the account's other repositories.

**Git.** Commit early, push after every commit, "wip:" where unfinished. Push only to this branch. No pull request (the
integrating session has one). Merge origin/orbit-sketch when it moves in a way that touches this lane, and before
handing over. Never force-push.

**Handing over.** A solid first version within about two hours of the start (the start was 21:00 UTC on 2026-12-23),
then the stretch list. The gate, on the head merged with origin/orbit-sketch: ctest native and WebAssembly all green;
every page test green, one file at a time (`cd web; for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f"; done`);
a README section (what it does, its numbers, how they were measured); INVARIANTS.md rows for what it promises and for
the gaps. Screenshots in Chromium (`NODE_PATH=$(npm root -g)`, a small window, up to a minute a frame), opened and judged
hard. A fresh subagent attacks the work; fix what it finds. Report with `send_message` to `@parent`, under 300 words:
branch and head, what works with measured numbers, what does not, files touched outside the ownership, what is next.
Report at the first handover, at each later milestone worth merging, at once if blocked.

**Asked by the owner in the session.** Keep these notes up to date and durable, so that work resumes at full quality
after a compaction. Scripts that measure should finish in about a minute; run independent slow checks side by side
(four cores); never skip a check to save time.

## 2 · State

- 2026-12-23 21:23 UTC: the contracts commit (8acf1c7) landed and this branch stands on it. The mode's slots are
  `core/orbit_tv.h` (readouts, reasons), `core/tv_state.h`, `core/tv.cpp` (tvReset, tvPilot, tvWriteOut, tvHash, oc_tv),
  `core/exports/tv.txt`, `test/test_tv.cpp`, `web/src/tv-hud.js`, `web/src/tv-view.js`; `contracts.test.mjs` holds the
  page's names equal to the header's, so a readout added there is added to `TV_OUT` too.
- The law and the air past the burst fly in a scratch prototype (not in the repository yet); section 4 has the design,
  section 5 what it measured. **Next: port it into the slots.**

## 3 · Facts that were measured before any change

- `orbit_run 10 760`: max q 36,568 Pa, max g 2.09, hash 7b2cae00. The fingerprint tool's 3,985 lines are the baseline: it
  must stay identical, byte for byte, built before and after.
- The attack of every existing flight (dynamic pressure over 1 Pa), by Mach: at most 20.9 degrees below Mach 1.5 on the
  crew's flights, 27.9 on the hand-flown ones of test_orbit; 28.5 between Mach 2 and 4.2; **past 32 only in the flight
  home's entry, 31.8 at Mach 4.25 to 39.8 at Mach 4.75 and up.** The largest sideslip is 17.2 degrees.
- So the burst starts past 32 degrees and fades out with Mach well below 4.25, and every flight is unchanged. The entry
  keeps the old air on purpose: its guidance and its tests were built on it, and there the leading edge's own Mach number
  is past 1, where the rolled-up vortex that bursts does not form (Miller and Wood).

## 4 · The design

**The air** (`liftDrag`, `airForce`, `airMoment`, `surfaceGrip` in orbit_core.cpp).

- The wing's edge is swept 73.7 degrees (craft-shape.js: 6.3 m of half-span in 21.6 m). Wentz and Kohlman's sharp deltas:
  the burst reaches the trailing edge at 33 degrees of attack for 72.5 of sweep and 35 to 37 for 75; the apex at 50 and
  51 to 55.
- x is where the burst stands, 1 at the trailing edge, 0 at the apex. The flow ahead of it is conical, so the wing ahead
  of it carries x squared of the old normal force; behind it a stalled plate's, CN 1.11 + 0.018 AR = 1.149 broadside
  (Viterna and Corrigan), with something left of the swirl (Wentz's 72.5 degree wing has CN 1.3 to 1.4 at 50 to 62
  degrees).
- Flying backward at a small angle the wing lifts again with the same slope (the reverse-flow theorem, Brown) and no
  vortices. Past 20 degrees of sideslip the wing answers to the flow across it, not to alpha.
- The push stands further aft the more broadside the craft is (Ortiz: 0.42 of the chord at 40 degrees, 0.50 at 90), so the
  moment is always nose-down toward the wind: there is no deep stall to be locked in. The roll damping goes as the burst
  crosses; the fins are shaded; the surfaces keep a quarter of their power broadside, the rudder a tenth (TP-1538 has a
  fighter's roll control at a third at 40 degrees and a fifth at 60, its rudder at nothing at 60).

**The drive.** Two bells 16.3 m behind the centre of mass and 1.35 m either side of it (craft-shape.js), 20 degrees each
way at 60 deg/s (flown hardware: F-15 ACTIVE's nozzles 20 degrees; X-31's vanes 60 deg/s; the HARV's 80). At full thrust
1.57 rad/s2 in pitch, 1.41 in yaw, 0.82 in roll with the bells apart. The push is real: a nose-up turn pushes the tail
down. With the swivel out, the lift nozzle 10 m ahead balances the bells.

**The law.** The stick asks for body rates, held inside what the craft can stop; the bells and the surfaces share each
moment by what each can give; hands off, the attitude is held. Limits: 9 g on the wing (attack is not limited, load is);
the sideslip the roll control can hold; two rates at once that would tumble it (inertia coupling). The swivel carries the
weight the wings cannot, against a sink. **The hang**: slow, nose high, the throttle near the weight: the law takes the
throttle, holds the height, kills the drift and stands the craft up; yaw then turns it about the vertical. **The way
back**: when the mode ends past the stall a recovery flies the craft to level flight before the normal law has it: on the
drive if the throttle is open, by a dive if it is shut.

**Names.** A figure is called what it is (cobra, tail slide, flat spin, somersault, post-stall turn), never after a person.

## 5 · Measured in the prototype (45 t, from 1,000 m)

- 100 m/s, full thrust, stick back: 8 to 88 degrees of pitch in 1.7 s, past 90 degrees of attack, back level at 5.4 s;
  speed 114 to 63 m/s; the load peaks at 4.5 g.
- Throttle at 0.62 and the nose pulled up at 100 m/s: standing still on the thrust 15 s later, height steady to 0.1 m.
- A held pull is a somersault every 6 s. A full roll takes 2 s.
- With the new air every existing flight is unchanged: hash 7b2cae00 and the fingerprint identical.

## 6 · Next, in order

1. The burst's angles and the swirl from the sources above; port the air, prove the fingerprint identical, commit.
2. Port the drive and the law; tests as physics, each shown able to fail; commit.
3. The display; screenshots; page tests.
4. README, INVARIANTS, provenance rows (section 7 has the citations). The gate. An attacker subagent. Report.
5. Stretch: the airshow, the coach.

## 7 · Sources, read and checked (for provenance §1h)

- Wentz and Kohlman, NASA-CR-98737, 1968 (NTRS 19690005430): burst at the trailing edge / at the apex by sweep: 60: 14 /
  33-34; 65: 19 / 38-40; 70: 29 / 46-47; 72.5: 33 / 50; 75: 35-37 / 51-55 degrees. Journal: J. Aircraft 8(3), 156-161, 1971.
- Viterna and Corrigan, NASA CP-2230, 69-85, 1982 (NTRS 19830010962): CDmax = 1.11 + 0.018 AR.
- Ortiz, Rival and Wood, Energies 8(4), 2438-2453, 2015, CC BY 4.0: CD at 90 degrees 1.08 to 1.10 at AR 1.7 to 2.5; the
  centre of pressure 0.20 of the chord at 0, 0.35 at 25, 0.42 at 40, 0.50 at 90 degrees (AR 1).
- Nguyen and others, NASA TP-1538, 1979 (NTRS 19800005879): a fighter's controls past the stall (numbers in section 4).
- Polhamus, NASA TN D-3767, 1966 (NTRS 19670003842): already cited for the lift.
- Brown, NACA Report 986, 1950 (NTRS 19930092046): the reversibility theorem.
- Miller and Wood, NASA TP-2430, 1985 (NTRS 19850021609): the lee side at supersonic speed. Craven and Alexander, College of
  Aeronautics Note Aero 158, 1963, found a burst at Mach 2 (abstract only): so the fade with Mach is a choice, said openly.
- Orme and others, NASA/TM-1998-206558 (NTRS 19980228162), F-15 ACTIVE: 20 degrees any way. Iliff and Wang,
  NASA/TP-97-206539 (NTRS 19980007172), the HARV's vanes 80 deg/s. Bosworth and Stoliker, NASA TP-3624, 1996 (NTRS
  19960029101), the X-31's paddles 35 degrees at 60 deg/s.
- Snell, Enns and Garrard, J. Guidance, Control, and Dynamics 15(4), 976-984, 1992: dynamic inversion past the stall.
- Herbst, J. Aircraft 17(8), 561-566, 1980 and 20(7), 594-598, 1983: what a post-stall turn gains.
- Goman and Khrabrov, J. Aircraft 31(5), 1109-1115, 1994: the burst's lag behind the attack (not modelled: a gap to state).

## 8 · Traps

- `pilot()` calls `tvPilot` only while the mode is on: a recovery after it is switched off needs the call too.
- Below the burst the arithmetic must be the old one, not merely equal: no new term added as `+ 0 * x`.
- `test_invariants.cpp`'s `forcesOn` restates the force model with `oc::liftDrag`: a new force goes there too.
- Euler angles flip past the vertical: judge a figure by attack and the nose's direction, not by pitch and bank.
- `cd` outside the repository resets the shell's folder: use absolute paths.
