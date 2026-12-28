# Edition 15 · Dallas–Fort Worth airport traffic

The first Earth exercise has ten persistent aircraft on five closed, southbound circuits. The player starts on 17C. No flight is created, erased or repositioned in response to a camera, a rendering tier, a frame rate or a headset. This is a fictional traffic exercise on the game's existing field. Its speeds, spacing and decision points are game settings.

## What to look for

| Flight | Initial state | What follows |
| --- | --- | --- |
| Prairie 215 · 1501 | Rolling ahead and to the right of the southbound player on 17R | Lifts off about 19 seconds after the start. |
| Lone Star 83 · 1502 | Taxiing north on 17R's parallel | Turns to the first connector, stops behind the bar and waits for departure clearance. |
| West Fork 61 · 1504 | On short final to 17L | Flares, touches down at 16 seconds, brakes, turns off and taxis north. |
| Century 604 · 1508 | A heavy jet turning onto 18R final | Uses the later exit and a slower taxi turn. |
| Lone Star 27 · 1510 | Turning toward 17C | Requests entry at 80 seconds. Acknowledges a grant two seconds later and may start final at 84 seconds. A blocked approach leads to a full upstream holding turn. |

The 17C flight lands at about 215 seconds when the strip was clear at the first opportunity. Hold the player on the threshold for several minutes and the other circuits continue. When the player leaves, a 30-second buffer must expire and an inbound must reach its next entry opportunity. The inbound stays in the air while it waits.

## Host contract

The no-argument `AirportTraffic15` class lives in [airport-traffic15.js](../web/src/airport-traffic15.js). The host supplies simulation time and one authoritative player pose. No wall clock, speech input, outside source or network service is involved.

| Call | Meaning |
| --- | --- |
| `sample(t, own)` | Observe the player and advance on the 20 ms simulation grid. Pass the actual core readout with `siteE`, `siteN` and `siteU` on each live step. Returns fresh aircraft rows. |
| `preview(t, own)` | Evaluate a copy including its private decisions and log. Does not commit a clearance, a pose or an event. |
| `events(limit = 12)` | Read the most recent entries in chronological order, up to 64, as copies. Each has a key, tick, simulation seconds `t`, aircraft ID, callsign, runway, kind, role and text. Repeated reads do not consume events. |
| `runwayStatus(id)` | Either name of an active strip returns the same occupancy, player presence, resident aircraft ID, stopped aircraft ID, reservations, wake buffer, active approach ID and planned touchdown time. |
| `reset()` | Restore the original exercise for a new flight. Backward sampling also starts a new exercise. Seeking a film must use the film's own data. |

A row carries a stable integer `id`, `kind`, `callsign`, `livery`, `runway`, `phase`, `direction`, `clearance`, `attempt` and an absolute `eta` in simulation seconds for a granted final. The ETA is null otherwise. `e`, `n` and `h` are metres in the flight site's east, north, up frame. The origin is at the fuselage centre. `agl` includes the height of the gear above the local surface. `speed` is horizontal ground speed in metres per second and `vz` gives the vertical flight profile. Heading is clockwise from north in degrees. Positive pitch raises the nose and positive bank lowers the right wing. Gear fraction runs from zero retracted to one deployed.

One live step may contain many scheduled events. The scheduler visits them in time order. Between observations the last observed player location is held until the next sample. A first observation at a late time assumes the supplied position throughout that initial interval. Missing initial position protects 17C. A host that skips an unreported incursion cannot reconstruct it from a later position.

## Geometry and authority

[The route builder](../web/src/airport-traffic15-route.js) uses the same KDFW thresholds, true headings, taxiway sides, link spacing and stop bars as [the existing airport layout](../vendor/flight-web/src/airport-layout.js). The local ground curves with the game sphere. Final crosses the threshold at a nominal 15.24 m wheel datum and tangents onto the runway 390 m beyond it. The origin rises about the rearmost deployed wheels as the nose rotates.

| Airframe | Length × span | Final speed | Lift speed | Exit along runway | Corner radius and speed |
| --- | --- | --- | --- | --- | --- |
| Regional | 30 × 27 m | 59 m/s | 64 m/s | 1,860 m | 30 m at 5.5 m/s |
| Jet | 39 × 36 m | 66 m/s | 71 m/s | 1,860 m | 28 m at 5.3 m/s |
| Heavy | 64 × 61 m | 73 m/s | 79 m/s | 2,460 m | 22 m at 4 m/s |

A single aircraft uses the holding line at a time. The nose stops five metres before the painted bar. A clearance, a readback and the actual movement are separate decisions. A new obstruction can cancel the grant even after readback. When a turn ends between two samples, the player's position on the accepting tick takes priority over the pending clearance. The aircraft can go around through threshold crossing, with continuous position, horizontal speed, sink rate, attitude and gear state. After commitment a new obstacle ahead can cause emergency braking on rollout. A departure before rotation can reject a roll. Braking uses 3.6 m/s². If room remains after a stop, the aircraft accelerates from its new position. A short runway or insufficient climb room leaves it stopped for ground recovery.

[The board messages](../web/src/airport-traffic15-radio.js) report those decisions, plus observed touchdown, airborne and vacated events. These are local text events. They do not control the player's aircraft.

## Evidence and limits

Run `node.exe --test web/test/airport-traffic15.test.mjs` from the game root. The tests check all taxi tyre centres against the existing pavement at 50 Hz for 1,000 seconds. A separate 45-minute clear-field run at 50 Hz measured a minimum aircraft centre separation of 190.0 m. Other checks exercise five prolonged closures, an incursion after readback, a flown missed approach, a rejected roll, a stop after touchdown and isolation of previews. These are sampled centre distances. Physical hull contact remains the host's responsibility.

The roster is fixed. Routes use bounded kinematic motion, a dedicated parallel taxi lane, a 27-second intermediate parking stop and a return to the runway. There is no terminal docking, gate service, fuel burn, physical wake model, persistent save, arbitrary obstacle rerouting or automatic tug recovery in this module. The controller receives one player position. It cannot separately track an abandoned hull, rescue cell and tug until the host supplies those as distinct obstacles. A player can still cause an unavoidable collision. The traffic exercise makes no claim about actual airport operations or a real aircraft's performance.
