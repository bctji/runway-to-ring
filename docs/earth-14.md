# Step out of E-01 on Earth · Web 14

[Open in Meta Quest Browser](https://bctji.github.io/runway-to-ring/?vr) · [Escape handle and warning](warning-14.md) · [Walking controls](movement-14.md)

After a successful landing on dry, accessible ground, choose **Step out** on the rescue panel. You start facing the empty seat a few steps away. Its orange casing, raised yellow handle and flashing beacon mark the place the pilot landed. The guide and your left wrist show how to find it again.

## Try it at 17C

1. Select **17C runway** in VR. Use **Cockpit** and press **B** to resume. Look down and approach the striped handle between your knees with a free hand. Read the warning. When the grip cue appears, squeeze the grip and lift straight up **12.5 cm**. A full pull gives up control of this aircraft.
2. Release the grip. Watch the cell rise and descend. Wait for **Landed** and the rescue panel. The aircraft can have a different outcome.
3. Center both sticks, aim at **Step out** and press either trigger. Try walking sideways with the left stick for a view of the empty seat and its bundled parachute. The right stick turns you in 30° steps. **Y** recenters your view.
4. To move while looking sideways, press **B**, switch **Gaze direction** to **Body heading**, then choose **Resume walk**. To try the short arc, stand still, hold the left trigger, point at clear ground and wait for **Release to move**. Release to move up to 4 m. Press **A** or squeeze either grip to cancel.
5. Press **B** and choose **End walk** to return to the paused rescue panel from anywhere on foot. Choose **Black box** to review the flight, **Step out** to start beside the cell again, or **Retry** for a fresh flight.

## If the way is blocked

Successful contact can still leave the cell over water, on a slope too steep to stand on, or without a clear way out. The panel gives a reason when you cannot step out. A lost cell cannot start a walk.

While walking, a clear destination can be out of reach. The game checks the path, the ground under your feet and the space up to your head. Walk around the cell, signs and buildings. A jump or an arc cannot skip a wall or a break in the ground. After a tracking interruption, restore both controllers, release the grips and triggers, center the sticks and resume. Aim again with a fresh press.

## What stays where you left it

The flight, aircraft equipment and recorder stay at the landing tick. The watch adds your time on foot and shows outside air pressure at your location. The empty aircraft remains separate and cannot be boarded. The Ring’s lift and **Watch my arrival** are available on the Ring.

The game uses its own curved Earth, terrain, water and obstacle data. Buildings, trees and the abandoned aircraft use collision shapes. Decorative details and individual pieces of wreckage may differ from those shapes. The walk is a headset feature. Physical Quest comfort and performance still need testing.

After building the game, run `node --test web/test/xr-earth14.test.mjs`. The tests fly the 17C escape in both flight engines, simulate controller movement and tracking loss, and check that the flight and recording stay unchanged. Separate placement probes check airport and downtown towers, a runway sign, the Gulf platform edge, the island and mountain slopes.
