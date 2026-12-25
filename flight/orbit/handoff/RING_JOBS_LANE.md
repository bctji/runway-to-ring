# The Ring's two jobs: notes of the lane that made them

Branch `lane/ring-jobs`, begun on 2026-12-25 from the integrating line at cf9d2b84. The brief: make Once Round (job 12) and Night Shift (job 9) so that
each is a job somebody flies twice. Kept so that another machine can carry on.

## Where it stands

Both are whole: a row in `web/data/jobs.json`, flown on the page, judged by the core with nothing added to its judge, made-up pilots for one, two and
three marks (`web/test/game.test.mjs`), a person's hand for each in `web/test/player.mjs` (`floorHand`, `holdHand`), and both flown on the built page
(`web/test/ring-jobs-page.test.mjs`). Stills: `node web/tools/game-shots.mjs --only round,sound,lap,ghost,night`.

## What was decided, and why

**Once Round**

- **Against the spin.** That way the craft is light, (ωr − u)²/r: a fifth of a g at 120 m/s, nothing at 221, and more again past it. So the faster it
  goes the less the wing has to do and the more the craft wants to float up out of its air, which is all on the floor and gone at 300 m. That is the whole
  of the flying: held down, lightly. With the spin it weighs 3.6 g at 200 m/s and sits in its air by itself: heavy, and nothing to learn. The lap counts
  either way round all the same (the judge's does).
- **It begins and ends under a yoke**, a quarter of the way round spinward of the deck, on the wings already: 45 m up, 120 m/s, in balance. The lakes are
  first, then the deck, the gardens, the woods, the Round Town, the fields. **A start point of its own** (`OC_SCENE_FLOOR`, `?scene=floor`), because the
  only other one in the open Ring is the autoland's fix, where the craft is on its jets in a twentieth of the air, nose up, the swivel down: taken by hand
  there with the plain hold it climbs out of the Ring.
- **The marks: round in 1:40, and all of it under 60 m.** The first wants the sound barrier; the second wants the thick air. Either alone is "done well";
  both together is the hard one. "The guard never having to take it" is not a mark: the guard's save throws the craft up out of the air, and both marks
  are gone with it.
- **Under 250 m counts; higher does not.** The yokes' undersides are at 300 m and the air ends there.
- **Nerve counts about the Ring in Once Round** (second round): `lookRing` in `core/nerve.cpp` gives the acts the floor, the walls and the yokes to be near, and the
  job asks for it (`"nerve": "ring"`). The marks stay the time and the height: nerve is the score beside them, and the bang low over the floor is most of it.
  A yoke counts only with less than 60 m over the back: every lap goes under six of them with 270 m to spare, and that is no act.
- **The boom in the wheel is its own thing, beside the Earth's and not inside it** (second round). The Earth's event keeps every place in the start point's
  axes; to show it in the Ring every one of them would have to be kept by the floor. So `boom-wheel.js` is a small module of what is true in a trench: two
  blows by the Earth's timetable (through `boom.struckBy`, so the kick and the crack are the same ones), rings on the floor, and the boom met again coming
  round the other way, 43 s on at 391 m/s. That last is the thing nobody has anywhere else, and it is only arithmetic.
- **The ghost is the lap, not the tape.** The tape keeps 50 s. A lap keeps its own, twice a second, by the floor's measures, as whole tenths and
  differences: under 9,000 characters for a lap of 86 s. It is kept when the time is the best there has been, or there is none yet.
- **The ghost is an outline, not a second craft.** The craft's own model is drawn by the eye's lamps, with plumes; a copy would be taken for somebody.
- **It is amber, threaded to the craft, marked, and thin near the eye** (second round, asked by the integrating session: it was pale blue, and close ahead
  could not be told from the craft; a little behind it was a pane over it). Amber is the page's colour for what is to be made for; the gap in seconds is large,
  over the middle of the picture, green ahead and amber behind, and no longer under the line.
- **The time is told to the tenth** at the end.
- **What is seen again stands on the floor.** The standing camera was a place in the site's axes, which the wheel leaves at 7 km/s.

**Night Shift**

- **From the fix, in the deck's hold.** Taken from the autoland there the craft is in the pilot's hold already: the stick held forward keeps its speed, let
  go it stops (in some 50 s, 963 m short of the pad, 194 m up), the lever sinks. Three keys.
- **The autoland may not be called**, nor any crew: it would fly all of it. It loses the job, as it does Knock Gently.
- **The instrument stays, the way does not.** The box is the craft's own (height, sink, speed, weight, air, who holds it up) and is what a pilot flies on at
  night. The gates and the line in the sky are the autoland's solution; drawn, the dark would be no job. The approach's score (out of 100, against that
  way) is left out with it.
- **The craft has floods that point at the floor** (second round: "the pool of them on the deck coming up out of the dark should be what one flies by").
  The leg lamps point where the nose does, which on the jets is up. The strake lamps turn to the floor, 55 degrees ahead of straight down; their pool is
  drawn on the land and the lake by the land's own shader and on the plating by the sheet that was there; full power over 100 m and dimmed under it.
  First tries that were wrong: 18 and 35 degrees ahead (the pool was under the belly, hidden from the eye behind); a cone 53 degrees wide at 60 ahead (it lit
  the lake to the horizon).
- **The floods come up when the craft is down.** It is the dispatcher's last word, and the ending is seen by them.
- **The hour is the job's own**, apart from the start points' (`JOB_HOURS`): the look test holds every key of `HOURS` to be a start point.
- **The tank is the clock.** A hover 190 m up in next to no air costs some 16 kg a second; the job is lost under 400 kg.
- **Down beside a pad is not down.** The judge's `pad` with any pad takes a touchdown anywhere on the floor: the row asks for 25 m from a pad's middle.
- **How softly is no mark**: the hold eases every touchdown to 0.31 m/s. The marks are the cross, within 3 m, and a minute and a half.

## What a stranger found (third round), and what it taught

- A start point in balance completes a lap by itself. A job has to ask for something a hand must do: Once Round asks for three and a half minutes.
- A job that can be flown out of has to end there (`OC_ASK_INSIDE`), and a readout has to stop being a number when the number means nothing.
- "Hold W to keep going" was false: W at its stop is faster. Words that tell a pilot what to do have to be flown by a hand that does only what they say; that
  test is in `ring-jobs-page.test.mjs`, and it failed the first two wordings.
- The free-flight menu had twelve keys and twelve cards. The floor's is the thirteenth now, with the key left of 1, so that the twelve keep theirs.

## Traps paid for

- A `${}` inside a `//` comment of a shader's text: the page's builder cuts the comment there, and what follows it is code. The land's shader did not compile, and the land was black.

- The site's axes go round with the Earth, and the Ring goes through them at 7 km/s: anything that is to stand still in the Ring has to be kept by the
  floor's measures (how far round, across, up) and found again from the floor under the craft at that moment. A readout a tenth of a second old is 760 m off.
- `Core.step(0)` in the tests takes no step: after `_oc_sky_set_epoch` ask `_oc_step(0)` of the module itself.
- Faster than sound in the Ring the page stopped: `boom-view.js` keeps the way flown only under 100 km, and asked for it at 495. Mended there, in two lines.
- A pilot put into the page a second time (after Enter) has to be seated again: the first one waits for a clock that has gone back.
- The guard on the floor: to 440 m/s it lets a craft alone all the way round, 25 to 46 m up; at 450 m/s and more it takes it at a yoke.

## Files of others touched

`core/scene.cpp`, `core/orbit_scene.h`, `test/test_scene.cpp` (the start point); the Unreal bridge's `Desk.cpp` and `Words.cpp` (its view and its words);
`web/src/scenes-cards.js`, `scenes-art.js` (its card and its picture), `scenes.js` (a key for each card, and thirteen laid out: a block of its own in the styles); `game-jobs.js`, `game-log.js`, `game-reel.js` (the jobs' flow);
`boom-view.js` (two lines); `ring-deck-view.js` (`out`); `autoland-view.js` (two conditions); `hours.js` (`JOB_HOURS`); `web/tools/game-shots.mjs`.

## Red before this lane began, and still

`game.test.mjs`, The Milk Run (the Range's); `boom-page.test.mjs`, "a second passage…" (0.215 s between the nose's blow and the tail's); native
`unreal.package`.

## Done, half done, next (on the line d9e5ac50)

Done: both jobs, the ghost, the landing lamps' pool, nerve about the Ring, the boom in the wheel; on a phone, with the line's `thumb`; Once Round
lost when nothing is flown and lost out of the wheel (`OC_ASK_INSIDE`); Night Shift's line by how far the hold takes to stop, and its word
for down beside the pad; the darker land, the first lap's word, the name card's shade.

Done since: the floor's card on the free-flight menu ("Over the floor", after "On the deck"). Thirteen places stand seven and six where a window is
wide enough, each card with its key (`cardKeys`, `scenes-cards.js`: the top row from 1, and a card's own where it has one). All thirteen are seen at
once at 1280 x 720 and 1366 x 641, none under a scroll and none cut (`scenes.test.mjs`, "thirteen places on a laptop…"). How it was made to fit, in
`scenes.js`'s styles: in a short window the rows stand closer; in one short and wide the panel takes the width, on all three pages; in one short and
no wider than the panel the pictures are lower; under 1200 px wide what a key does runs on under its key.

Half done there: at 1100 x 700 the last 8 px of the second row are under a scroll (twelve fitted there with 42 px over). The fourteenth cell, at the
bottom right, is empty. The card's picture (`scenes-art.js`, `floor`) is older than the Ring's river and woods, and shows a chequered floor.

Not kept: the one condition in `fd-view.js` (no flight director by hand in the Ring's open air). It went when the lane moved onto this line;
the director's lane has the question.

## What is next

- Nerve about what stands on the floor (GJ4): the land's plan is the page's, and would have to be the core's first.
- The guard at the yokes (GJ5): told to the integrating session; the guard's lane has it.
- The Earth's picture of the boom inside the wheel (GJ6): the cloud, the flash, the shells; the boom lane's files, and a frame of their own for them.
- The ghost of somebody else: a lap is 9 kB of text, and could be pasted.
- On a phone both are flown by the tests' hands put on the page's own, and fit (J29); no thumb has flown either.
