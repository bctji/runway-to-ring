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

## Where it stands

(a) is done: `oc_fd_goal`, `legFor`, five `goal_*` tests, the Unreal bridge's `director-goal` and `Snapshot::fd`.
The hash is 7b2cae00 and the fingerprint is what it was.

(b), first part, is done: the docking from anywhere within reach (`shadowDock`), the flight home's way out, the
thrusters' cue (`OC_FDO_HOLD` on), `docked_by_the_cues` and `leaves_the_ring_by_the_cues`.

(b), second part, is done: a pad, in the open Ring (`wayIn`) and the roofed one, the lift from a pad, the acts.
`landed_in_the_ring_by_the_cues`.

## Next

(e) before (c) and (d): nothing of the goal is on the page yet, and the owner sees only the page. The goal's key and
button, its name and one line of what comes next, the thrusters' cue in the docking display, nothing shown with no
goal. Then (c) within reach (the climb's propellant, the glide home), (d) the cues shaped for a hand (the 38 km step,
the flare, the reversals), (f) the page for Unreal. The rendezvous lane's law, when it stands, is the leg
`OC_FD_LEG_RENDEZVOUS`.
