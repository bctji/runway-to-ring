// The score (score.js, score-play.js): in tune with itself and with the Ring's bells, moving by small steps, never the same bar
// twice running, the same every time; and out of the way wherever the flight has something of its own to be heard. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENE } from '../src/scenes-cards.js';
import { CHORDS, Composer, LOWEST, MOODS, moodOf, room } from '../src/score.js';
import { Conductor, Player } from '../src/score-play.js';
import { BELLS } from '../src/sound-ring.js';
import { fakeAudio } from './fake-audio.mjs';
import { AUTO, WORLD, skip, stand } from './sound-stand.mjs';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const JUST = [1, 10 / 9, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8];
const overG = (hz) => { let r = hz / LOWEST; while (r < 1 - 1e-9) r *= 2; while (r >= 2 - 1e-9) r /= 2; return r; };
const inScale = (hz) => JUST.some((j) => Math.abs(overG(hz) / j - 1) < 1e-9);
// two notes' ratio as a fraction, by the smallest denominator that is within a cent or so
const simple = (a, b) => { const r = Math.max(a, b) / Math.min(a, b); for (let q = 1; q <= 64; q++) { const p = Math.round(r * q); if (Math.abs(p / q / r - 1) < 1e-6) return [p, q]; } return [0, 0]; };
const music = (mood, bars, seed) => { const c = new Composer(seed); return Array.from({ length: bars }, () => c.bar(mood, 1)); };
const ALL = Object.keys(MOODS).filter((m) => m !== 'none');

test('every note is on the bells\' own scale, in whole ratios; and in a chord any two are a plain one apart', () => {
  for (const b of BELLS) assert.ok(inScale(b.hz), `a bell at ${b.hz} Hz`);
  for (const mood of ALL) for (const { notes } of music(mood, 60)) for (const n of notes) assert.ok(inScale(n.hz), `${mood}: ${n.voice} at ${n.hz.toFixed(2)} Hz`);
  for (const [name, tones] of Object.entries(CHORDS)) for (const a of tones) for (const b of tones) { const [p, q] = simple(a, b); assert.ok(p > 0 && (p * q <= 90 || p * q === 135 || p * q === 240), `${name}: ${p}/${q}`); }   // the plainest, to a tone; a tritone; and a seventh's half tone, which is never held close
});

test('the held notes move by small steps, and one of them is always the one that colours the chord', () => {
  let steps = 0, moved = 0;
  for (const mood of ALL) {
    let was = null;
    for (const { chord, notes } of music(mood, 200)) {
      const pads = notes.filter((n) => n.voice === 'pad').map((n) => n.hz);
      assert.ok(pads.some((hz) => Math.abs(overG(hz) / overG(LOWEST * CHORDS[chord][2]) - 1) < 1e-9), `${mood}: ${chord} without its colour`);
      for (const a of pads) for (const b of pads) assert.ok(a === b || Math.abs(12 * Math.log2(a / b)) > 1.6, `${mood}: ${a.toFixed(0)} against ${b.toFixed(0)} Hz`);
      assert.equal(new Set(pads.map(Math.round)).size, pads.length, 'two voices on one note');
      if (was) pads.forEach((hz, v) => { const semis = Math.abs(12 * Math.log2(hz / was[v])); assert.ok(semis <= 9, `${mood}: a step of ${semis.toFixed(1)} semitones`); steps += semis; moved++; });
      was = pads;
    }
  }
  assert.ok(steps / moved < 3.2, `${(steps / moved).toFixed(2)} semitones on the mean`);
});

