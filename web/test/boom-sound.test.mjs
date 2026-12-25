// The sonic boom, rendered: boom-sound.js on sound.js's engine, on an OfflineAudioContext in a browser, stepped a frame at a
// time as the page steps it, and measured. Beside the craft: a breath held, and then two booms that anybody can tell apart, over
// everything else by a wide margin, and their roll. On the ground nothing at all until the shocks come, though the craft has gone
// over; then two, as far apart as the core said; and then the drive. Aboard, the buffet's rumble grows with the shaking, there are two
// slams at Mach 1, and it goes quiet. Never past full scale. The waves themselves are measured as numbers first. Needs Chromium
// through Playwright and the page's esbuild, as sound-render.test.mjs does; without them that half is skipped, and says so. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEAD, NOSE_BOOM, ROLL_RATE, TAIL_BOOM, blast, nWave, pass, peakOf, rattle, riseOf, roll } from '../src/boom-tone.js';

const RATE = 48000;
const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);

test('the N-wave is one: up by dp, down in a straight line to as much below, up again; its rise as asked', () => {
  const dur = 0.2, x = nWave(RATE, dur, 0.0005), at = (t) => x[Math.round((LEAD + t) * RATE)];
  assert.ok(Math.abs(at(0.006) - (1 - (2 * 0.006) / dur)) < 0.01, `just behind the bow shock ${at(0.006)}`);
  assert.ok(Math.abs(at(dur / 2)) < 1e-3, 'nil half way');
  assert.ok(Math.abs(at(dur - 0.006) + (1 - (2 * 0.006) / dur)) < 0.01, `just ahead of the tail shock ${at(dur - 0.006)}`);
  assert.ok(Math.abs(at(-0.008)) < 1e-3 && Math.abs(at(dur + 0.008)) < 1e-3, 'nothing before or after');
  let sum = 0;
  for (const v of x) sum += v / RATE;
  assert.ok(Math.abs(sum) < 1e-4, `as much push as pull: ${sum}`);
  // PCBoom's rule: T 1 ms at a pound to the square foot, inversely as the strength; from 10 to 90 % that is 2.2 T
  assert.ok(Math.abs(riseOf(47.88) - 0.001) < 1e-6 && Math.abs(riseOf(478.8) - 0.0001) < 1e-7, `${riseOf(47.88)} s`);
  const y = nWave(RATE, 0.4, riseOf(35)), up = (v) => y.findIndex((q) => q > v) / RATE;
  assert.ok(Math.abs(up(0.9) - up(0.1) - 2.2 * riseOf(35)) < 2e-4, `it rises in ${((up(0.9) - up(0.1)) * 1000).toFixed(2)} ms`);
});

// When a blow falls, near a time it is looked for at: where the notes over hz jump the most over what they were in the hundredth of a
// second before. By how much, too.
const blowAt = (x, near, hz = 700, reach = 0.03) => {
  const from = Math.max(0, Math.floor((near - reach - 0.05) * RATE)), y = pass(Float32Array.from(x.slice(from, Math.floor((near + reach + 0.05) * RATE))), RATE, hz, true);
  const power = new Float64Array(y.length + 1);
  for (let i = 0; i < y.length; i++) power[i + 1] = power[i] + y[i] * y[i];
  const mean = (a, b) => (power[b] - power[a]) / (b - a);
  let best = 0, at = 0;
  for (let t = near - reach; t < near + reach; t += 0.00025) { const i = Math.round(t * RATE) - from, k = mean(i, i + 192) / (mean(i - 480, i - 24) + 1e-9); if (k > best) { best = k; at = t; } }
  return { t: at, by: Math.sqrt(best) };
};

// How much of a sound's power lies over hz, by a plain sum over its spectrum at a few hundred notes.
const over = (x, hz, to = 8000) => {
  const n = Math.min(x.length, 0.4 * RATE), step = 12; let low = 0, high = 0;
  for (let f = 30; f < to; f *= 1.045) {
    let a = 0, b = 0; const w = (2 * Math.PI * f) / RATE;
    for (let i = 0; i < n; i += f < 1500 ? step / 2 : 1) { a += x[i] * Math.cos(w * i); b += x[i] * Math.sin(w * i); }
    const p = (a * a + b * b) * f * (f < 1500 ? (step / 2) ** 2 : 1);   // a share of an octave each
    if (f < hz) low += p; else high += p;
  }
  return high / (low + high);
};
const middle = (x) => { let lo = 60, hi = 4000; for (let i = 0; i < 9; i++) { const m = Math.sqrt(lo * hi); if (over(x, m) > 0.5) lo = m; else hi = m; } return Math.sqrt(lo * hi); };   // half its power on either side

