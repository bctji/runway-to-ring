# Web 29 | Then & Now

[Three-language controls](play-29.md) · [Web 28 album](build-28.md) · [Dispatch](build-27.md) · [Shared Ring](build-26.md)

## Reproduce the page

Run `npm ci` and `node tools/web-edition.mjs` in the repository root. Compare `build-web/index.html` with `play/runway-to-ring.html` byte for byte. Web 29 keeps both flight engines and the C++ sources from Web 28. The new camera and reconstruction code surrounds the existing simulation. For translation changes, regenerate the font subset using `tools/rebuild-cjk20.py` and the original Noto source.

## What a photograph holds

The album accepts twelve prints and four favorite films. The Web 28 index remains readable. The JPEG, optional place record and index change in one local IndexedDB transaction. The game checks the identity of the print and validates the scene before opening it. The checksum detects accidental mix-ups. JPEG downloads contain only the print.

- **Earth and Ring.** The observer uses a separate film reader and a position on Earth or on the rotating Ring. Flight poses use the available tape. The observer on foot, on the train or on EVA has a short motion record. Other nearby traffic uses the observed shutter state. Airborne observers can look around without taking control of a flight.
- **Brookhaven and Riviera.** A six-second window samples the local clock, sunlight, RC model, doors, household, hotel and nearby ship positions. The window breaks at a discontinuity or transfer. Relive borrows the same house, pool and Ring meshes. The observer can move using ordinary district movement. Only a deliberate stay in the present can move the resident. A matching favorite can extend the flight past the shutter. Web 28 pool replay still provides the longer screening and returning waves.
- **Moon.** A local lens and recorded site can show a rover, habitat interior or exterior. Recorded approaches can have motion. Static photographs retain a single spatial observation. Visit reads the corresponding site in the same practice, workshop or live store. Missing or invalid observations cannot grant a lander, delivery or second landing.
- **Input.** One observer owns the scene. Opening a memory pauses the previous session and suppresses autosaves. Returning releases renderer resources before the original owner draws again. A held shutter trigger stays assigned to the camera through its analog release. Head tracking stays live. A headset uses one game eye without accessing a device camera.

## Branch and recovery

During a live automatic homecoming, a photo can carry earlier choices including departure, a lead of roughly ten minutes, or a moment shortly before the shutter. Only observed checkpoints are offered. The menu shows actual flight times. Each of three named branches has its own storage and revision. The engine flies the selected route from DFW and verifies physical state, vehicle, controller, station traffic, deliveries and receipts. The ordinary journal and its arrival recordings remain separate.

A checkpoint on the train includes the route, rider offset, progress and both cars. An unsafe stance can return to the saved doorway. Confirmed boarding completes the alternate visit and cannot publish a second recording or delivery. A stale or damaged slot cannot overwrite another save. Deletion requires separate confirmation. Clearing browser storage can erase the entire collection.

## Verification

Run `node tools/web-check.mjs` for all registered suites after the build. Set `QUICK07_DOM=1` to include the cockpit strip browser test. For focused checks use `node tools/web-check.mjs baseline memory29 memory29-world memory29-moon branch29 album28 homecoming27`. Install QA dependencies with `npm ci` in `qa` before using Chrome. On Windows set `RING_QA_D3D=1` for hardware WebGL. Run these from the repository root.

```
node qa/memory29.mjs proof/house build-web/index.html en
node qa/memory29.mjs proof/phone build-web/index.html zh-Hans --phone
node qa/world-memory29.mjs proof/world build-web/index.html dfw walk train eva
node qa/moon-memory29.mjs proof/cabin build-web/index.html en
node qa/moon-memory29.mjs proof/rover build-web/index.html es --rover
node qa/branch29.mjs proof/branch build-web/index.html en --gate --name
node qa/album28.mjs proof/sonic build-web/index.html en --flight --sonic --compare
node qa/album28-xr.mjs proof/stereo build-web/index.html en --compare
node qa/moon-xr29.mjs proof/lunar-stereo build-web/index.html en
```

The checks use disposable profiles and operate the app’s controls. The XR rig supplies poses and buttons. Comfort and frame rate on a physical Quest 3 still need a headset check.