test('no chord twice running, the figure never in two bars together and always home to the chord; the same seed the same music, another another', () => {
  for (const mood of ALL) {
    const bars = music(mood, 200);
    let said = 0;
    bars.forEach((b, k) => {
      if (k) assert.notEqual(b.chord, bars[k - 1].chord, mood);
      assert.ok(MOODS[mood].chords.includes(b.chord) || b.chord === 'G');
      const glass = b.notes.filter((n) => n.voice === 'glass');
      if (glass.length) { said++; assert.ok(!k || !bars[k - 1].notes.some((n) => n.voice === 'glass'), 'twice running'); const last = overG(glass.at(-1).hz); assert.ok(CHORDS[b.chord].some((t) => Math.abs(last / overG(LOWEST * t) - 1) < 1e-9), 'it ends off the chord'); }
      assert.ok(glass.every((n) => n.at < b.seconds && n.hz > 250 && n.hz < 2400));
    });
    if (MOODS[mood].home) assert.equal(bars[0].chord, 'G', `${mood} comes home`);
    if (MOODS[mood].glass > 0) assert.ok(said > 5 && said < 110, `${mood}: ${said} of 200 bars`);
  }
  assert.deepEqual(music('orbit', 30, 5), music('orbit', 30, 5)); assert.notDeepEqual(music('orbit', 30, 5), music('orbit', 30, 6));
  for (const f of ['score.js', 'score-play.js', 'score-view.js']) assert.ok(!/Math\.random|Date\.now/.test(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')), f);
});

test('it steps back for what is loud, and knows a glide from a dive', () => {
  assert.equal(room(0), 1); assert.ok(room(0.2) < 1 && room(0.5) < 0.11);
  const at = (s, x = {}) => moodOf({ crashed: 0, onGround: 0, throttle: 0, alt: 5000, vs: 0, tas: 200, peri: -6e6, ringRange: 1e7, ...s }, { dock: null, deck: null, tv: null, air: null, walking: false, breath: 1, still: 0, flown: true, heat: 0, way: -1, climbing: false, sunk: 60, ...x }, {});
  assert.equal(at({ crashed: 1 }, { walking: true }).amount, 0);
  assert.equal(at({ alt: 60000, throttle: 1, vs: 800 }, { climbing: true, tv: { on: 1 } }).amount, 0, 'thrust vectoring is its own show');
  assert.ok(at({}, { walking: true }).amount === 1 && at({}, { walking: true, breath: 0.4 }).amount === 0, 'one\'s own breath, and nothing else');
  assert.ok(at({ alt: 60000 }, { heat: 1 }).amount < 0.3 && at({ alt: 90000 }).amount > 0.9, 'an entry\'s fire');
  assert.ok(at({}).mood === 'glide' && at({}).amount === 1 && at({}, { sunk: 5 }).amount === 0 && at({ throttle: 0.5 }).amount === 0, 'a dive, or a descent on the drive, is no glide');
});

// The conductor over the page's part and a real clock's worth of gains: what the score's own gain really is, by the falls and rises it was sent.
function follow(c, ac) {
  const g = c.player.out.gain, sent = [], send = g.setTargetAtTime.bind(g);
  g.setTargetAtTime = (v, t, tau) => { sent.push([v, t, tau]); send(v, t, tau); };
  return (t) => { let v = 0; sent.forEach(([to, from, tau], k) => { const end = Math.min(t, sent[k + 1] ? sent[k + 1][1] : Infinity); if (end > from) v = to + (v - to) * Math.exp(-(end - from) / tau); }); return v; };
}

test('through the crew\'s own flight: waiting on the brakes, silent from the first thrust until the air is thin, the climb until the drive stops, orbit at rest; near the Ring it hangs, and at the port it comes home', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), { ac } = fakeAudio(), bus = { ac, over: ac.createGain() }, c = new Conductor(bus), seen = [];
  const look = () => { ac.currentTime += 0.5; L.frame(1 / 60); c.frame(L.ctx, true); const now = c.m.amount > 0.05 ? c.m.mood : 'none'; if (seen.at(-1)?.[0] !== now) seen.push([now, L.core.s.t, L.core.s.alt, L.core.s.throttle]); };
  for (let k = 0; k < 40000 && L.core.s.phase < 7 && L.core.s.t < 1500; k++) { L.core.step(20); look(); }
  L.orbit(); look();
  for (let k = 0; k < 60; k++) { L.core.step(50); look(); }   // a minute's coast
  L.core.auto(AUTO.dock);
  for (let k = 0; k < 6000 && !(L.core.dock.docked > 0.5); k++) { L.core.step(50); look(); }
  look();
  assert.deepEqual(seen.map(([m]) => m), ['wait', 'none', 'climb', 'orbit', 'near', 'home'], JSON.stringify(seen));
  assert.ok(seen[1][1] < 25 && seen[2][2] > 18000 && seen[2][2] < 40000, `it comes up at ${(seen[2][2] / 1000).toFixed(0)} km`);
  assert.ok(seen[3][3] <= 0.02, `the climb gives way with the drive at ${seen[3][3]}`);
});

