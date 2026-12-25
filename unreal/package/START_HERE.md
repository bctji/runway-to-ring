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
| `Boom/` | @BOOM@. `README.md` |
| `Airport/` | the airport the flights begin at, as a model, as numbers and as a list of its lights, for an Earth that has none there. `README.md` |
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

So the first hour is for finding out where the pages we wrote from were wrong. If you correct something, the correction is worth sending back.

### What rests on memory: look here first when it does not compile

It is all written for **5.8 and nothing else**. The classes the plugin uses were looked up in Epic's 5.8 reference, and their functions as far as the pages print them. What was not found there, or not looked for:

| file | what rests on memory |
|---|---|
| `SSpaceplaneDisplay.h`, `.cpp` | the signatures of `OnPaint` and `ComputeDesiredSize`, which a leaf widget has to override; `SLATE_BEGIN_ARGS`, `SLATE_END_ARGS` and `Construct`; that there is a typeface called *Mono* |
| `SpaceplaneSubsystem.cpp` | the constructor of `FAutoConsoleCommandWithWorldAndArgs` and its delegate's `CreateStatic`: the page is there and is empty |
| `SpaceplaneShapes.cpp` | the names `LOAD_NoWarn` and `LOAD_Quiet`; that `/Engine/BasicShapes/BasicShapeMaterial` has a colour called *Color* (a post on Epic's forum says so) |
| `SpaceplaneInput.cpp` | `GIsEditor`, from `CoreGlobals.h`; that a TOptional of a focus says `IsSet` |
| `Spaceplane.h`, `Spaceplane.cpp` | the `DECLARE_MULTICAST_DELEGATE` macros and `AddUObject`; `TWeakObjectPtr`, `MakeShared`, `SAssignNew`; that `AActor::EndPlay` is overridden as it is here |
| `Content/Python/make_craft.py` | how `unreal.MaterialFactoryNew` is handed to `create_asset`, and the classes of the plain expressions (a parameter, a product, a texture coordinate) |
| here and there | small helpers: `FPaths::Combine`, `FGenericPlatformAffinity::GetNoAffinityMask`, `FCollisionQueryParams::AddIgnoredActor`, `FCString::Atod`, `FMath::IsFinite`, `IsValid` |
| your `.uproject` | the names of the two editor plugins that script wants: `PythonScriptPlugin`, `EditorScriptingUtilities` |

The reference does not print default arguments either: where a call leaves some out, or gives one too many, that is why. If the build stops in `Bridge/` or `OrbitCore/`, which have no engine in them, it is a warning that Unreal makes an error of: `Unreal/README.md` says where those are put to rest.

**Two ways to go.** Take the plugin as it is and make it build; or read `Ideas/` and write your own in your project's manner, with `Proof/` to hold it against. Start with the first even if you mean to end with the second: an hour with the real thing under your hands is worth all the pages.

## The way, step by step

**1 · The core, on your machine.** From a compiler's prompt, in `Flight/`: the line for `prove` in `Flight/README.md`; then in `Proof/` the line for `fly`.
*Check:* **the figures, not the hash.** The hash is @HASH@ only where the arithmetic is the one it was made with; with Visual Studio's compiler it is another, and every figure is the same (`Flight/README.md`). So `prove` says "the same to the last bit" or "the same flight, by another arithmetic", and both are right; `fly` says of all seven that they are the same or near enough. Then **write down the hash that *your* build gives, and pin that**: from then on a build that gives another has changed something. If the figures are off: `SHA256SUMS`, then your compiler's floating-point switch (never fast).

**2 · The plugin, in an empty project.** Not in yours yet: a blank C++ project, 5.8. Copy `Unreal/Plugins/Spaceplane` into its `Plugins/`, make the project files, build the editor.
*Check:* it builds, and the editor starts with no error that names Spaceplane.

**3 · Fly it.** Any map, Play, open the console, `Spaceplane.Fly 46.5 8 40 3000 220`. The world is taken for a flat map; there may be no ground at all, it does not mind.
*Check:* the log says "The core is ours", with the hash of its first minute (@MINUTE@ with g++; pin yours), and "The craft is made". You see the craft from behind, in plain colours, the right way round and not hollow (if hollow: `Spaceplane.Flip 1`, and begin again). Hold S: it loops, the world going round it and the craft lying still in the picture. Let go upside down: it stays. X and hold S: it shakes, and lets go. V: the cockpit. Point it at the ground and hold on: it is taken from you, hauled out, and given back.
Escape: your view, your keys and your cursor are as they were. Do that ten times.

**4 · Its paint.** Copy `Craft/paint` to `Plugins/Spaceplane/Paint`, switch on the Python Editor Script Plugin and the Editor Scripting Utilities, run `Content/Python/make_craft.py` once (its first lines say how).
*Check:* it says "8 textures and 6 materials"; begin again, and the log says "in its paint". Hold it against `Craft/pictures/painted/`. **The normal maps have their green up**, as glTF has it, and Unreal's own have it down: the script ticks *Flip Green Channel* for them, and so must you if you import them by hand. (If the light falls on the panel lines from the wrong side, that is it.) If a wing's marks are mirrored, stop and say so, for nothing in the files is.

**5 · Your project, and your Earth.** Copy the plugin over. Then write the three functions of `SpaceplaneEarth.h` and give them once, before the first flight.
*Check, in this order:* `Where(Place(lat, lon, h))` gives back what you put in, to a centimetre, in the four quarters of the globe and near a pole. A step north from `Place` goes along its -Y and a step east along +X. `Spaceplane.Fly` to a place you know: it is over that place, its nose along the heading, the horizon level. The height on the display is the one over the sea. Fly low at a mountain you can see and hold the stick at it: it goes over *that*
mountain and not over one that is not there. If it goes through, `Ground` is not telling it the truth: print what it gives for the summit.

**6 · The hidden way in.** Whatever your secret is, at its end call `Begin(...)`, or `BeginHere()` for where the player is looking from, and listen to `OnLeft` for the way out.
*Check:* begin and leave it a hundred times by a script, in the middle of everything your project does; count your actors, your widgets and your input handlers before and after.

**7 · What it cannot save.** Know it before somebody tells you the guard is broken: with less than fifteen seconds of full thrust left in the tank it counts on nothing more than a glide; begun where no way out is left, it says so and flies the best there is; and with the wheels down it takes whatever ground you tell it of for a place to land.
*Check:* fly at a hillside with the wheels up, and with them down.

**8 · Then make it yours.** Sound (`Picture.sound`, and `OnMachOne`), its lamps, vapour, a shadow, Nanite. `Unreal/README.md` ends with what it lacks.

## A guest's manners

The plugin keeps to these. If you write your own, or change it, do too:

- **Nothing of its own that the host did not ask for**: no game mode, no level, no project setting, no config file, no default pawn, nothing that is there before it is begun but one small subsystem.
- **One thing to spawn, one call to begin, one to end.** Ending twice does no harm; ending because the level ends must work like any other.
- **Everything borrowed is given back as it was found**: the view, the cursor, the keys. What the host has taken for itself in the meantime is the host's.
- **The sky, the light, the weather and the time are the host's**, and are neither changed nor asked for more than it needs.
- **While it is flown, the project must hold still.** A project that ends, or changes what it shows, at the first touch of a key or the mouse has to be told not to: ask `IsFlying()` there. The plugin takes the keys before the game's input hears them, but whatever reads the devices by other ways (raw input, the platform's own messages, a timer of idleness) does not go by it and will still see them.
- **It must cost nothing when it is not there.** Away, it does not tick.
