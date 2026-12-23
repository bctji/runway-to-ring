# Lane ring-air: working notes, to pick the work up again

Not part of the product: a working file of this branch. The integrating session drops `.lane/` when it merges
(this lane removes it before its last handover). **On resuming, or after a compaction: read this file first,
then `git log --oneline -15`, `git status`, `git fetch origin`, and the message box (ReadNotifications).**

Last brought up to date: 2026-12-23 22:25 UTC, after 2b8e55c (the wind).

## The task, in short

One lane of a parallel push on Runway to Ring (`flight/orbit`). This lane makes the open Ring real in the C++
core: `flight/orbit/handoff/RING_AIR_SPEC.md` steps A1, A2, A4 (sections 1 to 3; tests RA1 to RA6, RA14, RA16)
and decision D1, the open world's solid shape. Branch `lane/ring-air`, from `orbit-sketch`; push only there, no
pull request. The integrating session is session_01E4nrb6dFnatXPkspSD5nCm (send_message, under 300 words).

Order: (1) the shape, pushed and announced within the first hour, since the autoland lane waits for it; (2) the
air's force and air data in the turning frame, and the suck-down; (3) every readout of `orbit_ring_air.h`; (4) the
tests, each shown able to fail. Stretch, in order: where the jet strikes the floor and how hard; a gentle wind and
gusts in the Ring's frame, off by default; a craft flying fast through the layer.

Owned files: `core/ring_air.*`, `core/dock.cpp`, `deckBand()` and the gear's contact in `core/deck.cpp`, the air in
`core/orbit_core.cpp`'s `localOf` and `deriv`. Others' files: small changes only, listed in the report.

Rules that bind: roofed (the default), bit for bit as before (`orbit_run 10 760` ends 7b2cae00; `orbit_fingerprint`'s
3,985 lines have md5 4add6647b94a52c502dc90c39898ac97 natively at febed09); all state in `oc::State`, hashed; a test
with each change, shown able to fail; no number not run; nothing ported, provenance row for a new source; MIT only;
no personal names, e-mail addresses or model names in files; commit early, push after every commit.

Gate before handover, on the head merged with origin/orbit-sketch: ctest native and WebAssembly; every page test, one
file at a time; a README section; INVARIANTS rows with the known gaps; an attack by a fresh subagent, its finds fixed.

## Machine

- `bash flight/orbit/tools/setup.sh` once (done here; 5 min). WebAssembly shell: `source ~/toolchains/emsdk/emsdk_env.sh`.
- Baseline, untouched, at febed09: scratchpad `base/` (native build and `base_fp.txt`).
- Drafts: scratchpad `dev/`, a copy with stand-ins for the contract's names; experiments in `dev/exp/` (copies here in
  `exp/`, the core's draft as `draft.patch` against febed09). Native suite: 203 tests, 121 s on 4 cores.

## Where it stands

- [x] D1, the open world's shape (bb412a9), and A2/A4, the air's force, air data, suck-down, feed-forward (304922b):
      both merged into orbit-sketch by the integrating session.
- [x] README, INVARIANTS (O20 to O23, G24 to G28), provenance, "As built" in the specification.
- [x] The jet's strike on the floor, `OC_RA_JET_*` (9374fae); the sources read (NASA TM-86825, TM-102261, TN D-5690).
- [x] A wind over the open floor, `ring_wind.cpp`, off unless set (2b8e55c); 19 of 19 mutations caught.
- [x] Gate at e63320a: native 239, WebAssembly 239 (at 893e56e), all 39 page test files, one at a time.
- [ ] A fresh subagent's attack on the work (started 22:03): fix what it finds, then report the first handover.
- [ ] Told the integrating session (22:20): `boomSee` counts a false boom at the skin's top; the sonic-boom lane's to fix.
- [ ] Next, the wheels in the open Ring (see below), then the gate again and a second report.

## The wheels in the open Ring (in progress)

