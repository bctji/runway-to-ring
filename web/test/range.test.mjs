// The Range on the page (src/range-land.js, src/range-view.js) is the Range in the core (core/orbit_range.h): the same numbers, the same map, and
// near the eye the very triangles the craft flies into; and what is chosen to be drawn covers all there is to see, once, and no more than a
// laptop can draw. The core as WebAssembly, no browser. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Core, START } from '../src/core.js';
import { RE, latLonOf } from '../src/frames.js';
import { RANGE, RangeLand, SQUARES, WAY, WIDE, choose, heldBy, mapFrom, sizeOf } from '../src/range-land.js';
import { BUILT, KINDS, TRAIN, archOf, builtFrom, shapeOf, sitesOf, trainAt } from '../src/range-shape.js';

const here = dirname(fileURLToPath(import.meta.url)), core_ = join(here, '..', '..', 'core');
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no module at ${built}: build it first`;
let made = null, lots = 0;
const land = async () => {   // made as the page makes it, bit by bit
  if (made) return made;
  const by = RangeLand.make(new Core(await createRequire(import.meta.url)(built)()));
  for (lots = 0; ; lots++) { const { value, done } = by.next(); if (done) return (made = value); }
};
const dice = (n) => { let s = n * 2654435761 >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

test('the page and the headers tell of one Range', () => {
  const h = readFileSync(join(core_, 'orbit_range.h'), 'utf8'), plan = readFileSync(join(core_, 'range_plan.h'), 'utf8');
  const is = (name) => Number(new RegExp(`#define ${name} (-?[0-9.]+)`).exec(h)[1]);
  assert.deepEqual([RANGE.lat, RANGE.lon, RANGE.half, RANGE.net, RANGE.tile, RANGE.table, RANGE.top, RANGE.units, RANGE.told, RANGE.wide], ['LAT', 'LON', 'OUT_M', 'NET_M', 'TILE', 'TABLE', 'TOP_M', 'UNITS', 'TOLD', 'WIDE_M'].map((n) => is(`OC_RANGE_${n}`)));
  assert.equal(RANGE.out, Number(/RANGE_OUT = ([0-9.]+)/.exec(plan)[1]));
  assert.equal(RANGE.cell, Number(/RANGE_CELL = ([0-9.]+)/.exec(plan)[1]));
  const names = [...h.slice(h.indexOf('OC_WAY_X = 0')).matchAll(/OC_WAY_([A-Z]+)/g)].map((m) => m[1].toLowerCase());
  assert.deepEqual(WAY, names.slice(0, names.indexOf('fields')));
});

test('the land is made in lots that fit between two frames, the core\'s part and the page\'s', { skip }, async () => {
  const L = await land();
  assert.ok(lots > 100, `in ${lots} lots`);
  assert.equal(L.levels, 10);
  assert.ok(L.high[9][0] / RANGE.units > 2900 && L.low[9][0] === 0 && L.wets[9][0] === 1);
  let water = 0;
  for (let k = 0; k < L.wet.length; k++) water += L.wet[k] > 0;
  assert.ok(water * 0.001024 > 5 && water * 0.001024 < 30, `${(water * 0.001024).toFixed(1)} km2 of water`);
});

test('what is finer than the table is told to the card as the core has it', () => {
  // range-relief.js works out for the picture what core/range_rock.h does for the ground: the same sums, held together by their numbers
  const c = readFileSync(join(core_, 'range_rock.h'), 'utf8'), g = readFileSync(join(here, '..', 'src', 'range-relief.js'), 'utf8');
  const numbers = (s) => new Set([...s.replace(/\/\/[^\n]*/g, '').matchAll(/(?<![A-Za-z_0-9.])(\d+\.?\d*(?:e-?\d+)?)/g)].map((m) => Number(m[1])));
  const core = numbers(c.slice(c.indexOf('inline void gullies('), c.indexOf('}   // namespace rock'))), page = numbers(g.slice(g.indexOf('  void gullies(vec2 p'), g.indexOf('// The table between its places by Catmull')));
  assert.deepEqual([...core].filter((n) => !page.has(n)).sort(), [0.22, 3.4], 'but for the finest ledges, which are under a pixel of it, and how fine it goes');
  assert.deepEqual([...page].filter((n) => !core.has(n)), []);
  for (const n of ['0x8da6b343', '0xd8163841', '0x5bd1e995', '0x27d4eb2d']) assert.ok(c.includes(n) && g.includes(n), n);
});

