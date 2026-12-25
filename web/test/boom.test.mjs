// The sound barrier on the page, its sums (boom-math.js, boom-hud.js): the core's names and its craft are the page's; the
// fronts stand where sound could have got to and go over a listener when the core says the boom comes; the vapour is the air's;
// the shake is bounded, the same twice, and less for whoever asks for less. The last two run on the built core. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOM_OUT, EARS, EAR_OUT, KIND, ears } from '../src/boom-hud.js';
import {
  CALM, Flown, GAP, LENGTH, LET_GO, MODES, NEAR_AT, NOSE, NearShocks, SECTIONS, SHAKE_MOST, SHOCKS, SPECKS, TABLE, TAIL, airOf, airy, blowOf, boomLines, condense, discOf, draw, flashOf, floorUnder, footOf, frontGrid, gone, grown, grownBy, hides, holds, indexStep, j1,
  machWords, mistTable, nearShocks, reach, ringOf, scatter, sections, shake, shellOf, shockOf, shudder, spread, strikes, water, lampsOf, letGoIn, until, eyeOf,
  lineSeen,
} from '../src/boom-math.js';
import { Core, START } from '../src/core.js';
import * as S from '../src/craft-shape.js';
import { add, bodyAxes, dot, length, scale, siteAxes, sub, unit } from '../src/frames.js';
import { lowPass } from '../tools/boom-pilot.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, '..', '..', 'core', name), 'utf8');
const bare = (name) => read(name).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const camel = (n) => n.toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no module at ${built}: build it first`;
const start = async () => { const c = new Core(await createRequire(import.meta.url)(built)()); c.reset(START); c.addBlock('boom', '_oc_boom_out', '_oc_boom_out_len', BOOM_OUT); return c; };

test('the ears\' readouts, their number, the kinds of wave and the craft\'s length are orbit_boom.h\'s', () => {
  const h = bare('orbit_boom.h'), body = h.slice(h.indexOf('OC_BOOM_EAR_ON = 0'), h.indexOf('OC_BOOM_EAR_COUNT'));
  assert.deepEqual(EAR_OUT, [...body.matchAll(/\bOC_BOOM_EAR_([A-Z_]+)\b/g)].map((m) => camel(m[1].replace(/_(DEG|M)$/, ''))));
  assert.equal(EARS, Number(h.match(/#define OC_BOOM_EARS\s+(\d+)/)[1]));
  assert.equal(LENGTH, Number(h.match(/#define OC_BOOM_LENGTH_M\s+([\d.]+)/)[1]));
  assert.ok(Math.abs(LENGTH - S.LENGTH) < 1e-9 && NOSE === S.NOSE, 'the page\'s craft is as long');
  assert.deepEqual(KIND, Object.fromEntries([...h.matchAll(/OC_BOOM_KIND_([A-Z])([A-Z]*) = (\d)/g)].map((m) => [(m[1] + m[2]).toLowerCase(), Number(m[3])])));
});

// The core reckons the boom from the craft's area at each metre and how much of its planform is ahead: held here to the shape
// that is drawn, square cuts through the skin and the fins, so that a craft redrawn is a boom reckoned again.
test('the core\'s table of the craft\'s area and planform is the craft that is drawn', () => {
  const src = read('boom_ray.cpp'), table = (name) => src.match(new RegExp(`const double ${name}\\[STATIONS\\] = \\{([^}]*)\\}`))[1].split(',').map(Number);
  const AREA = table('AREA'), PLAN = table('PLAN'), N = 1500;
  const skin = (x) => { const s = S.halfSpan(x); let a = 0; for (let i = 0; i < N; i++) { const h = S.surfaces(x, -s + (2 * s * (i + 0.5)) / N); a += ((h.top - h.bottom) * 2 * s) / N; } return a; };
  const fins = (x) => {   // two, as thick as they are drawn, and no more of them than stands clear of the body
    let a = 0;
    for (let i = 0; i < N; i++) {
      const h = (i + 0.5) / N, c = (S.finLeading(h) - x) / (S.finLeading(h) - S.finTrailing(h)), m = S.finAt(c, h);
      if (c <= 0 || c >= 1 || (x > S.TAIL && m[1] < S.topY(x, m[2]))) continue;
      a += (length(sub(S.finAt(c, h, 1), S.finAt(c, h, -1))) * S.FIN.height) / N;
    }
    return 2 * a;
  };
  const plan = (d) => { let a = 0; for (let i = 0; i < N; i++) a += (2 * S.halfSpan(S.NOSE - (d * (i + 0.5)) / N) * d) / N; return a; };
  assert.equal(AREA.length, 35);
  const whole = plan(S.NOSE - S.TAIL);
  for (let d = 0; d < 35; d++) {
    const x = S.NOSE - d, on = x >= S.TAIL, want = on ? (d === 0 ? 0 : skin(x) + fins(x)) : 2 * Math.PI * S.BELL.exit ** 2 + fins(x);
    assert.ok(Math.abs(AREA[d] - want) < 0.05, `${d} m from the nose: ${AREA[d]} m2 in the core, ${want.toFixed(2)} drawn`);
    assert.ok(Math.abs(PLAN[d] - (on ? plan(d) / whole : 1)) < 0.002, `${d} m: ${PLAN[d]} of the planform, ${(on ? plan(d) / whole : 1).toFixed(4)} drawn`);
  }
});

// A craft redrawn once left the cloud reading a fin that was gone, and the page black at Mach 0.98. The cloud is cut by the
// craft's own depth now; what it still reads of the shape is the body it hugs.
test('the cloud over the wings hugs the body that is drawn, whatever it is', () => {
  const at = sections();
  assert.ok(at.length === SECTIONS && at.flat().every(Number.isFinite), 'a section is not a number');
  for (let x = 6; x > S.TAIL; x -= 0.75) {
    const i = Math.floor(S.NOSE - x), f = S.NOSE - x - i, h = at[i].map((v, k) => v + (at[i + 1][k] - v) * f), top = S.topY(x, 0), low = S.lowY(x, 0);
    assert.ok(Math.abs(h[0] + h[1] - top) < 0.12 && Math.abs(h[0] - h[1] - low) < 0.12, `${x} m: the body from ${low.toFixed(2)} to ${top.toFixed(2)}, the cloud's from ${(h[0] - h[1]).toFixed(2)} to ${(h[0] + h[1]).toFixed(2)}`);
    assert.ok(Math.abs(h[2] - S.fuselageWidth(x)) < 0.1, `${x} m: ${h[2]} m wide, not ${S.fuselageWidth(x)}`);
  }
  assert.ok(SHOCKS.bow.at === S.NOSE && Math.abs(SHOCKS.tail.at - S.MOUTH) < 1e-9 && SHOCKS.wing.at === S.CRANK && SHOCKS.canopy.at > S.CRANK, 'the shocks stand on it: nose, canopy, wing, bells');
});

