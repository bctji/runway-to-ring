# Guard Lab · Web Edition 03

Record paired examples of the browser game's safety controls for offline analysis or future learning. This local Node program runs both WebAssembly modules at 50 Hz. It needs no browser, rendering, GPU, model, training job or service account. It uses the existing Three.js dependency for scenery data and geometry.

## Run

Start in `studio/flight/orbit` in the rebuilt source kit. Use its Node environment, the existing `../web/node_modules/three` and the compiled `build-web-core/orbit_core.js`. The test fixture also accepts `ORBIT_CORE` for a local WebAssembly build. The recorder rejects the plain JavaScript fallback.

```bat
node.exe tools\guard-lab.mjs --seed 1703 --count 6 --stride 10 --out examples-a.jsonl
node.exe tools\guard-lab.mjs --seed 1703 --count 6 --stride 10 --out examples-b.jsonl
fc.exe /b examples-a.jsonl examples-b.jsonl
```

Use a **new filename** in an existing directory. Files are opened for exclusive creation. A second run with the same name fails. A valid run ends with an `end` record. Reject partial files, including a file left by an interrupted or failed process. A recorded crash is a valid outcome and does not stop the next episode.

| Option | Default | Meaning |
| --- | --- | --- |
| `--out` | required | Local UTF-8 JSONL file with a `.jsonl` extension |
| `--seed` | 1703 | Integer from 0 through 4294967295 |
| `--start` | 0 | Zero-based index of the first pair, preserving each pair's original parameters |
| `--count` | 6 | 1–48 scenarios, each with two independent episodes |
| `--case` | all | Cycle through tower, turn, takeoff and dip, or select one by name |
| `--stride` | 1 | Save every 1–50 ticks, plus changes in request, guard status, target or hold, and the terminal tick |
| `--max-steps` | family budget | Use 1–6000 ticks per episode in place of the family's normal time limit |

The first example of each selected family uses fixed parameters. Later examples vary the controls or wind using the recorded seed and pair index. A run with four or fewer scenarios in the default cycle therefore uses the same anchors for any seed. For a focused turn sweep, use `--case turn --count 8`. The highest settings can write hundreds of megabytes. Compare runs with the same source kit, module builds, Node version and options.

The default budgets are 48 seconds for tower, 35 seconds for turn and dip, and 32 seconds for takeoff. To observe an inconclusive pair for up to 120 seconds, keep its seed and original case selection. For example, to repeat pair 16 from a mixed batch, use the following command.

```bat
node.exe tools\guard-lab.mjs --seed 88471 --start 16 --count 1 --stride 5 --max-steps 6000 --out tower-long.jsonl
```

This replays both episodes from the start. Only the observation limit changes. The original result still describes the shorter window. The header records the explicit limit in `maxSteps`, or null for the scenario's `budget`.

## Objectives and labels

The recorder resets the craft and guard, creates an independent collision index and runs permission off before on. It checks the paired starting observations and trims, the selected guard and hands, and the 20 ms clock. Both episodes use the same timed input script. No recovery edits position, bypasses contact or rewinds.

| Family | Script | Explicit completion check |
| --- | --- | --- |
| tower | Manual 17C with brakes released, Q for 77 ticks, full throttle to tick 2200, then idle | One second on the ground after release below 0.4 m/s airspeed, more than 1400 m south of the threshold |
| turn | Open Ring floor with a held yaw for 25 seconds, then neutral. Variants may use roll and different winds | Two seconds after release in manual flight, height 10–300 m, absolute cross-track under 460 m and vertical speed under 15 m/s |
| takeoff | Manual 17C at full power, pitch up from tick 500 for 90 ticks, gear up from tick 650 | One second airborne, gear up, climbing above 120 m and more than 2200 m south |
| dip | Controlled 145 m/s pass from the threshold at 32 m, calm hands and a brief nose-down input from tick 1037 | One second climbing above 35 m after crossing 4800 m north |

All checks require the crew and both guard layers to be inactive during the stated interval. A physical web contact or native crash ends the episode as `failed`. Meeting the check earns `completed` for that objective only. Reaching a budget without either event earns `inconclusive`. A variation can miss the intended object or reach another hazard. Use the recorded target and contact ID to establish what happened. The dip uses the core's controlled `oc_begin` start, which leaves the local airport solids to the browser index. The other families use the game's original scenes.

## Data contract · homestead.guard-lab/1

Each line is a JSON object. Read the `kind` field first.

- `run` records the version, batch parameters, units, Node version and SHA-256 fingerprints of the recorder, flight module and principal web guard files. Keep the rest of the source kit with the data for replay.
- `start` identifies the episode, guard permission, pair seed, scenario parameters, absolute core start time, initial observation and first pilot command. The pair index is zero based.
- `step` carries one transition. `obs` is the pre-tick observation at `i`, `tS` is elapsed time, `pilot` is the requested input and `decision.submitted` is the final public command sent to the core. `decision.sas` captures the selected hold at submission. `webActive` indicates web intervention, and `threat` may be null during continued braking. A start-position impact can end an episode without an applied step, leaving `decision` null.
- `native` records post-tick v6 recovery status, the doing code from `core/orbit_guard.h` and cumulative saves. The native guard or flight laws can overrule a submitted command. Observed throttle and rates in `next` include physical lag. The final tick includes the outcome and reason.
- `episode` gives elapsed seconds, ticks, emitted step count, outcome, final core hash, web takes, native saves, closest measurements, web hit and native crash flag. Hit time `t` uses the core clock. Subtract `start.clockS` for elapsed time.
- `pair` compares both outcomes. `end` totals episodes by outcome, physics ticks and emitted transitions.

Positions use metres and velocities use m/s. DFW uses site east, north and up. Its velocity is a backward difference and is unavailable initially. `toEastTowerM` points to the cab roof centre. Ring uses sector arc, cross-track and floor height, with measured along, across and vertical speeds. Attitudes are heading, pitch and bank in degrees. Rates are pitch, roll and yaw in degrees per second. Throttle and brake range from 0 to 1. Stick and translation axes range from −1 to 1. Gear is a boolean. SAS and hands use the game enums.

`nearM` and `closest.metres` use a 250 m query against indexed obstacle envelopes with a 22 m aircraft allowance. A negative value alone does not establish contact. Null means no measurement, including outside the query range. DFW queries cover loaded plots. `nearestEast.metres` is horizontal centre distance only. Contact uses the separate swept hull and native crash path.

For learning, use `--stride 1` for contiguous episodes. A sparse row still describes a single 20 ms transition. Split related examples by scenario and keep both permission states together. Keep future outcomes, `next`, native responses and decisions out of pre-action observations. These are examples of a fallible guard, with no optimal-action guarantee or general safety claim.
