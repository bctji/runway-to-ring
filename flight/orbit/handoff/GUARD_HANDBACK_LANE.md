# Lane: guard-handback — the working notes

For whoever carries this on. The job: the guard takes the craft where it need not, and gives it back so that it must take it again. Find every false
save and every save that leads to the next, at every place, and mend the law so that a decent hand is left alone and what is handed back flies on.
The other half (the wrecks with propellant: `planFor`, the `LAND` plan, the flare, the ground roll, the hover, `WAYS[]`) is another lane's.

## The measure

`.lane/integration/falsetakes.cpp` (built as the attack programs are: `g++ -O2 -std=c++17 -I<orbit>/core falsetakes.cpp <orbit>/build/liborbit_core.a`).
It flies made-up pilots (the page's `player()` in the core's terms: a look ten times a second, acted on a look later) along ways of places 25 m apart:
Dallas's streets (six rows each way, in the middle and 12 m to a side), the Range's Way at 26 to 176 m over the river and the ice, the Gulf's platform,
ship and sea with and without the great wave, and 17C's approach by hand. At every take the state of the step before is flown on by the same hand
with the guard off for 10 s: FALSE if it stays 3 m (the guard's own `KEEP`) from everything, near if it comes nearer, true if it wrecks.
`falsetakes all show` prints each take; `bridge` sweeps the heights under the Range's bridge; `stranger` is the hands let go after a save;
`stall` is a deep stall step by step. `DUMP=<m>` prints the state of each false take that had more than so much room, to be put in a test
(`inTheRange` in `test/test_guard.cpp`).

To see before and after with the same pilots, build the base's core in a second worktree and link the same program against it.

What the pilots cannot do is theirs, not the guard's: under 25 m the page's player pulls whenever it sinks, and porpoises; the takes of those are true.

## Decisions

- A take is judged by the hand that was flying, not by an ideal one: a pilot who would have wrecked is rightly taken, however it looks.
- **Mend 1, `past`.** What a look does not count on (a fiftieth of the way gone, in the Range) was taken off the most clearance it asks after (the
  least so far and sixty metres), not off the room there was. A recovery that eased a steep climb for five kilometres came out fifty metres under
  ground it was three kilometres over: so the craft was taken for two steps, given back, and taken again, for as long as it climbed (the "91 takes"
  of the gorge's bend, and "thrown to 2,550 m"). Now the room is asked after as far as the doubt goes, and the doubt comes off that.

## Where it stands, what is next

See the lane's reports. Next, in order: a hand-back that is not taken again at once; under the bridge; the hands let go after a save; the slow landing.
