# Build and test Web Edition 16

The `web-16` release builds on `web-15`. The playable HTML lives in `play/runway-to-ring.html`. The original Handover 6 page remains separate. No online components or credentials are needed by the game.

## Self-contained page

Use Node.js 26 with npm in the repository root. Commit the embedded Wasm factory and JavaScript fallback together. If changing C++ first rebuild **both** using Emscripten 6.0.12 and `npm run build:core`, with ROLL_FAST unset. The city collision module has not changed. [Toolchain notes](build-15.md) cover both compilers.

```sh
npm ci
npm run build
node tools/web-check.mjs baseline
node tools/web-check.mjs eva-core16 eva-audio16 eva-host16 eva-route16 eva-route16-native xr-eva16 xr-eva16-body xr-foot11
```

The SHA-256 of `build-web/index.html` for `web-16` is `aafc49aaaaf36c7067e0022785742b9893d45ba490d32150c3213b40b1cde6de`. The baseline compares this file with the included playable copy, checks the older handover independently and flies the 17C ascent. The expected embedded flight hash is `03b21c18`.

The pack integrates inside the existing walker's 20 ms tick. Independent readers handle controller poses, the visor, world-space navigation marks, traffic proximity, sound and the rolling EVA log. Each eye reads the same state. A second call to the integrator from the render loop would charge for the same trip twice.

## Native checks

```sh
cmake -S . -B build -DORBIT_UNREAL=OFF
cmake --build build --config Release --target test_eva16
ctest --test-dir build -C Release -R eva16 --output-on-failure
```

## Controller rehearsals

Use Chrome with the separate QA dependencies. Set `RING_QA_D3D=1` on the Windows hardware path. Run one browser at a time. Each writes its own captures beneath `proof/`. The browser represents a headset using two rendered eyes and scripted controller input. These runs accelerate long flight segments with multiple real physics ticks per frame. They measure neither headset comfort nor real-time performance.

```sh
npm ci --prefix qa
node qa/eva16.mjs scenic build-web/index.html
node qa/eva16.mjs economy build-web/index.html --economy
node qa/eva16.mjs manual build-web/index.html --manual
node qa/eva16.mjs grab build-web/index.html --grab
node qa/eva16.mjs tether build-web/index.html --line
node qa/eva16.mjs handoff build-web/index.html --resume
node qa/eva-desktop16.mjs desktop build-web/index.html
```

Use `node tools/web-check.mjs` for the full serial test collection after setup. The optional pointer and touch test runs when QUICK07_DOM is set to 1. You can also run that test separately with `node tools/web-check.mjs quick07`.