test('down into the open Ring\'s air it says nothing, over the pads or anywhere else round the wheel, nor until the echo has gone; then it comes home', { skip }, async () => {
  const L = await stand({ view: 'chase' }), { ac } = fakeAudio(), c = new Conductor({ ac, over: ac.createGain() }), d = L.core.deck, air = L.core.ringAir;
  L.core.m._oc_world(WORLD.open); assert.equal(L.core.m._oc_scene(SCENE.approach), 1); L.core.auto(AUTO.autoland); L.core.read();
  assert.ok(Math.abs(d.sectorS) > 3000 && air.height < 260, 'from the fix, well short of the deck');
  let touch = NaN, first = NaN, over = 0;
  for (let k = 0; k < 9000 && !(L.core.s.t - touch > 20); k++) {
    L.core.step(5); ac.currentTime += 0.1; L.frame(1 / 60); c.frame(L.ctx, true);
    if (air.sigma > 0 && d.onDeck < 0.5) over = Math.max(over, c.player.level);
    if (d.onDeck > 0.5 && Number.isNaN(touch)) touch = L.core.s.t;
    if (!Number.isNaN(touch) && c.player.level > 0.02 && Number.isNaN(first)) first = L.core.s.t;
  }
  assert.equal(over, 0, 'in its air');
  assert.ok(first - touch > 3.5 && first - touch < 9, `${(first - touch).toFixed(1)} s after the touch`);
  assert.equal(c.player.composer.chord === '' ? 'G' : c.player.composer.chord, 'G');
  // over the towns on the wheel's other side, and up out of the air again
  const m = { mood: 'none', amount: 0 }, s = { ...L.core.s, throttle: 0.3, onGround: 0, ringRange: 5000, alt: 5e5 }, at = (height, aside = 0) => moodOf(s, { ...c.x, deck: { ...d, onDeck: 0, sectorS: 14000 }, air: { ...air, height }, aside }, m).amount;
  assert.ok(at(299) === 0 && at(100) === 0 && at(480) === 1 && at(100, 5000) === 1);
});

test('level flight by hand changes nothing: the sign of a drift of centimetres a second is not a climb or a glide', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), { ac } = fakeAudio(), c = new Conductor({ ac, over: ac.createGain() }), seen = [];
  L.until((s) => s.alt > 3500, 10); L.core.auto(AUTO.off);
  for (const [alt, throttle] of [[3500, 0.4], [30000, 0.4], [30000, 0], [3500, 0]]) for (let k = 0; k < 600; k++) {
    L.after = (core) => Object.assign(core.s, { alt, vs: 0.3 * Math.sin(k / 20), throttle, onGround: 0 });
    ac.currentTime += 0.5; L.frame(1 / 60); c.frame(L.ctx, true);
    const now = `${alt} ${throttle} ${c.m.mood} ${c.m.amount > 0}`; if (seen.at(-1) !== now) seen.push(now);
  }
  assert.equal(seen.length, 4, seen.join(', '));
});

test('for a word to the pilot, or the guard\'s hands, it is soon out of the way, and put off it goes at once; it comes back slowly', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), { ac } = fakeAudio(), c = new Conductor({ ac, over: ac.createGain() }), level = follow(c, ac);
  L.orbit();
  let speaking = false, hands = 0, wanted = true;
  const sound = { targets: null, get speaking() { return speaking; } }, ctx = { core: L.core, get s() { return L.core.s; }, walk: null, sound };
  const run = (seconds) => { for (let k = 0; k < seconds * 60; k++) { ac.currentTime += 1 / 60; L.frame(1 / 60); sound.targets = { ...L.ctx.sound.targets, hands }; c.frame(ctx, wanted); } return level(ac.currentTime); };
  const full = run(20), dB = (v) => 20 * Math.log10(v / full);
  assert.ok(full > 0.7, `${full.toFixed(2)}`);
  speaking = true; assert.ok(dB(run(0.4)) < -10, 'a word');
  speaking = false; assert.ok(dB(run(0.5)) < -6 && dB(run(9)) > -1, 'and back');
  hands = 0.15; assert.ok(dB(run(0.4)) < -10, 'the guard\'s');
  hands = 0; run(9);
  wanted = false; assert.ok(dB(run(1.5)) < -30, 'put off');
});

