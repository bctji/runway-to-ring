// Ground, terminal and approach flights in the same v6 module and native flat index as the page. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { why } from './three-here.mjs';
import { built, vessel } from './city-guard-flight.mjs';
import { AUTO, DT, SAS, START } from '../src/core.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { CityGuard } from '../src/city-guard.js';
import { noiseBlocks } from '../src/earth-noise.js';
import { makeAirspace } from '../src/airspace.js';

const skip = why || !existsSync(built);
const DFW = why ? null : await import('../src/dfw-guard.js');
const layout = why ? null : await import('../src/earth-standing.js');
let field;
function atAirport() {
  if (!field) {
    field = new layout.Standing({}, [START.lat, START.lon]);
    field.set(noiseBlocks(64), 1, 2600);
  }
  const city = new CityGuard();
  city.dfw = new DFW.DfwGuard(field);
  return city;
}

test('KDFW standing geometry includes the whole permanent belt, terminal walls, roofs, control towers and sheds', { skip }, async (t) => {
  const city = atAirport(), c = await vessel();
  const all = DFW.dfwSites(field), world = city.dfw.ready();
  const counts = {};
  for (const b of all) {
    counts[b.kind] = (counts[b.kind] || 0) + 1;
    assert.ok(b.h > b.bottom);
  }
  t.diagnostic(JSON.stringify(counts));
  assert.equal(world.forms, all.length);
  assert.equal(counts.terminal, 5);
  assert.equal(counts.tower, 3);
  assert.equal(counts.shed, field.group.getObjectByName('sheds').geometry.instanceCount);
  assert.equal(counts.tree, field.group.getObjectByName('belt').geometry.instanceCount);
  assert.ok(counts.tree > 100 && counts.shed > 10);
  for (const kind of Object.keys(counts)) {
    const b = all.find((f) => f.kind === kind);
    const p = [b.s - b.l / 2 - 60, b.c, b.bottom + 0.6 * (b.h - b.bottom)];
    const q = [p[0] + b.l + 120, b.c, p[2]];
    assert.ok(world.contact(c, q, p), kind);
    const safe = city.camera(c, { eye: q, target: p, up: [0, 0, 1] }, p);
    assert.notDeepEqual(safe.eye, q, kind);
  }
});

test('the 17C roll and climb, display flight and arrival clear the airport', { skip }, async (t) => {
  const city = atAirport(), c = await vessel();
  for (const mode of ['takeoff', 'show', 'arrival']) {
    city.reset();
    assert.equal(c.m._oc_scene(mode === 'arrival' ? SCENE.final : SCENE.runway), 1);
    c.m._oc_guard(1);
    c.m._oc_hands(1);
    c.read();
    if (mode === 'show') c.auto(AUTO.show);
    if (mode === 'arrival') c.auto(AUTO.return);
    const h = handsFor(c.s, c.deck, SAS), s = c.s, start = s.t;
    for (let i = 0; i < 360 / DT && !city.hit && !s.crashed; i++) {
      city.step(c, h, 1);
      if (mode === 'takeoff' ? s.alt > 500 : mode === 'show' ? s.auto !== AUTO.show : s.onGround && s.tas < 1) break;
    }
    t.diagnostic(JSON.stringify({ mode, elapsed: s.t - start, alt: s.alt, speed: s.tas, auto: s.auto, hit: city.hit, corrections: city.takes, saves: c.guard.saves }));
    assert.equal(city.hit, null);
    assert.equal(city.takes, 0);
    assert.equal(s.crashed, 0);
    if (mode === 'takeoff') assert.ok(s.alt > 500);
    if (mode === 'show') assert.equal(s.auto, AUTO.return);
    if (mode === 'arrival') assert.ok(s.onGround && s.tas < 1);
  }
});

test('flying toward the East control tower with and without guard permission', { skip }, async (t) => {
  const city = atAirport(), c = await vessel();
  const tower = DFW.airportSites().find((s) => s.id === 'dfw-tower-East');
  const hdg = Math.atan2(tower.s, tower.c) * 180 / Math.PI;
  for (const guard of [0, 1]) {
    city.reset();
    assert.equal(c.m._oc_begin(START.lat, START.lon, hdg, 34, 145, 17000), 1);
    c.m._oc_guard(guard);
    c.read();
    const h = handsFor(c.s, c.deck, SAS);
    for (let i = 0; i < 20 / DT && !city.hit && !c.s.crashed; i++) city.step(c, h, 1);
    t.diagnostic(JSON.stringify({ guard, t: c.s.t, e: c.s.siteE, n: c.s.siteN, alt: c.s.alt, speed: c.s.tas, hit: city.hit, corrections: city.takes, saves: c.guard.saves }));
    assert.equal(c.guard.on, guard);
    if (guard) { assert.equal(city.hit, null); assert.ok(city.takes > 0); }
    else assert.equal(city.hit?.id, tower.id);
  }
});

