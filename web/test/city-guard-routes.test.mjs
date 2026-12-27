// Real v6 flights sampled at every 20 ms tick. The metric here is deliberately independent of the
// guard's own swept-volume check: exact centre to oriented footprint/roof, minus a 22 m aircraft. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { AUTO, DT, RING, SAS } from '../src/core.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { RingCruise } from '../src/ring-cruise.js';
import { OBSTACLES } from '../src/city-plan.js';
import { CityGuard } from '../src/city-guard.js';
import { built, start, vessel, pairedTurns } from './city-guard-flight.mjs';
import { holdHand } from './player.mjs';
import { floorEye, floorOf, headingOver } from '../src/ring-fly.js';
import { bodyAxes } from '../src/frames.js';

const R = RING.floor, mid = RING.deck.angle * Math.PI / 180 * R;
const boxes = OBSTACLES.map((b) => ({ ...b, sin: Math.sin(b.s / R), cos: Math.cos(b.s / R) }));

function survey(d, m) {
  const theta = (mid + d.sectorS) / R, x = (R - d.height) * Math.sin(theta), z = (R - d.height) * Math.cos(theta);
  for (const b of boxes) {
    const along = Math.max(0, Math.abs(x * b.cos - z * b.sin) - b.l / 2);
    const across = Math.max(0, Math.abs(d.c - b.c) - b.w / 2);
    const up = Math.max(0, R - x * b.sin - z * b.cos - b.h);
    const sq = along * along + across * across + up * up;
    if (sq < m.sq) Object.assign(m, { sq, id: b.id, h: d.height, c: d.c, s: d.sectorS + mid });
  }
}

test('the open approach and a whole sightseeing lap keep the route clear', { skip: !existsSync(built) }, async (t) => {
  const c = await vessel();
  for (const scene of [SCENE.approach, SCENE.floor]) {
    start(c, scene);
    const cruise = scene === SCENE.floor && new RingCruise();
    const m = { sq: Infinity }, from = c.s.t, city = new CityGuard(), hands = handsFor(c.s, c.deck, SAS);
    let cameras = 0, retracted = 0;
    const before = [c.deck.sectorS + mid, c.deck.c, c.deck.height];
    for (let i = 0; i < 280 / DT && !c.s.crashed && !c.deck.onDeck && !cruise?.laps; i++) {
      survey(c.deck, m);
      if (cruise && i % 25 === 0) {
        const s = c.s, P = [s.siteE, s.siteN, s.siteU];
        const heading = headingOver(floorOf(s, P), bodyAxes([s.qw, s.qx, s.qy, s.qz]).fwd, 0);
        const pose = floorEye(s, P, heading, { az: i * 0.0025, el: 0.06, dist: 280 });
        const safe = city.camera(c, pose, P);
        if (safe !== pose) retracted++;
        assert.equal(city.cast(c, P, safe.eye, 2), null);
        cameras++;
      }
      if (cruise) { cruise.step(c); city.observe(c); }
      else city.step(c, hands, 1);
      assert.equal(city.hit, null);
    }
    t.diagnostic(JSON.stringify({ scene, before, elapsed: c.s.t - from, min: Math.sqrt(m.sq) - 22, ...m, guard: c.guard.saves, landed: c.deck.tdPad, laps: cruise.laps }));
    assert.ok(Math.sqrt(m.sq) > 25);
    assert.ok(Math.abs(city.closest.metres - (Math.sqrt(m.sq) - 22)) < 0.002, `${city.closest.metres} vs ${Math.sqrt(m.sq) - 22}`);
    assert.equal(city.takes, 0);
    assert.equal(c.guard.saves, 0);
    assert.equal(c.s.crashed, 0);
    if (cruise) {
      assert.equal(cruise.laps, 1);
      t.diagnostic(`${retracted} of ${cameras} panned cruise cameras blocked and shortened`);
      assert.ok(retracted > 25 && retracted < cameras);
    }
    else assert.equal(c.deck.tdPad, 1);
  }
});

