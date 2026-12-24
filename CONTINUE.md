# Where the parallel push stands

For the integrating session, and for anyone who picks this up cold: read this first, then act. It says what is being
built, by which session on which branch, how the pieces come together, the rules, and what is still open. It is kept
up to date at each milestone; the newest state is under **Now**. When the push is over this file goes.

## Now

*2026-12-24, 19:50 UTC. If you are the integrating session with your memory summarised: read this whole file, then `git log
--oneline -15`, `git status`, `ReadNotifications` until none remain, and the lanes' heads; then go on at **Next**.*

**The owner is back** (19:23, after their own machine had been off; nothing here was lost) **and said: go on from where it stopped, "at
highest quality and your own best recommendation".** That is the yes to waking five sessions: look, speed, playtest, audit,
autoland; then the manual. Asked at 19:45: keep this file current, and **send pictures into the chat as the work goes, for they can see
nothing on this machine themselves**. The week's allowance renewed on 2026-12-24 at 00:00 UTC and has to last the week: the lanes get
a bounded task each and stop when it is done. All twenty stood idle at 04:20.

**In hand at this moment, on `integration/wip`: two faults of the guard that the audit had found and pushed (a63ffc1) before the limit
stopped it, both in the page the owner has.** (1) Ordinary hand-flown landings on 17C were taken by it, and one in four flown away
with until the tank was dry: its flare held whatever climb there was, and had no way to give the craft back. Mended: the
flare goes on down (`LOW_OVER`, `DOWN_LEAST`), the craft is given back as soon as the pilot's own hands fly on safely
(`pilotFliesOn`), a slow gentle touch is a landing (`BRUSH`). Now 180 of 180 land, a steady hand is never taken. (2) Straight down
from over 195 km it looked at 45 km, too late: it looks higher the faster the craft falls (`topFor`). Tests `an_ordinary_landing_is_the_pilots`
and `from_the_edge_of_space`, both fail on the old code. **Open: `attack player 20005`**, a wreck just off the runway under the guard's
hand, 83 m/s and 6 m up; find out whether it is new. Then the guard's whole suite, the round, the page, the zip.

**The owner has the fourth updated page** (https://claude.ai/artifact/PB6pcca87oqNiikJSXQRbo, the version is under
**Then, 3**), a zip of it, and a picture of three places before and after. `orbit-sketch` is what the page is made of.
Native ctest 410 of 410; page files 91 of 93. Known red, both the look of the phones' tier only: `earth-half.test.mjs` (the Earth
from half size), `ring-far.test.mjs` (the Ring's night at low 3 parts of 255 warmer than its green, not the 6 it promises).

- **The guard near the Ring is in** (ring-air 4cc1b34, its last: `core/ring_guard.cpp`, behind the same switch) **and so is flying by hand
  in its air** (`web/src/ring-fly.js`). Attacked from outside (`attack.cpp`, kinds `ring`, `ringoff`; `crews` as the fifth argument calls crews
  too): without it 125 of 150 flights by hand at the Ring end in a wreck; with it, on this head, none of 140, and none of 200
  over Dallas. With crews called at random 2 of 60: `ring 7015` and `ring 7051`, the autoland taken up from the middle of
  something else, which it neither refuses nor survives (against INVARIANTS O28; gap GK8): **for the autoland's lane**. At the approach's start point the controls taken for
  0.1 to 30 s and given back land 48 times of 48 with the guard on, 31 of 48 with it off (`handback.cpp`).
- ring-air has stopped, and so has ring-scenery (bb902f0 and after: six files it was told to push; not merged).
- In it: every lane's newest head but these: autoland 05cb3c8 (a departure and a carrier's approach: not handed over),
  autoland-display 6aee47f (a wind on the page: conflict in front.js), look ac089ad (wip: the runway at sunrise), audit a63ffc1, speed ef28177 (wip, just begun), unreal 2b98491 (fit to merge), manual
  a02f996 (second edition, being written).
- **The guard is in, attacked, and mended.** With what a player's keys can do (`.lane/integration/attack.cpp`): 900 flights by a child
  at the keys, crews called and dismissed at random (45 hours), none crashed; keys held, none; 700 dives, 1,992 flights low and
  supersonic, 13 look-ahead adversaries, none; 180 entries flown by hand from orbit to the ground (75 hours), one, a dead-stick landing with the tank
  dry. It had let 13 of the 1,992 through: the bound between its looks was measured to 350 m/s only; mended in `usedUp`,
  held by `guard.low_and_supersonic`. The Ring has a guard of its own, above.
- Two replays: pads-scenes' (`[`, `#btn-replay`, any landing) and autoland-display's film (Shift-V, `#btn-film`, an approach).
- `web/tools/boom-table.mjs` measures the craft's area for the boom again when it is redrawn.
- Known and not mended: the readouts' panel covers the craft in a small window (`]` clears the view); the page has never been drawn
  by a real graphics card or through Direct3D; the flight deck costs 16 to 29 % more at low; the roofed Ring's deck not looked at
  since the merge.

**The second wave**, launched at 23:28 on integration/wip, rules in `.lane/BRIEF.md`:

| # | lane | branch | session | does |
|---|---|---|---|---|
| 17 | playtest | `lane/playtest` | session_01E4nrb9a5sW3DPM6uo1nvgR | the first person to play it whole, by real keys; fixes what is small |
| 18 | speed | `lane/speed` | session_01E4nrb85Pw8JSTDqMZUnL9M | cost per tier and place against 8acf1c7, hitches, start-up, leaks; makes it faster |
| 19 | audit | `lane/audit` | session_01E4nrb7YgEcUTaWdtS8Mftp | the physics checked by someone who did not write it; test_audit.cpp |
| 20 | look | `lane/look` | session_01E4nrbBAKBnMPZSn7q5yziA | the first second, one exposure and one camera for all parts, what looks cheap |

**Next**

1. Finish the guard's mending above; both suites; update the page (base version under **Then, 3**); a zip; pictures into the chat.
2. Wake look, speed, playtest, audit (all begun at 23:28 and hardly under way), autoland (the two wrecks where it is called from the
   middle of something else: `attack ring 7015 7016 1 crews`, `ring 7051`; its departure and carrier's approach, 05cb3c8). Each merges
   `origin/orbit-sketch` first. ring-scenery has six files to save (the walls in eight pieces) and wants the owner's word: it has it now.
3. The manual, once look has settled the picture: its final plates from that commit. unreal 2b98491.
4. At the very end: README, the pull request's words, the lanes' notes out, `orbit-standalone`, the `runway-to-ring` repository.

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

11. (2026-12-24) Pictures and screenshots into the chat, as the work goes: they cannot look into this machine.
12. (2026-12-24) **The Ring's air deep and thickening all the way down, "magic", almost vacuum at the top and full at the floor, and an
   autoland that solves the way down in real time through it.** `handoff/DEEP_AIR.md` has the idea, the decisions and who does what.
13. (2026-12-24) **Real sonic booms, every time Mach 1 is passed upward: a nose boom and a tail boom like the Space Shuttle's, that are
   heard and that look as if something went off.** `handoff/BOOM.md` has what is wanted.

14. (2026-12-24) **Hands like a fighter's, not an airliner's: no limit on roll, pitch or yaw, stunts and stalls allowed, and still no way
   to crash**, by a recovery at the last moment with go-around power. The guard is that already; the hand's law is not (80 degrees of
   pitch, 75 of bank, 12 a second). `handoff/FREE_HANDS.md`.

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
   b3921353-b829-4240-ae83-b213319c961a, base version for the next update 1798086079-e39f; never while a key on the page answers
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
