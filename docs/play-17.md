# Web 17 · Touchdown and service

The surface operations introduced in Web 17 are included in [Web 19](play-19.md). Select **Spaceport** at the desktop title, use **Port** in flight or open **Spaceport** beside **Ship systems** on the seated VR pause panel. The HUD service panel and the desktop controls operate the same valve. Open the game with `?port=stand`, `?port=arrival` or `?port=earth` for a direct start. The two final approach options replace the current flight. Use `?classic=16` to keep the earlier force model without the new panel.

## Turn around at Pad 2

1. Begin parked. Select your **target**. The target includes fuel already aboard.
2. Set the parking brake. Let the ship stop and shut down the drive. The pad, weight on wheels, brakes, motion, throttle and equipment affect eligibility.
3. Select **Refuel**. In the headset press **B** to resume the clock. **B** pauses it again. Disconnect from the Spaceport panel at any time. Moving, releasing the brake or lighting the engine closes the valve.
4. Check both masses. In the standard parked start, 3.68 t aboard and 12.40 t in the depot are available. Selecting 9.00 t moves 5.32 t over 16.64 simulation seconds, leaving 7.08 t in the depot. The valve cannot provide the full tank from these stores. Changing flights keeps the session's depot. Reloading the page starts a new practice session.
5. For a crew departure from a free parked flight, select **Take off** on the flight panel. Full tanks leave little margin. The ideal delta-v figure assumes an empty 30 t vehicle, a healthy drive and no losses.

## Compare two landings

**Earth.** Choose **17C final**. Watch the main tires begin to turn as the wheels touch. Smoke and grooves depend on actual slip energy. The force page reports the extra lift and reduced induced drag near the runway. Brake work is tracked separately. The surface camera is easiest to inspect in Chase.

**Ring.** Choose **Ring final**. Watch the underside close the gap. Three outlet streams strike the deck. The outward wall jets entrain air, lowering the pressure under the vehicle. Where they meet, a fountain pushes back. The force page reports both vertical terms. In the reference approach, about 12.4 kN downward and 4.8 kN upward were measured near touchdown. The crew compensates for the net loss. A nearly vertical arrival leaves very little rubber.

The recorded arrival keeps jet strike samples for an on-foot view when recording is enabled. On older recordings those samples are absent. Personal playback never moves fuel or creates a second aircraft. The gas, landing and wear coefficients are simplified estimates for Zero-One. They do not predict the handling of a real vehicle.

## Technical checks

Run `npm ci`, `npm run build`, then `node tools/web-check.mjs baseline surface17 surface-replay17`. Add `node tools/journey07.mjs --surface` and `node tools/journey07.mjs --surface --keys` to check both manual approaches. For the native bench, build CMake target `test_touchdown17` and run CTest with `-R touchdown17`. The optional Chrome script is `node qa/port17.mjs service build-web/index.html` with a second run using `--vr` for the simulated Quest controllers. Use the QA lockfile and Windows D3D11 setting from the Web 16 build notes.
