# Web 24 · Home on the Ring · verification

Build as in [Web 22](build-22.md). Both existing engines supply the air profile, parked craft and station rotation. The desktop, domestic scene, model plane, pool and sound observer run in browser modules. A station visit cannot enable a new flight provider. Assets are original procedural geometry and in-game captures. The graphics settings only affect presentation.

## Repeatable cases

```text
node tools/web-check.mjs property24-light site24-clip close-trees24 shared-ring24 site24 district24 block-sound24 court24-plan court24-scene desktop24 house24-mesh house24-walk model24-view model24 pass24 riviera24-plan riviera24-scene
node qa/district24.mjs proof/street build-web/index.html en
node qa/district24.mjs proof/recording build-web/index.html en --archive
node qa/swim24.mjs proof/swim build-web/index.html zh-Hans
node qa/travel24.mjs proof/transit build-web/index.html es
node qa/station24.mjs proof/station build-web/index.html low
node qa/parity24.mjs proof/parity build-web/index.html medium
```

Use RING_QA_D3D=1 on Windows for hardware-backed graphics. The XR runtime is simulated. The compositor reads two real WebGL views with distinct head positions. Check visual differences, rendering errors, event times, tracking loss, control locks and audio routing. The shipping browser still needs a physical Quest test for sustained performance and comfort.

## What the tests distinguish

The two-storey house faces the turning circle at approximately 16.60 degrees. The neighborhood and hotel use local coordinates in metres on small tangent patches. Near buildings and paths use local collisions. The visit borrows the live flight Ring. Its open terrain, water, city lots, trusses, traffic, sky and station time stay in the same frame. Brookhaven is at 29,431 m along the Ring and 306 m across it. Riviera is at 7,516 m along and 270 m across. Flight, public walks and visits share one property group at each address. The same meshes, textures and materials move into the near render pass for an indoor visit and return to their original station root on exit. No alternate exterior is built at a distance. The selected device tier still sets a budget for garden detail. The hotel can hide floors that are out of view during a visit. The static flight envelopes are conservative. Household furniture, open doors and swimming use the detailed visit. The station walk and the detailed visit still use an explicit transfer. The planet and stars follow the rotating station frame. The Ring Line uses its normal ground transfer checks. Places provides independent viewpoint shortcuts. A household save is separate from the cockpit’s Black Box.

All 68 new outdoor trees are planted from the same site survey. The court and hotel own the planted trees inside their grounds. Their branches move with the property and the Ring suppresses duplicate roots. Close aircraft and low-tier walkers get up to seven nearby 3D trees, entering at 14 m and retained until 18 m. On foot, richer settings use the existing near-walk renderer. Indoor visits and local paths use the detailed landscaping. The camera test at a paused cruise inspects both plots at two distances and moves to eye height at one of the actual tree trunks. Ordinary motion resumes after the survey.

The model trainer uses a simplified lift/drag and motor model at the measured local air density with battery and geometric clearance tests. The computer application has its own state and scoring. Neither creates a second live spacecraft. The private demonstration flyby is a staged flight path. Archived local views keep a segment's relative motion but relocate it. The unaltered archive option remains available and may stay out of range. An observer in air can receive waves from either direction around the Ring. The visible vapor is a presentation effect and cannot trigger audio.

The pool offers a walking slope, depth-based buoyancy, reduced swimming speed and an independent head pose. Its animated surface, refraction and reflections are approximations. It does not measure arm strokes or simulate underwater breathing. The station’s traffic and current flight clock continue at the ordinary rate while the player's viewpoint changes. Pausing freezes the visit. No external service, billing, sign-in or cloud save is needed.

## Keeping studies separate

Use a separate workspace for concept art and stand-in geometry. Mark the filename and source with PROTOTYPE_ONLY, and use a conspicuous magenta cross and a PROTOTYPE / NOT FOR RELEASE label in the actual render. Keep both eyes marked with the HUD hidden. Preserve that distinction on captures and exports. Keep these files out of builds, manuals and site assets. Render the real version and check it against the previous edition before publication.

The edition builder rejects marked sources and the retired alternate skyline. The survey tests check the actual station frame, dry plots, both contact providers and walking solids. The stereo walkthrough compares object identities at the pad, on the street and at the pool. Compare the stationary flight and visiting cameras at exactly the same clock, projection and surveyed pose, including the bicycle and pool furniture. Check the mesh identities, projected locations, color differences, return transition and rendered images at normal viewing size.
