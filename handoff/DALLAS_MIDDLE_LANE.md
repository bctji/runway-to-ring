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

3. **Houses were toys from the ground:** eaves 4.8 m on every one, plain walls. One floor (3.1 m) on seven in ten and two on the
   rest; windows in frames, a door, a garage's, eaves that overhang, shingles. Where a pixel is wider than 1.2 m of wall none of
   that is worked out (a loop, not an if: software works both sides of an if out).
4. **The river past the town was a ribbon with corners:** its points' corners are cut twice (`eased`), its width wanders, it has
   mud banks (`uSort` 3 in the painter's line shader).
5. **The runway was mottled:** the damp lay in patches 4 to 13 m wide with hard rims. Broad and shallow now, longer along the
   concrete. No test: stills.
6. **At low the towers stood on fields with a highway under them** (only the finer tiers draw the town's streets). The country's
   painter has the downtown's own plan now (`downtown()` in `earth-country.js`: earth-town.js's blocks, streets and pavements, each the
   share of a texel it covers), so every tier and every distance has it and the streets drawn close to only sharpen it; highways
   are cut at a downtown's edge (`offCores`).

## Cost

`tools/speed.mjs` has the start point `streets` now. In software this machine's `--time` swings by a seventh from one run to the
next, so it says nothing of a twentieth; `--deep` does. Medium, in the street: the houses and trees that now stand round the town
are 32 to 35 and 10 ms of a frame of 1,020 to 1,030 (they were not drawn there before): 4 %. Low: nothing stands, the globe's own
draw is what it was (the painter's new work is done when a map is drawn again, not each frame).

## Next

The pale fuzzy ring at the edge of a downtown's streets from 600 m at noon (the plate's fade over the painting); tracts of works
where the layout is not sure and sets no shed on painted roofs; the lamps far off at dawn (white points on lit ground); trees are
balls from the street; no drives or fences between the houses.
