# Zero-One · The Moon and back

[Play Web 19](https://bctji.github.io/runway-to-ring/) · [Quest 3](https://bctji.github.io/runway-to-ring/?vr&edition=19) · [Flight desk](https://bctji.github.io/runway-to-ring/lunar/) · [PDF supplement](https://bctji.github.io/runway-to-ring/lunar/Runway-to-Ring-Quest-3-Lunar-Flight-Supplement-19.pdf)

Web 19 builds on [Web 18 freight](play-18.md), [Web 17 landing physics and fuel service](play-17.md) and the Web 16 EVA game. It includes both Windows browser and immersive WebXR controls. The crew flies this expedition. Choose the burns, the destination and the pace. The four lunar shortcuts apply only while the separate transfer director is active.

## First flight on Quest 3

1. Open [the game in Quest Browser](https://bctji.github.io/runway-to-ring/?vr&edition=19), choose **Enter VR**, then **Lunar** on the flight panel. Press **B** to bring the panel back when flying. Aim with either controller and squeeze the index trigger to select. Release both grips before resuming. On desktop, open the bundled HTML and click **Lunar flight**. The **Moon** button opens the planner from an existing flight. A new parked start replaces the flight.
2. From Pad 2 choose **Free return** and **Load fuel**. On a fresh start the ship has 3.68 t, the depot 12.40 t. The 14 t target consumes 10.32 t. Open Lunar again to check both readings. To interrupt a transfer select **Stop load**. If you return from a walk without the brake set, **Brake & load** requests the parking brake first. The valve stays closed until the ship confirms the brake. The actual hose passes 320 kg per simulated second. Pausing the simulation stops flow.
3. Choose **Depart** for an accelerated crew climb to the departure hold or **Depart at 1×** to watch it in real time. The same 50 Hz flight and station traffic run either way. The director checks the measured fuel after the climb, relative speed, unpowered hold and equipment. An unavailable burn cannot be charged twice.
4. At the hold, select **Play** or resume with **B** and use **A** to advance to the next event. Each jump runs the intervening simulation. The first window includes the wait for the Moon to reach the launch phase. The clock reads T minus until ignition. The four-and-a-half-minute outward burn starts the transfer.
5. Watch the change in velocity near the Moon. With nominal injection, the free return swings around the Moon and back to Earth without a capture or return burn at the Moon. Leave **Brake at Earth** selected. The ship still has to slow down for entry.
6. At 120 km open Lunar and choose **Return to 17C**. **Fast crew** can accelerate the native return. Switch back to **Normal time** to watch the glow and landing. The approaching craft requests the 17C corridor before physically occupying the runway. Holding traffic remains present and the collision detector is live. After the stop, open **Lunar → Flight log** for observed fixes, burn costs, peak heating and 17C sink speed. The log lasts for this flight and is separate from the native black box.

| Action in space | Quest controllers | Desktop |
| --- | --- | --- |
| Advance one event | A | N |
| Pause or play | Right stick click | Space |
| Cycle Chase, Cockpit, Earth, Moon, Chart | X | V |
| Open controls | B | Esc folds or opens the panel |
| Recenter | Y | Drag to look in Chase or Cockpit |
| Select a chart scale | Chart in Lunar | M or Chart |

The rate selector cycles through adaptive time, real time and fixed multiples. The director pauses automatically at touchdown and the Earth handoff. In the lunar cockpit the left watch shows the flight clock, next event, propellant and thrust. The controls for the regular aircraft return with the atmospheric handoff. Sound is optional. The cockpit carries engine and equipment vibrations. There is no air path from a firing engine to an external observer in vacuum.

## Lunar orbit and landing

| Route | Suggested departure load | Supply from a fresh depot | Encounter |
| --- | ---: | --- | --- |
| Free return | 14 t | Direct | Pass at about 100 km |
| Lunar orbit | 18 t | One delivery | Brake, orbit and depart |
| Land & return | 30 t | One delivery | Powered descent, half-hour stop and ascent |

**Call & load** requests a real tanker if necessary. It waits until enough stock has arrived, then pumps. The freighter delivers dry cargo only. Independent tankers may continue to deliver during your climb. Changing scene retains station stock in this page session. Reloading the page begins a fresh practice world. A full load leaves very little vertical margin. One test climb used 99.91% of available thrust.

The near-side landing puts Earth above the horizon. After touchdown press X to cycle to Earth view. On the far side the Moon itself blocks the line of sight. The site selection changes when descent begins along the orbit. The ship spends its own propellant to climb again. Checkout fuel includes a planned 500 kg margin at entry, before atmospheric approach and landing expenses.

Try **Injection** at +1 or -1 m/s with **Correct drift**. Compare the two paid correction burns with the nominal mission. Before the relevant burns you can still change plans if the ship can fund them. Direct entry and disabled correction are loss exercises. Confirm the warning only if you are willing to lose this flight. **End flight** also requires confirmation. No forfeited propellant returns to stores.

## Scope of the flight model

The lunar director integrates finite thrust and the gravity of the Earth and a moving Moon in a plane. It projects the sky onto that plane, uses a circular lunar orbit, ideal attitude authority and spherical support under the wheels. The terrain is original scenery. The aircraft and its physical equipment resume from the same native branch. Systems and station operations do not run a week of life support or supply deliveries during the accelerated transfer. Live recordings of the native legs remain separate.

For a flyable Dallas approach the handoff rotates the incoming track onto a projected entry corridor. This keeps speed, radial motion, angular momentum magnitude, fuel, elapsed time to the nearest 20 ms tick and thermal history. It does not solve a real launch date, out-of-plane targeting or arbitrary geographic arrivals. The Web 19 route ends on Earth. There is no lunar walk or independent spacecraft piloting during the transfer.

For the separate JavaScript fallback check, set `LUNAR19_PLAIN=1` in your environment and run `node tools/web-check.mjs expedition19`. Leave the variable unset for the usual WebAssembly run.

For a local desktop start use `?moon=free`, `?moon=orbit` or `?moon=land`. For build details see [the browser toolchain](build-19.md). Run `node tools/web-edition.mjs` and `node tools/web-check.mjs` from a prepared checkout. The capture scripts in `qa` use the QA lockfile. `node qa/expedition19.mjs lunar build-web/index.html --vr` uses two simulated controllers and real stereo WebGL. Add `--resume` for a tracking and session interruption. On Windows set `RING_QA_D3D=1` for local D3D11 checks. Software rehearsals and desktop timings cannot certify headset performance or comfort.

## Fly a complete circuit in the test rig

From the repository root, run `node tools/roundtrip19.mjs --play`. A simulated pilot uses the visible director commands with a 0.6 s delay from runway 17C to Pad 2. The check continues with the same flight core, airport and station traffic enabled, real delivery receipts and a powered lunar landing. Automatic time control advances the coast and powered legs. The script also resumes after the planned stop. It checks final touchdown, positive propellant and the depot balance. The output records actual events and the planned corridor assumption still applies. Use `--keys` to simulate keyboard inputs on the first leg, `--far` for the second landing site, `--orbit` or `--free` for alternate routes, and omit `--play` to advance event by event.

For the Gateway controller circuit, run `node qa/headset11.mjs gateway build-web/index.html --expedition`. It starts on Ring final and accelerates the initial approach on the real core. At the lookout it requests both supply flights, watches their deliveries, plays the personal arrival, reboards Zero-One and uses the observed fuel for a lunar landing and a return to 17C. The optional timing wrapper measures only the freight update call and includes clock quantization. Do not use that number as a headset frame time.

## How the landing check works

On a crewed Earth return with Ship systems enabled, the Guard tests a copy of the flight. If a go-around is still possible it can accept that escape. When it needs to rely on a landing, contact with the main wheels alone cannot earn a successful stop. The simulation must show a stop on the runway, all three legs locked and loaded, idle power, braking and less than 0.3 m/s relative to the ground for 150 consecutive ticks. The normal forecast can extend once after the first contact to cover a long rollout. Bouncing does not move that deadline.

In the native damaged-gear test a preset missing nose assembly led to a crash after several seconds rolling on both main wheels. With Guard enabled it intervened while airborne. This demonstrates an escape from that approach, without guaranteeing a later safe landing or creating replacement fuel. Run the CMake `test_guard_rest19` target to compare the two cases and the healthy control.