test('the two booms: struck in a millisecond, never past full scale, the tail\'s deeper and longer; and a small loudspeaker has both', () => {
  const nose = blast(RATE, { ...NOSE_BOOM, hard: 1 }), tail = blast(RATE, { ...TAIL_BOOM, hard: 1 }), far = blast(RATE, { ...NOSE_BOOM, hard: 0.2 });
  const of = (x, a, b) => { let q = 0; for (let i = Math.floor((LEAD + a) * RATE); i < (LEAD + b) * RATE; i++) q += x[i] * x[i]; return Math.sqrt(q / ((b - a) * RATE)); };
  for (const [name, [l, r_]] of [['nose', nose], ['tail', tail], ['far', far]]) {
    let m = 0;
    for (const v of l) { assert.ok(Number.isFinite(v)); m = Math.max(m, Math.abs(v)); }
    for (const v of r_) m = Math.max(m, Math.abs(v));
    assert.ok(m <= 1 + 1e-6 && m > 0.99, `${name}: peak ${m}`);
    assert.ok(of(l, -0.011, -0.004) < 2e-3, `${name}: something before it`);
    assert.ok(of(l, 0, 0.05) > 0.3 && of(l, 1.0, 1.4) < 0.02, `${name}: it is no blow, or it does not end`);
  }
  const first = (x) => x.findIndex((v) => Math.abs(v) > 0.5) / RATE - LEAD;
  assert.ok(Math.abs(first(nose[0])) < 0.0012 && Math.abs(first(tail[0])) < 0.0015, `half its height after ${(1000 * first(nose[0])).toFixed(2)} and ${(1000 * first(tail[0])).toFixed(2)} ms`);
  const [mn, mt] = [middle(nose[0]), middle(tail[0])], small = [over(nose[0], 180), over(tail[0], 180)], snap = [over(nose[0], 2000), over(far[0], 2000)];
  console.log(`  half their power over ${mn.toFixed(0)} and ${mt.toFixed(0)} Hz; over 180 Hz, which a laptop has, ${small.map((v) => `${(100 * v).toFixed(0)} %`).join(' and ')}; 0.3 to 0.4 s on, ${db(of(nose[0], 0.3, 0.4) / of(nose[0], 0, 0.1)).toFixed(0)} and ${db(of(tail[0], 0.3, 0.4) / of(tail[0], 0, 0.1)).toFixed(0)} dB`);
  assert.ok(mt < 0.8 * mn && of(tail[0], 0.2, 0.3) > 1.8 * of(nose[0], 0.2, 0.3), 'the one is not to be told from the other');
  assert.ok(small.every((v) => v > 0.3), 'a small loudspeaker would have next to nothing of it');
  assert.ok(snap[0] > 3 * snap[1], `one from far off has kept its edge: ${snap.map((v) => (100 * v).toFixed(1)).join(' and ')} % over 2 kHz`);
  assert.deepEqual(blast(RATE, { ...NOSE_BOOM, hard: 1 })[1], nose[1], 'the same twice');
  assert.ok(peakOf(2500) > 3.5 * peakOf(35) && peakOf(1e5) === 1 && peakOf(0) === 0, 'harder is louder, to a limit');
  const r_ = roll(ROLL_RATE, { dur: 0.14 }), loose = rattle(RATE);
  const by = (x, rate, a, b) => { let q = 0; for (let i = Math.floor(a * rate); i < b * rate; i++) q += x[i] ** 2; return Math.sqrt(q / ((b - a) * rate)); };
  assert.ok(by(r_[0], ROLL_RATE, 0, 2) > 5 * by(r_[0], ROLL_RATE, 4, 6) && by(r_[0], ROLL_RATE, 4, 6) > 0, 'the roll dies away');
  assert.ok(by(loose[0], RATE, 0, 0.3) > 3 * by(loose[0], RATE, 0.9, 1.2), 'what is loose does not come to rest');
});

