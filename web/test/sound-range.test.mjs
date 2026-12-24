// The mountains, by ear (sound-range.js), against the core's own Way through them (orbit_range.h): the gorge's walls answer, each as late as it is far and on its own hand; the river is white
// where it falls; and anywhere else there is neither. Needs the core as WebAssembly, and for what is rendered Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RE, siteAxes } from '../src/frames.js';
import { START } from '../src/core.js';
import { mix, newInputs, newMix } from '../src/sound-mix.js';
import { RANGE_AT, Range, newValley } from '../src/sound-range.js';
import { viewMatrix } from './sound-camera.mjs';
import { openLab, whyNot } from './sound-lab.mjs';
import { skip, stand } from './sound-stand.mjs';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const A = siteAxes(RANGE_AT.lat, RANGE_AT.lon), S = siteAxes(START.lat, START.lon), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const degrees = (x, y) => { const q = [0, 1, 2].map((k) => A.up[k] * Math.sqrt(1 - (x * x + y * y) / RE ** 2) + (A.east[k] * x + A.north[k] * y) / RE); return [(Math.asin(q[2]) * 180) / Math.PI, (Math.atan2(q[1], q[0]) * 180) / Math.PI]; };
async function mountains() {
  const L = await stand({ view: 'chase' }), r = Range.of(L.core.m, START), place = (along) => { for (let i = 0; i < r.way.length; i += 8) if (r.way[i + 5] >= along) return r.way.subarray(i, i + 8); throw new Error('past its end'); };
  // `up` m over the river, `off` to the right of the Way; looking along it, or back
  const at = (along, up, off = 0, way = 1, more = null) => {
    const w = place(along), [hx, hy] = [w[6], w[7]], ahead = [0, 1, 2].map((k) => way * (A.east[k] * hx + A.north[k] * hy)), look = [dot(ahead, S.east), dot(ahead, S.north), dot(ahead, S.up)];
    const view = viewMatrix({ eye: [0, 0, 0], target: look, up: [dot(A.up, S.east), dot(A.up, S.north), dot(A.up, S.up)] }), [lat, lon] = degrees(w[0] + hy * off, w[1] - hx * off);
    return { ...r.at(lat, lon, w[2] + up, view, newValley()), ...more };
  };
  return { L, r, place, at };
}

test('its place and its size are orbit_range.h\'s', () => {
  const h = readFileSync(new URL('../../core/orbit_range.h', import.meta.url), 'utf8'), number = (n) => Number(h.match(new RegExp(`#define ${n} \\(?(-?[\\d.]+)`))[1]);
  assert.deepEqual(RANGE_AT, { lat: number('OC_RANGE_LAT'), lon: number('OC_RANGE_LON'), half: number('OC_RANGE_OUT_M') });
});

test('in the gorge there is a wall to either side, as far off as the core\'s floor is wide there; nearer to one, further from the other; on the hand it is on, whichever way one looks', { skip }, async () => {
  const { at, place } = await mountains(), floor = place(16000)[3], mid = at(16000, 20), side = at(16000, 20, 90), back = at(16000, 20, 90, -1);
  assert.ok(mid.closed > 0.95); near(mid.left, floor + 0.27 * 20, 3, 'the left wall'); near(mid.right, mid.left, 6, 'and the right');
  near(side.left - side.right, 180, 8, 'ninety metres to the right'); assert.ok(side.pan > 0.98 && back.pan < -0.98);
  assert.ok(at(16000, 300).left > mid.left + 60, 'they lean back'); assert.equal(at(16000, 900).closed, 0, 'over the rim');
  assert.equal(at(1000, 20).closed, 0, 'nor in the broad valley'); assert.ok(at(9500, 20).closed > 0.1 && at(9500, 20).closed < 0.9, 'it closes in by degrees');
});

test('the river is loud where it falls and by its side, still on the lake, and heard from the side it is on', { skip }, async () => {
  const { at } = await mountains();
  assert.ok(at(16000, 10).river > 3 * at(1000, 10).river && at(33000, 10).river > at(16000, 10).river && at(26600, 10).river < 0.02, [16000, 1000, 33000, 26600].map((s) => at(s, 10).river.toFixed(2)).join(', '));
  assert.ok(at(16000, 10).river > 4 * at(16000, 250).river); assert.ok(at(16000, 10, 80).riverPan < -0.8 && at(16000, 10, 80, -1).riverPan > 0.8);
});

