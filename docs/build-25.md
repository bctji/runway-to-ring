# Web 25 · Inspection and Copilot

The browser game and the offline kit use the same page. The public edition makes decisions locally. The adviser uses a small multilingual topic matcher and a current instrument snapshot. It cannot fly, generate arbitrary answers, initiate work, infer hidden faults, write a save from a question or send prompts outside the game. The pilot chooses the exercise separately. See [pilot notes](play-25.md).

## Reproduction

Use the existing [Web build instructions](build-24.md). The two generated flight factories include the optional service branch. To change the native code, rebuild both using the same Emscripten toolchain and the repository's flight build before building the page. Use the pinned typeface and glyph tool when changing labels.

```text
node tools/build-flight.mjs
node tools/web-edition.mjs
node tools/web-check.mjs
```

The normal web check requires the standalone page in play/runway-to-ring.html to be identical to build-web/index.html. The repository contains the generated modules, so ordinary page builds can omit the first step. The native CMake target test_hull25 exercises the on-aircraft binding. Its station case uses the same world, pad, support, thermal, drive and hose checks as the service panel. Demonstrate both a held-brake takeoff-mode refusal and a real takeoff command. The latter releases the brake, so it encounters the brake check first. An unsuccessful tool request must leave the vehicle hash unchanged.

## Evidence boundaries

- Web 24’s single Ring and single property group per address remain in use. The flight, public walk and visit render the same properties. Run the same-clock camera comparison again after changing renderers, shadows, terrain or geometry. Do not use a concept study or a separate exterior as evidence.
- The new circuit covers a small part of the starboard thermal zone. A sensor fault and a gap can issue the same warning. The initial report contains no fault identity. Only a measured observation can authorize the corresponding operation. The render-only opening and lead positions are excluded from Copilot.
- Flight remains the authority at 50 Hz. Work accrues after each accepted tick. An optical scan takes 1.2 s, a probe 1.6 s, a seal 4.8 s and a calibration 2.6 s. Both faults with two post-repair rechecks require 13.0 s of successful work. An interrupted attempt spends real time and power without completing. The vehicle retains finite spares and energy across switches and station visits within the same live flight. Replacing the flight starts a new practice aircraft.
- The drone camera stops at approximately 0.94 m. The external lens cannot earn work. The drone's optical center stays on the aircraft-relative gimbal and keeps the stereo eye separation. The technician can walk around the aircraft and follow a guided path. This exercise is on the open Ring’s pressurized pad. It does not give the technician a second flight clock or replace free EVA.
- The thermal fixture holds a controlled input of 600 kW/m² for 900 s with a pump failure. In that particular synthetic test the open panel reached 480.67 K and lost its right feed. The sealed control reached 323.70 K and retained the feed. These are component test results. Actual reentry conditions depend on the flight.
- The service panel has two separate operator views and uses the required material path for the R-25 plate. Include actual pixels in the test. A good reading on a blank wing is a failure.

## Browser checks

Use one real WebGL 2 session at a time. On Windows set RING_QA_D3D=1 for hardware-backed Chrome. The immersive tests supply simulated poses and capture both rendered eyes. A physical Quest is still needed for comfort, text size under the actual optics and sustained performance.

```text
node qa/desk25.mjs proof/pilot build-web/index.html en
node qa/service25.mjs proof/eyes build-web/index.html zh-Hans --departure
node qa/service25.mjs proof/vuelo build-web/index.html es --departure
node qa/parity24.mjs proof/matched build-web/index.html medium
node qa/station24.mjs proof/exterior build-web/index.html low
```

The desktop run verifies a typed question, refusal to act on text, explicit fault installation, controls, both operators, independently verified reports and a return without replacing spares. The headset run also checks binocular content, lens alignment and restraint, interrupted work, control release, branch continuity and the optional powered departure. The corresponding C++ and browser tests compare all four exercise conditions, including the intact control, with the earlier no-service baseline. Keep earlier browser release links, saved acquisitions and flight controls available.
