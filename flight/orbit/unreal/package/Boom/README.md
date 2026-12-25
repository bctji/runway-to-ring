# The boom

**This folder's place is kept.** The sonic boom is being made anew, on the page first: a small, exact show that goes off each time the craft passes Mach 1 upward, seen, heard and felt. When that is finished it comes here whole, as things that can be played without a browser:

- the event as a **timetable**, from Mach 0.94 to the calm after it: curves in a file, the same that the page plays;
- the **picture** as parts Unreal has, each with its geometry, its material written out as HLSL for a custom node, the parameters that drive it and where it goes in the frame: the vapour's collar and disc, the two shells with the world bent behind them, the flash, the blur, the ring over the clouds, the cone that stays;
- the **shake and the camera**, as curves, for the cockpit and for the chase;
- the **sound** as files at 48 kHz, in layers, for several heights, with the times and the levels to mix them by;
- a **film** of the page's own, to hold it against.

Leave room for it: one event (`OnMachOne`), one place for the picture (a component on the craft and a pass after the scene), one for the sound.

## What is here already

What the core knows of it, which will not change:

| file | |
|---|---|
| `sound.csv` | by height: the air's temperature, the speed of sound, how hard the air pushes at Mach 1 there, how hard the buffet shakes |
| `buffet.csv` | the buffet by the Mach number, from 0.85 to 1.10 |
| `on-the-ground.csv` | what somebody under the craft's track hears: how hard, the time between the two cracks, how long after the craft has gone over and how far off it is by then; from 0.3 to 20 km and Mach 1.05 to 3 |

and in every step, from `oc_boom_out()` (in the plugin `Snapshot.boom`, given to whoever listens to `OnDrawn`):

| when | what to go by |
|---|---|
| the shaking before | `OC_BOOM_BUFFET`, 0 to 1, by the Mach number and the air's push |
| **the moment** | `OC_BOOM_CROSSINGS` goes up by one: the craft has passed Mach 1 upward, at `OC_BOOM_CROSS_T`, `OC_BOOM_CROSS_ALT`, with sound going `OC_BOOM_CROSS_TAS` there. `OC_BOOM_DOWNS` when it slows through it again. In the plugin: `OnMachOne` |
| the cone after it | `OC_BOOM_CONE_DEG`, its half angle; the shocks stand on the nose and on the tail, 34 m apart |
| the ground | `OC_BOOM_GROUND_*`: where, when and how hard the shock that leaves the craft now comes down, for a line of dust that runs along under it |
| somebody listening | `oc_boom_ear(...)` puts a listener anywhere; `OC_BOOM_EAR_NEXT_T` is when the next shock reaches them and `OC_BOOM_EAR_NEXT_DP` how hard. Until then they hear *nothing* of the craft: that silence is half of it |

`Ideas/6` has the sums, on a page. **For now**, a host that wants something at once has everything to set it off with: at `OnMachOne(true, ...)` a flash, a shudder of the camera of a tenth of a second and two cracks 0.1 to 0.2 s apart (`on-the-ground.csv`), and it will be at the right moment, to the step.
