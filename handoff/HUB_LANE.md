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

- **The lift was there; its ride was not a picture.** The core rides one down in 334 s and the open world shows the whole
  Ring past the car, but the car's door leaves were metal and the rider faces the door: a grey slab across the middle of
  the picture all the way. The leaves are glass now, there is a pane in the car's floor, and a column of light beside the
  door stands as tall as one weighs (`walk-world.js`, `buildCar`). Nothing of the ride's physics or its length is changed.
  A shorter ride as a film (a few seconds, cut) was not made: the time keys do that already (`, .`), and the walker keeps
  their hands.

- **The first picture cannot have the land in it; it has the wheel as a dial.** Asked: can the hatch's place or the first
  well's be such that the land is in the first look? Not truly. The hatch is the core's, at 10 m along the axis. A well
  nearer than 62 m would look into the collar. The wells ahead on the floor are seen at a few degrees over their glass.
  The wells overhead are 300 m up and 52 m and more along: a line from the hatch through one leaves at 12 degrees to the
  wheel's plane and passes the band (which is 500 m to a side at 4,850 m, 6 degrees) into the sky. So the far wall,
  which is the middle of the first picture, has a dial of the wheel, live; a blue line on the floor leads to the glass;
  and somebody points. Moving the hatch to the far wall, beside the belt, would do it truly: that is `walk.cpp`'s
  `OC_WALK_LOBBY_C0_M` and the hatch's place, with its tests, for whoever has the core.

- **The craft at the port is a drawing on a board**, not a window and not a camera. A window cannot be: the port is
  350 m of hub away. A camera's picture would be a second view of the whole Ring and the craft drawn into a target, with the
  craft's shaders made for another scene: a frame's worth of work and shaders that somebody would wait for. The board is
  a canvas drawn when `dock.docked` changes.
- **The wells' lining is polished** and mirrors the outside by arithmetic (`hallOutside`), plain at low.
- **Nothing outside is drawn without a well in the picture** (`hallSky`), which the roofed world needed (its lobby drew
  nothing outside before) and the open one gains by.

## What the hall wants of `ring.js` (another lane's file): the twelve mouths, seen from outside

The hub's barrel is `cylinder({ r: RING.hub, y0: -HUB_PORT_M, y1: HUB_PORT_M })` with `paintHubOpen`'s skin, which tiles
8 times round and 4 along: twelve mouths do not fit a tile, so they are shapes, not paint. Wanted, in the Ring's frame
(y the axis, spoke k at 60 k degrees, as `ring.js` has it):

- **Where**: twelve, at 15 + 30 j degrees round the axis (j = 0 to 11: a quarter and three quarters of the way from each
  spoke to the next), each 12.99 degrees to either side of its middle (0.2267 rad: 72.5 m of the barrel's 160 m radius),
  and from y = +60 to y = +94 m along the axis (the side the radiators are on; the collar ends at 60, the first hoop is
  at 100). `HALL`, `WELLS`, `WELL_HALF` in `walk-hub-plan.js` are these numbers; `wellAt(th, c, blur, 1)` is the mouth.
- **How deep**: 10 m, narrowing to the glass at 150 m from the axis: 10.70 degrees to either side (56 m of arc at 150 m),
  y = 62 to 88.
- **What is seen in it from outside**: a dark polished lining (linear 0.085, 0.09, 0.10); at its bottom glass in a frame of
  panes (7 round by 3 along, 8 m by 8.7: bars 0.22 m), lit from inside by the hall's
  lamps, warm and low (about 0.33, 0.27, 0.20 linear, steady, day and night); a line of small amber lamps under the lip
  all round (1, 0.72, 0.4); in the mouth a heavier frame, three bars across and one along, 0.6 m.
- **Cheapest that would read from the craft on its way in**: twelve quads a hand above the barrel, a dark frame round a
  grid of warm panes, with the barrel's own light on the frame. From 300 m off the port they are behind the hub's face;
  they are seen from the land, from a lift, and flying along the axis on the far side.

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

## Where it stands, and what is next

The lane ended on 25 December at 08:30 UTC, at the integrating session's word. Everything is whole and handed back; nothing is
half done. Done: the wells and the sky through them; the hall, its people, its dial, its port board; the wells' polished
lining; the lift's car (glass door, pane in the floor, the column of one's weight) and the board over its door; the line
to the glass; the roofed world looked at; nothing outside drawn without a well in view.

Asked for and not begun, best first:

1. **The ride's first seconds lean 25 degrees.** The walk leans the view a quarter of the way to the felt up (`walk-view.js`,
   `LEAN`, `viewNow`): right on a floor, wrong in a car one stands in holding a rail, and through the glass door it reads
   as a fault. Proposed: while `where` is the lift and the car moves, no lean at all (the rider holds the rail and the
   car's own frame is what the eye keeps); the sideways push is still said in the lines and shown by the column.
2. **The column shows standing weight, not the car's easing and braking** (0.501 against 0.524 felt). Either say so on its
   plate ("standing weight"), or drive it from the walk's felt (`o.g`) for the car one rides and from the rim's speed squared over r for the rest.
3. **The dial's countries against the land's own plan**: the test holds its Sun's side and its handedness; `reachAt(s)` of
   `ring-land.js` at four places round would hold its countries to what is painted (a few lines in `walk-hub.test.mjs`:
   `dialAt(...dialPlace(s / 5000)).reach === reachAt(s)`). Until then the shader's own arithmetic is by eye.
4. **Stills of the ride at low and in a phone's shape; the hall on a phone** (the page test runs low at 390 by 664 and passes;
   nobody has looked at those pictures).
5. **The hub from outside**: the twelve mouths, above.
6. **Things one walks through** (desk, lockers, rails): boxes of the hub's zone in `walk.cpp`'s plan, a test each.
7. `speed-page.test.mjs` has not been run since the dial, the lining and the board went in; the hall's own "nobody waits"
   case has, and passes.
8. Not rebased onto d9e5ac50: the patch is on bf7e3426, and its merges have been clean.
