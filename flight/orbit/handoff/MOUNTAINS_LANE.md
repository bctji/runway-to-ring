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

## Next

The Ledge (job 4): the refuge is there, the hover and `OC_ASK_HOLD` are in; missing are its row, the two climbers, a wind that is set and gusts that are fair (GR5), and its pilots.
Then what the pictures show: the river in shadow reads as a road, the horseshoe seen from over its lip as a patterned cloth, and the lake's mirror ends in a speckled edge.
