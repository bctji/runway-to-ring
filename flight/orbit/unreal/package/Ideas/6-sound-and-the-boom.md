# 6 · The speed of sound, and the boom

**Mach 1 is not a speed.** It is the speed of sound where the craft is, and that goes with the air's temperature and nothing else:

    c = sqrt(1.4 · 287.05 · T)        340 m/s at 15 °C on the ground, 310 at -33 °C, 295 in the cold from 11 km up

So the same craft passes it at 1,225 km/h low down and at 1,062 high up, and the event has to be set off by the Mach number, never by the speed. `Boom/sound.csv` has it by height.

**When it counts.** Each step, the Mach number against 1. In smooth air each passing counts, at that step. In gusts it may flutter: so after one, the craft must have been 0.02 of Mach clear of it before the next counts at once; else the passing counts when the
craft is 0.02 clear on the other side, with the hour it last went through. Up and down are two events. A flight begun faster than sound has passed nothing.

**Before it: the buffet.** The first shocks stand on the wings long before the craft is as fast as sound. The shaking comes on from Mach 0.85, is at its worst from 0.94 to 1.0 and gone by 1.10, each a smooth step `t t (3 - 2 t)`; its force is 0.012 of the air's push on the wing, rms: 0.29 g low down for a craft of 45 t, 0.06 at 10 km. `Boom/buffet.csv`.

**After it: the cone.** Every shock stands at `asin(1 / Mach)` to the way the craft goes: at Mach 1 a flat disc, then a cone that closes. Whatever is outside it has not heard the craft yet. That is worth more than any loudness: *the craft goes over in silence, then the two cracks, and only then the engine, from where the craft was
when that sound left it.*

**What the ground hears**, for a craft flying level at Mach M and a height h, after Carlson (NASA TP-1122), with p the pressure of the air at the craft, L = 34.3 m and a shape factor K, which has the craft's form and its lift in it:

    jump      = 2 · sqrt(p · 101325) · (M² - 1)^(1/8) · h^(-3/4) · L^(3/4) · K          Pa, the ground's reflection in it
    duration  = (3.42 / c) · M / (M² - 1)^(3/8) · h^(1/4) · L^(3/4) · K                 s, from the first crack to the second

K is 0.076 for this craft low down, 0.08 at 9 km, 0.09 at 13, 0.11 at 20, for the higher it is the harder its wing has to work for its size. From 3 km up this is within a quarter of what the core works out by following each ray down through the layers of the air, and mostly a tenth too hard; at 300 m it is up to 40 % too hard. The core's own numbers, 0.3 to 20 km and Mach 1.05 to 3, are in `Boom/on-the-ground.csv`: at 9 km and Mach 1.5, 124 Pa,
the two cracks 0.19 s apart, 20 s after the craft was overhead and 9 km behind it.

**When nobody hears it.** Sound bends toward the cold, and the cold is above. The shocks of a craft flying level never come down while it is slower than `sound's speed on the ground / sound's speed here`: Mach 1.12 at 9 km, 1.15 from 11 km up. There is no row for them in the table. A craft that climbs steeply sends them up and forward for a hundred seconds.

**A listener** ("ear") is one more small thing to keep: where they stand, and when the sound that leaves the craft *now* will reach them. While that hour goes forward the craft is slower toward them than its own sound. The moment it stands still, a shock wave arrives at that hour; when it goes backward, what leaves later is heard first. No history of the flight is needed, only the last look. The core keeps three.

**In the source.** `core/boom.cpp`: `MACH_ONSET = 0.85, MACH_FULL = 0.94, MACH_ONE = 1.0, MACH_SMOOTH = 1.10`, `BUFFET_CN = 0.012`, `CLEAR = 0.02`, `REFLECTED_BELOW = 10`. `core/orbit_boom.h`: `OC_BOOM_LENGTH_M 34.3`, `OC_BOOM_EARS 3`; the rays are in `core/boom_ray.cpp`
