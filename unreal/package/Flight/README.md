# The flight

`core/` is the whole of it: C++17, the standard library and nothing else, no engine, no dependencies, @FILES@ files to compile. It holds more than this craft needs (a
wheel in orbit, a crew that flies there and back, a deck to land on), and all of that sleeps after `oc_begin`. It is here whole on purpose: one copy that proves itself is
worth more than a smaller one that cannot.

## Is it the one that was tested?

    g++ -O2 -std=c++17 -Icore prove.cpp core/*.cpp -o prove && ./prove                 (or clang++)
    cl /O2 /std:c++17 /EHsc /fp:precise /Icore prove.cpp core\*.cpp  &&  prove         (Windows, "x64 Native Tools" prompt; the compiler has been tried, this line has not)

It flies one flight, @STEPS@ steps from a runway into an orbit, and hashes everything at the end: **@HASH@**, with g++ and glibc on x86-64. Another compiler or another library's `sin()` gives another hash: then it
says so, and holds the end of the flight against the numbers a person reads. Both are right.@ELSEWHERE@ "ANOTHER FLIGHT" is not. The same with CMake, and with the recorded flights as well: see the top of `CMakeLists.txt`.

The plugin says in Unreal's log which build of the core it has, by the hash of its first minute: **@MINUTE@** for the one above; what it is under Visual Studio's compiler nobody has written down yet.

**Never `/fp:fast` or `-ffast-math`** in what you ship: a flight would no longer be the same flight twice.

## The smallest host

`first-flight.cpp`, sixty lines: the ground, the start, the hands, whole steps out of a frame's time, and where the craft is. Read it first; it is all there is to it.

    g++ -O2 -std=c++17 -Icore first-flight.cpp core/*.cpp -o first-flight && ./first-flight

## The doors

| | |
|---|---|
| `oc_ground_by(height, who, highest)` | your ground: metres over the sea at a latitude and a longitude, degrees. **Before** `oc_begin`. It is asked tens to hundreds of times a step on the thread that steps the core, and must give the same answer to the same question: a grid you keep, not a trace into your world (`Ideas/8`). With none given, the Earth is flat at the sea's level |
| `oc_begin(lat, lon, heading, height, speed, propellant)` | a flight, anywhere: in the air, level, at a height over the sea and a speed through the air; or, with no speed, on its wheels on the ground there. Answers 1; or 0 and nothing has changed: a number that is none, under the ground or within 20 m of it, too slow to be held up there |
| `oc_hands(OC_HANDS_FREE)` | a fighter's hands (`Ideas/1`); `OC_HANDS_CALM` an airliner's, which is how a flight begins |
| `oc_guard(1)` | the guard (`Ideas/2`); off as a flight begins |
| `oc_tv(1)` | thrust vectoring: the stick turns the craft on its own thrust, past any stall, and it can stand on its tail (`Ideas/5`) |
| `oc_controls(pitch, roll, yaw, throttle, x, y, z, gear, brake)` | the hands, held until the next call. Pitch, roll and yaw from -1 to 1: + is nose up, right wing down, nose right |
| `oc_step(n)` | n whole steps of 0.02 s. Never anything else (`Ideas/8`) |
| `oc_out()`, `oc_guard_out()`, `oc_tv_out()`, `oc_boom_out()`, `oc_craft_out()` | the readouts, as arrays; what each number is stands beside its index in `orbit_core.h`, `orbit_guard.h`, `orbit_tv.h`, `orbit_boom.h` and `orbit_craft.h` |
| `oc_eci(place, velocity)` | the place in axes that do not turn with the Earth, metres, in full: `first-flight.cpp` makes a latitude and a longitude of it |
| `oc_hash()` | of the whole state |

One flight in one process, called from one thread at a time. The Earth is a sphere of 6,371,000 m; if yours is an ellipsoid, lay the craft on it by latitude, longitude and height, and nobody can tell.
