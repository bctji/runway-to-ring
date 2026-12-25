# The storm: a hurricane over the Gulf, and the job flown through it

The design's fifth job is Eye (`THE_GAME.md`): "through the wall of a hurricane into the calm in the middle, a stadium of cloud with the Sun in it; leave a probe; out again". `OCEAN.md` left the storm to
a handover of its own: this is it. It says what a hurricane is in numbers one can build from, whose numbers they are, and what this game's storm is. Where a number is a paper's it is named; where it is
chosen it says "chosen". The papers were read and are told of here in this project's words; no code, table or figure of theirs is taken (`docs/provenance.md`, 1h, has their rows). The lane's working notes
are at the end of this file.

## 1. What a hurricane is

**A ring of wind round a calm.** The air turns about the middle, anticlockwise north of the equator. From the middle outwards the wind first rises almost in proportion to the distance, reaches its most at
the *radius of maximum wind* under the inner edge of a ring of towering cloud (the eyewall), and then falls off slowly over hundreds of kilometres. Holland (1980) gave the first profile in common use (a
pressure that rises as `exp(-(Rm/r)^B)` and the wind that balances it); its one failing is the one that matters here: its eye is too windy and its wall too broad. Willoughby, Darling and Rahn (2006) fitted
some five hundred flights of research aircraft with a profile in three pieces, and that is the one to build from:

- inside the wall, `V = Vmax (r / Rmax)^n`, with `n` near 1 (the eye turns almost like a wheel);
- outside it, `V = Vmax [(1 - A) exp(-(r - Rmax) / X1) + A exp(-(r - Rmax) / X2)]`: a long decay `X1` of 200 to 400 km and a short one `X2` of 25 km that makes the wall's outer side steep;
- between them, across a ring some 10 to 25 km wide about `Rmax`, the two blended by a smooth ramp (theirs is a ninth-order polynomial whose first four derivatives vanish at both ends).

Their fits give, for a storm of 60 to 65 m/s with `Rmax` near 25 km at 27° north, `n` about 1.1, `A` about 0.24 and `X1` about 230 km (worked from their regressions as remembered: check the paper before
quoting them elsewhere; here they are a starting point and what is built is tested for its shape, not for theirs).

**The eye.** Typically 15 to 30 km in radius (smaller in the fiercest storms). At its middle the wind is a few metres a second. The air in it sinks, by centimetres a second (Willoughby 1998), which warms and
dries it: so it is clear, or holds only a low deck of broken cloud, and the Sun shines in. The pressure at the middle of a strong storm is 920 to 950 hPa against 1010 outside.

**The wall.** A ring of cloud 10 to 20 km thick from the sea to 14 to 16 km, the top of the weather. It leans outwards with height (Stern and Nolan 2009: the radius of maximum wind slopes outward, the more
the larger the eye), so that from inside the eye is a bowl wider at the top than at the bottom: the "stadium". In it the air goes up: averaged round the ring, 3 to 6 m/s, most between 6 and 12 km up. But
most of the lifting is done by *cores* a few kilometres across: Jorgensen, Zipser and LeMone (1985) and Black, Burpee and Marks (1996) found most of the wall's air rising or sinking at under 2 m/s, the
strongest tenth of the updraught cores over 5 m/s, and now and then one of 20 m/s and more with a downdraught nearly as strong beside it (Black, Hallett and Willis 1994, in Emily of 1987: 24 up, 19 down).
Rain falls out of the leaning wall on its outer side and drags air down there: a few metres a second, in the lowest five kilometres. Along the inner edge a thin sheath of air sinks into the eye.

**By height.** Franklin, Black and Valde (2003), from dropsondes: in the wall the wind is strongest some 500 m over the sea, about 1.2 times the wind at 3 km (where the aircraft fly); at 10 m it is about
0.9 times that wind (0.8 outside the wall). Above 3 km it falls off slowly, then fast in the top third, and at the top the air flows outward. In the lowest kilometre the wind blows inward across the
circles by about 23° (Zhang and Uhlhorn 2012), least in the eye.

**The bands.** Outside the wall the rain lies in bands 5 to 25 km wide that spiral in, crossing the circles at 10° to 25° (Willoughby, Marks and Feinberg 1984; Houze 2010 for the whole anatomy). In a band:
heavy rain (10 to 30 mm/h; in the wall 50 and more), cells of rising air of a few m/s, rougher air, and a little more wind on its outer side. Between the bands: grey, light rain or none, smoother.