// A craft flown by numbers: straight along +y at h, its Mach number as told.
const flat = (machAt, seconds, h = 5000, a = 320, step = 0.05) => {
  const f = new Flown({ span: 60 });
  let y = 0;
  for (let t = 0; t <= seconds + 1e-9; t += step) { const m = machAt(t); f.add({ t, P: [0, y, h], dir: [0, 1, 0], fwd: [0, 1, 0], mach: m, a, wind: [0, 0, 0] }); y += machAt(t + step / 2) * a * step; }
  return f;
};
const plain = new NearShocks(NEAR_AT.map((r) => ({ dp: 1000 / r ** 0.75, length: LENGTH, lead: 0 })));

test('the front is the sound sent out: straight and steady a cone at asin(1/M) from the nose, square to its rays', () => {
  const M = 1.5, f = flat(() => M, 6), t = 6, n = f.newest, tip = add(n.P, scale(n.fwd, NOSE));
  const mu = Math.asin(1 / M), rings = 12, around = 9, out = { pos: new Float64Array(3 * rings * around), nor: new Float64Array(3 * rings * around), dp: new Float64Array(rings * around), age: new Float64Array(rings * around) };
  assert.equal(frontGrid(f, t, 'bow', plain, [0, 0, 1], tip, rings, around, out), rings);
  for (let i = around; i < rings * around; i++) {
    const p = [out.pos[3 * i], out.pos[3 * i + 1], out.pos[3 * i + 2]], back = -p[1], r = Math.hypot(p[0], p[2]);
    assert.ok(Math.abs(Math.atan2(r, back) - mu) < 1e-3, `${((Math.atan2(r, back) * 180) / Math.PI).toFixed(3)} degrees off its axis, not ${((mu * 180) / Math.PI).toFixed(3)}`);
    const nn = [out.nor[3 * i], out.nor[3 * i + 1], out.nor[3 * i + 2]];
    assert.ok(Math.abs(dot(nn, unit(p))) < 1e-3 && Math.abs(length(nn) - 1) < 1e-6, 'its normal is not square to it');
  }
});

test('through Mach 1 the front begins as a disc about the craft, grows by the three halves\' power, and closes on the way', () => {
  const k = 0.02, a = 320, f = flat((t) => 0.96 + k * t, 14, 5000, a), t1 = 2;   // through Mach 1 at 2 s
  const got = f.fast();
  assert.ok(got.begun && !got.ended && Math.abs(got.from - t1) < 1e-6);
  const widest = (t) => { let m = 0; for (let i = 0; i <= 400; i++) m = Math.max(m, ringOf(f.at(t1 + ((t - t1) * i) / 400), t, 'bow', plain).r); return m; };
  const law = (T) => ((2 * a * T) / 3) * Math.sqrt((2 * k * T) / 3);   // sound's a (T - x) at sqrt(2 k x) off the way, at its widest x = T / 3, while the Mach number is near 1
  for (const T of [0.5, 1, 2]) {
    assert.ok(Math.abs(widest(t1 + T) / law(T) - 1) < 0.02, `after ${T} s ${widest(t1 + T).toFixed(1)} m out, not ${law(T).toFixed(1)}`);
    assert.ok(Math.abs(reach(T, a, k) / law(T) - 1) < 1e-9);
  }
  assert.ok(Math.abs(ringOf(f.at(got.from), t1 + 2, 'bow', plain).r) < 0.5, 'the first moment\'s sound is on the way itself: the front is closed');
  // and one that slows below Mach 1 lets go of it: the front goes on, ahead of the craft
  const g = flat((t) => 1.05 - 0.02 * t, 8, 5000, a), e = g.fast(), last = ringOf(g.at(e.to), 8, 'bow', plain);
  assert.ok(e.ended && last.c[1] > g.newest.P[1] + NOSE + 5, 'the front runs on ahead without it');
});

