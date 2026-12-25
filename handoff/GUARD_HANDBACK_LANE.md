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

- **Mend 2, `lookAhead` (and `Ask.spare`, set in `pullOut`).** From a climb steeper than a recovery wants, the recovery lets the climb fall off, with no
  lift, for as long as that takes: twenty seconds and six kilometres, by when the doubt (0.02 of the way) is more than the room `groundOff` can reckon
  over steep ground (128 m). While `spare > 0` in `EASE` the way gone is no longer added to. **First tried: ending the look there.** That passed every
  test of the core and the attack, and made the Range's table 34/7; but the page's `game.test.mjs` went red: the bold Milk Run was saved 10 times and
  thrown 1,094 m up where the base saves it twice (331 m). An ended look calls good what the recovery, easing its climb, then flies into. As it is
  now the table is 32/11 and the Milk Run flies as on the base. Whoever changes a look: run `web/test/game.test.mjs`.
- **Mend 3, `guardPilot` and `handsStand`.** `recovered()` and the judgement of the pilot's step are two questions. Where they differed the craft was
  given back and taken in one step, a save counted each time (1,241 in one flight of the entry's attack). Now the hand-back asks what the next step
  will be asked. It does not promise the step after that: hands change.
- **Mend 4, `rises`.** Under a roof (`a.ceiling`) the recovery climbed to `HEADROOM` under it, 7.9 m over the fins, less than `keepOf`. Now it climbs there
  only while the ground is nearer than `UNDER_FROM` (42 m), or rises (`a.rise`). This is the UNDER way's law, which the brief gives to the other lane with
  `WAYS[]`; the bridge was given to this one, and the change is the one line.
- **Mend 5, the hold (`GuardState.holds`, `handsOff`, `keptLevel`, in `guardFly`; `rises` and `pullOut`'s throttle).** Decided: a car's emergency brake
  holds the car until the driver does something. With no hand on the stick at a recovery's end the guard climbs as usual to `HOLD_OVER`, levels on the
  pilot's lever, or on what keeps the speed where the wing could give `HOLD_WING` g if that is more, and gives back if the lever's thrust is more than
  `HOLD_SURE` times the drag of level flight at that slowest speed; else keeps it until the stick moves. `HOLD_OVER` was 150 m at first and the hold
  slowed the craft to that speed: then `free.a_stunt_begun_too_low` (given back within 12 s, and rolls at once) failed, at 16 to 19 s; at 60 m and on the
  lever it is 6 s. Not while the tank is in its `RESERVE`: an attack's flight (entry 20003, hands off) was held level until the tank was dry and wrecked
  in the glide after it. Not within `HOLD_CLEAR` (200 m) of a tower of a downtown: kept there, the craft was flown on past walls nearer than
  the first look had promised, and `skyline.what_it_promises_there` went red (47 of 215); the platform, the ship and what is built in the Range do not
  end it (tried: the hold then ended as the craft passed the platform, and it stalled there once more). Not while the hover flies (`s.hover.on`): its
  stick is in the middle because the hover has the craft, and kept, it never flew away (`web/test/hover.test.mjs`, in the mountains).
- **What to run after any change here**, beyond `ctest -R guard`: `skyline.what_it_promises_there`, `free.a_stunt_begun_too_low`, and of the page's
  `game.test.mjs` (the Milk Run, bold) and `hover.test.mjs`. Each of those was red on a version of this lane that every guard test and the attack passed. Tried first without the climb and without asking that the wing carries the craft (`HOLD_FALLS`): it gave the craft back 20 m up
  with no lift on, and that sank into the next save. Not done for a landing, a glide, a crew, or with the wheels down. Not an alpha floor: a hand that
  pulls gets the stall (`kept_until_a_hand_takes_it_and_then_theirs`: 130 degrees of attack in the pilot's own hands).

## What is left

- **The bend at speed** (INVARIANTS GK16): the 11 false takes left in the Range. Tried and taken out again: a way out that goes on with the turn the craft is
  in (its own push to the side kept for three seconds, then the first way's pull; one more of `WAYS[]`, the turn kept in `GuardState`). It changed none
  of them (seven, as the look then was): the made-up pilots are taken before they have begun to turn, for they look a second and a half ahead and the guard's ways out need more.
  What would let them be is the way along the valley (`ALONG`) flown at the speed the craft has: it is flown at `ALONG_SPEED`, 170 m/s, and from
  240 m/s its look comes to the wall by a hair (-0.1 m in the one I traced, 160 m over the river past the bridge), where the pilot's own turn at 7.6 g
  clears it by 14 m. `ALONG` is the other lane's.
- **The landing** (GK12): 82 takes in 120 landings by hand, 70 false, the longest 3.4 s (before: 108, 93, 4.5 s). At 4 to 7 m up the guard's own flare,
  as its look has it, ends with the bells in the runway (`touched` -1, low -2.6), and the pilot's hands held do not put the wheels down within the 1.5 s
  `pilotLands` flies. Either the flare's look is too hard on the tail (the other lane's: the `LAND` plan), or `pilotLands` must look further, which costs
  a core step for every step it looks.
- **To one side in a street and under the arch** (GK17): not looked into.
- The page says nothing of the hold but GUARD: a word for it ("holding: take the stick") belongs to the page's lane.

## Where it stands, what is next

See the lane's reports and the README's part on the guard ("Left alone, and given back to fly on", and the owner's three questions).
