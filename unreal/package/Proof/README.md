# The proof

`flights/` are seven flights, recorded from the core at fifty steps a second, hands and all. `fly` flies them again by those hands and says where each parted.

    g++ -O2 -std=c++17 -I../Flight/core fly.cpp ../Flight/core/*.cpp -o fly && ./fly flights
    cl /O2 /std:c++17 /EHsc /fp:precise /I..\Flight\core fly.cpp ..\Flight\core\*.cpp  &&  fly flights         (Windows; not tried)

| file | what it is | what it is good for |
|---|---|---|
@FLIGHTS@

**A file** is comma-separated text. Line 1 says what it is; lines 2 and 3 how it began, with the ground as a sum where there is any; line 4 names the columns, and then a row a step: the time, the hands held *from then on*, and how the craft is *then*. What each column is stands in `flight_file.h`, in words.

## For a port, or a craft you write yourself

Put it behind the three functions in `the_core.h` (it begins; it flies a step with these hands; it is so) and leave `fly.cpp` alone. In an engine's own tests: read a file, begin, feed the hands a step at a time, compare. Go in this order, for each needs what the one before it showed: **loop** (the wing, the hands), **mach** (the drag, the air), **climb**, **landing** (the wheels), **stall**, **dive**, **mountains** (the guard, and your ground).

### How near is near enough

Not the place: the hands are played back blind, nobody corrects, and a hair's difference at the start is many metres by the end. What must be right is a flight's **figures**: how high, how low, how fast, how slow, how hard, how much attack, how far round, and when what happened. `fly` has them with what each may be off:
the height by 12 m and 1.5 % of the climb, the lowest over the ground by 12 m, the speeds by 5 m/s, the load by 0.4 g, the attack by 4°, the turning by 12°, an event by 0.4 s. A flight is judged by them until the second line's `judged`: past the stall a hair decides which way the nose falls, and among mountains which ridge the guard goes over. A flight that the guard had
must also not come lower than recorded by more than 12 m, to its end: that is the promise.

These limits were measured, not chosen: the same flights flown by copies of the core that are each off in one known way. In a cell: for how long the two were together (5 m, 6°, 1 m/s), and the largest share of what it may be off that any figure is off. **Bold is over 1: not near enough.** In *italics*, the copies that are not wrong, only other arithmetic.

@RULER@

So: right in *loop* and *mach* but two seconds early on the wheels in *landing*, it is a hundredth too heavy, or its wing a hundredth too weak: the most telling of them all, for it is flown blind for a minute. The weight is a trap here: a world that does not turn pulls 0.16 % more at this latitude than one that does (`Ideas/0`). Right in *loop* and off in *stall*: its bells are wrong, or not there. Off everywhere from the first second:
the drive's lag. @RULER_FROM@
