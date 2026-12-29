# Web 27 | Zero-One Comes Home

[Flight controls in three languages](play-27.md) · [World and walking](build-26.md) · [Build prerequisites](build-25.md)

## Reproduce the standalone

Use the locked dependencies. Run `npm ci` at the root and in `qa` for the optional Chrome checks. From the root, `node tools/web-edition.mjs` packs the supplied WebAssembly and JavaScript engines into `build-web/index.html`. Compare it byte for byte with `play/runway-to-ring.html`. The HTML includes the flight code, fonts, locales and art. You can run it without a server or any model provider. Immersive WebXR needs a supported headset and a secure origin.

Both factories were rebuilt for this edition. To regenerate them from C++, run `node tools/build-flight.mjs` with Emscripten 6.0.12 and EMXX pointing to em++, then repack the HTML. The new C ABI function in `core/walk.cpp` is declared in `core/orbit_walk.h` and listed in `core/exports/walk.txt`. Use the existing full font source with `tools/rebuild-cjk20.py` when changing Chinese strings. Keep the fragment-stage shadow lookups and the Web 26 checks on shared assets.

## One flight and two points of view

A departure is a new scenario. A preflight hold keeps the aircraft at the correct initial epoch while the visitor moves in the hotel. Dispatch starts a 50 Hz mission. `dispatch27` requests successive permissions and passes control to `ferry27`. The real flight core, equipment, winds, Guard, fuel, traffic and ground contacts advance on accepted ticks. The flight controller has no permission to set vehicle coordinates or to refill the tank. The optional pool pass and sonic circuit steer with normal commands. Displayed times are guides for nominal flights. A delayed clearance, failed approach or loss of support takes precedence.

`clear27` tracks the runway, arrival corridor, pad, support and boarding state separately. The visitor may reach Gateway independently before touchdown. `clear27-deck` supplies the approach barrier and its lights. After stable support and shutdown, the arrival is bound to an existing pedestrian with `oc_walk_accept27`. The native routine declines a duplicate or unsafe attachment. The same visitor can now approach the same vehicle. Boarding requires use of the actual ladder. The live view, replay and station traffic do not get a second controllable copy.

The pool uses the walking world's surveyed Riviera transform and the current flight pose. `beacon27` evaluates sight lines from the listener, retains emission history and sends delayed voices and pressure crossings through the existing Web Audio pipeline. The direct route can pass outside the Ring's atmosphere. The close Riviera route is subsonic. The sonic circuit gives the vehicle room to slow on the next lap. Waiting restores normal time near the pass and before the predicted return window. Only the pressure calculation produces a wave. The aircraft camera leaves the listener at the visitor's actual location.

## Recovery

The local journal contains a flight ID, selected route, engine, accepted tick count, event sequence, state checks and the visitor's district state. It is scoped to browser storage on the current origin. Recovery starts the same flight and runs its decisions back to the stored tick. It checks physical and resource state before releasing the controls. A failed rebuild cannot make an arrival available for boarding. Recovered footage is held until validation. The house, district and flight use the existing shared Ring. A visitor who left the district resumes at the last doorway. The journal is for one active trip and retires on boarding. A competing tab must respect a newer receipt. Storage failure is shown in the flight panel. Keep one tab open when using the same saved trip.

## Verify

Run `node tools/web-check.mjs` for all registered suites. Set QUICK07_DOM=1 with Chrome installed to include the earlier cockpit browser test. For a focused run use `node tools/web-check.mjs homecoming27 ferry27 clear27 clear27-deck beacon27 beacon27-sound beacon27-view`. The flight tests compare both engine implementations, including denied clearance, alternative arrival times and late loss of authority.

Run the Playwright checks individually from the root. The second argument below selects the actual standalone. Chrome must have working WebGL. On a Windows PC with a suitable adapter, set RING_QA_D3D=1. Use a fresh output folder per run.

```text
node qa/entry27.mjs proof/menu play/runway-to-ring.html
node qa/homecoming27.mjs proof/pool play/runway-to-ring.html en
node qa/homecoming27.mjs proof/mobile play/runway-to-ring.html es --phone --direct
node qa/homecoming27.mjs proof/waves play/runway-to-ring.html en --sonic
node qa/early27.mjs proof/early play/runway-to-ring.html en
node qa/resume27.mjs proof/return play/runway-to-ring.html zh-Hans
node qa/acoustics27.mjs proof/ear play/runway-to-ring.html en --onset --track
node qa/acoustics27.mjs proof/pressure play/runway-to-ring.html en --track --sonic
node qa/homecoming27-xr.mjs proof/stereo play/runway-to-ring.html en
node qa/homecoming27-xr.mjs proof/stereo-circuit play/runway-to-ring.html es --sonic --flight
```

Inspect the rendered frames as well as the JSON results. The audio tests measure mixer output and independently solve signal timing. A simulated WebXR session exercises two eyes, controller inputs and tracking loss. It cannot establish frame rate, comfort, sound levels or tracking quality on an actual headset.
