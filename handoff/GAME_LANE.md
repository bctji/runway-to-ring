# The game: notes of the lane that makes it

Branch `lane/game`, begun from `integration/wip` on 2026-12-24. The brief is `THE_GAME.md`. Kept so that another machine can carry on.

## Where it stands

- **Nerve** (`core/nerve.*`, `orbit_nerve.h`): the score of flying near and fast, fifteen acts, a chain, broken by the guard. Beside the craft: `web/src/game-view.js`; its voice, `game-sound.js`.
- **The log** (`core/job.*`, `orbit_job.h`; `web/data/jobs.json`): jobs 1, 2, 3, 7, 8 and 11, each a few rows of numbers, its keys and its words. The dispatcher's voice in words: `game-radio.js`. The book: `game-log-page.js`; a job flown and its ending: `game-log.js`; what is seen again behind it: `game-reel.js`.
- **The title** has three ways: the log (Enter: the first job at once), free flight (`\`), the tour (0). The menu's pages: the log, free flight, the challenges; `C` turns them.
- **Dallas** as one flies through it: `web/src/earth-town.js`.
- **Next:** 10 (its stones are a part of the core still to be written); 9 and 12 want the deep air (lane/ring-air), 4 and 6 the hover (lane/thrust-vectoring), 5 the storm (lane/ocean); 13 last. The hut's place in 3 is mine until lane/mountains has built one (asked at 22:49).

## In hand (2026-12-25, 00:52)

- **Handed over and in**: d102252b, as integration/wip 644e188.
- **Job 10, Stones: the core holds** (`core/stones.*`, `orbit_stones.h`, `test/test_stones.cpp`, six tests): lumps of snow drift to the port, the drive's plume pushes them, and braking at one, bells first, blows it off. The page's part is written and
  not hooked up (`web/src/stones-shape.js`, `game-stones.js`). Next: `game-jobs.js` (the asking `stones: ['clear']`, `oc_stones` as the job begins), `game-log.js` (the stones drawn, the mark on the next, `stoneHint` under the line), the row in `jobs.json`, a
  made-up pilot in `game.test.mjs`. Asked for by 4 (the nose at the next stone), = and 3 (the bells to it), which `stonesAim` gives these holds while there are stones.
- **Job 6, Twenty Seconds, flies** on the hover (thrust-vectoring's d30c143f) and the ocean's nine (60e17baf): merged below as wip, for the hover is not handed over yet.

## In hand (2026-12-25, later: lane/twenty-seconds, another session's)

- **Twenty Seconds made whole**: flown by a stranger's hand in its tests (`player.mjs`, `hoverer`), 200 s to the wave, a line for when to ask for the hover, for the hover holding, and for a deck that
  lies behind; the nine wait until 13 s before the crest (`OC_RIG_LAST_S`); the eye turns to the wave when all are in.
- **Stones flies** (`?job=stones`): the asking, `oc_stones` as the job begins (`beginJob`), the stones drawn, the mark on the next, `stoneHint` under the line, two pilots in `game.test.mjs`. Seed 4, because
  both pilots do it; of twelve seeds the core's way does four from where the port's start point puts the craft (4, 7, 8, 9).
- **Stones is not fair to a slow hand yet.** By the line alone, on its own seed: done with the keys up to 0.2 s late (3:05, 4:39, 2:54), lost at 0.3, a wreck on the first stone at 0.4 (24 s): the speed the line
  asks for (`comeAt`, the test's) leaves the thirteen seconds of turning about no slack, and a slower pass blows the stone too little (tried: 0.75 and 0.8 of it, and the stop called 0.3 and 0.7 s sooner: none done). It
  wants the core's own numbers looked at together (how fast the craft turns about, DRIFT, CONE), which is more than a hint can mend.
- **Next for Stones**: a hint that knows how far the craft slides past a stone and says so (it comes in again, and a pass that misses costs twenty seconds); the guard, which knows nothing of stones and
  stops the craft short of the hub in the middle of a pass at the third; a stone seen from further off than a speck (a glint, or the mark's ring growing).

## In hand (2026-12-25, later still: lane/twenty-first-minute, another session's)

A stranger ranked Twenty Seconds eleventh of fourteen, "best idea, worst first minute", and stopped at its second failed approach. Flown cold on the built page by the line alone:
6 at 1.07 km as told; 7.5 g to the right; holding after 55 s, 1.07 km off on the shore side, 92 m up, nose away, nothing but sea in the picture; "the deck is behind you: Q or E" lets go with
the deck still 100 degrees off the nose; W held then flies past it at 40 m/s, never nearer than 674 m.

- **Causes.** The hover turns the way the craft already banks (`hover.cpp`, "as it banks already"): level, that is to the right, and from this start to the shore side, with the quarters and
  the 93 m derrick between the craft and the deck (the stranger's NO NEARER at 92 m). Nothing said which way the deck was. Nothing taught the ring: W let go over the deck stands 200 m past it.
  The guard had no part in it.
- **Chosen.** The start, the run-in and the hover are as they were. Once the hover holds, the page's foot turns the nose to the deck and keeps it there (`noseHand`: until the pilot's own is on
  the pedals, or within 120 m); the line names one key at a time by the ring (`standOf`, `STAND_LINES`); the eye is lifted behind the craft so that the ring is seen before it (from a side it was clearer of the hull, and W went aslant) (`standEyeOf`). Flying there
  is the pilot's, and the marks are what they were.
- **Tried and dropped.** A start nearer and slower: a new start point in the core, and a hundred seconds of waiting for the wave, whose hour the job's tests hold. A ring before the key showing
  where the stop would end: a twenty-second flight on a copy several times a second. The craft flown over the deck for the pilot: nothing left of the hover to learn. "6 once you are past it",
  for one who is too near: at 48 m the guard pulls up over the platform first, and the hover asked for in that climb stands 900 m up.
- **The band that loses it.** Asked for 290 to 350 m before the platform at 200 m/s the hover stands up at once and holds 690 to 960 m over the deck, and 8 m/s down is too slow from there
  (GHV2; measured every 50 m from 150 to 1000). Nearer the guard has it first and it stands 130 to 310 m up, which is still in time. From 385 m out it stands 91 m up. The line says too near
  from 380 m. A hand 0.4 s late that asks at "500 m" asks in that band.
- **Small ones.** A thing one may counts from a stage of its own (`once`; `core/job.cpp`, `early`); an arrow at the picture's edge is kept off the readouts, the top line and the radio
  (`hud.js`, `clearOfPanels`); HEIGHT among the readouts is the hover's measure while the hover has the craft (92 beside 102 were the centre of mass over the still sea and the wheels over a
  sea drawn down before the wave); what is seen again of a craft that stood in the air is seen from behind its wing and above, not from under its way (`game-reel.js`, `STANDS`).
- **More small ones.** A job or a start point the address names and the page does not know (`?job=milk-run`) was said as the page started and gone before a picture was seen: it is said
  for six seconds of the flight from the first picture (`notice`, `game-log.js`). Lost with some aboard, the last word is not that all nine are in the boat (`goneWith`). On the deck the eye
  stays lifted (the chase's, behind a craft that came from the shore, is behind the quarters' roof). The eye that sees the wave come stood 3 m from the quarters' corner, the wall in a third of
  the picture and the craft behind its edge: now 34 m shoreward, 56 aside and 14 over, looking 36 degrees across the wave's way (`WAVE_EYE`).
- **Found by flying the last build on the page, and mended.** A craft that came from the shore and stood 10 m shoreward of the deck's middle went down to 12 m and no lower (its tail at the
  quarters' wall), and the line said "down" until the lifeboat went: the mark is 6 m seaward of the middle now, "over it" is 9 m and the ring "on it" 7, and stopped by something over the mark the
  line names the key toward it. A hand with no lag at all waited for ever where the ring was on the mark and the craft, a little off its ring, was not yet over it: over is wider than on. One
  who held = as told was 480 m up at the crest and saw nothing of it: the line says 120 m over the deck is enough. The test's older "stranger" set down by the deck's middle and was stopped
  by the same wall once its nose pointed the new way: it makes for the mark.
- **Phone.** The job's thumb lines stand in one row of a phone on its side (64 letters with the wave's time); what the radio says stood across the readouts there, and stands beside them.
  The picture itself is crowded there by the buttons, which is the page's.
- **Not mended.** The platform in the Sun's glare at the start: the Sun stands some 14 degrees right of the course and 10 up at that hour, its glitter beside the platform; another hour does not
  take it out of the picture before noon, and the wave's light is tuned to this one. A beacon on the derrick, or the flare lit, would find it (the sea's lane). The line's "= up, and over it"
  comes and goes each second while the craft climbs past what stopped it.

### Where lane/twenty-first-minute stopped (2026-12-25, 09:40 UTC, on the integrating session's word)

- **Done, and whole at c03deee5 and after:** everything above. Run on it: `game.test.mjs` 45 of 45, `hud` 9, `hover` 7, `scenes` 9; `test_job` natively and as WebAssembly; the page's files
  `game-page` 4 of 4, `front-page` 3 of 3, `page` 1 of 1, `look-page` 4 of 4, `ring-jobs-page` 2 of 2. Not run: `speed-page`, and the rest of the page's files.
- **Tried last, and thrown away, not committed:** what stopped the craft short said for 2.5 s after it holds no more, against the flicker of "= up, and over it" (`stoodOff`, a few lines beside
  `noseHand`). The hand 0.8 s late that asks at 1000 m then holds = too long, and has the nine in 38 s before the crest where it had 59. A shorter time, or said only while the craft does not climb, is next.
- **Next, in this order:** the flicker; a test on the page of the notice for a wrong `?job=` or `?scene=` (it was looked at with `tools/play.mjs`, and no test holds it); the hover's turn side,
  which for a level craft is the sign of a roll of nothing (`hover.cpp`, "as it banks already"): toward the side of the platform the deck is on would stand it seaward every time, the hover's lane;
  asked 290 to 350 m out the hover stands 700 to 960 m up and the job is lost (GHV2: the line says too near from 380 m, and no more can be done outside the hover); the glare at the start
  (the flare lit, or a lamp on the derrick: the sea's lane); the radio's place on a phone seen in a picture (it was measured: 338 to 652 px beside readouts that end at 290).
- **scenes.js** is touched by one commit (305ee643): the words for a start point the page does not know go through the log's `notice` and not straight to `ctx.say`, three lines in `init`.

## What was decided, and why

- **What a chain is worth is points times the number of different acts**, and not times the acts: so the way to more is to do something else next, and not the same again. Another wall is as good as new, for a street is a run of walls; the same one again is worth half, for else one flies round one tower.
- **It melts, and slower near something or in a hard pull low down**: whoever comes straight round for another pass still has it. Whoever dawdles has it banked, which is no punishment.
- **Nerve runs dry with nothing done**: straight down one long wall for a minute is not worth a minute.
- **The guard's save is the only loss there is**, so it is told as that: CHAIN LOST, what is gone struck out, and under it that the guard saved you. (It said SAVED, in green: a stranger read the number as kept.)
- **A job is not over in the middle of something.** First Light used to end 460 m from the middle of Dallas, in its best second.
- **The street begins at the town's edge.** Nine seconds of run-in was what ended one stranger's evening at it.
- **With the wheels down the ground is not near**: a landing is not nerve. With them up it is.
- **Jobs are judged in the core and written outside it.** The core knows seventeen things that can be asked; a job is which of them, in what order, how much. So the same judge can be asked by the Unreal package.
- **A frame and not a place** where a job wants a wall passed: three places by one tower could be had by circling wide.
- **Again is Backspace at any moment, and Enter at the end**, at the job's start with no words. Everything else on the end's card is behind the arrows, and a hand still on the stick chooses nothing.
- **The ending is the tape.** The core stands still under it, so that the flight can be flown on from there.
- **The buttons go while keys fly** and the mouse rests (3.5 s); the numbers stay.

## Traps paid for

- The throttle's lever stays where a key has put it: a hint that says = for "go" has the drive burn until somebody says X. So the stones' hint begins with every key to press, X among them.
- The port's start point is in the cockpit, to dock by. From there a stone the bells are turned to is behind the pilot. A job may name its view (`view` in `jobs.json`).
- A feature's `pose` is called whether a job is on or not: `this.job` is null there.

- A feature's own property must not be named like a hook (`over`, `under`, `status`...): the page calls it.
- `game` stands before `log`, and both before `scenes`, in `features.js`: the log begins jobs with nerve on, and has Backspace before the start points do.
- While the reel runs, `core.read` is the tape's: a test that waits on the core waits for ever.
- Two acts can end in one step: the readouts keep the last four.
- Free hands' drive keeps the speed up while the lever is open however little: only shut (X) does the craft slow down.
- Hundreds of kilometres from the runway the site frame's up is not the place's: a place 900 m high is 120 m off its own foot in the Range.
- After the guard's save, with the throttle near the weight, free hands stand the craft on its tail and climb on; pushing forward does not get it out, full power does.

## Looking at it

`?job=first-light`, `between-appointments`, `the-milk-run`, `house-call`, `knock-gently`, `the-quiet-one`; or `?scene=streets` for free flight between the towers. Hands off, `streets` flies through four gaps by itself: nerve has something to show within ten seconds.
Stills of a chain, a save, a bank and an ending: `node web/tools/game-shots.mjs`. Made-up pilots for them all are in `web/test/game.test.mjs`, a person's hand (late, coarse) in `web/test/player.mjs`.

## Files of others touched

`core/skyline.*` (`passing`, `reaches`, `blockAt`, `outOfTown`, `townWide`), `core/internal.h`, `core/orbit_core.cpp` (the hooks, the readouts, the hash), `web/index.html` (the title's words and ways, `body.alone`), `web/src/features.js` (the order), `input.js` (two rows of the help),
`boom-view.js` (what a boom may not hush), the Unreal bridge's lists of start points and readouts, `INVARIANTS.md` L7 and `look-page.test.mjs` with it.