test('a shock new made stands on what makes it, and then gains on sound as the core has it', { skip }, async () => {
  const core = await start();
  while (core.boom.mach < 1.05) core.step(10);
  const near = nearShocks(core);
  assert.ok(near.at(64).lead > 3 && near.at(64).length > LENGTH + 5, `the core has the bow shock ${near.at(64).lead.toFixed(1)} m ahead 64 m out`);
  const whole = near.at(64);
  near.grown = grownBy(0);
  for (const which of Object.keys(SHOCKS)) assert.equal(shockOf(which, near, 64).off, 0, `${which}: ahead of itself at Mach 1`);
  assert.equal(near.at(64).length, LENGTH);
  near.grown = grownBy(8);
  assert.ok(Math.abs(near.at(64).lead / whole.lead - 1) < 1e-9 && shockOf('bow', near, 64).off > shockOf('canopy', near, 64).off && shockOf('canopy', near, 64).off > shockOf('tail', near, 64).off, 'long after, the core\'s own, drawn out evenly');
  assert.ok(shockOf('canopy', near, 500).dp === 0 && shockOf('wing', near, 500).dp === 0 && shockOf('tail', near, 500).dp > 0, 'the canopy\'s and the wing\'s have run into the others');
});

const airAt = (z) => { const T = z < 11000 ? 288.15 - 0.0065 * z : 216.65; return [T, z < 11000 ? 101325 * (T / 288.15) ** 5.2559 : 22632 * Math.exp(-(z - 11000) / 6341.6)]; };

test('what is cold enough rains: dense and white low down, a veil at 7 km, a ghost at 10, nothing in dry air or slow', () => {
  const at = (z, M, q) => { const [T, p] = airAt(z); return condense(z, M, T, p, 0.045, q); }, hidden = (c) => 1 - Math.exp(-0.5 * 12 * c.mist);   // through 12 m of it, half as thick in the mean as at the shock
  assert.ok(Math.abs(holds(288.15, 101325) - 0.0107) < 3e-4, `air at 15 C holds ${holds(288.15, 101325)}`);
  const low = at(300, 0.98), climb = at(7455, 1), high = at(10000, 1);
  assert.ok(low.dew > 0.5 && low.dew < 0.9, `${low.dew} of what it holds`);
  assert.ok(hidden(low) > 0.9 && hidden(climb) > 0.1 && hidden(climb) < 0.5 && hidden(high) > 0.02 && hidden(high) < 0.2, `${hidden(low)}, ${hidden(climb)} and ${hidden(high)} hidden`);
  const [T, p] = airAt(300);
  assert.equal(at(300, 0.98, 0.0002).mist, 0, 'dry air rained');
  assert.equal(at(300, 0.5).mist, 0, 'at Mach 0.5');
  assert.ok(low.liquid > 0 && low.liquid < (water(300, T, p) * p) / (287.05 * T), 'more came out than was in');
});

// The moment as it is shown is chosen (README, "What is stronger than life"); what it promises is here.
test('the cloud: nothing under Mach 0.93, wider at Mach 1 than the craft is long, let go of there, torn and gone within a second; lit through as it goes', () => {
  assert.equal(discOf(0.92).thick, 0);
  assert.equal(discOf(1.0001).thick, 0, 'past Mach 1 the air is clear');
  let before = discOf(0.9401);
  for (let M = 0.941; M <= 1; M += 0.001) {
    const d = discOf(M);
    assert.ok(d.wide >= before.wide - 1e-9 && d.thick >= before.thick - 1e-9 && d.shock <= before.shock + 1e-9 && d.shock > TAIL, `at Mach ${M.toFixed(3)} it shrinks, or its back goes forward`);
    before = d;
  }
  const hid = (d) => 1 - Math.exp(-d.thick * 6);   // by six metres of it where it is densest, its back
  assert.ok(2 * before.wide > 1.2 * LENGTH && hid(before) > 0.95 && hid(discOf(1, -1, 0.75)) > 0.90, `${(2 * before.wide).toFixed(0)} m across, and six metres of it hide ${(100 * hid(before)).toFixed(0)} %`);
  const off = discOf(1, 0);
  assert.ok(Math.abs(off.wide - before.wide) < 1 && Math.abs(off.shock - before.shock) < 0.5, 'it jumps as it is let go');
  for (let t = 0.02, was = off; t < 1; t += 0.02) { const d = discOf(1, t); assert.ok(d.wide >= was.wide && d.hole >= was.hole && d.tear >= was.tear && d.thick <= was.thick + 1e-9, `${t.toFixed(2)} s: it does not open`); was = d; }
  assert.ok(discOf(1, 0.10).hole > 15 && discOf(1, 0.3).thick === 0, 'what is left behind hides the craft, or is still there as the first ring goes over the eye');
  assert.ok(flashOf(0) > 5 && flashOf(0.25) < 0.06 * flashOf(0) && flashOf(-0.01) === 0, 'the flash');
  // none of it where there is hardly any air: in orbit, coming home from there, at the top of the Ring's
  assert.ok(airOf(150, 60000) === 0 && airOf(200, 100) === 0 && airOf(27000, 7455) > 0.75 && airOf(68000, 300) === 1);
});

test('the shells: two, from the nose and the tail, a third to half a second apart, out at the speed of sound; hundreds of metres in a second or two', () => {
  assert.ok(GAP >= 1 / 3 && GAP <= 0.5 && LET_GO.length === 2 && LET_GO[0].at === NOSE && LET_GO[1].at === TAIL && LET_GO[1].after - LET_GO[0].after === GAP);
  for (const a of [295, 340]) for (const t of [0.1, 0.5, 1, 1.5]) assert.ok(Math.abs(shellOf(t, a).r / (a * t) - 1) < 1e-12);
  assert.ok(shellOf(1, 310).r > 300 && shellOf(1, 310).bend > 0.1 && shellOf(0.2, 310).k > shellOf(1, 310).k && shellOf(1.95, 310).k === 0 && shellOf(0, 310).k === 0 && shellOf(0.5, 310, 0).bend === 0);
  assert.ok(shudder(0) === 0 && shudder(0.095) > 0.8 && shudder(0.2) > shudder(0.095) && shudder(0.2) < 2, `a tenth of a g is drawn as ${shudder(0.1).toFixed(2)}`);
});

