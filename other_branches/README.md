# other_branches

What was made in this push and is **not in `main`**: one file a branch. Each is also a real branch of this repository
(`lanes/<name>`), with its commits and its lane's notes; these files are the same changes as plain diffs, for whoever
would rather read them, or apply them, from here.

Two kinds of file:

- `<name>.diff`: what merging the branch into `main` would change. It merges without a conflict:
  `git merge lanes/<name>`, or `git apply other_branches/<name>.diff`.
- `<name>.from-<commit>.diff`: the branch's changes since that commit of `main`'s history. Merged into `main` it meets a
  conflict in the files the table names (lists and notes, not the flight's code): `git merge lanes/<name>` and settle
  those by hand.

**None of these has been flown on the combined line.** Each was tested by its own lane, on its own line, as the table
says. A change to the guard or to the core goes into `main` only after what `flight/orbit/CONTINUE.md` asks of it: the
build in all three ways, the reference flight, the guard's tests, the whole list of held keys, every kind of attack.

| file | what it is | by its own lane | before it goes in |
|---|---|---|---|
| `guard-under-crews-final.from-a959f00f.diff` | **The guard under the autopilots as under hands** (`core/guard_crew.cpp`), as the owner asked. | All 44 of the autopilots' own flights the same to the bit with it; "home" called in the climb: 6 of 12 wrecked without it, none with; 11 new tests green natively and as WebAssembly. | Conflict: `INVARIANTS.md` (rows of a table). After merging, look at `silentFor` in `guard.cpp`: the `OC_GUARD_NO_CREW` return must be gone and the other lane's change kept. Then the guard's whole attack set, `.lane/integration/crews.cpp`, the page's tests. |
| `ring-guard-final.diff` | **Three mends for the Ring's own guard**; read `handoff/RING_GUARD_LANE.md` on the branch first. | With all three, of 280 fast hostile flights none wrecked with propellant (8 before) and 20 takes over 9 g (203 before). Mends 1 and 2 green natively and as WebAssembly; mend 3 natively only; the last commit is WIP. | Never mend 1 without mend 2. Mend 3's remaining tests, `attack ring`, the page's tests. |
| `director-6.diff` | **The flight director's cues shaped for a hand** (they do not jump; the flare is asked 0.8 s sooner; a rudder cue on the ground), and the Unreal page `Ideas/9`. | Cures a hard landing for a stick up to 0.6 s late (sink 4.3 to 1.1 m/s) and, by its own table, nothing else. fd 20 of 20 natively and as WebAssembly; page fd, fd-goal, input, hud, front green. | The fd tests and the page's tests on the combined line. |
| `rendezvous-5.diff` | **The price of time as one number** (`oc_rdv_price`): hours against propellant on the way to the Ring. | 450 km behind the Ring: free, 17.4 h and 33 kg; at 30 m/s an hour, 1.5 h and 60 kg. 14 rendezvous tests natively; the price test the same as WebAssembly. | The rendezvous and fd tests on the combined line. |
| `autoland-gaps-9.from-578d7d15.diff` | **The Ring's autoland taken from far more of the air**; a hand's take on the way in; a sliding craft not set down. | Of 1,982 calls 529 are taken and all land (347 before), none wrecked. Natively 298 of 298 and as WebAssembly 174 of 174 on its eighth commit; the ninth (tests and words) natively only. Of 100 deliberate faults its tests catch 82. | Conflict: `INVARIANTS.md`. The autoland's tests and page files on the combined line. |
| `guard-attacks-6.from-a3937f97.diff` | **Another mend for the wreck of the held stick**, in `guardPilot` (the one in `main` is in `judgeAs`). An alternative: not to go in beside the other without both being flown together. | It mends that wreck; of the 2,160 held-key flights one other is then lost in the tank's last 15 s (#372); three looks for one where a craft is slow near things. | Conflict: `handoff/GUARD_ATTACKS.md` (notes). |
| `storm-4.from-952a4a40.diff` | **A hurricane over the Gulf**: in the core, and seen on the page; not heard, and no job in it. `handoff/STORM.md` on the branch. | Its own tests 9 of 9 on the page and 16 of 16 in the core; it costs 1.37 to 1.67 times the frame in the rain bands, over the bound of 1.3; rough up close. | Conflicts: `README.md`, the Unreal bridge's `Readouts.h`, `web/src/features.js` (lists). Its cost; the whole suites. |
| `shore-3-wip.diff` | **The great wave over the island's dunes**, half done, in the core only. | test_shore 12 of 15 with it. | Not as it is: WIP. |
| `wave-look.from-22a4f8bf.diff` | **Rows of foam on the great wave's face**, left out when the wave's mist was merged. | Its lane's stills. | Conflict: `INVARIANTS.md`. To be looked at before it is taken. |

Not here, because nothing of them is missing from `main`: every other `lanes/*` branch. Their work is merged;
`lanes/storm`, `lanes/storm-3` and `lanes/guard-handback` are earlier states of branches above, or of what is merged.
