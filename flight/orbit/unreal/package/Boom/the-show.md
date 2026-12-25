# The boom

Every time the craft passes Mach 1 on its way up, this goes off: seen, heard and felt. It is all made by the page's own code, so what plays there can play here without a browser. **`curves/timeline.json` is the truth of it**, and `sounds/sounds.json` of the sounds; this page only says how they go together.

**When.** At the step at which the Mach number, by the speed of sound *there*, goes up through 1: `OnMachOne(true, ...)` in the plugin, `oc_boom_out()[OC_BOOM_CROSSINGS]` going up by one in the core. Every passage is one, however many there are; slowing down through it is none. All times below are seconds from there.

| at | what happens | what is heard |
|---|---|---|
@EVENTS@

**Before it** the cloud grows by the Mach number, from @CLOUD_FROM@ (`curves/cloud-before-by-mach.csv`), and the craft shakes by `OC_BOOM_BUFFET_G` (`curves/shake-by-buffet.csv`).

## The sounds

48 kHz, 24 bits. The one-shots are layers, each at its full level, for an engine to mix at the times above; those under `sounds/whole/` are ready to play, already mixed and through the page's ceiling, `0.80 tanh(1.5 x)`: put the same on the one-shots' sum, or play them no louder than their `play_at` says.

| file | what it is | how long | its bang in the file | play it at |
|---|---|---|---|---|
@SOUNDS@

- **In the cockpit** both slams come at once with the event: the hull is struck, no sound has to travel. **From outside** each is heard when its shell passes the ear: wait `(how far the eye is from where the shell was let go) / (the speed of sound there)`.
- **What makes it large is the quiet round it.** Duck everything else as the table says: a sound class mix or a submix does it. After Mach 1 the drive cannot catch the craft up any more, and is quieter for as long as it is faster than sound.
- Start a file so that its *bang*, not its beginning, falls on the moment.

## The curves

Each is a table: its first line names the columns, its first column is what it goes by. The columns of the cloud and of the shells are said in `curves/timeline.json`, under `columns`. (Unreal's own curve tables want such a table lying on its side, a row for each curve; a dozen lines of any language turn it.)

| file | by |
|---|---|
@CURVES@

**The camera:** `curves/camera-shake-by-seconds.csv` is the page's own shake for the two blows, as turns and shifts of the eye. The page gives the cockpit all of a blow, the camera behind the craft half, and any other none; and of the shaking before it (`curves/shake-by-buffet.csv`) the cockpit 0.8 and the camera behind all. For somebody who has asked their machine for less motion, the share that `curves/timeline.json` calls `calm_share`.

## The picture

Two shells of air, one from the nose and one from the tail, spheres that stay where they were let go and grow at the speed of sound; a disc of cloud that the craft punches through and lets go of; a rag of cloud that clings to it for a moment more; one frame's flash. Where each stands and how dense, wide, torn and bright it is at each moment is in the curves. The world behind a shell is bent: that is a distortion, by `bend`.
**Their materials are not written out for Unreal here yet.** That is the next thing to come; until then the numbers above are enough to build them from. @FILM@

## Who hears it on the ground

`on-the-ground.csv` and `sound.csv` are the core's own tables: how hard, how long between the two cracks, how long after the craft has gone over; the speed of sound by height. `buffet.csv` the shaking by the Mach number. `oc_boom_ear(...)` puts a listener anywhere, and `OC_BOOM_EAR_NEXT_T` is when the next shock reaches them: until then they hear nothing of the craft at all, and that silence is half of it. `Ideas/6` has the sums.