test('the two come to an eye as far apart as they should, wherever it is: beside, behind, or level behind a craft that climbs steeply', () => {
  const a = 310, V = 312;
  // when a shell let go of at `go` from where `from` was then is over an eye that goes at ve, by the way it has: found by halves, not as the page does
  const hour = (from, go, eye0, ve) => { let lo = 0, hi = 3; for (let i = 0; i < 60; i++) { const x = (lo + hi) / 2, far = Math.hypot(...from.map((p, k) => p - eye0[k] - ve[k] * (go + x))); if (a * x < far) lo = x; else hi = x; } return go + lo; };
  for (const [name, up, eye, ve] of [['beside, and stopping', 0, [-34, 54, 9], 0.5], ['behind', 0, [-70, 0, 15], 1], ['level behind, the craft at 51 degrees', 51, [-68, 0, 14], 1]]) {
    const c = Math.cos(up / 57.3), s = Math.sin(up / 57.3), way = [c, 0, s], v = way.map((x) => V * x), e = v.map((x) => x * ve), at = (x, t) => way.map((w, k) => w * x + v[k] * t), from = (x) => at(x, 0).map((q, k) => q - eye[k]);
    const first = hour(at(NOSE, 0), 0, eye, e), go = letGoIn(until(from(NOSE), 0, e, a), from(TAIL), v, e, a), second = hour(at(TAIL, go), go, eye, e), plain = hour(at(TAIL, GAP), GAP, eye, e);
    console.log(`  ${name}: ${(second - first).toFixed(2)} s apart, let go ${go.toFixed(2)} s after Mach 1 (at ${GAP} it would be ${(plain - first).toFixed(2)})`);
    assert.ok(Math.abs(until(from(NOSE), 0, e, a) - first) < 0.002, `${name}: the first comes after ${first.toFixed(3)} s and is looked for after ${until(from(NOSE), 0, e, a).toFixed(3)}`);
    assert.ok(Math.abs(second - first - GAP) < 0.01 && go > 0.05, `${name}: ${(second - first).toFixed(2)} s apart, let go ${go.toFixed(2)} s after`);
  }
  assert.equal(until([300, 0, 0], 0, [-400, 0, 0], a), 1.5, 'an eye that outruns it is never struck');
});

// The eye the first passage has: the chase plane's, which all but stops in the air at Mach 1 and has half the craft's speed again a quarter of a second on. The page
// knows of Mach 1 a frame late, so the frame of Mach 1 has that eye where it was, going with the craft, and the next has all its braking at once: by those two frames'
// step it goes backward. Looked ahead for like that, at ten frames a second, the tail's was let go 0.14 s too soon and came 0.2 s after the nose's (at twenty-five and
// more it came nearly right, for the frames after had the time to say otherwise). By the eye's own way it comes as it should, in whichever frame it is looked for.
test('and to the chase plane\'s eye, which brakes at Mach 1 and is up to speed again before the second has come: by its way, not by a frame\'s step', () => {
  const a = 310, V = 312, v = [V, 0, 0];
  // the eye as the page's camera has it (eyeOf), x s after Mach 1, from where the craft's middle then was; and when a shell let go at `go` from `from` m along the craft
  // is over it: by halves, not as the page does
  const eyeAt = (x) => { const e = eyeOf(1, x); return [V * x + e.along, e.out, e.up]; };
  const hour = (from, go) => { let lo = 0, hi = 3; for (let i = 0; i < 60; i++) { const x = (lo + hi) / 2, e = eyeAt(go + x); if (a * x < Math.hypot(from + V * go - e[0], e[1], e[2])) lo = x; else hi = x; } return go + lo; };
  const first = hour(NOSE, 0);
  // as the page does in each frame until the tail's has gone: `now` s after Mach 1, from where it has the eye then (`here`), which in the frame of Mach 1 is not yet where its law has it
  const letGo = (now, here, going) => {
    const from = (x) => [x + V * now - here[0], -here[1], -here[2]], nose = first > now ? until([NOSE - here[0], -here[1], -here[2]], a * now, going, a) : first - now;
    return { nose: now + nose, go: now + letGoIn(nose, from(TAIL), v, going, a) };
  };
  const way = (now, here) => (x) => (x > 0 ? eyeAt(now + x).map((p, k) => p - here[k]) : [0, 0, 0]), still = eyeOf(1, 0), before = [V * 0.06 + still.along, still.out, still.up];
  for (const [name, now, here] of [['in the frame of Mach 1, the eye not yet braking', 0.06, before], ['a frame on', 0.16, eyeAt(0.16)], ['once the nose\'s has gone over it', 0.30, eyeAt(0.30)]]) {
    const got = letGo(now, here, way(now, here)), second = hour(TAIL, got.go);
    console.log(`  ${name}: the nose's over it ${first.toFixed(3)} s after Mach 1 (looked for at ${got.nose.toFixed(3)}), the tail's let go at ${got.go.toFixed(3)} and over it ${(second - first).toFixed(3)} s after the nose's`);
    assert.ok(Math.abs(got.nose - first) < 0.002, `${name}: the first comes ${first.toFixed(3)} s after Mach 1 and is looked for at ${got.nose.toFixed(3)}`);
    assert.ok(Math.abs(second - first - GAP) < 0.005 && got.go > now, `${name}: ${(second - first).toFixed(3)} s apart, let go ${got.go.toFixed(3)} s after Mach 1`);
  }
  // and what it was: the eye's speed from the frame of Mach 1 to the next, and on like that
  const after = eyeAt(0.16), step = after.map((p, k) => (p - before[k]) / 0.1), plain = letGo(0.16, after, step);
  console.log(`  by a frame's step: the eye goes at ${step[0].toFixed(0)} m/s, the tail's is let go at ${plain.go.toFixed(3)} and over it ${(hour(TAIL, plain.go) - first).toFixed(3)} s after the nose's`);
  // an eye that goes evenly is the same eye by its speed and by its way; and one that outruns the shell is never struck by either
  const e = [150, -20, 60], to = [80, 50, -10];
  assert.ok(Math.abs(until(to, 12, e, a) - until(to, 12, (x) => e.map((q) => q * x), a)) < 1e-6 && Math.abs(letGoIn(0.2, to, v, e, a) - letGoIn(0.2, to, v, (x) => e.map((q) => q * x), a)) < 1e-6);
  assert.equal(until([300, 0, 0], 0, (x) => [-400 * x, 0, 0], a), 1.5);
});

