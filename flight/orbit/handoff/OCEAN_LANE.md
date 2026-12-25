# The Gulf: notes of the lane that makes it

Branch `lane/ocean`, begun from `integration/wip` at 5860c07 on 2026-12-24. The brief is `OCEAN.md`; the game it is for, `THE_GAME.md`, job 6. Kept so that another machine can carry on.

## Where it stands

- **The sea (first handover).** `core/orbit_sea.h` says what there is. Fourteen waves, a function of place and time; solid (`seaTakes`); the guard takes it for a level 2.5 m up (`seaKept`), on which nothing is landed. `OC_SCENE_GULF` (12), `?scene=gulf`.
  Drawn by `web/src/sea.js` (the feature), `sea-water.js` (mesh and shader), `sea-level.js` (all that needs no browser). A feature's `over`, `under`, `pose` and the rest are hooks the page calls (`features.js`): two methods of ours had such a name, and broke it.
- **The great wave and the platform (second handover).** `oc_wave(seconds)`: the crest is at the platform then (30 to 3600; 0 takes it away). `oc_sea_out`'s `OC_SEA_WAVE_*` say where it is: `ETA`, `AWAY` (m ahead of the crest), `HIGH`. `orbit_rig.h`: the boxes, the landing
  deck (40 m up, 56 m square, its middle 46 m to seaward), `OC_RIG_ON_DECK`, `OC_RIG_GONE`. On the page `ctx.sea.letGo(ctx, seconds)`.
