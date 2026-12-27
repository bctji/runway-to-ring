// Actual 20 ms flight steps with the full Ring contact index, independent of rendering. MIT.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { DT, RING, SAS } from '../src/core.js';
import { CityGuard } from '../src/city-guard.js';
import { makeAirspace } from '../src/airspace.js';
import { OBSTACLES } from '../src/city-plan.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { built, start, vessel } from './city-guard-flight.mjs';

const available = { skip: !existsSync(built) };
const toward = { pitch: 0.625, roll: 0.475 };
const away = { pitch: -0.625, roll: -0.475 };
const hands = (c, axes = {}) => Object.freeze({ ...handsFor(c.s, c.deck, SAS), ...axes });

// Add one explicitly synthetic bridge underside over the real Pad 2 mast approach. With no
// guard the pilot passes beneath it and hits Gateway. The old automatic climb hits it instead.
const span = { id: 'test-span', zone: 'test', kind: 'bridge', proxy: true,
  s: RING.floor * RING.deck.angle * Math.PI / 180 - 45, c: 18, l: 14, w: 20, bottom: 34.65, h: 34.9 };

for (const plain of [false, true]) {
  test((plain ? 'JS' : 'WASM') + ' airspace brakes below a second obstacle without losing either contact', available, async t => {
    const c = await vessel(), city = new CityGuard();
    city.world = makeAirspace({ sites: [...OBSTACLES, span], plain });
    assert.equal(city.world.native, !plain);
    const apply = c.controls.bind(c);
    let first, lever, last;
    c.controls = h => {
      last = h;
      if (city.active) {
        first ??= { t: c.s.t, obstacle: city.avoid.b.kind };
        lever = Math.max(lever, h.throttle);
      }
      apply(h);
    };
    for (const mode of ['held', 'old climb', 'protected']) {
      const guard = Number(mode === 'protected');
      start(c, SCENE.hover, 1, guard);
      city.reset();
      first = null;
      lever = 0;
      const h = hands(c, toward), begin = c.s.t;
      if (mode === 'old climb') {
        // Fly the old applied commands as an ordinary pilot with guard off. This also proves
        // that the added volume can make contact on the same hull, including the fins.
        city.step(c, h, 228);
        city.step(c, hands(c, { throttle: 0.88 }), 400);
      } else {
        for (let i = 0; i < 20 / DT && !city.hit && !c.s.crashed; i += 5) city.step(c, h, 5);
      }
      t.diagnostic(JSON.stringify({ mode, elapsed: c.s.t - begin, first: first && first.t - begin,
        takes: city.takes, hit: city.hit, height: c.deck.height, speed: Math.hypot(c.deck.along, c.deck.across) }));
      assert.equal(c.s.crashed, 0);
      assert.equal(c.guard.on, guard);
      assert.equal(c.guard.saves, 0);
      if (!guard) {
        assert.equal(city.takes, 0);
        assert.equal(city.hit?.id, mode === 'held' ? 'gateway-lookout' : span.id);
        assert.equal(city.hit.kind, 'sweep');
        const stopped = c.s.t;
        city.step(c, h, 5);
        assert.equal(c.s.t, stopped);
        continue;
      }
      assert.equal(first?.obstacle, 'mast');
      assert.ok(first.t - begin > 4 && first.t - begin < 5, 'keep the late mast intervention');
      assert.equal(lever, 0.5, 'no automatic climb into the span');
      assert.equal(city.takes, 1);
      assert.equal(city.hit, null);
      assert.ok(city.active && c.deck.height > 18 && c.deck.height < 22);
      assert.ok(Math.hypot(c.deck.along, c.deck.across) < 0.15, 'a sustained stop, not a glancing pass');
      const turn = hands(c, away);
      city.step(c, turn, 1);
      assert.equal(last, turn);
      assert.equal(city.active, false);
      city.step(c, turn, 300);
      assert.equal(city.hit, null);
      assert.equal(c.s.crashed, 0);
      assert.ok(c.deck.along > 5 && c.deck.across < -4);
    }
  });
}

test('safe reversal takes the next tick of a batched frame, neutral hover keeps its exact trajectory', available, async t => {
  const c = await vessel(), city = new CityGuard();
  city.world = makeAirspace();
  start(c, SCENE.hover);
  const neutral = hands(c);
  c.controls(neutral);
  c.step(250);
  const reference = c.hash();
  start(c, SCENE.hover);
  city.step(c, neutral, 250);
  assert.equal(city.takes, 0);
  assert.equal(city.hit, null);
  assert.equal(c.hash(), reference);
  start(c, SCENE.hover);
  city.reset();
  const h = hands(c, toward), turn = hands(c, away), begin = c.s.t;
  for (let i = 0; i < 250 && !city.active; i += 5) city.step(c, h, 5);
  assert.ok(city.active && c.s.t - begin > 4);
  const sent = [], apply = c.controls.bind(c);
  c.controls = request => { sent.push(request); apply(request); };
  city.step(c, turn, 5);
  assert.equal(sent.length, 5);
  assert.ok(sent.every(request => request === turn), 'all five physics ticks must use the new pilot input');
  assert.equal(city.active, false);
  city.step(c, turn, 350);
  assert.equal(city.takes, 1);
  assert.equal(city.hit, null);
  assert.equal(c.s.crashed, 0);
  assert.ok(c.deck.along > 5 && c.deck.across < -4);
  t.diagnostic(JSON.stringify({ hoverHash: reference, along: c.deck.along, across: c.deck.across }));
});

test('held shallow dive over the original floor reaches a real tree with protection off', available, async t => {
  const c = await vessel(), city = new CityGuard();
  city.world = makeAirspace();
  for (const guard of [0, 1]) {
    start(c, SCENE.floor, 1, guard);
    city.reset();
    const h = hands(c, { pitch: -0.065 }), begin = c.s.t;
    let low = Infinity, first;
    for (let i = 0; i < 21 / DT && !city.hit && !c.s.crashed; i++) {
      city.step(c, h, 1);
      low = Math.min(low, c.deck.height);
      if (city.active && !first) first = { kind: city.avoid.b.kind, height: city.avoid.b.h, t: c.s.t - begin - DT };
    }
    t.diagnostic(JSON.stringify({ guard, elapsed: c.s.t - begin, low, first, hit: city.hit, takes: city.takes }));
    assert.equal(c.guard.on, guard);
    assert.equal(c.s.crashed, 0);
    assert.equal(c.guard.saves, 0);
    if (guard) {
      assert.equal(first?.kind, 'tree');
      assert.ok(first.height < 20 && low > 35);
      assert.equal(city.hit, null);
      assert.ok(c.s.t - begin >= 21 - DT);
    } else {
      assert.equal(city.takes, 0);
      assert.equal(city.hit?.object, 'tree');
      assert.ok(c.s.t - begin < 10);
    }
  }
});
