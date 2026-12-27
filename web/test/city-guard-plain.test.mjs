// The offline fallback has to fly and check the city with no WebAssembly global at all.
// Run in its own node:test process so this temporary capability change cannot affect other tests. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DT, SAS } from '../src/core.js';
import { CityGuard } from '../src/city-guard.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { RingCruise } from '../src/ring-cruise.js';
import { start, vessel } from './city-guard-flight.mjs';

const plain = process.env.ORBIT_CORE_PLAIN ? resolve(process.env.ORBIT_CORE_PLAIN) :
  fileURLToPath(new URL('../../build-web-core/orbit_core_plain.js', import.meta.url));

test('JS only: original JS flight plus converted city guard, approach, cruise and a paired turn', { skip: !existsSync(plain) }, async (t) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'WebAssembly');
  try {
    Object.defineProperty(globalThis, 'WebAssembly', { value: undefined, configurable: true });
    const { makeAirspace } = await import('../src/airspace.js');
    const city = new CityGuard();
    city.world = await makeAirspace({ plain: true });
    assert.ok(city.world && typeof city.world.contact === 'function', 'the JS city, including trees and the actual hull, must be available');
    assert.equal(city.world.native, false);
    const c = await vessel(plain);
    for (const scene of [SCENE.approach, SCENE.floor]) {
      start(c, scene);
      city.reset();
      const cruise = scene === SCENE.floor ? new RingCruise() : null;
      const h = handsFor(c.s, c.deck, SAS), from = c.s.t;
      city.observe(c);
      for (let i = 0; i < 270 / DT && !city.hit && !c.s.crashed && !c.deck.onDeck && !cruise?.laps; i++) {
        if (cruise) { cruise.step(c); city.observe(c); }
        else city.step(c, h, 1);
      }
      t.diagnostic(JSON.stringify({ scene, elapsed: c.s.t - from, pad: c.deck.tdPad, turns: cruise?.turns,
        hit: city.hit, trees: city.world.trees, forms: city.world.forms, takes: city.takes, saves: c.guard.saves }));
      assert.equal(city.hit, null);
      assert.equal(c.s.crashed, 0);
      assert.equal(city.takes, 0);
      assert.equal(c.guard.saves, 0);
      assert.ok(city.world.trees > 0);
      if (cruise) assert.equal(cruise.laps, 1);
      else { assert.equal(c.deck.tdPad, 1); assert.ok(c.deck.onDeck); }
    }
    // The same left turn with guard permission off and on.
    for (const guard of [0, 1]) {
      start(c, SCENE.floor, 1, guard);
      city.reset();
      const h = { ...handsFor(c.s, c.deck, SAS), yaw: -1 };
      for (let i = 0; i < 20 / DT && !city.hit && !c.s.crashed; i++) city.step(c, h, 1);
      t.diagnostic(JSON.stringify({ guard, hit: city.hit, takes: city.takes, crashed: c.s.crashed }));
      assert.equal(c.guard.on, guard);
      if (guard) {
        assert.equal(city.hit, null);
        assert.ok(city.takes > 0);
        assert.equal(c.s.crashed, 0);
      } else {
        assert.ok(city.hit?.id, 'guard off must still detect the collision');
        assert.equal(city.takes, 0);
        const stopped = c.s.t;
        city.step(c, h, 5);
        assert.equal(c.s.t, stopped);
      }
    }
    assert.equal(typeof globalThis.WebAssembly, 'undefined');
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'WebAssembly', descriptor);
    else delete globalThis.WebAssembly;
  }
});
