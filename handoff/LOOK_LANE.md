# The look lane's notes

Branch `lane/look`. The art direction of the whole: the first second, one exposure and one camera for all the parts, what looks cheap.
Read this, then `git log --oneline -15`, then go on at **Next**. Newest state first.

## Decisions, and why

- **The runway begins at sunrise** (`hours.js`, 13:05 UTC). Shot from both hours the whole journey is a better film from dawn: the climb
  through lit cloud, the Sun over the limb at 100 km, the Ring with the Sun beside it, the entry's fire against the night. The price is that no pad
  on the Ring is ever in the Sun on that flight (28 degrees from the axis); the start points at the Ring keep 19:00 and their sunlit deck.
- **The title** is one long-lens shot from the grass: Sun, city, craft. No wheel in the corner, no boxes.
- **The light on near things is the globe's** (`main.js`, from `earth-air.js`'s tables, at `uGain`): the craft's print has the exposure only above
  the air (`fx.js`), or it would be counted twice.
- **A camera nobody touches takes the crew's shots** (`crew-shots.js`), by height; a pilot's is the plain one.

## How to look

`tools/film.mjs --out <dir> [--before <dir>] [--q medium|ultra] [--jobs 3]`: thirty frames on a sheet, four minutes at medium on four cores.
`tools/reel.mjs --query scene=runway --from 0 --to 36 --every 2`: the camera as it moves. `web/tools/look.mjs`: the Earth's places.

## Files touched outside the lane's own

`main.js` (near lights from the tables; `ctx.chase`), `sky.js` (the hour, the field's lamps), `scenes.js` (the hour of a start), `front.js`, `front-view.js` (the title's
other camera taken out), `index.html` (the title), `pipeline.js` (the glow's hue), `fx.js` (night by degrees, the print's exposure, no wing
ropes on the wheels), `craft-skin.js` (the fins' floodlights halved), `earth.js` (the airglow by its slant), `quality.js` (`field`), `features.js`.

## Next

1. Close to, people are dolls: the crew on the deck and the folk on the promenade (`ring-deck-crew.js`, `ground-folk.js`).
2. The pad after the touch: the eye stands far off with an empty deck before it.
3. Ultra: a sheet at that tier, looked at as hard as medium's.