// ---- rendered ---------------------------------------------------------------------------------------

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const find = (name, extra = []) => {
  for (const from of [here, ...extra]) { try { return createRequire(join(from, 'x.js')).resolve(name); } catch { /* not here */ } }
  return null;
};
const playwright = process.env.PLAYWRIGHT_MODULE || find('playwright', [join(dirname(process.execPath), '..', 'lib', 'node_modules')]);
const esbuild = find('esbuild', [join(here, '..', '..', '..', 'web')]);
let why = !playwright ? 'no Playwright: npm install it, or set PLAYWRIGHT_MODULE' : !esbuild ? 'no esbuild: npm ci in flight/web' : '';
let chromium = null;
if (!why) {
  try { chromium = require(playwright).chromium; if (!existsSync(chromium.executablePath())) why = 'Playwright has no Chromium: npx playwright install chromium'; } catch (e) { why = `Playwright would not load: ${e.message}`; }
}

// The page side: a flight that is only numbers, given to the engine and to the boom's part a frame at a time.
const ENTRY = `
import * as M from ${JSON.stringify(join(here, '..', 'src', 'sound-mix.js'))};
import * as S from ${JSON.stringify(join(here, '..', 'src', 'sound.js'))};
import { BoomSound } from ${JSON.stringify(join(here, '..', 'src', 'boom-sound.js'))};
const FS = 48000, FPS = 50;
window.fly = async (seconds, view, make, hook) => {
  const ac = new OfflineAudioContext(2, Math.floor(seconds * FS), FS), e = new S.Engine(ac), mix = M.newMix(), inputs = M.newInputs();
  if (hook) hook(e, ac);
  const ctx = {
    s: { t: 0, qbar: 0, throttle: 1, alt: 300, tas: 340 }, core: { boom: { buffetG: 0, mach: 1.2, crossings: 1, sound: 340 } }, state: { running: 1, view: 0 }, VIEWS: [view],
    P: [0, 0, 300], cam: [0, 0, 0], alt: 300, camera: { matrixWorldInverse: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } }, sound: { on: true, engine: e },
  };
  const boom = new BoomSound(ctx), step = make(ctx, boom);
  for (let k = 0; k < seconds * FPS; k++) {
    const t = k / FPS, go = () => {
      ctx.s.t = t;
      const over = step(t) || {};
      e.apply(M.mix(Object.assign(inputs, { volume: 1, sampleRate: FS, thr: 0, onGround: 0, rho: 1.2, outside: view === 'cockpit' ? 0 : 1, heard: 0 }, over.mix), mix), ac.currentTime, k === 0);
      boom.update(ctx, { view, ears: over.ears || null, spot: over.spot || null, to: over.to });
    };
    if (k === 0) go(); else ac.suspend(t).then(() => { go(); ac.resume(); });
  }
  const buf = await ac.startRendering();
  if (boom.failed) throw new Error(boom.failed);
  return [Array.from(buf.getChannelData(0)), Array.from(buf.getChannelData(1))];
};
`;

// A craft going straight over an ear at Mach mach, h up, overhead at t0: what the core would say of it.
const OVERHEAD = `(mach, h, t0, wave) => (ctx) => {
  const a = 340, v = mach * a, beta = Math.sqrt(mach * mach - 1), at = t0 + (h * beta) / (mach * a);
  return (t) => {
    const x = v * (t - t0), R = Math.hypot(x, h), closing = 1 + (v * x) / (R * a);
    const heard = t >= at ? 1 : 0;
    ctx.P = [0, x, h];
    const ear = { lit: 1, soundAt: t + R / a, spread: R, closing, heard, waiting: heard ? 0 : 1, nextT: heard ? 0 : at, nextDp: wave.dp, nextDur: wave.dur, nextAz: 180, nextEl: 40, lastT: heard ? at : 0, lastDp: wave.dp, lastDur: wave.dur };
    return { ears: [ear], spot: { own: 0, p: [0, 0, 1.7] } };
  };
}`;

const rms = (x, a, b) => { let q = 0; const i0 = Math.floor(a * RATE), i1 = Math.floor(b * RATE); for (let i = i0; i < i1; i++) q += x[i] * x[i]; return Math.sqrt(q / Math.max(1, i1 - i0)); };
const most = (x, a = 0, b = Infinity) => { let m = 0; for (let i = Math.floor(a * RATE); i < Math.min(x.length, b * RATE); i++) m = Math.max(m, Math.abs(x[i])); return m; };

