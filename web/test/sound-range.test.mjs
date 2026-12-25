// The mountains, by ear (sound-range.js), against the core's own rock and its Way through them (orbit_range.h): rock on either side answers, each side as late as it is far, on its own hand,
// and the more the squarer its face stands; the river is white where it falls; and anywhere else there is none of it. Needs the core as WebAssembly, and for what is rendered Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RE, siteAxes } from '../src/frames.js';
import { START } from '../src/core.js';
import { SCENE } from '../src/scenes-cards.js';
import { mix, newInputs, newMix } from '../src/sound-mix.js';
import { Mountains, OPEN, RANGE_AT, Range, newValley } from '../src/sound-range.js';
import { Conductor } from '../src/score-play.js';
import { fakeAudio } from './fake-audio.mjs';
import { viewMatrix } from './sound-camera.mjs';
import { openLab, whyNot } from './sound-lab.mjs';
import { skip, stand } from './sound-stand.mjs';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const A = siteAxes(RANGE_AT.lat, RANGE_AT.lon), S = siteAxes(START.lat, START.lon), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], RANGE_SCENE = 11;
const degrees = (x, y) => { const q = [0, 1, 2].map((k) => A.up[k] * Math.sqrt(1 - (x * x + y * y) / RE ** 2) + (A.east[k] * x + A.north[k] * y) / RE); return [(Math.asin(q[2]) * 180) / Math.PI, (Math.atan2(q[1], q[0]) * 180) / Math.PI]; };
async function mountains() {
  const L = await stand({ view: 'chase' }), r = Range.of(L.core.m, START), place = (along) => { for (let i = 0; i < r.way.length; i += 8) if (r.way[i + 5] >= along) return r.way.subarray(i, i + 8); throw new Error('past its end'); };
  // `up` m over the river, `off` to the right of the Way; looking along it, or back; for as many looks as a second and a half have
  const at = (along, up, off = 0, way = 1, v = newValley(), looks = 90) => {
    const w = place(along), [hx, hy] = [w[6], w[7]], ahead = [0, 1, 2].map((k) => way * (A.east[k] * hx + A.north[k] * hy)), look = [dot(ahead, S.east), dot(ahead, S.north), dot(ahead, S.up)];
    const view = viewMatrix({ eye: [0, 0, 0], target: look, up: [dot(A.up, S.east), dot(A.up, S.north), dot(A.up, S.up)] }), [lat, lon] = degrees(w[0] + hy * off, w[1] - hx * off);
    for (let k = 0; k < looks; k++) r.at(lat, lon, w[2] + up, view, v);
    return { ...v };
  };
  // the first rock level with one, a metre at a time by the core's own heights: side 1 to the right of the Way, -1 to its left
  const rock = (along, up, off, side) => { const w = place(along), [hx, hy] = [w[6], w[7]]; for (let d = 1; d < 900; d++) if (L.core.m._oc_range_height(...degrees(w[0] + hy * (off + side * d), w[1] - hx * (off + side * d))) > w[2] + up) return d; return Infinity; };
  return { L, r, place, at, rock };
}

test('its place and its size are orbit_range.h\'s; and the core is not asked to unpack them until one is near', { skip }, async () => {
  const h = readFileSync(new URL('../../core/orbit_range.h', import.meta.url), 'utf8'), number = (n) => Number(h.match(new RegExp(`#define ${n} \\(?(-?[\\d.]+)`))[1]);
  assert.deepEqual(RANGE_AT, { lat: number('OC_RANGE_LAT'), lon: number('OC_RANGE_LON'), half: number('OC_RANGE_OUT_M') });
  const L = await stand({ view: 'chase' }), m = L.core.m; let asked = 0;
  for (const f of ['_oc_range_way_out', '_oc_range_way_out_len', '_oc_range_height']) { const was = m[f]; m[f] = (...a) => { asked++; return was(...a); }; }
  const { ac } = fakeAudio(), music = new Conductor({ ac, over: ac.createGain() });
  L.fly(0.5); music.frame(L.ctx, false, true); assert.equal(asked, 0, 'on the runway, by the sound or by the music');
  assert.equal(m._oc_scene(RANGE_SCENE), 1); L.core.read(); const s = L.core.s, far = Math.hypot(...new Mountains(START).middle.map((v, k) => v - [s.siteE, s.siteN, s.siteU][k]));
  assert.ok(far > 5000 && far < 40000, `the core's own start among them is ${far.toFixed(0)} m from their middle`);
  L.fly(0.5); assert.ok(asked > 30, `in the valley's mouth ${asked} times`); music.frame(L.ctx, false, true); assert.ok(music.nearing.at.pass.every(Number.isFinite), 'and the music knows where the pass is');
});

