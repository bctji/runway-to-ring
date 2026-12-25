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

## Where it stands

(a) is done: `oc_fd_goal`, `legFor`, five `goal_*` tests, the Unreal bridge's `director-goal` and `Snapshot::fd`.
The hash is 7b2cae00 and the fingerprint is what it was.

## Next

(b): shadows of the approach, the docking, the deck's landing and take-off, the autoland from the hold point, and the
flight home's way out, with the small thrusters' part of the cue (which way to push, how fast to be closing) as readouts.
Then (c) to (f). The rendezvous lane's law, when it stands, is the leg `OC_FD_LEG_RENDEZVOUS`.
