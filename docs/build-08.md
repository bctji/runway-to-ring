# Rebuild Web Edition 08

These commands run from the repository root. Use a fresh checkout. The tested environment was Windows 11, Node.js 26 and Chrome. The website and offline game use the same self-contained HTML.

## Build from the checked-in modules

```sh
npm ci
npm run build
node tools/web-check.mjs baseline
```

The bundler uses Three.js 0.186.1 and esbuild 0.28.2 from the root lockfile. It resolves the airport and atmosphere sources in `vendor/flight-web/`. It writes `build-web/index.html` and extracts the two embedded simulation modules to `build-web-core/` for testing. No network connection is needed to play the downloaded file.

At the `web-08` tag the HTML should be 8,671,423 bytes with this SHA-256 digest.

```text
b7cd753e17fb2b3cbafbd2eb1a95e7cfcb27d0f460d9987bb0bca8b650e8f164
```

The baseline test verifies [Handover 6](../play/handover-6.html) separately, compares the new page to [the published copy](../play/runway-to-ring.html), checks the embedded modules and reproduces the original crew ascent. If you change the game, review your rebuilt page before deliberately updating the tracked playable copy. Preserve the historical page.

## Recompile the C++ source

The simulation and city collision code are separate WebAssembly modules. For a full rebuild, first install the root dependencies. Supply the Emscripten 6.0.12 compiler as `em++` on PATH, by setting `EMXX`, or as an argument to `node tools/build-flight.mjs`. Activate the toolchain environment and leave `ROLL_FAST` unset so the JavaScript fallback is rebuilt too.

For the city module, use a Clang build with the wasm32 target and wasm-ld. On Windows the build script recognizes Android NDK 27.2.12479018 in the default SDK directory. You can pass a path to clang++ as the first argument to `node tools/build-airspace.mjs`. This compiler emits a freestanding WebAssembly module. The separate tools lockfile supplies Binaryen 134.0.0 for the JavaScript fallback.

```sh
npm ci --prefix tools-local
npm run build:city
npm run build:core
npm run build
node tools/web-check.mjs baseline
```

The generated flight factories are in `web/generated/`. The corresponding city files are `web/src/airspace-module.js` and `web/src/airspace-plain.js`. The CMake flight library excludes the separate city module. Byte-level comparisons are sensitive to compiler versions.

## Check flight behavior

```sh
npm test
node tools/journey07.mjs --lead=.6 --json=proof/pilot.json
node tools/journey07.mjs --keys --json=proof/keys.json
node tools/journey07.mjs --plain --json=proof/plain.json
node tools/journey07.mjs --negative
node web/test/xr-pilot08-route.mjs
node web/test/xr-pilot08-route.mjs --plain
node web/test/xr-pilot08-route.mjs --hz=72 --regrip=.25
node web/test/xr-pilot08-route.mjs --negative
node tools/record-dry08.mjs --json=proof/dry.json
node --test web/test/sonic08.test.mjs
node web/test/windshield-route.mjs
node proof/analyze07.mjs proof/pilot.json proof/keys.json proof/plain.json --stdout
node proof/make-review07.mjs proof/pilot.json proof/review.html
```

Choose unused names for new recordings. The nominal scripted pilot follows cues with a 0.6-second delay. The negative test withholds steering through the turn and should miss the approach. The windshield test reads the rounded control values passed to the drawing functions.

## Check the page in Chrome

Install the separate Playwright dependencies and have Chrome installed. Set the environment variable `QUICK07_DOM=1` before running `npm test` to include the switch panel's optional DOM test. The following additional checks launch a headless browser with an isolated profile.

```sh
npm ci --prefix qa
node qa/edition07.mjs build-web/index.html ui --layout
node qa/headset08.mjs stereo build-web/index.html
node qa/desktop08.mjs joystick build-web/index.html localhost
node qa/box08.mjs build-web/index.html archive
node qa/sonic08.mjs build-web/index.html mach
node web/test/box-review08-browser.mjs proof/dry.json
node qa/edition07.mjs build-web/index.html pilot --hands
node qa/edition07.mjs build-web/index.html demo --flight --live
node qa/walls07.mjs build-web/index.html wallCheck
node web/test/windshield-chrome.mjs build-web/index.html instruments
node proof/review07-audit.mjs proof/review.html proof/pilot.json
```

The tests batch 20 ms simulation steps through long segments and render selected frames. They check the pilot and demo paths, camera controls, replay, moving to the ladder, and whether the walls stay visible under delayed shader readiness. They cannot establish real-time performance, headset comfort or how the controls feel to a human pilot.
