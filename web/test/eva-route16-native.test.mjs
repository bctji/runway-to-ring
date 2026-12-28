// The same continuous walk and suit from the ship to the far side.
// Each leg must finish on contact, with no position edits or refills. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Core, DT, RING } from '../src/core.js';
import { WalkCore, PLACE } from '../src/walk-core.js';
import { EvaCore16 } from '../src/eva-core16.js';
import { EvaRoute16 } from '../src/eva-route16.js';
import { avoid16, closest16, post16 } from '../src/eva-world16.js';
import { makeAirspace } from '../src/airspace.js';
import { OpenSolids } from '../src/ground-solid.js';
import { LandTeller, withDeck } from '../src/walk-land.js';
import { withVisit } from '../src/visit-walk.js';
import { dot, length, sub } from '../src/frames.js';
import { outward } from '../src/walk-math.js';

const binary = resolve(process.env.ORBIT_CORE || fileURLToPath(new URL('../generated/orbit_core.js', import.meta.url)));
const yard = { s: 2500, c: 130 }, far = { s: 2500 + Math.PI * RING.floor, c: 130 };
const canal = { s: far.s - 40, c: 130 - Math.sqrt(200 ** 2 - 40 ** 2) };

async function prepare(at) {
  const core = new Core(await createRequire(import.meta.url)(binary)());
  core.reset();
  assert.equal(core.m._oc_world(1), 1);
  assert.equal(core.m._oc_scene(8), 1);
  core.read();
  const wc = new WalkCore(core.m);
  wc.reset(PLACE.craft);
  const land = new LandTeller(wc, withVisit(withDeck(new OpenSolids())));
  const site = at ?? wc.o;
  land.round(site.s, site.c, Infinity);
  if (at) assert.ok(wc.put(at.s, at.c)); // independent fixture, before equipping the pack
  const pack = new EvaCore16(wc);
  assert.ok(pack.arm());
  const world = makeAirspace({ traffic: null });
  return { pack, wc, land, world, core, origin: core.s.t - wc.o.t };
}

function fly(sim, to, t) {
  const { pack, wc, land, world, core } = sim;
  const director = new EvaRoute16(), epoch = core.s.t, start = pack.o;
  assert.ok(director.start(start, to, epoch), director.reason);
  const { eta, mode, fuelKg } = director.estimate;
  let contact, airborne = 0, peak = 0, peakRate = 0, guarded = 0, limited = 0, vacuum = 0, overWater = false;
  for (let i = 0; i * DT < eta + 5; ++i) {
    const o = pack.o, cmd = director.guide(o, core.s.t);
    if (cmd.done) break;
    if (cmd.failed) assert.fail(JSON.stringify({ mode, reason: cmd.cue, step: i, o }));
    if (o.h < 130) land.round(o.s, o.c);
    // Both directions pass a point where a cut to free drift predicts a
    // real obstruction. Keep testing that warning as well as the powered
    // forecast used by the host. Neither query may perturb the pilot.
    if (mode === 'Scenic' && i === 1972) {
      const coast = avoid16(o, world, pack);
      assert.equal(coast?.id, 'Structure');
      assert.ok(coast.seconds > 12 && coast.seconds <= 13);
    }
    const hazard = avoid16(o, world, pack, director.plan, core.s.t);
    if (hazard) assert.fail(JSON.stringify({ mode, hazard, step: i, o }));
    const b = pack.step({ ...cmd, protect: true });
    core.step(1);
    if (b.failed || (b.hit && !b.supported)) assert.fail(JSON.stringify({ mode, step: i, b }));
    const hit = closest16(o, b, world);
    if (hit) assert.fail(JSON.stringify({ mode, step: i, hit, b }));
    if (!b.supported) ++airborne;
    if (b.pressure === 0) vacuum += DT;
    if (to === canal && !overWater && land.plan.wetAt(b.s, b.c) > 0) overWater = true;
    if (!o.supported && b.supported) contact = { tick: i, speed: b.impact, tilt: -dot(b.up, outward(to.s / RING.floor)) };
    if (b.guard) ++guarded;
    if (b.limited) ++limited;
    peak = Math.max(peak, b.h);
    peakRate = Math.max(peakRate, length(b.omega) * 180 / Math.PI);
  }
  const elapsed = core.s.t - epoch, used = start.fuel - pack.o.fuel;
  const miss = length(sub(pack.o.p, post16(to.s, to.c, 1)));
  t.diagnostic(JSON.stringify({ mode, elapsed, peak, peakRate, vacuum, used, left: pack.o.fuel, limited, guarded, contact, miss }));
  assert.ok(airborne && contact && contact.speed < .5 && contact.tilt > .99);
  assert.ok(pack.o.grounded && pack.o.canStow && pack.o.settled >= 18);
  assert.ok(!director.active && !director.reason && miss < .05);
  assert.equal(guarded, 0);
  assert.equal(limited, 0);
  assert.ok(Math.abs(pack.o.supportH - 1) < .01);
  if (to === canal) assert.ok(overWater && elapsed < 25 && land.plan.wetAt(to.s, to.c) < 0);
  if (mode === 'Scenic') assert.ok(vacuum > 68 && vacuum < 69 && peakRate < 2.2);
  assert.ok(Math.abs(eta - elapsed) < .5 && Math.abs(used - fuelKg) < .25);
  assert.ok(Math.abs(start.air - pack.o.air - elapsed) < .001);
  assert.ok(Math.abs(wc.o.t - core.s.t + sim.origin) < 1e-5);
  return pack.o;
}

for (const mode of ['scenic', 'economy']) test('Native EVA · ladder, ' + mode + (mode === 'scenic' ? ', canal bank' : ', powered return'), async t => {
  const sim = await prepare();
  fly(sim, yard, t);
  const farSide = fly(sim, { ...far, mode }, t);
  const back = new EvaRoute16();
  assert.equal(back.start(farSide, { ...yard, mode }, sim.core.s.t), mode === 'economy');
  const arrived = fly(sim, mode === 'economy' ? { ...yard, mode } : canal, t);
  assert.ok(sim.pack.stow());
  assert.ok(sim.pack.arm());
  assert.equal(sim.pack.o.fuel, arrived.fuel);
  assert.ok(sim.pack.stow());
});

test('Native EVA · fresh far-side departure, reverse Scenic, Gateway and ship in strong wind', async t => {
  const sim = await prepare(far);
  sim.core.m._oc_ring_wind(123, 3);
  assert.ok(length(sim.pack.read().wind) > 0);
  fly(sim, { ...yard, mode: 'scenic' }, t);
  fly(sim, { s: 2543, c: 45 }, t);
  fly(sim, { s: 2643, c: -5 }, t);
  assert.ok(sim.pack.stow());
});
