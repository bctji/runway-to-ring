# Web 26 | Walk the Ring

This edition builds on [Web 25](build-25.md). Use the [flight guide](play-26.md) for controls. All three languages, both simulation factories and the guide link are in the same HTML file. The public adviser stays offline.

## Build

Use the Node version and locked dependencies described in [build-25.md](build-25.md). Run `npm ci` at the repository root and in `qa` for the optional Chrome tests. At the root, run `node tools/web-edition.mjs`. Compare the new `build-web/index.html` to `play/runway-to-ring.html` byte for byte before testing. The two supplied simulation factories and the original archived HTML stay fixed. The rebuild script checks their exports and rejects retired scenery or prototype marks. The CJK font subset includes the new passenger, inspection and navigation messages.

Run `node tools/web-check.mjs` for the reference departure and all included suites. Use `QUICK07_DOM=1` and an installed Chrome to include the older cockpit strip test. For a focused run use `node tools/web-check.mjs journey26 continuity26 walk-shadows26 path26 line26 line26-native line26-world detail26 clearance26`. Tests cover both native module formats, stopped exits, projection, model ownership, obstacle geometry and motion with a parked spacecraft. The number of assertions in a suite does not indicate physical headset performance.

## Ownership and time

The open Ring supplies the terrain, buildings, sky and light at every stop. The neighborhood and hotel are each a single property with a surveyed basis. Local +X is across the Ring, +Y is inward and −Z is spinward. Convert a point at a doorway to an arc distance using the floor radius times atan2(−z, radius−y), plus the surveyed arc. Rotate the gaze through the same angle. A short blend removes the tangent height error and the difference in eye heights. Keep the door model, plants, material instances, computer, household state and station time. No city backdrop or second exterior is loaded.

The local walking solver and the native floor walker have exclusive turns. The target surface must pass water, elevation, tile capacity and native placement tests. Interior entry checks the actual property collision plan. The house clock and model keep advancing during the through journey. A control edge from the old scene cannot choose a destination. Only held directions transfer. Crossing does not start another flight. The new front-hall start commissions the normal systems profile on a fresh Pad 2 ship. A visit from an existing flight never installs hardware.

Homestead, Riviera and Gateway have walkable stations. The local train interlocks the doors, rises to the guide, crosses to the line, travels the short arc, then makes the reverse approach. A second car trades places on a separate guide. The passenger retains their actual position in the cabin. The trip is a staged simulation. Native pedestrian contacts stay on the departure platform until the arrival platform passes a fresh check. During movement the cabin transform supplies the eye, sightline, ride acceleration and sound position. It is possible to turn and look around. Free walking resumes when the doors open. Outside air is sampled separately from the retained cabin air. The native clock advances at 50 Hz, including accelerated travel. A missing or blocked landing keeps the cabin interlocked. Flight collision tests receive station, rail and lift volumes independently of display quality.

At Gateway a marked route leads to the taxi hold. The continuation is laid out relative to the aircraft at Pad 2. Its heading determines the side of the approach. The current pose drives additional door contacts for the native walker. A local work light and a close heat-tile pattern help inspection. The five equipment pages sample current data, never request an action. Missing data is explicit. Boarding uses the existing ladder interaction. The Web 25 inspection and repair exercise remains a separate choice.

## Visual checks

Detail batches belong to the original object. Distance and projection determine which smaller fasteners, foliage and surface features to submit. The same head centre selects detail in both eyes. The actual lens still determines parallax. A tree belonging to an occupied site is excluded from the surrounding grove exactly once. Trigger points and flight contacts are independent of which geometry is in view.

Run these from the root with the game built. Use a single browser at a time. On Windows set `RING_QA_D3D=1` for D3D11. The screenshots and reports stay in the indicated proof directories.

* `node qa/journey26.mjs proof/walk build-web/index.html en low` follows real walking and interaction inputs from the front hall to the hotel, pool, train and ship. The test aims the view and reads the route. Add `--direct` to exercise the alternate destination at Homestead. `RING_BOOK=1` requests larger views.
* `node qa/journey26.mjs proof/medium build-web/index.html en medium --direct` with `RING_BOOK=1` and `RING_THROTTLE=105` checks the 1728 × 1035 transition from the front hall to the detailed walking ground. A lost context, an empty frame or a D3D vertex-program failure fails this check. Four foliage and water materials sample the same shadow maps in the fragment stage so the vertex program is portable to ANGLE D3D11.
* `node qa/journey26-xr.mjs proof/headset build-web/index.html en` uses a simulated two-eye compositor and hand controls. It tests tracking loss, withheld inputs, the car speed controls, an excursion at the intermediate stop, lift, water and boarding. `--smoke` runs the first ride through the tracking test. This is controller and framebuffer coverage, with standalone hardware checks still needed.
* `node qa/parity24.mjs proof/parity play/runway-to-ring.html medium` repeats the same camera position, lens and time through flight, local visit and return. Compare the mesh and material IDs, visible draw ranges, registered bicycle and terrace fittings, full image and landmark pixels. Repeat at low quality.
* `node qa/dfw21.mjs proof/departure play/runway-to-ring.html` and `node qa/sonic08.mjs play/runway-to-ring.html sonic` observe the real Web Audio graph during DFW departure and a Ring pass. Preserve the older unassisted and assisted control cases.

## Boundaries

The three linked stops are the first walk-on route. The express map remains available elsewhere. The hotel and residential lot have authored walkable areas. Other distant buildings are scenery. A private replay cannot occupy a platform or replace the live aircraft for boarding. Closing the page keeps the established household save. An in-progress ride has no disk checkpoint. The existing atmosphere, movement, flight and servicing models keep their previous limits.
