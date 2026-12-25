# CONTINUE: the ring-scenery lane (master copy in the scratchpad; the pushed one is flight/orbit/handoff/LANE_RING_SCENERY.md)

Read this first after a break; then `git log --oneline -15`, `git status`, `git fetch origin`, ReadNotifications until none remain.
Updated 2026-12-24 01:15 UTC.

## The task in short
Branch `lane/ring-scenery`, repo a32x-cbt, everything in flight/orbit. One lane of a parallel push on Runway to Ring. The integrating
session is session_01E4nrb6dFnatXPkspSD5nCm (report with the send_message tool, under 300 words: branch and head, what works with
measured numbers, what does not, files touched outside the lane, what is next). Nobody watches: decide, do not ask. Aim: the open Ring
(`ctx.core.ringAir.open`; the page opens on it now) as "the picture that sells the whole thing", judged as an art director, by looking.
Mine: web/src/ring.js, ring-*.js but ring-air.js and ring-deck*.js, and paint.js. The flight deck is lane flight-deck's
(session_01E4nrbATKNBmwwGquDLXvwL): no more changes there. ring-ground (session_01E4nrb7GX99GQTfLy2YDb4D) has walk-world.js and
ground-*.js; it has the falls within 130 m, and reads ring-wood.js. Others: main.js core.js features.js CMake (integrator), craft*.js
glow.js fx*.js pipeline.js quality.js (craft-fx). Touch others' files small, and list it.
Binding rules: deterministic from readouts and seeds; `build/orbit_run 10 760` ends 7b2cae00; a test with each promise, shown able to
fail; nothing ported, no third-party file; MIT only; one HTML page from file://; original design, nothing recognisable from a film or
game; no personal names, e-mails, AI model names in files; say "the owner"; low no slower, medium and high up to about a third more;
nothing outside the deck over 25 m; the air's formula typed nowhere (airTable). The roofed world draws as before. Above 50 m there is no
air: nothing grows there but behind glass.
Git: commit early, push every time, "wip:" where unfinished, NO pull request, no screenshots in git, never rewrite pushed history.
The user asked (2026-12-23): keep this file current and durable, re-read it after a compaction, and go on at the highest quality.

## What the integrating session wants most, in order (23:25 and 21:56 UTC)
1. The Ring from 25 km to 3 km: DONE (98f25b7): outer faces bronze and glass, the valley shining through; 72 rim lamps and a running flash.
2. The walls and the water from the glide path, 200 to 60 m: DONE bar what the third cold review finds.
3. The cost at high against 8acf1c7: being measured (scratchpad shots/table3.txt, tab3.py prints it).
4. INVARIANTS GS1 corrected: DONE.

## State (newest first)
- "fix: quieter blinds, clumps ...": on top of the merge of integration/wip dfc5450 and lane/flight-deck 961a46a (197217a), which I made so
  that nobody else has to settle our files: their deck in, my ring-deck.js and ring-yard*.js out, FEATURES with guard and deckView.
- 2b2ed04: blocks with real reveals, arcades, gardens between storeys; climbers behind glass; terraces under curtains; mist that drifts.
- 1bf6184: ring-wood.js: every tree from the plan alone, 64 m at a time, the same at every tier (told to ring-ground: final).
- 98f25b7: the far view; ring-thin.js (girders thinner than a pixel fade); test ring-far.test.mjs.
- 2150156 was the last head to pass the whole gate (23:05). Everything since has passed the Ring's own tests only.

## To do
1. The third cold review (36 pictures in scratchpad shots/r3, a subagent, asked 01:05): fix what it finds, look again.
2. The timing's figures into README's cost table ("What it costs, against ..."), which still holds the old ones.
3. gate.sh on the head: native and WebAssembly ctest, every page test one file at a time. Then the second handover report.
4. Later: the hub's fins and spoke stubs are plain; trams are boxes; houses have no gardens of their own from the air.

## Tools (scratchpad; copies in .lane/ring-scenery, paths at their tops)
b.sh builds the page. look3.sh <out> <tier> <places> [<places>] [<places>]: pictures, three browsers at once, at most three places each
(places in shots.mjs and more.mjs). mo.sh <name>: the owner's first sight, before beside after. annulus.py: the wheel's colour by the hour.
mutate.mjs [filter]: plain promises broken in copies; mutpage.py <file> <from> <to> <test> [name]: a promise about the picture.
table3.sh <runs> then tab3.py: cost against 8acf1c7 (shots/base8.html), nothing else running. gate.sh [--no-core]. wood.mjs: the planting's time.
Build the core: source ~/toolchains/emsdk/emsdk_env.sh; cmake --build build; cmake --build build-wasm. Browser tests: NODE_PATH=$(npm root -g).
Worktrees of mine in the scratchpad: gate-wt, base-wt (8acf1c7); remove at the end.

## Merged into the line, 2026-12-25 (by another session, on `lane/ring-scenery-in`)
The head above (bb902f0) is merged into the main line as it stood at cf9d2b8. The gardens are one of the open Ring's steps; their plan
comes from the hand that paints the land; the radiators of the open world are a surface asked of the hands (`radOpen`); the cornice's
height is `WALL_FOOT`, for the air is 300 m deep now. INVARIANTS: S13 the fronts, S14 the far view, S15 the trees, S16 the gardens;
gaps GS6 to GS8. The cost against the line before, and what was looked at, are in the README ("The open Ring, as a place"). The
last six files of this lane, which never left its machine (the low tier's speed-ups, the walls in eight pieces), are not in it.
Still as To do 4 says: the hub's fins and spoke stubs are plain, trams are boxes.