**Lightning** is not where one expects: Molinari, Moore and Idone (1999) found a weak maximum in the wall, almost none from 80 to 100 km out, and most of it in the outer bands 200 to 300 km out.

**How it moves.** A few metres a second (5 is usual in the Gulf), along a track that bends from north-west to north-east. On the side where its own turning and its motion go the same way (the right of
the track) the wind over the sea is stronger by about half the storm's motion, on the left weaker.

**The sea under it.** Significant wave heights of 8 to 12 m and more to the right of the track, waves 150 to 300 m long (Wright and others 2001, by scanning radar in Bonnie of 1998; Young 2003). In the eye
there is no wind to hold the sea to one direction: swell comes in from every side of the wall and crosses, and the sea stands up in peaks. All of it white with foam and streaked along the wind.

## 2. This game's storm

One storm, always there on this Earth's Gulf (a host's own Earth has none, as it has no Gulf), the same in every flight: a place, not an event. All of it chosen within what section 1 gives.

| | | |
|---|---|---|
| its middle at the start of a flight | 26.72° N, 92.57° W | 300 km from the platform along 140° true: straight out to sea, away from the shore (which is 60 km along 320°) |
| its motion | 5 m/s toward 050° | along the coast, never nearer the platform |
| `Rmax` at 3 km up | 24 km | |
| `Vmax` at 3 km up | 60 m/s | so 72 m/s at 500 m and 54 m/s at 10 m: a strong hurricane, not the strongest |
| `n`, `A`, `X1`, `X2` | 1.1, 0.24, 230 km, 25 km | the blend across 20 to 32 km |
| the wind's end | whole to 200 km from the middle, none from 260 km | chosen, and not nature's (a real one blows a gale for 300 km): the platform, the great wave and the shore keep their own air, with 40 km to spare |
| the eye | clear to 18 km at the sea, to 29 km at 14 km up | the calm (under 15 m/s) is the inner 6 km |
| the wall's cloud | from 18 to 34 km at the sea, leaning out 0.8 km for each km of height, its top at 15 km | |
| the wall's lift | 5.2 m/s round the ring at its most, 9 km up (4 everywhere, and cores to +20 m/s on a tenth of the ring) | cores: some 4 km across, carried round with the wind once in an hour, made from the seed |
| the sinking beside it | to -4 m/s under the rain on the outer side, below 5 km; cores to -10; -2 m/s in a sheath 2 km thick on the eye's side | |
| inflow | 22° at the sea, none from 1.5 km up, none inside the eye | |
| by height | the factor on the wind: 0.90 at 10 m (0.80 outside the wall), 1.20 at 500 m, 1 at 3 km, 0.85 at 8 km, 0.5 at 12 km, none from 17 km | the outflow at the top is left out |
| bands | three, logarithmic spirals crossing the circles at 17°, each 14 km wide, from 46 km out to 200 km | wind +8 %, lift in cells of 3 m/s, rain 25 mm/h |
| the moat | from the wall's cloud to the first of the bands, some 10 km | clear air from the sea to the canopy, as a strong storm has: so the wall can be seen standing before one is in it |
| the canopy | 11 to 15 km up; whole to 70 km from the middle, and beyond along the bands, 2.2 times as wide as they | so that from above it is a disc with arms and not a plate |
| gusts | a standard deviation of 4 % of the wind there, 8 % in a band, 12 % in the wall | measured: 1.2 m/s between the bands 110 km out, 5 to 6 m/s in the wall. First tried at 6, 12 and 16 %: single gusts of 20 m/s, which is a wreck's worth of load at 250 m/s |
| pressure at the middle | 925 hPa | told by the probe; the air's density in the core does not know of it |

**Where, and why there.** The solid sea moves whole within 300 km of the platform and is gone at 450 (`core/sea.cpp`); the shore's island is on the landward side. So the storm stands on the seaward
side, as far out as the sea is still whole under its eye, and its wind is cut off 40 km short of the platform. From the platform it is a wall of cloud low in the south-east with a canopy over it; from
the storm the platform is under the horizon. Twenty Seconds and the wave are as they were.

## 3. What the core must have (`core/storm.*`, `orbit_storm.h`)