- **Beauty, the water (third handover).** The small waves by a fast Fourier transform on the card (`sea-spectrum.js`, `sea-small.js`), foam on maps that keep their places on the water (`sea-foam.js`), what a craft raises (`sea-blown.js` the sums, `sea-spray.js` the
  puffs, the walls and the great wave's spindrift), its shadow and its jets' dishes in the water's shader. `ctx.sea.skySeen(ctx)`: the box of the picture anything beyond the water shows in, for whoever draws the far scene.
- **The nine** (with the third handover). `core/rig.cpp`, `rigAfterStep`: who is aboard, on the way, by the boat, set down. `web/src/rig-crew.js`: where each is (no three.js); `rig-view.js` draws them with the look lane's figure (`folk-shape.js`), the ladder and the two boats (`uPiece`). For the game: `ctx.sea.r.aboard`, `.coming`, `.boat`, `.went`, `.home`.
- **The ship** (after the third handover). `shipAt(t)`, `shipBoxNow` in `core/rig.cpp`; `oc_ship_out`, `oc_ship_boxes_out`; its boxes are the last of the platform's town in `core/skyline.cpp` and are put where it is whenever `townAbout` is asked near by. Drawn by `rig-view.js` (`sail`) from `ship-shape.js`.
- **Next:** the shore (60 km along 320°: a long low island, its lighthouse, its harbour); then the storm.

## What was decided, and why

- **The platform is at 28.79 N, 94.53 W, and is the middle of the Gulf's own level** (x east, y north, metres). The coast there runs NE, 60 km to the NW; Natural Earth's line has no barrier island there, so ours can stand on its own.
- **A wave is where the core says, to a hand's breadth.** The page takes the waves' numbers from the core (`oc_sea_waves_out`) and works out each one's phase under the eye in doubles, so that the shader's floats never see a number over a turn; the shader's height is held to
  `oc_sea_level_at` in the page's test. Waves under 30 m long are paint: slopes only.
- **The guard does not see waves, only how high they come.** With a crest every few seconds under a craft at 200 m/s, going over them one by one would shake it to pieces and cost thousands of sums of sines a step. The highest crest there can be is 4.97 m; the level is 2.5 and it keeps 3 over that.
- **Water bears no wheels.** Down on it is a wreck, wheels or no wheels; half a metre of a wing may cut a crest. (`hillAt(r, t, true)` is what bears a wheel.)
- **The wave's shape is the real one**, so that it is slow where a film's is fast. What was chosen for the wonder of it is said to be: the sea drawing down before it, and its run in to the shore.
- **The wave has a mesh of its own** (`ridge` in `sea-water.js`): strips along its crest, close together at the top. On the fan, whose rings are 280 m apart ten kilometres off, its top went up and down as the rings slid under it.
- **The platform's boxes are what casts its shadows**, in its own shader and in the water's, and what the water mirrors of it. So the light cannot disagree with what is solid.
- **What a pixel cannot tell is counted, not dropped:** a wave shorter than some pixels goes from the normal into the roughness, which widens the Sun's road and dulls the mirror. So the near sea becomes the far one without an edge.
- **On a host's own Earth there is no Gulf** (`oc_begin`, `oc_ground_by`; `seaHere`).

- **A slow craft the guard asks by the clock** (`comesUp`, `guard.cpp`, the integrating session's). It asked only what stands on the craft's own way, and one that hung still was asked nothing: it levelled its climb and the wave had it. It came out only when free hands' merge had changed
  the stand on the drive. Run `sea.nor_into_the_great_wave` after every merge that touches the guard.
- **What the water costs** (software, medium): the filtering of three half-float textures at a slant was half of the frame; so bytes, twice as long as wide at the most, and none of a tile where a pixel is too wide for it. The light and the haze come from the mesh's corners;
  the solid waves' slopes near by from a map of 256 texels a side, drawn once a frame; the two foam maps have one frame in four each, and what is stirred meanwhile waits for its map.
- **The foam's new texels look back** at the waves as they were for the last seven seconds, and take what was stirred there from the wide map; so a turn of the head does not wipe out a track.

## Looking at it

`NODE_PATH=$(npm root -g) node web/tools/gulf.mjs --out <folder> --only start,side,low,high` takes stills (some 20 s each in software); `--film <shot> --secs 4 --fps 15` the frames of a film.

## Files of others touched

`core/guard.cpp` (`needOf` over water; a level and "water" in `Sky`: nothing is landed on it, the lowest part counts), `core/skyline.*` (`groundHilly`, `groundLevel`; the trough of a wave lies under the sphere), `core/orbit_core.cpp` (`hillAt` for wheels; the wreck),
`core/skyline.*` again (each town along ways of its own, boxes with an underside: `townAbout` takes a place on the Earth and a time), `core/scene.cpp`, `orbit_scene.h` (the start), `web/src/features.js`, `fd-view.js` (one condition), `scenes-cards.js`, `scenes-art.js`, the Unreal bridge's lists.

`stage` in a shot puts a craft where no flight has brought it (hovering, on its jets, at Mach 1 thirty metres up), and `run` lets the page's sea work for so many seconds before the picture, for spray and foam to have come about: `hover`, `standing`, `mach-side`, `mach-after`, `wave-crest`, `wave-crest-side`, `rig-hit`; and `nine`, `nine-run`, `nine-board`, `nine-air`, `boat-falls`, `boat-rides`, `boat-over`; `ship`, `ship-near`, `ship-meets` (the one to show first), `ship-crest`, `ship-over`, `ship-deck`. A shot's eye can go by `of: 'rig' | 'craft' | 'boat' | 'ship'`.

The page's build tightens the text of the shaders (comments and indentation go): never patch one by replacing a piece of it at run time; the piece is not there. A `#if` is.

Morning is the wave's hour: `?scene=gulf&date=2026-11-12T10:20Z` puts the Sun low behind it. `rig-wave-8`, `rig-wave-20`, `wave-face` in the tool are the pictures to show.

## The wave's look (the lane `wave-look`, 2026-12-25)

A stranger sent to see the great wave in release 1 saw "a slightly raised dark horizon" from 61 m up a kilometre before it, and nothing from over it. What was found, decided and left:

- **Why it did not read.** The face was in fact darker than the sea before it (it mirrors the sky from 40° up, and little of it, where the flat sea mirrors the bright sky low down), but the foam hid that: on the wave the folding of the waves was multiplied by up to 2.2 (`steep`, sea-foam.js), so the upper face was strewn
  with white patches tens of metres across, and a face of the sea's own mean tone is a horizon. That factor is 1.35 at the most now: the face is clean and dark. And nothing marked the crest but puffs that passed for small clouds on the horizon.
- **The veil** (sea-spray.js, `VEIL`, in `Spindrift`): three sheets of spray and mist along the crest, the heavy spray low and close behind it, the mist carried up to some sixty metres over it in the lee and thinning out over 160 m, their grain fixed in the air so that it streams back as fast as the wave goes. From before the wave it is a pale torn edge
  over the dark face; from above and behind a plume along the crest, by which the wave can be pointed at. A sheet stands for a layer: looked along, it hides more (one over the cosine, to 3.6 times), but never more than 0.55, 0.38 and 0.30 from the lowest up, for mist is seen through; and seen on edge it fades out, or its skyline is a ridge of snow behind the wave (it was, at 400 m in the morning light). The mist's height is chosen: a hill that goes at 50 m/s through still air has an eddy in its lee as high as itself, and what spray that carries how high nobody has measured.
- **The lines of foam** (sea-water.js, `STREAKS_GLSL`): the water under the wave is drawn together along its way (by 1.73 at the crest), and the old foam on it with it: thin lines along the wave from 0.7 of its length before the crest (under half its height) over the top and for some kilometres behind. At the most a sixth of the water is white there. They keep their places on the water. Worked out in the shader, so `low` has them too.
- **The rows** (sea-water.js, `greatRows`; after the second hand-back, for the place a stranger stood at): long thin rows of foam down the wave's way, some 23 m apart, wandering, broken, in flecks, none two alike, from a kilometre and a half before the crest up the face and over. On the flat they run to the horizon, at the wave's foot they turn up, and that turn is what
  makes the dark band a slope from straight before it. The cause given for them is chosen: the air the hill pushes before it lays foam in windrows, as a gale does. They are the one thing here that is more drawing than sea; `0.36` where `greatRows` is called is how much of them there is, and nought takes them away. From right over the wave they are loud on the black water.
- **Left, and why.** From ten kilometres nothing new was done: it is the line a little too thick with a pale top. Twenty Seconds' eye (`waveEyeOf`, game-reel.js) was not looked through. And what the wave has carried the water on by goes by its present height (`greatAt` in core/sea.cpp, `greatCarried` in the shader, `greatAt` in sea-level.js), so the water at the platform slides again, by up to
  some 270 m, as the wave shoals minutes later: to mend it the three must carry by the height the wave had where it passed (a function of the place along its way: `stageAt`), which is the core's first and this lane was not to change the core. In the shader it wants the stages as a small table, not one uniform.
- **Tried and thrown out:** streaks combed up the face by the wind of its going. They are true (a storm's wind over the crest), and lines up a slope are what an eye reads steepness by, but heavy they were icicles on a glacier's wall, and fine, hair. Tried and kept small: the puffs of the gusts (0.7 of what they hid), now part of the veil.
- **What still looks poor.** From 61 m up a kilometre before it, straight on, it is a slope by its rows of foam and little else: the face has the sea's own grain and no light of its own in the evening. From ten kilometres it is the line "a little too thick" with a pale top, three pixels of a 720-row picture; only its growing tells. From right over it at
  300 m the plume is whiter than the mist would be (the sheets are looked along there). The morning (`&date=2026-11-12T10:20Z`), with the Sun behind it and the light through its top, remains the wave's hour.
- **Nothing waited for.** The water's own passes (the solid waves' map, the small waves' three, the foam's) are named to the warmer: `sea.ahead` makes the water wherever the craft is, `sea.asides` gives its passes to a first picture there, and `sea.fed` keeps them and the water from being drawn before their shaders are (speed-page, "straight to the Gulf").
- **Cost**, a frame drawn in software at 1280 by 720, before and after, ms: low 593 and 616 a kilometre before the wave, 846 and 904 above it, 469 and 487 from the deck; medium 1148 and 1170, 1519 and 1555, 932 and 942; high 2202 and 2195, 2482 and 2422, 1545 and 1551. One draw and 21 thousand triangles more while the wave stands; with no wave nothing is changed (331 and 335, 848 and 846, 1781 and 1775, measured before the veil's last change, which no wave-less frame draws).
- **The black flecks** a stranger saw on the sea before the wave (release 1, picture 23) were release 1's water: it asked of each ripple's facet whether the ray it mirrors meets the wave, and the facets that said yes went black beside those that said no. This line's water asks the wave's own slope, with a third of the ripple's
  (`r0`, sea-water.js; the sea's third handover), and the flecks are gone: looked for at high from the stranger's place with the craft in the picture and in its own mist (`see-chase`, `see-chase-g`), before the wave without it (`see-flecks`), with the wave half risen (`see-young`), with the picture's size left to the page, and flown by keys (tools/play.mjs). Nothing of this lane's
  mends it. What is left dark at the edges of the craft's own mist in `see-chase-g` is the mist's, not the sea's.
- **Looking:** `see-far`, `see-near`, `see-above`, `see-over`, `see-behind`, `see-deck`, `see-deck-60` in `web/tools/gulf.mjs` are the stranger's standpoints and the deck. Tests: `web/test/sea-wave.test.mjs`.

### Where the lane `wave-look` stopped (2026-12-25, 08:20 UTC), and what is next

The lane was ended by the integrating session with the allowance nearly spent. Nothing is half done: the tree was clean, and every commit of the lane is whole. Its last is "sea: before the great wave rows of foam lie down its way and turn up its face ..." (the rows).

**Done:** the sea's own passes named to the warmer and never waited for (speed-page, with two cases of its own); the wave's face left dark and clean; the veil of spray and mist off its crest, seen through and without a skyline; the lines of foam along the wave; the rows of foam down its way that turn up its face; the black flecks found to be release 1's water and not this line's; the cost, by tier; the words (README "What tells it from a horizon"; INVARIANTS S12 here, which is S13 in the full line, and GS11).

**Not measured or run since the rows went in:** the cost (the rows are two more noise lookups a pixel within a kilometre and a half of the crest; the figures above are from before them); speed-page, game, game-page, fx, look, rig-crew, ship, sound-sea and boom-page, which were green on the commit before. Green on the last commit: sea-wave, sea, sea-look, and the core's `words`.

**Next, in this order:**

1. **The wave head on from low** (`see-near`, `see-chase`: 61 m up, a kilometre before the crest, where both strangers stood). It reads as a slope now by the rows alone, and they are more drawing than sea. Judge them first by a still and in motion: `0.36` where `greatRows` is called is how much of them there is. What a hill has that has not been made: the sky's light changing down the face (its top mirrors sky from
   higher up than its foot does: look at what `r0` and the roughness do to `mirrored` there), the flat sea's horizon ending at its foot and another at its top, the trough before it darker and smoother. Do not put white on the face to get there: that is what hid it.
2. **The plume at `low` from right over it** (`see-over --q low`): dark slits in it, the grain of the sheets' `torn` where they are looked along; and at every tier it is whiter from there than mist would be. A fourth sheet between the two upper ones, or a finer second fetch of the grain at `low`, are the things to try; the caps (`VEIL.sheets`, the last number of each) are how much it hides at the most.
3. **The shore lane's find about `greatAt`:** what the wave has carried the water on by is reckoned from its present height, so the water at the platform slides again, by up to some 270 m, when the wave shoals at the island minutes later. It wants the same change in three places, the core's first: `greatAt` in core/sea.cpp, its twin in web/src/sea-level.js, and `greatCarried` in sea-water.js (which sea-foam.js and sea-spray.js share
   through `GREAT_GLSL`): carry by the height the wave had where it passed, a function of the place along its way (`stageAt`), in the shader as a small table of the stages. sea.test.mjs holds the page's height to the core's all the way in to the shore, and will say when the three agree again.
4. **Where the wave meets the island** (the shore lane draws it next): the swash, the foam on the beach, the run-up. The sea's files are this lane's; ask of them in commits of their own.
5. Not looked at: the wave through Twenty Seconds' own eye (`waveEyeOf`, game-reel.js), the one place a player is made to look at it; and from ten kilometres it is still the line a little too thick with a pale top.