test('a place is where the core has it, by the map and by latitude and longitude', { skip }, async () => {
  const L = await land(), map = mapFrom(START.lat, START.lon), r = dice(3);
  let worst = 0;
  for (let k = 0; k < 4000; k++) {
    const x = (r() - 0.5) * 60000, y = (r() - 0.5) * 60000, h = r() * 5000, p = map.at(x, y, h), back = map.of(p);
    assert.ok(Math.hypot(back[0] - x, back[1] - y, back[2] - h) < 1e-5 && back[3], `${x}, ${y}, ${h} came back as ${back}`);
    const i = Math.floor((x + RANGE.half) / 4), j = Math.floor((y + RANGE.half) / 4), t = L.tile(i >> 5, j >> 5), T = RANGE.told, s = (x + RANGE.half) / 4 - i, v = (y + RANGE.half) / 4 - j;
    const at = (a, b) => t[T * (((j & 31) + b) * 33 + (i & 31) + a)], sw = at(0, 0), se = at(1, 0), nw = at(0, 1), ne = at(1, 1);
    const drawn = s >= v ? sw + (se - sw) * s + (ne - se) * v : sw + (nw - sw) * v + (ne - nw) * s;   // the triangle the page draws there
    const [lat, lon] = latLonOf(p, START.lat, START.lon);
    worst = Math.max(worst, Math.abs(drawn - (Math.hypot(x, y) < RANGE.out ? L.height(lat, lon) : drawn)));
  }
  assert.ok(worst < 0.002, `what is drawn and what is met differ by ${worst} m`);
});

test('where one net gives way to the next they have the same ground', { skip }, async () => {
  const L = await land(), r = dice(9), N = RANGE.told, at = (t, p, q) => t[N * (q * 33 + p) + 0], as = (t, p, q) => t[N * (q * 33 + p) + 1];
  let off = 0;
  for (let k = 0; k < 500; k++) {
    // the net's second number is the wide net's first, at every fourth corner
    const i = 30 + Math.floor(r() * 66), j = 30 + Math.floor(r() * 66), wide = L.tileWide(i, j).slice(), p = Math.floor(r() * 32), q = Math.floor(r() * 32), a = i * 32 + p, b = j * 32 + q;   // of the wide net
    const net = L.tile((a * 4) >> 5, (b * 4) >> 5);
    off = Math.max(off, Math.abs(as(net, (a * 4) & 31, (b * 4) & 31) - at(wide, p, q)));
  }
  assert.ok(off < 1e-3, `they differ by up to ${off.toFixed(3)} m`);
});

test('what is chosen covers the ground once, finely where one is near, and in a number a laptop can draw', { skip }, async () => {
  const L = await land(), r = dice(5);
  for (let k = 0; k < 40; k++) {
    const w = L.way[Math.floor(r() * L.way.length)], eye = k < 30 ? [w.x, w.y, w.z + 20 + 300 * r()] : [(r() - 0.5) * 90000, (r() - 0.5) * 90000, 500 + 9000 * r()];
    const got = [], covered = new Uint8Array(512 * 512);
    choose(L, eye, 2, () => true, () => true, (x, y, level, off) => {
      got.push([x, y, level]);
      const i = (x + RANGE.half) / 128, j = (y + RANGE.half) / 128, m = 2 ** level;
      for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) covered[(j + b) * 512 + i + a]++;
      assert.ok(off >= 2 * sizeOf(level) || level === 0, `a piece of level ${level} is ${off.toFixed(0)} m off`);
    });
    for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) assert.ok(covered[j * 512 + i] === 1 || (covered[j * 512 + i] === 0 && L.high[0][j * 512 + i] === 0), `square ${i}, ${j} drawn ${covered[j * 512 + i]} times`);
    assert.ok(got.length < 700, `${got.length} pieces`);
    if (k < 30) {   // the ground under the eye is the net itself
      const under = got.find(([x, y, level]) => eye[0] >= x && eye[0] < x + sizeOf(level) && eye[1] >= y && eye[1] < y + sizeOf(level));
      assert.equal(under[2], 0);
    }
  }
  // the net's corners not at hand yet: the table's do
  choose(L, [0, 0, 4000], 2, () => false, () => true, (x, y, level) => assert.ok(level >= WIDE));
  assert.equal(sizeOf(WIDE), SQUARES * RANGE.cell * 4);
});

