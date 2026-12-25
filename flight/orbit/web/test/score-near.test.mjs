// Music for coming nearer (score-near.js): a note each time the way to a place is halved, once, on its way in and never on its way out; home when one is there and still, and has come from somewhere;
// and silence wherever there is something else to be heard. Needs the core as WebAssembly for the places and the flights. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { START } from '../src/core.js';
import { RE, siteAxes } from '../src/frames.js';
import { SCENE } from '../src/scenes-cards.js';
import { CHORDS, LOWEST } from '../src/score.js';
import { Nearing, PLACES, marks, nearer } from '../src/score-near.js';
import { Conductor } from '../src/score-play.js';
import { RANGE_AT, Range } from '../src/sound-range.js';
import { fakeAudio } from './fake-audio.mjs';
import { AUTO, skip, stand } from './sound-stand.mjs';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const REST = { still: 0, dock: null, onRig: false, onRing: false };
const readouts = (over = {}) => ({ t: 0, onGround: 0, alt: 3000, peri: -6e6, throttle: 0.3, siteE: 0, siteN: 0, siteU: 3000, ringE: 3e7, ringN: 0, ringU: 0, ringRange: 3e7, ...over });
// a way flown at `pace` m/s from `from` to `to` m east of the runway, looked at each half second: [what was due, m off]
function fly(n, s, from, to, pace, x = REST) {
  const out = [], step = 0.5 * pace * Math.sign(to - from);
  for (let e = from; Math.sign(to - from) * (to - e) >= 0; e += step) { s.siteE = e; s.t += 0.5; const d = n.frame(s, x, 0.5, null); if (d) out.push([`${d.what} ${d.place}`.trim(), Math.hypot(e, s.siteN, s.siteU), { ...d }]); }
  return out;
}

test('the way to a place is halved, and there is a note; once on a way, never on the way out, nor going round it, nor for having been put somewhere else', () => {
  const p = PLACES.home, q = {}, seen = [];
  for (let d = 2.2e6; d > 100; d -= 70) { const m = nearer(p, q, d); if (m >= 0) seen.push([m, d]); }
  assert.equal(seen.length, marks(p)); seen.forEach(([m, d], k) => { assert.equal(m, k); near(d, 1024e3 / 2 ** k, 71, `mark ${k}`); });
  assert.ok(seen.at(-1)[1] > 7900, 'and within eight kilometres it is left to the landing');
  const none = (list, what) => { for (const d of list) assert.equal(nearer(p, q, d), -1, `${what}, ${d} m`); };
  none(Array.from({ length: 500 }, (_, k) => 100 + 70 * k), 'going away'); none(Array.from({ length: 900 }, (_, k) => 20000 + 15000 * Math.sin(k / 9)), 'going round');
  assert.equal(nearer(p, q, 9e5), -1); none([8.9e5, 2000, 1500, 100], 'put on the runway'); assert.ok(q.far < 3000, 'which is no way home');
  // out over forty kilometres, and back: what one has not come from one does not hear
  for (let d = 100; d < 50e3; d += 70) nearer(p, q, d);
  const again = []; for (let d = 50e3; d > 100; d -= 70) { const m = nearer(p, q, d); if (m >= 0) again.push(1024 / 2 ** m); }
  assert.deepEqual(again, [32, 16, 8]);
  for (const d of [NaN, -1, Infinity]) assert.equal(nearer(p, {}, d), -1);
});

