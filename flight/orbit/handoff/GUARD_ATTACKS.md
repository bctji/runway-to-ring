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

- A roll or two down a street of Dallas (`city roll 0 132`): taken from the hand in 41 of 132, as before the mends. Each flown again with the guard off: in 27 of
  the 41 the same hand wrecks by itself, so those must be taken; in 5 it passes within 4 m of a wall (0.5 to 3.7 m); in 9 it passes 5.9 to 11.3 m from a wall
  and is taken all the same, for 0.5 to 3.3 s (#1, 4, 7, 13, 52, 53, 64, 95, 127). None that wrecks alone is left untaken. Not improved: the nine are what is left to win.
- Down the streets, straight (`city street`): 17 of 910. `skyline.between_them_is_the_pilots`: 0 of 24.
- Round the Way through the gorge at 150 and 165 m/s (`range.the_way_flown_by_hand`): the guard had it 0 times in 62 km. Under the bridge at 60, 110 and
  150 m over the water, 140 and 165 m/s (`range.under_the_bridge`): 0 of 6.
- `guard.a_good_pilot_never_meets_it`: 0 of 33.
- Slow landings by hand (GK12; `why.cpp 0 50` with the audit's hand): taken in 25 of 50 (the row says 30), each 4.2 to 5.8 m up, within a second of the touch. In
  16 of the 25 the hand's bank was over 11 degrees when it was taken or at its own touch (the guard's limit is 12), in 14 the pitch over 14.5: 22 of the 25 are one or
  the other. That hand lands on a wingtip or its bells; no rule was changed for it.

## 5 · A fifth, found with the hover's hands alone, and the table at the end

Flown with the hover's hand only (`places <place> 3000 3700 hover`), on the four mends: the Range 151 flights, 2 wrecked with propellant; the town 1.

5. **On its wheels** (Range hover #3068: set down, let go, driven on at 90 m/s into a slope; town hover #3101: into a tower at 13 m/s; and town forward #28
   of the first table, at 177 m/s). On the ground the guard was silent wherever that was. Mend: `brakedShort` (guard.cpp): where towers or hills stand, the
   brakes are held and the drive shut for as long as the level, bare way ahead (`fitAhead`) is shorter than the brakes take (3.2 m/s2 counted on, 3.60
   measured at the least from 10 to 100 m/s, empty and full), and the craft is the pilot's again the moment it is not; the stick stays theirs. Nothing is
   asked where nothing stands: a roll down 17C hashes the same with the guard on and off.
   Test `skyline.braked_before_what_stands` (26 rolls at a tower with room to stop: none met it, 2.2 m at the nearest; without the mend all 26 do).
   The third, Range hover #3102, began 9 m over a ridge at 312 m/s with the look promising 1.4 m: such starts are now left out (`guardLook` under 6 m), which
   is why "not flown" is larger below.

All five mends, the stricter start:

| tool, kind | place | flown | wrecked, propellant | reserve | dry | not flown |
|---|---|---|---|---|---|---|
| places, all hands; hover; switch | Dallas | 837; 550; 495 | 0 | 1 | 10; 7; 8 | 90; 61; 51 |
| places, all hands; hover; switch | the Range | 192; 138; 136 | 0 | 0 | 9; 6; 4 | 135; 99; 101 |
| places, all hands; hover; aim | the Gulf | 263; 372; 129 | 0 | 0 | 12; 25; 9 | 22; 37; 10 |
| attack held / player | five start points | 528 / 474 | 0 | | 0 | |
| attack takeoff / land / worstgear | | 733 / 599 / 4 | 0 | | 0 | |
| city headon / street / child | downtowns | 688 / 577 / 272 | 0 | | | |
| city roll | a street of Dallas | 132 | 0 | | | taken from the hand in 41 |

The one in the reserve is town forward #280: 288 kg left, among towers, the guard easing out of its pull when a tower came.

A dry tank with the wheels' lever up (asked for as a thing to do): on this line it comes down on its wheels already. Hands off or the stick held a little,
from the glide's and the final's start points, calm hands and free: 12 of 12; flared by the audit's hand from final with the lever up: 40 of 40, none on its belly.

## 6 · Left

- On its wheels (INVARIANTS GK15): the brake looks along the way the craft goes; turned sharply beside a wall a wing may meet it. Not attacked by itself.
- The reserve and the dry tank among towers and mountains (GK14).
- A roll down a street is still taken 41 times in 132.
- Not done: the cost of a step near steep ground. Measured with nothing else running, places' flights, native: the Range 1.18 ms a step on the mean, 34.7 at
  the most, 207 steps over 16 ms in 150 s of the clock; the town 0.25 and 12.6, none over 16; the Gulf 0.59 and 38.5, 38 over 16 in 60 s. (Four programs at
  once: up to 99 ms.) Where it goes, by reading: `looksAbout` asks `needOf` at every step of every look, 24 or 48 questions of the ground each, and a look
  that never comes out runs its 500 steps. Asking again only when the craft has gone a sample's distance would cut it, and wants the whole table flown again.
- Not done: GS10.
- `ring_guard.cpp` was not touched. `attack ring`: 117 and 109 flights from the Ring's five start points, none wrecked, with propellant or without.
- `begin.nothing_of_this_earths_in_the_way` was red before anything here was changed (it wants a mountain over 2,000 m where it looks, and finds 1,664 m).

## 7 · On the line at d9e5ac50: the hover's hands, flown for longer

The integrating session found `places range 40024 40025 child`: a hover that holds, walked by the stick into the gorge's wall in 35 m/s of air, the guard silent.
It wrecks on this lane's own head too. Flown for longer with the hover's hands it is not one flight but a kind, and most of it is the hover's own.

What was changed, and what each change does by measurement:

- `hover.cpp`, `sees`: sinking and driven at rising ground the hover eases its sink by how fast that ground closes on it (the sink and the rise together, against
  what the drive stops in the room left), not by the room under it alone. Ground steeper than a slope is still a wall, and kept off as one.
- `guard.cpp`, `silentFor`, `wallBeside`: beside steep ground (within 40 m, 8 m higher than what is under it, reaching the craft's height) in air faster than
  20 m/s, a hover that holds is watched as a pilot is. And in `guardPilot`: it is taken only while the guard has a way out of its own; where its own look is
  already hopeless the hover is left to hold. (Without that, flown again, the guard took one such hover and stood it into a ridge: child #70798.)
- Test `hover.blown_at_a_wall`: 30 flights of 75 s of any keys on the hover in the gorge in the strongest wind there is. Neither change: 2 wrecked. The
  guard's alone: 1. The hover's alone: 1. Both: 0. All 30 of the hover's tests pass.

Tried and taken out again: watching the hover whenever the ground closes fast (3 of 30 wrecked, and two of the hover's tests red); watching it beside a wall from
8 m/s of air (`hover.beside_a_cliff`: the guard took it and met the cliff). The guard's own way out, up and away on the drive, is a poorer one beside a wall
than the hover's hold: it keeps 3 m and more where the hover works at 2.4.

**Not mended: #40024 itself.** With the last form of the rule it wrecks again (with the rule's first form it did not, and #70798 did). And flown for longer:

| hand | place | flown | wrecked, propellant | which |
|---|---|---|---|---|
| hover | the Range | 1,011 | 4 | #50323, #50362, #60404: the hover holding or settling, **in still air**, 5 to 11 m/s, a wing into a wall of rock; #50203: the guard itself, easing out at 56 degrees of pitch in a gale |
| child | the Range | 534 | 1 | #70798 (the guard's rule in its first form; gone with the second) |
| hover | Dallas | 1,266 | 1 (and 1 in the reserve) | #50341: the hover holding 5.5 m from a tower, blown and pushed in at 2.5 m/s in 10 to 19 m/s of air |

(Those runs were flown on the rule's first form.) The three in still air and #50341 wreck the same without anything of this section: they are the hover's keeping
off a wall, which lets a wing reach one where the rock stands steeper than a slope, and they were there before; the hover's own test flies 14 flights and
meets none. That is `pushedOff`, `stopsClear` and `nearOf` in hover.cpp, and wants its owner or a lane of its own.

## 8 · A step's cost: where it goes, and a first cut

Asked for: under 4 ms a step at the worst and a quarter of a millisecond on the mean, anywhere, natively. Measured before, places' flights in the Range with
nothing else running: 1.18 ms on the mean, 34.7 at the most.

A profile (gprof, 21 minutes of flight in the Range, 435 thousand looks of 43 model steps each on the mean): 23 % of all time in `rangeHighest` itself, 420
million calls, and about half with what it calls (`makeSome`, `piece`, `rangeMap`, `seaThere`), every one of them from `needOf` in `looksAbout`, which each
look asked at each of its model steps; 9 % in `beside` (`valleyAlong`); the model itself (`feel`, `recovery`, `turned`) under 5 %.

First cut (`lookAhead`, `ASK_PART`, `ASK_SINKS`, `ASK_S`): a look asks again what is in its way only once it has gone half the distance between two of the
places it asks about, or 4 m of height, or half a second; under something and along a valley it asks at every step as before. The Range: **0.84 ms on the
mean, 31.4 at the most** (144 steps over 16 ms in 150 s of the clock, where it was 207). Flown again: the Range 283 flights and Dallas 443, none wrecked with
propellant (Dallas 1 in the reserve, the same #280); 159 of 159 tests of the guard, the skyline, the Range, the hover, the sea, the jobs.

That is three tenths off the mean and nothing off the worst. What the target wants, and is not done: the worst step is a step in which several ways out
are each flown to their 500 steps, and among hills every step of the hands is looked at (`stands` in `guardPilot`: nothing there is left alone), twice (from
here, and from where the step leads). A bound has to come from there: looks rationed among hills as they are over open ground, by a measured bound on how
fast hands use up the room to a wall; or a look's work spread over steps. Neither is a small change, and each wants every table flown again.
Not measured as WebAssembly.

## 9 · The stick held back off the runway (lane/held-stick, on fac051e1)

**The wreck.** `FREE=1 ./attack held 340 341 1 all`: off 17C, wheels up, the stick at its stop in pitch, full power, nothing else. Met the ground 110.8 s
after the wheels came up at 24 m/s with 25,017 kg aboard, flown by the guard. The one of all 2,160 held-key flights.

**The cause** is neither the sleep nor the bound on what hands use up: near the ground and slow the guard looked at every step. It is the recovery the look
believed in. From step 6632 (t 132.64 on the trace's clock: inverted, 107 m, 42 m/s, the nose going through -19 degrees at 55 degrees a second) the upright
way out (way 0) no longer kept its clearance. `judgeAs`, called without `best` from `guardPilot` each step, then tried the other ways and took way 2 on one
`lookAhead` that promised 52 to 63 m. `firm`, which counts a slow way with a twentieth more speed and a twentieth less, ran only when `best` was set: at the
take. From step 6639 way 2 came to 18.8 m under the ground so counted. So seven states were called safe on a way that was not there to be flown; when the
hand's next step failed even the single look, the take's own best was -29.7 m, not called hopeless (`hopeless` reads the unfirmed look), and it sank standing
on the drive into the ground.

**The mend**, in `judgeAs` alone (three lines of guard.cpp): `firm` counts every way but the first in every look. The first way (`a.way`, upright) is counted
as it was, so a look that the first way satisfies does nothing more than before. With it the flight parts from the old one before that moment
(another way had been believed on one look earlier too): its eighth take comes at t 131.16 at 81 m with 30.8 m promised, where the old flight was given back,
went over once more and was taken at 132.86 with 29.7 m under. 150 s with 13 takes, least hull
clearance 20.95 m; ten minutes with 58 takes, least 17.44 m, 7.4 t left.

**The test.** `guard.the_stick_held_back_off_the_runway` flies the hand (no dice). Without the mend: "met the ground after 110.8 s with 25017 kg aboard" and
"promised > 0 — -29.7 m".

**Measured, base beside mended** (FREE=1; the other kinds BUDGET=55 from #7000, four at once, so the counts differ by load and not by the mend):

| kind | base | mended |
|---|---|---|
| held 0..2160 whole | 1 crashed (#340); guard flew 15 / 11 / 20 / 17 % of the four quarters | 0 crashed; 15 / 11 / 20 / 17 %; #1482 (tank dry, gliding in to land) scrapes 0.17 m under without a crash, where it kept 5.92 m |
| player | 181 flights, 0 crashed, 7 % | 182, 0, 7 % |
| nocrew | 184, 0, 7 % | 169, 0, 7 % |
| worst / worstgear | 2 and 2, 0, 19 % / 11 % | the same |
| dives | 78, 0, 22 % | 73, 0, 21 % |
| fast | 212, 0, 13 % | 191, 0, 13 % |
| entry | 25, 4 crashed and 1 under, all with the tank dry (#7002 #7012 #7016 #7017; #7013 under), 11 % | 24, 6 crashed, all with the tank dry (#7002 #7007 #7012 #7016 #7017 #7019), 12 % |
| takeoff | 307, 0, 17 % | 293, 0, 16 % |
| land | 238, 0, 13 % | 215, 0, 13 % |
| ring | 40, 0, 30 % | 39, 0, 30 % |
| city headon | 373, 0; taken in 153; held 4 % | 320, 0; taken in 130; 4 % |
| city hills | 16, 1 crashed (#7002, hopeless from its start at 381 m/s); held 20 % | the same |
| city roll | 262, 0; taken in 77; 2 % | the same |
| city slow | 74, 0; 41 % | 68, 0; 41 % |
| city street | 323, 0; taken in 9; 1 % | 311, 0; taken in 8; 1 % |

No wreck with propellant in any. Dry tanks are outside the promise, but the mend moves them: in `entry` #7007 and #7019 now wreck dry where they did not,
#7013 no longer goes under; nobody has looked at why.

**Left.** `hopeless` at the take still reads the unfirmed look (`good(now.look, ...)` in `guardPilot`): a take whose best is under the ground is not said.
The first way is still unfirmed in an ordinary look: no flight was found where that matters. The dry-tank changes above.

**`held` whole in a wind** (the harness with `oc_wind(77, 3)` set after the start point is, since a start point clears it; FREE=1, 150 s): base 1 crashed,
mended 1 crashed, the same flight in both: #297 (final, pitch held back, yaw held left, full power), flown by the guard, at 114.7 s with 360 kg left on the
base and at 113.7 s with 423 kg left mended. Nobody has looked at whether that is inside the tank's reserve or what it is: it is not this lane's wreck and
not mended here. #340 flies in the wind. The guard's share of the four quarters: 14 / 12 / 20 / 18 % on both.

## 9 · The stick held back from the take-off (`attack held 340`): mended

The integrating session flew the whole of `attack held` (its 2,160 combinations, not a slice) and one was lost: off the runway, wheels up, the stick held
at its stop, the power full, free hands. In release 1 too.

Traced at a step: the craft loops slowly on its drive about a hundred metres up, on its back at 38 to 65 m/s, turning at 0.97 rad/s. The readout of what a
recovery would leave goes, a tenth of a second apart: 88.8, 85.3, 77.2, 66.3, 50.5, 32.4, 14.9, 63.0, 56.5 m; and at the next step the guard takes the craft
with -29.7 m promised and 13.4 kept, stands it on its drive, and it meets the ground five seconds later with 25 t aboard. The step that was let stand was
judged by one look (the first way out that will do); the way that is then flown is chosen as the best of all ways at a twentieth more speed and a twentieth
less (`firm`), and by that reckoning the same state had no way out. Slow and tumbling, one look rests on a hair, and the hair was the difference of 86 m.

Mend (`guardPilot`, the lambda `holds`): for a slow craft (`kind == SLOW`) the pilot's step stands only if its way out holds by the firm reckoning too; so it
is taken a few steps earlier, from where the way that will be flown is good. Three looks for one, for slow craft near the ground only.

- `FREE=1 ./attack held 340 341 1 all`: lost at 110.8 s before; now flown out to its 150 s, 13 saves, 22.6 m at the lowest.
- Test `guard.the_stick_held_back_for_good` (the stick at 1.0, 0.9 and 0.8, the lever at 1.0 and 0.85, two and a half minutes each): 0 of 6 lost, 5.3 m at
  the lowest; without the mend 1 of 6 lost.
- `attack held 0 2160`, whole, after: 1 lost, #372 (from final, pitch +1, roll -1, yaw +1, full power: it burns its 4,150 kg and comes down with 321 kg,
  inside the tank's last fifteen seconds, the guard gliding). Before the mend that one was not lost and #340 was: a wreck with 25 t aboard is exchanged for
  one in the reserve, which is not nothing, and is said here as it is.
- The other kinds after, a budget of 110 s each, four at once: player 112, nocrew 100, dives 72, fast 172, takeoff 117, land 130, ring 23, worst 1, worstgear
  3: none lost; entry 20: 3, all dry. city headon 223, street 220 (3 taken), child 72, slow 30, hills 12, roll 132 (41 taken, as before): none lost.
- Cost: the firm reckoning costs where a craft is slow near things. `city hills`, four programs at once: 3.6 ms a step on the mean and 145 at the most in its
  12 flights (it was 2.6 and 24 by the integrating session's count). That makes the step's cost worse, and is the first thing for whoever bounds it.

Not of a hover: asked of one too, the firmer reckoning had the guard take a hover on its way to a cliff, and it met the cliff (`hover.beside_a_cliff`, wing
first, 60 t, wind 1). A craft the hover has is left out of it. With that, 237 of 237 tests of the guard's set.

Next, in this order (the integrating session's): the hover's keeping off a wall (hover.cpp `pushedOff`, `stopsClear`, `nearOf`; section 7's flights), then
the cost (section 8, and the line above), then the take-off and the run-in under the phone's calm hands.