test('taxiing accepts a clear runway, brakes for the tower, and still has solid contact when disabled', { skip }, async (t) => {
  const city = atAirport(), c = await vessel();
  const tower = DFW.airportSites().find((s) => s.id === 'dfw-tower-East');
  for (const mode of ['straight', 'off', 'on']) {
    const hdg = mode === 'straight' ? START.hdg : Math.atan2(tower.s, tower.c) * 180 / Math.PI;
    city.reset();
    assert.equal(c.m._oc_begin(START.lat, START.lon, hdg, 0, 0, 17000), 1);
    c.m._oc_guard(mode === 'off' ? 0 : 1);
    c.read();
    const h = { ...handsFor(c.s, c.deck, SAS), brake: 0 };
    let stopped = null;
    for (let i = 0; i < 135 / DT && !city.hit && !c.s.crashed; i++) {
      h.throttle = Math.max(0, Math.min(0.1, 0.02 + 0.03 * (22 - c.s.tas)));
      if (mode !== 'straight') {
        const to = Math.atan2(tower.s - c.s.siteE, tower.c - c.s.siteN) * 180 / Math.PI;
        h.yaw = Math.max(-0.15, Math.min(0.15, (to - c.s.hdg) * 0.02));
      }
      city.step(c, h, 1);
      if (city.takes && c.s.tas < 0.5) { stopped = c.s.t; break; }
    }
    t.diagnostic(JSON.stringify({ mode, t: c.s.t, e: c.s.siteE, n: c.s.siteN, alt: c.s.alt, speed: c.s.tas, hit: city.hit, corrections: city.takes, saves: c.guard.saves }));
    assert.equal(c.s.onGround, 1);
    if (mode === 'off') assert.equal(city.hit?.id, tower.id);
    else assert.equal(city.hit, null);
    if (mode === 'on') {
      assert.ok(stopped !== null);
      assert.equal(city.takes, 1);
      for (let i = 0; i < 200; i++) city.step(c, h, 1);
      assert.ok(city.active && !city.hit && c.s.tas < 0.5);
      for (let i = 0; i < 110; i++) city.step(c, { ...h, throttle: 0 }, 1);
      assert.equal(city.active, false);
    }
    else assert.equal(city.takes, 0);
  }
});

test('both spatial engines see a curved pass, a vertical crossing and reverse travel without using heading', { skip }, () => {
  const obj = { id: 'hangar', zone: 'DFW', kind: 'shed', s: -400, c: -2500, w: 24, l: 30, h: 35, bottom: -1, proxy: true };
  for (const plain of [true, false]) {
    const world = makeAirspace({ flat: true, landscape: false, sites: [obj], plain });
    assert.equal(world.native, !plain);
    const none = [0, 0, 0], p = [-200, -2450, 20], v = [-60, 0, 0];
    assert.equal(DFW.dfwThreat(world, p, v, none, false), null);
    const turn = DFW.dfwThreat(world, p, v, [0, -10, 0], false);
    assert.equal(turn?.id, obj.id);
    assert.equal(turn.curved, true);
    assert.equal(DFW.dfwThreat(world, [-400, -2500, 70], [0, 0, -15], none, false)?.id, obj.id);
    assert.equal(DFW.dfwThreat(world, [-200, -2500, 10], v, none, false)?.id, obj.id);
    assert.equal(DFW.dfwThreat(world, [-200, -2500, 10], [60, 0, 0], none, false), null);
  }
});

test('plain JS has the same flat airport solids and faraway flights never build an airport index', { skip }, async () => {
  const city = atAirport(), c = await vessel();
  city.dfw = new DFW.DfwGuard(field, { plain: true });
  c.m._oc_scene(SCENE.aerobatics); c.read();
  city.step(c, handsFor(c.s, c.deck, SAS), 5);
  assert.equal(city.dfw.world, undefined);
  const world = city.dfw.ready();
  assert.equal(world.native, false);
  const tower = DFW.airportSites().find((s) => s.id === 'dfw-tower-East');
  const from = [tower.s - 80, tower.c, tower.h - 5], to = [tower.s + 80, tower.c, tower.h - 5];
  assert.equal(world.contact(c, from, null), null);
  assert.equal(world.contact(c, to, from)?.id, tower.id);
});