// a core whose Way comes down all at once: 79 m, sixteen kilometres in; the present one's runs down
function withFalls(m) {
  const at = m._oc_range_way_out() / 8, w = Float64Array.from(m.HEAPF64.subarray(at, at + m._oc_range_way_out_len()));
  let i = 0; while (w[i + 5] < 16000) i += 8;
  const low = w[i + 2]; for (let j = i + 8; j < w.length && w[j + 5] < 40000; j += 8) w[j + 2] = Math.max(w[j + 2], low + 79);
  return { w: w.subarray(i, i + 8), low, core: { HEAPF64: w, _oc_range_way_out: () => 0, _oc_range_way_out_len: () => w.length } };
}
test('where the river comes down all at once there are falls: found from the Way itself, loud at their foot, heard two kilometres off and from the side they are on; and a core without them has none', { skip }, async () => {
  const { L, r } = await mountains(), f = withFalls(L.core.m), falls = Range.of(f.core, START), view = (yaw) => viewMatrix({ eye: [0, 0, 0], target: [Math.sin(yaw), Math.cos(yaw), 0], up: [0, 0, 1] });
  assert.equal(r.falls, null, 'this core has the river run down'); near(falls.falls.tall, 79, 3, 'as tall'); near(falls.falls.x, f.w[0], 30); near(falls.falls.y, f.w[1], 30);
  const from = (m, north, up = 40, yaw = 0) => { const [lat, lon] = degrees(falls.falls.x, falls.falls.y - m * north); return falls.at(lat, lon, f.low + up, view(yaw), newValley()); };
  assert.ok(from(120, 1).falls > 0.85, `at their foot ${from(120, 1).falls.toFixed(2)}`);
  const by = [120, 500, 1000, 2000, 5000, 12000].map((d) => from(d, 1).falls); assert.ok(by.every((v, k) => !k || v < by[k - 1]) && by[3] > 0.03 && by[5] < 0.01, by.map((v) => v.toFixed(3)).join(', '));
  assert.ok(from(800, 1, 40, Math.PI / 2).fallsPan < -0.8 && from(800, 1, 40, -Math.PI / 2).fallsPan > 0.8 && Math.abs(from(800, 1).fallsPan) < 0.12, 'looking east, west and at them');
  const m = (cataract) => mix(Object.assign(newInputs(), { onGround: 0, outside: 1, delay: 0.2, path: 70, cataract }), newMix());
  assert.ok(m(1).cataract > 0 && m(1).cataractHz > 5 * m(0.02).cataractHz && m(0).cataract === 0 && m(NaN).cataract === 0, 'from far off its weight alone');
  L.fly(0.5); assert.ok(!L.ctx.sound.engine.fallsBuilt);
});

test('anywhere else there is neither; and a place that is no number is no place', { skip }, async () => {
  const { L, r } = await mountains(), none = (o) => o.closed === 0 && o.river === 0;
  assert.ok(none(r.at(START.lat, START.lon, 200, null, newValley())) && none(r.at(-37.5, 74.5, 200, null, newValley())), 'on 17C, and on the other side of the Earth');
  for (const p of [[NaN, -105.5, 500], [37.5, NaN, 500], [37.5, -105.5, NaN], [37.5, -105.5, 9000]]) assert.ok(none(r.at(...p, null, newValley())), p.join());
  assert.equal(Range.of({}, START), null, 'a core without mountains');
  L.fly(0.5); assert.ok(!L.ctx.sound.engine.valley && !L.ctx.sound.engine.riverBuilt && L.ctx.sound.targets.answerLeft === 0, 'on the runway none of it is made');
});

test('each wall is as late as it is far, there and back while the craft goes on, and the weaker for it', () => {
  const by = (over) => mix(Object.assign(newInputs(), { thr: 0.6, onGround: 0, outside: 1, delay: 0.2, path: 70, sound: 340, valley: 1, valleyLeft: 170, valleyRight: 170 }, over), newMix());
  near(by().lateLeft, 1, 1e-9); near(by({ valleyRight: 85 }).lateRight, 0.5, 1e-9); near(by({ mach: 0.6, tas: 204 }).lateLeft, 1.25, 1e-9);
  assert.ok(by({ valleyRight: 60 }).answerRight > 1.8 * by().answerRight && by().valleyOut > 0 && by().valleyAboard === 0 && by({ outside: 0 }).valleyAboard > 0 && by({ outside: 0 }).valleyOut === 0);
  for (const over of [{ valley: 0 }, { scene: 1 }, { valley: NaN }]) assert.equal(by(over).answerLeft + by(over).answerRight + by(over).valleyOut, 0);
});

test('rendered: the drive stopped in the gorge goes on for seconds, a step down each time the walls have handed it on, and stopped in the broad valley it is gone', { skip: whyNot(), timeout: 200000 }, async () => {
  const labs = await Promise.all([0, 1, 2].map(() => openLab({ timeout: 180000 })));
  try {
    const [mid, open, side] = await Promise.all([{ along: 16000 }, { along: 1000 }, { along: 16000, off: 90 }].map((args, k) => labs[k].render({ moment: 'gorge', view: 'chase', seconds: 9, samples: true, args })));
    const level = (r, a, b, c = null) => { let e = 0; for (const x of c === null ? r.channels : [r.channels[c]]) for (let i = Math.floor(a * 48000); i < b * 48000; i++) e += x[i] * x[i]; return 10 * Math.log10(e / (b - a) / 48000); };
    const { at } = await mountains(), late = (2 * at(16000, 120).left) / 340.294, stops = 4.15;   // s: the throttle is shut, and what was on its way is in
    const steps = [0, 1, 2, 3].map((k) => level(mid, stops + 0.25 + k * late + (k ? 0.12 : 0), stops + (k + 1) * late - 0.05)), full = level(mid, 2, 3.9);
    assert.ok(full - steps[0] < 9 && steps.every((v, k) => !k || (steps[k - 1] - v > 2 && steps[k - 1] - v < 13)), `${full.toFixed(0)}, then ${steps.map((v) => v.toFixed(0)).join(', ')} dB, ${late.toFixed(2)} s apart`);
    assert.ok(level(open, 2, 3.9) - level(open, 4.7, 5.5) > 18, 'in the broad valley');
    // by the right-hand wall what is on its way back when the drive stops is over sooner from there; in the middle both go on for as long again
    const right = (2 * at(16000, 120, 90).right) / 340.294, falls = (r) => level(r, stops + 0.2, stops + right - 0.05) - level(r, stops + right + 0.12, stops + late - 0.05);
    assert.ok(right < 0.6 * late && falls(side) > 3 && Math.abs(falls(mid)) < 2, `at ${right.toFixed(2)} s it falls by ${falls(side).toFixed(1)} dB by the wall, by ${falls(mid).toFixed(1)} in the middle`);
    assert.deepEqual(labs.flatMap((l) => l.errors), []);
  } finally { await Promise.all(labs.map((l) => l.close())); }
});