test('the places are where the core has them', { skip }, async () => {
  const L = await stand({ view: 'chase' }), n = new Nearing(START), m = L.core.m, off = (name) => Math.hypot(n.at[name][0] - L.core.s.siteE, n.at[name][1] - L.core.s.siteN, n.at[name][2] - L.core.s.siteU);
  assert.equal(m._oc_scene(SCENE.gulf), 1); L.core.read(); near(off('gulf'), 7990, 120, 'the platform from where that start is');   // 5.7 km east and 5.6 north of it
  // the pass is the highest place of the Way through the mountains: put the craft there by the mountains' own map, and it is there
  assert.ok(Number.isNaN(n.at.pass[0]), 'not before the core is asked'); n.survey(Range.of(m, START));
  const r = Range.of(m, START), [x, y, up] = r.top(), A = siteAxes(RANGE_AT.lat, RANGE_AT.lon); assert.ok(up > 2000 && r.way.every((v, k) => k % 8 !== 2 || v <= up));
  const p = [0, 1, 2].map((k) => (RE + n.at.pass[2]) * r.site.up[k] + n.at.pass[0] * r.site.east[k] + n.at.pass[1] * r.site.north[k]), far = Math.hypot(...p);
  near(far - RE, up, 0.01); near((RE * (p[0] * A.east[0] + p[1] * A.east[1] + p[2] * A.east[2])) / far, x, 0.01); near((RE * (p[0] * A.north[0] + p[1] * A.north[1] + p[2] * A.north[2])) / far, y, 0.01);
  const none = new Nearing(START); none.survey(null); assert.equal(none.frame(readouts(), REST, 0.5, null), null, 'a core without mountains');
});

test('home: a way back from a hundred kilometres is halved four times, and then nothing until the craft has stood for five seconds; and a stop that comes from nowhere is no homecoming', () => {
  const n = new Nearing(START), s = readouts(); s.siteU = 0;
  assert.deepEqual(fly(n, s, 0, 100e3, 200), [], 'on the way out');
  const back = fly(n, s, 100e3, 0, 200); assert.deepEqual(back.map((b) => b[0]), Array(4).fill('mark home')); near(back.at(-1)[1], 8000, 101);
  near(back[0][2].seconds, 32e3 / 200, 1, 'it is known how long until the next');
  s.onGround = 1; let when = [];
  for (let still = 0; still < 60; still += 0.5) { const d = n.frame(s, { ...REST, still }, 0.5, null); if (d) { when.push([d.what, d.place, still]); if (when.length === 9) n.done(); } }
  assert.deepEqual(when[0], ['home', 'home', 5.5]); assert.ok(when.length === 9 && when.every((w) => w[0] === 'home'), 'due until it has been played, and then never again');
  // it is not played again for as long as one stands there, on the runway or six kilometres from its threshold; nor is there one for a craft that was put there
  for (const at of [0, 6000]) { const m = new Nearing(START), r = readouts({ siteU: 0 }); fly(m, r, 60e3, at, 200); r.onGround = 1; let told = 0; for (let still = 0; still < 600; still += 0.5) { const d = m.frame(r, { ...REST, still }, 0.5, null); if (d) { told++; m.done(); } } assert.equal(told, 1, `${at} m from it`); }
  const fresh = new Nearing(START); for (let still = 0; still < 60; still += 0.5) assert.equal(fresh.frame({ ...s, siteE: 0 }, { ...REST, still }, 0.5, null), null, 'where it was all along');
});

test('over the pass, and when the drive first stops above the air, something opens: once, and it waits a while for silence', () => {
  const n = new Nearing(START); n.at.pass = n.sited(PLACES.pass, -5767, -83, 2321);
  const [E, N, U] = n.at.pass, s = readouts({ siteN: N, siteU: U + 200, alt: 2500 });
  const seen = fly(n, s, E + 60e3, E + 300, 100).map((q) => q[0]); assert.deepEqual([...new Set(seen)], ['mark pass', 'open pass']);
  assert.ok(seen.filter((q) => q === 'open pass').length > 4, 'it waits for silence'); n.done(); assert.deepEqual(fly(n, s, E + 300, E - 300, 100), []);
  assert.equal(fly(n, s, E - 300, E + 60e3, 100).length, 0); assert.ok(fly(n, s, E + 60e3, E, 100).some((q) => q[0] === 'open pass'), 'and another time round, again');
  // up from the ground on the drive, and it stops
  const up = new Nearing(START), r = readouts({ onGround: 1, alt: 0, throttle: 1, peri: -6e6 }); up.frame(r, REST, 0.5, null); r.onGround = 0;
  const at = (alt, throttle, seconds) => { let k = 0; for (let t = 0; t < seconds; t += 0.5) { Object.assign(r, { alt, siteU: alt, throttle, siteE: 4e5 }); const d = up.frame(r, REST, 0.5, null); if (d && d.what === 'open') { k++; if (k === 1) at.first = t; } } return k; };
  assert.equal(at(60e3, 0, 10), 0, 'a pause in the climb'); assert.equal(at(150e3, 1, 60), 0); assert.ok(at(150e3, 0, 10) > 0); near(at.first, 3.5, 0.6, 's of silence first');
  up.done(); assert.equal(at(300e3, 1, 10) + at(300e3, 0, 60), 0, 'the first time alone');
  const put = (from, over) => { const p = new Nearing(START); for (let k = 0; k < 20; k++) p.frame(from, REST, 0.5, null); for (let k = 0; k < 60; k++) if (p.frame(readouts({ alt: 4e5, siteU: 4e5, throttle: 0, peri: 4e5, ...over }), REST, 0.5, null)) return true; return false; };
  assert.ok(!put(readouts({ alt: 4e5, siteU: 4e5, throttle: 0, peri: 4e5 })) && !put(readouts({ onGround: 1, alt: 0, siteU: 0, throttle: 0 })), 'nor for one who starts up there, or is put there from the runway');
  assert.ok(put(readouts({ alt: 172e3, siteU: 172e3, throttle: 1, siteE: 6e5 })) && !put(readouts({ alt: 4e5, siteU: 4e5, throttle: 0.5, ringRange: 9e3 })), 'but for one who starts there on the drive; and not for the last of the way to the Ring');
});

