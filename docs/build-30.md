# Web 30 · The Flight That Might Have Been

[Play instructions](play-30.md) · [Web 29 scene records and branches](build-29.md) · [Web 28 album](build-28.md)

## Reproduce

Run `npm ci`, then `node tools/web-edition.mjs` from the repository root. Verify that `build-web/index.html` and `play/runway-to-ring.html` match byte for byte. The two flight engines and C++ sources are unchanged from Web 29. The controller, input journal, camera, replay and comparison run around the same 50 Hz simulation. Translation changes may require rebuilding the included CJK font with `tools/rebuild-cjk20.py`. Use the pinned source described in the font directory.

## Pilot authority

A fixed district shutter on a live automatic homecoming can offer Branch as pilot. It needs both the original observed scene and the earlier flight checkpoints. The six possible choices depend on what was actually observed. The regular 29 visitor path remains a separate option. Older photos cannot supply additional milestone observations retroactively.

1. Recover the seed from the same flight engine and replay the crew from Dallas to a validated tick. A failed comparison keeps the controls locked. On a match, transfer the same aircraft to a paused cockpit and rearm input pickup. Shared hand controllers remain tracked. Grips, stick edges and any pending gesture must be released again.
2. While the pilot owns the vehicle, only the manual kernel advances the flight. Each accepted input step includes pitch, bank, yaw, three translations, the lever, gear and brakes. Control modes, Guard, thrust vectoring and equipment requests are separate timestamped commands. The normal crew journal, vehicle stock and Black Box remain separate. A pause preserves the lever, brake and gear positions. Spring inputs recenter.
3. There are three independent pilot save slots. Re-entering a slot reconstructs the crew prefix and then the recorded manual inputs. A fresh browser load must recover the same physical state and traffic, clearances, inventory, switches and events. Concurrent changes invalidate the older writer. Attempts are bounded by time, input data, the device's storage and the sightline record. The clock ceiling is 270,000 manual ticks, or 90 simulated minutes. The journal can fill sooner with rapidly changing analog controls.
4. For an earlier attempt, replay the original prefix to the chosen starting tick and recheck before replacing the later controls in the slot. Keep existing photographs. Guard comparison repeats the requested portion with protection armed, omits subsequent disarm requests and stops at the previous end tick or a new terminal result. Its previous and current measurements appear in the flight report. The result can still be a loss.

## Shutter and replay

- The second camera samples accepted physical ticks. It inherits the original station time, observer and field of view. New headset exposures also retain the original measured left-eye offset and asymmetric optics. Legacy photos can only use the lens data they contain. A deliberate miss produces an image of the actual background. No accepted shutter means no picture.
- The pilot image is rendered separately from the live flight frame. The temporary view returns geometry, lights, lenses and scene attachments. Pool reflection owners use the same original shader and can leave in either order. A read-only reference mesh in the comparison cannot enter traffic, earn a reward, constitute a collision or produce another boom.
- The album stores a separate JPEG and bounded observation for each attempt. The slot, source photo and attempt number must match when committing. Changes to wall prints, including the optional side-by-side home layout, are transactional. Web 29 continues to see ordinary prints. Removing an alternate save leaves its photos in the album.
- The pilot record supports up to six seconds before the shutter and up to 240 seconds afterward. A supersonic event can have a further acoustic tail. The original is shown only where its measured observations or an explicitly matched flight favorite exist. Slower playback, frame steps, viewing the original, viewing the alternate and switching Then/Now are observer operations. The six viewpoints share the regular Ring and properties. Cockpit review displays recorded instruments and gives no authority to fly.
- The same site and browser profile hold the collection. JPEG export alone does not transfer simulation history. Clearing a site's storage can remove its records. Public gameplay works offline with no AI subscription or token.

## Checks

Install QA dependencies with `npm ci` from the `qa` directory and have Chrome available. Set `QUICK07_DOM=1` to include the browser strip test. On Windows set `RING_QA_D3D=1` for hardware WebGL. Run the following at the repository root, one graphical case at a time.

```
node tools/web-check.mjs
node tools/web-check.mjs baseline sortie30 alternate30 pilot30 branch29 memory29 album28
node qa/pilot-loop30.mjs proof/paired play/runway-to-ring.html en --name --low --together
node qa/pilot-resume30.mjs proof/recovery play/runway-to-ring.html es
node qa/pilot-resume30.mjs proof/guard play/runway-to-ring.html en --guard
node qa/pilot-xr30.mjs proof/visor play/runway-to-ring.html en --pass
node qa/pilot-xr30.mjs proof/empty-sky play/runway-to-ring.html zh-Hans
node qa/branch29.mjs proof/visitor play/runway-to-ring.html en --name --gate
```

The browser runs use temporary profiles and actual player actions. The headset rig supplies poses and controller input. Physical Quest comfort and performance need a separate check.
