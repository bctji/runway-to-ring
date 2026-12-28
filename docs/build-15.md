# Rebuild Web Edition 15

These commands run from the repository root. Use a fresh checkout. The tested environment was Windows 11, Node.js 26 and Chrome. The website and offline game use the same self-contained HTML.

## Build from the checked-in modules

```sh
npm ci
npm run build
node tools/web-check.mjs baseline
```

The bundler uses Three.js 0.186.1 and esbuild 0.28.2 from the root lockfile. It resolves the airport and atmosphere sources in `vendor/flight-web/`. It writes `build-web/index.html` and extracts the two embedded simulation modules to `build-web-core/` for testing. No network connection is needed to play the downloaded file.

At the `web-15` tag the HTML should be 9,344,321 bytes with this SHA-256 digest.

```text
984f3e11c5fec885059680f67c0ee442445fabfc4f183770797ad5ce5f89f905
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

## Edition 15 traffic and skyline

From the game root after the build, run the focused checks and optionally the Chrome checks below. The latter require the separate QA dependencies and an installed Chrome browser.

```sh
node tools/web-check.mjs airport-traffic15 fleet-view15 fleet-view15-projection skyline15 spot15 station-traffic15 traffic-audio15 traffic-board15 traffic-kernel15
npm ci --prefix qa
node qa/traffic15.mjs
node qa/gallery15.mjs
node qa/headset11.mjs walk15 build-web/index.html --systems
```

The integration test uses real WebGL output with simulated headset and controller poses. It cannot measure the frame rate, comfort or sound of a physical Quest 3. For all optional cockpit controls checks, install the QA dependencies before running the complete suite.

## Cockpit and escape checks

After building the page, run these from the repository root. The first command prints the 35 acoustic section areas sampled from the aircraft geometry. The boom tests compare the flight model with the shape in the renderer.

```sh
node tools/cross-sections13.mjs
node tools/escape-report14.mjs E-01-14.html
node tools/escape-report14.mjs Override-14.html --inverted
node tools/web-check.mjs xr-warning14 xr-recovery14 xr-earth14 xr-movement14
node tools/web-check.mjs boom xr-body13 xr-watch13 xr-escape13 xr-switches13 fx-load13 rescue-review13
```

The [seated pilot](body-13.md), [switches](switches-13.md), [wing effects](wing-13.md) and [escape](escape-14.md) guides explain what to look for. The seat has a separate clock after a hull impact. The regression suite checks that an outcome on the later clock cannot overwrite the final aircraft sample.

The three field checks use real flight inputs with synthetic headset and controller transforms. They check the physical escape handle, an override during a fast Ring pass, the landing panel, empty cell, movement choices, blocked and clear hops, tracking loss, return and retry. Review [warning limits](warning-14.md), [movement](movement-14.md) and [Earth surfaces](earth-14.md).

## Rebuild the equipment tests

The C++17 equipment sources in `core/systems12/sources.txt` are shared by CMake and the web compiler. The web build tracks nested headers by content and names objects by relative path. Leave the plain fallback enabled. It uses the pinned compiler's deprecated WASM=0 mode. The web host integration is in `core/systems_flight.cpp` and the existing flight integrator.

```sh
cmake -S . -B build-sys -DORBIT_UNREAL=OFF
cmake --build build-sys --config Release --target systems12_power systems12_damage
ctest --test-dir build-sys -C Release -R systems12 --output-on-failure
node tools/web-check.mjs airframe12 guard12 systems12 recorder12-systems indication12
node web/test/xr-route10.mjs --systems
node web/test/xr-route10.mjs --systems --hz=72
node web/test/xr-pilot08-route.mjs --systems --plain
node tools/incident12.mjs gear proof/gear12
node tools/incident12.mjs entry proof/entry12
node tools/incident12.mjs transfer proof/transfer12
```

Use a fresh output basename for each incident. The reports contain actual observations of the built game. See [gear and heat](damage-12.md), [power](electrical-12.md) and [recorder](recorder12-systems.md). Once the browser dependencies below are installed, these checks cover the systems controls, controller-only trip and opening skyline.

```sh
node qa/systems12.mjs ship12 build-web/index.html
node qa/headset11.mjs ship12-vr build-web/index.html --systems
node qa/city12.mjs skyline12 low auto high
```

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
node web/test/xr-route10.mjs
node web/test/xr-route10.mjs --plain
node web/test/xr-route10.mjs --hz=72
node tools/record-dry08.mjs --json=proof/dry.json
node --test web/test/sonic08.test.mjs
node web/test/windshield-route.mjs
node proof/analyze07.mjs proof/pilot.json proof/keys.json proof/plain.json --stdout
node proof/make-review07.mjs proof/pilot.json proof/review.html
```