test('the Way as the page has it is a loop on the ground', { skip }, async () => {
  const L = await land(), n = L.way.length;
  assert.ok(n > 1500 && L.way[n - 1].along > 45000);
  for (let i = 0; i < n; i += 7) assert.ok(Math.abs(L.rough(L.way[i].x, L.way[i].y) - L.way[i].z) < (L.way[i].along > 33300 ? 9 : 3), `${L.rough(L.way[i].x, L.way[i].y)} against ${L.way[i].z}`);
  assert.ok(Math.hypot(L.way[0].x - L.way[n - 1].x, L.way[0].y - L.way[n - 1].y) < 60);
  assert.equal(RE, 6371000);
});

test('what is built there is drawn round the boxes that are solid, and nothing of it out in the air', { skip }, async () => {
  const h = readFileSync(join(core_, 'orbit_range.h'), 'utf8'), names = (from) => [...h.slice(h.indexOf(`OC_BUILT_${from} = 0`)).matchAll(/OC_BUILT_([A-Z]+)/g)].map((m) => m[1].toLowerCase());
  assert.deepEqual(KINDS, names('DECK').slice(0, KINDS.length));
  assert.deepEqual(BUILT, names('X').slice(0, names('X').indexOf('fields')));
  const L = await land(), sites = sitesOf(builtFrom(L.m));
  assert.equal(sites.length, 4);
  for (const s of sites) {
    const deck = s.boxes.find((b) => b.kind === 'deck'), g = shapeOf(s, deck ? [-224, 224] : null), stray = { n: 0, by: 0 };
    assert.ok(g.idx.length > 60 && g.pos.every(Number.isFinite) && g.way.every(Number.isFinite), 'a shape with a hole in its numbers');
    for (let k = 0; k < g.pos.length; k += 3) {   // how far each corner is out of the nearest box
      const x = g.pos[k] + s.x, y = g.pos[k + 1] + s.y, z = g.pos[k + 2];
      let off = 1e9;
      for (const b of s.boxes) { const a = Math.abs((x - b.x) * b.hx + (y - b.y) * b.hy) - b.long / 2, c = Math.abs((y - b.y) * b.hx - (x - b.x) * b.hy) - b.wide / 2; off = Math.min(off, Math.max(a, c, z - b.top, b.low - z)); }
      if (off > 1.3) stray.n++;
      stray.by = Math.max(stray.by, off);
    }
    // eaves are within a metre and a bit; what is further out is a flag, a tunnel's mouth, or the arch's round line between its boxes
    assert.ok((s.boxes.length < 5 || stray.n < g.pos.length / 3 * 0.12) && stray.by < 12, `${s.boxes[0].kind}: ${stray.n} of ${g.pos.length / 3} corners out of the boxes, by up to ${stray.by.toFixed(1)} m`);
  }
  const { line } = archOf(sites.find((s) => s.boxes.some((b) => b.kind === 'arch')));
  for (let i = 1; i < line.length; i++) assert.ok(line[i][0] > line[i - 1][0] && Math.abs(line[i][1] - line[i - 1][1]) < 17, 'the arch has a break in it');
  assert.ok(Math.abs(line[0][1] - line[line.length - 1][1]) < 1 && Math.max(...line.map((p) => p[1])) - line[0][1] > 100);
  // the train comes out of the mountain, goes over, and is gone in it again, one way and then the other
  assert.equal(trainAt(TRAIN.every - 1, 477), null);
  assert.ok(trainAt(0.1, 477) < -270 && trainAt(TRAIN.every + 0.1, 477) > 270 && Math.abs(trainAt((477 + TRAIN.long) / 2 / TRAIN.speed, 477)) < 1e-9);
});

