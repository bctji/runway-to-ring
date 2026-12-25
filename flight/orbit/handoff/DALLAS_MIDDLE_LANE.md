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

7. **At low a suburb was a street grid on bare ground:** the painter's roofs are shingles from straight above, as dark as the yards,
   and at low nothing stands on them. Where no house stands (`Country.stands(false)`, `uPaintOnly`) a painted roof has what a low eye
   sees of a house, the lit slope and a wall. It changes low's ground in the towns, in the two finest maps: the `earth-half` lane was told.
8. **Two houses in three that were sent to be drawn stood outside the eye's circle** (a square of whole tracts was sent). A tract's
   houses and trees are kept in sixteen plots and only the plots the circle reaches go (`near()`, `PLOTS`); the picture is the same
   to the pixel count (`town-far`: 35,401 pixels of houses at 3 km, 35,443 before).

9. **Houses in a tract whose streets are turned stood askew to them, by twice the turn (up to 54 degrees):** the layout gave the
   box's shader `-th`, and that shader turns the other way. `turn: th`, and half a turn more for the row across the street, so that
   every front (door, garage) looks to its street.
10. **Trees were balls:** five spheres over the whole card. A trunk now, nine billows in a crown broader below than above, leaf
    clumps that break its outline close to, dark hollows; five billows from far. No dearer (`--deep`: 11 ms at medium at 3 km, 10 before).
11. **What makes a street:** by each house within 420 m of the eye (`YARDS`, `yardOf`) a drive, on six in ten a car, on seven in ten
    a fence along the back: boxes in the houses' own shader (`vCode`). 7 ms a frame at medium and at high.
    Still poor: a car is a box with a band of glass; the drive is not always at the garage's end; the lawn is the ground's blur.

12. **Far lamps at dawn were white points** (`earth-night.js`, HOME_VERTEX): all lit at a quarter strength, and more blue than red on
    the screen (1.16). Each standing lamp now goes out at its own moment as `uDark` falls (seven in ten out at the job's dawn) and
    the rest are amber by day's share; cars keep theirs; full night is untouched. Lamp pixels 5 km short at 600 m: 7,615 to 2,640,
    blue over red 1.16 to 0.59.
13. **A downtown 5 km off at dawn was a pale disc:** the street lamps' pools were added at full strength at any distance. They dim
    as the lamps' points do (1700 m over the distance, never above one), so between the towers nothing changes.
14. **Painted roofs with no shed:** the painter painted every roof of a works tract, and the layout refuses those cut by a tract's
    edge or on an arterial road. The painter has the same rule now. Tracts the layout is not sure of (6 in 100) still have paint only.
15. **Houses stood in the river:** the layout kept clear of highways and lakes only. Rivers too now, by their eased lines and beds.

## Cost

`tools/speed.mjs` has the start point `streets`. In software `--time` swings by a seventh from run to run here; `--deep` is firmer.
Houses and trees, which were not drawn at these places before: in the street, medium 10 + 3 ms of a 761 ms frame (2 %), high 24 + 9
of 965 (3 %); 3 km short of Dallas at 150 m, where they fill the lower half of the picture, medium 61 + 10 ms and high 90 + 34 ms
of frames of 600 to 980 ms (a tenth: what a neighbourhood under the eye cost near the field before, less the plots). Low: none.

## Next

The pale fuzzy ring at the edge of a downtown's streets from 600 m at noon (the plate's fade over the painting); tracts of works
where the layout is not sure and sets no shed on painted roofs; the lamps far off at dawn (white points on lit ground); trees are
balls from the street; no drives or fences between the houses.
