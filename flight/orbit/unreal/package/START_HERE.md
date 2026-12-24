# Start here

You are an agent with an Unreal Engine 5.8 project that has an Earth in it, and this is a spaceplane to put into it as a hidden extra: found, flown by hand in first or third person for as long as somebody likes, and gone again without a trace. This page says what is in the box, what is proven and what is not, and the way to do it, in steps that each end with a check that can fail.

**Look first.** `Craft/pictures/painted/` and `Craft/pictures/clay/`. That shape is what the owner likes most about all this. Whatever else you change, do not change that.

## What is in the box

| | |
|---|---|
| `Craft/` | the shape: glTF with its 43 moving parts at three levels of detail, its paint as pictures, the bare form in clay, a hull for collisions, how each part moves and all its measures as data, pictures from all sides. `README.md` |
| `Flight/` | how it flies: the core, C++17 with no engine in it, and a program that proves it. `README.md` |
| `Unreal/` | a plugin for 5.8 with both in it: a craft that can be dropped into any world and flown. `README.md` |
| `Ideas/` | what is clever about it, each on a page or two with its formulas and numbers, for writing your own. `README.md` |
| `Proof/` | seven recorded flights and a program that flies them again and says where it parted. `README.md` |
| `Boom/` | the sonic boom: what is known of it now; the show itself is still being made, and comes with the next box. `README.md` |
| `SOURCES.md`, `LICENSE` | what came from where; MIT |

## What has been proven, and what never has

| | proven by | |
|---|---|---|
| the core | in its own repository, by hundreds of tests over many hours of flight; here, by `prove` in `Flight/` and `fly` in `Proof/`, in a minute | on Linux, x86-64, g++ |
| the plugin's own flight, keys, display, grids and lamps (`Bridge/`) | the same way, with no engine | likewise |
| the plugin's engine side | compiled and *played* against stand-ins of our own for the engine's headers: begun, flown, left, everything handed back | **by no Unreal, ever** |
| the craft's files | read back by three.js, and photographed from the files alone | **no importer of Unreal's has seen them** |
| `Content/Python/make_craft.py`, the editor's script | that Python reads it, and that its names are the plugin's | **never run in an editor** |
| on Windows | the core alone has been built there, with Visual Studio's compiler, on somebody else's machine (2026-12-24, no line of it changed): other last bits, every figure the same | **nothing else has been compiled there** |

So the first hour is for finding out where the pages we wrote from were wrong. It should be small things; `Unreal/README.md` says where to look first. If you correct something, the correction is worth sending back.

**Two ways to go.** Take the plugin as it is and make it build; or read `Ideas/` and write your own in your project's manner, with `Proof/` to hold it against. Start with the first even if you mean to end with the second: an hour with the real thing under your hands is worth all the pages.

## The way, step by step

**1 · The core, on your machine.** From a compiler's prompt, in `Flight/`: the line for `prove` in `Flight/README.md`; then in `Proof/` the line for `fly`.
*Check:* `prove` says "the same to the last bit" or "the same flight, by another arithmetic"; `fly` says of all seven that they are the same or near enough. If not: `SHA256SUMS`, then your compiler's floating-point switch (never fast).

**2 · The plugin, in an empty project.** Not in yours yet: a blank C++ project, 5.8. Copy `Unreal/Plugins/Spaceplane` into its `Plugins/`, make the project files, build the editor.
*Check:* it builds, and the editor starts with no error that names Spaceplane.

**3 · Fly it.** Any map, Play, open the console, `Spaceplane.Fly 46.5 8 40 3000 220`. The world is taken for a flat map; there may be no ground at all, it does not mind.
*Check:* the log says "The core is ours", with a hash, and "The craft is made". You see the craft from behind, in plain colours, the right way round and not hollow (if hollow: `Spaceplane.Flip 1`, and begin again). Hold S: it loops, the world going round it and the craft lying still in the picture. Let go upside down: it stays. X and hold S: it shakes, and lets go. V: the cockpit. Point it at the ground and hold on: it is taken from you, hauled out, and given back.
Escape: your view, your keys and your cursor are as they were. Do that ten times.

**4 · Its paint.** Copy `Craft/paint` to `Plugins/Spaceplane/Paint`, switch on the Python Editor Script Plugin and the Editor Scripting Utilities, run `Content/Python/make_craft.py` once (its first lines say how).
*Check:* it says "8 textures and 6 materials"; begin again, and the log says "in its paint". Hold it against `Craft/pictures/painted/`. If the light falls on the panels from the wrong side, a normal map's green is the wrong way up; if a wing's marks are mirrored, stop and say so, for nothing in the files is.

**5 · Your project, and your Earth.** Copy the plugin over. Then write the three functions of `SpaceplaneEarth.h` and give them once, before the first flight.
*Check, in this order:* `Where(Place(lat, lon, h))` gives back what you put in, to a centimetre, in the four quarters of the globe and near a pole. A step north from `Place` goes along its -Y and a step east along +X. `Spaceplane.Fly` to a place you know: it is over that place, its nose along the heading, the horizon level. The height on the display is the one over the sea. Fly low at a mountain you can see and hold the stick at it: it goes over *that*
mountain and not over one that is not there. If it goes through, `Ground` is not telling it the truth: print what it gives for the summit.

**6 · The hidden way in.** Whatever your secret is, at its end call `Begin(...)`, or `BeginHere()` for where the player is looking from, and listen to `OnLeft` for the way out.
*Check:* begin and leave it a hundred times by a script, in the middle of everything your project does; count your actors, your widgets and your input handlers before and after.

**7 · Then make it yours.** Sound (`Picture.sound`, and `OnMachOne`), its lamps, vapour, a shadow, Nanite. `Unreal/README.md` ends with what it lacks.

## A guest's manners

The plugin keeps to these. If you write your own, or change it, do too:

- **Nothing of its own that the host did not ask for**: no game mode, no level, no project setting, no config file, no default pawn, nothing that is there before it is begun but one small subsystem.
- **One thing to spawn, one call to begin, one to end.** Ending twice does no harm; ending because the level ends must work like any other.
- **Everything borrowed is given back as it was found**: the view, the cursor, the keys. What the host has taken for itself in the meantime is the host's.
- **The sky, the light, the weather and the time are the host's**, and are neither changed nor asked for more than it needs.
- **While it is flown, the project must hold still.** A project that ends, or changes what it shows, at the first touch of a key or the mouse has to be told not to: ask `IsFlying()` there. The plugin takes the keys before the game's input hears them, but whatever reads the devices by other ways (raw input, the platform's own messages, a timer of idleness) does not go by it and will still see them.
- **It must cost nothing when it is not there.** Away, it does not tick.
