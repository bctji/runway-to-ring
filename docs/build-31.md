# Rebuild and verify Second Chances

Start with the tagged source or the release Source ZIP. Node 26, npm and Chrome were used for the reference checks. From the repository root, run the following in order.

```
npm ci
node tools/web-edition.mjs
node tools/web-check.mjs baseline second31 checkpoint31 vault31 legacy31 depot31 lens31 xr-box31
```

The rebuild checks the retained flight Ring. The playable build is a single file at `build-web/index.html`. Compare it byte for byte with `play/runway-to-ring.html`. Prebuilt WebAssembly and JavaScript flight engines remain identical to Web 30. The browser build computes their identities from the exact packed bytes. [Earlier build notes](build-30.md) cover the photograph branches and the original engine sources.

## How the handoff works

- The 50 Hz Black Box still writes its ordinary observation record and short 3D film. The independent Web 31 journal records initial conditions, issued flight commands, control changes, modes and native checks at the accepted simulation boundaries. Seek uses the actual engine build on a separate aircraft. A replay of the verified prefix is mandatory on a cold load. Repeated seeks may reuse private, validated, RAM-only checkpoints of that very same build. No memory image from a save is installed into the simulator.
- A separate set of station, airport and consumables snapshots is taken every 1,500 ticks. Timed traffic observations, crew reservations, service transfers and controller changes fill the gaps. The original pilot, its clock and its Black Box remain suspended. The display binds to the selected aircraft and its own observations until handback. The cyan reference shares the ship's mesh. It interpolates display samples between stored poses and has no collision, occupancy, thrust or sound authority. Controls are enabled only after state verification and the new view is ready.
- The library keeps immutable originals and child records in a separate IndexedDB database. Writes check the serial and parent in one transaction. Earlier generations survive a failed or stale write. Browser storage and memory budgets still apply. Use **Keep this flight**, bookmark it or start a child before leaving. The 90-minute setting is a segment maximum. Continuous high-rate control changes can reach a command budget sooner. The recorder is for the native aircraft clock. A separate lunar cruise clock or EVA does not manufacture aircraft ticks.
- The Guard experiment uses the recorded flight requests and supported mode and equipment commands after takeover. It keeps Guard armed. It does not repeat irreversible transfers, spend the original depot's inventory or award campaign progress. A manual intervention can change later outcomes. After a recorded impact, the test centers the stick and holds the last lever for up to 600 more ticks. A positive recovery requires an actual intervention followed by sustained clear flight or a stop in the tested interval. A positive result is a practice observation, not an operational guarantee. The search refines the transition between tested survival and later impact. It does not establish a universal point of no return.
- Old observation-only reports can be replayed when the native opening and all required samples verify. Equipment changes, missing prefixes, missing film channels or a different engine can make verification impossible. Keep these recordings for review. Surrounding traffic and site inventory for converted flights start from reconstructed conditions. The original archive remains separate.

## Reproduce the checks

Install the QA dependencies with `npm ci --prefix qa`. Set `QUICK07_DOM=1` for the optional browser strip test. Windows hardware QA uses `RING_QA_D3D=1`. The complete registration is available with `node tools/web-check.mjs --list`. Run the browser cases serially with disposable profiles.

```
node tools/web-check.mjs
node qa/box-storage31.mjs
node qa/box-flight31.mjs proof/approach play/runway-to-ring.html en --film
node qa/box-flight31.mjs proof/guard play/runway-to-ring.html en --impact --low
node qa/box-flight31.mjs proof/crew play/runway-to-ring.html zh-Hans --crew --low
node qa/box-session31.mjs proof/nested play/runway-to-ring.html es
node qa/box-desk31.mjs proof/desk play/runway-to-ring.html en
node qa/box-xr31.mjs proof/visor play/runway-to-ring.html zh-Hans
node qa/box-legacy31.mjs proof/old play/runway-to-ring.html
node qa/box-legacy31.mjs proof/runway play/runway-to-ring.html --scene=runway --long
```

The legacy tests need the Web 30 commit locally or a path to its exact HTML using `--prior=path/to/web30.html`. The tests validate its SHA-256. The headset rig supplies poses, two views and controller input. Physical headset comfort and timing require an actual device.
