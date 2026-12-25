# The guard attacked on the merged line (lane/guard-attacks, from fdbf1f3)

Working notes: what was flown, what was wrecked, what became of each wreck, what is left. Every number here was run on this lane's machine.
Tools: `.lane/integration/places.cpp` (new: town, Range, Gulf; hands child, aim, forward, hover, switch, worst), `attack.cpp`, `city.cpp`, `mach5.cpp`.
A wreck is the core's own word (`State::crashed`). Tank: PROPELLANT (more than 15 s of full thrust left), RESERVE (the last 15 s, which the guard
does not count on), DRY. Flights that begin where the guard already says hopeless are not flown and are counted apart.

## 1 · The first table, before anything was mended (2026-12-25, free hands)

| tool, kind | place | flown | wrecked, propellant | reserve | dry | not flown |
|---|---|---|---|---|---|---|
| places, all hands | Dallas: towers and streets | 1,191 | 16 | 13 | 12 | 124 |
| places, all hands | the Range: gorge, bridge, village, huts, ridges; half in wind | 431 | 21 | 0 | 15 | 226 |
| places, all hands | the Gulf: sea, platform, ship; half with the great wave | 692 | 0 | 0 | 43 | 56 |
| attack held | five start points | 661 | 0 | | 0 | |
| attack player | five start points, crews called | 644 | 2 | | 0 | |
| attack nocrew | five start points | 610 | 0 | | 0 | |
| attack worst / worstgear | anywhere over the field | 6 / 7 | 0 / 1 | | 0 | |
| attack dives | 150 m to 40 km | 305 | 0 | | 0 | |
| attack fast | 350 to 1,050 m/s low | 681 | 0 | | 0 | |
| attack entry | from orbit's edge and the entry, by hand | 90 | 0 | | 18 | |
| attack takeoff | 17C | 1,046 | 0 | | 0 | |
| attack land | final | 828 | 0 | | 0 | |
| attack ring | the Ring's five start points | 117 | 0 | | 0 | |
| city headon | three downtowns | 957 | 1 | | | |
| city street / child / slow | Dallas / three downtowns | 790 / 351 / 182 | 0 | | | |
| city hills | a host's hills | 37 | 0 | | | |
| city roll | a street of Dallas | 132 | 0 | | | taken from the hand in 41 |
| mach5 | dives at 900 to 2,600 m/s | 678 | 0 | | | |

The places' wrecks with propellant, by what flew at the last step and what it was doing:

- **A landing where there is none** (the guard, flaring, `OC_GUARD_DO_FLARE`): the Range 13, the town 5 (and 4 in the reserve). With the wheels down
  it takes a mountainside, or a street's end, for ground to be let down onto.
- **On its wheels** (the guard is silent on the ground): the town 1 (and 1 reserve, 1 dry), the Range 2 dry: set down, and rolled into a tower or a slope.
- **In or out of the hover**: the Range 2 flown by the hover, 2 by the guard standing on the drive just after; the town 2 by the hover.
- **The rest**: pulling, rolling or easing by the guard (the town 5, the Range 2), by the pilot's own step (the town 2, the Range 2).

## 2 · What each wreck was, and what became of it

Each was traced to the step it was decided at (`places <place> <n> <n+1> any trace`; `attack <kind> <n> <n+1> 1 trace 2`), mended in the core, and given a test
that fails without the mend.

1. **A landing where there is none** (Range 13, town 5 with propellant, and most of the rest by what came after it). Decided where the wheels were down, the
   craft slow, shallow and upright: `planFor` said LAND, the look let it down "as a landing should", and what lay under and ahead was a slope, a roof or
   a street's end. The look measured the sink against the sphere, and nothing asked what the roll-out would meet. Mend: `landsOn` (guard.cpp): the ground
   ahead must be level within 3 in 100 and a metre, with no tower in the strip, for the braking run and the way down to it; else it is a dive, wheels or
   no wheels; the same is asked before the tank's last seconds are judged landable, and before a pilot's own touch is let stand.
   Of the 50 wrecks with propellant or in the reserve in the first table, 45 were gone on a refly with this alone.
   Tests `range.no_landing_on_a_mountainside` (0 of 60 wrecked; 30 without the mend), `skyline.no_landing_among_them` (0 of 60; 22 without).
