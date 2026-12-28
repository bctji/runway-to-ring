# Runway to Ring · Desktop flight director

**Open [Runway-to-Ring-12.html](https://bctji.github.io/runway-to-ring/?guided) in Chrome on Windows.** Under the gold landing button, choose **Fly DFW to Pad 2**. The briefing waits for you. Leave cue lead at **0.6 s** for a first try. Choose **Fly by hand** or **Watch demo**. The full trip takes about 33 minutes at real time on the reference flight.

The gold **Land inside the Ring** button still puts you on short final with the crew. **Pad 2 practice** starts a separate hand-flown final. **Practice from orbit** in the new briefing skips departure. The full DFW route starts on the runway and runs continuously.

For live headset views, [see the Quest controller guide](quest-12.md). The desktop controls below remain available.

## Fly with the equipment model

[Fly 17C to Pad 2 with systems](https://bctji.github.io/runway-to-ring/?systems=guided). The small **SYS** tab keeps the windshield clear. Click it or use **Shift+E** for the live instruments. Keep following the director's standard cues. A gear input moves the handle. Watch the individual indicators for a lock. Gear protection stays separate from the collision guard.

**Power** shows each source, current, available reserve and the direction of transfer. **Gear** shows the local dynamic pressure, motor input and compressive contact load at each leg. **Heat** shows temperatures in kelvin and accumulated damage by region. The failure switches are under **Drives & fault controls**. A failed sensor can hide a lock that exists. A power failure can leave a perfectly healthy leg in the bay.

Starting another flight restores a fresh airframe. [Player exercises](play-12.md) · [Control and protection details](electrical-12.md)

## Choose what you see

**Chase** shows the whole spaceplane and defaults on for a new desktop guided flight. Select **Cockpit** to sit behind the windshield. The selector is available in the briefing and during flight. Press **Shift+B** in Cockpit to alternate between the unobstructed windshield and the modeled instrument panel. **V** still cycles the other cameras. A view change leaves your controls, the guard and the director untouched.

For a short flight, go straight to [Practice from orbit in Chase](https://bctji.github.io/runway-to-ring/?guided=orbit&view=chase) or [the same flight in Cockpit](https://bctji.github.io/runway-to-ring/?guided=orbit&view=cockpit). For the crew's one-minute landing choose [Land inside the Ring](https://bctji.github.io/runway-to-ring/?scene=approach).

## What the small square means

It shows **your stick**. The white dot is where you have it now. The blue ring is the suggested position. Move the dot into the ring. If they are together in the middle, leave the stick centered. A blue ring above center means pull back. A ring to the left means move left. The percentages alongside give the exact sense and size of each correction. The dot moves more per percent near center, so small changes stay visible.

The square and the view ahead answer different questions.

| Mark | What to use it for |
| --- | --- |
| Gold wings | Where the aircraft points. |
| Green winged circle | Where the aircraft is going in the indicated frame. At rest there is no useful travel direction. |
| Bright blue cross | Where the director recommends pointing when there is a meaningful attitude target. |
| White dot and blue ring | How to move the stick. During a velocity hold, the controls set travel rates and the blue attitude cross drops away. |
| Left power column | Higher is more. White is your lever, blue is the request. ENG is delivered engine output, which can lag or differ from the lever. PWR · LIFT means the lever commands rise or sink. |
| Right vertical speed | The pivot is on the right. The left tip moves up in a climb, down in descent and through center at zero. It measures actual vertical speed in m/s. |
| Short yaw rail | Move the white index toward the blue cue. |

When the floor is the reference, **REL** is speed relative to the moving Ring and **FLOOR** is height above the floor radius. Near touchdown the center of the plane still stands nearly three metres above the pavement. You can be pointed up while moving down. On the strip, the green symbol gives you that information at a glance.

## Fly the route

1. **Runway 17C.** Leave the brakes on for the countdown. When prompted, tap **B** once to release. Use **=** or **+** for more power, **−** for less. Set 60% to begin. Pull **S** when ROTATE appears. **W** pushes. **A/D** control roll, **Q/E** yaw, and the arrow keys give smaller changes. Follow the gear prompt with **G**. A mapped joystick works through the same input path.
2. **Climb and insert.** Keep the white marks near the blue ones. Follow the lever target as well as pitch and roll. **X** cuts power. **Z** selects full. Keep flying the orbital corrections if a late launch leaves you well away from the expected position.
3. **Press 2 when offered.** This selects relative velocity control. The stick sets forward or lateral motion in the indicated reference. Use the lever for vertical motion. Center holds zero commanded vertical speed. On keyboard, **W/S** and **A/D** now adjust retained trim by 1% per tap. The arrows trim by 0.25%. **=** and **−** adjust the retained lever in 1% steps. Release when aligned. A physical axis stays proportional.
4. **Press 3 when offered.** This arms the rolling frame. The next control reference engages as you cross the moving gate. Continue matching the stick and lever while the route bends inside the Ring. The ground and the spacecraft keep moving. Lower the gear when prompted.
5. **Press 6 when offered.** This arms deck hold for the strip. Use the illuminated number button instead of the key if you prefer. Keep tracking until the reference actually changes. On final the stick springs back on release and the keyboard lever stays where you leave it. Let the ship slow down, follow corrections, and use **I/K** for forward or aft nudges and **J/L** for sideways nudges. The guide calls for low power to settle.
6. **Park and step out.** Set idle with **X** and apply the brakes with **B** if requested. Wait for the drive to stop. **Step out** or **Enter** then puts you on the ladder. **Shift+[** opens the flight film. Try **4** for a passing view from the Ring. **Home** in the film goes to the beginning. **Esc** returns to live flight.

## Who is flying

**PILOT** means you are supplying the inputs. The aircraft stabilizes itself in the selected flight law. The director cannot steer, change your power, accept an upcoming mode or lower your gear. Intercept and the turn require velocity stabilization. Use **Exit guide** for unrestricted flight. The stored Free hands setting returns on exit.

**DEMO** means a software pilot is following the same recommendations. It runs the long portions faster, then slows for final. **Space**, the AP button or **Take control** hands the flight to you. In the guided route, Space and AP can also return control to the demo. A flight that used it stays marked **DEMO USED**, even if you land it. In ordinary flight the AP switch requests the existing crew. The guard can still override unsafe flight. A locked switch shows its reason when pressed.

The guard starts armed on the route unless the URL explicitly selects guard off. It cannot guarantee a recovery. A missed approach or guard recovery ends the guidance attempt. **Backspace** retries from your chosen start. Exit the guide to continue flying independently. For a serious hand-flying attempt leave time at **1×**. Comma slows or pauses. Period resumes or speeds up. Cue lead anticipates response. It does not delay the controls.

## Keep the view you like

- **V** cycles the cameras available where you are, including cockpit and third-person Chase. The cockpit keeps its own perspective. Drag and zoom in Chase.
- **Shift+B**, the route HUD button or **Flight controls → Windshield** switches the overlay. Ordinary flights start with their original view. A guided attempt offers the new display. Mouse motion and changing views never reactivate a hidden overlay.
- Fold the right-side **AP · Guard · Law · Gear** bank with its top tab. Flight controls, the bank and the windshield are independent. **]** clears or restores the instruments. **Home** outside the film returns to the menu.
- The screen overlay is for manual cockpit and Chase flight, including the named demo. It steps aside for the original crew, guard takeovers, the immersive headset, cruise, walking and flight film. The other cameras keep their own views.
- **/** opens joystick setup. Calibrate a physical lever and check pickup before a flight. The full route is designed for desktop keyboard or a mapped stick with access to the discrete keys or buttons. Real hardware and human handling still need a pilot trial.

[Back to the game](https://bctji.github.io/runway-to-ring/) and [offline downloads](https://github.com/bctji/runway-to-ring/releases/tag/web-12)
