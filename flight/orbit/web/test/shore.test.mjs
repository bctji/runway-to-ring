// The island on the page (src/shore*.js) is the core's (core/shore.cpp): the same place and numbers, and the same share of the sea's waves left about
// it, so that the water drawn at its beach is the water that is solid there. The first tests need the core as WebAssembly. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CALM, SHORE, SHORE_OUT, calmAt, inFrom } from '../src/shore-level.js';
import { GULF, TO_SHORE, heightAt, shareAt } from '../src/sea-level.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const coreAt = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const noCore = !existsSync(coreAt) && `no module at ${coreAt}: build it first`;
const header = readFileSync(join(here, '..', '..', 'core', 'orbit_shore.h'), 'utf8');
const define = (n) => Number(header.match(new RegExp(`#define ${n}\\s+\\(?(-?[\\d.]+)`))[1]);
const dice = (n) => { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

test('where it is and its readouts are orbit_shore.h\'s', () => {
  assert.equal(SHORE.at, GULF.shoreM);
  assert.deepEqual({ ...SHORE, at: 0 }, { at: 0, half: define('OC_SHORE_HALF_M'), bow: define('OC_SHORE_BOW_M'), grid: define('OC_SHORE_GRID_M'), most: define('OC_SHORE_MOST_M'), from: define('OC_SHORE_FROM_M'), to: define('OC_SHORE_TO_M'),
    wide: define('OC_SHORE_WIDE_M'), lightIn: define('OC_SHORE_LIGHT_IN_M'), lightAside: define('OC_SHORE_LIGHT_ASIDE_M'), harbourIn: define('OC_SHORE_HARBOUR_IN_M'), harbourAside: define('OC_SHORE_HARBOUR_ASIDE_M'),
    harbourLong: define('OC_SHORE_HARBOUR_LONG_M'), harbourWide: define('OC_SHORE_HARBOUR_WIDE_M') });
  assert.deepEqual(CALM, { in: define('OC_SHORE_CALM_IN_M'), out: define('OC_SHORE_CALM_OUT_M'), far: define('OC_SHORE_CALM_FAR_M'), near: define('OC_SHORE_CALM_NEAR_M'), bar: define('OC_SHORE_CALM_BAR'), edge: define('OC_SHORE_CALM_EDGE'),
    up: define('OC_SHORE_CALM_UP_M'), lee: define('OC_SHORE_CALM_LEE_M'), back: define('OC_SHORE_CALM_BACK_M') });
  const names = [...header.slice(header.indexOf('OC_SHORE_NEAR = 0'), header.indexOf('OC_SHORE_COUNT')).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\bOC_SHORE_([A-Z_]+)\b/g)].map((m) => m[1].toLowerCase());
  assert.deepEqual(SHORE_OUT, names);
});

test('what it takes of the waves is what the core takes, and the water at its beach the water that is solid there', { skip: noCore }, async () => {
  const m = await require(coreAt)(), r = dice(9);
  m._oc_reset(32.91569901, -97.02600098, 180.3);
  const at = m._oc_sea_waves_out() / 8, waves = Float64Array.from(m.HEAPF64.subarray(at, at + m._oc_sea_waves_out_len()));
  let calm = 0, water = 0, partly = 0, shallow = 0;
  for (let i = 0; i < 30000; i++) {
    const along = SHORE.at + (r() - 0.4) * 20000, aside = (r() - 0.5) * 16000, t = r() * 80000, x = along * TO_SHORE[0] + aside * TO_SHORE[1], y = along * TO_SHORE[1] - aside * TO_SHORE[0];
    const c = calmAt(along, aside);
    calm = Math.max(calm, Math.abs(c - m._oc_shore_calm(along, aside)));
    water = Math.max(water, Math.abs(heightAt(waves, x, y, t) - m._oc_sea_level_at(x, y, t)));
    if (c > 0 && c < 1) partly++;
    if (m._oc_shore_by(along, aside) > -3 && Math.abs(inFrom(along, aside)) < 400) shallow++;
    assert.ok(Math.abs(m._oc_shore_at(x, y) - m._oc_shore_by(along, aside)) < 1e-9);
    assert.ok(Math.abs(shareAt(x, y) - c) < 1e-12);   // nothing else has taken anything of them so near the platform
  }
  assert.ok(calm < 1e-12 && water < 1e-6, `they part by ${calm} of the waves, ${water} m of water`);
  assert.ok(partly > 5000 && shallow > 200, `${partly} places where the waves are dying, ${shallow} in the shallows and on the beach: the test asks little`);
});