Choose unused names for new recordings. The nominal scripted pilot follows cues with a 0.6-second delay. The negative test withholds steering through the turn and should miss the approach. The windshield test reads the rounded control values passed to the drawing functions.

## Check the page in Chrome

Install the separate Playwright dependencies and have Chrome installed. Set the environment variable `QUICK07_DOM=1` before running `npm test` to include the switch panel's optional DOM test. The following additional checks launch a headless browser with an isolated profile. On Windows, setting `RING_QA_D3D=1` selects Direct3D 11 for the scripts in `qa/`. Leave it unset for the original browser defaults. Run one browser test at a time.

```sh
npm ci --prefix qa
node qa/cockpit13.mjs cockpit13 build-web/index.html
node qa/field14.mjs eject-ring build-web/index.html
node qa/field14.mjs eject-earth build-web/index.html --earth
node qa/field14.mjs override build-web/index.html --danger
node qa/camera09.mjs msedge build-web/index.html proof/edge09
node qa/camera09.mjs chrome build-web/index.html proof/chrome09
node qa/loop09.mjs build-web/index.html
node qa/headset09.mjs review11 build-web/index.html --live-camera
node qa/headset11.mjs walk-vr build-web/index.html
node qa/archive09.mjs
node qa/watch-arrival.mjs walk-check
node qa/lamps10.mjs lamp-check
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


## On-foot verification

The walking check flies the crew approach with the normal physics in fixed-step batches. It opens the walk, moves away from the landing gear, looks at a recorded pass and pauses that recording while continuing to walk. It then walks the simulated player through the glass lift to the Gateway window and verifies restoration and boarding. The lighting check examines the same rack of LED fixtures at two quality levels. The on-foot feature uses only compatible local motion samples. It has no dependency on a server or an external audio recording.

The separate controller route also checks the full 300-second moving track at the end of a guided flight. Edition 13 adds the pilot cell and updates the acoustic silhouette for the canopy.

## The single-session test

Run `node qa/headset11.mjs walk-vr build-web/index.html` from the repository root with the QA dependencies installed. This supplies synthetic headset transforms, controller poses, thumbsticks and buttons. Navigation uses the same guide bearing and distance shown to players. Only the crew flight segment is batched to reduce test time. The simulated walker uses the normal fixed-step collision and lift logic. The test verifies tracking loss and neutral recovery, physical button contact, a wrist ray, timeline selection, recorded flight playback, fuel and recorder isolation, reboarding and session continuity. It also ends a second walk on screen. Captures go to `proof/walk-vr/`.

The sampler's frame interval is synthetic. The results establish functional behavior without measuring standalone GPU speed, perceived comfort, optical clarity or real controller reach.

## What the headset checks establish

The tests provide a simulated WebXR runtime with two tracked controller inputs, two distinct eyes and a WebGL 2 framebuffer. The game draws the panel and world. The replay test accelerates the physical dry-tank run to a collision, then selects its recording through the virtual panel. It reads both eyes, operates the transport, interrupts tracking and compares the paused flight and recorder before and after playback. A second pass retrieves the stored crash during another flight and tests the current unsaved window.

The cross-version check uses the `web-08` Git tag. If tags are absent, pass the path to the original 08 standalone HTML as its first argument. It compares the recorded poses, events and telemetry in both directions.

To measure exhaust occlusion in each eye with a saved 08 clip, run the following from the repository root. Supply a local copy of the original Edition 08 file as the first argument. The lower viewing angle is a diagnostic camera used only by the test.

```sh
node qa/archive09.mjs Runway-to-Ring-08.html stereo-depth build-web/index.html --exhaust
```

The camera check holds Y during the approach and during manual control with both grips held. It inspects the actual rendered view, projected sight axes and camera choice after returning from replay. A separate full controller route compares the simulated pilot's flight with and without view switches. Its 72 Hz setting is simulated controller sampling, independent of rendered frame rate.

The exhaust check measures changes to the opaque airframe with the three down-facing jets present and removed. It repeats for a turned head, then uses an exposed underside view to verify that those jets remain visible. The same camera projection and viewport must be used for the depth pass and visible image in each eye.

These checks complement the full controller route. They cannot measure standalone Quest performance. On a real headset, test seated comfort, recentering, switch targeting, slow-motion scrubbing and text clarity, then open a saved flight in a new session.
