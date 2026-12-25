# The known reds: what each was, and what was done

A lane of 25 December 2026, on the line at 33fbd1bb. Its job: three tests had been red or shaky for so long that every round's
report said "as before". For each, find out whether the test or the thing is at fault, and cure it.

## 1. `web/test/earth-half.test.mjs`: the test

The Earth worked out at half the size (the low tier's) against the Earth worked out in full, on the climb: 10.0 % of the pixels
more than 8 levels apart, where 9 % was allowed.

Looked at, as pictures (the full one, the half one, their difference): nothing at the horizon, the limb, the Sun or the join of
the two. What differs is the edges of clouds and of fields, thickest where the clouds are foreshortened toward the horizon.
Measured in the same view: the full picture itself, brought to half its size (each 2 by 2 pixels to their mean) and back up,
is more than 8 levels from the full picture at 11.0 % of the pixels. The Earth from half the size is no worse than the most a
picture of half the size can carry. Moved by one pixel any way it is worse (11.4 to 16.6 %): nothing is misplaced. The 9 % was
"as measured" once, under a sky with fewer and larger clouds.

So the test now asks what a person would: can it be told from the full picture shown at half the size? Over 8 levels and the
mean may not exceed the full picture halved, measured in the view (and 0.5 points, 0.25 levels, for two roundings). The bounds
over 4 by 4 blocks, where softness goes and a bias or a missing thing stays, are kept, and so are the lean and the share worked
out in full.

Found beside it: the fourth case (high, orbit) had been comparing a picture with itself. At high the shaders for half the size
are made as it flies (`earth.later()`), `halfReady()` was false when the test asked, and the Earth was drawn in full both
times: 0.00 %. The test now takes the wait away for its own pictures and holds that each case was drawn at half.

Not looked into, and worth somebody's hour: the pass at half the size takes one sample a texel, not the mean of four, so thin
cloud a pixel tall near the horizon may shimmer as the craft moves. A still does not show it.

## 2. `free.not_set_down_spinning`, as WebAssembly: the test

18 on their wheels as WebAssembly, 22 natively, more than 20 asked. Not the law and not the arithmetic: the two builds flew
different tries. `at(d(45, 110), 0.6, d(15, 26))` makes two draws among one call's arguments, and C++ leaves their order to
the compiler: GCC drew the height first, Emscripten's clang the speed. Try 0 began 20.87 m up in one and 22.92 m in the other.
Drawn one at a time, in the order the native build had, both give 22.

**The same was in 42 more calls in nine test files** (`test_free`, `test_guard`, `test_hover`, `test_rig`,
`test_range`, `test_sea`, `test_skyline`, `test_tv`, `test_ring_guard`): wherever two draws stood among one call's arguments,
or either side of one operator between vectors. In each the WebAssembly build had been flying other tries than the native one,
and "green in both" meant two samples, not one flight in two arithmetics. They are drawn one at a time now, last argument
first (the native order: the native printouts are the same to the letter, which is how each was checked). Section 4 has what
that turned up.

Left alone, and said here: `core/ring_wind.cpp` lines 60, 62 and 90 and `core/wind.cpp` line 139 have two draws either side
of a `*` or a `/` between numbers. Both compilers take those left to right today, and the flights agree; nothing promises it.

## 3. `web/test/play-tool.test.mjs`: the tool

`tools/play.mjs` began its clock wherever the wall's stood when the page came up: a number of milliseconds with a fraction.
Adding 20 ms to it is exact until the number passes a power of two (16.4 s, 32.8 s, 65.5 s after the browser began); the frame
across it is 20 ms less the last bit, the page, which flies whole steps of what it is owed, flies none in it, and stays one
behind. Whether twelve frames straddle that moment is how fast the machine is that day.

Now: a frame is one step of the flight, 20 ms, counted in whole milliseconds from a whole one (fifty frames a second, where it
was sixty of 16.67 ms); what the page was owed of the wall's time is let go when the clock is taken; a picture's frame takes
no time; and a frame the page stands waiting in (its shaders after a start at another place, a part being made: these go by
the wall) is given again and not counted. `main.js` counts those in `state.stood`. Pictures and films taken with it are the
same twice. Pictures taken with the old tool were sixty frames to the second: a film re-taken will differ in the frames between
steps, not in the flight.

Others looked at for the same: `game-page.test.mjs`, `ring-jobs-page.test.mjs` (clock from 0), `tools/reel.mjs` (0),
`web/tools/boom-film.mjs` (1000): each begins at a fixed number, and is the same twice.

## 4. What the dice turned up, and what was run

Each of the nine programs' whole printouts, natively, before and after the reordering: the same to the letter (`test_free`,
`test_guard`, `test_hover`, `test_rig`, `test_sea`, `test_skyline`, `test_tv`) or the same but for clock times (`test_range`,
`test_ring_guard`). As WebAssembly against native, after it: `test_free`, `test_rig`, `test_sea` agree in every line (numbers to
a part in a hundred); `test_guard`, `test_skyline`, `test_tv` differ in one line each, a hash; `test_ring_guard` in one, past
what was compared; `test_hover` in five, by 0.1 m; `test_range` only in the time a step took. Before it, `test_free` differed in
four lines that told of other flights (392 against 397 down on their wheels off the runway; the guard's hardest 3.1 against
6.0 m/s) and `test_hover` in nine. No test of the nine fails in either build after it, none failed natively before, and none
as WebAssembly of the five run to their end before (`free`, `guard`, `hover`, `range`, `rig`): nothing had been hiding behind
the other sample, this time.

Long flights do differ between the two builds past the printed digits with no dice in them (the autoland's "none wrong by more
than 2.10 m" is 1.99 as WebAssembly; the way home comes down 314 m past the threshold in one and 315 in the other). That is
arithmetic, and the README says so.

How it was looked for (a scan of every `.cpp` for a call with a draw in more than one argument, and for two draws either
side of an operator): by a script not kept. The rule is in the README, by the line on the two builds.

The page's files run after cures 1 and 3, one at a time: `earth-air`, `earth-band`, `earth-country`, `earth-half`, `earth-map`,
`earth-page`, `earth-standing`, `earth-weather`, `adapt`, `adapt-page`, `look`, `look-page`, `page`, `play`, `play-tool`: 87
tests, none red.

`ctest` whole on the lane's head: natively 694 of 695 (`unreal.package`, which refuses because `Ideas/3-the-recovery.md`
quotes `WAYS[]` as it was: the guard's lane has it); as WebAssembly 595 of 595. `orbit_run 10 760` ends `hash 7b2cae00` and
`orbit_fingerprint` prints what it printed on 33fbd1bb: no line of the core was touched.
