# Stones (job 10) made fair: the lane's notes (2026-12-25)

The brief: Stones went onto the page and was not fair to a slow hand. Make it a job that an ordinary hand finishes on the second or third try and wants to fly again, without
making it nothing. `core/stones.cpp`, `orbit_stones.h`, `web/src/stones-shape.js`, `game-stones.js` and `web/tools/stones-fair.mjs` are this lane's.

## What is measured, and how

`node web/tools/stones-fair.mjs` flies the job by a hand that does only what stands under the job's line (`stoneHint`'s keys, whole keys; hands off where the line begins with
none), looks at the screen every `looks` seconds and presses `lag` seconds after it has looked: over six lags, four ways of looking, the job's own lot (seed 4) and twenty others.
B done beautifully, W done well, D done, L lost (a stone at the port), X a wreck, T out of time (ten minutes). `--why` prints one flight line by line.

Before (the line at 33fbd1bb): 28 of 504 done, 373 wrecked.

    looks lag    4  1  2  3  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21   of 21: done, lost, wrecked
    0.10  0.1    L  L  L  L  D  D  L  L  L  L  L  L  L  L  D  L  D  L  L  L  L   4, 17, 0
    0.10  0.2    L  T  L  L  L  L  L  L  L  D  L  L  D  L  L  L  L  X  D  L  D   4, 16, 1
    0.10  0.3    L  T  L  L  D  X  L  L  D  L  L  L  X  D  L  X  L  X  D  L  L   4, 13, 4
    0.10  0.4    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  L  X  X  L   0, 2, 19
    0.10  0.5    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    0.10  0.6    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    0.25  0.1    L  D  L  D  L  L  L  D  D  L  L  D  D  L  L  L  D  L  L  L  D   8, 13, 0
    0.25  0.2    X  L  X  L  L  L  T  L  D  L  D  L  X  L  L  X  D  L  L  L  X   3, 13, 5
    0.25  0.3    X  X  L  X  L  X  X  X  X  X  T  L  X  X  X  X  X  L  X  X  L   0, 6, 15
    0.25  0.4    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  L   0, 1, 20
    0.25  0.5    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    0.25  0.6    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    0.50  0.1    X  X  L  L  D  X  X  X  D  X  L  W  L  L  X  X  X  L  L  X  L   3, 8, 10
    0.50  0.2    X  X  L  X  D  X  X  X  X  L  L  L  X  L  X  X  X  X  L  X  X   1, 6, 14
    0.50  0.3    X  X  X  X  X  X  X  X  X  X  L  X  X  X  L  X  X  X  L  X  X   0, 3, 18
    0.50  0.4    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    0.50  0.5    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    0.50  0.6    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    1.00  0.1    X  X  X  X  X  X  X  X  X  L  D  X  X  L  X  X  X  X  X  X  X   1, 2, 18
    1.00  0.2    X  X  X  X  X  X  X  X  X  L  X  X  X  X  L  X  X  X  X  X  X   0, 2, 19
    1.00  0.3    X  X  X  X  X  X  X  X  X  L  X  X  X  X  X  X  X  X  X  X  X   0, 1, 20
    1.00  0.4    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    1.00  0.5    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    1.00  0.6    X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X  X   0, 0, 21
    L 99, D 27, T 4, X 373, W 1

