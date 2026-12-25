# The rendezvous lane

The brief, in a sentence: a crew's law that flies the craft from any orbit within reach to the Ring's hold point,
working out its way again from where the craft is as it goes, so that the director can show it and the autopilot
can fly it; and on the runway, what to do about the moment. Asked for on 2026-12-25, when the owner asked for a
flight director that is "never a fixed path": "no matter where I am or how off track I got, within reason, I can
still just follow the flight director and get back".

## What was decided, and why

- **A mode of its own, `OC_AUTO_RENDEZVOUS` (9), not `OC_AUTO_APPROACH` from far away.** Thirty-odd tests ask for
  the approach, and several hold that it is refused out of its reach; the fingerprint's flights use it. A new mode
  changes none of them. It ends by making itself the approach (`s.autoMode = OC_AUTO_APPROACH`) inside the
  approach's own gate, and asked for inside that gate it is the approach at once, so to a page it is one key.
- **Readouts in a block of their own (`oc_rdv_out`)**, not at the end of `oc_out`: `OC_COUNT` stays, and so do the
  fingerprint's `out=` digests.
- **Lambert's problem with whole turns, searched over two times.** One mechanism for phasing, heights, eccentric
  orbits and the plane: no cases. A plan is when to leave and when to arrive; its cost is the two burns and 30 m/s
  for each hour (chosen). The search is a few pairs a step: nothing waits.
- **The appointment, not the path, is what is kept.** Each step the velocity still to gain is solved from the
  craft's state. Hysteresis: another plan must be better by 10 m/s and a tenth.
- **It stops 8 km abeam the Ring**, square to the way it comes, on the port's side: a drive that does not light
  passes the Ring by, and the approach's own way round (`dockSafeAim`) takes it from there.
- **Arrivals slower than 40 m/s are the approach's thrusters'** (its own top speed), and are not in the plan's
  propellant; faster, the drive stops the craft and the plan counts it. So what it says it will have left is what
  it has (to 40 kg).
- **600 kg are kept for the flight home** (its dearest in the README's table is 562). A plan that spends them is
  taken only if none keeps them, and `OC_RDV_REACH` reads 2.

## What bit

- The two ways of Lambert's problem with whole turns are one path where the time is least, and a craft on its way
  crosses from the one to the other: asked for the plan's way alone, it was sent after the other path and burned
  500 kg. `solveNow` solves all four (the turns left, one fewer; both ways) and takes the one that asks next to
  nothing.
- Within 11.5 degrees of in line with the Earth's centre the velocity to gain is not to be believed (the plane is
  open). Nothing is begun there, and nothing is planned to leave or arrive there. That costs the tangent burns:
  INVARIANTS R5.
- A challenger weighed as stopping at the Ring's centre against an appointment that stops abeam it won every look.
  Both are weighed abeam now.

## For the flight director's lane

`core/rendezvous.h`: `rdvRefusal(s)`, `rdvBegin(s)` (the memory cleared, as when asked for), `rdvCrew(s, L,
&throttle)` (a step's commands: it sets the aim through `point()`, `s.rcs`, the throttle; and when the craft is
inside the approach's gate it sets `s.autoMode = OC_AUTO_APPROACH` on the copy and flies that step as the
approach), `rdvFill(s, memory, out)` (the readouts for any memory). The memory is `RdvState` (`s.rdv`), about 1.5
KB: keep a copy in `FdState` as `ret` and `land` are kept, put it into the copy's `s.rdv` before `rdvCrew` and take
it back after. Its phases: `OC_RDV_PH_*`. For a person the small thrusters' trims (`s.rcs` on the copy) are a cue
of their own, or left out: the stop by the Ring and the approach take up what they would have.

## Where it stands, and what is next

See the README's section "The rendezvous" for the numbers. Next: the runway (part d); then R5's gap.
