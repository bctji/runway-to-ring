# Brief for a session in Unreal Engine 5.8

For an agent, or a person, who opens an Unreal 5.8 project with this repository (or its package) beside it and is asked
to bring Runway to Ring's craft into the engine natively. Written 2026-12-25 on a machine with no engine: what it says
of this repository was looked up here; what it says of Unreal is advice to be checked against the engine's own source,
and says so where it matters. Read `../unreal/package/START_HERE.md`, then `FIRST_DAY.md` beside this file, then this.

## 1. The decision already made: the core flies, Unreal draws

Do not rewrite the flight in Blueprint, in Chaos or in a movement component, and do not let the engine's physics touch
the craft. `../core` is C++17 with no engine in it, steps 0.02 s at a time, and is the same to the bit on every run of
one build. Three things rest on that and are lost by a rewrite:

- **the guard** flies the pilot's next step and a recovery on a copy of the state with the flight's own arithmetic
  (test `guard.the_model_is_the_core`): a second flight model beside it makes its promise false;
- **the tape** (`Bridge/Tape.h`): what was asked of the core, replayed to the bit at any frame rate;
- **some seven hundred tests** that fly it for hours, here, in a minute or two each.

So the port is: compile the core inside a plugin module, step it on a thread of its own, and each frame hand the engine
one `Picture` (every place and turn, in centimetres, in Unreal's axes) to put things at. That is written already.

## 2. What you have, and which of two plugins you want

| | for | read |
|---|---|---|
| `unreal/Spaceplane/` | the craft alone, dropped into a project that has its own Earth; it asks three functions of that Earth (`Place`, `Where`, `Ground`: `SpaceplaneEarth.h`) | `unreal/package/Unreal/README.md` ("The doors") |
| `unreal/RunwayToRing/` with `unreal/Project/` | the whole sketch: the field, the Ring, the crews, the jobs | `unreal/README.md`, `FIRST_DAY.md` |
| `unreal/package/` | the pages that travel with the craft: `Ideas/` (what is clever, with formulas), `Proof/` (recorded flights), `Craft/`, `Boom/`, `Airport/` | `START_HERE.md` |

`node flight/orbit/unreal/tools/package-craft.mjs` makes all of it into one zip from the tree as it stands.

**Neither plugin has ever been compiled by any Unreal.** The engine side was written from Epic's pages for 5.8 and,
where none was found, from memory; it compiles and plays here against stand-ins of our own for the engine's headers
(`unreal/mock/`), which proves the logic and nothing about the real signatures.

## 3. The first hour: make it compile

1. `START_HERE.md` has a table, "What rests on memory": six files, each with the calls nobody could look up. Begin
   there. When a call does not exist, find the real one in the engine's source (search `Engine/Source` for the class),
   not in a page and not in this repository: the engine you have installed is the only authority.
2. The core is compiled from where it stands through `Private/Core/Core_*.cpp`, one wrapper a file
   (`unreal/tools/wrap-core.cmake` makes them; the test `unreal.wrappers` fails here when a core file has none). If the
   engine's warnings-as-errors object to the core, quiet them in the wrappers, not in the core.
3. Three settings to look for in the module's `.Build.cs` and to verify by name in your engine's `ModuleRules.cs`:
   - **floating point must be precise, not fast**, for this module. (Recent engines have a setting for a module's
     floating-point semantics; find it.) With fast arithmetic the guard's look ahead and the flight part company, and
     no tape replays.
   - **unity builds**: the wrappers pull whole `.cpp` files in. If names collide, switch unity off for this module.
   - whether the core wants exceptions or RTTI: search `../core` for `throw`, `dynamic_cast`, `typeid` before turning
     either on.
4. **Your reference numbers will not be Linux's.** `orbit_run 10 760` ends `hash 7b2cae00` with g++ on x86-64. Visual
   Studio's compiler gives other last bits (built once on Windows, 2026-12-24: every printed figure the same, the hash
   not). Record your build's own hash and fingerprint on the first day and hold those from then on.

## 4. Prove it before you look at it

`FIRST_DAY.md`, section 4: ask the build for its proof. The plugin's automation tests (`Private/Tests/RtrTests.cpp`,
`unreal/tools/Test-Plugin.ps1`) fly the recorded flights of `Proof/` and say where one parts. Only then fly it
(section 3 there). A craft that looks right and fails its proof is wrong.

## 5. How a frame is made, so that you do not break it

- **Two threads, everything by value** (`Bridge/Link.h`): requests one way through a ring, frames back through three
  slots swapped by one atomic exchange. Nothing in the engine is read back into the flight, except the ground's height
  where your Earth is asked for it.
