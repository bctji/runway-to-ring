// The Gulf, by ear (sound-sea.js), against the core's own sea and its great wave (orbit_sea.h): first everything stops; then a note under hearing, for a minute; then the
// water going down the platform's legs, when the core has it go; then it. The last needs the core as WebAssembly. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOODS, moodOf } from '../src/score.js';
import { SCENE } from '../src/scenes-cards.js';
import { SEA_OUT, alongShore, crestAhead } from '../src/sea-level.js';
import { RIG_OUT } from '../src/rig-shape.js';
import { SINKS, newSea, seaHeard } from '../src/sound-sea.js';
import { skip, stand } from './sound-stand.mjs';

const db = (v) => 20 * Math.log10(v);
const CALM = Object.fromEntries(SEA_OUT.map((k) => [k, 0]));
const hear = (over = {}, rig = null, mem = newSea()) => ({ ...seaHeard({ ...CALM, near: 1, ...over }, rig, 0.02, mem) });

async function gulf(view = 'chase') {
  const L = await stand({ view });
  L.core.addBlock('sea', '_oc_sea_out', '_oc_sea_out_len', SEA_OUT);
  L.core.addBlock('rig', '_oc_rig_out', '_oc_rig_out_len', RIG_OUT);
  assert.equal(L.core.m._oc_scene(SCENE.gulf), 1);
  L.core.read();
  return L;
}
// what somebody hears who stands `x` m along the way to the shore from the platform and `y` to the right of it, `up` m over the still sea, as the core's wave goes by: { T: s until its crest, ... } each half second
async function standing({ x = 0, y = 0, up = 42, before = 170, after = 80 } = {}) {
  const L = await gulf(), mem = newSea(), [ex, ey] = alongShore(1, 0), out = [];
  assert.equal(L.core.m._oc_wave(before + 5), 1);
  for (let k = 0; k < 2 * (before + after); k++) {
    L.core.step(25);
    const s = L.core.sea, h = L.core.m._oc_wave_at(x, y, L.core.s.t);
    // the way along and aside, turned back into east and north
    Object.assign(s, { near: 1, x: x * ex + y * ey, y: x * ey - y * ex, over: Math.max(2, up - h), height: h, waveAway: s.wave > 0.5 ? x - s.waveCrest - crestAhead(y) : 0 });
    out.push({ T: before + 5 - (k + 1) / 2 + x / 49.9, h, ...seaHeard(s, L.core.rig, 0.5, mem) });
  }
  return out;
}
const at = (l, T) => l.reduce((a, b) => (Math.abs(b.T - T) < Math.abs(a.T - T) ? b : a)), top = (l, key) => l.reduce((a, b) => (b[key] > a[key] ? b : a));

test('the great wave, from the platform: first the sea falls silent, and nothing at all is heard; then the low note, for a minute and a half; then the water going down, when it goes; then it', { skip }, async () => {
  const l = await standing();
  assert.ok(at(l, 165).swash > 0.2 && at(l, 160).swash > 10 * at(l, 100).swash, 'the swell');
  const hush = at(l, 108); assert.ok(hush.swash === 0 && hush.dread === 0 && hush.drain === 0 && hush.hill < 1e-4, `nothing at all: ${JSON.stringify(hush)}`);
  let last = 0;
  for (let T = 94; T > 0; T -= 2) { const v = at(l, T).dread; assert.ok(v > last, `the note at ${T} s`); last = v; }
  assert.ok(db(at(l, 90).dread) < -30 && db(at(l, 30).dread) > -14 && at(l, 90).dread > 0, `${db(at(l, 90).dread).toFixed(0)}, ${db(at(l, 30).dread).toFixed(0)} dB`);
  assert.ok(at(l, 90).dreadHz < 26 && at(l, 5).dreadHz > 29, 'and it is drawn up a little');
  // the water: by the core's own height there, half a second at a time
  const sinks = l.map((q, k) => (k ? (l[k - 1].h - q.h) / 0.5 : 0)), fastest = l[sinks.indexOf(Math.max(...sinks.slice(0, l.indexOf(at(l, 12)))))], loud = top(l.filter((q) => q.T > 12), 'drain');
  assert.ok(Math.abs(loud.T - fastest.T) < 2 && Math.abs(Math.max(...sinks.filter((_, k) => l[k].T > 12)) - SINKS) < 0.05, `loudest at ${loud.T} s, the water fastest at ${fastest.T}`);
  const turns = l.reduce((a, b) => (b.h < a.h ? b : a));
  assert.ok(loud.drain > 0.8 && at(l, 60).drain < 0.01 && turns.drain < 0.15 * loud.drain && at(l, turns.T - 6).drain > 2 * turns.drain, `a hush where it turns, ${turns.T} s before: ${turns.drain.toFixed(2)}; and it comes up again`);
  assert.ok(Math.abs(top(l, 'hill').T) < 2 && db(at(l, 1).hill / at(l, 12).hill) > 25, 'and then it, out of nearly nothing in ten seconds'); assert.ok(at(l, 1).open > 0.6 && at(l, 12).open < 0.05);
  assert.ok(l.filter((q) => q.taken > 0).length === 1 && Math.abs(l.find((q) => q.taken > 0).T - 4.5) < 1, 'the platform goes once, before the crest');
  assert.ok(at(l, -75).swash > 0.5 * at(l, 165).swash && at(l, -60).hill < 0.001, 'and by degrees the sea again');
  assert.ok(at(l, 30).groans > 0.8 && at(l, 90).groans === 0, 'steel that has to carry itself');
});