test('in the gorge there is rock to either side, just where the core has it, found within a second and a half and kept hold of in flight; on the hand it is on, whichever way one looks', { skip }, async () => {
  const { at, rock } = await mountains();
  for (const [along, up, off] of [[16000, 20, 0], [16000, 120, 0], [16000, 120, 90], [14000, 250, -60], [19000, 60, 40]]) {
    const v = at(along, up, off); near(v.left, rock(along, up, off, -1), 1.5, `${along}, ${up}, ${off}: the left`); near(v.right, rock(along, up, off, 1), 1.5, 'and the right'); assert.ok(v.closed > (up < 200 && Math.abs(off) < 50 ? 0.95 : 0.3), `closed ${v.closed}`);
  }
  const side = at(16000, 20, 90), back = at(16000, 20, 90, -1); assert.ok(side.left - side.right > 150 && side.pan > 0.98 && back.pan < -0.98);
  // five kilometres at 165 m/s, a look every sixtieth of a second
  const v = newValley(); let lost = 0, n = 0, squares = [0, 0], was = [1, 1], both = 0, sum = [0, 0];
  for (let s = 13000; s < 18000; s += 2.75) {
    const q = at(s, 130, 0, 1, v, 1); n++;
    if (n > 90 && n % 20 === 0 && !(Math.abs(q.left - rock(s, 130, 0, -1)) < 12 && Math.abs(q.right - rock(s, 130, 0, 1)) < 12)) lost++;
    [q.leftSquare, q.rightSquare].forEach((k, j) => { if (k > 0.5 && was[j] <= 0.5) squares[j]++; was[j] = k; sum[j] += k; }); both += q.leftSquare * q.rightSquare;
  }
  assert.ok(lost <= 2, `lost ${lost} times of ${Math.floor(n / 20)}`);
  // its faces: one to three a second stand square to one, each side at its own time (1.1 and 1.5 since the land's second coat)
  const seconds = n / 60, each = squares.map((k) => k / seconds); assert.ok(each.every((k) => k > 0.9 && k < 5), `${each.map((k) => k.toFixed(1)).join(' and ')} a second`);
  assert.ok(both / n < 1.25 * (sum[0] / n) * (sum[1] / n), 'not both at once');
});

test('low over the hills outside the gorge other rock is found than before again and again: its answer is not heard sliding from the one place to the other', { skip }, async () => {
  const { r } = await mountains(), v = newValley(), x0 = -14000, y0 = -2000; let jumps = 0, slid = 0, heard = 0;
  const h = (x) => Math.max(...[-60, 0, 60, 120].map((d) => r.height(x + d, y0)));
  for (let k = 0, was = [1e9, 1e9], since = [99, 99]; k < 6000; k++) {   // a hundred seconds eastward at 200 m/s, sixty metres over the ground
    const x = x0 + k * 3.33, [lat, lon] = degrees(x, y0); r.at(lat, lon, h(x) + 60, null, v);
    [[v.left, v.leftSquare], [v.right, v.rightSquare]].forEach(([d, q], j) => { since[j] = Math.abs(Math.min(OPEN, d) - Math.min(OPEN, was[j])) > 30 ? 0 : since[j] + 1; if (since[j] === 0) jumps++; if (since[j] < 30 && q > 0) slid++; if (q > 0) heard++; was[j] = d; });
  }
  assert.ok(jumps > 10 && heard > 300, `${jumps} times, and rock heard in ${heard} looks`); assert.equal(slid, 0);
});

test('over the rim, in the broad valley and over the pass there is no gorge; and it closes in by degrees', { skip }, async () => {
  const { at } = await mountains();
  const over = at(16000, 900); assert.ok(over.closed === 0 && over.left > OPEN && over.right > OPEN && over.leftSquare === 0, 'over the rim');
  assert.equal(at(1000, 20).closed, 0); const by = [9000, 10500, 11200, 12500].map((s) => at(s, 20).closed); assert.ok(by.every((v, k) => !k || v >= by[k - 1]) && by[0] === 0 && by.at(-1) > 0.9 && by.some((v) => v > 0.02 && v < 0.98), by.join(', '));
});

