# 8 · Steps, frames, and drawing between them

Most of what makes a flight in a game *shake* is here, and none of it is hard.

**The flight goes in steps of its own.** 0.02 s, always, whatever the screen does. A rate reckoned over 40 ms is another rate, and the laws of page 1 were tuned at fifty a second. So a frame does not advance the flight by the time it took. It adds its time to a *debt*, and the whole steps in the debt are run:

    debt += the frame's time (no more than 0.25 s of it)
    steps = floor(debt / 0.02)
    if steps > 5: run 5 and forget the rest      a machine that stumbled does not have it made up in a burst
    else:         run them, debt -= 0.02 · steps
    f = debt / 0.02                              0 to 1: how far past the last step the clock stands

**The picture stands between two steps.** At 60 frames a second a frame falls now one step on, now two. Drawn at the last step, the craft would stand still for a frame and jump in the next; at 300 m/s it goes six metres in a step. So draw it at `before + f (now - before)`: places along the straight line, attitudes round the least turn (slerp), numbers that are shown likewise. That is one step
late, which nobody feels, and off the true path by g t² / 8, half a millimetre.

**Everything in a frame is of the same moment.** The craft, the eye that follows it, the plume, the words on the glass, the ground under it, are all worked out from *one* pair of steps and *one* f. A camera moved by one clock and a craft by another is the shake everybody knows.

**The same hands at the same steps give the same flight**, to the last bit, in one build. So a flight is a list of what the hands did and at which step; it can be flown again, sent to somebody, stopped and gone on with. That is what `Proof/` rests on, and it costs only this: nothing in the flight may read a clock, a random number without a seed, or a frame's length.

**Large numbers.** An engine's place in 32-bit floats is good to half a metre at 6,000 km. Keep the flight in 64 bits and in axes of its own, take the *difference* between the thing and the eye there, and hand over only that. In Unreal 5 a world's places are 64-bit (large world coordinates), but a mesh's corners and a shader's are not: keep the craft's corners about its own middle.

**A thread of its own** is worth having but not needed. The core is one flight in one process and is called from one thread at a time; the guard's looks make now and then a step dear (5 to 8 ms the slowest of 27,000 among steep mountains, where most take a few microseconds), and a thread keeps that out of the frame. The plugin has one: it is given the frame's time, runs the steps, and the frame waits for it no longer than 2 ms, or carries the picture on
along its line for five steps at most.

**The ground, from another thread.** The core asks for the ground's height tens to hundreds of times a step and wants the same answer to the same question. So the game keeps two grids of heights about the craft, a fine one near it (38 m from point to point, 0.9 km out and more) and a coarse one (300 m, 14 km out), filled some places a frame on its own thread; the coarse one keeps the *highest* of five places for each point, for what is not looked at must not be lower than what is told.

**In the source.** `unreal/RunwayToRing/Source/RunwayToRing/Public/Bridge/Clock.h`: `std::fmin(seconds, 0.25)`, `std::fmax(5.0, std::ceil(warp_ * 0.1 / OC_DT))`. `.../Bridge/Moment.h`: `AHEAD_STEPS = 5`. `.../Bridge/Ground.h`: `HIGHEST = 9000`. In the plugin they are in `Source/Spaceplane/Public/Bridge`
