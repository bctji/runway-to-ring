# The mountains lane's notes

Branch `lane/mountains`, lane 21. The brief is `MOUNTAINS.md`; what the whole is to be, `THE_GAME.md`. Read this, then `git log --oneline -15`, then go on at **Next**.

## What there is

- **The plan** (`core/range_plan.h`): where the Range is, the Way through it place by place (water's height, half the floor's width, the inner gorge's rim and run), the
  river's way out, where a flight starts. One set of numbers for the tool, the core and the page. The Way's line is a cubic B-spline of them (`core/range_way.h`), which
  the core tells the page and the game: `oc_range_way_out`, a place every 25 m or so, 57.7 km round. **Its line and heights are to stay**: jobs are built on them.
- **The land** is made by `tools/range_make.cpp` (a minute): `g++ -O3 -march=native -std=c++17 -Icore tools/range_make.cpp -o build/range_make && build/range_make
  core/range_data.inc <folder>`; a third argument packs again the land a run before left in the folder. When it changes, `test_range the_same_land_in_every_build` prints the two
  hashes to write down in the test.
- **The core** (`core/range.cpp`): unpacks the table when somebody comes near, lays the valleys' floors and the lake over it, works the ground out at the corners of a net
  4 m apart, keeps 32 by 32 pieces of that. `rangeHighest` is for the guard: the highest between two places.
- **The page**: `range-land.js` (reads the core; which squares to draw; no three.js), `range-view.js` (the squares, the window of net corners about the eye), `range-shade.js` (the
  shader), `range.js` (the feature: made when one comes within 900 km, drawn within 420; the eye kept off the ground; `ctx.groundUnder(p)`, `ctx.range`).

## Decisions, and why

- The mountains rise from the core's sphere at nought, whatever the map's own height there: everything else on this Earth stands on that sphere.
- The erosion is done once, on somebody's machine, and packed: a finer land than a page could make while one waits, and the same in every build.
- The ground is a net of triangles and not a smooth curve, so that the page can draw exactly what the core has.

## Files touched outside the lane's own

`core/guard.cpp` (needOf looks at the highest ground between its places; the clearance is from the nose, wings, fins and tail over a hill), `core/skyline.*` (`hitsHill`, `clearOfHills`,
`groundHighest`), `core/orbit_core.cpp` (a wing in a hill is a wreck), `core/scene.cpp` and `orbit_scene.h` (start point 11), `CMakeLists.txt` (64 MB for the WebAssembly), `web/src/main.js` (the hook
`under`), `features.js`, `hours.js` (the Range's hour), `fd-view.js` (no cues to orbit among mountains), `unreal/` (a view and a name for start point 11).

## The second coat, and the lane that made the place whole (2026-12-25)

- **What is built** (`core/range_built.cpp`; drawn by `web/src/range-built.js`, shapes in `range-shape.js`): the bridge 12.0 km along, the village at the lake's head, the hut at the
  pass, the refuge on the ledge 15.05 km along. Boxes, laid out once by a program that is not kept; `test_range what_is_built` holds each to its ground.
- **Falls, cloud, wind**: `range-falls.js`, `range-lips.js`, `range-cloud.js`; the Way steps up 79 m at the horseshoe, 23.35 km along (`range_way.h`, `fall`); `rangeWind` in `range.cpp`.
- **Nerve** looks 240 m up for the bridge (`LOOKS_UP`, `nerve.cpp`): under it is an act at any height. `test_range nerve_at_what_is_built`.
- **The Milk Run** (`web/data/jobs.json`) goes under the bridge, round the gorge, over the lake past the village, to the hut at the pass. Its places are held to the boxes and the Way
  in `web/test/game.test.mjs`; its pilots, a steady and a bold one, are there too. Still air: see GR5 in `INVARIANTS.md` for what a wind did to them.
- **HEIGHT** is over the ground there: `view.ground` in `hud.js`, `ground` in `craft-panel.js`, both from `ctx.groundUnder`.
- **The hour** is the afternoon, 21:40Z (some 14:40 by the Sun there, in November): the job's card and the start point's picture say so.

## Traps paid for

- A made-up pilot that steps its height (60 m to 150 m over the water at once) overshoots by a hundred metres and is lifted over the bridge by the guard: ramp it over two kilometres.
- The falls are a wall 79 m high to whoever comes up the gorge low: look five seconds ahead along the Way for the highest water.
- A `pass` row's readout is how far off the craft was when it first came within, not the nearest it came.
- Flown by `stepOnce` in a native test, nerve's readouts are not written: call `oc::nerveWriteOut`.
- The site's up is 8 degrees off the Range's: a job's place is worked out by `mapFrom(...).at(x, y, h)`, never by adding metres to `u`.

## The four pictures (lane range-2, 2026-12-25)

- **The river** runs by a map of the current (`web/src/range-stream.js`: for every place near a river how far down it, how far across, how it bends; the beds
  are `range_way.h`'s `bedAt`, said again in JS because a new readout of the core's would have to be copied by the Unreal plugin; `range.test.mjs` holds every
  place of the three rivers to the core's water). The shader's river part (`range-shade.js`, under `if (runs > 0.0)`) draws streaks carried down in two turns of
  three seconds, so that the middle may outrun the banks; shoals by a noise on the map; bars inside bends; stones in cells of the current, medium and up.
- **What water mirrors** is marched with every pixel's steps alike through heights as coarse as the step is long, never coarser than the ray is high over the
  water (else a shore's wall, spread over the lake at its foot, hides everything); a near miss of a crest has a share of it. The specks were the jitter.
- **The village**: slate mirrors the sky, faces toward the hidden Sun take the bright sky about it (`near_`, by how far under the shadow's edge), lamps in the
  shade, smoke (`PUFFS` squares a chimney), snow on roofs over the snow line. A craft in the Sun is held back from the eye's opening (`heldBy`, `range-land.js`).
- **The smudges by the pass** were knobs too steep for snow, drawn soft: the snow's edge on steep ground is narrow and ragged near by (`rag`, in `madeOf`).
  Found by putting out one thing at a time; the craft's shadow was not it.

## Traps paid for, this time

- `smoothstep(a, b, x)` with `a` over `b` is anything at all: a threshold moved by noise must never cross the other edge (it gave pale specks on every meadow).
- A still by `c.range.look` (an eye put on the map) shows the near ground smeared; for a true picture fly there (`tools/range_film.mjs`).
- To tell what draws a thing, put its *material* out (`material.visible = false`): the page sets `visible` on the things themselves afresh each frame.
- Nobody's test measures "1.3 times the runway's frame": it was measured by hand (medium, 960 by 540, the median of thirty frames, twice), and the timer goes in
  steps of 17 ms in 500. On the lane's machine the base read 1.03 to 1.16 and the river's commit 1.09 to 1.21.
- The film's pilot at 26 m over the river in the gorge is taken by the guard and lifted two kilometres: stills of the gorge from low are by an eye put there.

## Next

Not begun: The Ledge (below). Of the pictures, still poor: the rock that shows through snow is one netlike pattern everywhere and smeared down far slopes; the
gorge's river has a straight cut bank; foam is flat-edged from 26 m; at medium and low the lake's mirrored slopes are stepped; the village from the flight's
height is better and not striking (the Sun does not reach it at the job's hour); the way out's first two kilometres carry two beds across one another (the core's).
For The Ledge the page has what it wants but a wind: `hold` (`OC_ASK_HOLD`: within so many metres of a place, at so many m/s or slower, so many seconds all told)
and a job's `people` (`game-jobs.js`, `game-people.js`) are there and no job uses them yet; a job has no `wind` (add it to `KNOWN` and `beginJob`, as `wave` is).

The Ledge (job 4): the refuge is there, the hover and `OC_ASK_HOLD` are in; missing are its row, the two climbers, a wind that is set and gusts that are fair (GR5), and its pilots.
Then what the pictures show: the river in shadow reads as a road, the horseshoe seen from over its lip as a patterned cloth, and the lake's mirror ends in a speckled edge.
