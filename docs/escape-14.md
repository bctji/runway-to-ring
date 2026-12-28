# E-01 pilot escape · Web 14

[Quest controls](quest-14.md) · [Cockpit switches](switches-13.md) · [Flight recorder](flight-recorder-14.md)

The yellow and black loop between your knees releases the pilot’s seat inside a sealed rescue cell. **You get one release per flight.** Your view stays with the pilot, and the aircraft continues on its own. This is a fictional game system. Its limits apply only in the game.

## Try it on Pad 2

1. Enter VR with two tracked controllers. Choose **Pad 2** for a parked start. Face forward, tap **Y** to recenter if needed, release both grips and press **B** to fly. Use the **Cockpit** view.
2. Look down at the striped loop. Bring either hand to it with the index trigger and middle-finger grip both released. Put the hand itself over the loop. The handle senses the controller grip position.
3. Wait for **HOLD NEAR** to change to **GRIP + PULL**. The strip turns green after about 0.13 seconds. You may feel a short pulse. Check the [forecast](warning-14.md) above the grip cue before committing. A full pull overrides it.
4. Squeeze the middle-finger grip and keep it held. Lift that hand straight up **12.5 cm**, about five inches, in one smooth motion. **PULL UP** appears as the handle starts moving. Complete the lift within three seconds.

To cancel, let go before completing the lift. A grip you were already holding keeps its flight-control role as it passes the loop. If the stick or throttle moves instead, release the grip, bring your hand back to the loop and wait for green again.

A large sideways movement, a sudden tracking jump, a pause or a view change cancels the pull. After tracking loss, restore tracking, release both grips, center the sticks and press **B** to resume. Start the reach again. The handle is unavailable in Chase, menus, replay, on foot, after a crash or while attached to the docking port.

## Follow the pilot

The game separates 195 kg from the aircraft and applies recoil to the hull. E-01 has its own **15 minutes of reserve** and can release even if the aircraft loses electrical power. You can still turn your head. The aircraft stops accepting your flight inputs. An engaged crew or collision guard can continue to act on the hull.

The rail initially kicks the cell away from the airframe. The cell then uses its own one-shot booster for 0.22 seconds. In the [parked Pad 2 recording](https://github.com/bctji/runway-to-ring/releases/download/web-14/E-01-14.html), the boost peaks at 20.5 g in the simulation. The seat rises from 4.4 m to about 102 m above the floor. The main canopy starts opening near the top. A rolling aircraft can send that same impulse toward a wall or the ground. These are game settings, with no claim of human tolerance or real seat performance.

Read the cell panel or your left wrist for height, vertical speed and reserve. **SHIP IMPACT** reports the aircraft’s fate. The pilot can still land after that message.

- In suitable air, a small braking parachute opens once the cell clears the aircraft and the air load falls enough. The main canopy opens automatically as the cell slows.
- In orbit, the cell coasts under gravity. A parachute cannot slow it in vacuum. There is no steering, powered return or automatic pickup.
- Excessive load, heating, a collision or an exhausted reserve can end the attempt. The game counts a landing only after clearance and at a contact speed of 11.5 m/s or less relative to the surface. On the Ring, that surface is moving.

Press **B** to pause and **Continue** to follow a cell in flight. A successful recovery can unlock **Step out** on the Ring or [Earth](earth-14.md). The walker appears beside the landed seat when there is a dry, clear path. A failed escape, water or unsuitable ground can prevent this. [Walking controls](movement-14.md)

Use **B → End walk** for the rescue panel. The abandoned hull cannot be boarded. **Retry** gives you a new occupied flight. **Exit VR** ends the rescue session.

## Review the outcome

With recording enabled, look in **Black box** for an **E-01** bookmark. The 3D replay follows the aircraft. It shows the separation if that instant is within the retained movie. The desktop review lists **Rescue cell events**, including the pilot’s outcome when available. If the hull recorder stopped at impact, the cell’s later events can extend beyond the last aircraft frame. Leaving early preserves only the events reached so far.

## What happens upside down

The grip cue means the handle is ready. It gives no clearance guarantee. The collision guard protects the spaceplane, and a deliberate manual release remains available with it on or off. The cell leaves along the ship's local up direction and inherits the velocity of its mount. Look at what lies in that path.

For a reproducible comparison after building the game, run `node tools/escape-attitude13.mjs`. The test flies to each attitude using normal inputs and calls release directly at the chosen instant. The hand gesture is tested separately.

| Start and attitude | Recorded outcome |
| --- | --- |
| Ring, wings level, 45 m above the floor | Canopy landing |
| Ring, 179° bank, 44 m above the floor | Tree strike before the canopy opened |
| Dallas, 179° bank, roughly 3 km altitude | Canopy landing |

These examples use the seeded wind and the particular scenery on each flight. The results apply to those trajectories only. Wind can carry a low descent into a nearby fence even in a parked exercise. An upright departure can also meet one of the overhead trusses.