test('the moment is lit by the hour: white at noon, gold at sunrise and nowhere brighter than noon has it; and what blinds is less in the dark, and never nothing', () => {
  // the scene's own lights as the page had them on 2026-12-24: over Dallas 6.7 km up at the core's hour; at sunrise up there, and on the runway; and none
  const noon = lampsOf([4.18, 4.106, 3.968], [0.135, 0.18, 0.28], [0.428, 0.407, 0.257], Math.sin(38 / 57.3)), high = lampsOf([3.135, 2.325, 1.155], [0.049, 0.057, 0.079], [0.026, 0.024, 0.016], Math.sin(1.3 / 57.3));
  const field = lampsOf([0.58, 0.188, 0.014], [0.211, 0.242, 0.335], [0.033, 0.034, 0.029], Math.sin(1 / 57.3)), night = lampsOf([0, 0, 0], [0.004, 0.004, 0.006], [0.001, 0.001, 0.001], -0.5);
  const all = (l) => l.light.map((x, i) => x + l.sky[i]), most = Math.max(...all(noon)), grey = (c) => c.every((x) => Math.abs(x / c[0] - 1) < 0.1);
  assert.ok(grey(all(noon)) && grey(noon.glare) && Math.abs(noon.glare[0] - 1) < 0.03, `noon is white: ${all(noon)}, ${noon.glare}`);
  for (const [name, l] of Object.entries({ high, field })) {
    const [r, g, b] = l.light;
    assert.ok(r > 1.2 * g && g > 1.2 * b && Math.max(...all(l)) < most && r > 0.6, `${name}: the Sun's part of it is not gold, or it burns out, or is lost: ${l.light}`);
    assert.ok(l.glare[0] < 0.7 && l.glare[0] > 0.2 && l.glare[2] < 0.95 * l.glare[0], `${name}: as blinding as noon, or as cold: ${l.glare}`);
  }
  assert.ok(night.glare.every((x) => x >= 0.099 && x < 0.2) && all(night).every((x) => Number.isFinite(x) && x >= 0 && x < 0.05), `night: ${night.glare}, ${all(night)}`);
});

test('the drops grow by what diffuses to them, take no more than there is, and bend the light as their size says', () => {
  const [T, p] = airAt(300), D = spread(T, p), liquid = 0.003;
  // young, the square of the radius goes as the time, 2 D (what is too much) t / (water's density); old, all of it is in them
  const young = grown(liquid, D, 0.0005), all = Math.cbrt((3 * liquid) / (4 * Math.PI * 1000 * SPECKS));
  assert.ok(Math.abs(young ** 2 / ((2 * D * liquid * 0.0005) / 1000) - 1) < 0.02, `${young}`);
  assert.ok(Math.abs(grown(liquid, D, 60) / all - 1) < 1e-3 && grown(liquid, D, 0.045) < all && grown(liquid, D, 0.045) > grown(liquid, D, 0.02));
  // twice its shadow for a large drop, next to nothing for one smaller than the wave, over three times between
  const wave = 0.55e-6;
  assert.ok(Math.abs(hides(40e-6, wave) - 2) < 0.05 && hides(0.02e-6, wave) < 0.02);
  let most = 0;
  for (let q = 0.1e-6; q < 2e-6; q += 0.01e-6) most = Math.max(most, hides(q, wave));
  assert.ok(most > 3.1 && most < 3.2, `at most ${most}`);
  // Bessel's J1 and its first nought, and so the corona's first dark ring, 0.61 of a wave over the radius off the Sun: red's outside blue's
  assert.ok(Math.abs(j1(1) - 0.4400505857) < 1e-9 && Math.abs(j1(3.8317059702)) < 1e-9 && airy(3.8317) < 1e-4 && Math.abs(airy(0) - 1) < 1e-9);
  const dark = (r, w) => { let least = 1e9, where = 0; for (let a = 0.02; a < 0.4; a += 0.0005) { const v = scatter(r, w, a) - scatter(0.02e-6, w, a); if (v < least && a < (0.9 * w) / r) { least = v; where = a; } } return where; };
  for (const w of [0.465e-6, 0.61e-6]) assert.ok(Math.abs(Math.sin(dark(4e-6, w)) / ((0.61 * w) / 4e-6) - 1) < 0.03, `dark at ${dark(4e-6, w)} rad`);
  // the table the picture reads: nothing at the shoulder, thickest at the shock, brighter toward the Sun than away from it
  const c = condense(300, 1, T, p), t = mistTable(c, spread(c.T, p * 0.67), 0.045), of = (i, j, n) => t[4 * (j * TABLE.across + i) + n], last = TABLE.across - 1;
  assert.ok(t.every(Number.isFinite) && of(0, 5, 3) === 0);
  for (let i = 1; i <= last; i++) assert.ok(of(i, 0, 3) >= of(i - 1, 0, 3) * 0.75, 'it thins on its way');
  assert.ok(Math.abs(of(last, 0, 3) / c.mist - 1) < 0.1 && of(last, 3, 1) > 3 * of(last, 40, 1));
});