test('it is less the further to its side, and beyond its end there is none; from high over it the note is left and the water is not', { skip }, async () => {
  const mid = await standing({ before: 60, after: 10 }), side = await standing({ y: 8000, before: 60, after: 35 }), past = await standing({ y: 11500, before: 60, after: 10 }), high = await standing({ up: 1200, before: 60, after: 10 });
  assert.ok(top(side, 'hill').hill < 0.6 * top(mid, 'hill').hill && top(side, 'hill').hill > 0.05, `${top(side, 'hill').hill.toFixed(2)} of ${top(mid, 'hill').hill.toFixed(2)}`);   // (its crest is bowed: there it comes a quarter of a minute later)
  assert.ok(past.every((q) => q.hill === 0 && q.dread === 0 && q.drain === 0));
  assert.ok(top(high, 'dread').dread > 0.5 * top(mid, 'dread').dread && top(high, 'hill').hill < 0.2 * top(mid, 'hill').hill && top(high, 'swash').swash < 0.05);
});

test('with no wave the swell is heard near the water, by its own rise and fall; away from the Gulf there is nothing; and what is no number is no sound', () => {
  assert.ok(hear({ over: 5 }).swash > 2 * hear({ over: 90 }).swash && hear({ over: 5 }).swash > 0.4);
  const mem = newSea(); hear({ over: 5, height: 1 }, null, mem); const falls = hear({ over: 5, height: 0.97 }, null, mem).swash, rises = hear({ over: 5, height: 1 }, null, mem).swash;
  assert.ok(falls > rises, 'it hisses as it runs back');
  for (const k of [null, { ...CALM }, { ...CALM, near: NaN }]) { const q = seaHeard(k, null, 0.02, newSea()); assert.ok(!q.on && q.swash + q.dread + q.drain + q.hill + q.groans + q.taken === 0); }
  for (const key of SEA_OUT) { const q = hear({ wave: 1, waveHigh: 110, wavePace: 50, waveAway: 500, waveCrest: -500, waveFront: 180, waveBack: 180, waveDraw: 16, waveDrawAt: 1000, waveDrawLong: 400, [key]: NaN }); for (const v of ['swash', 'dread', 'drain', 'hill', 'groans', 'taken', 'dreadHz', 'open']) assert.ok(Number.isFinite(q[v]), `${v} with no ${key}`); }
  assert.equal(hear({}, { gone: 1 }).taken, 0, 'a platform found gone was not swept away just now');
});

test('in the page: the Gulf\'s voices are made there and nowhere else; the wave let go is heard coming; and the score is silent before it', { skip }, async () => {
  const home = await stand({ view: 'cockpit' }); home.fly(0.5); assert.ok(!home.ctx.sound.engine.seaBuilt, 'on the runway there is no sea');
  const L = await gulf('cockpit');
  L.fly(0.5);
  assert.ok(L.ctx.sound.engine.seaBuilt && L.ctx.sound.targets.swash > 0 && L.ctx.sound.targets.dread === 0);
  L.watch('swept', 'creak');
  assert.equal(L.core.m._oc_wave(45), 1);
  L.core.read(); L.fly(3);
  const m = L.ctx.sound.targets;
  assert.ok(m.dread > 0 && m.growl > 0 && m.gulfAboard > 0 && m.gulf === 0, JSON.stringify([m.dread, m.growl]));
  const x = { dock: null, deck: null, tv: null, air: null, walking: false, breath: 1, still: 0, flown: true, heat: 0, way: 0, climbing: false, sunk: 0 }, s = { crashed: 0, alt: 40, throttle: 0, onGround: 1, tas: 0, ringRange: 1e7, peri: 0 };
  assert.ok(moodOf(s, { ...x, still: 60 }, {}).amount === 1 && moodOf(s, { ...x, still: 60, wave: 100 }, {}).amount === 0 && MOODS.home.level > 0);
});
