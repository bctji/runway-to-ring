# 4 · Past the stall

A slender wing does not stall as a plank does. Past ten degrees or so its lift is mostly two vortices lying along its edges, and it ends where they **burst**. The burst comes up out of the wake, reaches the trailing edge at 34° of attack
and is at the apex by 51°.

**How much of the wing has burst**, B, slower than sound. Where the burst stands along the wing, 1 at the trailing edge and 0 at the apex:

    x = (51° - a) / (51° - 34°), held to 0 .. 1          B = 1 - x²

for the flow ahead of it is conical, and a wing whole as far as x has x² of the whole wing's push. **Ahead of the burst** the wing keeps page 0's lift; **behind it** it is a stalled plate, which the air pushes square to itself, and with a little more from what is left of the swirl:

    CN = 1.149 (1 + 0.35 cos a)        lift = CN cos a        drag = CD0 + CN sin a

    whole = page 0's     stalled = these     and the craft gets   whole + B (stalled - whole)

So the lift is at its most, 1.70, at 34°, and 0.67 by 60°. Below 34° nothing of this is there, not even a nought.

**It always wants its nose back in the wind.** The plate's push stands behind the centre of mass, `0.25 - 0.125 (nose's share of the way it goes)` of the chord: further aft the more broadside the craft is. So there is no attack that locks it, which is the difference between a thing one can play in and a trap.

**What it loses there:** four fifths of the power of its surfaces in roll, seven tenths in pitch, nine tenths in yaw, for they stand in broken air; the fins' hold, by the share of the wind that comes square from below; and its roll damping, almost all of it, while the burst crosses the wing: that is the moment it wants to rock.

**Sideways and backward.** From 20° to 45° of slip the wing goes over to answering the flow *across* it. Backward it lifts again at small angles, with the slope it has forward and no vortices, and the blunt tail costs 0.08 more drag.

**Faster than sound** there is no burst (it fades out from Mach 1 to 1.5), but there is a most that a stream can push: the pressure behind the shock on the face, and nothing at the back. So there too it becomes a plate past 34° (past 45° above Mach 4.5): 0.9 of that pressure by the square of the sine, and 0.45 of that nothing.

**How it feels.** Held back slowly from 130 m/s with the drive shut: a shaking from 25° of attack, whole by 34 and by 6 kPa of the air's push; a sag, the load gone to a third of a g, the nose hanging, then falling. **It takes a hand to come out**: the hands keep the attitude they are left in (page 1), so let go of high up, the craft mushes down nose
level; put the nose down for speed, open the drive, and level off. With the throttle open the bells turn it where the surfaces no longer can (page 5): the cobra, the somersault, the tail slide are all in this and nobody wrote them in.

`Proof/`: *stall*. `wing.csv` has the lift, the drag, the moment and the grip at every attack from 0 to 180°.

**In the source.** `core/internal.h`: `ALPHA_BURST = 34 * D2R`, `ALPHA_APEX = 51 * D2R`, `MACH_BURST = 1.0, MACH_WHOLE = 1.5`, `CN_PLATE = 1.11 + 0.018 * SPAN * SPAN / S_REF`, `CN_SWIRL = 0.35`, `CD_TAIL = 0.08`, `ARM_PLATE = 0.25, ARM_WALK = 0.125`,
`PLATE_FACE = 0.9, PLATE_BACK = 0.45`, `ALPHA_FAST = 45 * D2R`, `MACH_ENTRY = 4.5`. `core/orbit_core.cpp`: `(std::fabs(beta) - 20 * D2R) / (25 * D2R)`, `1 - lost * (0.80 - 0.15 * back), 1 - lost * (0.70 - 0.10 * back), 1 - lost * (c < 0 ? 0.90`. `core/tv.cpp`: `eased((at - 25) / 9)`, `clampd(L.qbar / 6000, 0, 1)`
