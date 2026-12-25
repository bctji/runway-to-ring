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
