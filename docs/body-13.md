# Edition 13 · Pilot and wrist instruments

## In the seat

Look down to see the lap restraint, flight suit, curved graphite knee pads and laced black flight boots. The boots rest on narrow rudder bars with separate heel stops. The toe brakes and rudder follow the command inputs. Each visible hand follows the corresponding tracked grip. The estimated shoulder and elbow positions connect the sleeves to the gloves. There is no virtual head.

The orange index pad is the contact point. When a free index is close enough, it meets the selected switch. An oblique approach turns the glove around the index to clear neighboring caps. The left wrist turns slightly outward to keep the switch visible past the watch. Each captured flight control appears as a grip in the hand. Hold the index trigger before squeezing for fine motion.

During a deliberate emergency pull, the engaged hand turns over the top of the striped handle and follows it upward. After release from the aircraft, the pilot keeps the gloves, watch and legs. The pedals and flight grips stay behind. The emergency input and the fate of the pilot are determined outside this visual layer.

## Reading the watch

The top row shows mission time from the live flight clock in hours, minutes and seconds. A status word changes to an amber warning when needed. A dash means the reading is unavailable.

| Display | Source and meaning |
| --- | --- |
| FUEL kg | Propellant remaining in kilograms. The low and critical limits match the flight alert thresholds. |
| BATT | Electrical reserve as a percentage of battery capacity on equipped flights. |
| CAB kPa | The dedicated cabin pressure sensor on an equipped flight. A valid reading below the game's 70 kPa breathing threshold gets a LOW CABIN indication. |
| RING | Distance to the center of the Ring. |
| PAD | Along-track distance on approach, then recorded touchdown offset on the pad. |
| ETA | Remaining time to planned touchdown in minutes and seconds, when the active autoland solution provides it. |
| E-01 | After separation, the display shows the cell phase, height, vertical speed, remaining reserve time, distance to the aircraft and elapsed cell time. |

On foot, the same watch shows the air pressure at the walker’s head. The flight clock continues. Point the right controller at the left wrist and press its trigger, or press X, to open Watch my arrival. The recording has a separate countdown or playback clock below the mission time. Seeking in a recording leaves mission time alone.

## Rendering and checks

`Body13.draw(ctx, xr, frame, now)` consumes the already sampled seat-space pose and control decision before the two eye passes. It issues no input commands and advances no simulation clock. Each arm uses an analytic two-segment pose. Near the limits of reach, cloth can stretch or a sleeve can drop out. Controller tracking supplies the hands. Elbows, fingers and pedals are animated estimates, with no claim of full-body tracking.

A two-grip pose uses 17 opaque meshes, 31,666 indexed triangles and one 512 × 320 canvas texture before culling. The suit uses local vertex lighting with a filtered fabric pattern. One chronograph texture serves both eyes. The dial redraws when a reading changes, with an immediate update for an alarm, a new mission second or a mode change. Walking uses the same glove pattern and dial hardware with the original fixed wrist hit plane.

Run the focused CPU checks from the game checkout after building the flight core.

```text
node tools/web-check.mjs xr-body13 xr-watch13 xr-walk-panel11 xr-foot11
```

These cover controller registration, contact with each switch, independent grip motion, escape handle clearance, wrist flexion, tracking loss, resource disposal, arrival estimates, cabin data loss, rescue telemetry and the two clocks. A real headset is still needed to evaluate perceived scale, comfort and frame time.
