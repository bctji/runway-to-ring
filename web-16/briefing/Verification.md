# Powered EVA suit · Web Edition 16

[Source revision 74c6674c18](https://github.com/bctji/runway-to-ring/commit/74c6674c1819fe298f2ed5cf0ea5ab7e9a5a92a4) · [Open on Quest 3](https://bctji.github.io/runway-to-ring/?vr&edition=16)

**HTML** · 9,510,070 bytes · SHA-256 `aafc49aaaaf36c7067e0022785742b9893d45ba490d32150c3213b40b1cde6de`

[Open the briefing](./) · [Read the guide](https://github.com/bctji/runway-to-ring/blob/web-16/docs/play-16.md) · [View the crossing](First-Crossing-16.mp4) · [Recorded readings](Checks/Scenic-telemetry.csv)

## Flight evidence

The table reports simulation time. Both outbound tests started with 18 kg at the ladder and took the same first hop. The canal leg follows Scenic. Both Economy legs follow a fresh ladder hop in a separate visit. The suit body reference is one metre above the floor at rest.

| Segment | Duration | Peak height of body | Vacuum | Fuel after landing |
|---|---:|---:|---:|---:|
| Ladder to launch terrace | 23.86 s | 37.50 m | 0 | 16.11 kg |
| [Scenic to far terrace](Checks/Scenic.png) | 101.24 s | 4,100.00 m | 68.66 s | 5.75 kg |
| Canal bank after Scenic | 24.54 s | 37.18 m | 0 | 3.91 kg |
| [Economy to far terrace](Checks/Economy.png) | 120.16 s | 601.84 m | 94.98 s | 8.55 kg |
| Economy back to launch terrace | 120.16 s | 601.84 m | 94.98 s | 1.34 kg |

These are assisted flights using the actual WebAssembly model at 50 Hz. The tests check ground contact, time, remaining supplies and alignment. They also cover a fresh launch in the reverse direction in strong wind. The highest measured suit turn rate on the standard Scenic leg was 1.89°/s. Economy took longer and turned more quickly at its peak, about 6.43°/s.

**Approach warning.** At step 1,972 of each Scenic crossing, the forecast for free drift detects a structure within 13 seconds. The powered forecast clears it. Both checks execute before the same accepted physics step. A separate test places an obstruction directly on the powered path.

## Browser checks

The WebXR harness supplies synthetic tracked poses, two controllers and two eye views to Chrome on the Windows D3D11 hardware path. Travel segments may step several simulation ticks per frame. Captures are from the game. The 20.2-second MP4 is an accelerated silent preview of an earlier successful crossing from the same development cycle. Its 505 synchronized readings come from that recording.

- **Scenic** · [Arm on Pad 2](Checks/Panel.png), fly both legs, stow and [walk on the far side](Checks/Far-side.png) in one immersive session.
- **Economy** · Return on the same supply. The planner [declines the last hop](Checks/Reserve.png) with 1.34 kg left. Continue on foot.
- **Manual** · Lift, lose tracking and recover. With the stick displaced, the simulation remained at exactly 1,131.24 s. Center controls and resume, descend, stow and board.
- **Alternate controls** · [Grab Anywhere and grip plus stick](Checks/Controls.png), rise, bank, descend and walk. [Look down at the suit](Checks/Suit.png).
- **Tether** · [Fire and latch](Checks/Tether.png), release the trigger, reel, pay out and release the line.
- **Session exit** · Leave VR mid-ascent. Canceling the dialog stays paused. Continue on screen, disable Guard, make a hard landing, retry and rearm.
- **Desktop** · [Reach the far side](Checks/Desktop.png), continue over the canal, download JSONL and stow.

## Rebuild and regression

A fresh checkout of the staged tree installed locked dependencies from the local cache and rebuilt the same HTML using the checked-in Wasm and JavaScript factories. The two flight factories were compiled during development. The clean repack used the generated modules. The historic Handover 6 digest and the 17C crew ascent hash `03b21c18` matched. The three C++ tests covering the equipped walker, partial-tick impact and tether passed.

The clean regression run passed 1,338 of 1,341 checks on its first pass. Two older route fixtures still forecast an unpowered coast during automatic burns. They were updated to test **both** paths and passed in a 46-check rerun. The optional Chrome pointer test passed separately in a seven-check run. This accounts for all 1,341 checks across the runs. [Read the reconciled check record and nine flight measurements](Checks/Build-report.json).

Chrome also verified the local briefing at three widths and jumped to the vacuum, high point, air return and landing readings in the recording. The desktop button opened the exact offline game and armed the pack. The packaged file completed both the Scenic crossing and the alternate grip-control test in stereo.

## Limits

No physical Quest 3 was connected for testing. Performance, comfort, haptics, audio balance, headset browser permissions and actual controller reach remain unmeasured. See the field guide for the controls and current limits.
