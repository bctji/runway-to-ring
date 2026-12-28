# Flight recorder · Web Edition 14

## Following a pilot escape

Open the [manual override report](https://github.com/bctji/runway-to-ring/releases/download/web-14/Override-14.html). Expand **Rescue cell events**. In this inverted pass, **Escape forecast** predicted a tree strike 0.74 seconds from release. **Manual override** shows that the pilot completed the pull. **Obstacle contact** records the actual tree on the same tick as predicted. This example uses the simulation's own test controls.

[Download the parked Pad 2 escape report](https://github.com/bctji/runway-to-ring/releases/download/web-14/E-01-14.html) and expand **E-01 · Rescue cell events**. Times in this panel start at release. Look for **Boost complete**, **Top of climb** and **Pilot outcome**.

With recording enabled, a [physical release](escape-14.md) in the headset creates an **E-01** bookmark when the attempt ends. Open its report to see **Rescue cell events**. A separation and a successful landing are different events. If the aircraft crashes first, its 3D replay ends at impact. The pilot may still be descending. The report can show that later outcome without adding artificial samples to the flight. The replay camera stays with the aircraft.

**Black box** is in the opening menu and the Flight controls panel. It records measurements of this game on this device. To try it, start [The tank dry](https://bctji.github.io/runway-to-ring/?scene=glide&guard=on&hands=calm). The aircraft starts with no propellant. Pitch down and watch what happens to the requested and delivered thrust during a recovery.

## Find what failed first

Choose **Black box** or **Shift+K**, select a Systems clip and try **First fault**, **First damage**, **Peak heat** or **Inspect systems**. Select **Aircraft systems** in the event filter to follow the causal sequence. The timeline is in simulation time. Systems flights carry 233 fields per sample. Classic flights and old recordings keep the original 110. A systems clip includes the actual leg positions for playback. [Read the channels and limits](recorder12-systems.md).

Open these self-contained reports in a browser after downloading them.

- [Gear override over the Ring](https://github.com/bctji/runway-to-ring/releases/download/web-14/Gear-Failure-14.html)
- [Inverted entry and thermal failures](https://github.com/bctji/runway-to-ring/releases/download/web-14/Entry-Heat-14.html)
- [Transfer and gear extension on final](https://github.com/bctji/runway-to-ring/releases/download/web-14/Power-Transfer-14.html)

## Save and review

1. Leave recording on for five minutes of rolling data or select **30 seconds** for a smaller buffer. **Recorder off** clears the unsaved window. Saved clips remain. The chosen setting is remembered when browser storage is available.
2. In flight press **Shift+M** to bookmark, or open the black box with **Shift+K** and choose **Bookmark**. An impact freezes the window. Landing and coming to a stop with the engine off also saves a clip.
3. In VR, press **B** and select **Black box**. After a crash that panel opens automatically. Select the impact with either trigger. **A** plays, **X** changes the camera, the left thumbstick seeks and **B** returns to the paused seat. The replay camera and live camera are independent. Your previous live view returns when you close the clip. See the [headset guide](quest-14.md) for all controls. For detailed charts and downloads use **Exit VR → Black box** on that same device.
4. Select **Review**, choose an event and step through the 20 ms ticks. Use **Last 30 s**, **10 s** or **1 s** to zoom into a recovery. Space plays or pauses the report. Arrow keys move one tick, or one second with Shift. The profile and plan views show the track from different angles.
5. **3D replay** reconstructs the final 30 seconds inside the game. Try Chase, Wing and Fly-by. Exit film returns to the report. The ordinary **Flight film** still records longer flights in the current tab and is available with **Shift+[**.
6. **Save HTML** downloads an interactive report you can open offline. **Save JSONL** downloads one header, then numeric observations and timestamped events. Each tick uses the field order in the header. The portable reports contain the measurements. The game’s separate 3D replay stays in the browser.

Edition 14 shares the local archive with Editions 08 through 13. Compatible recordings stay available when you update the site in the same browser profile. Opening a downloaded HTML file can give it different storage. The newest three impacts, two bookmarks and one stop roll over separately. The recordings use the current browser profile’s IndexedDB. Browser settings, disk pressure or clearing site data can remove them. If a save fails, the archive labels the clip **Session** so you can export it before closing. The recorder sends nothing to a server and records no audio, room images, identity, headset pose stream or desktop footage. Its automatic capture requires a simulated incident. It cannot guarantee recovery from a browser or device crash.

## Replay your flight while walking

The desktop black box and its in-headset equivalent still provide about 30 seconds of close-up 3D footage. **Watch my arrival** uses an additional motion history in the current Ring. It can cover up to five minutes with a full buffer. A 30-second setting, a shorter flight or an older recording provides only the available span.

## Watch my arrival

1. [Start the crew landing on the strip](https://bctji.github.io/runway-to-ring/?scene=approach) or fly your own approach. Keep the black box on. The short start takes about a minute to land and park.
2. With the ship stopped, press **Enter** to climb down. Walk forward with **W** or run with **Shift+W** until the distance prompt clears. This leaves room for the live ship’s ladder and landing gear.
3. Press **I** or choose **Watch my arrival**. Select **30 s** to start 30 seconds before wheel contact or **Full clip** to start at the oldest recorded moment.
4. Press **L** to look toward the aircraft. You can keep walking, turn away and look back. **K** pauses only the recording. **I** folds the controls and **U** brings the parked ship back.

For an elevated view, follow the Gateway signs to the amber entrance. Step inside the glass lift and press **E**. At the top, walk to the Pad 2 window, 18 m above the strip. Try **Closest pass here** and press **L**.

With a Quest 3 you can stay in VR. After the drive stops, choose **Exit aircraft**, follow the amber directions to the glass lift and press **X** at the window. [Headset controls](quest-14.md)

| Choice | What it does |
| --- | --- |
| Recording selector | Choose a saved compatible Ring landing, pass, bookmark or impact. Save aerobatics with Shift+M before leaving that flight. |
| Full clip | Play from the first available sample, including any time after touchdown. |
| 30 s, 1 min, 2 min or 5 min | Start that far ahead of touchdown when the history reaches back that far. Use Full clip for the whole five minutes if that includes rollout. |
| Closest pass here | Search airborne samples for the closest flight past your current location and start up to 12 seconds earlier. |
| Timeline and back 10 s | Move to a recorded time and pause. Press K to continue. |
| Look | Turn toward the aircraft once. The walker keeps control of where to look. |

The live aircraft remains parked and keeps its fuel, control state and boarding position. Only its visible model follows the recording. People, lighting and station clocks continue in the present. The ship returns automatically near the berth, at the end of the recording, on reset or before boarding. It has no collision or gameplay authority during playback. A real landing is retained at the stop, so walking around afterward does not shorten it. A start already parked cannot recreate a flight you never made.

The motion history stores up to 15,001 samples in Ring coordinates. At 30 floats per sample it uses about 1.8 MB before storage overhead. The separate motion and movie buffers stay local. HTML and JSONL exports keep their established telemetry format. An older compatible movie can play its actual duration. Gaps or incompatible worlds may make a recording unavailable.

Sound follows the current listener and the recorded source. The game approximates propagation through the air along the Ring, including direction, pitch shift, time of arrival, interior muffling and a return around the band for strong shocks. Individual walls are not acoustically traced. A late shock can arrive after the ship returns to its stand. Use Stop to silence that playback. Enable game sound to hear it.

## The dry-tank example

In this [downloadable example](https://github.com/bctji/runway-to-ring/releases/download/web-14/Dry-Tank-14.html), a scripted pilot holds full forward stick and full lever from the glide start. The first handback is at 20.76 s. The airport guard hands back at 24.72 s while the plane is still descending. At 27.32 s the flight guard requests 24.93 MN·m of nose-up torque. Only 5.29 MN·m is available and the aircraft applies all of it. The guard switches to glide and lowers the gear at 28.56 s. Contact occurs at 33.22 s.

The main drive supplies zero thrust throughout. Aerodynamic force and the separate maneuvering jets still act on the vehicle. The recording is one reproducible test with a specific scenery configuration. Different inputs or scenery can change the outcome.

## Understand the evidence

| Readout | Meaning |
| --- | --- |
| Pilot | Normalized control inputs after mapping. A dash means the channel was unavailable or someone else was flying. |
| To core | Commands submitted after the airport or city check. These are suppressed when the native guard or crew supersedes them. |
| Director | The current hand target, where that guide supplies one. |
| Control | The authority recorded on that tick. A takeover starts an intervention. A later handback is a separate observation. A takeover counter alone does not establish that the craft survived. |
| Drive request | Power requested by the selected controller before engine lag and fuel limits. |
| Delivered | Actual main drive setting after lag and the empty-tank cutoff. The force readout uses newtons. |
| Pitch request, limit and applied | Rotational moment in meganewton-metres. A controller can ask for more turning force than the available controls can supply. |
| Small jets | The game’s separately modeled translation acceleration in m/s². The model has no separate consumable jet reservoir. |
| Local Mach | Speed relative to the moving air divided by its local sound speed. In the Ring the temperature is 288.15 K throughout the air column. Pressure and density fall together. The barrier is about 340.3 m/s. The air layer ends 300 m above the floor. |
| Force breakdown | Gravity, aerodynamic force, engine, translation jets, wheel contact and net acceleration projected along local up at the first physics evaluation of the interval. The Ring uses its inward normal when in Ring air. Measured vertical speed can also change because the frame moves. |

Flight observations use a bounded 50 Hz buffer of 15,001 samples, or 1,501 in compact mode, including both ends. The positional replay keeps about 25 samples per second for the most recent 30 seconds, plus a final observation for an intervening impact. Playback interpolates vehicle poses and renders scenery. Consult the tick view for exact event timing. A new scene, reset or time discontinuity starts fresh data. An archive cannot take control of a vehicle or resume an earlier game state.

[Open the game](https://bctji.github.io/runway-to-ring/) · [Controller guide](quest-14.md)
