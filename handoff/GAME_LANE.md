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