test('the river is loud where it falls and by its side, still on the lake, dry over the pass, and heard from the side it is on', { skip }, async () => {
  const { at, r } = await mountains(), pass = r.way[r.pass + 5], river = (along, up = 10) => at(along, up).river;
  assert.ok(river(16000) > 3 * river(1000) && river(33000) > river(16000) && river(26600) < 0.02, [16000, 1000, 33000, 26600].map((s) => river(s).toFixed(2)).join(', '));
  assert.ok(river(pass - 1000) === 0 && river(pass) === 0 && river(pass + 1000) === 0 && river(pass - 5000) > 0.3 && river(pass + 4000) > 0.3, 'from the glacier\'s foot to the spring on the other side');
  assert.ok(river(16000) > 4 * river(16000, 250)); assert.ok(at(16000, 10, 80).riverPan < -0.8 && at(16000, 10, 80, -1).riverPan > 0.8);
});

// a core whose Way runs down where this one's comes down all at once: the 79 m of the falls spread over the two kilometres to either side of them
function withoutFalls(m) {
  const at = m._oc_range_way_out() / 8, w = Float64Array.from(m.HEAPF64.subarray(at, at + m._oc_range_way_out_len()));
  let i = 0; while (Math.abs(w[i + 10] - w[i + 2]) < 20) i += 8;   // the lip
  const foot = w.slice(i, i + 8), s0 = foot[5], high = w[i + 10], from = w.findIndex((_, j) => j % 8 === 5 && w[j] > s0 - 2000) - 5, low = w[from + 2];
  for (let j = from; j < w.length; j += 8) { const t = (w[j + 5] - w[from + 5]) / 4000; if (t < 1) w[j + 2] = low + (high - low) * t; }
  return { foot, core: { HEAPF64: w, _oc_range_way_out: () => 0, _oc_range_way_out_len: () => w.length, _oc_range_height: m._oc_range_height } };
}
test('where the river comes down all at once there are falls: found from the Way itself, at the head of the gorge, loud at their foot, heard two kilometres off and from the side they are on; and a core whose river runs down has none', { skip }, async () => {
  const { L, r } = await mountains(), f = withoutFalls(L.core.m), falls = r.falls, view = (yaw) => viewMatrix({ eye: [0, 0, 0], target: [Math.sin(yaw), Math.cos(yaw), 0], up: [0, 0, 1] });
  assert.equal(Range.of(f.core, START).falls, null, 'a core that has the river run down');
  assert.ok(falls, 'this core has falls'); near(falls.tall, 79, 3, 'as tall'); near(falls.x, f.foot[0], 30); near(falls.y, f.foot[1], 30); assert.ok(f.foot[5] > 23000 && f.foot[5] < 24000, `${f.foot[5]} m along`);
  // from down the river, where their foot is: so far back along the Way's own line there, 40 m over the lower water
  const [hx, hy] = [f.foot[6], f.foot[7]], to = Math.atan2(hx, hy);
  const from = (m, up = 40, yaw = to) => { const [lat, lon] = degrees(falls.x - m * hx, falls.y - m * hy); return r.at(lat, lon, f.foot[2] + up, view(yaw), newValley()); };
  assert.ok(from(120).falls > 0.85, `at their foot ${from(120).falls.toFixed(2)}`);
  const by = [120, 500, 1000, 2000, 5000, 12000].map((d) => from(d).falls); assert.ok(by.every((v, k) => !k || v < by[k - 1]) && by[3] > 0.03 && by[5] < 0.01, by.map((v) => v.toFixed(3)).join(', '));
  assert.ok(from(800, 40, to + Math.PI / 2).fallsPan < -0.8 && from(800, 40, to - Math.PI / 2).fallsPan > 0.8 && Math.abs(from(800).fallsPan) < 0.12, 'looking to the right of them, to the left, and at them');
  const m = (cataract) => mix(Object.assign(newInputs(), { onGround: 0, outside: 1, delay: 0.2, path: 70, cataract }), newMix());
  assert.ok(m(1).cataract > 0 && m(1).cataractHz > 5 * m(0.02).cataractHz && m(0).cataract === 0 && m(NaN).cataract === 0, 'from far off its weight alone');
  L.fly(0.5); assert.ok(!L.ctx.sound.engine.fallsBuilt);
});

