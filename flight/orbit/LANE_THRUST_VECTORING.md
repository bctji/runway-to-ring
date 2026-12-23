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

## 2 · State (2026-12-23 23:15 UTC)

**Built, tested and pushed.** Everything the brief lists, and both stretch goals:

- the air past the burst (`core/orbit_core.cpp`: `burstShare`, `stalledNormal`, `liftDrag`, `airForce`, `surfaceGrip`,
  `airMoment`; its constants after `CN_BETA` in `core/internal.h`);
- the law (`core/tv.cpp`, `tv_state.h`, `orbit_tv.h`; `tv_internal.h` lends its parts to the display's crew), 26 tests in
  `test/test_tv.cpp`;
- the page's instrument, camera and words (`web/src/tv-hud.js`, `tv-view.js`), and a phone's yaw (`tv-yaw.js`, two lines in
  input.js), 11 tests in `web/test/tv.test.mjs`;
- the display, F4 or SHOW (`core/show.cpp`, `show_state.h`, `orbit_show.h`; `web/src/tv-show.js`, `tv-figures.js`), 6 tests in
  `test/test_show.cpp` and 5 in `web/test/show.test.mjs`;
- the coach (`web/src/tv-coach.js`), 3 tests in `web/test/coach.test.mjs`;
- README "Thrust vectoring", INVARIANTS V1 to V8 and GV1 to GV10, docs/provenance.md §1h "Thrust vectoring".

Merged with origin/orbit-sketch at a2eb90a (ring-air, pads-scenes, craft-fx, sonic-boom, ring-scenery, earth); nothing newer
there at 23:10. The hash is 7b2cae00 and `orbit_fingerprint` identical to what it was before this lane.

**The attack** (a subagent, 22:05 to 22:38) found eleven faults, seven of which lost the craft or broke a promise. All are
fixed, each with a test that fails with the fault put back: R in the middle of a figure crashed one time in three; no way back
over 18 km; a steep climb handed over with the throttle shut; 19 g with two keys, 18 at Mach 4; the stand flickering, and
sliding for good if left banked; the ground left behind by the mode's camera; a bell at 28 degrees; two keys making a third at
a low throttle; the Earth's up used in the Ring's air. INVARIANTS V3 to V8 tell each.

**The gate.** On d1e8590 (before those fixes): native 300 of 300, WebAssembly 300 of 300, page 46 files of 48; the two were
`tv` (the page not rebuilt) and `earth-half`, which fails on orbit-sketch a2eb90a itself (told to the integrating session at
22:41, with a status; **the handover report itself is not sent yet**). On the fixed head: native and WebAssembly running at
23:15, then the page's.

## 3 · Facts that were measured before any change

- `orbit_run 10 760`: max q 36,568 Pa, max g 2.09, hash 7b2cae00. The fingerprint tool's 3,985 lines are the baseline: it
  must stay identical, byte for byte, built before and after.
- The attack of every existing flight (dynamic pressure over 1 Pa), by Mach: at most 20.9 degrees below Mach 1.5 on the
  crew's flights, 27.9 on the hand-flown ones of test_orbit; 28.5 between Mach 2 and 4.2; **past 32 only in the flight
  home's entry, 31.8 at Mach 4.25 to 39.8 at Mach 4.75 and up.** The largest sideslip is 17.2 degrees.
- So the burst starts past 32 degrees and fades out with Mach well below 4.25, and every flight is unchanged. The entry
  keeps the old air on purpose: its guidance and its tests were built on it, and there the leading edge's own Mach number
  is past 1, where the rolled-up vortex that bursts does not form (Miller and Wood).

## 4 · The design, as built (the header, the README's section and V1 to V7 are the full account)

**The air.** The burst stands at the trailing edge at 34 degrees of attack and at the apex at 51 (Wentz and Kohlman, for 73.7
degrees of sweep); the wing ahead of it carries the old force by its share of a cone's area, x squared; behind it a plate's
1.149 (1 + 0.35 cos a). Flying backward the slope is the same (the reverse-flow theorem), with no vortices. Sideways past 20
degrees the wing answers to the flow across it. The push stands further aft the more broadside the craft is, so the moment is
always toward the wind: no deep stall. Below the burst, bit for bit the old expression. Between Mach 1 and 1.5 the burst fades
out, by choice: the flight home's entry flies at 32 to 40 degrees at Mach 4.25 and up on the old air.

**The drive.** Two bells 16.3 m aft and 1.35 m either side, 20 degrees each way at 80 degrees a second; a real push where they
point, and its moment; with the swivel out, the lift nozzle 10 m ahead balances them.

**The law.** `fly`: stick to body rates (180 roll, 60 pitch and yaw, on stops the craft can halt from in 30 and 15 degrees,
less what the air's own moment would add); a dynamic inversion shared out by authority; let go, a held attitude led by the
stick, so a tap ends where it says. The yaw alone goes about the vertical up to 100 m/s and fades to the craft's axis by 150.
`answered` holds two fast rates back to what can answer the moment they make; `bounded` keeps 9 g and the sideslip the roll
control can hold; they only ever take away. The swivel works against a sink only. The hang: throttle near the weight, nose high
and slow, the law stands the craft on its thrust and holds the height; judged by the attitude it keeps, not the one it leans to.
`bringBack`: from anywhere under 60 km to level flight, on the drive if it is lit, by a dive if it is not, down first where the
air is too thin; and handed over only at a pitch the throttle can hold (`keeps`), for the normal law keeps the one it is given.

**The display.** `showCrew` flies the same stick, all the way or not at all, by what it sees. Parts of a figure: 0 brought to
where it starts (`bring`), 1 up the figure's own; -1 settling (`bringBack`), -2 and -3 turned back over the top and underneath.

**Names.** A figure is called what it is (cobra, tail slide, flat spin, somersault, right round), never after a person.

**Letters.** V and GV rows in INVARIANTS.md, so as not to clash with the other lanes' (pads-scenes has O19, G21 to G23).

## 5 · Measured

README.md, "Thrust vectoring", has every number, taken from the tests on this head; `build/test_tv <name>` and
`build/test_show <name>` print them again. Deliberate breakages: 54 of the mode, 13 of the display and 19 of the page's modules,
all caught. The scripts lived in the scratchpad: each copies core/ (or web/), changes one line, builds the one test that should
see it, and runs it.

## 6 · Next

1. The gate on the fixed head: `ctest --test-dir build -j3`, `ctest --test-dir build-wasm -j3`, every page test one file at a
   time (those with a browser in one line, the rest in another).
2. The handover report to `@parent`, under 300 words. To pass on:
   - `core/autoland.cpp`'s own `airPush` rebuilds the force from `liftDrag`; past the burst or 20 degrees of slip it should call
     `airForce`, as the plant now does;
   - the crew's own take-off dips the bells' lips 0.6 m into the runway at rotation (old, GV6);
   - craft-fx: with `gimbalRoll` the two bells differ (left minus, right plus); `core.tv` has pitch, yaw and roll;
   - to check, then tell: sky.js puts the page's lens back every frame after boom-view.js's `pose` has narrowed it, so the view of
     the sound barrier from the ground may be drawn at 60 degrees;
   - touched outside the lane: internal.h, orbit_core.h (`OC_AUTO_SHOW`), orbit_core.cpp's deriv, rateLoop, stepOnce and
     oc_auto, test_invariants.cpp, web/src/fd-view.js, core.js (`AUTO.show`), features.js (tv and showing, before ret), input.js
     (the yaw strip's two lines, three rows of help), scenes-cards.js (F4 on the runway's card), alive.test.mjs (one row), README,
     INVARIANTS, docs/provenance.md.
3. Then: a second attack, on the page's side (the display, the coach, the phone), which the first did not reach.
4. Then: the display offered in the tour, if the tour's owner wants it.
