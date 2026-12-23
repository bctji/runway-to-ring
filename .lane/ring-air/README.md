# Lane ring-air: working notes, to pick the work up again

Not part of the product: a working file of this branch. The integrating session drops `.lane/` when it merges
(this lane removes it before its last handover). **On resuming, or after a compaction: read this file first,
then `git log --oneline -15`, `git status`, `git fetch origin`, and the message box (ReadNotifications).**

Last brought up to date: 2026-12-23 21:25 UTC.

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

- [x] Setup, both builds, baseline green (203 of 203).
- [ ] The "contracts: ..." commit on origin/orbit-sketch: not there at 21:23. Rebase onto it before touching shared
      files; adapt the stand-in names (`s.world`, `openWorld()`, `OC_YOKE_INNER_M/OUTER_M/WIDTH_M`, `OC_DOCK_HIT_YOKE`).
- [x] Drafted in the working tree: `touchOpenBand` (dock.cpp), `overFloor`, `topUnder`, the take-off from any spot
      (`spotFrom`, `siteOf`, `spokeBehind`; deck.cpp, deck_state.h: `spot`, `spotTh`, `spotC`).
- [x] Drafted in `dev/`: `ring_air.cpp`, the force in `deriv` (`airPush` factored out), the air data in `localOf`, the
      suck-down, the feed-forward (`ringPush` in `vectored` and `learnDrive`), the pilot's air law over the Ring's floor
      (`overRingFloor`).
- [ ] Fit to the contract, tests, push the shape, message the integrating session.

## Decisions taken

- In the layer the Ring's air stands in place of the Earth's (4e-13 of it at 500 km), so RA5 is exact. Above 50 m the
  air data is the Earth's, as before: TAS steps from about 7,100 m/s to the Ring's at the skin.
- Pressure is p0 times sigma, so that p(0) is 101,325 exactly (rho Rs T is 1.5e-8 of itself off).
- `vectored()` takes the Ring's push off the force it is asked for, so every deck law gets the feed-forward: **the
  autoland must not take it off again.** `learnDrive`'s model has it too, or the crew learns the air as its drive's error.
- The damping moment is against the air's own turn (`w` less the Ring's), in `deriv` and `rateLoop` alike.
- L.up, pitch, roll and heading stay the Earth's in the readouts; the hand-flying air law alone uses the floor's horizon.
- The deck crew keeps its refusals at the sector's ends in the open world (nothing hovers low through the town).
- Take-off from off a pad: straight up where the craft is; under a yoke, moved to its antispinward side; with a spoke
  within 1,500 m antispinward the plan keeps out of the spokes' plane from the start.

## Measured (native, drafts)

| what | number |
|---|---|
| the crew's landing from the hold point, roofed / open, no air | 118.8 s, 711.3 kg, sink 0.296 m/s, the same to the digit |
| the same with the air and no feed-forward | sink 0.456 m/s without suck-down, 0.685 (firm) with it, 0.903 doubled |
| with the feed-forward | 118.5 s, 703.2 kg, sink 0.299 m/s, 0.99 m off; 0.301 doubled |
| take-offs from every 2 deg of the floor at 5 places across (150) | none crashed; mean 862 kg, most 1,531 (under a yoke) |
| hand landings at 10 angles, under yokes and by the walls | all down at 0.308 m/s |
| wing-borne, 100 m/s antispinward, 4 deg nose up, 5 % thrust | climbs to the skin and rides it at 39 m, level, 0.26 g |

## Next

1. Contracts: fetch, rebase, adapt, build, `ctest`, fingerprint against the baseline, commit, push, message.
2. The air for real, with tests RA1 to RA6, RA14, RA16 in the contract's test file.
3. The stretch list.
