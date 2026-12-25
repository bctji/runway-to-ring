# The shore: notes of the lane that makes it

Branch `lane/shore`, begun from the line at 33fbd1bb on 2026-12-25. The brief is `OCEAN.md` ("A shore, for the scale and for the wave to come to"), in four steps: an island that is ground; the island drawn; the wave meets it; people.

## Where it stands

- **Step 1, the island as ground: done.** `core/shore.cpp`, `orbit_shore.h`, `shore.h`, `test/test_shore.cpp`, `core/exports/shore.txt`; `web/src/shore-level.js`, `web/test/shore.test.mjs`.
- **Step 2, the island drawn: done.** `web/src/shore.js` (the feature: made in steps, laid each frame, the eye kept out of the sand), `shore-land.js` (lattice, mesh, sheet; no browser), `shore-shade.js` (sand, the sheet on the shallows with its foam, what is
  built, the lamp), `shore-view.js`, `shore-built.js` (lighthouse, house, mole, sheds, boats; no three.js); the boxes in `core/shore.cpp` and `skyline.cpp` (`shoreTown`); `web/tools/shore.mjs` takes its pictures.
- Steps 3 and 4: see below as they are done.

## What was decided, and why

- **The island is six kilometres from the platform, not sixty.** The brief asks that it be seen from the platform's deck and from the Gulf's start. The core's Earth is a sphere: from forty metres up the sea's edge is 22.6 km off, and nothing lower than
  a hundred metres shows from sixty. It was tried at twenty and at ten and looked at in the game's own lens (60 degrees, 720 lines, 1.45 mrad a pixel): twenty metres of dune are 1 mrad at twenty kilometres and 2 at ten, under a pixel and barely one. At six
  the island is a pale line three pixels thick with a lighthouse seven pixels tall on it, from the deck; from the start (6.6 to 9.7 km) a thinner one. `OC_GULF_SHORE_M` is 6 km; `OC_GULF_COAST_M`, new, is where the sea's own waves end toward the mainland
  (59.5 km, as before). The great wave's stages (`sea.cpp`, `STAGES`) are the same shapes over a run in of 3.5 km where it was 10: level floor to 2.5 km past the platform, on the beach at 6, there 2.8 minutes after the platform.
  **From the middle of the deck the platform's own house hides it** (it stands thirty metres shoreward of the deck's middle and is fifty-two wide): one sees the island from the deck's edge, and from anything higher than the roof.
- **It is an island of its own, forty kilometres off the coast the globe draws.** The earlier lane found no barrier island there in the map's line, so nothing is contradicted.
- **Its ground is flat between the corners of a ten-metre lattice**, cut one way, and the core says so: a mesh on those corners is the ground exactly, not nearly. A coarser mesh (a lower tier) is plainer, and off by its own sag.
- **Under water its floor is ground too** (`hillAt` for wheels; `groundHeight` is the higher of floor and water). So the draw-down before the wave, sixteen metres, lays the shoal and the table the island stands on bare, as the brief has it of the platform's legs.
- **The sea's waves die toward it by a sum both the core and the water's shader write** (`shoreCalm`, `SHORE_CALM_GLSL`): 38 % on the shoal, a tenth at the waterline, none in the lee, back to whole twelve kilometres behind. A tenth is left on purpose: it is the swash, at the sea's own period, some twenty metres up and down the beach.
- **The knoll and the harbour's basin are in the ground already**, so that step 2's boxes and pictures stand on ground that does not change under the tests' numbers.

## Tests changed in files of others, and why

- `test_sea.cpp`: `still_everywhere_else` looks for the dead sea at the mainland (`OC_GULF_COAST_M`); `the_waves_go_as_deep_water_goes` follows the pattern out to sea from the platform, not through the island; `a_craft_in_it_is_a_wreck` and `low_over_it_is_the_pilots` keep to the open sea;
  one of `the_same_everywhere_it_is_built`'s eight places lies in the island's lee and has its new height; `the_great_wave_goes_as_one_does` measures the pace over the 10 km of level floor; `it_breaks_on_the_shore`'s distances are forty kilometres nearer.
- `test_rig.cpp`, `it_goes_out_to_meet_the_wave`: runs 228 s, not 400 (until the wave is where the floor rises). What the wave has carried the water on is reckoned from its present height (`greatAt`), which grows once it is over rising ground, so the ship at the platform drifts on by some twenty metres once the wave is over the rise. That was so before, later. It is wrong (water far behind the crest does not move again); mending it wants a readout and a uniform of its own in the water's shader, which is another lane's tonight. **Open.**
- `web/test/sea.test.mjs`: the times at which the wave is compared, all the way in, are the nearer shore's.
- The Unreal bridge: `Core_shore.cpp`, and the island's block in `Readouts`.

## Shown able to fail

Each broken, seen red, put back (natively): the one ground without the island (`the_sea_is_not_on_it`, `a_craft_stands_on_its_beach`, `a_dune_is_a_wreck`); wheels on the Gulf's floor there (`a_craft_stands_on_its_beach`, `and_lands_along_it`);
the smooth shape and not the lattice's flat piece (`flat_between_its_lattice`); the waves left whole (`the_waves_die_on_it`); a height that knows of the wave (`a_function_of_the_place_alone`); near everywhere (`not_there_anywhere_else`);
no dunes (`where_it_is_said_to_be`). An eighth, the sea taking a craft that stands on dry sand, broke nothing: what is over the ground is over the water that the ground is over, so the line that guarded it was needless and is gone.

## What looks poor still (step 2)

- The marram is paint on the sand: no blades stand up. From the beach on its wheels the dunes are smooth hills with green on them.
- From the Gulf's start the island is a thin line under the evening Sun's glare; one finds it by the lamp.
- The foam on the shoal is lace laid on the water: it has no height, and the breakers do not curl.
- Nothing built throws a shadow but the lighthouse (on the sand); the boats and the mole throw none on the water.
- At low the dunes have no shadows and the foam is coarse.

## Found, and not this lane's

- From the middle of the platform's deck the house hides everything shoreward (see above).

## Next
