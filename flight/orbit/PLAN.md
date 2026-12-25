# Runway to Ring: the plan to finish it

State: 25 December 2026, 05:15 UTC. Written for somebody with no memory of any of this: a Claude session on another machine, or a person.

**Since 01:00 the work has gone on in a session that cannot push to GitHub.** All eight merges of section 4 are made there, **release 1 (steps 1 to 5) is made, tested whole and with the owner as a zip (05:06)**, and its line comes as a git bundle, not from GitHub: see "Where the newest line is", below the branches. `CONTINUE.md`, under Now, has what is red and who has it.

## 1. What it is

A browser game in one HTML file. A spaceplane takes off from a runway in Dallas, climbs to orbit, lands inside a turning wheel ten kilometres across, and flies home. The core is C++17 (native and WebAssembly), the page is three.js. Everything is in `flight/orbit` of https://github.com/bochen2029-pixel/a32x-cbt and is MIT.

## 2. How to pick it up

```bash
git clone https://github.com/bochen2029-pixel/a32x-cbt && cd a32x-cbt && git switch wip/next
```

```bash
bash flight/orbit/tools/setup.sh
```

The second one needs Linux, or Windows with WSL (Ubuntu); the first time it takes about ten minutes and 2 GB. The game is then `flight/orbit/build-web/index.html`.

Say this to a Claude session in that folder:

> Read CLAUDE.md, flight/orbit/PLAN.md and flight/orbit/CONTINUE.md. Do section 4 of the plan in its order, check each step as section 5 says, release as section 6 says. Decide for yourself, look at every picture before you call it good, and commit and push often.

| branch | what it is |
|---|---|
| `orbit-sketch` | released at 00:05 on 25 December, tested whole; the draft pull request |
| `integration/wip` | newer: six missions, the new sonic boom, people. All 642 core tests green; the page's tests not run whole yet |
| `wip/next` | on GitHub, at be2fda4: also the deep air, the landing that solves its way down, the new sounds. It builds, natively and as WebAssembly, and its flight ends on the hash below |

**Where the newest line is.** Not on GitHub: in the owner's private artifact "Runway to Ring: hand-over bundles" (https://claude.ai/artifact/HvidK7tXk3ZMbyEgUm4n9Q), as git bundles in base64. In a clone that has fetched every branch:

```bash
base64 -d wip-next.bundle.b64.txt > wip-next.bundle && git bundle verify wip-next.bundle && git fetch wip-next.bundle wip/next:wip/next
```

| in the bundles | what it is |
|---|---|
| `wip/next` | GitHub's `wip/next` and steps 2 to 8 of section 4 on it, and what has been mended since |
| `release-1` | release 1 as it was zipped at 05:06 (3e35455d): steps 1 to 5 only, with every mend they wanted and the words step 1 owed |

## 3. Done

- The whole flight, by hand, by a crew, or as a tour. Twelve places to begin at.
- A fighter's free stick, thrust vectoring, stalls allowed, and a guard that does not let it crash (on release 1: 1,686 attack flights, three lost, each with an empty tank; but see section 8 for the wheels).
- Mountains and a gorge, the Gulf with an oil platform, a wave of 111 m, the towers of Dallas, all of it solid.
- The new sonic boom, every time Mach 1 is passed.
- Six missions with scoring: First Light, Between Appointments, The Milk Run, House Call, Knock Gently, The Quiet One. On `wip/next` a seventh, Twenty Seconds, and The Milk Run is the Range's own.
- People who run, hold on in the wind of the jets, wave and climb aboard.

## 4. Left to do, in this order

Merge the commit named here, not whatever the branch has moved on to since. **Steps 1 to 8 are merged (25 December, 03:40), each at the commit named; what each still owes is said under it, and in `CONTINUE.md`.**

