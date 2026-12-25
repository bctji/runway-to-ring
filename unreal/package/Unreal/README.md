# The plugin

`Plugins/Spaceplane` is a whole plugin for **Unreal Engine 5.8**: one module, the core inside it, the craft's own file beside it. It is a guest: nothing of the project it is put into has to change.

**No Unreal has ever compiled it.** It was written on a machine without one, from Epic's 5.8 documentation, and compiled and played there only against stand-ins of our own for the engine's headers. The stand-ins say that it does what it means to *if* the engine is as the pages have it. So expect some errors at the first build, small ones, in the files named `Spaceplane*` and `SSpaceplane*`. The other
parts, `Bridge/` and `OrbitCore/`, have no engine in them and are tested to the bit.

## Where to look first when it does not build

Everything here is from a page of the 5.8 reference but for these, which are from memory:

| what | where |
|---|---|
| the signatures of `OnPaint` and `ComputeDesiredSize`, which no page prints | `SSpaceplaneDisplay.h` |
| that a camera has `bOverrideAspectRatioAxisConstraint` and `AspectRatioAxisConstraint` | the constructor in `Spaceplane.cpp` |
| that `/Engine/BasicShapes/BasicShapeMaterial` has a colour named `Color` (a post on Epic's forum says so) | `SpaceplaneShapes.cpp` |
| `unreal.MaterialFactoryNew`, `unreal.CustomInput`, the plain expression classes | `Content/Python/make_craft.py` |
| the names of the two editor plugins the script wants, `PythonScriptPlugin` and `EditorScriptingUtilities` | your `.uproject` |

If the build stops at **the core** ("needs precise floating point"), the module's `FPSemantics` in `Spaceplane.Build.cs` has been lost. If it stops at the **shadowing of names** or an unused variable in `Bridge/` or `OrbitCore/`, `Private/Quiet.h` and `Private/Core/CoreSource.h` are where such warnings are put to rest: add to them, and leave the files themselves as they are, or the hash no longer means anything.

## The doors

    #include "SpaceplaneSubsystem.h"

    USpaceplaneSubsystem* Door = USpaceplaneSubsystem::Of(this);         // any object that is in the world
    Door->SetEarth(FSpaceplaneEarth::Ball(Centre, Turn, 6371000.0));     // once: where your Earth is (below)
    Door->Begin(46.5, 8.0, 40.0, 3000.0, 220.0);                         // latitude, longitude, heading; m over the sea; m/s; with 0 m/s it stands on the ground there
    Door->IsFlying();                                                    // from Begin until it is left
    Door->End();                                                         // or Escape

                                                                         // GetCraft() is null until the first Begin; from then on it is the same craft
    Door->GetCraft()->OnMachOne.AddUObject(this, &AMine::Boom);          // void Boom(bool bUp, double SpeedOfSound, double Height)
    Door->GetCraft()->OnDrawn.AddUObject(this, &AMine::Heard);           // every frame: void Heard(const rtr::Picture&, const rtr::Snapshot&), all the numbers there are
    Door->GetCraft()->OnBegun, OnLeft                                    // no arguments

In the console: `Spaceplane.Fly` begins where the player looks from and the way they look; `Spaceplane.Fly 46.5 8 40 3000 220` anywhere; `Spaceplane.Leave`. From a Blueprint: *Begin*, *Begin Here*, *End*, *Is Flying*.

**Your Earth** is three functions (`SpaceplaneEarth.h`):

- `Place(latitude, longitude, height)`: the transform there, X east, Y **south**, Z up, no scale. The craft, the eye and all else are laid on it;
- `Where(point)`: the other way about;
- `Ground(latitude, longitude)`: metres over the sea. Asked for a few dozen places a frame, on the game's thread, some 14 km off. Left empty, a line is traced down against what is `WorldStatic`, which finds only ground that is loaded with its collision; where it finds none it takes the sea to be there. **If your heights are in memory anywhere, give them here**: the guard is only as good as this.

`FSpaceplaneEarth::Map` and `::Ball` make the first two for a flat level and for a ball; an ellipsoid or a georeferenced globe gives its own. A world that says nothing is taken for a flat map with its origin where the flight begins.

## What it does while it flies

It takes the player's view (`SetViewTarget`, to a camera of its own), the keys (an input preprocessor, before the game hears them) and the mouse's cursor, and puts a display of its own over the picture. It possesses nothing. When it is left, each of these is as it was found; if you took the view for something of yours in the meantime, that is left as you have it. The console's key, everything typed into the console, and anything with Alt go by it. It touches no
game mode, level, setting, light, sky, weather or time.

| key | |
|---|---|
@KEYS@
| Escape | leave it |

A pad: the left stick pitch and roll, the right one sideways the rudder, the right trigger opens the throttle and the left one shuts it, the top button the gear, the right one the view, the small left one the brakes, the cross the small thrusters. The eye is the mouse's alone.

## What it is not, yet

- **It makes no sound.** The numbers for one are in every frame's `Picture.sound`.
- **The sonic boom is a line of words and a shake.** `Boom/` says what is coming and what can be done today.
- **No vapour over the wings**; `Ideas/7` has its sums, and `Picture` the numbers.
- **The craft is a procedural mesh**, one section to each material of each part, made as the game runs. It has no Nanite, nobody has seen what Lumen makes of it, and it has no collision (it never pushes anything of yours; the core has its own). For Nanite, import `Craft/spaceplane.glb` and put static meshes in the parts' place: the parts and their moves are the same, by name (`Craft/rig.json`).
- **Its shadow on the ground** is whatever your light makes of it; it carries lamps, but they light nothing.
- **Nothing for more than one player.** The core is one flight in a process.
