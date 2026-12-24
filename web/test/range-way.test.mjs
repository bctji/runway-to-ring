// The Way flown by hand on the page's own core, as WebAssembly, by the pilot that flies the films (tools/range_pilot.mjs): from the start point round to
// where it began, with calm hands, and with nobody's help. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pilot } from '../../tools/range_pilot.mjs';
import { Core, START } from '../src/core.js';
import { RangeLand, mapFrom } from '../src/range-land.js';

const here = dirname(fileURLToPath(import.meta.url)), built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no module at ${built}: build it first`;

test('from the start point round the Way and back, by hand', { skip }, async () => {
  const core = new Core(await createRequire(import.meta.url)(built)()), land = new RangeLand(core), map = mapFrom(START.lat, START.lon);
  core.reset();
  assert.equal(core.m._oc_scene(11), 1);
  core.m._oc_hands(0);
  core.read();
  const fly = pilot({ way: land.way, of: map.of, speed: 160, over: 130 });
  let round = 0, was = null, low = 1e9, off = 0, t = 0;
  for (; t < 520 && round < 57000 && !core.s.crashed; t += 0.02) {
    const h = fly(core.s);
    core.controls({ ...h, gear: false, brake: 0 });
    core.step(1);
    if (was !== null && h.off < 400) { const d = h.along - was; round += d < -20000 ? d + land.way[land.way.length - 1].along : d; if (round > 11000 && round < 22000) off = Math.max(off, h.off); }
    if (h.off < 400 || was !== null) was = h.along;
    if (Math.round(t * 50) % 5 === 0) low = Math.min(low, core.s.alt - land.height(core.s.lat, core.s.lon));
  }
  assert.ok(!core.s.crashed, `a wreck after ${(round / 1000).toFixed(1)} km`);
  assert.ok(round >= 57000, `${(round / 1000).toFixed(1)} km of it in ${t.toFixed(0)} s`);
  assert.ok(low > 25 && off < 90, `${low.toFixed(0)} m over the ground at the least, ${off.toFixed(0)} m off its line in the gorge at the most`);
});