test('the shake is bounded whatever is put in, the same twice, rings down, and is an eighth for whoever asks for less', () => {
  const hard = { rms: 5, blows: [{ t: 1, g: 60 }, { t: 1.1, g: 60 }] };
  let most = 0, shift = 0;
  for (let t = 0; t < 8; t += 0.004) { const s = shake(t, hard); for (const k of ['pitch', 'yaw', 'roll']) most = Math.max(most, Math.abs(s[k])); for (const k of ['x', 'y', 'z']) shift = Math.max(shift, Math.abs(s[k])); }
  assert.ok(most <= SHAKE_MOST.turn && most > 0.8 * SHAKE_MOST.turn && shift <= SHAKE_MOST.shift, `${most} rad, ${shift} m`);
  assert.deepEqual(shake(3.21, hard), shake(3.21, hard));
  const real = { rms: 0.2, blows: [{ t: 1, g: blowOf(2300) }] };
  let a = 0, b = 0;
  for (let t = 0; t < 6; t += 0.004) { a = Math.max(a, Math.abs(shake(t, real).pitch)); b = Math.max(b, Math.abs(shake(t, { ...real, calm: true }).pitch)); }
  assert.ok(Math.abs(b / a - CALM) < 1e-6 && a > 0.01, `${((a * 180) / Math.PI).toFixed(2)} degrees, ${((b * 180) / Math.PI).toFixed(2)} for less motion`);
  const after = (t0, t1) => { let m = 0; for (let t = t0; t < t1; t += 0.004) m = Math.max(m, Math.abs(shake(t, { blows: [{ t: 1, g: 2.5 }] }).pitch)); return m; };
  assert.equal(after(0, 0.99), 0, 'it shook before it was struck');
  assert.ok(after(4, 5) < 0.1 * after(1, 2), 'it does not ring down');
  assert.ok(MODES.every((m) => m.f > 3 && m.f < 25 && m.damp > 0), 'the hull\'s own low modes');
  for (let i = 0; i < 500; i++) { const v = draw(3, i); assert.ok(v >= 0 && v < 1); }
});

test('a shock strikes what is first under it: a cloud that hides the ground, or the land, or the sea', () => {
  const cloud = { base: 1250, top: 2650, cover: 0.8 };
  assert.deepEqual(floorUnder({ surface: 'land', cloud }, 3500), { h: 2650, kind: 'cloud' });
  assert.deepEqual(floorUnder({ surface: 'sea', cloud }, 900), { h: 0, kind: 'sea' }, 'under the cloud itself');
  assert.deepEqual(floorUnder({ surface: 'land', cloud: { ...cloud, cover: 0.2 } }, 3500), { h: 0, kind: 'land' }, 'through the gaps of a thin one');
  assert.deepEqual(floorUnder(null, 300), { h: 0, kind: 'land' });
  // and it comes there sooner than to the ground, by the height it is saved
  const f = flat(() => 1.4, 3, 4000), s = f.at(2), down = strikes(s, 4000, 0, [0, 0, 1]), top = strikes(s, 4000 - 2650, 0, [0, 0, 1]);
  assert.ok(Math.abs((top.t - s.t) / (down.t - s.t) - (4000 - 2650) / 4000) < 1e-9);
});

