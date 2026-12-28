# E-01 escape warning · Web 14

[Open in Meta Quest Browser](https://bctji.github.io/runway-to-ring/?vr)

The display above your knees estimates the rescue cell’s path **if you finish the pull now**. It checks up to three seconds. A clear first three seconds can still end in a crash or leave you drifting in space.

## Read the handle

1. Start on **Pad 2**, choose **Cockpit** and resume with **B**. Look down at the striped loop between your knees. Reach for it with either controller, grip and trigger released.
2. Read the upper part of the display for the flight risk. The cyan strip below it tells you what your hand can do. **Grip + pull** means the loop is ready to grasp.
3. To practice cancelling, squeeze the middle-finger grip, lift a few centimetres and let go. The handle springs back. Move your hand away to dismiss the estimate.
4. To leave the aircraft, keep the grip squeezed and lift straight up **12.5 cm** within three seconds. **A full pull overrides the warning**, even with Guard on. It releases E-01 once and gives up control of the aircraft.

The physical handle also works with Guard off or aircraft power lost. A pause, tracking loss or change of view cancels a pull. Return to live Cockpit and make a fresh reach. A grip held before the reach keeps its flight-control role. Docking still prevents separation. There is no menu launch.

| What you see | What the estimate found |
| --- | --- |
| Red triangle and time, such as **Tree hit · 0.74 s** | Predicted loss. The time runs from a hypothetical release to the first affected 20 ms flight tick. It does not count down to an automatic launch. |
| Amber triangle, such as **No chute** or **Low clearance** | A concern within the short forecast. Air can be too thin for the chute, or the cell can pass close to the ground. |
| **No hit in 3 s** | No loss appeared during the sampled path. Landing remains unknown. |
| **Path unknown** | The path or local obstacle checks were unavailable or incomplete. |

The forecast changes as you fly. The black box records a fresh estimate at the actual pull and marks a manual override if you continued through a red or amber warning. With recording enabled, look for the **E-01** bookmark and the rescue events in the desktop report.

## Why the same bank can give different results

The cell leaves a moving mount. Its launch direction, the aircraft’s speed and spin, the one-shot booster, gravity, wind, air density and chute deployment all affect its path. The ground and overhead beams move with the Ring. The game checks the cell against them in that rotating frame. It also sweeps each segment through the same local scenery used by the live cell.

These examples compare predictions with actual releases from the same game state. The numbers apply only to these test flights.

| Flight | Prediction and observed result |
| --- | --- |
| Inverted about 44 m above Ring woodland | Tree contact after 0.74 s with Guard on or off |
| Inverted about 3 km over Dallas | No hit in the first 3 s. The main canopy was opening at 3 s. |
| Upright at 233.25 m on a pass under a yoke | Contact with the underside after 1.42 s |
| Upright at 228.11 m on the lower pass | The cell passed underneath. At 3 s it was still flying in air too thin for deployment. |
| High-speed pass at Mach 1.09 | Excess load after 0.66 s as the drogue opened |
| Approaching the east control tower at DFW | Tower contact after 0.36 s |
| Inverted about 63 m above the runway | Ground impact after 1.52 s |

## What the forecast assumes

The game runs the E-01 release and flight code on a copy. It estimates how the abandoned hull will move for clearance and possible recontact. While airborne the hull coasts with neutral pilot inputs and retains any automatic power setting. On its wheels it follows its current motion relative to the surface. Later crew actions, guard corrections, hull collisions and changes in traffic can alter the result. The preview spends no live fuel or battery charge, issues no flight commands and adds no recording frames.

The advisory usually refreshes about ten times a second during a reach and about twenty times a second during a pull or alert. The two eyes share one reading. Synthetic controller tests and paired browser views exercise the controls and display. Performance, comfort and readability still need verification on a physical headset.

After building the game, run `node tools/web-check.mjs xr-warning14` for the focused checks. They exercise the WebAssembly and plain JavaScript flight and obstacle engines. The tests fly to each release point using ordinary commands and compare the prediction with the first three seconds or the earlier contact. Separate checks cover hand cancellation, tracking interruptions, missing forecasts, recording isolation and visibility past either glove.