- **The air's velocity there, a function of the place on the Earth and the time of the flight and nothing else**: `stormWind(place, t)`, east, north and up. No state but what says which storm it is
  (`StormState` in `oc::State`: there or not, the seed, where its middle was at nought, its motion), set by `oc_reset` to the storm above, so that a later job (All of It) can put it elsewhere with one call
  (`oc_storm`). Deterministic; the same natively and as WebAssembly to the last bit that `cos` and `exp` agree on (tested as the wind is).
- **Cheap where it is not**: one dot product says "not within 260 km", and then nothing is worked out and the air's push is to the bit what it was. So the flights of the fingerprint and of 7b2cae00 do not
  change. The wind there is added to whatever `oc_wind` has set, and blows when none is set: the places that ask `wind.strength > 0` (`orbit_core.cpp`, `return.cpp`, `hover.cpp`) ask `airMoves` instead.
- **Gusts as seeded noise**: 36 Fourier modes after Kraichnan (as `wind.cpp` does it, fewer, for the guard flies many copies ahead), 80 m to 8 km long, turning in time, scaled by the table's deviation
  where the craft is. The cores of the wall and the cells of the bands: a few slow modes round the ring, so that a core is a place one can meet twice.
- **Readouts** (`oc_storm_out`): how far the middle is and where, the wind's parts, the lift, the rain's rate, how deep in cloud (0 to 1), which part one is in (outside, bands, wall, eye), the
  pressure. `oc_storm_shape_out`: every number of the table, so that the page draws the storm the core has and no other. `oc_storm_at` for tests.
- **The solid sea does not know of it** in this pass: under the storm it is the Gulf's sea as it is anywhere (crests to 4.97 m; the guard's level 2.5 m). A sea of 12 m there would want `seaMost` and the
  guard's level raised by place, in files two other lanes are in tonight. What is drawn must not stand higher than what is solid, so the storm's sea is drawn by foam, streaks and roughness, not height.
- **The guard** is not this lane's. Its test programs are flown in the storm and what they find is reported.

## 4. What is drawn (`web/src/storm-*.js`)

From far to near, each made by code in steps, named to the warmer, at every tier (at low plainer: fewer steps through the cloud, no rain on the glass):

- **from 200 km and from orbit**: a white disc 500 km across with spiral arms and a hole, lit by the Sun, casting its shadow on the sea; part of the globe's own cloud so that it has no edge;
- **from 20 km**: the wall, twelve to fifteen kilometres of cloud standing up, its top spreading into the canopy; marched through as a volume whose density is a function of the core's shape numbers;
- **in the bands**: grey above and below, the sea coming and going, rain in streaks past the eye and running over the craft's skin and the glass, lightning lighting the cloud from within;
- **in the wall**: near dark, green-black, the rain flat out, the craft shaken (the eye's camera shakes with the gusts the core reports, and nothing else);
- **the eye**: blue above, the Sun in it, the wall all round in tiers, lit on one side and in its own shadow on the other, low broken cloud on the floor, the sea long, crossed and white-flecked.

Lightning's times and places are made from the storm's seed and the flight's clock (most in the bands; in the wall one every 20 s or so, which is more than nature's and chosen for the job).

## 5. What is heard (`web/src/sound-storm.js`)

