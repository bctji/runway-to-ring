# 2 · The guard, and why it can promise

**What it is.** The craft cannot be flown into the ground, whatever the hands do; and whoever flies well never meets it. It takes the craft at the last moment at which there is
still a way out, and gives it back as soon as the way is safe.

**The one question.** The guard knows one way out, the recovery R (page 3): a law that gives the controls *from the state alone*. Each step it asks:

> If the pilot's step is taken, and R is flown from where it leads, does every part of the craft stay clear of the ground?

If so the pilot's step stands and nobody is told. If not, R's step is flown instead.

**Why that is a promise.** Call a state *safe* if R, flown from it, stays clear all the way. Start in a safe one. Either the pilot's step leads to a safe state, and it is taken.
Or it does not, and R's step is taken; but R gives the controls from the state alone, so R from the next state is the rest of the same way, already found clear. Either way the next state
is safe. So, by induction, is every one after it, whatever the hands do and for however long.

Three things come free. It need not guess what the pilot will do next. It can wait for the *last* moment, because that is what it works out. And how the craft is flown does not matter: stick,
throttle, thrust vectoring are all just the state they lead to.

    each step:
        ahead = the core's own step from here, with the pilot's hands
        if clear(R from ahead):  take the pilot's step
        else:                    fly R's step; go on until the way is safe and the craft is upright, climbing and quiet

**What it rests on**, each to be measured and not hoped:

- *The model that looks ahead is not the craft.* Ours has six degrees of freedom, the force model's own expressions, the bells with their travel and rate, one evaluation a step and steps of 0.05 to
  0.3 s, short while the craft turns and shorter again the faster it goes past 400 m/s: some fifteen to a look. (A look at every step costs some 56 µs a step, where the step alone takes 4.) So it keeps **3 m, and 3 % of the height the recovery takes, 8 % for a slow one**, more in a wind, and 2 cm more for each m/s over 900, where a twentieth of a second is a long way. Over 3,600 states,
  thrown any way and tumbling, the craft never came lower than the look had said by more than that.
- *Forks.* From nearly upside down, a hair decides which way round the recovery rolls. There the pilot's own way is followed eight steps on, and the craft is taken before the fork and not at it.
- *It need not look every step.* Measure, over flights thrown about, how much clearance hands can use up in a time t, and look again when they could have used up what is left. Upright and
  shallow, V in m/s: `2.5 + (sink · (1 + V/370) + (25 + 60 t) · max(1, V/200)) · t` metres. Never longer than 30 steps near the ground. Level at 200 m it looks 1.7 times a second.
- *It must start safe.* Switched on too late it flies the best it has, and says that this may not be enough.

**Its manners.** A landing is not a crash: with the wheels down, shallow, upright, slower than 160 m/s, it lets the craft down onto any ground, and takes only a touch over 6.5 m/s of sink, a wing or the
tail about to scrape. On its wheels it only keeps the craft from going over. It gives the craft back when it is upright, climbing, turning little, and the wing can give 1.7 g. The pilot is shown the moment
coming: two marks that close on each other as the seconds run out in which they could still pull out themselves, and meet when it has the craft.

**Hills.** The same argument, with the ground's height asked of the host at each place of the look, and the craft's own outline held against it. The recovery climbs *over* what is in its way (page 3). It asks for the
highest of the ground between two looks, so that no crest stands unseen between them, and does not count on 6 mm for each metre of the way there.

**Where it cannot promise:** a gust, which it cannot know and only leaves room for; a craft with nothing to burn and neither height nor speed left to trade; and a ground that is not as it was told. There it flies the best it has.

**What came of it**, by the core's own tests: hands thrown about from 60, 200 and 1,500 m, 1,270 flights, 22 hours: none crashed; with thrust vectoring, 1,000 flights, 17 hours: none. The stick held forward
for ten minutes: 169 skips over the ground, 5.0 m clear at the least. A good pilot, 33 flights, down to 8 m at 200 m/s: never met it. `Proof/`: *dive*, *mountains*.

**In the source.** `core/guard.cpp`: `KEEP = 3.0, KEEP_OF_LOST = 0.03, KEEP_OF_SLOW = 0.05`, `KEEP_SWIFT = 0.02, SWIFT_FROM = 900`, `EDGE = 8`, `ALONE_MOST = 30`, `STEP_LEAST = 0.05, STEP_MOST = 0.3`, `STEP_SWIFT = 400`, `HARD = 6.5, SOFT = 3.0, TOUCH = 1.2`,
`LAND_SPEED = 160`, `WING_FLIES = 1.7`, `DOUBT = 0.006`, `2.5 + (sink + (25 + 60 * t) * quick) * t`, `(1 + L.tas / 370)`. The argument in full stands at the top of `core/orbit_guard.h`