After: 439 of 504 done, 28 wrecked, 24 of them by a hand that looks once a second and is 0.4 s late or more on top of that.

    looks lag    4  1  2  3  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21   of 21: done, lost, wrecked
    0.10  0.1    W  W  W  W  W  W  W  W  W  W  B  W  W  W  W  W  B  W  W  B  W   21, 0, 0
    0.10  0.2    W  W  W  W  B  W  W  W  B  W  W  B  W  W  B  L  W  B  W  W  B   20, 1, 0
    0.10  0.3    W  B  W  W  B  B  B  B  W  B  B  B  B  W  W  D  B  B  B  B  B   21, 0, 0
    0.10  0.4    W  B  W  L  W  W  W  W  L  B  W  W  B  W  W  W  W  B  W  D  B   19, 2, 0
    0.10  0.5    W  W  W  W  B  D  W  W  L  D  W  W  D  W  L  W  W  L  W  D  B   18, 3, 0
    0.10  0.6    W  W  L  W  B  W  W  D  D  W  D  W  D  D  D  D  D  L  W  L  B   18, 3, 0
    0.25  0.1    B  B  B  W  W  B  W  W  W  B  B  B  W  B  B  W  W  W  W  W  B   21, 0, 0
    0.25  0.2    B  B  W  W  W  B  L  W  B  W  B  W  W  B  B  W  B  W  B  B  W   20, 1, 0
    0.25  0.3    B  D  B  W  W  B  L  W  L  W  W  D  B  W  L  B  L  B  D  B  B   17, 4, 0
    0.25  0.4    W  D  D  D  B  W  L  W  D  L  X  W  L  W  L  W  L  B  W  L  W   14, 6, 1
    0.25  0.5    W  W  W  W  W  W  D  W  W  W  W  W  D  D  W  D  W  L  W  D  B   20, 1, 0
    0.25  0.6    D  D  D  W  B  D  W  W  D  W  D  W  W  D  D  D  D  D  W  D  B   21, 0, 0
    0.50  0.1    W  W  W  W  D  B  D  B  W  B  B  B  W  B  L  W  B  B  W  L  W   19, 2, 0
    0.50  0.2    W  D  B  X  B  B  D  W  B  W  B  B  W  W  W  W  W  B  W  W  W   20, 0, 1
    0.50  0.3    W  W  W  W  B  W  D  W  W  W  W  W  W  B  W  W  W  W  W  D  B   21, 0, 0
    0.50  0.4    B  W  D  B  W  W  W  W  W  W  W  W  W  W  W  W  W  W  W  L  W   20, 1, 0
    0.50  0.5    D  D  D  D  B  D  W  D  W  D  D  W  W  W  D  D  D  L  W  W  W   20, 1, 0
    0.50  0.6    D  D  D  W  W  D  L  L  L  L  D  W  D  D  D  D  D  D  L  D  D   16, 5, 0
    1.00  0.1    B  W  W  W  B  D  D  D  B  D  B  B  W  B  L  B  W  B  D  B  L   19, 2, 0
    1.00  0.2    W  B  D  D  D  D  D  W  D  D  B  D  D  B  L  B  W  B  D  B  W   20, 1, 0
    1.00  0.3    B  B  X  W  B  D  W  W  W  D  W  B  D  X  D  B  D  B  D  W  D   19, 0, 2
    1.00  0.4    W  X  L  D  D  D  D  D  D  D  D  B  D  W  X  D  D  D  D  W  D   18, 1, 2
    1.00  0.5    B  X  X  X  L  D  X  D  X  X  X  D  X  D  D  D  X  X  D  D  L   9, 2, 10
    1.00  0.6    X  X  X  X  L  D  X  D  D  X  D  X  X  D  X  X  D  D  X  D  X   8, 1, 12
    W 209, B 109, L 37, D 121, X 28

The job's own lot is the first column: done in 23 of the 24 rows, and in none of them a wreck at the first stone. Read a row as a kind of hand and not as a number: the flight is
the same each time, and a neighbouring row differs by chance as much as by lateness (a pass that slides by costs forty seconds, and whether it does hangs on tenths).

## Why it was touchy (the physics)

- **The drive is coarse.** 706 kN on 35 t is 20 m/s2. A key 0.4 s late is 8 m/s; at 38 m/s, the speed the old line came in at, it is 15 m of the way to a stone.
- **The plume thins as the square of the distance** (`share = (CONE + 1) / 2 * r2 / d2`, 150 / d2 for a stone of 5 m), and the craft is next to the stone only for the last second of
  its stop. A stop that ends `d0` from the stone's middle gives it about `(T / M) * K * d0^-1.5`: enough to turn an 84 t stone (160 kg/m3) only from under some 28 m, and the
  craft touches at 12. So the stop had to end in a window 16 m long, come at 38 m/s: 0.4 s, with the drive's own 0.27 s of lag inside it. That is the whole of "a metre nearer
  blows twice as hard": not the law's steepness (a metre is 6 %) but a window no wider than a hand is late.
