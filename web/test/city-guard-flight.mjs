// Common flight fixtures for the independent JS and C++ guard checks. MIT.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Core, DT, SAS } from '../src/core.js';
import { AUTOLAND_OUT } from '../src/autoland-hud.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { GUARD_OUT } from '../src/guard-hud.js';
import { RING_AIR_OUT, WIND_SEED } from '../src/ring-air.js';
import { TV_OUT } from '../src/tv-hud.js';

export const built = process.env.ORBIT_CORE ? resolve(process.env.ORBIT_CORE) : fileURLToPath(new URL('../../build-web-core/orbit_core.js', import.meta.url));

export function start(c, scene, wind = 1, guard = 1) {
  c.m._oc_world(1);
  assert.equal(c.m._oc_scene(scene), 1);
  c.m._oc_guard(guard);
  c.m._oc_hands(1);
  c.m._oc_ring_wind(WIND_SEED, wind);
  c.read();
}

export async function vessel(module = built) {
  const c = new Core(await createRequire(import.meta.url)(module)());
  c.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  c.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
  c.addBlock('guard', '_oc_guard_out', '_oc_guard_out_len', GUARD_OUT);
  c.addBlock('autoland', '_oc_autoland_out', '_oc_autoland_out_len', AUTOLAND_OUT);
  c.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT);
  c.reset();
  return c;
}

// Each turn gets the exact same scene and command with the guard off and on. At 50 Hz, rather than
// a render interval, the pilot holds the indicated yaw or roll for the whole observation.
export async function pairedTurns(t, city, duration = 20) {
  const c = await vessel();
  const failures = [];
  for (const [roll, yaw] of [[0, 1], [0, -1], [0.12, 0], [-0.12, 0]]) {
    for (const guard of [0, 1]) {
      start(c, SCENE.floor, 1, guard);
      city.reset();
      const h = { ...handsFor(c.s, c.deck, SAS), roll, yaw }, before = { ...h };
      const initial = c.s.t;
      for (let i = 0; i < duration / DT && !city.hit && !c.s.crashed; i++) city.step(c, h, 1);
      const result = { roll, yaw, guard, saves: c.guard.saves, takes: city.takes, min: city.closest, hit: city.hit,
        elapsed: c.s.t - initial, crashed: c.s.crashed, cross: c.deck.c, height: c.deck.height };
      t.diagnostic(JSON.stringify(result));
      assert.deepEqual(h, before, 'pilot input must remain untouched');
      assert.equal(c.guard.on, guard, 'the selected guard permission stands');
      if (guard ? (city.hit || c.s.crashed || !city.takes) : (!city.hit || city.takes)) failures.push(result);
      if (city.hit) {
        const stopped = c.s.t;
        city.step(c, h, 5);
        assert.equal(c.s.t, stopped);
      }
    }
  }
  assert.deepEqual(failures, [], 'the same four turns must hit an envelope when unprotected and remain flyable when protected');
}
