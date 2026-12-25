# Lane note: the hub's hall (`lane/hub`)

Read this first after a break, then `git log --oneline base..HEAD`.

## The task, in short

The docking at the hub is one of the best things in the game, and behind the hatch there was a bare grey room, where a
stranger said they would have stopped playing. Make the inside of the hub a place worth the docking, by code, at every
tier: (1) windows, and the wheel seen through them; (2) a hall with a shape, things in it, and people; (3) a way on, the
lift. Nothing may be waited for; at low it may be plainer, not broken; a phone must still walk it. The core is not to be
touched (and was not: `orbit_run 10 760` ends 7b2cae00, `orbit_fingerprint` is as it was).

## What the place is, truly

The core's lobby is a drum about the axis: its floor 150 m from it (0.03 g), 80 m long (10 to 90 m along the axis from the
Ring's middle plane), inside the hub's barrel, which is 160 m in radius. The hatch is in the end wall at 10 m, on spoke 1's
line; a lift's housing stands on each spoke's line at 48 m. The port itself is 350 m the other way along the axis: the way
from it to the hatch is not in the walk, and the craft cannot be seen from the hall. Outside the barrel: the collar, to
200 m from the axis and 60 m along it; hoops at 100, 200 and 300 m along; radiators midway between the spokes from 95 m
along; the spokes, 70 m square, on the middle plane.

## What was decided, and why

- **The windows are in the floor.** The end walls have the rest of the hub behind them; only the drum's floor is near the
  outside, 10 m of shell away. So the floor is cut through in a belt of twelve wells (`walk-hub-plan.js`: 56 m of arc by
  26 m, glazed level with the floor in 8 m panes, walked on: the core's floor is whole). Looking down through one is
  looking out along the wheel's radius: the spoke beside it going away to the land, the land turning with one, the Earth
  going by behind. Each well looks at one country for good, since the hub turns with the wheel.
- **Where the belt lies** is what the hub leaves free: past the collar (62 m along the axis and on; nearer, a well would
  look into the collar's inside), short of the first hoop, and each well between a spoke's line and the radiator midway
  to the next. A well widens through the shell to its mouth, so that one sees out of it from beside it.
- **The Sun** is worked out, not mapped: a place in the hall is in the Sun if the line from it to the Sun leaves through a
  well's glass and its mouth and then clears the Ring (`hallSun`, and the same in the shader). With the Sun 21 degrees out
  of the wheel's plane its light falls on the far end wall and goes round it once in each turn of the wheel, 142 s.
- **The sky** (the flight's far scene: the Earth, the stars) is drawn only in boxes round the wells that are in the
  picture (`hallSkyBoxes`, `cut.js`), wells that lie apart getting a box each. The Ring itself was being drawn behind the
  hall's walls before any of this (the open world's Ring is borrowed whole by the walk): the wells cost the sky, not the Ring.
- **One exposure in the hall** (the page's own, 1.4): before, the eye followed the land's day and night 5 km below.
- The ring-scenery lane's three files (`ring.js`, `ring-open.js`, `ring-walls.js`) are not touched. From them the hall
  would want one thing: the hub's barrel as drawn from outside has a painted belt of windows and no wells in it; seen from
  the craft, the twelve mouths (`HALL` in `walk-hub-plan.js` has where they are) could be drawn there, lit from inside.

## The files

| file | is |
|---|---|
| `web/src/walk-hub-plan.js` | where the wells are, the Sun through them, the sky's boxes, the hall's light and paint as GLSL; no three.js |
| `web/src/walk-hub.js` | what stands in the hall and who: ribs, gallery, rails, hoops of light, the port's arch, lockers, desk, benches, signs; the people |
| `web/src/walk-world.js` | (the near world's file) builds the drum, cuts the wells, hangs the rest; its lobby light is `hallLight` |
| `web/src/walk-view.js` | the sky through the wells, the hall's exposure |
| `web/test/walk-hub.test.mjs`, `walk-hub-page.test.mjs` | the plan; the built page |
| `tools/walk_shots.mjs --set hub` | eight standpoints in the hall, in either world, at any tier (`hub: true` in a shot stands the eye on the drum) |

## To look

`?walk` starts at the hatch. `node tools/walk_shots.mjs --set hub --tier high --out <folder> [--time]`.
