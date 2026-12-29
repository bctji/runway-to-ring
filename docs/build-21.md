# Building and checking First Footprints

Web 21 uses the two existing embedded flight engines, the same 50 Hz native simulation, and the planar Moon transfer from Web 19. As with the lunar director, surface code runs as JavaScript in both builds. No new flight factory, online service or external graphics asset is required.

## Rebuild

Use Node 26, the two existing npm lockfiles and the checked-in font. From the root run `npm ci`, `npm --prefix qa ci`, then `npm run build`. Compare build-web/index.html with play/runway-to-ring.html byte for byte. The release includes the matching file and checksums. For a changed language catalog use the pinned font and the script in [the Web 20 notes](build-20.md). The script also includes the lunar surface character set.

Run `node tools/web-check.mjs` with QUICK07_DOM=1. Suites are serial. The original handover and two flight providers are checked by the baseline. Surface tests include instrument and controller interaction, a blocked load, collision, tracks, low gravity, emergency recall, viewport materials and ship clearance. The mission comparison advances two actual lunar plans to the Earth entry handoff with and without the surface visit and checks identical receipts. The tests also cover supply separation, a failed write, an outdated browser tab and a failed audio device.

## Local controls and visual review

Use real Chrome. Set RING_QA_D3D=1 on Windows to use hardware D3D11. Each test creates a separate browser context. The graphics tests use emulated controllers and actual WebGL. They cannot establish frame rate, reach or comfort on a physical headset. Never report a physical-device pass on that basis.

```sh
node qa/moon-screen21.mjs proof/desk21 build-web/index.html
node qa/surface21.mjs proof/quest21 build-web/index.html en --mission
node qa/surface21.mjs proof/far21 build-web/index.html zh-Hans --far
node qa/surface21.mjs proof/es21 build-web/index.html es
node qa/dfw21.mjs proof/mach21 build-web/index.html
```

Open the images with states.json. Check both eyes, language fit and pointing at the ladder and panel. View the descent from outside. Check that the pad furniture stays on the ground, the ladder follows the visibility of the parked ship, the rover wheels meet the ground and the sample can be reached without moving the pilot in the test harness. Confirm the four distinct kit IDs and their coordinates. Board, resume and compare the landing receipt, remaining propellant and station stock. An integration pass requires an open headset session through the return and a stopped ship. The desktop check additionally exports, reloads and imports a local survey.

The DFW test starts during the ordinary crew climb. It watches both graph peaks, two separate hits, the actual cloud mesh, the detached front, 1× pacing and the return to clear flight. Inspect the PNGs against the timestamped data. This checks the sound graph before device output and makes no claim about the speakers.

## Boundaries

- The crew owns the planetary trajectory. The surface excursion debits elapsed simulation time from the 1,800 s stay, stops just before departure if a recall is required, and never spends the aircraft's main propellant. No atmosphere or Guard takeover is added on the Moon. The original native setting returns with the ship.
- The lunar ground uses a local height field for feet, rover tyres and construction. The spacecraft's flight contact still uses spherical support. Mountains beyond the local site are scenery. Wheel suspension, cabin clearance and obstructions use simplified support and exclusion shapes. The hatch and ladder give access to the boarding transition. The habitat kit provides a cooling area with an exterior shell.
- The private landing replay reads accepted steps from the last 32 seconds and plays up to 18 seconds. `node tools/surface-reference21.mjs` regenerates the separate practice examples. The player's actual landing uses its own record. The visible craft moves, leaving the physical landing and time history intact.
- Local surveys are versioned and limited to one record per site and mode. Practice can resume mid-excursion. Expedition progress carries into the next actual visit, independently of the flight log or aircraft recorder. Backup import is restricted to practice at the corresponding site. No cross-device synchronization or indefinite browser retention is assumed.
