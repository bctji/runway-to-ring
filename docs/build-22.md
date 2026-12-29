# Web 22 · Lunar command · build notes

Web 22 includes the existing flight engines, the crew trajectory, the lunar survey, controller support and the three languages. The additional terminal flight controller and trajectory study run as ES modules bundled into the game. See [controls](play-22.md) and [the inherited checks](build-21.md).

## Build and check

Use Node 26. Install both locked dependency lists with `npm ci` and `npm --prefix qa ci`, then run `npm run build`. The build uses both engines from web/generated and verifies their inclusion in the new page before writing the test copies to build-web-core. For changed translations, include the Web 22 sources when rebuilding the Chinese font. Compare the bundled page in build-web with the tracked copy in play. For a new build, review any difference before replacing the tracked copy.

```text
node tools/web-check.mjs pilot22 pilot22-physics pilot22-ui terminal22 nav22 nav22-chart bridge22
node tools/web-check.mjs
node qa/lunar-command22.mjs proof/drill22 build-web/index.html en
node qa/lunar-command22.mjs proof/flight22 build-web/index.html en --mission
```

The last two use the locked Playwright client and an installed Chrome. On Windows select D3D11 using RING_QA_D3D=1. The full Node suite can exercise optional DOM cases with QUICK07_DOM=1. The browser checks verify distinct framebuffer pixels, sampled controller edges and flight receipts. They cannot certify physical headset comfort, panel reach, thermal throttling or sound output on Quest.

## What changes hands

- The pilot can reserve the last part of an actual landing. The handover uses a completed integration step shortly before the final 22 seconds. The projector transforms position, velocity, mass, gear and attitude to a frame fixed to the Moon. Local X is forward, Y up and Z right. Velocity relative to the surface includes rotation. The local model uses inverse-square lunar gravity, rotation and vacuum propulsion at 50 Hz. Differential Earth tide is omitted during this short leg.
- Guidance requests acceleration. Engine slew, gimbal, shared main and attitude thrust, reserve and mass limit delivery. The display’s brake margin estimates vertical braking room. Guard independently predicts collision and compares a recovery using the actual stepper. An armed ship can run out of options. No collision system is active on a detached chart forecast.
- Contact uses surveyed terrain, stones, the pallet, the cache and the ship’s support and clearance geometry. The expedition always departs from the central apron. Only a stopped landing within 3 m can be aligned there by a time-charged positioning step. A survey landing needs a powered hop back. Save the contact before alignment. The earlier surface replay shows the actual terminal tape in three dimensions.
- At 120 m on the way out the spacecraft can join a powered transfer back to the established ascent. The join is a numerical trajectory checked for thrust, steering rate, fuel and clearance in two step sizes. It is committed only if the return forecast preserves the entry reserve. The original orbital clock is held during hand flight. Rejected branches do not resume it. Confirming the end of a live terminal attempt forfeits the held flight.
- The independent Orbit lab uses a spatial circular Earth–Moon model. A projected track or successful numerical return does not grant a flight receipt. The actual expedition retains the planar trajectory and the established entry alignment to the Dallas corridor.
