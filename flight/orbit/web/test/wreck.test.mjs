// A wreck (fx-wreck.js) keeps to mechanics: the break-up itself sends the whole nowhere; nothing gains energy from a floor,
// and nothing goes through it; a harder blow breaks no less; everything comes to rest, and lies flat; where there is nothing
// to fall to they drift apart in straight lines; and the same crash is the same wreck, however fast the page draws. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCraft } from '../src/craft-parts.js';
import { BONES, CHUNKS, SKELETON, poseAll } from '../src/craft-shape.js';
import { add3, dot3, len3, moved, mul3, sub3, turned, unit3 } from '../src/craft-mesh.js';
import { PARTS, REST_AFTER, STEP, Shards, Wreck, blaze, blowOf, smoulder } from '../src/fx-wreck.js';

const crash = (over = {}) => new Wreck({ v: [140, -9, 2], up: [0, 1, 0], height: 2.0, seed: 3, ...over });
const mass = (w) => w.bodies.reduce((s, b) => s + b.m, 0);
const sum = (w, f) => w.bodies.reduce((s, b) => add3(s, f(b)), [0, 0, 0]);
const middle = (w) => mul3(sum(w, (b) => mul3(b.p, b.m)), 1 / mass(w)), going = (w) => mul3(sum(w, (b) => mul3(b.v, b.m)), 1 / mass(w));
const lowest = (w) => Math.min(...w.bodies.flatMap((b) => b.at.map((q) => dot3(add3(b.p, turned(b.R, q)), w.up)))) - w.floor;

test('in the open the pieces\' middle goes on as the craft was going, and each piece in a straight line', () => {
  const v = [40, 4, -2], w = new Wreck({ v, up: [0, 1, 0], height: null, g: 0, air: 0, seed: 8, gear: true }), c0 = middle(w);
  assert.equal(w.bodies.length, PARTS.length, 'a blow of 40 m/s takes it all apart');
  assert.ok(len3(sub3(going(w), v)) < 1e-9, `the whole is sent off at ${len3(sub3(going(w), v))} m/s`);
  const from = w.bodies.map((b) => [...b.p]), way = w.bodies.map((b) => [...b.v]);
  w.to(5);
  assert.ok(len3(sub3(middle(w), add3(c0, mul3(v, 5)))) < 1e-6);
  w.bodies.forEach((b, i) => assert.ok(len3(sub3(b.p, add3(from[i], mul3(way[i], 5)))) < 1e-6, `piece ${i} bends its way`));
  for (let i = 0; i < w.bodies.length; i++) for (let j = 0; j < i; j++) assert.ok(len3(sub3(way[i], way[j])) > 0.05, 'two of them stay together');
});

test('turning free, a piece keeps its spin and its energy', () => {
  const w = new Wreck({ v: [0, 0, 0], up: [0, 1, 0], height: null, g: 0, air: 0, seed: 4 }), b = w.bodies[0];
  b.L = [30, 260, 90];   // t m2/s, about none of its axes
  const e = w.energy(), L = [...b.L];
  w.to(20);
  assert.deepEqual(b.L, L);
  assert.ok(Math.abs(w.energy() / e - 1) < 0.01, `its energy is ${(w.energy() / e).toFixed(4)} of what it was after 20 s`);
});

test('on a floor nothing gains energy, nothing goes through, and everything comes to rest, on its flat side', () => {
  const kinds = [{ v: [140, -9, 2], height: 2 }, { v: [90, -60, 0], height: 1.4 }, { v: [4, -3.5, 1], height: 3, gear: true }, { v: [70, -1, 0], height: 2 }, { v: [30, -170, 10], height: 0.4 }, { v: [50, -12, 0], height: 2.6, up: unit3([0.3, 1, 0.5]) }];
  for (const k of kinds) for (const seed of [1, 2, 3]) {
    const w = crash({ ...k, seed }), told = `${k.v} m/s, seed ${seed}`;
    for (let i = 0; i < 40 && lowest(w) < -0.02; i++) w.to((i + 1) * STEP);   // what the core let under the floor is let out first
    let e = w.energy();
    for (let t = w.steps * STEP + STEP; t <= REST_AFTER + 1e-6; t += STEP) {
      w.to(t);
      const now = w.energy();
      assert.ok(now <= e * 1.002 + 0.02 * mass(w), `${told}: at ${t.toFixed(2)} s it has gained ${(now - e).toFixed(1)} kJ of ${e.toFixed(0)}`);
      e = Math.min(e, now);
      if (w.steps % 5 === 0) assert.ok(lowest(w) > -0.12, `${told}: ${(-lowest(w)).toFixed(2)} m under the floor at ${t.toFixed(2)} s`);
    }
    for (const b of w.bodies) {
      const name = b.which.map((i) => PARTS[i].name).join('+'), high = dot3(b.p, w.up) - w.floor;
      assert.ok(len3(b.v) < 0.25, `${told}: ${name} still goes at ${len3(b.v).toFixed(2)} m/s after ${REST_AFTER} s`);
      const flat = { finL: 0.8, finR: 0.8, wingL: 1.0, wingR: 1.0, ductL: 1.3, ductR: 1.3, nose: 1.7, tail: 2.1, body: 2.1 }[name];
      if (flat) assert.ok(high < flat, `${told}: the ${name} stands on end, its middle ${high.toFixed(2)} m up`);
    }
  }
});