- **The way in had no slack.** `comeAt` gave 36 m/s from 640 m; the turn about takes 12.6 s, 450 m of that. Shut 0.4 s late the craft came at 47, and was at the stone before its bells
  were (the wreck after 24 s, on every lot).
- **The hold aimed for a burn it did not get.** OC_SAS_TARGET leaned the nose against what the craft slid past the stone by as if 40 m/s were always to be gained. After the first
  stone a hand leaves at 10 to 20 m/s (the shut after the stop, late), the next burn was a second long, and the craft slid by the next stone at 60 to 200 m with its bells 50 degrees
  off it: braked, and blew at nothing. It looked like something stopping the craft short (see the guard, below).
- **Three faults in the line itself**: the next stone becoming another while the drive was still on read as a stop begun at the new one ("keep it on", and the craft a kilometre off);
  "go" went on with the nose 40 degrees off its mark; and "keep it on past the stop" ran to 34 m/s away, from where the next way in began sideways.

## The two builds' difference was the dice, and nothing else

"Six lots of ten natively and four as WebAssembly, for a stop a metre nearer blows twice as hard" was not the law. `oc_stones` drew two dice in one sum
(`e1 * (dice(h) - 0.5) + e2 * (dice(h) - 0.5)`), C++ leaves the order of that open, GCC drew e2's first and Emscripten's clang e1's: for one seed the two builds laid two lots,
each stone up to some tens of metres elsewhere. Drawn one at a time (e2's first, so that the native lots are the ones flown), `test_stones` prints the same in both builds to
the last digit it prints: every lot's time, propellant and the three misses. The page flies WebAssembly, so its lots are other lots than they were, the job's own (seed 4) too.
The two tables above were flown on the lots clang laid. On the lots as they are now, eight rows flown again (looks 0.25 and 0.5 s, 0.2 to 0.5 s late): 150 of 168 done, 18 lost,
none wrecked, the job's own lot done in all eight (0.4 s late at half-second looks: beautifully, 174 s). The whole table has not been flown again: `node web/tools/stones-fair.mjs`
does it in five minutes.

## What was changed, and why that

1. **The hold's aim (core).** OC_SAS_TARGET among stones holds the nose the way the drive has to push for the craft to come at the next stone at the speed the way left allows and
   slide past it by nothing: `lacks()`, `comeAt()` in `stones.cpp`. New readouts say it: OC_STONES_COME, OC_STONES_LACKS, and how far the nose is from where either hold has it
   (OC_STONES_NOSE_OFF, OC_STONES_BELLS_OFF). This is what took the slides out; no other flight has stones, and the fingerprint is the same to the byte.
2. **The way in has slack (core, `comeAt`).** (range - 90) / 22, 40 at the most: time to turn about and half as much again.
3. **The stones (core).** DRIFT 2.2 to 1.5 m/s, SNOW 160 to 60 kg/m3. Slower, they are met 400 m out and not 650, stand 600 m apart and not 900, and every error of a hand is
   smaller by that; and what has to be blown out of one is 1.5 m/s and not 2.2. Lighter (a house of hoar weighs what the craft does), a stop 40 m off moves one, so that the window is
   some 12 to 60 m by the same reckoning, and not 12 to 28. Chosen over a plume that thins more gently (which would not be a plume) and over a narrower cone (which makes the aim the touchy thing instead).
   Measured on the half table (126 tries) with the mended line: the law as it was, 98 done and none wrecked; DRIFT alone 113; SNOW alone 113; both 123.
4. **The line (page, `stoneHint`).** Every call to press comes early by what a hand is late (HAND, 0.35 s) besides the drive's lag; the stop is called for 22 m off and 0.4 s of the
   way in more; "go" only with the nose where its hold has it; the drive shut as the craft stops once the stone is off; where the craft comes faster than its bells come round, the
   drive as soon as it brakes at all; and at rest beside a stone (within 110 m) no way in again, for which there is no room: the bells to it, and blown at from there.

What was not done: the turn about done for the player. It is the job ("turn your bells to it"), and with slack it is no longer what breaks a slow hand.

## The guard

The lane before wrote that the guard "stopped a pass short of the hub at the third stone". In `stones-fair.mjs --why` (it prints when the guard takes the craft, what it is doing
and what it keeps it from) the guard did not take the craft in any pass looked at with the mended aim: what stopped passes short was the slide described above. It did take it once
in a flight with the old aim, 239 s in: `ring_guard.cpp`'s OC_GUARD_DO_BRAKE, kept off OC_DOCK_HIT_HUB, with a stone that many bad passes had let come to 200 m from the hub. That
is the Ring's guard doing what it says. It knows nothing of stones still (a stone is not in its look ahead, so it will neither save the craft from one nor mind one), which is right
for this job: a stone is what the job is about. Not this lane's file, and nothing asked of its lane.

## What holds it

- `test/test_stones.cpp`: `the_holds_point_by_the_next` (sliding by at 9 m/s, the nose is held where the drive leaves the craft on its way in, sliding by at under 1.2 m/s);
  `three_blown_away_by_braking`: twenty lots of three, all twenty in both arithmetics (natively the longest 151 s, as WebAssembly 154 s). It was six and four of ten.
- `web/test/game.test.mjs`: the line's cases; "Stones is fair to a slow hand" (thirty tries: its own lot and four others, looked at two and four times a second, 0.3 to 0.5 s late:
  no wreck, the first stone off within a minute and a half in every one, 26 done at the least; and not beautifully every time); the job's own player, a practised hand by the
  readouts: beautifully, in 1:36 with 4.2 t.