1. **Deep air, live landing, sound.** Merged on `wip/next` (afc39a3). Build it, fly `?scene=approach`, look. Its own tests: `ctest -R "autoland|ring_air|deck|scene"`. Still to write: README, INVARIANTS O26 to O29 and `RING_AIR_SPEC.md` section 4 describe the old landing. **Done: built, flown, looked at (it lands at 0.25 m/s, 0.1 m off the pad); its four red tests and the page's three mended; its words written, every figure from tests run on the release line. Open, and written down: a first way that jams when it is joined 2.6 km out or further (INVARIANTS G66), and the 20 of 91 broken laws that no test catches (G65).**
2. **The boom's last touches,** `lane/sonic-boom` 68a99b5. No conflicts. **Done: merged, and its gap mended (wherever a frame took 0.06 s or more the tail's shell was let go by an eye that was about to brake): 0.38 s apart on any machine.**
3. **The Unreal package,** `lane/unreal` c8d7303. No conflicts. `node flight/orbit/unreal/tools/package-craft.mjs` then makes the whole zip. **Merged, and the zip made and with the owner (third edition, before steps 5 to 8).**
4. **The plumes in the deep air,** `lane/craft-fx` 1e195ab. Conflicts in INVARIANTS.md (keep both, renumber) and `core/orbit_core.cpp` (`lieStill` is in already: keep the main line's). **Merged.**
5. **No more waiting, twice the speed on the deck,** `lane/speed` 35e81e8. Conflicts in `boom-draw.js`, `boom-view.js`, `main.js`. Keep the boom's pictures exactly as they are on the main line, but make them ahead of time, a step a frame, as `lane/speed` does. Nothing may stop to prepare graphics at Mach 1. **Merged so, and Mach 1 looked at, at medium and low. In software nothing is made ahead unless the address has `&warm`: judge it on a real card.**
6. **The mountains' second coat,** `lane/mountains` a0d613a: river, bridge, village, huts, waterfalls, clouds. Conflicts in `core/skyline.cpp` and `hours.js`: keep both sides. **Done: merged, the gorge looked at, its gate green on this line, The Milk Run flown on the place as it is, HEIGHT over the ground, its words written, nothing waited for at a start there. Its lane goes on with the pictures that are poor (the river in shadow, the village into the Sun).**
7. **The mission "Twenty Seconds", with the hover and the platform's crew,** all three in `lane/game` b6d02be: land on the platform by the hover, hold while nine people run aboard, leave over the crest of the wave. Two made-up pilots fly it whole; no tests run on it as a whole yet. Conflicts in `features.js`, `front.js`, `game.test.mjs`: keep both sides. Look at it: `?job=twenty-seconds`. **Merged, with the Unreal wrappers and readouts the new parts of the core wanted; flown whole by a coarse hand with the ship there, and mended until it could be done (the hover's hour said, twenty seconds more, the nine's last moment 13 s before the crest); the hover written down. Owed (its lane has it): Stones hooked up.**
8. **The supply ship at the platform,** `lane/ocean` ad32d78. Conflicts in `core/sea.*`, `core/skyline.cpp`, `core/orbit_core.cpp`. **Merged; its tests and the skyline's pass.**
9. **The Ring's scenery:** six finished files that exist only on that session's cloud machine. The owner has to type yes there: https://claude.ai/code/session_01E4nrb9jXtxspXPP985d1FG **Not done. Nine commits of `lane/ring-scenery` are on GitHub on no plan (the walls' depth and arcades, mist, the lake's swell, gardens): to be tried after the releases.**

## 5. Checks, after every step

```bash
cmake -S flight/orbit -B flight/orbit/build && cmake --build flight/orbit/build -j4 && flight/orbit/build/orbit_run 10 760
```

It must end with hash `7b2cae00` (another number under Visual Studio, with the same figures).

```bash
ctest --test-dir flight/orbit/build -j4
```

```bash
cd flight/orbit/web && for f in test/*.test.mjs; do node --test --test-timeout=900000 "$f"; done
```

- Known red: `earth-half` and `ring-far`, both the look of the lowest quality only.
- Give a round a machine of its own. On one machine of four cores beside other work it takes over an hour, and the page's tests that go by a frame's time turn red by load alone; on a machine that does nothing else the page's files take about twenty-five minutes in two halves, the core's tests eighteen natively and twenty as WebAssembly.
- Then open the page and look: the title, `?scene=approach`, `range`, `gulf`, `streets`, the first mission. A green test says nothing about a picture.
- After any change to the guard, the stick or the ground: `attack.cpp` and `city.cpp` in `.lane/integration/`, with free hands. No crash allowed, except with an empty tank.

## 6. Release

1. Everything in section 5 green on one commit.
2. Zip: the page as `Runway to Ring.html`, the licence, and the READ ME from `.lane/integration/zip-readme.txt`. Try it offline with `ziptest.cjs`.
3. Update the hosted page: https://claude.ai/artifact/PB6pcca87oqNiikJSXQRbo (the first account's; the session that cannot push keeps the newest line's page at https://claude.ai/artifact/AWwSNLCDTYqz2CM4Z4tWsq)
4. Push the commit to `orbit-sketch`, and write what changed into `CONTINUE.md`. The pull request is merged only on the owner's word.

Release after steps 1 to 5, again after 6 to 8. Smaller and sooner is better than everything at once. **Release 1 (steps 1 to 5) was made at 05:06 on 25 December from `release-1`; `CONTINUE.md` has what was run on it. Its commit is not on `orbit-sketch`: that session cannot push.**

## 7. After that

- **Missions still to make** (`handoff/THE_GAME.md`): The Ledge (needs the hover), Night Shift and Once Round (need the deep air), Stones (its core is done on `lane/game`, the page is not), Eye (needs the storm), and All of It, last.
- **The storm and a shore** for the Gulf (`handoff/OCEAN.md`).
- **The space manual**, second edition, half written on `lane/manual` a02f996, then its PDF.
- **A repository of its own**, `runway-to-ring`: the owner creates it, then `node flight/orbit/tools/standalone.mjs --force` and push.
- **A stranger's first hour with it,** on a real graphics card. Ask three things: does it run smoothly, what moved you, where were you bored.

## 8. Known and open

- Nothing has run on a real graphics card or through Direct3D yet.
- With an empty tank the guard cannot save every landing, and it does not lower the wheels by itself.
- **With the wheels down, slow, upright and not over water, the guard takes the craft to be landing and flares it onto whatever is there:** a mountainside, a street. Attacked at every place of the newest line, that is most of what was wrecked with propellant in the tank (Dallas 16 of 1,191 flights, the Range 21 of 431). A lane is mending it; until it is in, no release may say the guard cannot be beaten.
- The great wave does not read as a wall of water from low over the sea: a stranger saw a raised dark horizon.
- The guard still takes the craft for a moment in some slow landings by hand.
- In the mountains HEIGHT counts from the sea, not from the ground (release 1; mended on `wip/next`).
- As WebAssembly the core's tests are 548 of 549 on release 1: `free.not_set_down_spinning`. On the newest line two more are red as WebAssembly only (the hover's mark, Stones' third lot).

## 9. Rules that made it good

- The same inputs give the same flight, bit for bit. Steps of 0.02 s, all state in one struct, no clock.
- A test with every change, shown able to fail.
- Written from the physics, not copied from other code. No third-party source or art, nothing GPL in `flight/orbit`, nothing recognisable from a film or a game, no claim to be a real vehicle.
- What fails says so on the screen.

## 10. The ideas, to use anywhere

- **Never crash, without limits.** Before each step of the pilot's, fly it on a copy and ask: from where it leads, does the best recovery still miss everything? If yes, the pilot has the step, whatever it is. If no, the recovery flies until the way is clear, then gives the craft straight back. The limit is never on the stick, only on the last moment.
- **One ground.** One function, `groundHeight(place, time)`, for hills, towers, water and waves. Drawing, collision and guard all ask it, so nothing is a ghost.
- **Magic air in a wheel.** Density over the floor's own: `exp(-h/75) * (1 - (h/300)^4)^2`, with h in metres, and nothing from 300 m up. It turns with the wheel.
- **A landing that solves itself.** Five times a second, from where the craft really is, in the wind it really has, solve the whole way down again (a point with a nose; iterated linear-quadratic control). Take the new way only if it can be flown, else keep the last one. Draw it ahead of the craft. In its tests' two pools of a hundred draws each, in still air, all two hundred land.
- **A boom that is true.** Mach 1 is `sqrt(1.4 * 287.05 * T)` with T the air's temperature there in kelvin: 340 m/s at sea level, 295 at 11 km. Two shocks, nose and tail. Each is seen, felt and heard when it reaches the eye and the ear, so somebody on the ground hears both later.
- **Nerve.** Points for flying near, fast, inverted, on edge. A chain is worth its points times the number of different things in it. It is lost only when the guard has to save you, so daring pays and carelessness costs.
- **A wave that is a place.** 111 m of water, solid, on a clock everybody can see. The fear comes from the two minutes before it.