test('the harder the blow the more of it comes apart: a heavy landing takes the legs, a slide on the belly nothing', () => {
  const pieces = (v, over = {}) => crash({ v, gear: true, height: 3, ...over }).bodies.length;
  assert.equal(pieces([0.5, -1, 0]), 1);
  assert.equal(pieces([75, -0.8, 0], { gear: false, height: 2 }), 1, 'let down gently on its belly at 75 m/s it stays whole');
  assert.equal(pieces([2, -4.5, 0]), 4, 'the three legs, and all the rest');
  let was = 0;
  for (const v of [1, 4, 8, 10, 13, 17, 22, 26, 31, 40]) { const n = pieces([0, -v, 0]); assert.ok(n >= was, `${v} m/s breaks less than a softer blow`); was = n; }
  assert.equal(was, PARTS.length);
  assert.ok(blowOf([80, -2, 0], [0, 1, 0], true) < 8 && blowOf([80, -2, 0], [0, 1, 0], false) > 80);
});

test('stopped by a tower high up it comes apart by the speed it had, and what is left falls to the street', () => {
  const w = crash({ v: [15, -1, 0], blow: 130, height: 180, soft: false });
  assert.equal(w.bodies.length, PARTS.length - 3, 'all but the legs, which were up');
  let was = 1e9;
  for (let t = 0.5; t < 3; t += 0.5) { w.to(t); const h = Math.max(...w.bodies.map((b) => dot3(b.p, w.up))) - w.floor; assert.ok(h < was); was = h; }
  w.to(REST_AFTER);
  for (const b of w.bodies) assert.ok(dot3(b.p, w.up) - w.floor < 2.2 && len3(b.v) < 0.25, 'something is still up there');
});

test('whole, it slides on its belly the right way up, about as far as friction and the air let it', () => {
  const w = crash({ v: [75, -0.8, 0], height: 2, air: 0, soft: false });
  w.to(REST_AFTER);
  assert.equal(w.bodies.length, 1);
  const b = w.bodies[0], far = b.p[0], due = 75 ** 2 / (2 * 0.42 * 9.81);
  assert.ok(far > 0.8 * due && far < 1.1 * due, `${far.toFixed(0)} m, against v2 / 2 u g = ${due.toFixed(0)}`);
  assert.ok(turned(b.R, [0, 1, 0])[1] > 0.97, 'it has rolled over');
  const air = crash({ v: [75, -0.8, 0], height: 2, air: 1, soft: false }).to(REST_AFTER).bodies[0].p[0];
  assert.ok(air < far - 20, 'the air does not hold it back');
});

test('what the core let into the ground comes out where it went in, not metres up', () => {
  const w = crash({ v: [200, 0, 0], height: 0.4, up: unit3([-0.7, 0.7, 0]) });   // flown nose first into it at 45 degrees, its middle at the ground
  assert.ok(lowest(w) > -0.7, `it begins ${(-lowest(w)).toFixed(1)} m under`);
  let high = 0;
  for (let t = 0; t < 8; t += 0.1) { w.to(t); for (const b of w.bodies) if (b.m > 3) high = Math.max(high, dot3(b.p, w.up) - w.floor); }
  assert.ok(high < 45, `a heavy piece is thrown ${high.toFixed(0)} m up`);   // 200 m/s would take it to 2,000
});

test('the same crash is the same wreck, at any frame rate, forward or gone back', () => {
  const a = crash({ gear: true }), b = crash({ gear: true });
  for (let t = 0; t <= 3; t += 0.1) a.to(t);
  a.to(3);
  b.to(3);
  assert.deepEqual(a.matrices(), b.matrices());
  assert.deepEqual(a.marks, b.marks);
  b.to(9); b.to(3);
  assert.deepEqual(a.matrices(), b.matrices());
  assert.notDeepEqual(crash({ gear: true, seed: 4 }).to(3).matrices(), a.matrices());
});

