# The Dallas-middle lane's notes

Branch `lane/dallas-middle`, from the line at bf7e3426. The brief: between its towers Dallas is very good and from 3 to 5 km it was
speckle; make the town and the country round it hold at every distance the first job flies them, at every tier, without costing the frame.

## How to look

`web/tools/look.mjs --shots <file.json>` takes more places than its own. The lane's were: on the line from the runway to Dallas
(125 degrees, 25.9 km), 12, 8, 5, 4, 3, 2, 1 and 0.5 km short of the town and 1.2 and 2.5 km past it, at 100 m and at 600 m, at
13:05 UTC (the job's dawn) and at 19:00. `web/test/town-far.test.mjs` measures the same on what is drawn; `ORBIT_PAGE=<index.html>`
points it at another page, which is how a number from before is had.

## What was wrong, and what is so now

1. **Houses stood 5 km short of Dallas and were gone at 3.** `earth-standing.js` drew nothing farther than 22 km from the start
   (`BELT.seen`), and laid out no houses farther than 27 km; Dallas is 25.9 km off. The houses and trees round a low eye now go
   with it to 70 km (`TOWNS_REACH`; the towns' outlines are known to 80); the belt round the field is what stays behind.
   None stands on a downtown's own streets (`placeOf(lat0, lon0)`, `taken`). Past the belt a tract of works has its sheds with
   the houses: they were grey slabs painted on the ground.
2. **The towers from 3 to 5 km were salt and pepper.** `earth-town.js` lit each window by chance whatever its size; a window
   narrower than a pixel now has the share of its floor's that are lit. Measured at 4 km, 640 x 360, medium: a tower's pixel
   differed from its neighbour by 0.142 of their mean, and now by 0.047.

## Cost

`tools/speed.mjs` has the start point `streets` now. In software this machine's `--time` swings by a seventh from one run to the
next, so it says nothing of a twentieth; `--deep` does: at medium in the street the houses and trees that now stand round the
town are 31 and 12 ms of a frame of about 1,000 (they were not drawn there before). At low nothing stands, and nothing changed.

## Next

The houses from the ground (plain walls, one shape); the river past the town (a flat stripe with corners); the lamps far off at
dawn (white points); the runway's mottling; the street plate's edge from 5 km at 600 m.