test('all approach winds, a wave-off, a departure and both neighbouring pads clear the buildings', { skip: !existsSync(built) }, async (t) => {
  const c = await vessel();
  for (const job of ['calm', 'fresh', 'strong', 'waveoff', 'depart', 'pad1', 'pad3']) {
    const depart = job === 'depart', other = job.startsWith('pad');
    const wind = ({ calm: 0, fresh: 2, strong: 3 })[job] ?? 1;
    start(c, depart ? SCENE.deck : other ? SCENE.port : SCENE.approach, wind);
    if (depart) {
      assert.equal(c.m._oc_autoland_depart(), 1);
      c.read();
    }
    const pad = other ? Number(job.slice(-1)) - 1 : 1;
    if (other) {
      assert.equal(c.m._oc_autoland_pad(pad), pad);
      c.auto(AUTO.autoland);
    }
    const city = new CityGuard(), h = handsFor(c.s, c.deck, SAS), startT = c.s.t;
    let waved = false;
    for (let i = 0; i < 460 / DT && !c.s.crashed && !city.hit && (depart ? c.s.auto === AUTO.autoland : !c.deck.onDeck); i++) {
      if (job === 'waveoff' && !waved && c.autoland.toGo < 1500) {
        assert.equal(c.m._oc_autoland_waveoff(), 1);
        c.read();
        waved = true;
      }
      city.step(c, h, 1);
    }
    t.diagnostic(JSON.stringify({ job, duration: c.s.t - startT, closest: city.closest, saves: c.guard.saves, hit: city.hit, auto: c.s.auto, deck: c.deck.onDeck, pad: c.deck.tdPad }));
    assert.equal(city.hit, null);
    assert.ok(city.closest?.metres > 3);
    assert.equal(city.takes, 0);
    assert.equal(c.s.crashed, 0);
    if (depart) assert.equal(c.s.auto, AUTO.approach);
    else { assert.ok(c.deck.onDeck); assert.equal(c.deck.tdPad, pad); }
    if (job === 'waveoff') assert.ok(waved);
  }
});

test('a sustained sideways command toward the terminal in deck hold brakes only with permission', { skip: !existsSync(built) }, async (t) => {
  const c = await vessel();
  for (const guard of [0, 1]) {
    start(c, SCENE.hover, 1, guard);
    const city = new CityGuard(), h = handsFor(c.s, c.deck, SAS);
    const theta = c.deck.heading * Math.PI / 180;
    h.pitch = 0.625 * Math.cos(theta) - 0.475 * Math.sin(theta);
    h.roll = 0.625 * Math.sin(theta) + 0.475 * Math.cos(theta);
    const before = { ...h };
    for (let i = 0; i < 20 / DT && !city.hit && !c.s.crashed; i++) city.step(c, h, 1);
    t.diagnostic(JSON.stringify({ guard, takes: city.takes, min: city.closest, hit: city.hit, c: c.deck.c, s: c.deck.sectorS, h: c.deck.height }));
    assert.deepEqual(h, before);
    assert.equal(c.guard.on, guard);
    assert.equal(c.s.crashed, 0);
    assert.equal(c.guard.saves, 0);
    if (!guard) {
      assert.equal(city.takes, 0);
      assert.equal(city.hit?.id, 'gateway-lookout');
      const stopped = c.s.t;
      city.step(c, h, 12);
      assert.equal(c.s.t, stopped, 'a collision stays stopped');
    } else {
      assert.equal(city.takes, 1);
      assert.equal(city.hit, null);
      assert.ok(city.closest.metres > 20);
      city.step(c, { ...h, pitch: 0, roll: 0 }, 1);
      assert.equal(city.active, false, 'release the controls to end the braking hold');
    }
  }
});

test('held turns over the floor can be arrested by steering inputs', { skip: !existsSync(built) }, async (t) => {
  await pairedTurns(t, new CityGuard());
});

test('a pilot flying the Pad 2 approach does not get a needless correction', { skip: !existsSync(built) }, async (t) => {
  const c = await vessel();
  start(c, SCENE.approach);
  c.auto(AUTO.off);
  c.sas(SAS.deck);
  const city = new CityGuard(), h = handsFor(c.s, c.deck, SAS);
  for (let i = 0; i < 120 / DT && !city.hit && !c.s.crashed && !c.deck.onDeck; i++) {
    if (i % 5 === 0) holdHand(c.deck, h);
    city.step(c, h, 1);
  }
  t.diagnostic(JSON.stringify({ clearance: city.closest, city: city.takes, v6: c.guard.saves, pad: c.deck.tdPad, hit: city.hit }));
  assert.equal(city.hit, null);
  assert.equal(city.takes, 0);
  assert.equal(c.s.crashed, 0);
  assert.equal(c.deck.tdPad, 1);
  assert.ok(c.deck.onDeck);
});