test('anywhere else there is neither; and a place that is no number is no place', { skip }, async () => {
  const { L, r } = await mountains(), none = (o) => o.closed === 0 && o.river === 0 && o.left > OPEN && o.right > OPEN;
  assert.ok(none(r.at(START.lat, START.lon, 200, null, newValley())) && none(r.at(-37.5, 74.5, 200, null, newValley())), 'on 17C, and on the other side of the Earth');
  for (const p of [[NaN, -105.5, 500], [37.5, NaN, 500], [37.5, -105.5, NaN], [37.5, -105.5, 9000]]) { const v = newValley(); for (let k = 0; k < 20; k++) r.at(...p, null, v); assert.ok(none(v), p.join()); }
  assert.equal(Range.of({}, START), null, 'a core without mountains'); assert.equal(new Mountains(START).near({}, { siteE: NaN, siteN: 0, siteU: 0 }, 1e9), null);
  L.fly(0.5); assert.ok(!L.ctx.sound.engine.valley && !L.ctx.sound.engine.riverBuilt && L.ctx.sound.targets.answerLeft === 0, 'on the runway none of it is made');
  // put down in the gorge the page's part has all of it; and on the runway again nothing more is sent out to the walls
  const w = r.way.subarray(8 * Math.round(16000 / 25), 8 * Math.round(16000 / 25) + 8), [lat, lon] = degrees(w[0] + 80 * w[7], w[1] - 80 * w[6]), mid = new Mountains(START).middle, t = L.ctx.sound;   // eighty metres to the right of it
  L.after = (core) => Object.assign(core.s, { lat, lon, alt: w[2] + 60, siteE: mid[0], siteN: mid[1], siteU: mid[2] + 500, onGround: 0, throttle: 0.5 }); L.fly(1);
  assert.ok(t.engine.valley && t.engine.riverBuilt && t.targets.river > 0 && t.targets.valleyIn === 1 && t.valley.closed > 0.8 && Math.max(t.targets.answerLeft, t.targets.answerRight) > 0.2, JSON.stringify(t.valley));
  assert.ok(Math.abs(t.valley.pan) > 0.05 && Math.abs(t.valley.riverPan) > 0.05); near(t.targets.valleyPan, 0.95 * t.valley.pan, 1e-6, 'the side, handed on'); near(t.targets.riverPan, 0.8 * t.valley.riverPan, 1e-6);
  L.after = null; L.core.read(); L.fly(0.2); assert.ok(t.targets.valleyIn === 0 && t.targets.answerLeft + t.targets.answerRight + t.targets.river === 0 && t.valley.left > OPEN);
});

test('each side is as late as its rock is far, there and back while the craft goes on; the weaker the further and the more it is turned; past Mach 1 never', () => {
  const by = (over) => mix(Object.assign(newInputs(), { thr: 0.6, onGround: 0, outside: 1, delay: 0.2, path: 70, sound: 340, valleyLeft: 170, valleyRight: 170, valleyLeftSquare: 1, valleyRightSquare: 1, valleyPan: 1 }, over), newMix());
  near(by().lateLeft, 1, 1e-9); near(by({ valleyRight: 85 }).lateRight, 0.5, 1e-9); near(by({ mach: 0.6, tas: 204 }).lateLeft, 1.25, 1e-9);
  assert.ok(by({ valleyRight: 60 }).answerRight > 1.5 * by().answerRight && by({ valleyLeftSquare: 0 }).answerLeft < 0.15 * by().answerLeft && by({ valleyLeftSquare: 0 }).answerRight === by().answerRight);
  assert.ok(by().valleyOut > 0 && by().valleyAboard === 0 && by({ outside: 0 }).valleyAboard > 0 && by({ outside: 0 }).valleyOut === 0 && by().valleyIn === 1);
  assert.ok(by({ mach: 1.05, tas: 357 }).answerLeft === 0 && by({ mach: 0.8, tas: 272 }).answerLeft === by().answerLeft, 'what cannot come after one');
  for (const over of [{ valleyLeft: 1e9, valleyRight: 1e9 }, { scene: 1 }, { valleyLeft: NaN, valleyRight: NaN }]) { const m = by(over); assert.ok(m.answerLeft + m.answerRight + m.valleyOut + m.valleyIn === 0 && m.lateLeft === 0.02, JSON.stringify(over)); }
  assert.ok(by({ valleyLeft: 1e9 }).answerLeft === 0 && by({ valleyLeft: 1e9 }).valleyIn === 1 && by({ valleyLeft: 1e9 }).answerRight > 0, 'a cliff on one side alone');
});

// ---- rendered ------------------------------------------------------------------------------------------------------------------

const level = (r, a, b, c = null) => { let e = 0; for (const x of c === null ? r.channels : [r.channels[c]]) for (let i = Math.floor(a * 48000); i < b * 48000; i++) e += x[i] * x[i]; return 10 * Math.log10(e / (b - a) / 48000 + 1e-14); };
async function heard(specs) {
  const labs = await Promise.all(specs.map(() => openLab({ timeout: 280000 })));
  try { const out = await Promise.all(specs.map((s, k) => labs[k].render({ moment: 'gorge', view: 'chase', samples: true, ...s }))); assert.deepEqual(labs.flatMap((l) => l.errors), []); return out; } finally { await Promise.all(labs.map((l) => l.close())); }
}
const hung = { skip: whyNot(), timeout: 300000 };

