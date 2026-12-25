# Lane: ring-guard — the working notes

For whoever carries this on. The job: the Ring's own guard (`core/ring_guard.cpp`) tested as hard as the Earth's was, at every place inside the
wheel; what wrecks a craft that has propellant mended, and what takes or throws a craft that needed no taking; its cost bounded. The owner's words:
it takes over at the last moment or close to it, as a car's emergency braking does; it must not block a stall; with it on the craft cannot be
crashed, "by accident or on purpose"; an empty tank is the one thing it may lose to.

## The measure

`.lane/integration/ringattack.cpp` (its head says how it is built and what it counts). Six kinds of hands (`held`, `child`, `aim`, `fast`, `once`,
`night`), seven ways of coming to be inside for the first three (by the number modulo 7: the fix, the autoland waved off, a pad, the floor's start
point, over a wall, between two yokes, the hover), and by the number the wheels, thrust vectoring, the hover called, the wind (0 to 3) and the tank
(as the start point has it, or 300 kg). Every flight is to be had again: `ringattack <kind> <n> <n+1> trace 25`. `GUARD=0` flies the same hands
with the guard off. The whole of it, as the tables below have it (about forty minutes on four cores with nothing else running):

```
ringattack fast 0 280; ringattack once 0 420; ringattack night 0 90; ringattack child 0 280; ringattack aim 0 280; ringattack held 0 378
```

