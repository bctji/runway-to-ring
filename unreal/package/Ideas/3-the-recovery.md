# 3 · The recovery

What the guard flies when it has the craft. A law from the state alone (page 2 says why it must be), and the one that lost the least height of all that were tried over thousands of upsets.

**With speed, the wing pulls it out.** *Speed* means that the wing, at 33° of attack, could give at least one g.

1. *Turn the lift upright.* The roll between where the lift points and where it should, about the way the craft goes. The way round is not the one with the smaller angle but **the one with less to do**: a craft
   already rolling goes on so far before it could be stopped, `w (0.12 s + w / (2 · 0.8 · what stops it))`, and from *there* the least turn is taken. The two together are what is asked. (By the angle alone a craft rolling through upside down was stopped, sent back, went over all the same,
   and was sent on again.) Once chosen, that way round is kept.
2. *Pull while it comes round*, not after: nothing while the cosine of the lift's lean is under -0.35, all of it from +0.2. How hard: what holds the craft up, plus what brings the climb to what it should be, between 0 and
   9 g, at an attack of 33° at the most, for one degree further this wing's lift ends.
3. *A rate that closes an angle:* as steep as its gain near the end (5 a second for the roll, 7 for the attack), and never faster than can still be stopped, once the bells have swung over 0.12 s late:
   `min(gain · angle, s (sqrt(0.12² + 2 angle / s) - 0.12))` with s = 0.8 of the rad/s² there is to stop it.
4. *The drive* full; but shut in a steep dive at more than 1.2 times the speed that gives 9 g, where more speed only makes the pull-out longer. Its *swivel* carries what the wing does not: 60° of it while the wing gives 3 g or less, none from 9.
5. *Out of it* it leaves the craft climbing at 6 % of its speed, between 2.5 and 14 m/s, and hands it back.

**Slow, sideways or tail first** there are more ways than one, and the look ahead (page 2) says which is the best from here:

- *the nose into the wind* by the least turn there is, to where the wing pulls it out, taken from 1 g of wing, or from 0.4;
- *stand on the drive*: the thrust turned to point straight up by the least turn, whichever side of the craft comes with it, full throttle; when the sink has stopped, the swivel goes on out, the nose comes down under it, and the thrust leans ahead by what it can spare, for the
  speed the wing needs to have the craft again;
- *between walls*, wings level first and only then the pull: a pull begun while the craft still rolls upright goes sideways, into a wall that the roll by itself would never have touched;
- *falling out of space*, faster than 1,500 m/s and when nothing else clears the ground: broadside to the wind on the drive, down to 250 m/s of sink: across the wind the air gives by itself the twenty g that the wing is never asked for.

It turns the craft on the drive's gimballed bells whether the pilot has them switched on or not (page 5). Choosing slow, it counts what each way comes to with a twentieth more speed too, and a twentieth less: some rest on a hair. It is looked at again ten times a second as it is flown.

**Onto the ground, when that is what it is.** With the wheels down it lets the craft down no faster than a flare of 5 m/s² can still take off before they touch, begun half a second ahead, to 1.2 m/s; in the last metres the sink falls with the height. **With nothing to burn** it glides at the speed at which the
wing could give 7 g, 12° down, steeper to win speed back, to the same flare.

**Over what stands in its way.** It looks 6 s and 150 m ahead along its way, at the highest ground between each two of 24 places. If the way does not pass 21 m over all of it, it climbs three times as steeply as that takes, which near by is all it has: over, never round. Slower than 25 m/s it is rather the ground that comes to the craft, a hillside it drifts at: there it looks 12 s ahead by the clock.

**What came of it**, by the core's own tests: of 2,100 upsets, any attitude, tumbling, from 40 to 900 m up, 1,647 were saved; of the rest, 452 that nothing else that was tried saves either, and one that another way would have.

**In the source.** `core/guard.cpp`: `ATTACK = 33 * D2R`, `GAIN = 10.0`, `K_ROLL = 5.0, ROLL_MOST = 260 * D2R`, `K_PULL = 7.0, PITCH_MOST = 90 * D2R`, `STOPS = 0.8`, `LATE = 0.12`, `OPENS = -0.35, OPEN = 0.2`, `CARRY = 60 * D2R`, `CARRY_ALL = 3.0`,
`SHUT = 1.2`, `CLIMB = 0.06, CLIMB_LEAST = 2.5, CLIMB_MOST = 14`, `WAYS[] = {{1.0, true, 1e9, OPENS, OPEN}, {3.0, false, 1e9, OPENS, OPEN}, {0.4, true, 1e9, OPENS, OPEN}, {1.0, true, 250, OPENS, OPEN}, {1.0, true, 1e9, 0.80, 0.97}}`, `RUNS = 25, COMES_S = 12`, `FROM_SPACE = 1500`, `FLARE = 5.0, FLARE_LEAD = 0.5`, `GLIDES = 7, GLIDE_PATH = -12 * D2R`, `WITHIN_S = 6, WITHIN = 150, SIDE = 13, OVER = 21, STEEPLY = 3`.
`core/orbit_guard.h`: `OC_GUARD_LOAD_G 9.0`