Found by trying: a take-off run on the wheels along the open floor, against the spin, already works by the physics alone
(half throttle, 85 m/s after 9 s and some 400 m, and the wings carry a third of a g). What it wants, open world only, the
roofed one bit for bit:
1. `Local::wheels` (localOf: `s.onGround || (L.inRing && s.deck.onDeck)`) in place of `s.onGround` in `airLaw` and `pilot()`,
   so that on the floor the hand-flying law flies by the floor's level from a standstill and does not weathercock.
2. The nose wheel steers in `deckGearLoad` and `tyres` (as `gearLoad`'s does), pilot only.
3. The touchdown judged as a runway's when the wheels roll: the drift across the wheels' way, the tilt the bank's.
4. Tests: a take-off run, a flight on the wings, a landing on the wheels to a stop, by `oc_controls` alone.

## Decisions taken

- In the layer the Ring's air stands in place of the Earth's (4e-13 of it at 500 km), so RA5 is exact. Above 50 m the
  air data is the Earth's, as before: TAS steps from about 7,100 m/s to the Ring's at the skin.
- The push fades to nothing in the Ring's air; over the Earth the model's old threshold of 0.5 m/s stays (bit for bit).
- The suck-down is the specification's less its value at 30 m, so that it begins from nothing (0.4 % of itself less).
- `lessAir` (deck_internal.h) takes the push off once for every deck law, led by the throttle's lag; `ringPush` is the
  crew's reckoning, `ringSuck` the jets'; both in `ring_air.cpp`. The autoland uses `lessAir` or it is wrong.
- The damping moment is against the air's own turn, in `deriv` and `rateLoop` alike.
- L.up, pitch, roll and heading stay the Earth's in the readouts; the hand-flying air law alone uses the floor's horizon
  (`ringFloor`), which turns, and the pull there.
- The deck crew keeps its refusals at the sector's ends in the open world.
- In a wind the crew reckons with the wind at the craft, now (its air data against its navigation), not the field ahead.
- Take-off from off a pad: straight up where the craft is; under a yoke, from beside it on the nearer side; with a spoke
  within 1,500 m antispinward the plan keeps out of the spokes' plane from the start.
- The context setting the integrating session asked for was made by the owner in this session itself; nothing to do.

## Measured (native)

| what | number |
|---|---|
| roofed | orbit_run 7b2cae00; orbit_fingerprint md5 4add6647b94a52c502dc90c39898ac97, as at febed09 |
| the contact against a separate model | 2,000,000 points, none different |
| take-offs from every 2 deg of the floor at 5 places across (150, 4 t of propellant) | none touched anything; 844 kg on the mean, about 1,500 from under a yoke |
| the crew's landing, the same 200 draws | roofed 198 (one firm, one crash: draw 40062), open 197 (two firm, the same crash); sink 0.312 / 0.318 m/s on the mean |
| without the feed-forward / without its lead | 5 of 40 / 38 of 40 |
| the turning frame's energy over a 12 s glide | falls by the drag's work to 2 parts in 10^7 |
| the hold at 80 m/s, 3.9 kPa | 20 m kept to 13 mm; braking, off by 2.7 m at most (21 without the feed-forward) |
| on the wings, 100 m/s against the spin | 0.33 g, rides the skin at 34 to 38 m |
| mutations | mut_shape.py 17 of 17, mut_air.py 24 of 24, mut_wind.py 19 of 19 caught |
| the hover's jet, 200 / 60 / 40 / 20 / 3 m up | 68 / 12 / 4.3 / 1.8 / 1.2 m to half its pressure; 17 Pa to 53 kPa; dust to 0 / 34 / 46 / 51 / 53 m |
| 24 landings in winds to 16 m/s; the hold in the strongest | all inside every tolerance; within 3 mm for a minute (1.8 m blind to it) |

## Tools here

`quick.sh "test_x name" ...` builds the working tree in a side copy and runs tests side by side; `exp.sh name args` builds
an experiment of `exp/` (kept in the scratchpad's exp/) against it; `mutate.py file` runs a mutation file over four copies.
