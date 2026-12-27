// The C++ guard, checked against the same four protected/unprotected flight pairs as the fallback. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CityGuard } from '../src/city-guard.js';
import { built, pairedTurns, start, vessel } from './city-guard-flight.mjs';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { DT, RING, SAS } from '../src/core.js';

test('native airspace: four otherwise identical pairs of held turns at 50 Hz', { skip: !existsSync(built) }, async (t) => {
  const { makeAirspace } = await import('../src/airspace.js');
  const city = new CityGuard();
  city.world = await makeAirspace();
  assert.equal(city.world.native, true, 'coded C++ is running in WebAssembly');
  for (const key of ['contact', 'threat', 'steer', 'sweep', 'nearest']) assert.equal(typeof city.world?.[key], 'function', key);
  await pairedTurns(t, city, 25);
});

test('a sideways flight toward the terminal enters TV and can return to deck hold', { skip: !existsSync(built) }, async (t) => {
  const { makeAirspace } = await import('../src/airspace.js');
  const city = new CityGuard();
  city.world = await makeAirspace();
  const c = await vessel();
  for (const delay of [4, 5]) {
    start(c, SCENE.hover);
    city.reset();
    const h = handsFor(c.s, c.deck, SAS), theta = c.deck.heading * Math.PI / 180;
    h.pitch = 0.625 * Math.cos(theta) - 0.475 * Math.sin(theta);
    h.roll = 0.625 * Math.sin(theta) + 0.475 * Math.cos(theta);
    let flying = 0, takeover, handback, initial, changes = 0;
    const detections = [];
    assert.equal(city.centred, false);
    for (let i = 0; i < 10 / DT && !city.hit && !c.s.crashed; i++) {
      if (i === delay / DT) {
        initial = [c.deck.sectorS, c.deck.c, c.deck.along, c.deck.across, c.deck.heading, c.deck.height];
        c.sas(SAS.hold);
        c.m._oc_tv(1);
        c.read();
        h.pitch = h.roll = 0;
        h.throttle = 0.5;
      }
      city.step(c, h, 1);
      if (city.centred) {
        changes++; city.centred = false; h.throttle = 0.5;
        assert.ok(flying > 0, 'TV must have actually flown before the transfer');
        assert.equal(c.s.sas, SAS.deck);
        assert.ok(city.active && city.world.lastPrediction?.hover);
        assert.ok(city.world.lastPrediction.seconds >= 0 && city.world.lastPrediction.seconds < 8);
        detections.push(city.world.lastPrediction.path);
      }
      if (c.tv.flying) flying++;
      if (city.active) takeover ??= [i * DT, city.avoid.id, c.deck.height, c.deck.across, city.world.lastPrediction?.path];
      if (flying && c.s.sas === SAS.deck) handback ??= i * DT;
    }
    t.diagnostic(JSON.stringify({ delay, initial, flying, takeover, handback, detections, min: city.closest, hit: city.hit, saves: c.guard.saves, takes: city.takes, sas: c.s.sas, h: c.deck.height }));
    assert.ok(initial[2] < -5 && initial[3] > 4 && Math.abs(initial[4]) < 1, 'travelling backwards and sideways despite the forward heading');
    assert.ok(flying >= 3 && takeover && handback >= delay && handback < 10);
    assert.ok(city.takes >= 1);
    assert.equal(changes, 1);
    assert.equal(c.s.sas, SAS.deck);
    assert.equal(c.tv.flying, 0);
    assert.equal(c.tv.on, 1, 'deck hold keeps the original TV preference');
    assert.equal(c.s.crashed, 0);
    assert.equal(c.guard.saves, 0);
    assert.equal(city.hit, null);
  }
});

test('control forecasts rotate pitch, roll and RCS requests with the nose. Curved forecasts follow actual motion.', async () => {
  const { makeAirspace } = await import('../src/airspace.js');
  const centre = RING.floor * Math.PI / 6;
  const wall = { id: 'north', zone: 'test', l: 4, w: 4, h: 85, s: centre + 30.5, c: 0, proxy: true };
  const jet = { ...wall, id: 'jet', s: centre + 1000, c: 27.25 };
  const bend = { ...wall, id: 'bend', s: centre + 2000, c: 35 };
  for (const plain of [false, true]) {
    const world = await makeAirspace({ sites: [wall, jet, bend], landscape: false, plain });
    assert.equal(world.native, !plain);
    const d = { along: 0, across: 0, vertical: 0, sectorS: 0, c: 0, height: 40 };
    const core = { s: { t: 10 } };
    for (const [heading, axis, value] of [[0, 'pitch', -1], [180, 'pitch', 1], [90, 'roll', -1], [-90, 'roll', 1]]) {
      world.reset();
      const at = { ...d, heading };
      assert.equal(world.threat(at, {}, { [axis]: -value }, true, core), null);
      const hit = world.threat(at, {}, { [axis]: value }, true, core);
      assert.equal(hit?.path, 'control', axis + ' at ' + heading);
      assert.equal(hit.b.id, 'north');
      assert.ok(hit.seconds > 1.5 && hit.seconds <= 3);
    }
    for (const [heading, axis, value] of [[90, 'tx', 1], [-90, 'tx', -1], [0, 'ty', 1], [180, 'ty', -1]]) {
      world.reset();
      const at = { ...d, sectorS: 1000, heading };
      assert.equal(world.threat(at, {}, { [axis]: -value }, true, core), null);
      const hit = world.threat(at, {}, { [axis]: value }, true, core);
      assert.equal(hit?.path, 'control');
      assert.equal(hit.b.id, 'jet');
    }
    world.reset();
    const turning = { ...d, sectorS: 2000, heading: 180, across: -4 };
    assert.equal(world.threat(turning, {}, {}, true, core), null);
    core.s.t += DT;
    const hit = world.threat({ ...turning, across: 0 }, {}, {}, true, core);
    assert.equal(hit?.path, 'curve');
    assert.equal(hit.b.id, 'bend');
  }
});