// ---- drawn where it is solid ---------------------------------------------------------------------------------------------
import { FIELD, TIERS, heightIn, latticeOf, meshOf, sheetOf } from '../src/shore-land.js';
import { BOATS, DRAUGHT, SHORE_KIND, boat, boatNow, built, builtBoxes, drop, lampAt } from '../src/shore-built.js';
import { RE } from '../src/frames.js';

const run = (steps) => { let r = steps.next(); while (!r.done) r = steps.next(); return r.value; };
let kept = null;
async function island() {
  if (kept) return kept;
  const m = await require(coreAt)();
  m._oc_reset(32.91569901, -97.02600098, 180.3);
  const L = run(latticeOf((a, b) => m._oc_shore_by(a, b)));
  return (kept = { m, L });
}

test('the mesh stands on the core\'s lattice, and nowhere further from the ground than its tier lets it: at high, three centimetres', { skip: noCore }, async () => {
  const { m, L } = await island(), r = dice(4), said = [];
  for (const tier of ['low', 'medium', 'high']) {
    const M = run(meshOf(L, tier)), n = M.at.length / 3;
    let corner = 0, round = 0;
    for (let k = 0; k < 4000; k++) {
      const i = Math.floor(r() * n), x = M.at[i * 3], y = M.at[i * 3 + 1], z = M.at[i * 3 + 2];
      corner = Math.max(corner, Math.abs(M.high[i] - m._oc_shore_by(SHORE.at + x, z)));   // a corner is on the ground the core has there
      round = Math.max(round, Math.abs(y - (M.high[i] - (x * x + z * z) / (2 * RE))));     // and as far under the foot's level as the Earth is round
    }
    assert.ok(corner < 0.01 && round < 0.01, `${tier}: a corner ${corner} m off the ground, ${round} m off the sphere`);
    assert.ok(M.off <= TIERS[tier].most + 1e-9, `${tier}: ${M.off} m from the lattice`);
    // between corners too: the core's ground is flat between the lattice's, so a square of the mesh is off by no more than at the lattice's corners in it
    let between = 0;
    for (let k = 0; k < 3000; k++) {
      const t = Math.floor(r() * (M.index.length / 3)) * 3, [a, b, c] = [M.index[t], M.index[t + 1], M.index[t + 2]], u = r(), v = r() * (1 - u), w = 1 - u - v, at = (j) => u * M.at[a * 3 + j] + v * M.at[b * 3 + j] + w * M.at[c * 3 + j];
      const x = at(0), z = at(2), drawn = at(1) + (x * x + z * z) / (2 * RE);
      between = Math.max(between, Math.abs(drawn - m._oc_shore_by(SHORE.at + x, z)));
    }
    assert.ok(between <= TIERS[tier].most + 0.01, `${tier}: ${between} m from the ground between corners`);
    said.push(`${tier}: ${M.index.length / 3} triangles, ${M.off.toFixed(3)} m from the lattice, ${between.toFixed(3)} m from the ground between corners`);
  }
  assert.ok(TIERS.high.most < 0.1, 'a hand\'s breadth');
  console.log(`  ${said.join('; ')}`);
  // and the lattice read back is the core's, between its corners as on them
  let off = 0;
  for (let k = 0; k < 5000; k++) { const a = FIELD.a0 + r() * (FIELD.a1 - FIELD.a0), b = FIELD.b0 + r() * (FIELD.b1 - FIELD.b0); off = Math.max(off, Math.abs(heightIn(L, a, b) - m._oc_shore_by(SHORE.at + a, b))); }
  assert.ok(off < 1e-4, `${off} m`);
  // the sheet on the shallows lies only where there is shallow water under some of it
  const S = sheetOf(L, 2);
  assert.ok(S.index.length > 3000);
  for (let k = 0; k < S.at.length; k += 3 * 97) assert.ok(heightIn(L, S.at[k], S.at[k + 2]) < 4, 'the sheet on a dune');
});