test('the falls come off a lip that is there and fall as far as the wall does', { skip }, async () => {
  const L = await land(), { horseshoe, thinFalls } = await import('../src/range-lips.js'), shoe = horseshoe(L.way), thin = thinFalls(L);
  for (const p of shoe.lip.filter((q) => Math.abs(q.along) < 0.7 * shoe.lip[0].along * -1)) {   // (its ends are in the walls)
    assert.ok(Math.abs(L.ground(p.x + 6 * -p.out[0], p.y + 6 * -p.out[1]) - 700) < 6, `behind the lip the ground is at ${L.ground(p.x - 6 * p.out[0], p.y - 6 * p.out[1]).toFixed(1)}`);
    assert.ok(L.ground(p.x + 30 * p.out[0], p.y + 30 * p.out[1]) < 660, 'the water falls onto a floor that is as high as its lip');
  }
  assert.ok(thin.length >= 5, `${thin.length} thin falls`);
  for (const t of thin) {
    const at = (d) => L.ground(t.x + t.out[0] * d, t.y + t.out[1] * d);
    assert.ok(Math.abs(at(0) - t.z) < 1 && t.drop > 120 && t.drop < 420, `${t.drop.toFixed(0)} m`);
    assert.ok(t.z - t.drop > Math.min(at(24), at(30), at(36)) - 6 && at(36) < t.z - 0.8 * t.drop, 'its foot hangs in the air, or its lip leans back');
  }
});

test('the current the rivers are drawn by runs where the core has its water, and down it', { skip }, async () => {
  const { OUTLET, STREAM, WATERS, riversOf, streamOf } = await import('../src/range-stream.js'), plan = readFileSync(join(core_, 'range_plan.h'), 'utf8');
  // the plan's own numbers, said again on the page
  const rows = [...plan.slice(plan.indexOf('RANGE_OUTLET[]'), plan.indexOf('RANGE_OUTLET_PLACES')).matchAll(/\{(-?\d+), (-?\d+), (-?\d+), (\d+),/g)].map((m) => [Number(m[1]), Number(m[2]), Number(m[4])]);
  assert.deepEqual(OUTLET, rows);
  assert.deepEqual([WATERS.snout, WATERS.spring, WATERS.meet], ['SNOUT', 'SPRING', 'MEET'].map((n) => Number(new RegExp(`RANGE_${n} = (\\d+)`).exec(plan)[1])));
  const L = await land(), rivers = riversOf(L.way), s = RANGE.net * RANGE.tile;
  const told = (x, y, which) => { const i = Math.floor((x + RANGE.half) / s), j = Math.floor((y + RANGE.half) / s), p = Math.round((x + RANGE.half - i * s) / RANGE.net), q = Math.round((y + RANGE.half - j * s) / RANGE.net); return L.tile(i, j)[(q * (RANGE.tile + 1) + p) * RANGE.told + which]; }, wetAt = (x, y) => told(x, y, 2);
  assert.deepEqual(rivers.map((r) => r.length > 600), [true, true, true]);
  // every place of a river's middle is in the core's water, about as far in as the river is half wide there; and the water's height falls along it
  // (but for the way out's first two kilometres, where its bed and the Way's lie across one another)
  rivers.forEach((line, k) => {
    let off = 0;
    for (const [x, y, half] of line) { const w = wetAt(x, y); assert.ok(w > 1, `river ${k}: its middle at ${x.toFixed(0)}, ${y.toFixed(0)} is ${w.toFixed(1)} m within water`); if (w < 30) off = Math.max(off, Math.abs(w - half)); }
    assert.ok(off < 9, `river ${k}: its half width is off by ${off.toFixed(1)} m`);
    for (let i = k === 2 ? 120 : 40; i < line.length; i += 40) assert.ok(told(line[i][0], line[i][1], 0) < told(line[i - 40][0], line[i - 40][1], 0) + 0.5, `river ${k} runs uphill at its place ${i}`);
  });
  // and the map made of them says of a place beside one how far down it is and on which side
  const map = streamOf(L.way), n = STREAM.side, cell = (2 * RANGE.half) / n, read = (x, y) => { const at = 4 * (Math.floor((y + RANGE.half) / cell) * n + Math.floor((x + RANGE.half) / cell)); return [Math.atan2(map[at + 1] - 128, map[at] - 128) * STREAM.round / (2 * Math.PI), ((map[at + 2] - 128) / 127) * STREAM.wide, Math.hypot(map[at] - 128, map[at + 1] - 128), (map[at + 3] - 128) / 127]; };
  assert.equal(map.length, n * n * 4);
  assert.ok(read(-20000, 20000)[2] === 0, 'a current where no river is');
  const alone = (line, x, y) => rivers.every((other) => other === line || other.every((q) => Math.hypot(q[0] - x, q[1] - y) > 150));   // (where two meet, the nearer has the place)
  for (const line of rivers) for (let i = 30; i + 30 < line.length; i += 23) {
    if (!alone(line, line[i][0], line[i][1])) continue;
    const [ax, ay] = line[i], [bx, by] = line[i + 2], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), here = read(ax, ay), on = read(bx, by), right = read(ax + (dy / len) * 60, ay - (dx / len) * 60);
    const out = ((on[0] - here[0] - len) % STREAM.round + STREAM.round * 1.5) % STREAM.round - STREAM.round / 2, went = len + out;   // (the map's way down comes round every 256 m)
    assert.ok(here[2] > 100 && Math.abs(out) < 48,   // (a place of the map is 32 m wide, and read here at its middle)
      `${len.toFixed(0)} m down the river at ${ax.toFixed(0)}, ${ay.toFixed(0)} the map says ${went.toFixed(0)} m`);
    assert.ok(Math.abs(here[1]) < 32 && right[1] > 28 && right[1] < 92, `60 m to the right of it the map says ${right[1].toFixed(0)} m`);
  }
  // a bend to the left is over nought: the gorge's first, which the Way takes to the right going up, the water takes to the left coming down
  const turns = rivers[0].map(([x, y]) => read(x, y)[3]);
  assert.ok(Math.max(...turns) > 0.25 && Math.min(...turns) < -0.25, 'the rivers have no bends');
});