// BOOM_WAV=<folder>: the renders kept there, to be looked at (nothing is written otherwise).
function keep(name, [l, r]) {
  if (!process.env.BOOM_WAV) return;
  const n = l.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + 4 * i); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + 4 * i); }
  writeFileSync(join(process.env.BOOM_WAV, `${name}.wav`), b);
}

test('rendered: silence, the double boom where the core says, the drive behind it; the buffet, and the quiet', { skip: why || false, timeout: 300000 }, async () => {
  const { build } = require(esbuild);
  const bundle = await build({ stdin: { contents: ENTRY, resolveDir: here, loader: 'js' }, bundle: true, format: 'iife', write: false, logLevel: 'silent' });
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 290000);   // as sound-render.test.mjs: a hung render must not hang the suite
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setContent('<!doctype html><title>boom</title>');
    await page.addScriptTag({ content: bundle.outputFiles[0].text });

    // on the ground: a pass at 300 m and Mach 1.2, 2.3 kPa, and one from 30 km up, 34 Pa
    const got = {};
    for (const [name, mach, h, t0, wave] of [['low', 1.2, 300, 1.6, { dp: 2300, dur: 0.131 }], ['high', 1.7, 900, 1.2, { dp: 34, dur: 0.37 }]]) {
      const a = 340, at = t0 + (h * Math.sqrt(mach * mach - 1)) / (mach * a);
      const x = await page.evaluate(`window.fly(7, 'from the ground', (${OVERHEAD})(${mach}, ${h}, ${t0}, ${JSON.stringify(wave)}))`);
      keep(`ground-${name}`, x);
      const mono = x[0].map((v, i) => (v + x[1][i]) / 2), peak = Math.max(most(x[0]), most(x[1]));
      assert.ok(mono.every(Number.isFinite), 'not a number');
      assert.ok(peak < 0.99, `${name}: clipped, ${db(peak).toFixed(1)} dBFS`);
      assert.ok(most(mono, 0, at - 0.004) < 1e-3, `${name}: heard before the shock, ${db(most(mono, 0, at - 0.004)).toFixed(0)} dBFS, with the craft overhead at ${t0} s`);
      // the engine's ceiling is worked out at twice the rate: what goes through it comes out a millisecond or two late
      const s = [blowAt(mono, at), blowAt(mono, at + wave.dur, name === 'low' ? 700 : 200)];
      assert.ok(s[0].t - at > -0.002 && s[0].t - at < 0.013, `${name}: it came ${((s[0].t - at) * 1000).toFixed(1)} ms off its hour`);
      assert.ok(Math.abs(s[1].t - s[0].t - wave.dur) < (name === 'low' ? 0.004 : 0.010) && s[1].by > 1.6, `${name}: ${(1000 * (s[1].t - s[0].t)).toFixed(1)} ms apart, not ${1000 * wave.dur}; the second ${s[1].by.toFixed(1)} times over what went before`);
      const after = rms(mono, at + 2.5, at + 3.5);
      assert.ok(after > 2e-3, `${name}: nothing behind the boom, ${db(after).toFixed(0)} dBFS`);
      got[name] = { peak: most(mono, at, at + 0.3), loud: rms(mono, at, at + 0.4) };
      console.log(`  ${name}: boom ${db(got[name].peak).toFixed(1)} dBFS at its peak, ${db(got[name].loud).toFixed(1)} rms over 0.4 s; the two ${(1000 * (s[1].t - s[0].t)).toFixed(1)} ms apart, the second ${s[1].by.toFixed(1)} times over what went before it; ${db(after).toFixed(0)} dBFS three seconds on`);
    }
    assert.ok(db(got.low.loud) - db(got.high.loud) > 6, 'the low pass is no louder than the high one');

    // aboard: the rumble with the buffet, by its strength, each over the same three seconds of the climb, whose own level comes
    // and goes: gear up, and the mix's own rumble round Mach 1 left to this part, as sound.js leaves it
    const CLIMB = '{ thr: 1, heard: 1, mach: 0.97, tas: 330, qbar: 36600, gear: 0, barrier: 0 }';
    const shaken = async (g) => {
      const x = await page.evaluate(`window.fly(4, 'cockpit', (ctx) => (t) => { Object.assign(ctx.core.boom, { buffetG: ${g}, mach: 0.97, crossings: 0 }); ctx.s.qbar = 36600; return { mix: ${CLIMB} }; })`);
      return rms(x[0].map((v, i) => (v + x[1][i]) / 2), 1, 4);
    };
    const calm = await shaken(0), some = await shaken(0.03), climb = await shaken(0.095), hard = await shaken(0.2), added = (v) => db(Math.sqrt(Math.max(0, v * v - calm * calm)));
    console.log(`  aboard: ${db(calm).toFixed(1)} dBFS with no buffet; 0.03 g of it adds ${added(some).toFixed(1)}, the climb's 0.095 g ${added(climb).toFixed(1)}: ${db(climb).toFixed(1)} in all; 0.2 g ${added(hard).toFixed(1)}: ${db(hard).toFixed(1)}`);
    assert.ok(added(hard) > added(some) + 6 && added(climb) > added(some) + 3 && db(climb) > db(calm) + 1.5 && db(hard) > db(climb) + 0.8, 'the rumble does not grow with the shaking');

    // then Mach 1: the breath, two slams, and the quiet
    const T = 4, moment = (view) => `window.fly(12, '${view}', (ctx, boom) => (t) => {
      const b = ctx.core.boom, up = t >= ${T};
      b.buffetG = t < 1 ? 0 : t < 2.5 ? 0.03 : up ? 0 : 0.2;
      b.mach = up ? 1.02 : 0.97; b.crossings = up ? 1 : 0; ctx.s.qbar = 60000;
      for (const [which, at, k] of [['nose', ${T}, 1], ['tail', ${T} + 0.38, 0.92]]) if (t >= at - 1e-9 && !ctx[which]) { ctx[which] = true; boom.blow(ctx, { t: at, which, k, aboard: ${view === 'cockpit'}, from: [0, 1, 0] }); }
      return { mix: { ...${CLIMB}, mach: b.mach }, to: up ? Infinity : ${T} - t };
    })`;
    const aboard = await page.evaluate(moment('cockpit'));
    keep('cockpit', aboard);
    const c = aboard[0].map((v, i) => (v + aboard[1][i]) / 2), at = (a, b) => rms(c, a, b), peak = Math.max(most(aboard[0]), most(aboard[1]));
    assert.ok(peak < 0.99, `aboard: ${db(peak).toFixed(1)} dBFS`);
    const none = at(0.4, 1), full = at(2.6, 3.4), breath = at(3.75, 3.99), slam = [at(4.01, 4.11), at(4.39, 4.49)], quiet = at(5.6, 6.6), back = at(11, 11.9);
    console.log(`  aboard: the buffet ${db(full).toFixed(1)} dBFS, the breath ${db(breath).toFixed(1)}, the slams ${slam.map((v) => db(v).toFixed(1)).join(' and ')} over a tenth of a second; then ${db(quiet).toFixed(1)}, against ${db(none).toFixed(1)} before it all, and ${db(back).toFixed(1)} again seven seconds on`);
    assert.ok(db(breath) < db(full) - 12, 'no breath is held');   // the hull rings on a little
    assert.ok(slam.every((v) => db(v) > db(full) + 5), 'the moment is lost in the rumble');
    assert.ok(db(quiet) < db(none) - 6 && db(back) > db(none) - 2, `the quiet: ${db(quiet).toFixed(1)} against ${db(none).toFixed(1)} before`);

    // beside it: boom, boom, that can be told apart, the loudest thing there is, and the roll
    const beside = await page.evaluate(moment('chase'));
    keep('chase', beside);
    const o = beside[0].map((v, i) => (v + beside[1][i]) / 2), of = (a, b) => rms(o, a, b), drive = of(2.6, 3.4), booms = [of(4.01, 4.11), of(4.39, 4.49)], dip = of(4.28, 4.37), held = of(3.75, 3.99), rolls = [of(4.7, 5.1), of(5.3, 6.5), of(10.5, 12)];
    console.log(`  beside: the drive ${db(drive).toFixed(1)} dBFS, the breath ${db(held).toFixed(1)}, the booms ${booms.map((v) => db(v).toFixed(1)).join(' and ')}, ${db(dip).toFixed(1)} between them; the roll ${rolls.map((v) => db(v).toFixed(1)).join(', ')}; its peak ${db(Math.max(most(beside[0]), most(beside[1]))).toFixed(1)}`);
    assert.ok(Math.max(most(beside[0]), most(beside[1])) < 0.99, 'clipped');
    assert.ok(booms.every((v) => db(v) > db(drive) + 9), 'they are not the loudest thing in the flight by a wide margin');   // here at the full volume, whose top leaves them no more; at the page's 0.7 there is room for 3 dB more
    assert.ok(db(dip) < db(Math.min(...booms)) - 9, 'the two run into one');
    assert.ok(db(held) < db(drive) - 18, 'no breath before it');
    // (one to two seconds after the second, when the booms are over and the drive is not back: with no roll it is 15 dB under the drive there)
    assert.ok(db(rolls[1]) > db(drive) - 8 && rolls[0] > 1.3 * rolls[1], `no roll after it, or it does not go away: ${rolls.map((v) => db(v).toFixed(1))}`);
    assert.ok(Math.abs(db(rolls[2]) - db(drive)) < 2.5, 'the drive is not back');

    // The buffet stands at the level of the craft's other sounds, where the engine keeps one (engine.craft); and between mountains, once somebody has been
    // there, the walls have the booms to hand on (engine.valley): here a level of a half, and a wall half a second off. The booms are as loud as they were.
    const quieter = await page.evaluate(`window.fly(4, 'cockpit', (ctx) => (t) => { Object.assign(ctx.core.boom, { buffetG: 0.2, mach: 0.97, crossings: 0 }); ctx.s.qbar = 36600; return { mix: ${CLIMB} }; }, (e, ac) => { e.craft = ac.createGain(); e.craft.gain.value = 0; e.craft.connect(e.limiter); })`);
    // (most of it goes by the hull, which has the engine's level by itself; what goes by this one is the skin's part, 30 dB under full scale)
    const skin = rms(quieter[0].map((v, i) => (v + quieter[1][i]) / 2), 1, 4);
    assert.ok(skin < 0.985 * hard, `the buffet does not go by the craft's level: ${db(skin).toFixed(1)} dBFS with it shut, ${db(hard).toFixed(1)} with it open`);
    const ONE = "(ctx, boom) => (t) => { if (t >= 1 && !ctx.done) { ctx.done = true; boom.blow(ctx, { t, which: 'nose', k: 1, from: [0, 1, 0] }); } return {}; }", WALL = '(e, ac) => { const d = ac.createDelay(2), g = ac.createGain(); d.delayTime.value = 1.5; g.gain.value = 0.3; d.connect(g); g.connect(ac.destination); e.valley = d; }';
    const open = await page.evaluate(`window.fly(4, 'chase', ${ONE})`), walls = await page.evaluate(`window.fly(4, 'chase', ${ONE}, ${WALL})`), echo = [open, walls].map((x) => rms(x[0], 2.51, 2.61)), first = [open, walls].map((x) => rms(x[0], 1.01, 1.11));
    console.log(`  a wall: ${echo.map((v) => db(v).toFixed(1)).join(' dBFS without one and ')} with, a second and a half after a boom of ${db(first[0]).toFixed(1)}`);
    assert.ok(echo[1] > 3 * echo[0] && Math.abs(db(first[1]) - db(first[0])) < 0.2, 'the walls are not given the booms, or the booms are changed by it');

    // and the shocks that stand on the craft, over an eye it flies away from later: 0.16 s apart there
    const camera = await page.evaluate(`window.fly(4, 'chase', (ctx, boom) => (t) => {
      const hit = (which, at) => { if (t >= at && !ctx[which]) { ctx[which] = true; boom.crack(ctx, { t: at, dp: 1500, which }); } };
      hit('bow', 1.0); hit('tail', 1.16);
      return {};
    })`);
    keep('camera', camera);
    const k = camera[0], q = [blowAt(k, 1.0), blowAt(k, 1.16)];
    assert.ok(most(k) < 0.99 && most(k) > 0.25, `the cracks: ${db(most(k)).toFixed(1)} dBFS`);
    assert.ok(q.every((x) => x.by > 1.6) && Math.abs(q[1].t - q[0].t - 0.16) < 0.021, `the cracks ${q.map((x) => x.t.toFixed(3)).join(' and ')} s: a frame's length of 0.16 apart`);

    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});