test('a new flight has the same music from its first bar; and from the port into the wheel no chord comes twice', () => {
  const { ac } = fakeAudio(), told = [], targets = { roar: 0, wash: 0, out: 0, jetAboard: 0, wind: 0, buffet: 0, plasma: 0, skinAboard: 0, eyeWind: 0, hands: 0 };
  const s = { t: 0, alt: 5e5, throttle: 0, vs: 0, tas: 7600, onGround: 0, crashed: 0, ringRange: 5000, peri: 5e5 }, core = { dock: { docked: 0 }, deck: null }, walker = { v: { on: false, core: { o: { breath: 1 } } } };
  const c = new Conductor({ ac, over: ac.createGain() }), bar = c.player.bar.bind(c.player); c.player.bar = (t, b) => { told.push([b.chord, b.seconds, b.notes.length]); bar(t, b); };
  const flight = () => { told.length = 0; for (let k = 0; k < 60 * 160; k++) { s.t = k / 60; core.dock.docked = s.t > 60 ? 1 : 0; walker.v.on = s.t > 64; ac.currentTime += 1 / 60; c.frame({ s, core, walk: walker, sound: { targets, speaking: false } }, true); } return structuredClone(told); };
  const one = flight(), two = flight();
  assert.ok(one.length > 8); assert.deepEqual(two, one);
  one.forEach(([chord], k) => assert.ok(!k || chord !== one[k - 1][0], one.map(([x]) => x).join(' ')));
  assert.ok(one.some(([chord], k) => chord === 'G' && k > 0), 'it comes home');
  // and what has sounded is let go of
  assert.ok(c.player.bars.length <= 3, `${c.player.bars.length} bars held`);
});

test('the player: bars one after another without a gap, let go when nothing is wanted, all in numbers; put off, it is silent', () => {
  const { ac, sent } = fakeAudio(), p = new Player({ ac, over: ac.createGain() }), begun = [], bar = p.bar.bind(p);
  p.bar = (t, b) => { begun.push([t, b.seconds]); bar(t, b); };
  for (let k = 0; k < 60 * 120; k++) { ac.currentTime += 1 / 60; p.frame('orbit', 1, 1); }
  assert.ok(begun.length > 6);
  for (let k = 1; k < begun.length; k++) near(begun[k][0], begun[k - 1][0] + begun[k - 1][1], 1e-6, 'the next bar');
  assert.ok(sent.every(([, v, t]) => Number.isFinite(v) && Number.isFinite(t)));
  const n = begun.length;
  for (let k = 0; k < 60 * 30; k++) { ac.currentTime += 1 / 60; p.frame('orbit', 0, 1); }
  assert.equal(p.out.gain.value, 0); assert.equal(begun.length, n, 'nothing more is set');
  p.frame('home', 1, 1);
  assert.ok(begun.length === n + 1 && begun.at(-1)[0] - ac.currentTime < 0.5, 'and it begins again at once');
});

test('its switch works wherever one is: Shift-Y acts at once, on foot too, where the flight\'s commands wait; it is off until asked for, and remembered', async () => {
  const pressed = [], kept = new Map(), said = [], was = { ...globalThis };
  Object.assign(globalThis, {
    window: { addEventListener: (type, f) => { if (type === 'keydown') pressed.push(f); } }, location: { search: '' }, localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) },
    document: { getElementById: () => null, createElement: () => ({ dataset: {}, style: {}, addEventListener() {}, setAttribute() {}, appendChild() {} }), addEventListener() {}, head: { appendChild() {} } },
  });
  try {
    const { score } = await import('../src/score-view.js'), ctx = { input: { commands: [] }, say: (t) => said.push(t), sound: { on: true } }, key = (more) => { for (const f of pressed) f({ code: 'KeyY', key: 'Y', shiftKey: true, target: null, ...more }); };
    score.init(ctx);
    assert.equal(score.wanted(), false);
    key({}); assert.ok(score.wanted() === true && kept.get('orbit.music') === 'on' && /^Music on/.test(said.at(-1)) && ctx.input.commands.length === 0, 'at once, and not by the flight\'s commands');
    key({ shiftKey: false }); key({ repeat: true }); key({ ctrlKey: true }); assert.equal(score.wanted(), true, 'Y alone is the sound\'s');
    key({}); assert.ok(score.wanted() === false && kept.get('orbit.music') === 'off');
  } finally { for (const k of ['window', 'location', 'localStorage', 'document']) { if (k in was) globalThis[k] = was[k]; else delete globalThis[k]; } }
});
