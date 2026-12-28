# DFW skyline and spectator views

Edition 15 uses an original, procedurally drawn skyline. The layout is designed for the game's local Dallas flight model.

## What came from the supplied survey

The owner's `flight/web/data/dallas-skyline.json` supplied the names, approximate latitude and longitude, published heights, available widths and depths, the Renaissance Tower roof height and the 259-light count for Reunion Tower. The 13 Dallas landmarks retain those coordinates. The local register is [skyline15.json](../web/data/skyline15.json). Reunion Tower's 38 m envelope and the individual building shapes, surface finishes, truss layout and lighting are design choices.

The same survey gives a district centre, radius, density and height range for Fort Worth and Las Colinas. Within each area the game places original buildings on vacant blocks. The 16 Fort Worth and 12 Las Colinas sites are fictional. Their block numbers identify them within the game. The older three downtowns remain in place around the new landmarks.

The supplied airport data matches the existing Web `vendor/flight-web/data/kdfw.json` after normalizing line endings. No additional vendor renderer, imagery, model files or external services are needed. The new code is MIT.

## Placement and contact

The skyline uses the native tower grid's projection from 17C and the same drop of the ground below the tangent plane. Each city has its own local drawing origin. Coordinates passed to collision are east, north and up, in metres. The picture uses east, up and south.

Four generic Dallas plots were reassigned to vacant blocks in both `core/skyline.cpp` and `web/src/earth-lights.js`. The 136 original generic towers keep their identities and dimensions. The new landmarks are separate Web obstacles, registered through `skylineSites15()` in the DFW spatial index. Native flight dynamics alone supplies only the original tower set. Each new building's enclosing box serves camera and forecast checks. Contact and recovery sweeps use the same triangular faces as the display. A bounding box can conservatively reject a camera view through an opening.

The skyline shares the existing Earth lighting, weather and exposure inputs. The visible portion of the landmark depends on both eye height and the curvature of the globe. On the low tier, including the headset, the cloud test uses the active eye. The tower and light batches share a single stereo placement.

## Desktop viewpoints

| Query | View |
| --- | --- |
| `?spot=dallas` | Reunion Tower in the foreground, with the green outline of Bank of America Plaza visible after dark |
| `?spot=fort-worth` | Looking into the district toward the amber rooftop lantern |
| `?spot=17c` | Looking south over the two runway thresholds, with Zero-One and the opening 17R departure |
| `?spot=apron` | A moving side view of the opening 17R jet. With traffic disabled the view falls back to 17C |

The views choose an eye, target and local up direction. The host owns time of day, lens settings, controls, traffic, replay and the headset view.

## Focused checks

Run from the game directory with Node and Three.js available.

```text
node.exe --test --test-concurrency=1 web/test/skyline15.test.mjs web/test/spot15.test.mjs
```

The tests measure overlap, geographic placement, shape and light counts, collider agreement, clearance through the Chase crown and framing of the actual airport traffic. The through-street flight uses a compiled flight factory when present. Set `ORBIT_CORE` to an absolute factory path to select it explicitly. Run `web/test/skyline.test.mjs` with each rebuilt factory to check the original 136 sites. These are CPU checks. Inspect the actual low and high tier views at day and night, including cloud cover and stereo depth, before drawing conclusions about appearance or performance.
