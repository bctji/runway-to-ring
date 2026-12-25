# Runway to Ring: the plan to finish it

State: 25 December 2026, 01:00 UTC. Written for somebody with no memory of any of this: a Claude session on another machine, or a person.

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
| `wip/next` | newest: also the deep air, the landing that solves its way down, the new sounds. Merged, not built yet. If it does not build, start from `integration/wip` |

## 3. Done

- The whole flight, by hand, by a crew, or as a tour. Twelve places to begin at.
- A fighter's free stick, thrust vectoring, stalls allowed, and a guard that does not let it crash (650 attack flights, none lost).
- Mountains and a gorge, the Gulf with an oil platform, a wave of 111 m, the towers of Dallas, all of it solid.
- The new sonic boom, every time Mach 1 is passed.
- Six missions with scoring: First Light, Between Appointments, The Milk Run, House Call, Knock Gently, The Quiet One.
- People who run, hold on in the wind of the jets, wave and climb aboard.

## 4. Left to do, in this order

Merge the commit named here, not whatever the branch has moved on to since.

1. **Deep air, live landing, sound.** Merged on `wip/next` (afc39a3). Build it, fly `?scene=approach`, look. Its own tests: `ctest -R "autoland|ring_air|deck|scene"`. Still to write: README, INVARIANTS O26 to O29 and `RING_AIR_SPEC.md` section 4 describe the old landing.
2. **The boom's last touches,** `lane/sonic-boom` 68a99b5. No conflicts.
3. **The Unreal package,** `lane/unreal` c8d7303. No conflicts. `node flight/orbit/unreal/tools/package-craft.mjs` then makes the whole zip.
4. **The plumes in the deep air,** `lane/craft-fx` 1e195ab. Conflicts in INVARIANTS.md (keep both, renumber) and `core/orbit_core.cpp` (`lieStill` is in already: keep the main line's).
5. **No more waiting, twice the speed on the deck,** `lane/speed` 35e81e8. Conflicts in `boom-draw.js`, `boom-view.js`, `main.js`. Keep the boom's pictures exactly as they are on the main line, but make them ahead of time, a step a frame, as `lane/speed` does. Nothing may stop to prepare graphics at Mach 1.
6. **The mountains' second coat,** `lane/mountains` a0d613a: river, bridge, village, huts, waterfalls, clouds. Conflicts in `core/skyline.cpp` and `hours.js`: keep both sides.
7. **The mission "Twenty Seconds", with the hover and the platform's crew,** all three in `lane/game` b6d02be: land on the platform by the hover, hold while nine people run aboard, leave over the crest of the wave. Two made-up pilots fly it whole; no tests run on it as a whole yet. Conflicts in `features.js`, `front.js`, `game.test.mjs`: keep both sides. Look at it: `?job=twenty-seconds`.
8. **The supply ship at the platform,** `lane/ocean` ad32d78. Conflicts in `core/sea.*`, `core/skyline.cpp`, `core/orbit_core.cpp`.
9. **The Ring's scenery:** six finished files that exist only on that session's cloud machine. The owner has to type yes there: https://claude.ai/code/session_01E4nrb9jXtxspXPP985d1FG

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
- Then open the page and look: the title, `?scene=approach`, `range`, `gulf`, `streets`, the first mission. A green test says nothing about a picture.
- After any change to the guard, the stick or the ground: `attack.cpp` and `city.cpp` in `.lane/integration/`, with free hands. No crash allowed, except with an empty tank.

## 6. Release

1. Everything in section 5 green on one commit.
2. Zip: the page as `Runway to Ring.html`, the licence, and the READ ME from `.lane/integration/zip-readme.txt`. Try it offline with `ziptest.cjs`.
3. Update the hosted page: https://claude.ai/artifact/PB6pcca87oqNiikJSXQRbo
4. Push the commit to `orbit-sketch`, and write what changed into `CONTINUE.md`. The pull request is merged only on the owner's word.

Release after steps 1 to 5, again after 6 to 8. Smaller and sooner is better than everything at once.

## 7. After that

- **Missions still to make** (`handoff/THE_GAME.md`): The Ledge (needs the hover), Night Shift and Once Round (need the deep air), Stones (its core is done on `lane/game`, the page is not), Eye (needs the storm), and All of It, last.
- **The storm and a shore** for the Gulf (`handoff/OCEAN.md`).
- **The space manual**, second edition, half written on `lane/manual` a02f996, then its PDF.
- **A repository of its own**, `runway-to-ring`: the owner creates it, then `node flight/orbit/tools/standalone.mjs --force` and push.
- **A stranger's first hour with it,** on a real graphics card. Ask three things: does it run smoothly, what moved you, where were you bored.

## 8. Known and open

- Nothing has run on a real graphics card or through Direct3D yet.
- With an empty tank the guard cannot save every landing, and it does not lower the wheels by itself.
- The guard still takes the craft for a moment in some slow landings by hand.
- In the mountains HEIGHT counts from the sea, not from the ground.
- The last merges have not run the core's tests as WebAssembly.

## 9. Rules that made it good

- The same inputs give the same flight, bit for bit. Steps of 0.02 s, all state in one struct, no clock.
- A test with every change, shown able to fail.
- Written from the physics, not copied from other code. No third-party source or art, nothing GPL in `flight/orbit`, nothing recognisable from a film or a game, no claim to be a real vehicle.
- What fails says so on the screen.

## 10. The ideas, to use anywhere

- **Never crash, without limits.** Before each step of the pilot's, fly it on a copy and ask: from where it leads, does the best recovery still miss everything? If yes, the pilot has the step, whatever it is. If no, the recovery flies until the way is clear, then gives the craft straight back. The limit is never on the stick, only on the last moment.
- **One ground.** One function, `groundHeight(place, time)`, for hills, towers, water and waves. Drawing, collision and guard all ask it, so nothing is a ghost.
- **Magic air in a wheel.** Density over the floor's own: `exp(-h/75) * (1 - (h/300)^4)^2`, with h in metres, and nothing from 300 m up. It turns with the wheel.
- **A landing that solves itself.** Five times a second, from where the craft really is, in the wind it really has, solve the whole way down again (a point with a nose; iterated linear-quadratic control). Take the new way only if it can be flown, else keep the last one. Draw it ahead of the craft. It landed 500 of 500 in its test winds.
- **A boom that is true.** Mach 1 is `sqrt(1.4 * 287.05 * T)` with T the air's temperature there in kelvin: 340 m/s at sea level, 295 at 11 km. Two shocks, nose and tail. Each is seen, felt and heard when it reaches the eye and the ear, so somebody on the ground hears both later.
- **Nerve.** Points for flying near, fast, inverted, on edge. A chain is worth its points times the number of different things in it. It is lost only when the guard has to save you, so daring pays and carelessness costs.
- **A wave that is a place.** 111 m of water, solid, on a clock everybody can see. The fear comes from the two minutes before it.