test('every part starts where it was on the craft; a leg that is up goes with what it is folded into', () => {
  const w = crash({ gear: false, height: 3 });
  assert.equal(w.matrices().length, PARTS.length);
  for (const m of w.matrices()) m.forEach((x, i) => assert.ok(Math.abs(x - [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0][i]) < 1e-12));
  const m = w.to(2).matrices(), at = (n) => m[PARTS.findIndex((p) => p.name === n)];
  assert.deepEqual(at('gearL'), at('wingL'));
  assert.deepEqual(at('gearN'), at('nose'));
  assert.deepEqual(PARTS.slice(0, 7).map((p) => p.name), CHUNKS);
});

test('the corners each part lies on are the drawn part\'s own', () => {
  const { craft } = buildCraft(1, true), m = poseAll({ gear: 1 }), parts = Object.fromEntries(PARTS.map((p) => [p.name, []]));
  const moves = PARTS.map((_, k) => [1, 0, 0, 1000 * (k + 1), 0, 1, 0, 0, 0, 0, 1, 0]), far = poseAll({ gear: 1 }, moves);   // each part sent its own way tells whose a corner is
  for (const i of new Set(craft.idx)) {
    const b = craft.bone[i], here = moved(m[b], craft.at(i)), k = Math.round((moved(far[b], craft.at(i))[0] - here[0]) / 1000) - 1;
    parts[PARTS[k].name].push(here);
  }
  for (const p of PARTS) {
    assert.ok(parts[p.name].length > 50, `${p.name}: nothing drawn is carried by it`);
    let out = 0, worst = null;
    for (let i = 0; i < 300; i++) {
      const y = 1 - (2 * (i + 0.5)) / 300, a = i * 2.399963, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r];
      const gap = Math.max(...parts[p.name].map((q) => dot3(q, d))) - Math.max(...p.at.map((q) => dot3(q, d)));
      if (gap > out) { out = gap; worst = d.map((x) => x.toFixed(2)); }
    }
    assert.ok(out < 0.75, `the drawn ${p.name} stands ${out.toFixed(2)} m out of its corners toward ${worst}`);
  }
  // and nobody who only draws the craft whole is given them
  assert.deepEqual(SKELETON, [...BONES, ...CHUNKS.slice(1)]);
  assert.ok(buildCraft(0).craft.bone.every((b) => b < BONES.length) && buildCraft(0, true).craft.bone.some((b) => b >= BONES.length));
});

test('the shards are thrown, held back by the air at once, and lie flat on the floor; without air they fly on', () => {
  const make = (over) => new Shards({ count: 60, v: [120, -8, 0], up: [0, 1, 0], floor: -2, blow: 20, seed: 5, ...over });
  const s = make({}), sent = s.all.map((x) => [...x.v]);
  s.to(1.5);
  const speed = (all) => all.reduce((a, x) => a + len3(x.v), 0) / all.length;
  assert.ok(speed(s.all) < 0.3 * (sent.reduce((a, v) => a + len3(v), 0) / sent.length), 'light plates keep their speed in thick air');
  s.to(REST_AFTER);
  for (const x of s.all) {
    assert.ok(x.p[1] >= -2 && x.p[1] < -1.9, `one hangs at ${(x.p[1] + 2).toFixed(2)} m`);
    assert.ok(s.axes(x).n[1] > 0.99 && Math.abs(dot3(s.axes(x).x, s.axes(x).n)) < 1e-9, 'one stands on its edge');
  }
  // high up, each comes to fall as fast as its weight drives it through the air: v2 = 2 m g / (rho Cd A), Cd 1.1
  const high = make({ floor: -2000 }).to(9), from = high.all.map((x) => x.p[1]);
  high.to(10);
  high.all.forEach((x, i) => { const due = Math.sqrt((2 * x.heavy * 9.81) / (1.225 * 1.1)), got = from[i] - x.p[1]; assert.ok(Math.abs(got / due - 1) < 0.05, `a plate of ${x.heavy.toFixed(0)} kg to the m2 falls at ${got.toFixed(1)} m/s, not ${due.toFixed(1)}`); });
  const free = make({ air: 0, g: 0, floor: null }), v = free.all.map((x) => [...x.v]);
  free.to(10);
  free.all.forEach((x, i) => assert.ok(len3(sub3(x.v, v[i])) < 1e-9));
  assert.deepEqual(make({}).to(2).all, make({}).to(1).to(2).all);
});

test('it burns by what there was to burn, the air to burn it in and the blow, and burns out', () => {
  assert.ok(blaze(0, 20, 1) > blaze(0, 2, 1) && blaze(0, 20, 1) > blaze(0, 20, 0) && blaze(5, 20, 1) < 0.01 && blaze(-1, 20, 1) === 0);
  assert.equal(blaze(0, 20, 1, 4), 0, 'a heavy landing is no fireball');
  assert.equal(smoulder(5, 20, 0), 0, 'no smoke without air');
  assert.ok(smoulder(5, 20, 1) > 0.5 && smoulder(300, 20, 1) < 0.02);
});