Rain on the hull (a hiss that goes with the rain's rate and the airspeed), the gusts as a low buffet, thunder for each flash after its distance over the speed of sound, the further the duller; and
in the eye, almost nothing: the quiet is the reward.

## 6. The job: Eye

- **Start** (`OC_SCENE_STORM`, `?scene=storm`): 60 km from the middle on the platform's side, 3,000 m up, 250 m/s, heading in; 17:30Z in November, the Sun 44° up and nearly ahead.
- **Must**: into the eye; leave the probe; out again past the wall (40 km from the middle).
- **Leaving the probe**: no key. Within 3 km of the eye's middle, under 400 m over the sea and slower than 120 m/s for three seconds on end: a buoy with a lamp and a streamer goes out of the craft's bay,
  falls, floats, and reads the pressure to the radio. What is asked is slow, low flying in the one calm place, which is what the hover and the free stick are for; the craft's nose probe goes out while it is done.
- **May**: through the wall under 1,500 m, where it is worst; the probe within 500 m of the middle; never taken by the guard.
- **Lost fairly**: never by the storm's doing alone (the guard is on, and the wind kills nobody). By the clock: twelve minutes, said at the start and counted in sight. And by turning back: past 90 km
  from the middle with no probe left, the job ends, kindly.

## 7. Left out

The storm's own high sea in the solid sea; the surge; the low pressure in the air's density and the altimeter; the outflow at the top and the canopy's own wind; tornadoes in the bands; hail and icing;
the eye's slow sinking (centimetres a second); the storm's change with time (it neither grows nor comes ashore); lightning's strike on the craft.

## The lane's notes

Branch `lane/storm`, begun from the line at 33fbd1bb on 2026-12-25. In order: this file; the wind in the core; the storm seen; the job. Where it stands is added below at each hand-back.

- *06:50Z.* This file. Nothing built yet.
- *08:10Z.* **The wind in the core** (`core/storm.cpp`, `orbit_storm.h`, `storm_state.h`, `test/test_storm.cpp`; start point 15, `?scene=storm`).
  - What is so: sixteen tests, natively and as WebAssembly; each of twenty-two deliberate breakages of `storm.cpp` turns at least one of them red. `orbit_run` ends 7b2cae00 and
    `orbit_fingerprint` prints what it printed. Let alone from the start point the craft is carried by the wind to within 6 % (1.91 km east and 1.76 south in a minute), goes through
    the wall into the eye by itself in 220 s between 0.37 and 1.97 g, and the guard never takes it.
  - Where the air's push is reckoned (`orbit_core.cpp`, `return.cpp`) the question is now `airMoves`; `hover.cpp`'s copies keep the storm's air as they kept the wind's (`airStays`).
  - **The storm's card is off the menu** (`scenes-cards.js`, `OFF_MENU`): the menu has twelve keys and twelve cards. It is whole, with its picture; whoever owns the menu says which gives way.
  - **The guard in the storm** (`attack.cpp` and `falsetakes.cpp` of `.lane/integration`, each with one addition that begins every flight in the storm; the copies are not in the tree):
    free hands, from number 30000, 50 s a kind, 26, 8 and 60 km from the middle. `fast` 489 flights, `player` 258, `nocrew` 240, `held` 187, `worst` 3, `worstgear` 4: none wrecked,
    none under the sea. `dives` 142 flights, 17 wrecked, **every one with the tank dry**; the same numbers (30013, 30033, 30039, 30048, 30059, 30069) are wrecked there with the storm
    taken away, and none of 51 over Dallas: it is the sea, which bears no wheels, and not the wind. Made-up decent hands straight through it at 3,000, 1,200, 400, 150 and 60 m, across
    it, and round the wall with the wind and against it at 300 and 1,500 m: **not one take**. The probe's run at 100 m and 90 m/s: ten takes, each true (that hand by itself touches
    the water). Nothing to mend was found; nothing of `guard.cpp` was touched.
  - Not done: the storm's wind in `oc_wind_out` (the page's wind readouts know only the set wind; the storm's are `oc_storm_out`); a count of how often the field is worked out.
- *09:40Z.* **The storm seen** (`web/src/storm.js` the feature, `storm-cloud.js` the walk and its shaders, `storm-rain.js` the streaks, `storm-level.js` what needs no browser;
  `web/test/storm.test.mjs`, nine; `web/tools/storm.mjs` for pictures).
  - How: one pass, as the fair-weather heaps are walked (`earth-cumulus.js`), with the globe's own air before it (`earth.js`, `shaderWith`: one small addition there). Each ray
    is walked from the eye through the storm's own level; where the air is clear it goes by how far any cloud can be (`clearFor`), through rain and thin grey by long strides,
    and in the thick of a cloud by short ones from a face found by halving. Drawn at a share of the picture, smoothed over 4 by 4, laid over the finished picture in `over`, the
    craft's own depth keeping the craft before it.
  - Decided: **the storm is drawn by this pass at every distance** (to 2,600 km), and is not in the globe's weather map: one thing, no edge to hide. **A moat** of clear air
    outside the wall and **a canopy with arms** went into the core for the pictures' sake (the wall could not be seen from outside; from above it was a plate).
    **Lightning is dimmer than the Sun**: in the eye it is not seen, in the wall it lights the murk.
  - Traps paid for: a walk whose strides grow by a share of the distance runs out of steps a kilometre from the eye unless clear air is skipped; the heaps' way of
    reckoning the air before a cloud is nought over nought on a level ray, and painted the wall the colour of the sky; rain without the cloud's billows stands out before the
    cloud's face as grey patches; a pass laid over the canvas at low is another shader than the same laid over a target, and must be named to the warmer as that (`screen`).
  - What it costs, in software at 640 by 360, the middle of five frames, with the pass and without (ratios only):

    | | in the bands | in the eye | from 200 km |
    |---|---|---|---|
    | low | 192 and 133 ms, 1.44 | 165 and 124, 1.33 | 149 and 113, 1.32 |
    | medium | 502 and 367 ms, 1.37 | 394 and 347, 1.14 | 517 and 443, 1.17 |
    | high | 847 and 508 ms, 1.67 | 655 and 568, 1.15 | 786 and 718, 1.09 |

    (low and high in the bands and the eye after the last change to the strides; the rest before it. First built, medium in the bands was 3.06. The runway: 63, 276 and 447 ms.)
  - Poor still: the wall from outside is a dark mass without much modelling; the sunlit wall is white on white; the scraps on the eye's floor are popcorn; at medium and low the
    cloud is soft, a third and a quarter of the picture's size; rain on the lens reads as lines, not water; the sea under the storm is the Gulf's ordinary sea with the Sun's glint on it.
  - Not done: what is heard (section 5); the storm's shadow on the sea; the storm in the reflected sky.
