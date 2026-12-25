# 9 · The flight director

Something to chase. Not an autopilot that flies for you, and not a flight that takes great skill: the pilot says where they are going, and from then on, from wherever the craft is and however it got there, the director shows what to do with the hands
to get there. It is never a path laid down earlier that must be rejoined. As a car's navigation does when an exit is missed, it plans from where you now are.

**One law, asked again at every step.** There is a crew that can fly every stretch (to orbit, to the hub's port, down onto a pad inside the wheel, home). The director runs the crew's own law for the stretch the craft is on, on a *copy* of the craft, and
shows what that law would do with the controls now: where the nose should point, the throttle, the gear, the rudder on the ground, and near the wheel which way to push the small thrusters. The copy is thrown away. Nothing of the flight is written, so with the
director on or off the same hands give the same flight, to the last bit; and what it shows is exactly what the crew would do, because it *is* the crew's law. The only thing it keeps from step to step is that law's own memory (its phase, its targets), and a law that plans makes its
plan again from where the craft is.

**The goal, and the leg.** The goal is one of: nothing (only flying: nothing is asked and nothing is shown), orbit, the dock, a pad, home. The leg is worked out from the craft's state alone, each step:

| the craft | orbit | the dock | a pad | home |
|---|---|---|---|---|
| on a runway or in the air | the climb | the climb | the climb | the flight home, from there |
| in orbit, near the wheel | there | to the hold point, onto the axis, in | to the hold point; the crew's stretch; down from the fix | out from the wheel, the wait, the burn, the entry |
| in orbit, far from it | there | no way yet | no way yet | the flight home |
| held by the port | let go | there | let go | let go |
| down on a pad | call the crew | call the crew | there | call the crew |

A change of goal in mid-flight is the same thing: from here, to there. Where the craft stands is read with a margin between going in and coming out, or a craft flown along a boundary flickers between two legs: in orbit above 150 km of periapsis and out again under 120; near the
wheel inside 50 km and 50 m/s, out again a tenth further or a fifth faster. Two things that this taught: the climb's leg must last until the climb's own burn is done (the periapsis passes 150 km eight seconds before the orbit is round, and a leg that changed there left
the pilot on 507 by 176 km with no cue); and inside the wheel the craft is *at the wheel* whatever its orbit reads (riding the rim at 94 m/s its periapsis is under the ground).

**Never a cue nobody could follow, and never silence.** Out from the hub into the wheel the crew pushes along a plan with the drive swivelled through the seats, which no stick does. Shown that stretch as an attitude and a throttle, a made-up pilot wandered for 85 minutes and struck
the wheel. So there the director shows nothing to chase and says one thing instead: *call the crew*; and while the crew flies, it says when a hand could fly on, which is at the fix. Where no law flies a stretch at all it says *no way from here yet*. Every state has a cue, one
thing to do, or a reason.

**Near the wheel the cue is the thrusters'.** Which hold to set (the nose on the wheel, then lined up on the port and turning with it), and along each of the craft's three axes the velocity the law wants less the one the craft has: push that way until it is nought. With it, how fast
it should be closing and how fast it is. A pilot who sees only those numbers, a second late, on keys that are full or nothing, docks inside every tolerance of the catch, if they *tap*: as long as makes up what they saw, then hands off until they have seen what it did. A key held
until the number crosses nought rings at the thrusters' push times the lateness.

**Within reach, or not.** The small thrusters use no propellant here, so it is the drive's that decides. What the craft will have in orbit is what the rocket equation leaves after the speed the orbit still asks for, plus the climb's losses from this height, read off the crew's own
climb. A pad takes the landing's reserve, 1,500 kg, and 700 more; home from orbit 500. When the goal is out of reach the director says so first, with about how much is wanting, and offers home while home can still be had. (Do not take the insertion's own plan for this: its burn
is capped at what is in the tank, so a tank 4,000 kg short reads as just enough.)

**Made for a hand.** A crew's law steps: 15° of pitch at once where the insertion begins. A hand cannot. So with a goal said the cue moves toward what the law asks at no more than 5°/s of pitch, 20 of bank and 6 of heading, under half of what the stick gives at its stop, and
what the law asks is shown beside it, faintly: where the cue is going. The throttle's cue glides at 0.5 a second and shuts at once. And on final the law is shown the craft as low as it will be 0.8 s on, so that its flare, which is 2 s long, is asked for that much sooner: a
pilot on a stick 0.3 s late then sets down at 1.1 m/s where it was 4.3, and 0.6 s late at 1.6 where it was 4.7. On the ground the rudder's cue is a quarter of what the law steers the nose wheel by: all of it, through a late hand, swings the craft off the centre line.

**What is weak.** A fixed lead fits one lateness: a pilot a full second late still lands at 5.5 m/s, and whole keys in the flare are no better than before. The climb is no easier than it was for a late hand: where the insertion begins the hand-flying law has little roll in the
thin air, and a pilot who chases the bank there rolls the craft over. The losses the reach counts are one path's. And the stretch from the hub to the fix has no law a hand can fly.

**In the source.** `core/orbit_fd.h`: `OC_FD_HAND_PITCH_DPS 5.0`, `OC_FD_HAND_BANK_DPS 20.0`, `OC_FD_HAND_HDG_DPS 6.0`, `OC_FD_HAND_THROTTLE_PS 0.5`, `OC_FD_HAND_LEAD_S 0.8`, `OC_FD_PAD_KG (OC_AL_RESERVE_KG + 700.0)`, `OC_FD_HOME_KG OC_AL_HOME_KG`.
`core/fd.cpp`: `if (peri > 150000) F.orbit = 1;`, `else if (peri < 120000) F.orbit = 0;`, `far > 1.1 * OC_DOCK_ENGAGE_M || past > 1.2 * OC_DOCK_ENGAGE_SPEED`, `0.25 * c.steer`, `F.tryAt = t + 1;`, `Lnow.vs * OC_FD_HAND_LEAD_S`.
`core/orbit_dock.h`: `OC_DOCK_ENGAGE_M 50000.0`, `OC_DOCK_ENGAGE_SPEED 50.0`. `core/orbit_autoland.h`: `OC_AL_RESERVE_KG 1500.0`, `OC_AL_HOME_KG 500.0`, `OC_AL_FIX_FAST 94.2`.
