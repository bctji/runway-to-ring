# Build and test Web 19

The game is self-contained. Open [the playable file](../play/runway-to-ring.html) from a local checkout for desktop play. A headset requires a secure origin such as the [hosted Quest page](https://bctji.github.io/runway-to-ring/web-19/?vr).

## Reproduce the page

Use Node.js 26 and the root lockfile. The generated WebAssembly and JavaScript flight factories are included. Install the optional QA dependencies for the extra controls and browser checks.

```sh
npm ci
npm --prefix qa ci
npm run build
node tools/web-check.mjs baseline
```

The baseline checks both included factories, verifies the archived original separately, compares the rebuilt page with the playable copy, then flies the reference ascent. The expected flight hash is `03b21c18`. The Web 19 playable HTML is 9,835,272 bytes. Its SHA-256 is `eb739594592f7a9609c4424724ef2e322427840f93b1956e6b9cdc12cfbd22fb`.

To rebuild from C++, set `EMXX` to the Emscripten 6.0.12 C++ compiler, leave `ROLL_FAST` unset and run `npm run build:core` followed by `npm run build`. The separate city module is unchanged. See [the toolchain notes](build-15.md) for details.

## Verification

With `QUICK07_DOM=1` in the environment, run `node tools/web-check.mjs` for the full serial suite. The release candidate passed 1,472 checks including the optional controls test. For the separate JavaScript fallback, set `LUNAR19_PLAIN=1` and run `node tools/web-check.mjs expedition19`. All three fallback runs matched the WebAssembly runs for fuel remaining and stopping position. Unset the variable for normal testing.

```sh
node tools/roundtrip19.mjs --play
node tools/roundtrip19.mjs --keys --far --bias
node web/test/freight-cost18.mjs
```

The first two tests start on Dallas runway 17C, follow the flight director with a simulated pilot, load actual tanker deliveries at Pad 2 and complete a lunar landing and a crewed return. They use a single flight core. The third measures the freight update on the CPU and excludes rendering.

For the native C++ tests, use CMake 3.25 or later and a C++17 toolchain. Build `test_guard_rest19`, `test_lunar19` and `test_touchdown17` and run the corresponding CTest cases. The damaged-gear fixture tests an airborne escape and a ten-second follow-up. It does not establish that the aircraft can land later.

## Immersive browser checks

Use an installed Chrome browser. On Windows set `RING_QA_D3D=1` for the hardware-backed checks.

```sh
node qa/headset11.mjs gateway build-web/index.html --expedition
node qa/expedition19.mjs lunar build-web/index.html --vr --resume
node qa/contacts19.mjs surface build-web/index.html
```

The Gateway check uses both controllers from Ring final, through the lookout, live deliveries, personal replay, reboarding, refueling and the Moon trip. The second exercises controller loss and resuming a session. The last captures tire smoke and deck wash. These checks use simulated WebXR poses and inputs. They do not establish performance or comfort on a physical Quest 3.

See [the lunar guide](play-19.md), [freight controls](play-18.md) and [touchdown and service](play-17.md) for the flight model and controls.