test('somebody is at home in the village and at the hut, and a craft in the Sun is not burnt white for the village\'s sake', { skip }, async () => {
  const L = await land(), sites = sitesOf(builtFrom(L.m)), village = sites.find((s) => s.boxes.some((b) => b.kind === 'church')), hut = sites.find((s) => s.boxes.some((b) => b.kind === 'hut')), refuge = sites.find((s) => s.boxes.some((b) => b.kind === 'refuge'));
  // smoke comes from the top of a chimney that is there: over a house's own box, under its ridge's height and a little
  for (const [s, least, most] of [[village, 10, 30], [hut, 1, 1], [refuge, 0, 0]]) {
    const g = shapeOf(s), n = g.smoke.length / 4;
    assert.ok(n >= least && n <= most, `${s.boxes[0].kind}: ${n} chimneys smoke`);
    for (let k = 0; k < n; k++) {
      const [x, y, z, which] = g.smoke.slice(4 * k, 4 * k + 4), b = s.boxes[which];
      assert.ok(b && ['house', 'hut'].includes(b.kind) && Math.abs((x + s.x - b.x) * b.hx + (y + s.y - b.y) * b.hy) < b.long / 2 && Math.abs((y + s.y - b.y) * b.hx - (x + s.x - b.x) * b.hy) < b.wide / 2 && z > b.top && z < b.top + 0.5, `smoke ${k} of ${b && b.kind} is not at its chimney`);
    }
  }
  // the eye opens up to 2.2 times for shaded ground ahead (range.js, adapt): a craft in the Sun keeps within a fifth of what it had, one in the shade has all of it
  for (const opened of [1, 1.4, 2.2]) {
    assert.ok(opened * heldBy(opened, 1) < 1.2 && opened * heldBy(opened, 1) >= 1, `opened ${opened} times, a sunlit craft is ${(opened * heldBy(opened, 1)).toFixed(2)} times as bright`);
    assert.equal(heldBy(opened, 0), 1);
  }
});
