# Web 28 | The Flight You Keep

[Controls](play-28.md) · [Web 27 homecoming](build-27.md) · [Shared world](build-26.md)

## Build

Run `npm ci` and `node tools/web-edition.mjs` at the repository root. The standalone under `build-web/index.html` should match the copy in `play/runway-to-ring.html` byte for byte. The Web 27 C++ flight core and both generated engines are unchanged. If translations change, refresh the bundled subset with `tools/rebuild-cjk20.py` using the same approved Noto source as before.

The title offers **Flight album**. The URL query `?album` opens a visit at the Riviera pool. Add `&vr` for the immersive entry button. The existing `?homecoming` and `?homecoming=sonic` routes fly a live arrival. The album also works from a regular house or hotel visit.

## Data boundaries

- The Black Box rolls old recordings out as before. Choosing a favorite copies the selected compatible motion track, the relevant events, ground samples and compact equipment history into a separate local IndexedDB. An album item has no path to restore a simulation snapshot or send flight commands. A film is limited to 300 seconds of observed history. The selected recorder length determines how much is available.
- The camera takes a single picture of the rendered view. Flat screens use the finished game canvas before the browser composites its interface. The left-eye path reuses the tracked projection and world passes in a separate color target before drawing hands and menus. The shader emits display colors once. There is no permission request for a device camera.
- A print is a surface inside the same property seen through the windows. Its matte preserves the photograph's aspect ratio. The catalog and each changed item commit in a single transaction. Moving a print releases the old wall. A competing change invalidates a stale edit. Storage errors remain visible. An album holds up to twelve photographs and four flights. Each photograph is capped at 3 MiB and each flight at 9 MiB of motion and equipment. The browser can impose a smaller quota.
- The album stores a link from a swimming photograph to a parked flight only through the matching departure identity and the actual interval covered by the recording. Choosing to revisit validates a stored pool position before using it. It opens the recording up to six seconds before the photo. There is no change to the aircraft's fuel, condition, arrival authority or live landing count.
- Original flight playback uses Ring coordinates and current lighting with the visitor's moving ears. The clearly labeled local option relocates an airborne portion of the maneuver and preserves its speed and attitude. A delayed start uses simulation seconds. Pool entry is a one-shot dry-to-wet transition. Leaving the visit cancels a pending cue. Pausing only the replay leaves the world running. A fresh dispatch excludes simultaneous personal shows until parking.

## Checks

Use `node tools/web-check.mjs` for the entire test list, including earlier editions. QUICK07_DOM=1 enables the legacy browser strip test when Chrome and the `qa` dependencies are installed. The focused command `node tools/web-check.mjs album28 pass24 homecoming27 i18n-desktop20` checks recording independence, both flight engines, menus and translations.

For UI checks, run `npm ci` inside `qa`, then run the following individually at the repository root with Chrome and WebGL. On Windows with a Direct3D adapter set RING_QA_D3D=1. Browser tests use separate ephemeral profiles. The flight test intentionally deletes the recording created by that test in its own isolated profile to verify a saved favorite survives.

```text
node qa/album28.mjs proof/photos play/runway-to-ring.html en
node qa/album28.mjs proof/phone play/runway-to-ring.html es --phone
node qa/album28-xr.mjs proof/eyes play/runway-to-ring.html zh-Hans
node qa/album28.mjs proof/flight play/runway-to-ring.html en --flight
node qa/album28.mjs proof/waves play/runway-to-ring.html es --flight --sonic
node qa/entry27.mjs proof/menu play/runway-to-ring.html
```

Inspect the image saved by the simulated headset as well as both eye views and the framed print. Verify sound graph events, a one-time cue and an unchanged parked aircraft. The WebXR driver tests head movement and controller interaction. Performance, comfort and sound on a physical Quest 3 need a real headset.