What its columns mean: WRECK is the core's `crashed` with propellant left, dry without; takes over 9 g by the craft's own felt load while the guard
had it; thrown is a take that began inside the wheel (over the band, under the walls' tops) and took the craft out of it, needless if the same
hand flown on without the guard stays in and whole for 15 s, or one of the guard's own ways over the floor does for 30 s; FALSE is a take from
which the same hand, flown on without the guard for 15 s, stays 3 m from everything. A start that the guard itself calls hopeless in its first two
steps is said and not counted.

What the made-up hands cannot do is theirs: `floorHand` porpoises from some 480 m/s up (30 m/s up and down), and the takes of that are true or
near as often as false. The `child` and `held` hands' FALSE takes are counted and not to be read as the guard's fault one by one: a hand that holds
the stick forward with 300 kg in the tank is taken because the tank will not land it, and by itself it does not strike anything within 15 s.

## What was found, the worst first

1. **Fast along the floor the guard had one way, out of the wheel at 27 to 40 g** (GJ5). Not at a yoke only: the wing's way (`WING`) was offered
   under 260 m/s alone, and by itself sank into the floor from 500 m/s up (its turning law did not take off what the air turns the craft with, so
   it held three fifths of the angle of attack it asked for). So over 260 m/s the state judged safe was "a way out broadside serves", which a yoke
   or a spoke ahead ends: the "900 m before a yoke". Mended (see below).
2. **A craft on the wing with less in the tank than a landing on the drive takes is taken at once, stood on the drive, and falls when that is
   dry** (the floor's start point with 300 kg: 21 of 21 so begun by `held`, `child` and `aim`; the hands of half of them flew on by themselves).
   Under trial: not "dry" while the wing can carry it.
3. **With the spin at 165 to 230 m/s, where the craft weighs 3 to 4 g, the guard's only way is a hover, which the drive cannot hold**: 8 wrecks
   with a full tank in 55 such starts. Under trial: the wing's way with the spin too (flown by itself it holds from 150 to 250 m/s).
4. One craft with propellant lost from between the yokes (`aim 12`), one from over a wall (`held 53`), one waved off low (`child 43`): not yet looked at.
5. Night Shift's pilots in a wind: 6 takes in 90 flights, all false, one thrown out. Not yet looked at.

## Decisions

- **A take is judged by the hand that was flying**, as on the Earth (`GUARD_HANDBACK_LANE.md`).
- **Thirty g is not a save.** The way out of the wheel (`AWAY`) turns the craft broadside to the way it goes; in air thicker than 12 kPa of dynamic
  pressure it is no longer offered, nor taken for safe when it was found a step earlier. What is left there is the wing's way, which pulls what
  stops the sink it has, up to 8 g in all, and so the guard takes a little sooner than a 30 g pull would let it.
- **The wing's way is the way a craft on its wing is judged by**, at any speed, whatever way the guard had kept: a hover is the end of a flight.
- **It pushes down too**, where the craft weighs nothing (221 m/s against the spin) and is going up: without that it floated to the yokes.

## Where it stands (stopped on 2026-12-25 at the integrating session's word, the allowance spent)

Commits on 33fbd1bb, in order: the program; mend 1; these notes; mend 2; mend 3; and a last one marked WIP.

- **Mend 1** (the wing's way at any speed, the air's moment, the pull, the push down, no broadside way out in thick air). Whole: native ctest of the
  lane's regex 169 of 169, WebAssembly 168 of 168, `game.test.mjs` 41 of 41, `ring-jobs-page.test.mjs` 2 of 2. **Never to be taken alone**: with the
  craft kept in the wheel at speed, two of 274 fast flights went onto the terraces (`fast 31`, `fast 185`), which mend 2 puts right.
- **Mend 2** (the wing's way with the spin; a craft on its wing with little in the tank kept on it; going at a wall judged by what the wing's way
  turns with). With mend 1: native 169 of 169, WebAssembly 168 of 168. The page's two files were not run on it.
- **Mend 3** (a most of 7,000 pieces of steps to what one step's looks fly ahead; a way down on its wheels brakes; a look steps in tenths only once
  a foot is within a metre of the floor; a look broken off says nothing against a way). Native 169 of 169, hash 7b2cae00, fingerprint unchanged.
  **Not run on it: WebAssembly ctest, the page's two files, `attack ring`, and the table's `child`, `aim` and `held`.** Not whole until they are.

The table (flown, wrecked with propellant, dry, takes, over 9 g, thrown out and of those needlessly, FALSE):

| kind | before, on 33fbd1bb | after, all three mends |
|---|---|---|
| fast | 261: 8, 17, 319, 203, 61 (42), 111 | 280: 0, 25, 763, 20, 44 (27), 68 |
| once | 420: 0, 0, 386, 178, 95 (66), 191 | 420: 0, 0, 248, 0, 39 (17), 110 |
| night | 90: 0, 0, 6, 0, 1 (1), 6 | not flown to its end on mend 3; on mend 1: 90, as before (its six takes are of pilots that had overshot the pad in a wind of 2 or 3 and flown off at 160 m/s) |
| child | 280: 1, 5, 1010, 5, 42 (10), 102 | not flown on mend 3; on mends 1 and 2: 280: 1, 1, 1031, 5, 50 (18), 99 |
| aim | 277: 1, 4, 661, 14, 33 (9), 222 | not flown |
| held | 374: 2, 12, 768, 23, 20 (12), 59 | not flown |

The cost, as far as it was measured (this machine, natively, other work running beside it, so not to be quoted as a step's time): a step's cost goes by
the pieces of steps its looks fly ahead, some 8 microseconds each; the median step that looks flies 128, one in ten 601, one in a hundred 6,010 (a
look of 600 steps on the floor in tenths), and 12,724 was the most seen. Now 7,000 at the most. The longest step seen in the fast kind fell from
330 ms to 160 (four and two at once). **As WebAssembly nothing was timed**: the program builds for it (its head says how) and was not run.

## What is next

1. Mend 3's gates, as listed above; then the README's line on Once Round (254) and INVARIANTS GJ5 and GK13, which still say the old thing, and rows for what
   the three mends promise (`round_the_floor_at_speed`, `with_the_spin_on_the_wing`, `little_left_on_the_wing`, `at_a_wall_at_speed`,
   `the_work_of_a_step_has_a_most`, `down_and_braked`).
2. The step's time as WebAssembly, and whether 7,000 pieces is few enough for a phone: the guard's own landing still looks five times a second.
3. Takes over 9 g that are left: 20 of 280 fast flights, a child's hands at 300 to 650 m/s; high (150 to 250 m, thin air) and going across at 70 m/s
   the wing's way has too little to turn with (`fast 39`).
4. Wrecks with propellant not looked into: `aim 12` (9 t aboard, falling in between the yokes: the way out gathers speed with the spin until the craft
   weighs more than its drive holds), `held 53` (over a wall), `child 43` (on its wheels at 70 m/s, braked without steering into a terrace).
5. With under some 320 kg the guard lets nobody off a pad (a landing takes that by its sum); on the wing such a craft is kept there until it is dry.
6. Stones: it is this guard that has the watch at the hub (within 8 km of the Ring's centre). The test's pilot is not taken (saved 0); the take seen
   on the page at the third stone was not flown again here.
7. GK13's hover held out of the band: `thrown 100060` now ends otherwise (taken at 10 s, given back at 65 s, no wreck), and was not looked at further.
