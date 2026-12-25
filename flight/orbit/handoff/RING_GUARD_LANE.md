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

## Where it stands, what is next

See the lane's reports for the tables. Next, in order: 2 and 3 above (in a second worktree, not yet whole); the cost of the worst step, natively
and as WebAssembly, and a bound on it; 4 and 5; GK13 (the hover held out of the band, the hurried way down that arrives sliding); the stones.
