# Looking back along the delta

## Fly it

Open **Over Dallas** with **Free hands** on, Guard on and TV off. The direct start is `?scene=aerobatics&hands=free`. The aircraft starts at 3 km and 200 m/s.

1. In the cockpit, take the right grip in a neutral pose. Roll right briskly for about four tenths of a second. Return the wrist to neutral and pull back firmly. The starting throttle is enough. Full throttle gives a stronger pull.
2. Look right and slightly down over your shoulder. The sweep of the dark leading edge leads to the green starboard light. Look across to the port wing for the red light. At high load, white water curls over the strakes and streams away from the moving tips. In a steep bank, the ground on one side makes the white eddies easier to pick out.
3. Switch to Chase while holding the turn. Roll out and unload. The attached mist thins as the wing unloads. The lines already left in the air linger briefly along the curved track.

For a keyboard check, hold **D** for about 0.4 seconds, let it go and hold **S**. The steady tip light and the wing paint help distinguish a moving cloud from the pale spacecraft. Bank alone cannot turn the water on.

## Repeat the measurement

Run `node --test web/test/fx-load13.test.mjs` from the game directory after the browser build. The flight checks use `build-web-core/orbit_core.js` or `ORBIT_CORE` if set. The geometry and moisture checks also run independently of the built simulation.

Use the Dallas scene with the default guard, free controls, throttle 1, gear up, brake and translations zero. Fly 20 fixed ticks at full right roll and neutral pitch. Then fly 60 ticks at full aft pitch and neutral roll. Leave yaw at zero throughout. Run the effects once per tick for the reference history. A jump directly to the end provides no observed past positions to trail from.

| Reference at 9901.60 s | Observed |
| --- | ---: |
| Bank | 60.07° |
| Angle of attack | 16.83° |
| Indicated load | 5.99 g |
| Attached cloud intensity | 0.933 |
| Vortex intensity | 0.930 |
| Drawn lengths over four streams at 50 Hz | 182 |

The CPU test then rolls out and eases the nose down. After cloud intensity falls below 0.005, the shed wake remains visible for another 1.18 s in this run. A neutral stick in the bank can still sustain about 2 g. Segment counts depend on sample cadence. The flight hash must remain identical across each presentation update.

## Headset inspection

Use the original seated eye and native lens for each eye. In seat coordinates, positive X is right, positive Y is up and negative Z is ahead. For the right wing and its wake, try yaw −143° and pitch −4°, yaw followed by pitch, with the head 23 cm right and 6.5 cm up. For more of the near wing, try yaw −135° and pitch −12°, 25 cm right and 7 cm up. Mirror yaw and lateral offset for the left wing. A second check uses yaw ±153° and pitch −6° from the centred seat. These poses belong to the test observer. The game never steers the head into them.

Check the opaque wing, tip, fin, other occupants, canopy rim and mist in each eye. The cloud should stop at the metal. Move the head during a pause and the angles should change while the water stays in place. Check a second view from Chase. The CPU sightline test uses the posed opaque mesh and the actual glass, two levels of detail, a 66 mm pupil spacing, both shoulders and both the centred and leaning observer. It includes a blocked ray into the rear wall. A physical headset remains a separate comfort and performance check.

## How the picture is made

- The side lights continue across the canopy crown aft of the forward bow. The sill, the two lower rear seats and the fairing beside the lift fan leave sightlines to the delta. The pilot's eye, control locations, span, flight surfaces and contact points retain their original reference positions. The cockpit shader admits daylight through the larger opening.
- `fx-load13.js` bounds the reported load by a wing-lift estimate. The open Ring uses its moving local air. Pressure, density, speed, incidence and dynamic pressure matter. The sound signal can rise in dry air. The picture requires water from the existing humidity, suction and condensation model. The transonic front and separated wake retain their own presentation.
- `fx-load13-cloud.js` samples the rolled sheet in aircraft metres inside the existing mist pass. Both eyes share the flight-clock phase. Each has its own origin, projection and opaque hull depth. Optical depth along the wing is compressed for visibility. Drop sizes, turbulence, optical gain and the humidity profile are game choices.
- `fx-load13-wake.js` draws four short trails in one bounded instanced draw. Each length has a round density profile, a helical filament and a widening fringe. The tips follow the animated outer elevon hinges. Samples retain their emission position and local up direction in the Earth or rotating Ring frame. Changing views never reorients the history. Vacuum, a discontinuity or changing flight branches clears it.
- Low, the seated headset tier and the higher desktop tiers use the same geometry and per-view depth contract. The work adds no full-screen pass, new vehicle forces, camera roll or head shake.

## Looking down through the weather

Low and seated XR paint the flat weather layer before the near scene. A tower drawn later could appear as a dark fleck on an intervening cloud. The tower shader now intersects the view ray with the same 2 km shell, checks that the roof or wall lies behind it, and uses the existing weather field to reveal the already drawn cloud. The building locations, sizes, solid contacts and clear-weather depth writes are unchanged.

The regression flight reproduces the 40 ms wrist samples at 9902.20 s. A projection of the 74 Dallas roofs places them in the affected region. The CPU weather samples there give about 2–6% visibility through cloud, while the corresponding Las Colinas samples are clear. Those numbers describe the seeded weather on that particular pass.

