# 1 · A fighter's hands

**The idea.** The stick does not move an attitude, it asks for a *rate of turning*, and no angle is out of reach. Pull and the nose goes round for as long as you
pull: a loop. Let go and the craft stops turning and keeps what it has: on its side, on its back, straight up. Nothing is forbidden. A few things are made
*heavy*, so that the easy thing to do is the beautiful one.

**The law**, once a step:

1. *The key comes on.* A key is all or nothing, so what it asks for rises at 10 a second to a half, and at 3 a second from there. Thrown over or let go, the old way ends at once.
2. *What the stick may ask.* 180°/s in roll, 60 in pitch and yaw, but never faster than the craft could stop again within 30° (roll) or 15° (the others):
   `most = min(rate, sqrt(2 · angle · moment / inertia))`, with the moment that everything on board can give about that axis (page 5).
3. *On the wing, the pull.* At speed the nose may go round only 14°/s faster than the way itself can be turned at the most load:
   `(8.73 g + g) / V + 14°/s`. That is how the load comes on: evenly, over half a second, and a tap at 320 m/s is a nudge.
4. *The load.* The wing bears 9 g from below and 4 from above. From the load find the attack that makes it, and let the attack come up to that no faster than
   4 a second of what is left, looking 0.10 s ahead. It only ever takes away from what the stick asks.
5. *The stick is heavy at 16° of attack*, where this wing gives the most for what it costs. Up to there the attack may close 5 a second of what is left; past it,
   half a degree a second for as long as the wing could give three g at its best, and up to 9 a second when it has two or less. So a loop with the stick held back is a loop, and not
   a flop at the top of one; and slow, the same key goes through the stall.
6. *The turning becomes a moment:* `M = I · 8/s · (rate wanted - rate) + (what the spin makes) - (what the air makes)`, and page 5 shares it out.

**What a pilot does not have to think of:**

- *The throttle in a pull.* As long as it is open at all, the drive makes good what a pull costs in speed, up to all it has, and keeps the speed the pull began with.
- *A turn.* Hands off and banked, the craft goes round in balance: `g · tan(bank) / V`, up to a bank of 60°, and any slip dies away at 1.2 a second. Nearer the knife edge that
  fades, or there would be none.
- *The rudder.* On the wing and over 150 m/s the pedals ask for a slip, 12° of it; slow, they turn the nose.
- *The attitude.* Hands off it is held at 2.5 a second. Let go within 8° of where the stick had led it, the craft goes on to exactly there: a tap is a tap.
- *The tail, taking off.* Until the bells are 6 m up, the nose comes up no faster than they have room to come down for.

**Where the hands are calm instead:** on the ground, and with the wheels down under 800 m and 160 m/s. There the stick moves a pitch and a bank that are held, 12 and
45 degrees a second, which is what one wants for a landing.

**The eye** goes along the way the craft flies, 0.22 s behind it, up, down and over the top, so that the craft lies still in the picture and the world goes round
it. It rights itself, at 1.7 a second of the lean and never over 2.4 rad/s, when the craft leans by less than a right angle, or is the right way up, or has stopped pulling. In a loop
nothing in the picture jumps.

**What came of it**, by the core's own tests: S held at 200 m/s is a loop, round in 21.0 s and 1,231 m high, never slower than 134 m/s, 5.7 g at the most. D held is three rolls in
6.2 s. Any keys at all, thrown from 60 to 480 m/s: 8.9 g from below at the most, 4.5 from above. `Proof/`: *loop*, *climb*, *stall*.

**In the source.** `core/tv.cpp`: `RATE_X = 180 * D2R, RATE_Y = 60 * D2R, RATE_Z = 60 * D2R`, `HALT_X = 30 * D2R, HALT_YZ = 15 * D2R`, `GAIN = 8.0, GAIN_HOLD = 2.5`,
`STICK_RISE = 10.0`, `RISE_LATE = 3.0`, `NUDGE = 8 * D2R`, `LOAD_MAX = 0.97 * OC_TV_LOAD_G`, `LEAD = 0.10`, `ONSET = 14 * D2R`,
`WALL_FROM = 16 * D2R, WALL_END = 37 * D2R, WALL_GAIN = 5.0`, `WALL_CREEP = 0.5 * D2R, WALL_SLOW = 9 * D2R, WALL_GIVES = 2.0`,
`RUDDER = 12 * D2R, RUDDER_GAIN = 2.5, SLIP_OUT = 1.2`, `CALM_ALT = 800, CALM_TAS = 160`, `TAIL_CLEAR = 6.0`. `core/orbit_tv.h`: `OC_HANDS_LOAD_DOWN_G 4.0`, `OC_TV_LOAD_G 9.0`.
`unreal/RunwayToRing/Source/RunwayToRing/Private/Bridge/Cameras.cpp`: `FOLLOWS = 0.22, RIGHTS = 1.7, RIGHTS_MOST = 2.4`
