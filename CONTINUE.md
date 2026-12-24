# Where the parallel push stands

For the integrating session, and for anyone who picks this up cold: read this first, then act. It says what is being
built, by which session on which branch, how the pieces come together, the rules, and what is still open. It is kept
up to date at each milestone; the newest state is under **Now**. When the push is over this file goes.

## Now

*2026-12-23, 23:55 UTC. If you are the integrating session with your memory summarised: read this whole file, then `git log
--oneline -15`, `git status`, `ReadNotifications` until none remain, and the lanes' heads; then go on at **Next**.*

**The owner has a page** (https://claude.ai/artifact/PB6pcca87oqNiikJSXQRbo, version 1798068008-7699, from fa909ce) **and a zip of
the same page to keep** (asked for at 23:21; made by copying `build-web/index.html`, `LICENSE` and `.lane/integration/zip-readme.txt`
into a folder and zipping it; tried from the unpacked folder with the network off by `ziptest.cjs`). They were told a fresh zip
follows with the guard, the new deck and the eye-level graphics. They want as much done as can be by 6 p.m. their time, and
wrote "good work, keep going!!!!".

**One thing told wrongly and to be put right in the zip's words**: at START AT 6 (Into the Ring) the autoland is flying already;
Shift-C there waves off (it still lands, from the hover). Watch it, or Space to fly it by hand. The owner has been told in passing.

- Work stands on `integration/wip` (GitHub), ahead of `orbit-sketch` (6510553, what the page is made of); `orbit-sketch` follows
  when the suites are green. In it at 690c294: ring-air 81a110b, autoland 9105b34, autoland-display ac06cfe, thrust-vectoring
  16bdde1, sonic-boom 991d1aa, craft-fx cd51bde, earth 60d4943, ring-scenery b2026b4, ring-ground c70581f, walk 4d8f433, sound
  3afca22, pads-scenes c78b94f. A round of both suites on it began at 23:53 (`round.sh`).
- Not in: **flight-deck** (145b6af and after; asked at 23:26 to merge integration/wip itself, for ring-scenery had made a second
  deck: flight-deck's wins, the best of the other's goes into it; FEATURES order given), **guard** (see below), unreal 2b98491
  (second handover, fit to merge: `ORBIT_UNREAL=OFF` leaves it out; wrap-core and Readouts.h as before), manual.
- **The guard attacked from outside** (`.lane/integration/attack.cpp`, kinds held, player, nocrew, worst, worstgear, dives, land; at
  087dd76): no crash in 900 minutes with a person flying; 20 crashes in 300 flights where Space or R hands a dive near the
  ground to a crew, or a person takes it back seconds before the ground; one belly landing with the tank dry (dives #21); a few
  scrapes. Told to the lane at 23:42: the crew gets the craft only when the recovery is done. Merge when that is closed, and
  attack the merged core again before the owner gets it.
- ring-air flew the open Ring by real keys and is putting right what is wrong by hand (the lever staying up in the hold, the
  view's up, no height shown: `ring-fly.js`), and will build the guard's recovery for the Ring's band behind the same switch.
- Two replays of a landing were made: pads-scenes' (`[`, any landing) and autoland-display's film (after an approach); both in,
  one command: the film when it is the last landing's.
- `inv.py <lane>` settles INVARIANTS.md in a merge by what a row promises, not by its number.

**The second wave**, launched at 23:28 on integration/wip, rules in `.lane/BRIEF.md`:

| # | lane | branch | session | does |
|---|---|---|---|---|
| 17 | playtest | `lane/playtest` | session_01E4nrb9a5sW3DPM6uo1nvgR | the first person to play it whole, by real keys; fixes what is small |
| 18 | speed | `lane/speed` | session_01E4nrb85Pw8JSTDqMZUnL9M | cost per tier and place against 8acf1c7, hitches, start-up, leaks; makes it faster |
| 19 | audit | `lane/audit` | session_01E4nrb7YgEcUTaWdtS8Mftp | the physics checked by someone who did not write it; test_audit.cpp |
| 20 | look | `lane/look` | session_01E4nrbBAKBnMPZSn7q5yziA | the first second, one exposure and one camera for all parts, what looks cheap |

**Next**

1. Results of the round; fix what the merge broke; look at the page (menu, ground view and back, deck, floor, Mach 1); fast-forward
   `orbit-sketch`; update the page and send a fresh zip.
2. Merge flight-deck, then the guard (attack again), then unreal, then what the second wave finds.
3. Tell the manual the commit for its final plates.

Tools of the integrating session, kept in `.lane/integration/` (their paths point at a scratchpad: set `S` and `R` at their top):
`trial.sh "<lanes>"` merges lanes in a throwaway worktree and builds; `m.sh` defines `m <lane> <words>`, which merges for good;
`mm.sh` defines `mm <lane> <words>` (starts a merge and shows its conflicts) and `mc` (finishes it);
`res.py <file> AB,BA,A,B` keeps both sides of conflicts in the order given; `round.sh` builds everything and runs both suites; `pages.sh <orbit> <logs>` runs the page suite in
three streams; `pick.py` sets chosen moments before beside after; the `.cjs` files photograph the menu, Mach 1, thrust vectoring
and the open Ring. `tools/moments.mjs` is in the tree; its baseline pictures are made from the page of 8acf1c7.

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

Still open from November: a public repository of its own, `runway-to-ring`. The owner said yes. Only the owner can create it,
in a form that the `offer_new_repository` tool shows them; then push `orbit-standalone:main` to it.

## Lanes

Each has its own cloud machine and pushes only to its own branch. Sessions open at `https://claude.ai/code/<session>`.

| # | lane | branch | session | builds | state |
|---|---|---|---|---|---|
| 1 | ring-air | `lane/ring-air` | session_01E4nrbB2KEE26PEMHHnLJgg | the open Ring's shape in the core (no roof, no bulkheads, yokes), its air's forces, the jets' suck-down | first handover 22:00; merged; its review's findings in |
| 2 | autoland | `lane/autoland` | session_01E4nrbABJgyGwqfFi4VRmtQ | the autoland's guidance in the core | merged; flies hold point to pad, any pad, wave-off, by hand |
| 3 | thrust-vectoring | `lane/thrust-vectoring` | session_01E4nrb6cgKRBmS38BYLKFSs | the law past the stall, the aerodynamics to 180°, its display | merged at d1e8590; its fixes to come |
| 4 | ring-scenery | `lane/ring-scenery` | session_01E4nrb9jXtxspXPP985d1FG | the open Ring as a landscape: land, light, haze | merged |
| 5 | craft-fx | `lane/craft-fx` | session_01E4nrb6rdTbMdLaobe5Dcyk | the craft's model, plume, vortices, entry, lights; pipeline and tiers | first handover 22:31; merged; the cockpit next |
| 6 | earth | `lane/earth` | session_01E4nrb8YHhHC3RePXa1nM1N | the atmosphere first, then clouds, land, sea, night | merged; its handover is near |
| 7 | autoland-display | `lane/autoland-display` | session_01E4nrb9JLqSwN4d6mFhN3Uo | the autoland's controls, display, gates, camera, tour, map | merged |
| 8 | pads-scenes | `lane/pads-scenes` | session_01E4nrbA6v29CCkPbjikqQbt | start points first, then stick and throttle, then the first ten seconds | handovers 21:57 and since; merged |
| 9 | sound | `lane/sound` | session_01E4nrb9ZLjcwoCDTpYNsGpV | the Ring's air by ear, thrust vectoring, the whole flight, alerts | merged; levels with sonic-boom open |
| 10 | walk | `lane/walk` | session_01E4nrb7xTUXuszxzTx8LkQH | stepping out on the deck and boarding, the ball, the terminal | merged |
| 11 | unreal | `lane/unreal` | session_01E4nrbAnG99q7Nr5mTBbGnU | the Unreal plugin's first slice, its engine-free part tested | running; the bridge tested, the engine side against stand-ins |
| 12 | sonic-boom | `lane/sonic-boom` | session_01E4nrb97s3Tc5VtX94nDMrR | Mach 1: the physics, the sound, the shake, the waves | merged; a new table for the new craft and one false boom to fix |
| 13 | manual | `lane/manual` | session_01E4nrb6jMecBbKohFskD4im | the guide redesigned; its last plates wait for the merged build | full draft sent to the owner 22:18, 65 pages; follows orbit-sketch |
| 14 | ring-ground | `lane/ring-ground` | session_01E4nrb7GX99GQTfLy2YDb4D | the Ring at eye level: light, shadows, materials, trees, water, the town | running, pushes often |
| 15 | guard | `lane/guard` | session_01E4nrb7gbyqMdk1kogj667y | the fly-by-wire that will not let the craft hit the ground; on by default, Shift-G | running; lands without power already |
| 16 | flight-deck | `lane/flight-deck` | session_01E4nrbATKNBmwwGquDLXvwL | the deck as a place: light with sources, plating, pads, crew, trucks | running, pushes often |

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
   b3921353-b829-4240-ae83-b213319c961a, base version for the next update 1798068008-7699; never while a key on the page answers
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
- Commit and push often: a machine or a usage limit can end any session without notice. The week's allowance resets on
  2026-12-24 at 00:00 UTC.
