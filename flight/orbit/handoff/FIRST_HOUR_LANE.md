# The first hour: what a stranger met, and what was mended

The brief: a stranger played release 1 for an hour and wrote down, picture by picture, what was wrong (the owner's gallery of forty pictures, and
`CONTINUE.md` under **Now**). This lane mended the small things on that list that a newcomer meets in the first hour, in the order they meet them,
each with a test where a test can hold it and a still before and after where it is a picture. INVARIANTS T9 to T19 are its promises.

## What was found, and what was done

| the stranger saw | the cause | the mend | held by |
|---|---|---|---|
| 14 m up, "Hold S at the end of the numbers: lift off" | the row stands until 25 m, and its line was one for all of that; "the numbers" were the runway's painted 17 | an `air` line once the wheels are off; plain words | `game.test.mjs` |
| on a phone the line asks for the S key | one line for keys and thumbs | `thumb`, `hoverThumb` on every line that names a key; `namesKey` | `game.test.mjs` |
| T−00:17 while rolling; "in 1:43" beside T+01:23 | the clock was the crew's count of twenty seconds to the brakes | in a job it counts from the job's start | `hud.test.mjs` |
| a box with 212 in it; SOLVED 276; jobs 1, 2, 3, 7, 8, 11 | no name; a bare count; the design's thirteen numbers | NERVE over it; 276×; numbered as they stand | `game`, `autoland-way` |
| the score's box through "Dallas 18 km"; mid-sky from the ground | placed by the wing alone | `clearOf` round the marks; from afar, the picture's corner | `game.test.mjs` |
| a white hair across the picture | the boom's ground line, 3.2 m wide, from 350 m | not drawn where its core is under some pixels | `boom.test.mjs` |
| FD · APPROACH · GEAR DOWN in a street | the core's director is on its way home to 17C from the two Dallas start points | shown there only with the ILS, or with 8 | `fd.test.mjs` |
| "between two of the towers" not ticked | the rule: nerve's THREADED wants a wall square on either side at once, under 105 m apart; the job's own made-up pilot was not ticked either | the row asks loosely (D): a tower square on either side within 250 m, roofs above | `test_job.cpp`, `game.test.mjs` |
| a stray "Mach 1.00" on the card | the row's measure, in a column of its own far to the right, and the same as its words | beside its words, and only where it tells more | `game.test.mjs` |
| the mist hides the craft as it sets down | the flight deck's own spray (`ring-deck-haze.js`), not the craft's puffs | both thinned to a veil between the eye and the craft, low on the jets | `fx.test.mjs`, the stills |
| the buttons pop up when looking round | every move of the mouse counted as a hand come for them | not a drag of the picture | `front.test.mjs` |
| brown trails; grey mud from the wing | vapour lit by the warm Sun as paint is; the whole depth of the wing's cloud looked along from within | `waterLight`; `mistSeen` | `fx.test.mjs` |
| a loop from behind is only sky | nothing in the picture | a mark at the edge: ground, and how far | `view-math.test.mjs` |

## Left, and why

- **The craft a black cut-out on the card and from the ground**: it is the belly, which is black tile, seen from below against a dawn sky. The tiles
  want light from the ground under them; that is the look of the craft, not a slip. Not touched.
- **The runway mottled**: on this line it is far milder than in release 1's pictures (the stills `01-first-light-rolling`). Not touched.
- **On foot: a marshaller's double after turning, grey squares under the craft**: neither shows on this line. From pad 2, down the ladder and turned
  round by the arrow keys, the marshaller behind the ladder is whole in the very frame after the turn and a second later, and what is under the craft
  is its belly's dark tiles (the still `10-on-foot-turned`). The walk's look has changed since release 1 (the ladder too). If the double is seen
  again, the first place to look is the wet deck's mirror (`ring-deck-mirror.js`), which draws the crew a second time from under the plating.
- **The replay from the wing**: mended after the first try failed twice, and the reason is worth keeping. The cloud over the wing hides some four
  parts in five of what is behind each metre of it and is clamped at that, so a third of what the Ring's deep air asks for was still the clamp; and
  the wing's tip, where that camera rides, is 17 m from the craft's middle. `mistSeen` is applied after the clamp, and is a fiftieth within 20 m.

## How the stills are taken

A page whose clock is the script's (as `game-page.test.mjs` has it), a "before" page built from the base beside the lane's, and the job's own
made-up pilot (`test/player.mjs`) putting its hands on the page ten times a second. The same script on both pages gives the same moment.

## On a phone (iPhone 13's shape, upright and on its side, the tier it picks)

Played by `tools/play.mjs` with two touches. Mended: the gear's hint goes by the lever; the readouts step back while the dispatcher's words stand
where they do; the box of nerve stays on the screen and, upright, stands over the craft's nose; the job's name stands over the craft's head and not on
it; the title goes at once when a menu comes over it. Only the first has a test: the rest are places on a small screen, held by looking.

- **Why the first job loses its points at the take-off on a phone, by no fault of the player:** on the phone's own law (let go, and it holds) the
  guard takes every take-off by thumbs at 5 to 9 m as a landing, and a straight run in to the towers at 73 to 130 m is lifted over the town from
  700 m out, so the job does not end there. Both went to the guard's lane on 2026-12-25; until it has mended them this stands.
- Left for their lanes: the autoland's panel on a phone on its side runs labels into numbers in its foot row, and REPLAY lies over the card's CAME
  line; the MORE panels' last row is cut upright, and LESS lies over the stick on its side.
- The name card cannot be photographed by `play.mjs`: its clock is taken after the page is up, and the card's four seconds are over by then. The
  lane's own script, whose clock is the page's from the first frame, shows it.