- *09:25Z.* **Stopped here, on the integrating session's word** (the allowance). The storm stays on its own branch until its cost is under the bound and the whole suite has run on it.
  - **Done:** this handover; the wind in the core with its sixteen tests, the start point and its card; the storm seen at every tier, with its nine page tests; README, INVARIANTS ST1 to ST5, GT1 to GT7.
  - **Half done:** nothing is uncommitted. The sound was read into and not begun (no file of it exists).
  - **Not run since the moat went in** (76516730 and after): the whole `ctest` natively and as WebAssembly (only `storm`, `scene`, `wind`, `sea` natively, 58 of 58 before the moat was widened, and `test_storm` 16 of 16 in both builds after); the page's files other than `storm`, `builds`, `page`, `speed-page`, `sea`, `earth-page`, `scenes`, `quality`; the guard's attack programs (flown before the moat; the wind has not changed since, the rain and the cloud have).
  - **Next, in this order:**
    1. *The cost in the bands under 1.3* (now 1.44, 1.37 and 1.67 at low, medium and high, in software). Where it goes: every pixel there walks all its steps through thin rain and grey. To try: the rain's veil reckoned in one sum along the ray and not walked; the grey deck left out at low; the craft's depth pass only when the craft is within the cloud's part of the picture; a time on a real card before more is cut.
    2. *The whole suite* on the branch, both builds, and the page's files one at a time.
    3. *What is heard* (section 5). The engine's way in: a key each for rain and buffet in `sound-mix.js` (LEVEL, the inputs, the list of keys) and in `sound-engine.js`'s table of how fast a key moves, an `openStorm()` beside `openSea()` with voices from the loops `falls` (high-passed, the rain on the hull) and `rumble` and `wind` (the buffet), and a `thunder(t, strength, far)` of `thump`s and a `long` noise through a low-pass that closes with the distance. `flashesAt(S, t, since)` in `storm-level.js` gives the flashes begun in the last `since` seconds, for a clap to be set off once at its flash's distance over 340 m/s: `ctx.storm.flashes`, `ctx.storm.level`. All three files are the sound lane's.
    4. *The job, Eye* (section 6): a new ask in `core/job.cpp` for a place that moves with the storm (inside so far from its middle, under so high, at so slow, for so long; and outside so far), its row in `jobs.json`, the buoy drawn, three pilots in `game.test.mjs`. `oc_storm_out` has the distance, the part and the pressure.
    5. *The pictures that are poor:* the wall from 20 km (the grey and its rain begin 10 km from the wall, so from further off it is seen through them); modelling on the wall's faces; the scraps on the eye's floor; burnt-white rims at low, where the pass is tone-mapped by itself (to try: the light held under white in `LAID` where there is no target); the sea under the storm (GT1, GT4) and the storm's shadow on it.
  - Beside the patch in the artifact, under `extra/`: the guard's two test programs with the addition that begins each flight in the storm (`attack_storm.cpp`: `STORM=<km> [STORM_BRG=<deg>] [CALMSEA=1]`; `falsetakes_storm.cpp storm show`), and `cost.mjs`, which made the table above.