- **Whole steps under any frame rate** (`Bridge/Clock.h`, `Moment.h`): the picture is drawn between the last two steps.
  Do not tie a step to a tick.
- **Metres to centimetres and the axes in one place** (`Bridge/Frames.h`): X east, Y **south**, Z up.
- **The origin** (`rtr.Still`): the engine's world is doubles since 5.0, but keep what is near the eye near the origin
  all the same: shadows, particles and the craft's own small parts are kinder there.
- The actors take the picture **before the camera is placed**. Keep that order when you add your own.
- A step is some 10 microseconds, but not every one: a crew making a plan, and the guard near steep ground or near the
  Gulf's island, take tens of milliseconds in one step (measured here, 2026-12-25: 44 ms at the worst over the Gulf, with nothing else running).
  On its own thread that is a picture carried on, not a frame missed; measure it on your machine all the same.

## 6. What the core gained in this push, and what the engine side should grow

All of it is in the snapshot by the names the headers give (the test `unreal.readouts` holds the list); none of it is
drawn by the engine side yet, and `Spaceplane/` knows none of it.

- **A flight director with a goal** (`orbit_fd.h`): `oc_fd_goal(orbit | dock | pad | home | none)`, and each step in
  `oc_fd_out`: the leg, the cue (pitch, bank, heading, throttle, near the Ring which way to push), why there is none,
  whether the propellant reaches the goal (`OC_FDO_REACH`, `_MARGIN_KG`) and what can be had instead. Draw the bars, the
  throttle's caret and one line of words; `web/src/fd-goal.js` is the page's way. On the branch `lanes/director-6`:
  cues made for a hand, and `Ideas/9-the-flight-director.md`.
- **The way to the Ring from any orbit** (`orbit_rendezvous.h`): `OC_AUTO_RENDEZVOUS`, `oc_rdv_out`; on the ground, what
  leaving now will cost. Not yet joined to the director (`CONTINUE.md` says how).
- **The guard**: the stick held back off the runway no longer wrecks the craft; it takes the craft far less often
  than it need not (in the mountains 10 needless takes of 31, where it was 68 of 89); after a save with nobody at the
  stick it keeps the craft level until a hand takes it: say so on the display. `Ideas/2` and `Ideas/3` are its pages.
  Built on a branch and not merged: the guard under the crews as under hands (`lanes/guard-under-crews-final`, a new
  file `core/guard_crew.cpp`: when it comes into the line, make its wrapper).
- **The hover** (`orbit_hover.h`), **the jobs** (`orbit_job.h`), **Stones**, **the Gulf's island** (`orbit_shore.h`,
  with its lighthouse as boxes in the skyline's table).

## 7. The port proper, in the order that pays

1. Compile, proof, fly (sections 3 and 4). Send back which of our guesses were wrong.
2. **The craft as an asset.** Today it is a procedural mesh made as the game runs. `Craft/` has it as glTF with its 43
   moving parts by name at three levels of detail, its paint baked, a hull for collisions, and how each part moves as
   data. Import it with the engine's own importer, give each named node its component, and let `Bridge/Rig.h` go on
   working out the angles. `Content/Python/make_craft.py` was written to make its materials and has never been run in
   an editor. Then try Nanite on the hull, and look at what Lumen makes of it: nobody has.
3. **The display.** `SSpaceplaneDisplay` is a leaf widget that draws from the picture; keep it or make it again in
   UMG, but draw from the same picture, and bring the guard's sign and the director's bars across first.
4. **Sound.** There is none. The numbers for one are in every frame's `Picture.sound`; `Ideas/6` and `Boom/` say what
   the page does with them.
5. **Plume and vapour** in Niagara, from `Ideas/7` and the picture's numbers.
6. **Your Earth.** Give `Ground` a fast answer: it is asked a few dozen times a frame, some 14 km off.
7. **The Ring and the airport** from `export-shapes.mjs`, `open-ring.mjs` and `Airport/`.

**What not to bring across:** the page's scenery. Its sky, sea, mountains, city and clouds are JavaScript and shaders
written for a browser. In Unreal use the engine's own sky, water, landscape and clouds; only the craft, the core and
the numbers travel.

## 8. How to work

- There is **one copy of the core**, `flight/orbit/core`. `Install-Plugin.ps1` puts a copy in the project with a note
  beside it; change the core in the repository, run its tests there (`README.md`, "Build and test"), copy again.
- After any change to the core: the reference flight and the fingerprint, on the compiler they were recorded with.
- Look at every picture before calling it good, and at a real one: everything here was made and tested with no graphics
  card and no loudspeaker. Nobody has yet seen this craft at speed or heard it.
- What is still open in the core is in `../CONTINUE.md`, first block under "Now": the guard's holes with the command
  that shows each. Do not paper over one of them on the engine's side.