const overG = (hz) => { let r = hz / LOWEST; while (r < 1 - 1e-9) r *= 2; while (r >= 2 - 1e-9) r /= 2; return r; };
const JUST = [1, 10 / 9, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8];
test('one note, then two, then three; sooner and sooner over; to a chord that hangs, and home is another; in the bells\' tuning; and no two ways are the same', () => {
  const way = (n, name) => Array.from({ length: marks(PLACES[name]) }, (_, mark) => n.notes({ what: 'mark', place: name, mark, seconds: 300 / 2 ** mark, pan: 0.3 }));
  const n = new Nearing(START), of = (l, voice) => l.filter((q) => q.voice === voice), on = (l) => Object.keys(CHORDS).filter((c) => l.every((q) => CHORDS[c].some((t) => Math.abs(overG(q.hz) / overG(LOWEST * t) - 1) < 1e-9)));
  for (const name of Object.keys(PLACES)) {
    const l = way(n, name), rings = l.map((q) => of(q, 'glass').length), long = l.map((q) => of(q, 'low')[0].long);
    assert.ok(rings[0] === 1 && rings.at(-1) === 3 && rings.every((r, k) => !k || r >= rings[k - 1]), `${name}: ${rings}`);
    assert.ok(long.every((v, k) => !k || v <= long[k - 1]) && long.at(-1) < long[0] / 2 && of(l.at(-1), 'low')[0].loud > 1.5 * of(l[0], 'low')[0].loud);
    const third = (q) => q.some((v) => Math.abs(overG(v.hz) - 5 / 4) < 1e-9); assert.ok(on(l.at(-1)).includes('D') && !third(l.at(-1)) && third(n.notes({ what: 'home', place: name })), 'it hangs, and home has its third'); l.forEach((q, k) => assert.ok(on(q).length > 0, `${name} ${k}: of one chord`));
    for (const q of l.flat()) assert.ok(JUST.some((j) => Math.abs(overG(q.hz) / j - 1) < 1e-9) && q.hz > 40 && q.hz < 1600 && q.loud > 0 && q.loud <= 1, `${q.voice} ${q.hz}`);
  }
  const home = n.notes({ what: 'home', place: 'home' }), open = n.notes({ what: 'open', place: '' });
  assert.ok(on(home.filter((q) => q.voice !== 'glass')).includes('G') && on(open.filter((q) => q.voice !== 'glass')).includes('C'));
  for (let k = 0; k < 40; k++) { const last = n.notes({ what: 'home', place: 'home' }).filter((q) => q.voice === 'glass').at(-1); assert.ok([1, 5 / 4, 3 / 2].some((j) => Math.abs(overG(last.hz) - j) < 1e-9), `home ends on ${last.hz}`); }
  const text = (l) => JSON.stringify(l), a = new Nearing(START), b = new Nearing(START), first = text(way(a, 'ring')); assert.equal(first, text(way(b, 'ring')), 'the same flight, the same music'); assert.notEqual(first, text(way(a, 'ring')));
  const over = a.notes({ what: 'mark', place: 'ring', mark: 9, seconds: 20, pan: 0 }, 'Em'); assert.ok(over.every((q) => q.voice === 'glass') && on(over).includes('Em'), 'with the score on, only what rings, and of its chord');
});