// What GLSL leaves undefined some cards do and some do not: a smoothstep from high to low, a power of what may be under nought.
// (That a loop's texture reads name their level is shaders.test.mjs's.)
test('the sound barrier\'s shaders lean on nothing GLSL leaves undefined', () => {
  const src = readFileSync(join(here, '..', 'src', 'boom-draw.js'), 'utf8'), steps = [...src.matchAll(/smoothstep\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)], powers = [...src.matchAll(/(?<![.\w])pow\(\s*([^,]*)/g)];
  assert.ok(steps.length > 8 && powers.length > 1, 'there is something to look at');
  for (const [all, a, b] of steps) assert.ok(Number(a) < Number(b), `${all} runs from high to low`);
  for (const [all, base] of powers) assert.match(base, /^(max|clamp|abs)\(/, `${all}...: what if it is under nought?`);
});

test('light: a shock\'s step in the index, and the words', () => {
  // at 7.5 km, a shock of 1,100 Pa in 38.9 kPa of air at 0.56 kg/m3: 1 + 2.77e-4 x 0.46, stepped by 2 %
  assert.ok(Math.abs(indexStep(1110, 38900, 0.565) - 2.6e-6) < 1e-7, `${indexStep(1110, 38900, 0.565)}`);
  const w = machWords({ crossUp: 1, crossAlt: 7455, crossTas: 310.4, crossTemp: 239.8 });
  assert.equal(w.title, 'MACH 1');
  assert.deepEqual(w.lines, ['7,455 m up, −33 °C', 'sound goes 310 m/s here, 340 at the runway']);
  assert.equal(machWords({ crossUp: 1, crossAlt: 290, crossTas: 339.2, crossTemp: 286.3 }).lines[1], 'sound goes 339 m/s here, 1,221 km/h', 'low down the runway\'s is no news');
  assert.equal(boomLines({ mach: 0.5 }, { alt: 1000, onGround: 0 }).length, 0);
});

// ---- on the core ------------------------------------------------------------------------------------

// A pilot's low pass by the pilot's own controls (tools/boom-pilot.mjs): full throttle, 300 m, south-east from 17C.
const hands = () => ({ pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: true, brake: 1 });

test('the front the page draws goes over a listener when the core says the boom is there', { skip }, async () => {
  const core = await start(), f = new Flown({ span: 20 });
  const fly = lowPass(core, hands());
  while (core.boom.mach < 1.06 && core.s.crashed === 0 && core.s.t < 200) fly(5);
  assert.ok(core.boom.crossings === 1 && core.s.alt > 200, `Mach ${core.boom.mach} at ${core.s.alt} m`);
  // the listener: 2 km ahead of the craft and 150 m to the side, on the ground
  const s0 = core.s, axes = bodyAxes([s0.qw, s0.qx, s0.qy, s0.qz]), go = unit([axes.fwd[0], axes.fwd[1], 0]);
  const E = add([s0.siteE, s0.siteN, 0], add(scale(go, 2000), scale([go[1], -go[0], 0], 150)));
  const o = siteAxes(START.lat, START.lon), up = unit(add(add(scale(o.east, E[0]), scale(o.north, E[1])), scale(o.up, E[2] + 6371000)));
  core.m._oc_boom_ear(1, (Math.asin(up[2]) * 180) / Math.PI, (Math.atan2(up[1], up[0]) * 180) / Math.PI, 0);
  const R = 6371000, C = [dot(scale(up, R), o.east), dot(scale(up, R), o.north), dot(scale(up, R), o.up) - R];
  let core1 = null, page1 = null, was = null;
  while (core.s.t < s0.t + 14 && !(core1 && page1)) {
    fly(5);
    const s = core.s, ax = bodyAxes([s.qw, s.qx, s.qy, s.qz]), a = (s.alpha * Math.PI) / 180, b = (s.beta * Math.PI) / 180;
    const dir = unit(add(add(scale(ax.fwd, Math.cos(a) * Math.cos(b)), scale(ax.right, Math.sin(b))), scale(ax.down, Math.sin(a) * Math.cos(b))));
    f.add({ t: s.t, P: [s.siteE, s.siteN, s.siteU], dir, fwd: ax.fwd, mach: core.boom.mach, a: core.boom.sound, wind: [0, 0, 0] });
    const e = ears(core)[1];
    if (e.heard > 0 && !core1) core1 = e;
    const near = nearShocks(core), way = f.fast();
    near.grown = way && way.begun ? grownBy(s.t - way.from) : 1;
    const g = gone(f, C, s.t, 'bow', near), now = Boolean(g && g.ago > 0);
    if (was === false && now) page1 = { t: s.t - g.ago, dp: 2 * g.dp };
    was = now;
  }
  assert.ok(core1 && page1, `the core ${core1 ? 'heard' : 'did not hear'} it, the page's front ${page1 ? 'went over' : 'did not go over'}`);
  console.log(`  the core: ${core1.lastT.toFixed(3)} s, ${core1.lastDp.toFixed(0)} Pa; the front drawn: ${page1.t.toFixed(3)} s, ${page1.dp.toFixed(0)} Pa`);
  assert.ok(Math.abs(page1.t - core1.lastT) < 0.02, `${(1000 * (page1.t - core1.lastT)).toFixed(0)} ms apart`);
  assert.ok(Math.abs(page1.dp / core1.lastDp - 1) < 0.1, 'and as hard');
  // and the dust goes up where and when it strikes: the ray straight down, from the moment it left
  const s = f.at(core1.nextLeftT || page1.t - 1.2), k = strikes(s, s.P[2] + (s.P[0] ** 2 + s.P[1] ** 2) / (2 * R), 0, [0, 0, 1]);
  assert.ok(k && k.t > s.t && Math.abs(length(sub(k.p, add(s.P, scale(s.fwd, NOSE)))) / (k.t - s.t) / s.a - 1) < 0.01, 'its way over its time is the speed of sound');
});

// Low down the ground is struck first some seconds after Mach 1, and not by the first sound to leave. After that there are two
// feet on the ground under the craft. Huygens has them without a ray: all the sound that left it at te is by t a ball, whose edge
// on the ground is foremost at x(te) + sqrt(a^2 (t - te)^2 - h^2); over te that has a furthest place, the cone's foot, and behind it a
// nearest, the fold's.
test('the shocks\' foot opens on the ground when the core\'s first ray lands, and its two edges are where Huygens has them', { skip }, async () => {
  const core = await start(), f = new Flown({ span: 20 }), fly = lowPass(core, hands()), up = [0, 0, 1], h = (P) => P[2] + (P[0] ** 2 + P[1] ** 2) / (2 * 6371000), ways = [];
  while (core.boom.mach < 0.96 && core.s.crashed === 0 && core.s.t < 200) fly(5);
  let first = Infinity, opened = 0, at = null, gone = 0, before = null;
  while (core.boom.crossings === 0 || core.s.t < core.boom.crossT + 9) {
    fly(5);
    const s = core.s, ax = bodyAxes([s.qw, s.qx, s.qy, s.qz]), a = (s.alpha * Math.PI) / 180, P = [s.siteE, s.siteN, s.siteU];
    f.add({ t: s.t, P, dir: unit(add(scale(ax.fwd, Math.cos(a)), scale(ax.down, Math.sin(a)))), fwd: ax.fwd, mach: core.boom.mach, a: core.boom.sound, wind: [0, 0, 0] });
    if (before) gone += length(sub(P, before));
    before = P;
    ways.push({ t: s.t, x: gone + 16, h: h(P), a: core.boom.sound });
    if (core.boom.reaches > 0.5) first = Math.min(first, core.boom.groundT);
    const foot = footOf(f, s.t, 0, up, h);
    if (!opened && foot.on) { opened = s.t; at = foot; }
  }
  // measured along the way flown, which bends a little: how far the craft had come when it left, and its ray's way over the ground
  const T = core.boom.crossT, t = core.s.t, along = (k) => { const i = ways.findIndex((w) => w.t >= k.s.t - 1e-9), a = ways[Math.max(0, i - 1)], b = ways[i]; return a.x + ((b.x - a.x) * (k.s.t - a.t)) / (b.t - a.t) - 16 + dot(sub(k.p, k.s.P), unit([k.s.dir[0], k.s.dir[1], 0])) - gone; }, late = footOf(f, t, 0, up, h);
  const edge = ways.filter((w) => w.t > T && w.a * (t - w.t) > w.h + 1).map((w) => ({ te: w.t, x: w.x + Math.sqrt((w.a * (t - w.t)) ** 2 - w.h ** 2) - gone }));
  let far = edge.length - 2;
  while (far > 1 && !(edge[far].x >= edge[far - 1].x && edge[far].x >= edge[far + 1].x)) far--;
  let near = far;
  while (near > 1 && edge[near - 1].x < edge[near].x) near--;
  console.log(`  Mach 1 at ${T.toFixed(2)} s; the core's first ray lands ${(first - T).toFixed(2)} s after, the foot opens ${(opened - T).toFixed(2)} s after; by 9 s its edges are ${(-along(late.on)).toFixed(1)} and ${(-along(late.back)).toFixed(1)} m behind the craft, Huygens' ${(-edge[far].x).toFixed(1)} and ${(-edge[near].x).toFixed(1)}`);
  assert.ok(Math.abs(opened - first) < 0.12, `it opens at ${opened}, and the first ray lands at ${first}`);
  assert.ok(at.on.t <= opened && length(sub(at.on.p, at.back.p)) < 12, 'it opens wide');
  assert.ok(Math.abs(along(late.on) - edge[far].x) < 1.5 && Math.abs(along(late.back) - edge[near].x) < 1.5, 'its edges are not where the sound has got to');
  assert.ok(along(late.on) - along(late.back) > 15 && footOf(f, T + 2, 0, up, h).on === null, 'it does not widen, or it was there before anything could come down');
});

test('the readouts near Mach 1 are numbers the pilot can use, and the block is read whole', { skip }, async () => {
  const core = await start();
  assert.equal(core.m._oc_boom_ears_out_len(), EARS * EAR_OUT.length);
  const e = ears(core);
  assert.equal(e.length, EARS);
  assert.ok(e[0].on === 1 && e[0].height > 1 && e[0].height < 2.5 && e[1].on === 0, 'someone stands by the runway from the start');
  while (core.s.t < 97) core.step(50);
  const lines = boomLines(core.boom, core.s);
  assert.match(lines[0], /SOUND Mach 1 in \d+ m\/s   sound 31\d m\/s at −3\d °C   buffet 0\.0\d g/);
  while (core.s.t < 215) core.step(50);
  assert.match(boomLines(core.boom, core.s)[1], /BOOM  \d+ Pa on the ground \d+ km on, in \d+ s   heard \d+ km left to \d+ right/);
});

test('what opens over everything stays to be seen while the show of Mach 1 hides the instruments', () => {
  // START AT pressed as the craft went through Mach 1 opened a menu nobody could see, and the flight stood still under it
  const spared = (text, from) => text.slice(text.indexOf(from)).match(/:not\(([^)]*)\)/)[1].split(/,\s*/);
  const shows = spared(readFileSync(new URL('../src/boom-view.js', import.meta.url), 'utf8'), '#hud.hush > '), clear = spared(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), 'body.clear #hud');
  assert.ok(clear.length >= 6);
  for (const id of [...clear, '#guard-sign', '#task']) assert.ok(shows.includes(id), `${id} goes with the instruments`);
});

test('the line where the fronts meet the ground is the shock\'s foot from near by, and is not drawn as a hairline from a chase plane high over it', () => {
  const pixels = 720 / (2 * Math.tan((60 * Math.PI) / 360));   // a picture 720 high through a lens of 60 degrees
  // as a stranger saw it: 3.2 m, from 350 m and more, right across the picture: its core under two pixels
  for (const far of [350, 450, 2000]) assert.equal(lineSeen(3.2, far, pixels), 0, `${far} m`);
  // from beside the path, low (7 m wide there), as it comes over the eye; and to someone on the ground (11 m)
  assert.equal(lineSeen(7, 60, pixels), 1);
  assert.equal(lineSeen(11, 150, pixels), 1);
  // and along it into the distance it goes, evenly, not at a step
  let was = 1;
  for (let far = 100; far < 3000; far += 50) { const k = lineSeen(11, far, pixels); assert.ok(k <= was && was - k < 0.35, `${far} m`); was = k; }
  assert.equal(was, 0);
});