test('flown at 165 m/s its walls are heard to go by: some decibels more, and the one side against the other, as with no mountains they are not; outside and aboard', hung, async () => {
  const at = { seconds: 11, args: { v: 165, thr: 0.45, along: 13500, up: 130, cut: 99 } }, no = { ...at, args: { ...at.args, nowhere: 1 } };
  for (const view of ['chase', 'cockpit']) {
    const [r, plain] = await heard([{ ...at, view }, { ...no, view }]), more = level(r, 1.5, 11) - level(plain, 1.5, 11), swing = (x) => { const d = Array.from({ length: 94 }, (_, k) => level(x, 1.5 + 0.1 * k, 1.6 + 0.1 * k, 0) - level(x, 1.5 + 0.1 * k, 1.6 + 0.1 * k, 1)), m = d.reduce((a, v) => a + v, 0) / d.length; return Math.sqrt(d.reduce((a, v) => a + (v - m) ** 2, 0) / d.length); };
    assert.ok(more > 1.2 && more < 5, `${view}: ${more.toFixed(1)} dB more`); assert.ok(swing(r) > 1.7 * swing(plain), `${view}: from side to side by ${swing(r).toFixed(1)} dB, without them ${swing(plain).toFixed(1)}`);
  }
});

test('the drive stopped in the gorge goes on for seconds, a step down each time the walls have handed it on, and nearer to the one wall it is that side\'s; stopped in the broad valley it is gone', hung, async () => {
  const { at } = await mountains(), square = (off) => { for (let s = 14000; s < 20000; s += 10) { const v = at(s, 120, off); if (Math.min(v.leftSquare, v.rightSquare) > 0.75) return s; } throw new Error('no place where both stand square'); }, here = square(0), there = square(90);
  const [mid, open, side] = await heard([{ along: here }, { along: 1000 }, { along: there, off: 90 }].map((args) => ({ seconds: 9, args })));
  const late = (2 * at(here, 120).left) / 340.294, stops = 4.15;   // s: the throttle is shut, and what was on its way is in
  const steps = [0, 1, 2, 3].map((k) => level(mid, stops + 0.25 + k * late + (k ? 0.12 : 0), stops + (k + 1) * late - 0.05)), full = level(mid, 2, 3.9);
  assert.ok(full - steps[0] < 9 && steps.every((v, k) => !k || (steps[k - 1] - v > 2 && steps[k - 1] - v < 16)), `${full.toFixed(0)}, then ${steps.map((v) => v.toFixed(0)).join(', ')} dB, ${late.toFixed(2)} s apart`);
  assert.ok(level(open, 2, 3.9) - level(open, 4.7, 5.5) > 18, 'in the broad valley');
  // by the right-hand wall what is on its way back when the drive stops is over sooner from there
  const right = (2 * at(there, 120, 90).right) / 340.294, falls = (r) => level(r, stops + 0.2, stops + right - 0.05) - level(r, stops + right + 0.12, stops + late - 0.05);
  assert.ok(right < 0.7 * late && falls(side) > falls(mid) + 2, `at ${right.toFixed(2)} s it falls by ${falls(side).toFixed(1)} dB by the wall, by ${falls(mid).toFixed(1)} in the middle`);
  assert.ok(level(side, stops + 0.2, stops + right - 0.05, 1) > level(side, stops + 0.2, stops + right - 0.05, 0) + 1, 'and until then it is louder on that side');
});

test('nothing old comes back out of the walls: up out of the gorge with the drive on, and down into it again with it off, it is as quiet as if there had been none', hung, async () => {
  const move = (thr) => `(L, t) => { const s = L.core.s; s.t += 1 / 60; s.throttle = t < 5 ? ${thr} : 0; const up = t < 6 ? 0 : t < 16 ? 1500 : 0; if (up !== (L.up || 0)) { s.alt += up - (L.up || 0); L.up = up; } }`;
  const [after, never] = await heard([0.9, 0].map((thr) => ({ seconds: 21, args: { along: 16000, cut: 99, move: move(thr) } })));
  assert.ok(level(after, 2, 5) > level(never, 2, 5) + 10); assert.ok(Math.abs(level(after, 16.6, 21) - level(never, 16.6, 21)) < 1.5, `${level(after, 16.6, 21).toFixed(1)} dB against ${level(never, 16.6, 21).toFixed(1)}`);
});