## Looked at (the built page, flown by real keys from the line alone, 0.3 s late)

`?job=stones` at 1280 x 720, `q=high` and `q=low`, and in a phone's shape on its side: at the start, with each stone far, coming and being braked at, and the end's card. By the
line alone the page's flight is the tool's: done well, in 4:17, with 3.5 t.

- From the line and the hint alone a stranger knows what to press: every line that wants a key begins with it, and the others say wait. Between two stones the hint changes
  four times in a second and a half (shut, the bells, the nose, the bells), as the leaving of one stone is read as a way in to the next. It settles, and it is still a flicker.
- **The eye that looks back** had the stone behind the tail's fins at a stop forty metres off (it was made for stops at fourteen): `STONE_EYE` is 16 m aside and 9 m above now
  (`game-reel.js`, the game lane's file: a commit of its own).
- **The mark** stood on the stone, ring and words: its ring goes round a thing of a size now (`ringOf`; `SkyMark.show`'s fourth argument, `game-mark.js`, the same commit), so
  that a stone has it about it from where it is more than a speck.
- The snow shows as specks about the stone and the plume's blue on it, at both tiers; at `q=low` the stone has fewer corners and reads the same.
- On the phone the line and the thumb's hint fit their box at 664 x 390; "HOLD: the Ring: the nose at the next stone" has a colon too many for a first reading.

## Where it stands, and what is next

- The marks are as they were (three minutes, 3.4 t): a practised hand has both; a slow one has one of them or neither.
- A prompt hand that follows the line to the letter is slower than a late one (four minutes and more on the job's own lot, done well): the calls are early for it, so it comes in slower and
  blows less each pass. The line cannot know whose hand it is. A line that learns from the last burn how late this hand was would mend it.
- A hand that looks once a second and is half a second late on top is still wrecked on half the lots. A phone's thumb may be that hand: THR as a slider is finer than Z and X, and
  nobody has measured it.
- A stone is a speck until 200 m: a glint, or the mark's ring growing, is still wanted (GAME_LANE.md).