test('what is built is drawn round the core\'s own boxes, and the lamp is in the lighthouse\'s', { skip: noCore }, async () => {
  const { m, L } = await island(), p = m._oc_shore_boxes_out() / 8, boxes = builtBoxes(Array.from(m.HEAPF64.subarray(p, p + m._oc_shore_boxes_out_len()))), ground = (x, z) => heightIn(L, x, z);
  assert.ok(boxes.length >= 6 && boxes.filter((b) => b.kind === SHORE_KIND.mole).length === 3);
  for (const b of boxes) {
    const S = built([b], ground, 2), eaves = b.kind === SHORE_KIND.mole ? 0.95 : 0.5;
    let top = -1e9, out = 0;
    for (let i = 0; i < S.at.length; i += 3) {
      const [x, y, z] = [S.at[i], S.at[i + 1] + drop(S.at[i], S.at[i + 2]), S.at[i + 2]];
      top = Math.max(top, y);
      out = Math.max(out, b.x0 - x, x - b.x1, b.z0 - z, z - b.z1);
    }
    assert.ok(S.index.length > 0 && Math.abs(top - b.y1) < (b.kind === SHORE_KIND.mole ? 0.9 : 0.35) && out < eaves,   // (the mole's kerb and its posts stand on its top)
      `a box of kind ${b.kind}: drawn to ${top.toFixed(2)} m where it is solid to ${b.y1}, and ${out.toFixed(2)} m out of it`);
  }
  const lamp = lampAt(boxes), house = boxes.find((b) => b.kind === SHORE_KIND.lighthouse);
  assert.ok(lamp.at[0] > house.x0 && lamp.at[0] < house.x1 && lamp.at[2] > house.z0 && lamp.at[2] < house.z1 && lamp.at[1] < house.y1 && lamp.at[1] > house.y1 - 8);
});

test('a boat lies on the water the core is solid at, in the harbour or beyond it, and on the ground when that water has gone', { skip: noCore }, async () => {
  const { m, L } = await island(), ground = (x, z) => heightIn(L, x, z);
  const level = (t) => (a, b) => { const al = SHORE.at + a; return m._oc_sea_level_at(al * TO_SHORE[0] + b * TO_SHORE[1], al * TO_SHORE[1] - b * TO_SHORE[0], t); };
  BOATS.forEach((b, i) => {
    assert.ok(ground(b.x, b.z) < -2 * DRAUGHT, `boat ${i} has ${-ground(b.x, b.z)} m of water`);
    assert.ok(boat(b, 1).index.length > 100);
    for (const t of [10, 500.3, 7777]) {
      const now = boatNow(b, level(t), ground, t, i);
      assert.ok(!now.aground && Math.abs(now.p[1] + drop(b.x, b.z) - level(t)(b.x, b.z)) < 0.1 && Math.abs(now.roll) < 0.1 && Math.abs(now.pitch) < 0.1, `boat ${i} at ${t} s: ${JSON.stringify(now)}`);
    }
    const dry = boatNow(b, () => -20, ground, 0, i);   // the sea drawn down from under it
    assert.ok(dry.aground && Math.abs(dry.p[1] + drop(b.x, b.z) - (ground(b.x, b.z) + DRAUGHT * b.long / 10)) < 0.6 && Math.abs(dry.roll) > 0.1, `boat ${i} aground: ${JSON.stringify(dry)}`);
  });
});
