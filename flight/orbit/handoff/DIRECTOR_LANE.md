# The director's lane

The brief, in a sentence: make the flight director what the owner describes: a goal a person chooses, and from then
on, from wherever the craft is, one unbroken set of cues to chase until the goal is reached, made for a human hand.
Its parts, in order: (a) the goal in the core; (b) no silent stretch near the Ring; (c) within reach, or not, with
the propellant aboard; (d) cues made for a hand; (e) on the page; (f) a page for Unreal in `unreal/package/Ideas/`.

## Decided, and why

- **No goal said is a goal of its own, `OC_FD_GOAL_CREW`, and it is what the director was.** `orbit_run 10 760` hashes
  the director's memory beside the crew, and every recorded flight replays through it. So nothing changes until a goal
  is said, the goal's fields are in the hash only from then, and "only playing" is a goal one says (`OC_FD_GOAL_NONE`).
  The page says a goal at every start; the core alone starts as it always has.
- **The goal's readouts are a block of their own** (`oc_fd_out`, `OC_FDO_*`), so that `oc_out`'s length and the
  fingerprint's `out=` column stand.
- **Under a goal, a crew that flies is still shown as it was** (its own command); the goal steers what a person is shown.
- **The leg is a function of the state and two latches** (`orbit`, `reach`), never of a plan. The one thing carried
  from step to step is the shadowed law's own memory, which that law makes again from where the craft is.
- **The climb's leg ends when the climb's guidance has cut its engine**, not when the periapsis passes 150 km
  (which is 8 s sooner, on 507 x 176 km).
- **Docked or wrecked the core does not step a law**, so the director is not asked there: the leg is worked out as the
  readouts are written.

- **Near the Ring the cue names a hold** (`OC_FDO_HOLD`) and leaves the attitude to it, as the crew's docking by hand
  always has (`test_dock`'s hand): the hands fly translation. The attitude it aims at is read out too, in the craft's
  axes, for whoever wants to turn it by hand.
- **The laws say what they wanted through a scratch** (`drift`, beside `aim`): two lines in `approach`, `dockCrew` and
  `depart`. No flight changes; without it the director would have had to copy each law's arithmetic.
- **The made-up hand on the keys taps**: as long as makes up what it saw wanting, then waits until it has seen what
  the tap did. Held keys with a bang-bang rule ring at 0.5 m/s2 times the delay, 0.15 m/s at 0.3 s, which is outside
  the catch; nobody flies thrusters so.

- **Where no hand can fly, the director says "call the crew" and shows nothing.** Tried first: the autoland's capture
  shown to a made-up hand as attitude and throttle. It never left the hub: the plan's pushes are the swivelled drive's and
  the small thrusters', along a plan in time. So `OC_FDO_ACT`, and `OC_FDO_HAND` for when to take the craft back.
- **Near the Ring the craft is at the Ring** (`whereItStands`): the orbit's numbers mean nothing inside the wheel.

- **8 is the goal's key; Shift-8 keeps the old switch** (when it shows). Every letter and digit was taken. 8 was the
  director's; what a person wants of it is to say where they are going, and "off" is now also a goal (only flying).
  `input.test.mjs` already held Shift-8 to `fd`.
- **The page's default is no goal said** at a start that is a flight (the tour, the jobs and every page test see the
  director as it was) and **only flying** at a start that is a place to fly about in (the stranger's complaint).

- **Reach is the rocket equation and a table of the crew's climb's losses**, not a flight flown ahead: a look ahead
  of the whole climb is 37,000 steps, too dear at every step, and one kept between steps would be state outside the
  state. The insertion's own plan was tried for the last stretch and misled (its burn is capped at the tank).

- **A fixed lead into the flare, 0.8 s.** 1.2 and 1.6 s were tried: the hand 0.3 s late then floats to 730 m past the
  threshold and comes down at 2.8 and 3.8 m/s. No one number fits every lateness; a lead that follows the hand would
  need the director to know the hand, which it does not.
- **The made-up hand on keys taps here too.** Held keys with a dead band ring and never arrive (the first table had
  them all lost); nobody flies so. The tapping hand reaches orbit on the old cues as well, so that is no gain of the
  shaping's and the README does not claim it.

## Where it stands

(a) is done: `oc_fd_goal`, `legFor`, five `goal_*` tests, the Unreal bridge's `director-goal` and `Snapshot::fd`.
The hash is 7b2cae00 and the fingerprint is what it was.

(b), first part, is done: the docking from anywhere within reach (`shadowDock`), the flight home's way out, the
thrusters' cue (`OC_FDO_HOLD` on), `docked_by_the_cues` and `leaves_the_ring_by_the_cues`.

(b), second part, is done: a pad, in the open Ring (`wayIn`) and the roofed one, the lift from a pad, the acts.
`landed_in_the_ring_by_the_cues`.

(e) is done in its first form: the key and the button, the line, the thrusters' box, the reticle's arrow, a phone.

(c) is done for the drive's propellant: `withinReach`, `says_when_out_of_reach`. Not for the glide home.

## Next

(d) is done as far as the README's table says, and (f): `unreal/package/Ideas/9-the-flight-director.md`.

Left, in the order I would take them: the roll where the insertion begins (the hand-flying law's, in `pilot()`: the
director cannot cure it); the flare on keys and for a hand a second late (a flare of the director's own, by sink rate
against height, in place of the lead); the glide home's reach; a law a hand can fly from the hub to the fix (the
autoland's lane); a page test that presses 8 and flies. The rendezvous
lane's law, when it stands, is the leg `OC_FD_LEG_RENDEZVOUS`.