2. **Called out of it beside a tower** (town #32, and city headon #477). The guard had the craft climbing at fifty degrees on its drive between towers. The
   look ends when a craft climbs, steady, with nothing in the strip its middle goes along: it ended at once, with a tower 42 m off beside its way, and
   promised 50 m. A tenth of a second on the tower was in the strip, and every way out read 12 m inside it. Standing on the drive it leans and is pushed
   aside: its way on is not straight. Mend: `clearOn`: a craft on its drive among towers is over the worst only if it is not pushed aside (1.5 m/s2) and
   its straight way on is clear, by 6 m more than it keeps, for a second and 150 m. Only for the stand on the drive: asked of a wing-borne climb too it
   took a banked pass down a street from the hand (`job.a_place_passed_as_asked` went red, and is green again).
   Test `skyline.what_it_promises_a_slow_climber` (0 struck, 11 of 199 more than 8 m short of the promise; without: 1 struck, 20 of 205 short).
3. **The long way round** (attack worstgear #5, over open ground: 288 m/s, 19 m up, on its side at 91.5 degrees and rolling back, promised 3.4 m). The
   look tries the other way round when the first is not good enough. In its long steps the roll the craft had carried it back over the right angle, so
   "the other way" flew the short way after one step and came out a hair better; the core, in steps of a fiftieth, reversed the roll at once and flew three
   quarters of a turn for a quarter. Mend: the other way round is taken only if better by more than `SLACK`.
   Test `guard.on_its_side_the_short_way_round` (0 of 1,200 came lower than promised by more than it keeps; 5 without).
4. **The hover let go where the guard has no way out** (Range #681: holding 11 m over a slope, sinking at the lever's asking, 8 m/s up it). Flying away the
   hover is watched by the guard, whose look from there was hopeless at once; it took the craft, stood it on its drive, and the tail met the slope. The
   hover itself is the way out there. Mend: `hoverStays` (hover.cpp, small: thrust-vectoring's file), asked by `guardPilot` where the craft is in the
   hover's way out and the guard's own look from here is not good: back into the hold with all it knew; let go higher, it flies away as ever.
   Test `hover.let_go_low_over_a_slope` (0 of 24 wrecked, 8 kept by the hover; 4 wrecked without).

The two `player` wrecks of the first table (#247, #263, from the runway with crews called) do not wreck on the mended line.

## 3 · The table after the first three mends (the fourth was made from its one wreck)

| tool, kind | place | flown | wrecked, propellant | reserve | dry |
|---|---|---|---|---|---|
| places | Dallas | 1,159 | 0 | 1 | 20 |
| places | the Range | 519 | 1 (#681, then mended) | 0 | 19 |
| places | the Gulf | 660 | 0 | 0 | 38 |
| attack held / player / nocrew | five start points | 595 / 565 / 523 | 0 | | 0 |
| attack worst / worstgear | over the field | 7 / 8 | 0 | | 0 |
| attack dives / fast | | 256 / 594 | 0 | | 0 |
| attack takeoff / land / ring | | 949 / 745 / 109 | 0 | | 0 |
| city headon / street / child / slow | downtowns | 1,038 / 910 / 397 / 205 | 0 | | |
| city hills | a host's hills | 42 | 0 (one, #40, begun hopeless at 380 m/s, struck at 2.6 s) | | |
| mach5 | 900 to 2,600 m/s | 631 | 0 | | |

The hand named `worst` in places.cpp flies some ten flights in five minutes, and was flown little: 13, 3 and 10.

## 4 · A hand that can fly, and how often it meets the guard (measured on the mended line)

- A roll or two down a street of Dallas (`city roll 0 132`): taken from the hand in 41 of 132, as before the mends. Not improved.
- Down the streets, straight (`city street`): 17 of 910. `skyline.between_them_is_the_pilots`: 0 of 24.
- Round the Way through the gorge at 150 and 165 m/s (`range.the_way_flown_by_hand`): the guard had it 0 times in 62 km. Under the bridge at 60, 110 and
  150 m over the water, 140 and 165 m/s (`range.under_the_bridge`): 0 of 6.
- `guard.a_good_pilot_never_meets_it`: 0 of 33.
- Slow landings by hand (GK12; `why.cpp 0 50` with the audit's hand): taken in 25 of 50 (the row says 30), each 4.2 to 5.8 m up, within a second of the touch. In
  16 of the 25 the hand's bank was over 11 degrees when it was taken or at its own touch (the guard's limit is 12), in 14 the pitch over 14.5: 22 of the 25 are one or
  the other. That hand lands on a wingtip or its bells; no rule was changed for it.

## 5 · Left

- On its wheels the guard is silent (INVARIANTS GK13): set down by hand on level ground and driven at a tower, nothing brakes.
- The reserve and the dry tank among towers and mountains (GK14).
- A roll down a street is still taken 41 times in 132.
- Not done: wheels lowered in the dry glide; the cost of a step near steep ground (in the places' flights 1.1 to 1.7 ms on the mean in the Range with four
  programs at once, and up to 99 ms once); GS10.
- `ring_guard.cpp` was not touched. `attack ring`: 117 and 109 flights from the Ring's five start points, none wrecked, with propellant or without.
- `begin.nothing_of_this_earths_in_the_way` was red before anything here was changed (it wants a mountain over 2,000 m where it looks, and finds 1,664 m).