// the page's conductor over the real core, the craft put along a way home; `more` is done to the page before each frame
async function heard(more = () => {}, { wanted = false, figure = true, view = 'cockpit', thr = 0, faster = 1 } = {}) {
  const L = await stand({ view }), { ac } = fakeAudio(), c = new Conductor({ ac, over: ac.createGain() }), played = [], play = c.near.play.bind(c.near);
  c.near.play = (notes, bright, rest) => { played.push([L.core.s.siteE, notes, c.player.composer.chord, ac.currentTime]); play(notes, bright, rest); };
  L.core.m._oc_scene(SCENE.glide); L.core.read(); L.fly(0.5);
  const { targets } = L.ctx.sound;
  for (let e = 100e3; e > 6e3; e -= 100) {
    Object.assign(L.core.s, { t: L.core.s.t + 0.5 / faster, siteE: e, siteN: 0, siteU: 3000, alt: 3000, onGround: 0, throttle: thr, tas: 120, vs: -10, qbar: 5000, mach: 0.35, peri: -6e6, ringRange: 3e7, crashed: 0 });
    L.ctx.sound = { speaking: false, targets: { ...targets, roar: thr, wash: 0, jetAboard: 0.3, out: 1, wind: 0.05, buffet: 0, plasma: 0, skinAboard: 1, eyeWind: 0, hands: 0, valleyOut: 0, valleyAboard: 0, byPan: 0 } }; L.ctx.state.running = 1;
    ac.currentTime += 0.5 / faster; more(L); c.frame(L.ctx, wanted, figure);
  }
  return { played, c, at: played.map((p) => Math.round(p[0] / 1000)), times: played.map((p) => p[3]) };
}
test('there is none of it where something else is to be heard: the drive, a warning, the guard, a chain of nerve, the wave, a gorge\'s walls, on foot, in a wreck, with the clock running on, or with music put off; and what was passed in silence is not made up for', { skip }, async () => {
  assert.deepEqual((await heard()).at, [64, 32, 16, 8].map((k) => Math.round(Math.sqrt((k * 1000) ** 2 - 9e6) / 1000)), 'left alone');
  const calls = { nth0: 1 };
  for (const [what, more, o] of [['the drive', () => {}, { thr: 1, view: 'chase' }], ['a warning', (L) => { L.ctx.sound.speaking = true; }], ['the guard', (L) => { L.ctx.sound.targets.hands = 1; }], ['a chain', (L) => { L.core.nerve = { on: 1, links: 3, acts: 3, ends: 0, left: 1, hot: 0.4 }; L.core.nerveCalls = calls; }],
    ['the wave', (L) => { L.core.sea = { near: 1, wave: 1, waveAway: 5000, wavePace: 50 }; }], ['a gorge', (L) => { L.ctx.sound.valley = { closed: 1 }; }], ['on foot', (L) => { L.ctx.walk = { v: { on: true, core: { o: { breath: 1 } } } }; }],
    ['a wreck', (L) => { L.core.s.crashed = 1; }], ['the clock', (L) => { L.ctx.state.running = 100; }], ['music put off', () => {}, { figure: false }]]) assert.deepEqual((await heard(more, o)).at, [], what);
  // so fast a way in that the next is due before the last has rung: it is left out, and none is played upon another
  const quick = await heard(() => {}, { faster: 40 }); assert.ok(quick.at.length < 4 && quick.times.every((t, k) => !k || t - quick.times[k - 1] >= 5), `${quick.at} km, ${quick.times} s`);
  assert.equal((await heard((L) => { L.ctx.sound.valley = { closed: 0.2 }; })).at.length, 4, 'a cliff on one side is no gorge');
  const half = await heard((L) => { L.ctx.sound.speaking = L.core.s.siteE > 20e3; }); assert.deepEqual(half.at, [16, 7], 'not made up for');
  const over = await heard(() => {}, { wanted: true }); assert.ok(over.played.length > 0 && over.played.every(([, notes, chord]) => notes.every((q) => q.voice === 'glass' && CHORDS[chord].some((t) => Math.abs(overG(q.hz) / overG(LOWEST * t) - 1) < 1e-9))), 'with the score, of its chord');
});

test('one stands on the Ring\'s deck and it comes home once, not again and again; begun anew while it rings, it is let go; and with the clock running ten times as fast its notes are as short', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), { ac } = fakeAudio(), c = new Conductor({ ac, over: ac.createGain() }), told = [], play = c.near.play.bind(c.near);
  c.near.play = (notes, bright, rest) => { told.push([L.core.s.t, notes]); play(notes, bright, rest); };
  const run = (seconds) => { for (let k = 0; k < 2 * seconds; k++) { L.core.step(24); L.frame(1 / 60); ac.currentTime += 0.5; c.frame(L.ctx, false, true); } };
  L.core.m._oc_scene(SCENE.hover); L.core.read(); run(200); assert.ok(L.core.deck.onDeck > 0.5, 'set down by its own crew'); assert.ok(told.length <= 1, `${told.length} homecomings in 200 s`);
  L.core.m._oc_scene(SCENE.deck); L.core.read(); told.length = 0; run(60); assert.equal(told.length, 0, 'nor for having been put there');
  // home, and three seconds into it another flight
  Object.assign(c.nearing.kept.ring, { far: 1e5 }); run(3); assert.equal(told.length, 1); const g = c.near.now.gain; assert.ok(g.value > 0.9 && c.near.till > ac.currentTime);
  L.core.reset(START); L.core.read(); L.frame(1 / 60); c.frame(L.ctx, false, true); assert.ok(g.value === 0 && c.near.till === 0, 'let go');
  const n = new Nearing(START), q = new Nearing(START), s = readouts({ siteU: 0 }), r = readouts({ siteU: 0 }); let slow = null, fast = null;
  for (let e = 100e3; e > 60e3; e -= 100) { s.siteE = r.siteE = e; slow = n.frame(s, REST, 0.5, null, 1) ? n.due.seconds : slow; fast = q.frame(r, REST, 0.5, null, 10) ? q.due.seconds : fast; }
  near(slow / fast, 10, 0.01);
});

test('through the crew\'s own flight, with music left as it is: nothing on the way up; when the drive stops, four seconds later, one chord; then a note now and then; and at the port, home', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), { ac } = fakeAudio(), c = new Conductor({ ac, over: ac.createGain() }), told = [], notes = c.nearing.notes.bind(c.nearing);
  c.nearing.notes = (due, on) => { told.push([due.what, due.place, L.core.s.t, L.core.s.alt, L.core.s.throttle, ac.currentTime, L.core.s.ringRange]); return notes(due, on); };
  const look = () => { ac.currentTime += 0.5; L.frame(1 / 60); c.frame(L.ctx, false, true); };
  let cut = NaN;
  for (let k = 0; k < 40000 && L.core.s.phase < 7 && L.core.s.t < 1500; k++) { L.core.step(20); look(); if (L.core.s.alt > 100e3 && !(L.core.s.throttle > 0.02) && Number.isNaN(cut)) cut = L.core.s.t; if (told.length) break; }
  assert.ok(told.length === 1 && told[0][0] === 'open' && told[0][4] < 0.02 && told[0][2] - cut > 3.3 && told[0][2] - cut < 12, JSON.stringify([told[0], cut]));
  L.orbit(); L.core.auto(AUTO.dock); L.core.read();
  for (let k = 0; k < 9000 && !(L.core.dock.docked > 0.5); k++) { L.core.step(50); look(); }
  assert.ok(L.core.dock.docked > 0.5);
  for (let k = 0; k < 40; k++) { L.core.step(50); look(); }
  const ring = told.slice(1); assert.ok(ring.length >= 3 && ring.length <= marks(PLACES.ring) + 1 && ring.slice(0, -1).every((q) => q[0] === 'mark' && q[1] === 'ring') && ring.at(-1)[0] === 'home' && ring.at(-1)[1] === 'ring', JSON.stringify(ring.map((q) => [q[0], q[1], Math.round(q[6])])));
  told.forEach((q, k) => assert.ok(!k || q[5] - told[k - 1][5] >= 5, 'never within five seconds of another'));
});
